// Types alignés sur content/serializers.py et content/views.py du backend Django.

export type LanguageCode = "mey" | "fuc" | "snk" | "wol";

export interface ExerciseOption {
  id: string;
  text: string;
}

export interface ExerciseQuestion {
  question_id: string;
  language_code: LanguageCode;
  prompt: string;
  prompt_language: string;
  prononciation_arabe?: string;
  level: string;
  category: string;
  options: ExerciseOption[];
}

export interface CheckAnswerRequest {
  question_id: string;
  selected_id: string;
}

export interface CheckAnswerResponse {
  correct: boolean;
  question_id: string;
  selected_id: string;
  correct_answer: { id: string; text: string };
  translations: { arabic: string; french: string; english: string };
}

export interface LeconElement {
  code: string;
  etape: number; // 1 = mots clés, 2 = phrases/expressions, 3 = dialogue
  ordre: number;
  type_contenu: string;
  dialogue_num: number | null;
  locuteur: string;
  texte_pulaar: string;
  prononciation_arabe: string;
  texte_arabe: string;
  audio_url: string;
  statut_validation: string;
}

export interface LeconSummary {
  code: string;
  numero: number;
  ordre: number;
  xp_reward: number;
  elements_count: number;
}

export interface LeconDetail extends LeconSummary {
  theme_code: string;
  theme_nom_fr: string;
  theme_nom_ar: string;
  elements: LeconElement[];
}

export interface ThemeItem {
  code: string;
  language_code: string;
  programme_code: string;
  ordre: number;
  nom_fr: string;
  nom_ar: string;
  lecons: LeconSummary[];
}

export interface ProgrammeItem {
  code: string;
  language_code: string;
  nom: string;
  ordre: number;
  themes: ThemeItem[];
}
