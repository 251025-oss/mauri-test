from django.contrib import admin
from .models import (
    Badge, Element, ElementMotCle, Language, Lecon,
    PointEvent, Profile, Programme, Theme, UserBadge,
)


def _short(text, n=60):
    text = text or ""
    return text if len(text) <= n else text[:n] + "…"


@admin.register(Language)
class LanguageAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "name_ar")
    search_fields = ("code", "name", "name_ar")


@admin.register(Programme)
class ProgrammeAdmin(admin.ModelAdmin):
    list_display = ("code", "language", "nom", "ordre")
    list_filter = ("language",)
    ordering = ("language", "ordre")


@admin.register(Theme)
class ThemeAdmin(admin.ModelAdmin):
    list_display = ("code", "ordre", "nom_fr", "nom_ar", "programme", "language")
    list_filter = ("language", "programme")
    search_fields = ("code", "nom_fr", "nom_ar")
    ordering = ("language", "ordre")


@admin.register(Lecon)
class LeconAdmin(admin.ModelAdmin):
    list_display = ("code", "numero", "theme", "ordre", "xp_reward")
    list_filter = ("theme__language", "theme__programme", "theme")
    search_fields = ("code", "numero", "theme__nom_fr")
    ordering = ("theme", "ordre")


@admin.register(Element)
class ElementAdmin(admin.ModelAdmin):
    list_display = (
        "code", "lecon", "etape", "ordre", "type_contenu",
        "dialogue_num", "locuteur", "pulaar_short", "arabe_short", "statut_validation",
    )
    list_filter = ("lecon__theme__language", "etape", "type_contenu", "statut_validation", "lecon__theme")
    search_fields = ("code", "texte_pulaar", "prononciation_arabe", "texte_arabe", "source_ref")
    list_select_related = ("lecon", "lecon__theme")
    list_per_page = 50

    @admin.display(description="Pulaar")
    def pulaar_short(self, obj):
        return _short(obj.texte_pulaar)

    @admin.display(description="Arabe")
    def arabe_short(self, obj):
        return _short(obj.texte_arabe)


@admin.register(ElementMotCle)
class ElementMotCleAdmin(admin.ModelAdmin):
    list_display = ("phrase", "mot_cle")
    search_fields = ("phrase__code", "phrase__texte_pulaar", "mot_cle__code", "mot_cle__texte_pulaar")
    raw_id_fields = ("phrase", "mot_cle")


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "role", "xp_total")
    list_filter = ("role",)
    search_fields = ("user__username", "user__email")


@admin.register(Badge)
class BadgeAdmin(admin.ModelAdmin):
    list_display = ("name",)


@admin.register(UserBadge)
class UserBadgeAdmin(admin.ModelAdmin):
    list_display = ("user", "badge", "awarded_at")


@admin.register(PointEvent)
class PointEventAdmin(admin.ModelAdmin):
    list_display = ("user", "element", "points", "reason", "created_at")