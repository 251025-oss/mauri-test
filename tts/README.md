# Modèle TTS — prononciation du pulaar

Ce dossier est **indépendant** de l'application. Il prend le texte pulaar de chaque élément de la base,
compare deux modèles de synthèse vocale **déjà entraînés**, garde le meilleur et génère un fichier audio
par élément. Le bouton 🔊 de l'application joue ensuite ces fichiers.

| Fichier | Rôle |
|---|---|
| `modele_tts.py` | le script : configuration en tête de fichier, puis évaluer → choisir → générer |
| `test_modele_tts.py` | tests de la logique (modèles factices, rien à télécharger) |
| `requirements.txt` | dépendances communes (MMS et reconnaissance vocale) |
| `requirements-kiriku.txt` | dépendance du candidat Kiriku (Coqui TTS) |
| `donnees/elements.csv` | textes à lire, exportés par Django (généré) |
| `sortie/` | audios d'évaluation, rapport, audios finaux (généré) |
| `modeles/` | poids téléchargés depuis Hugging Face (généré) |

Les dossiers générés ne sont pas versionnés (voir `.gitignore`).

## Les deux candidats

| Nom | Modèle | Remarques |
|---|---|---|
| `kiriku` | `AIHubSN/Kiriku-Pulaar-TTS` | dédié au pulaar, une voix, 22 050 Hz. Accès à accepter sur Hugging Face. Licence non indiquée sur sa page. |
| `mms` | `facebook/mms-tts-ful` | Meta MMS, peul. Licence CC-BY-NC 4.0 : usage non commercial. |

## Installation (une fois)

Le dossier a son propre environnement Python : Kiriku (Coqui TTS 0.19) exige Python 3.11 au plus,
alors que Django utilise Python 3.13. Avec Anaconda, depuis la racine du projet :

```
conda create -n linguini-tts python=3.11 -y
conda activate linguini-tts
pip install -r tts/requirements.txt
pip install -r tts/requirements-kiriku.txt
```

- Kiriku est en accès restreint : acceptez ses conditions sur
  https://huggingface.co/AIHubSN/Kiriku-Pulaar-TTS, puis lancez `huggingface-cli login`.
- Si `pip install -r tts/requirements-kiriku.txt` échoue sous Windows (« Microsoft Visual C++ 14.0
  or greater is required »), installez les Microsoft C++ Build Tools, ou laissez Kiriku de côté :
  le script le signale et continue avec MMS seul.
- Prévoyez environ 8 Go de RAM et 5 Go de disque : les modèles sont téléchargés au premier
  lancement dans `tts/modeles/`.

## Utilisation

Depuis la racine du projet :

```
# 1. Environnement Django : exporter les textes pulaar -> tts/donnees/elements.csv
python manage.py exporter_elements_tts

# 2. Environnement linguini-tts : évaluer, choisir, générer -> tts/sortie/final/
conda activate linguini-tts
python tts/modele_tts.py tout

# 3. Environnement Django : copier les audios dans media/audio/ et remplir Element.audio_url
python manage.py importer_audio_tts
```

Les étapes du script peuvent aussi être lancées séparément :

```
python tts/modele_tts.py evaluer                # CER de chaque modèle -> sortie/resume.json, sortie/rapport.csv
python tts/modele_tts.py choisir --seuil 0.5    # affiche le modèle retenu
python tts/modele_tts.py generer --modele mms   # génère avec un modèle imposé
```

## Comment le meilleur modèle est choisi

1. Les deux modèles lisent le même échantillon de 50 éléments, réparti sur toute la base.
2. Un modèle de reconnaissance vocale pulaar (`SalimDiallo/mms-1b-pular-asr`) écoute chaque audio.
3. On compare ce qu'il entend au texte d'origine : c'est le CER (taux d'erreur par caractères).
   Un audio vide ou une synthèse en échec compte 100 %.
4. Le modèle au CER moyen le plus faible est retenu, s'il reste sous 50 % (`SEUIL_CER_MAX`).
   Sinon, rien n'est généré.

À savoir :

- La reconnaissance vocale a été entraînée sur le pular de Guinée (lectures bibliques). Le CER sert
  à **comparer** les deux modèles, pas à garantir la prononciation : faites écouter
  `tts/sortie/evaluation/` à un locuteur natif avant de valider.
- `tts/sortie/rapport.csv` montre, élément par élément, ce que la reconnaissance a entendu.

## Réglages

Tout se règle dans le bloc `CONFIGURATION` en haut de `modele_tts.py` : dépôts des modèles,
taille de l'échantillon, seuil, volume.

## Partager les audios sans relancer les modèles

Transmettez le dossier `tts/sortie/final/` (audios et `manifest.json`). L'autre membre lance
`python manage.py importer_audio_tts`.

## Tests

```
cd tts
python -m unittest test_modele_tts -v
```
