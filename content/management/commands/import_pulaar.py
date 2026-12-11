import csv
from pathlib import Path
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from content.models import Language, Programme, Theme, Lecon, Element, ElementMotCle


LANGUAGE_DEFAULTS = {
    "fuc": ("Pulaar", "البولارية"),
    "wol": ("Wolof", "الولوفية"),
    "snk": ("Soninké", "السونينكية"),
    "mey": ("Hassaniya", "الحسانية"),
}


class Command(BaseCommand):
    help = "Importe les fichiers CSV structurés (programme, theme, lecon, element, element_mot_cle) dans PostgreSQL."

    def add_arguments(self, parser):
        parser.add_argument(
            "--dir",
            type=str,
            default=str(Path(settings.BASE_DIR) / "data" / "pulaar_v6"),
            help="Chemin vers le dossier contenant les 5 CSV (défaut: data/pulaar_v6).",
        )
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Supprime les anciennes données de cette langue avant l'import.",
        )

    def _read_csv(self, folder: Path, filename: str):
        path = folder / filename
        if not path.exists():
            raise CommandError(f"Fichier introuvable : {path}")
        with open(path, mode="r", encoding="utf-8-sig", newline="") as f:
            return list(csv.DictReader(f, delimiter=";"))

    @transaction.atomic
    def handle(self, *args, **options):
        folder = Path(options["dir"])
        self.stdout.write(f"Lecture des CSV depuis : {folder}")

        rows_prog = self._read_csv(folder, "programme.csv")
        rows_theme = self._read_csv(folder, "theme.csv")
        rows_lecon = self._read_csv(folder, "lecon.csv")
        rows_elem = self._read_csv(folder, "element.csv")
        rows_emc = self._read_csv(folder, "element_mot_cle.csv")

        # 1. Créer / récupérer les langues présentes
        lang_codes = {r["language_code"].strip() for r in rows_prog}
        languages = {}
        for code in lang_codes:
            name, name_ar = LANGUAGE_DEFAULTS.get(code, (code.upper(), ""))
            lang_obj, _ = Language.objects.update_or_create(
                code=code,
                defaults={"name": name, "name_ar": name_ar},
            )
            languages[code] = lang_obj

        if options["reset"]:
            for lang_obj in languages.values():
                deleted_count, _ = Programme.objects.filter(language=lang_obj).delete()
                self.stdout.write(
                    self.style.WARNING(
                        f"Mode --reset : anciennes données supprimées pour {lang_obj.code} ({deleted_count} objets)."
                    )
                )

        # 2. Import Programmes
        programmes = {}
        for r in rows_prog:
            code = r["code"].strip()
            obj, _ = Programme.objects.update_or_create(
                code=code,
                defaults={
                    "language": languages[r["language_code"].strip()],
                    "nom": r["nom"].strip(),
                    "ordre": int(r["ordre"]),
                },
            )
            programmes[code] = obj

        # 3. Import Thèmes
        themes = {}
        for r in rows_theme:
            code = r["code"].strip()
            obj, _ = Theme.objects.update_or_create(
                code=code,
                defaults={
                    "language": languages[r["language_code"].strip()],
                    "programme": programmes[r["programme_code"].strip()],
                    "ordre": int(r["ordre"]),
                    "nom_fr": r["nom_fr"].strip(),
                    "nom_ar": r["nom_ar"].strip(),
                },
            )
            themes[code] = obj

        # 4. Import Leçons
        lecons = {}
        for r in rows_lecon:
            code = r["code"].strip()
            obj, _ = Lecon.objects.update_or_create(
                code=code,
                defaults={
                    "theme": themes[r["theme_code"].strip()],
                    "numero": r["numero"].strip(),
                    "ordre": int(r["ordre"]),
                },
            )
            lecons[code] = obj

        # 5. Import Éléments
        elements = {}
        for r in rows_elem:
            code = r["code"].strip()
            d_num_raw = r.get("dialogue_num", "").strip()
            d_num = int(d_num_raw) if d_num_raw else None

            obj, _ = Element.objects.update_or_create(
                code=code,
                defaults={
                    "lecon": lecons[r["lecon_code"].strip()],
                    "etape": int(r["etape"]),
                    "ordre": int(r["ordre"]),
                    "type_contenu": r["type_contenu"].strip(),
                    "dialogue_num": d_num,
                    "locuteur": r.get("locuteur", "").strip(),
                    "texte_pulaar": r["texte_pulaar"].strip(),
                    "prononciation_arabe": r.get("prononciation_arabe", "").strip(),
                    "texte_arabe": r["texte_arabe"].strip(),
                    "origine_arabe": r.get("origine_arabe", "").strip(),
                    "statut_validation": r.get("statut_validation", "A_valider_locuteur_natif").strip(),
                    "id_v5": r.get("id_v5", "").strip(),
                    "source_file": r.get("source_file", "").strip(),
                    "source_ref": r.get("source_ref", "").strip(),
                },
            )
            elements[code] = obj

        # 6. Import Liens Phrase <-> Mot-clé
        links_created = 0
        for r in rows_emc:
            p_code = r["phrase_code"].strip()
            m_code = r["mot_cle_code"].strip()
            if p_code in elements and m_code in elements:
                _, created = ElementMotCle.objects.get_or_create(
                    phrase=elements[p_code],
                    mot_cle=elements[m_code],
                )
                if created:
                    links_created += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"Import terminé avec succès : {len(programmes)} programmes, "
                f"{len(themes)} thèmes, {len(lecons)} leçons, "
                f"{len(elements)} éléments, {links_created} nouveaux liens mots-clés."
            )
        )
