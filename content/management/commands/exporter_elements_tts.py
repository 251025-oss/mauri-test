"""
Exporte le texte pulaar de chaque élément pour le script TTS isolé (tts/modele_tts.py).

Écrit tts/donnees/elements.csv avec deux colonnes : code, texte_pulaar.
"""
import csv
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand

from content.models import Element


class Command(BaseCommand):
    help = "Écrit tts/donnees/elements.csv (code, texte_pulaar), lu par tts/modele_tts.py."

    def add_arguments(self, parser):
        parser.add_argument(
            "--fichier",
            default=str(Path(settings.BASE_DIR) / "tts" / "donnees" / "elements.csv"),
            help="CSV à écrire (défaut : tts/donnees/elements.csv).",
        )
        parser.add_argument(
            "--langue",
            default="fuc",
            help="Code de la langue à exporter (défaut : fuc = pulaar). Chaîne vide pour tout exporter.",
        )

    def handle(self, *args, **options):
        elements = Element.objects.exclude(texte_pulaar="").order_by("code")
        if options["langue"]:
            elements = elements.filter(lecon__theme__language__code=options["langue"])
        lignes = list(elements.values_list("code", "texte_pulaar"))

        chemin = Path(options["fichier"])
        chemin.parent.mkdir(parents=True, exist_ok=True)
        with open(chemin, "w", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            writer.writerow(["code", "texte_pulaar"])
            writer.writerows(lignes)

        if lignes:
            self.stdout.write(self.style.SUCCESS(f"{len(lignes)} éléments exportés dans {chemin}"))
        else:
            self.stdout.write(self.style.WARNING(
                "Aucun élément exporté : la base est-elle importée (python manage.py import_pulaar) ?"
            ))
