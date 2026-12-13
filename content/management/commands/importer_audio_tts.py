"""
Rattache aux éléments les audios générés par le script TTS isolé (tts/modele_tts.py).

Lit tts/sortie/final/manifest.json ({"fichiers": {code: fichier.wav}}), copie les WAV
dans MEDIA_ROOT/audio/ et remplit Element.audio_url (ex. /media/audio/FUC-001.wav).
Le bouton 🔊 du frontend joue ensuite ce fichier.
"""
import json
import shutil
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from content.models import Element


class Command(BaseCommand):
    help = "Copie les WAV du modèle TTS dans MEDIA_ROOT/audio/ et remplit Element.audio_url."

    def add_arguments(self, parser):
        parser.add_argument(
            "--manifest",
            default=str(Path(settings.BASE_DIR) / "tts" / "sortie" / "final" / "manifest.json"),
            help="manifest.json écrit par tts/modele_tts.py (défaut : tts/sortie/final/manifest.json).",
        )

    def handle(self, *args, **options):
        manifest_path = Path(options["manifest"])
        if not manifest_path.exists():
            raise CommandError(
                f"Manifest introuvable : {manifest_path}. Lancez d'abord : python tts/modele_tts.py tout"
            )
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        fichiers = manifest.get("fichiers", {})

        dossier_media = Path(settings.MEDIA_ROOT) / "audio"
        dossier_media.mkdir(parents=True, exist_ok=True)
        codes_connus = set(Element.objects.filter(code__in=list(fichiers)).values_list("code", flat=True))

        rattaches, sans_element, sans_fichier = 0, [], []
        with transaction.atomic():
            for code, fichier in fichiers.items():
                source = manifest_path.parent / fichier
                if code not in codes_connus:
                    sans_element.append(code)
                    continue
                if not source.exists():
                    sans_fichier.append(code)
                    continue
                shutil.copy2(source, dossier_media / fichier)
                Element.objects.filter(code=code).update(audio_url=f"{settings.MEDIA_URL}audio/{fichier}")
                rattaches += 1

        self.stdout.write(self.style.SUCCESS(
            f"{rattaches} audios rattachés (modèle : {manifest.get('modele', '?')}) dans {dossier_media}"
        ))
        if sans_element:
            self.stdout.write(self.style.WARNING(f"{len(sans_element)} codes absents de la base : {sans_element[:10]}"))
        if sans_fichier:
            self.stdout.write(self.style.WARNING(f"{len(sans_fichier)} fichiers manquants : {sans_fichier[:10]}"))
        if manifest.get("echecs"):
            self.stdout.write(self.style.WARNING(
                f"{len(manifest['echecs'])} éléments sans audio (échec de synthèse, voir manifest.json)."
            ))
