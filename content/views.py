import random

from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Element, Language, Lecon, Programme, Theme
from .serializers import (
    CheckAnswerRequestSerializer,
    ExerciseQuestionSerializer,
    LeconDetailSerializer,
    ProgrammeSerializer,
    ThemeSerializer,
)

NUM_DISTRACTORS = 3
DEFAULT_LANGUAGE = "fuc"
VALID_LANGUAGES = {code for code, _ in Language.CODE_CHOICES}


def element_queryset(language_code: str):
    """Éléments disponibles pour une langue donnée avec texte arabe et natif."""
    return (
        Element.objects
        .select_related("lecon", "lecon__theme", "lecon__theme__language")
        .filter(lecon__theme__language__code=language_code)
        .exclude(texte_arabe="")
        .exclude(texte_pulaar="")
    )


class RandomExerciseView(APIView):
    """GET /api/v1/exercises/random/?language_code=fuc"""
    permission_classes = [AllowAny]

    def get(self, request):
        language_code = request.query_params.get("language_code", DEFAULT_LANGUAGE)
        if language_code not in VALID_LANGUAGES:
            return Response(
                {"detail": f"Invalid language_code. Choose one of {sorted(VALID_LANGUAGES)}."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        qs = element_queryset(language_code)
        target = qs.order_by("?").first()
        if target is None:
            return Response(
                {"detail": "No content imported yet for this language."},
                status=status.HTTP_404_NOT_FOUND,
            )

        base_candidates = (
            qs.exclude(pk=target.pk)
              .exclude(texte_pulaar=target.texte_pulaar)
              .exclude(texte_arabe=target.texte_arabe)
        )
        candidates = list(
            base_candidates.filter(type_contenu=target.type_contenu).order_by("?")[:NUM_DISTRACTORS * 4]
        )
        if len(candidates) < NUM_DISTRACTORS * 2:
            candidates += list(
                base_candidates.exclude(type_contenu=target.type_contenu).order_by("?")[:NUM_DISTRACTORS * 4]
            )

        distractors, seen_texts = [], {target.texte_pulaar}
        for candidate in candidates:
            if candidate.texte_pulaar in seen_texts:
                continue
            seen_texts.add(candidate.texte_pulaar)
            distractors.append(candidate)
            if len(distractors) == NUM_DISTRACTORS:
                break

        if len(distractors) < NUM_DISTRACTORS:
            return Response(
                {"detail": "Not enough distinct content to build an exercise."},
                status=status.HTTP_404_NOT_FOUND,
            )

        options = [target, *distractors]
        random.shuffle(options)

        payload = {
            "question_id": target.code,
            "language_code": language_code,
            "prompt": target.texte_arabe,
            "prompt_language": "ar",
            "prononciation_arabe": target.prononciation_arabe,
            "level": target.type_contenu,
            "category": target.lecon.theme.nom_fr,
            "options": options,
        }
        return Response(ExerciseQuestionSerializer(payload).data)


class CheckAnswerView(APIView):
    """POST /api/v1/exercises/check/  {"question_id": "FUC-001", "selected_id": "FUC-001"}"""
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = CheckAnswerRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        question_id = serializer.validated_data["question_id"]
        selected_id = serializer.validated_data["selected_id"]

        try:
            target = Element.objects.select_related("lecon__theme__language").get(code=question_id)
        except Element.DoesNotExist:
            return Response({"detail": "Unknown question_id."}, status=status.HTTP_404_NOT_FOUND)

        is_correct = selected_id == question_id
        if not is_correct:
            is_correct = Element.objects.filter(
                code=selected_id,
                lecon__theme__language=target.lecon.theme.language,
                texte_pulaar=target.texte_pulaar,
            ).exists()

        return Response({
            "correct": is_correct,
            "question_id": question_id,
            "selected_id": selected_id,
            "correct_answer": {"id": target.code, "text": target.texte_pulaar},
            "translations": {
                "arabic": target.texte_arabe,
                "french": target.lecon.theme.nom_fr,
                "english": "",
                "prononciation_arabe": target.prononciation_arabe,
            },
        })


class ProgrammeListView(generics.ListAPIView):
    """GET /api/v1/programmes/?language_code=fuc"""
    permission_classes = [AllowAny]
    serializer_class = ProgrammeSerializer

    def get_queryset(self):
        lang = self.request.query_params.get("language_code", DEFAULT_LANGUAGE)
        return Programme.objects.filter(language__code=lang).prefetch_related("themes__lecons")


class ThemeListView(generics.ListAPIView):
    """GET /api/v1/themes/?language_code=fuc"""
    permission_classes = [AllowAny]
    serializer_class = ThemeSerializer

    def get_queryset(self):
        lang = self.request.query_params.get("language_code", DEFAULT_LANGUAGE)
        return Theme.objects.filter(language__code=lang).prefetch_related("lecons")


class LeconDetailView(APIView):
    """GET /api/v1/lecons/FUC-L01-01/"""
    permission_classes = [AllowAny]

    def get(self, request, code):
        lecon = get_object_or_404(
            Lecon.objects.select_related("theme").prefetch_related("elements"),
            code=code,
        )
        return Response(LeconDetailSerializer(lecon).data)