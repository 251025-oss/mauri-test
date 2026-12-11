from rest_framework import serializers
from .models import Element, Lecon, Programme, Theme


# ============================================================
# 1. SERIALIZERS POUR LES EXERCICES (compatibles avec le frontend)
# ============================================================

class ExerciseOptionSerializer(serializers.Serializer):
    id = serializers.CharField(source="code")
    text = serializers.CharField(source="texte_pulaar")


class ExerciseQuestionSerializer(serializers.Serializer):
    question_id = serializers.CharField()
    language_code = serializers.CharField()
    prompt = serializers.CharField()
    prompt_language = serializers.CharField(default="ar")
    prononciation_arabe = serializers.CharField(allow_blank=True, default="")
    level = serializers.CharField(allow_blank=True)
    category = serializers.CharField(allow_blank=True)
    options = ExerciseOptionSerializer(many=True)


class CheckAnswerRequestSerializer(serializers.Serializer):
    question_id = serializers.CharField(max_length=64)
    selected_id = serializers.CharField(max_length=64)


# ============================================================
# 2. SERIALIZERS POUR LE PARCOURS STRUCTURÉ (Programme -> Leçon)
# ============================================================

class ElementSerializer(serializers.ModelSerializer):
    class Meta:
        model = Element
        fields = [
            "code",
            "etape",
            "ordre",
            "type_contenu",
            "dialogue_num",
            "locuteur",
            "texte_pulaar",
            "prononciation_arabe",
            "texte_arabe",
            "audio_url",
            "statut_validation",
        ]


class LeconSummarySerializer(serializers.ModelSerializer):
    elements_count = serializers.IntegerField(source="elements.count", read_only=True)

    class Meta:
        model = Lecon
        fields = ["code", "numero", "ordre", "xp_reward", "elements_count"]


class LeconDetailSerializer(serializers.ModelSerializer):
    theme_code = serializers.CharField(source="theme.code", read_only=True)
    theme_nom_fr = serializers.CharField(source="theme.nom_fr", read_only=True)
    theme_nom_ar = serializers.CharField(source="theme.nom_ar", read_only=True)
    elements = ElementSerializer(many=True, read_only=True)

    class Meta:
        model = Lecon
        fields = [
            "code",
            "numero",
            "ordre",
            "xp_reward",
            "theme_code",
            "theme_nom_fr",
            "theme_nom_ar",
            "elements",
        ]


class ThemeSerializer(serializers.ModelSerializer):
    language_code = serializers.CharField(source="language.code", read_only=True)
    programme_code = serializers.CharField(source="programme.code", read_only=True)
    lecons = LeconSummarySerializer(many=True, read_only=True)

    class Meta:
        model = Theme
        fields = [
            "code",
            "language_code",
            "programme_code",
            "ordre",
            "nom_fr",
            "nom_ar",
            "lecons",
        ]


class ProgrammeSerializer(serializers.ModelSerializer):
    language_code = serializers.CharField(source="language.code", read_only=True)
    themes = ThemeSerializer(many=True, read_only=True)

    class Meta:
        model = Programme
        fields = ["code", "language_code", "nom", "ordre", "themes"]