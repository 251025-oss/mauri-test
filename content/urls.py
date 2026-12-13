from django.urls import path

from .views import (
    CheckAnswerView,
    LeconDetailView,
    ProgrammeListView,
    RandomExerciseView,
    ThemeListView,
)

app_name = "content"

urlpatterns = [
    path("exercises/random/", RandomExerciseView.as_view(), name="exercise-random"),
    path("exercises/check/", CheckAnswerView.as_view(), name="exercise-check"),
    path("programmes/", ProgrammeListView.as_view(), name="programme-list"),
    path("themes/", ThemeListView.as_view(), name="theme-list"),
    path("lecons/<str:code>/", LeconDetailView.as_view(), name="lecon-detail"),
]