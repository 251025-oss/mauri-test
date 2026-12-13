"""
Tests de modele_tts.py avec des modèles et une reconnaissance vocale factices :
aucun téléchargement, aucun GPU. Depuis le dossier tts :

    python -m unittest test_modele_tts -v
"""
import csv
import json
import math
import tempfile
import unittest
from pathlib import Path

import numpy as np

import modele_tts as m


def sinus(duree=0.5, frequence=16_000):
    t = np.arange(int(duree * frequence)) / frequence
    return (0.3 * np.sin(2 * math.pi * 220 * t)).astype(np.float32)


class FauxModele:
    """Renvoie une note pure de 0,5 s."""

    def __init__(self, nom="faux"):
        self.nom = nom

    def synthetiser(self, texte):
        return sinus(), 16_000


class FauxModeleMuet(FauxModele):
    """Renvoie du silence : doit compter comme raté (CER 100 %)."""

    def synthetiser(self, texte):
        return np.zeros(8_000, dtype=np.float32), 16_000


class FauxModeleCapricieux(FauxModele):
    """Échoue sur « Deftere »."""

    def synthetiser(self, texte):
        if texte == "Deftere":
            raise ValueError("caractère inconnu")
        return super().synthetiser(texte)


ENTREES = [("FUC-001", "Jam ñalli"), ("FUC-002", "Deftere")]
TEXTES = dict(ENTREES)


def asr_parfaite(chemin):
    """Reconnaissance factice : « entend » exactement le texte attendu."""
    return TEXTES[Path(chemin).stem]


class TestTexte(unittest.TestCase):
    def test_preparer_texte(self):
        self.assertEqual(m.preparer_texte("  Go’o   tati "), "Go'o tati")
        self.assertEqual(m.preparer_texte("ñalli"), "ñalli")  # ñ décomposé -> un seul caractère

    def test_normaliser_garde_les_lettres_pulaar(self):
        self.assertEqual(m.normaliser("Ɗiɗi, Ñalli! Ŋ Ƴ"), "ɗiɗiñalliŋƴ")

    def test_nom_fichier(self):
        self.assertEqual(m.nom_fichier("FUC-001"), "FUC-001.wav")
        self.assertEqual(m.nom_fichier("FUC/01 a"), "FUC_01_a.wav")

    def test_lire_entrees(self):
        dossier = Path(tempfile.mkdtemp())
        fichier = dossier / "elements.csv"
        with open(fichier, "w", newline="", encoding="utf-8-sig") as f:  # avec BOM, comme après Excel
            csv.writer(f).writerows([["code", "texte_pulaar"], ["FUC-001", "Jam ñalli"], ["FUC-002", "  "]])
        self.assertEqual(m.lire_entrees(fichier), [("FUC-001", "Jam ñalli")])
        with self.assertRaises(RuntimeError):
            m.lire_entrees(dossier / "absent.csv")

    def test_echantillon(self):
        toutes = [(str(i), "x") for i in range(100)]
        self.assertEqual(len(m.echantillon(toutes, 10)), 10)
        self.assertEqual(m.echantillon(toutes, 10), m.echantillon(toutes, 10))  # reproductible
        self.assertEqual(len(m.echantillon(toutes, 500)), 100)


class TestCER(unittest.TestCase):
    def test_identique(self):
        self.assertEqual(m.cer("Jam ñalli", "jam  ñalli"), 0.0)

    def test_une_lettre_sur_dix(self):
        self.assertAlmostEqual(m.cer("abcdefghij", "abcdefghix"), 0.1)

    def test_lettre_pulaar_differente(self):
        self.assertAlmostEqual(m.cer("ɗiɗi", "didi"), 0.5)  # ɗ et d sont deux sons différents

    def test_plafonne_a_un(self):
        self.assertEqual(m.cer("ab", "xxxxxxxx"), 1.0)

    def test_textes_vides(self):
        self.assertEqual(m.cer("", ""), 0.0)
        self.assertEqual(m.cer("", "abc"), 1.0)


class TestChoix(unittest.TestCase):
    def test_retient_le_cer_le_plus_faible(self):
        self.assertEqual(m.choisir({"kiriku": 0.20, "mms": 0.12}), "mms")

    def test_refuse_au_dessus_du_seuil(self):
        with self.assertRaises(RuntimeError):
            m.choisir({"kiriku": 0.60, "mms": 0.55}, seuil=0.50)

    def test_accepte_exactement_le_seuil(self):
        self.assertEqual(m.choisir({"kiriku": 0.50}, seuil=0.50), "kiriku")

    def test_sans_seuil(self):
        self.assertEqual(m.choisir({"kiriku": 0.90, "mms": 0.95}, seuil=None), "kiriku")

    def test_aucun_modele(self):
        with self.assertRaises(RuntimeError):
            m.choisir({})


class TestAudio(unittest.TestCase):
    def test_ecrire_puis_lire(self):
        chemin = Path(tempfile.mkdtemp()) / "a.wav"
        m.ecrire_wav(chemin, sinus(), 16_000)
        audio, frequence = m.lire_wav(chemin)
        self.assertEqual(frequence, 16_000)
        self.assertEqual(audio.size, 8_000)
        self.assertAlmostEqual(float(np.max(np.abs(audio))), m.CRETE, places=2)  # volume normalisé

    def test_reechantillonner(self):
        self.assertEqual(m.reechantillonner(sinus(1.0, 22_050), 22_050, 16_000).size, 16_000)

    def test_audio_valide(self):
        self.assertTrue(m.audio_valide(sinus(), 16_000))
        self.assertFalse(m.audio_valide(np.zeros(8_000, dtype=np.float32), 16_000))  # silence
        self.assertFalse(m.audio_valide(sinus(0.05), 16_000))                        # trop court
        self.assertFalse(m.audio_valide(np.zeros(0, dtype=np.float32), 16_000))      # vide


class TestEvaluer(unittest.TestCase):
    def setUp(self):
        self.sortie = Path(tempfile.mkdtemp())

    def evaluer(self, noms, charger):
        return m.evaluer(noms, ENTREES, dossier_sortie=self.sortie, asr=asr_parfaite, charger_modele=charger)

    def test_rapport_et_resume(self):
        resume = self.evaluer(["a"], FauxModele)
        self.assertEqual(resume["cer_moyen"], {"a": 0.0})
        self.assertTrue((self.sortie / "evaluation" / "a" / "FUC-001.wav").exists())
        self.assertTrue((self.sortie / "rapport.csv").exists())
        sur_disque = json.loads((self.sortie / "resume.json").read_text(encoding="utf-8"))
        self.assertEqual(sur_disque["cer_moyen"], {"a": 0.0})

    def test_modele_qui_ne_se_charge_pas_est_ignore(self):
        def charger(nom):
            if nom == "absent":
                raise OSError("accès refusé")
            return FauxModele(nom)

        resume = self.evaluer(["absent", "a"], charger)
        self.assertEqual(resume["cer_moyen"], {"a": 0.0})
        self.assertIn("absent", resume["echecs"])

    def test_audio_muet_ou_synthese_ratee_compte_cent_pour_cent(self):
        self.assertEqual(self.evaluer(["muet"], FauxModeleMuet)["cer_moyen"], {"muet": 1.0})
        self.assertEqual(self.evaluer(["capricieux"], FauxModeleCapricieux)["cer_moyen"], {"capricieux": 0.5})

    def test_la_regle_retient_le_meilleur_apres_evaluation(self):
        def charger(nom):
            return FauxModele(nom) if nom == "bon" else FauxModeleMuet(nom)

        resume = self.evaluer(["mauvais", "bon"], charger)
        self.assertEqual(m.choisir(resume["cer_moyen"]), "bon")


class TestGenerer(unittest.TestCase):
    def test_un_wav_par_element_et_manifest(self):
        sortie = Path(tempfile.mkdtemp())
        (sortie / "final").mkdir()
        (sortie / "final" / "ancien.wav").write_bytes(b"x")  # doit disparaître
        manifest = m.generer("faux", ENTREES, dossier_sortie=sortie, charger_modele=FauxModele)
        self.assertEqual(manifest["fichiers"], {"FUC-001": "FUC-001.wav", "FUC-002": "FUC-002.wav"})
        self.assertEqual(manifest["echecs"], {})
        self.assertFalse((sortie / "final" / "ancien.wav").exists())
        sur_disque = json.loads((sortie / "final" / "manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(sur_disque["modele"], "faux")

    def test_element_rate_note_dans_echecs(self):
        sortie = Path(tempfile.mkdtemp())
        manifest = m.generer("capricieux", ENTREES, dossier_sortie=sortie, charger_modele=FauxModeleCapricieux)
        self.assertEqual(list(manifest["fichiers"]), ["FUC-001"])
        self.assertIn("FUC-002", manifest["echecs"])


if __name__ == "__main__":
    unittest.main()
