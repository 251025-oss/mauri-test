"""
MODÈLE TTS — prononciation du pulaar (script isolé)
===================================================

Ce dossier ne dépend pas de l'application : il lit un CSV et écrit des fichiers WAV.
Il n'entraîne aucun modèle. Il compare deux modèles déjà entraînés, garde le meilleur
et génère avec lui la prononciation de chaque élément de la base.

Chaîne complète, depuis la racine du projet :

  1. python manage.py exporter_elements_tts   (environnement Django)  -> tts/donnees/elements.csv
  2. python tts/modele_tts.py tout            (environnement TTS)     -> tts/sortie/final/*.wav
  3. python manage.py importer_audio_tts      (environnement Django)  -> media/audio/ + Element.audio_url

Commandes du script :

  evaluer               teste chaque modèle candidat sur un échantillon et calcule son CER moyen
  choisir               applique la règle de choix au dernier résumé (tts/sortie/resume.json)
  generer --modele NOM  génère un WAV par élément avec le modèle indiqué
  tout                  evaluer, puis choisir, puis generer avec le modèle retenu

Règle de choix (fonction choisir) :

  - le modèle retenu est celui dont le CER moyen est le plus faible ;
  - si ce CER dépasse SEUIL_CER_MAX, rien n'est généré.

CER (taux d'erreur par caractères) : un modèle de reconnaissance vocale pulaar écoute chaque
audio généré, puis on compare ce qu'il entend au texte d'origine. 0 % = identique,
100 % = rien de juste. Un audio vide ou une synthèse en échec compte 100 %.
"""
import argparse
import csv
import json
import re
import shutil
import sys
import unicodedata
import wave
from math import gcd
from pathlib import Path

# ============================================================
# CONFIGURATION — le seul bloc à modifier
# ============================================================
DOSSIER = Path(__file__).resolve().parent
FICHIER_ELEMENTS = DOSSIER / "donnees" / "elements.csv"  # écrit par : python manage.py exporter_elements_tts
DOSSIER_SORTIE = DOSSIER / "sortie"                       # audios et rapports générés
DOSSIER_MODELES = DOSSIER / "modeles"                     # poids téléchargés depuis Hugging Face

# Modèles TTS candidats (déjà entraînés)
KIRIKU_DEPOT = "AIHubSN/Kiriku-Pulaar-TTS"  # pulaar, une voix ; accès à accepter sur Hugging Face
MMS_DEPOT = "facebook/mms-tts-ful"          # Meta MMS, peul ; licence CC-BY-NC 4.0 (non commercial)

# Évaluation
TAILLE_ECHANTILLON = 50                     # éléments lus par chaque modèle
SEUIL_CER_MAX = 0.50                        # au-delà, rien n'est généré ; None pour désactiver
ASR_DEPOT = "SalimDiallo/mms-1b-pular-asr"  # reconnaissance vocale pulaar qui « écoute » les audios
FREQUENCE_ASR = 16_000                      # fréquence attendue par ce modèle (Hz)

# Audio
GRAINE = 0                                  # synthèse reproductible : même texte -> même audio
CRETE = 0.9                                 # volume : chaque audio est ramené à cette crête (None = brut)
DUREE_MIN = 0.15                            # secondes : en dessous, l'audio est jugé vide


# ============================================================
# 1. TEXTE
# ============================================================
APOSTROPHES = str.maketrans({"’": "'", "‘": "'", "ʼ": "'", "´": "'", "`": "'"})


def preparer_texte(texte):
    """Texte envoyé au modèle : Unicode NFC (ñ, ɗ, ŋ… en un seul caractère), apostrophes droites, espaces simples."""
    texte = unicodedata.normalize("NFC", texte).translate(APOSTROPHES)
    return " ".join(texte.split())


def nom_fichier(code):
    """Nom de fichier sûr pour un code d'élément (FUC-001 -> FUC-001.wav)."""
    return re.sub(r"[^A-Za-z0-9._-]", "_", code) + ".wav"


def lire_entrees(fichier=FICHIER_ELEMENTS):
    """Liste (code, texte pulaar) lue dans le CSV exporté par Django. Les textes vides sont ignorés."""
    fichier = Path(fichier)
    if not fichier.exists():
        raise RuntimeError(f"{fichier} introuvable. Lancez d'abord : python manage.py exporter_elements_tts")
    with open(fichier, encoding="utf-8-sig", newline="") as f:
        entrees = [(ligne["code"], ligne["texte_pulaar"]) for ligne in csv.DictReader(f)
                   if ligne["texte_pulaar"].strip()]
    if not entrees:
        raise RuntimeError(f"{fichier} ne contient aucun élément.")
    return entrees


def echantillon(entrees, taille=TAILLE_ECHANTILLON):
    """Sous-ensemble réparti sur toute la base, toujours le même : les modèles sont comparés à égalité."""
    if taille >= len(entrees):
        return list(entrees)
    pas = len(entrees) / taille
    return [entrees[int(i * pas)] for i in range(taille)]


# ============================================================
# 2. MODÈLES TTS CANDIDATS
# Chacun expose synthetiser(texte) -> (audio float32 entre -1 et 1, fréquence en Hz).
# ============================================================
class ModeleKiriku:
    """Kiriku-Pulaar-TTS (Coqui TTS, VITS, 22 050 Hz). Nécessite : pip install -r requirements-kiriku.txt"""

    def __init__(self):
        from huggingface_hub import snapshot_download
        from TTS.utils.synthesizer import Synthesizer

        dossier = Path(snapshot_download(repo_id=KIRIKU_DEPOT, local_dir=str(DOSSIER_MODELES / "kiriku")))
        self.synth = Synthesizer(tts_checkpoint=str(dossier / "model.pth"),
                                 tts_config_path=str(dossier / "config.json"))
        self.frequence = getattr(self.synth, "output_sample_rate", None) or 22_050

    def synthetiser(self, texte):
        import numpy as np
        import torch

        torch.manual_seed(GRAINE)
        return np.asarray(self.synth.tts(text=texte), dtype=np.float32), self.frequence


class ModeleMMS:
    """Meta MMS-TTS (VITS, bibliothèque Transformers)."""

    def __init__(self):
        from transformers import AutoTokenizer, VitsModel

        self.tokenizer = AutoTokenizer.from_pretrained(MMS_DEPOT, cache_dir=str(DOSSIER_MODELES))
        self.modele = VitsModel.from_pretrained(MMS_DEPOT, cache_dir=str(DOSSIER_MODELES)).eval()
        self.frequence = self.modele.config.sampling_rate

    def synthetiser(self, texte):
        import torch

        entree = self.tokenizer(texte, return_tensors="pt")
        if entree["input_ids"].shape[-1] == 0:
            raise ValueError("aucun caractère du texte n'est connu du modèle")
        torch.manual_seed(GRAINE)
        with torch.no_grad():
            onde = self.modele(**entree).waveform[0]
        return onde.cpu().numpy().astype("float32"), self.frequence


MODELES = {"kiriku": ModeleKiriku, "mms": ModeleMMS}  # en cas d'égalité, le premier est retenu
_charges = {}


def charger(nom):
    """Charge un modèle candidat (une seule fois par exécution)."""
    if nom not in MODELES:
        raise ValueError(f"Modèle inconnu : {nom}. Choix : {', '.join(MODELES)}")
    if nom not in _charges:
        print(f"Chargement du modèle {nom}…")
        _charges[nom] = MODELES[nom]()
    return _charges[nom]


# ============================================================
# 3. AUDIO
# ============================================================
def audio_valide(audio, frequence):
    """Faux si l'audio est trop court ou quasi silencieux."""
    import numpy as np

    return audio.size / frequence >= DUREE_MIN and float(np.max(np.abs(audio))) >= 1e-3


def ecrire_wav(chemin, audio, frequence):
    """WAV mono 16 bits ; volume ramené à CRETE si défini."""
    import numpy as np

    audio = np.asarray(audio, dtype=np.float32).reshape(-1)
    crete = float(np.max(np.abs(audio))) if audio.size else 0.0
    if CRETE and crete > 1e-4:
        audio = audio * (CRETE / crete)
    pcm = (np.clip(audio, -1.0, 1.0) * 32767).astype("<i2")
    chemin = Path(chemin)
    chemin.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(chemin), "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(int(frequence))
        f.writeframes(pcm.tobytes())


def lire_wav(chemin):
    """Lit un WAV mono 16 bits -> (audio float32, fréquence)."""
    import numpy as np

    with wave.open(str(chemin), "rb") as f:
        frequence = f.getframerate()
        pcm = np.frombuffer(f.readframes(f.getnframes()), dtype="<i2")
    return pcm.astype(np.float32) / 32768.0, frequence


def reechantillonner(audio, depart, arrivee):
    """Change la fréquence d'échantillonnage (filtre polyphase ; ffmpeg n'est pas nécessaire)."""
    if depart == arrivee:
        return audio
    from scipy.signal import resample_poly

    k = gcd(int(depart), int(arrivee))
    return resample_poly(audio, int(arrivee) // k, int(depart) // k).astype("float32")


# ============================================================
# 4. SCORE : CER (taux d'erreur par caractères)
# ============================================================
def normaliser(texte):
    """Pour comparer : NFC, minuscules, lettres et chiffres seulement (ɗ, ɓ, ŋ, ƴ, ñ sont gardés)."""
    texte = unicodedata.normalize("NFC", texte).lower()
    return "".join(c for c in texte if c.isalnum())


def distance_edition(a, b):
    """Nombre minimal de caractères à ajouter, supprimer ou remplacer pour passer de a à b."""
    precedent = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        actuel = [i]
        for j, cb in enumerate(b, 1):
            actuel.append(min(precedent[j] + 1, actuel[j - 1] + 1, precedent[j - 1] + (ca != cb)))
        precedent = actuel
    return precedent[-1]


def cer(reference, entendu):
    """CER entre le texte attendu et le texte entendu, plafonné à 1 (0 = parfait)."""
    ref, hyp = normaliser(reference), normaliser(entendu)
    if not ref:
        return 0.0 if not hyp else 1.0
    return min(1.0, distance_edition(ref, hyp) / len(ref))


class ReconnaissanceVocale:
    """Reconnaissance vocale pulaar (wav2vec2 / MMS) : fichier WAV -> texte entendu."""

    def __init__(self, depot=ASR_DEPOT):
        from transformers import AutoProcessor, Wav2Vec2ForCTC

        print(f"Chargement de la reconnaissance vocale {depot}…")
        self.processeur = AutoProcessor.from_pretrained(depot, cache_dir=str(DOSSIER_MODELES))
        self.modele = Wav2Vec2ForCTC.from_pretrained(depot, cache_dir=str(DOSSIER_MODELES)).eval()

    def __call__(self, chemin_wav):
        import torch

        audio, frequence = lire_wav(chemin_wav)
        audio = reechantillonner(audio, frequence, FREQUENCE_ASR)
        entree = self.processeur(audio, sampling_rate=FREQUENCE_ASR, return_tensors="pt")
        with torch.no_grad():
            logits = self.modele(**entree).logits
        return self.processeur.decode(torch.argmax(logits, dim=-1)[0])


# ============================================================
# 5. ÉVALUER LES CANDIDATS
# ============================================================
def evaluer(noms, entrees, dossier_sortie=DOSSIER_SORTIE, asr=None, charger_modele=charger):
    """
    Pour chaque modèle : synthèse de l'échantillon, écoute par la reconnaissance vocale, CER moyen.
    Un modèle qui ne se charge pas (non installé, accès refusé…) est noté dans « echecs » et ignoré.
    Écrit sortie/rapport.csv (détail par élément) et sortie/resume.json (CER moyen par modèle).
    """
    dossier_sortie = Path(dossier_sortie)
    dossier_sortie.mkdir(parents=True, exist_ok=True)
    cer_moyen, echecs, lignes = {}, {}, []

    for nom in noms:
        try:
            modele = charger_modele(nom)
        except Exception as erreur:  # noqa: BLE001 — on continue avec les autres modèles
            echecs[nom] = f"{type(erreur).__name__}: {erreur}"
            print(f"[{nom}] ignoré : {echecs[nom]}")
            continue

        scores, rates = [], 0
        for code, texte in entrees:
            entendu, remarque = "", ""
            try:
                audio, frequence = modele.synthetiser(preparer_texte(texte))
                if not audio_valide(audio, frequence):
                    audio, remarque = None, "audio vide ou trop court"
            except Exception as erreur:  # noqa: BLE001 — un élément raté compte 100 %
                audio, remarque = None, f"échec de synthèse : {erreur}"

            if audio is None:
                score, rates = 1.0, rates + 1
            else:
                if asr is None:
                    asr = ReconnaissanceVocale()  # chargée au premier audio à noter
                chemin = dossier_sortie / "evaluation" / nom / nom_fichier(code)
                ecrire_wav(chemin, audio, frequence)
                entendu = asr(chemin)
                score = cer(texte, entendu)
            scores.append(score)
            lignes.append({"modele": nom, "code": code, "texte": texte, "entendu": entendu,
                           "cer": round(score, 4), "remarque": remarque})

        cer_moyen[nom] = sum(scores) / len(scores)
        print(f"[{nom}] CER moyen = {cer_moyen[nom]:.1%} sur {len(scores)} éléments ({rates} audios ratés)")

    with open(dossier_sortie / "rapport.csv", "w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=["modele", "code", "texte", "entendu", "cer", "remarque"])
        writer.writeheader()
        writer.writerows(lignes)
    resume = {"cer_moyen": cer_moyen, "echecs": echecs, "taille_echantillon": len(entrees), "asr": ASR_DEPOT}
    (dossier_sortie / "resume.json").write_text(json.dumps(resume, indent=2, ensure_ascii=False), encoding="utf-8")
    return resume


# ============================================================
# 6. RÈGLE DE CHOIX
# ============================================================
def choisir(cer_moyen, seuil=SEUIL_CER_MAX):
    """Retient le modèle au CER moyen le plus faible, s'il ne dépasse pas le seuil."""
    if not cer_moyen:
        raise RuntimeError("aucun modèle n'a pu être évalué (voir les modèles ignorés ci-dessus).")
    meilleur = min(cer_moyen, key=cer_moyen.get)
    if seuil is not None and cer_moyen[meilleur] > seuil:
        raise RuntimeError(
            f"le meilleur modèle ({meilleur}, CER {cer_moyen[meilleur]:.1%}) dépasse le seuil de {seuil:.0%}. "
            "Rien n'est généré. Écoutez tts/sortie/evaluation/, puis relancez avec --seuil "
            "ou modifiez SEUIL_CER_MAX."
        )
    return meilleur


# ============================================================
# 7. GÉNÉRER LES AUDIOS DE TOUTE LA BASE
# ============================================================
def generer(nom, entrees, dossier_sortie=DOSSIER_SORTIE, charger_modele=charger):
    """
    Écrit un WAV par élément dans sortie/final/ (dossier vidé avant) et sortie/final/manifest.json :
    {"modele": nom, "fichiers": {code: fichier}, "echecs": {code: raison}}.
    """
    modele = charger_modele(nom)
    dossier = Path(dossier_sortie) / "final"
    if dossier.exists():
        shutil.rmtree(dossier)  # aucun ancien audio d'un autre modèle ne doit rester
    dossier.mkdir(parents=True)

    manifest = {"modele": nom, "fichiers": {}, "echecs": {}}
    for numero, (code, texte) in enumerate(entrees, 1):
        try:
            audio, frequence = modele.synthetiser(preparer_texte(texte))
            if not audio_valide(audio, frequence):
                raise ValueError("audio vide ou trop court")
        except Exception as erreur:  # noqa: BLE001 — un élément raté ne bloque pas les autres
            manifest["echecs"][code] = str(erreur)
            continue
        fichier = nom_fichier(code)
        ecrire_wav(dossier / fichier, audio, frequence)
        manifest["fichiers"][code] = fichier
        if numero % 50 == 0:
            print(f"  {numero}/{len(entrees)}")

    (dossier / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    bilan = f"{len(manifest['fichiers'])} audios générés avec {nom} dans {dossier}"
    if manifest["echecs"]:
        bilan += f" ; {len(manifest['echecs'])} échecs (voir manifest.json)"
    print(bilan)
    return manifest


# ============================================================
# 8. LIGNE DE COMMANDE
# ============================================================
def main(argv=None):
    parser = argparse.ArgumentParser(description="Prononciation du pulaar : évaluer, choisir, générer.")
    commandes = parser.add_subparsers(dest="commande", required=True)
    p = commandes.add_parser("evaluer", help="tester les modèles candidats sur un échantillon")
    p.add_argument("--taille", type=int, default=TAILLE_ECHANTILLON, help="éléments lus par modèle")
    p = commandes.add_parser("choisir", help="appliquer la règle de choix au dernier résumé")
    p.add_argument("--seuil", type=float, default=SEUIL_CER_MAX, help="CER maximal accepté (ex. 0.5)")
    p = commandes.add_parser("generer", help="générer les audios de toute la base")
    p.add_argument("--modele", required=True, choices=list(MODELES))
    p = commandes.add_parser("tout", help="evaluer, choisir, puis generer avec le meilleur")
    p.add_argument("--taille", type=int, default=TAILLE_ECHANTILLON, help="éléments lus par modèle")
    p.add_argument("--seuil", type=float, default=SEUIL_CER_MAX, help="CER maximal accepté (ex. 0.5)")
    args = parser.parse_args(argv)

    if args.commande == "choisir":
        fichier = DOSSIER_SORTIE / "resume.json"
        if not fichier.exists():
            raise RuntimeError("aucun résumé : lancez d'abord  python tts/modele_tts.py evaluer")
        resume = json.loads(fichier.read_text(encoding="utf-8"))
        print("Modèle retenu :", choisir(resume["cer_moyen"], args.seuil))
        return

    entrees = lire_entrees()
    if args.commande == "evaluer":
        evaluer(list(MODELES), echantillon(entrees, args.taille))
    elif args.commande == "generer":
        generer(args.modele, entrees)
    elif args.commande == "tout":
        resume = evaluer(list(MODELES), echantillon(entrees, args.taille))
        retenu = choisir(resume["cer_moyen"], args.seuil)
        print(f"Modèle retenu : {retenu}")
        for nom in [n for n in _charges if n != retenu]:
            del _charges[nom]  # libère la mémoire du modèle écarté
        generer(retenu, entrees)


if __name__ == "__main__":
    sys.stdout.reconfigure(errors="replace")  # évite une erreur d'affichage dans une console Windows
    sys.stderr.reconfigure(errors="replace")
    try:
        main()
    except RuntimeError as erreur:
        print(f"ARRÊT : {erreur}", file=sys.stderr)
        sys.exit(1)
