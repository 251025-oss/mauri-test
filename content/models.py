from django.conf import settings
from django.db import models
from django.db.models import Sum
from django.db.models.signals import post_save
from django.dispatch import receiver


# ============================================================
# 1. LANGUES & ARCHITECTURE PÉDAGOGIQUE (NOUVEAUX CSV)
# ============================================================

class Language(models.Model):
    """Les 4 langues nationales mauritaniennes (alignées avec le frontend)."""

    CODE_CHOICES = [
        ("fuc", "Pulaar"),
        ("wol", "Wolof"),
        ("snk", "Soninké"),
        ("mey", "Hassaniya"),
    ]

    code = models.CharField(max_length=10, unique=True, choices=CODE_CHOICES)
    name = models.CharField(max_length=50)
    name_ar = models.CharField(max_length=50, blank=True)

    class Meta:
        ordering = ["code"]
        verbose_name = "Langue"
        verbose_name_plural = "Langues"

    def __str__(self):
        return f"{self.name} ({self.code})"


class Programme(models.Model):
    """Niveaux du parcours : Année 1 (socle ENS), Année 2 (socle ENS), Approfondissement."""

    code = models.CharField(max_length=30, unique=True)  # ex: FUC-ANNEE1
    language = models.ForeignKey(
        Language, on_delete=models.CASCADE, related_name="programmes"
    )
    nom = models.CharField(max_length=120)
    ordre = models.PositiveIntegerField(default=1)

    class Meta:
        ordering = ["language", "ordre"]
        verbose_name = "Programme"
        verbose_name_plural = "Programmes"

    def __str__(self):
        return f"[{self.code}] {self.nom}"


class Theme(models.Model):
    """Thèmes pédagogiques (ex: FUC-TH01 Salutations et présentations)."""

    code = models.CharField(max_length=30, unique=True)  # ex: FUC-TH01
    language = models.ForeignKey(
        Language, on_delete=models.CASCADE, related_name="themes"
    )
    programme = models.ForeignKey(
        Programme, on_delete=models.CASCADE, related_name="themes"
    )
    ordre = models.PositiveIntegerField()
    nom_fr = models.CharField(max_length=150)
    nom_ar = models.CharField(max_length=150)

    class Meta:
        ordering = ["language", "ordre"]
        verbose_name = "Thème"
        verbose_name_plural = "Thèmes"

    def __str__(self):
        return f"[{self.code}] {self.nom_fr} / {self.nom_ar}"


class Lecon(models.Model):
    """Micro-leçons progressives à l'intérieur d'un thème (ex: FUC-L01-01)."""

    code = models.CharField(max_length=30, unique=True)  # ex: FUC-L01-01
    theme = models.ForeignKey(
        Theme, on_delete=models.CASCADE, related_name="lecons"
    )
    numero = models.CharField(max_length=20)  # ex: "1.1"
    ordre = models.PositiveIntegerField()
    xp_reward = models.PositiveIntegerField(default=10)

    class Meta:
        ordering = ["theme", "ordre"]
        verbose_name = "Leçon"
        verbose_name_plural = "Leçons"

    def __str__(self):
        return f"[{self.code}] Leçon {self.numero} ({self.theme.nom_fr})"


class Element(models.Model):
    """Unité d'apprentissage : mot, verbe, expression, phrase ou réplique de dialogue."""

    ETAPE_CHOICES = [
        (1, "Étape 1 - Vocabulaire et verbes clés"),
        (2, "Étape 2 - Phrases en contexte"),
        (3, "Étape 3 - Dialogue / mise en situation"),
    ]

    TYPE_CHOICES = [
        ("mot", "Mot"),
        ("verbe", "Verbe"),
        ("expression", "Expression"),
        ("phrase", "Phrase"),
        ("replique_dialogue", "Réplique de dialogue"),
    ]

    STATUT_CHOICES = [
        ("source_ENS_a_relire", "Source ENS à relire"),
        ("A_valider_locuteur_natif", "À valider par locuteur natif"),
        ("valide", "Validé"),
    ]

    code = models.CharField(max_length=30, unique=True)  # ex: FUC-001
    lecon = models.ForeignKey(
        Lecon, on_delete=models.CASCADE, related_name="elements"
    )
    etape = models.PositiveSmallIntegerField(choices=ETAPE_CHOICES)
    ordre = models.PositiveIntegerField()
    type_contenu = models.CharField(max_length=30, choices=TYPE_CHOICES)

    # Champs spécifiques aux dialogues (etape = 3)
    dialogue_num = models.PositiveIntegerField(null=True, blank=True)
    locuteur = models.CharField(max_length=50, blank=True)

    # Contenu linguistique
    texte_pulaar = models.TextField()
    prononciation_arabe = models.TextField(blank=True)
    texte_arabe = models.TextField()

    # Prononciation générée par le modèle TTS (dossier tts/), ex. /media/audio/FUC-001.wav.
    # Remplie par « python manage.py importer_audio_tts ». CharField plutôt qu'URLField :
    # un chemin relatif doit rester valide (dans l'admin notamment).
    audio_url = models.CharField(max_length=200, blank=True)

    # Traçabilité et validation pédagogique
    origine_arabe = models.CharField(max_length=100, blank=True)
    statut_validation = models.CharField(
        max_length=40,
        choices=STATUT_CHOICES,
        default="A_valider_locuteur_natif",
    )
    id_v5 = models.CharField(max_length=50, blank=True)
    source_file = models.CharField(max_length=200, blank=True)
    source_ref = models.CharField(max_length=200, blank=True)

    class Meta:
        ordering = ["lecon", "etape", "ordre"]
        verbose_name = "Élément"
        verbose_name_plural = "Éléments"

    def __str__(self):
        return f"[{self.code}] {self.texte_pulaar} -> {self.texte_arabe}"


class ElementMotCle(models.Model):
    """Lien pédagogique reliant chaque phrase/réplique aux mots-clés qu'elle réemploie."""

    phrase = models.ForeignKey(
        Element, on_delete=models.CASCADE, related_name="mots_cles_lies"
    )
    mot_cle = models.ForeignKey(
        Element, on_delete=models.CASCADE, related_name="phrases_qui_utilisent"
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["phrase", "mot_cle"], name="unique_phrase_mot_cle"
            )
        ]
        verbose_name = "Lien Phrase ↔ Mot-clé"
        verbose_name_plural = "Liens Phrases ↔ Mots-clés"

    def __str__(self):
        return f"{self.phrase.code} réemploie {self.mot_cle.code}"


# ============================================================
# 2. PROFIL UTILISATEUR & GAMIFICATION (CONSERVÉS)
# ============================================================

class Profile(models.Model):
    class Role(models.TextChoices):
        LEARNER = "learner", "Apprenant"
        CONTRIBUTOR = "contributor", "Contributeur"
        REVIEWER = "reviewer", "Validateur"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="profile",
    )
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.LEARNER)
    xp_total = models.PositiveIntegerField(default=0)

    def recompute_xp(self):
        total = self.user.point_events.aggregate(total=Sum("points"))["total"] or 0
        self.xp_total = max(total, 0)
        self.save(update_fields=["xp_total"])

    def __str__(self):
        return f"Profil de {self.user}"


@receiver(post_save, sender=settings.AUTH_USER_MODEL)
def create_profile(sender, instance, created, **kwargs):
    if created:
        Profile.objects.get_or_create(user=instance)


class Badge(models.Model):
    name = models.CharField(max_length=100, unique=True)
    rule = models.JSONField(default=dict, blank=True)

    def __str__(self):
        return self.name


class UserBadge(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="user_badges"
    )
    badge = models.ForeignKey(Badge, on_delete=models.PROTECT, related_name="awards")
    awarded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-awarded_at"]
        constraints = [
            models.UniqueConstraint(fields=["user", "badge"], name="uniq_user_badge")
        ]

    def __str__(self):
        return f"{self.user} - {self.badge.name}"


class PointEvent(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="point_events"
    )
    element = models.ForeignKey(
        Element, null=True, blank=True, on_delete=models.SET_NULL, related_name="point_events"
    )
    points = models.IntegerField()
    reason = models.CharField(max_length=255)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "created_at"], name="points_user_date_idx"),
        ]

    def __str__(self):
        return f"{self.user}: {self.points} points"