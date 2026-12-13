export interface SymbolBadge {
  primary: string;
  secondary: string;
  bg: string;
  border: string;
}

export interface DialogueScene {
  sceneBadge: SymbolBadge;
  sceneTitleAr: string;
  sceneTitleFr: string;
  speaker1Avatar: string;
  speaker1RoleAr: string;
  speaker1RoleFr: string;
  speaker2Avatar: string;
  speaker2RoleAr: string;
  speaker2RoleFr: string;
}

interface Rule {
  keywords: string[];
  badge: SymbolBadge;
}

const PALETTES = {
  green: { bg: "#ecfdf5", border: "#a7f3d0" },
  gold: { bg: "#fffbeb", border: "#fde68a" },
  sky: { bg: "#f0f9ff", border: "#bae6fd" },
  rose: { bg: "#fff1f2", border: "#fecdd3" },
  purple: { bg: "#faf5ff", border: "#e9d5ff" },
};

const THEME_RULES: Rule[] = [
  {
    keywords: ["صحة", "المرض", "طبيب", "مستشفى", "جسم", "دواء", "santé", "corps", "hôpital"],
    badge: { primary: "🏥", secondary: "🩺", ...PALETTES.rose },
  },
  {
    keywords: ["مدرسة", "تعليم", "دراسة", "قسم", "أستاذ", "تلميذ", "école", "éducation", "classe"],
    badge: { primary: "🏫", secondary: "📚", ...PALETTES.purple },
  },
  {
    keywords: ["تحي", "سلام", "تعارف", "تقديم", "salutation", "présent"],
    badge: { primary: "👋", secondary: "🤝", ...PALETTES.green },
  },
  {
    keywords: ["عائلة", "أسرة", "أقارب", "أب", "أم", "famille", "parent"],
    badge: { primary: "👨‍👩‍👧‍👦", secondary: "❤️", ...PALETTES.rose },
  },
  {
    keywords: ["سوق", "تجارة", "بيع", "شراء", "نقود", "سعر", "marché", "commerce", "argent"],
    badge: { primary: "🛒", secondary: "💰", ...PALETTES.gold },
  },
  {
    keywords: ["طعام", "أكل", "شراب", "مطبخ", "فطور", "شاي", "nourriture", "repas", "boisson"],
    badge: { primary: "🍽️", secondary: "🫖", ...PALETTES.gold },
  },
  {
    keywords: ["سفر", "طريق", "اتجاه", "مكان", "نقل", "مدينة", "قرية", "voyage", "direction", "lieu"],
    badge: { primary: "🧭", secondary: "🌍", ...PALETTES.sky },
  },
  {
    keywords: ["وقت", "زمن", "ساعة", "يوم", "أسبوع", "شهر", "temps", "heure", "jour"],
    badge: { primary: "⏰", secondary: "📅", ...PALETTES.sky },
  },
  {
    keywords: ["عمل", "مهن", "وظيفة", "حرف", "travail", "métier", "profession"],
    badge: { primary: "💼", secondary: "🛠️", ...PALETTES.green },
  },
  {
    keywords: ["طقس", "طبيعة", "حيوان", "بيئة", "مناخ", "météo", "nature", "animaux"],
    badge: { primary: "🌤️", secondary: "🌴", ...PALETTES.green },
  },
  {
    keywords: ["بيت", "منزل", "سكن", "maison", "logement"],
    badge: { primary: "🏠", secondary: "🔑", ...PALETTES.gold },
  },
  {
    keywords: ["ملابس", "لباس", "ألوان", "vêtement", "couleur"],
    badge: { primary: "👘", secondary: "🎨", ...PALETTES.purple },
  },
  {
    keywords: ["أرقام", "أعداد", "حساب", "nombre", "chiffre"],
    badge: { primary: "🔢", secondary: "🎯", ...PALETTES.purple },
  },
];

const WORD_RULES: Rule[] = [
  { keywords: ["صباح", "الصباح", "waali", "بكر"], badge: { primary: "🌅", secondary: "☀️", ...PALETTES.gold } },
  { keywords: ["مساء", "المساء", "ليل", "hiiri", "نوم"], badge: { primary: "🌇", secondary: "🌙", ...PALETTES.purple } },
  { keywords: ["سلام", "مرحب", "أهلا", "وداع", "jam"], badge: { primary: "👋", secondary: "🤝", ...PALETTES.green } },
  { keywords: ["شكر", "عفو", "من فضلك", "رجاء", "تفضل"], badge: { primary: "🙏", secondary: "✨", ...PALETTES.gold } },
  { keywords: ["طبيب", "ممرض", "دواء", "مستشفى", "ألم", "مريض", "حمى"], badge: { primary: "🩺", secondary: "💊", ...PALETTES.rose } },
  { keywords: ["أستاذ", "معلم", "مدرسة", "تلميذ", "طالب", "درس", "كتاب", "قلم"], badge: { primary: "🏫", secondary: "✏️", ...PALETTES.purple } },
  { keywords: ["؟", "كيف", "أين", "متى", "ماذا", "لماذا", "من ", "هل", "كم"], badge: { primary: "❓", secondary: "💭", ...PALETTES.sky } },
  { keywords: ["ماء", "شرب", "ndiyam", "حليب", "لبن", "عصير"], badge: { primary: "💧", secondary: "🥤", ...PALETTES.sky } },
  { keywords: ["شاي", "أتاي", "قهوة"], badge: { primary: "🫖", secondary: "🌿", ...PALETTES.green } },
  { keywords: ["خبز", "لحم", "سمك", "أرز", "طعام", "جائع"], badge: { primary: "🍽️", secondary: "🥘", ...PALETTES.gold } },
  { keywords: ["سوق", "شراء", "بيع", "مال", "نقود", "سعر", "ثمن"], badge: { primary: "🛒", secondary: "💰", ...PALETTES.gold } },
  { keywords: ["أب", "أم", "أخ", "أخت", "عائلة", "طفل", "ابن", "صديق"], badge: { primary: "👨‍👩‍👧‍👦", secondary: "❤️", ...PALETTES.rose } },
  { keywords: ["نعم", "صحيح", "موافق", "جيد", "ممتاز", "بخير", "الحمد"], badge: { primary: "✅", secondary: "🌟", ...PALETTES.green } },
  { keywords: ["لا", "ليس", "ممنوع", "خطأ"], badge: { primary: "🚫", secondary: "💡", ...PALETTES.rose } },
];

const DEFAULT_BADGE: SymbolBadge = { primary: "🗣️", secondary: "✨", ...PALETTES.green };

/** Retourne le badge visuel d'un thème (Santé, École, Marché, Salutations...). */
export function getThemeSymbol(themeName: string): SymbolBadge {
  const hay = themeName.toLowerCase();
  for (const rule of THEME_RULES) {
    if (rule.keywords.some((kw) => hay.includes(kw.toLowerCase()))) {
      return rule.badge;
    }
  }
  return DEFAULT_BADGE;
}

/** Retourne le badge d'un mot/phrase en tenant compte du mot ET du thème de la leçon. */
export function getElementSymbol(
  texteArabe: string,
  textePulaar = "",
  themeContext = ""
): SymbolBadge {
  const wordHay = `${texteArabe} ${textePulaar}`.toLowerCase();
  for (const rule of WORD_RULES) {
    if (rule.keywords.some((kw) => wordHay.includes(kw.toLowerCase()))) {
      return rule.badge;
    }
  }
  if (themeContext) {
    return getThemeSymbol(themeContext);
  }
  return DEFAULT_BADGE;
}

/** Détecte le décor du dialogue et attribue les avatars adaptés aux deux interlocuteurs. */
export function getDialogueScene(themeContext: string, dialogueLinesAr: string[]): DialogueScene {
  const fullText = `${themeContext} ${dialogueLinesAr.join(" ")}`.toLowerCase();

  if (["مدرسة", "أستاذ", "معلم", "تلميذ", "طالب", "قسم", "école", "classe"].some((k) => fullText.includes(k))) {
    return {
      sceneBadge: { primary: "🏫", secondary: "📚", ...PALETTES.purple },
      sceneTitleAr: "مشهد حواري: في المدرسة",
      sceneTitleFr: "Scène : À l'école",
      speaker1Avatar: "👨‍🏫",
      speaker1RoleAr: "الأستاذ",
      speaker1RoleFr: "Enseignant",
      speaker2Avatar: "🧑‍🎓",
      speaker2RoleAr: "الطالب",
      speaker2RoleFr: "Étudiant",
    };
  }

  if (["صحة", "طبيب", "مستشفى", "مريض", "دواء", "ألم", "santé", "hôpital"].some((k) => fullText.includes(k))) {
    return {
      sceneBadge: { primary: "🏥", secondary: "🩺", ...PALETTES.rose },
      sceneTitleAr: "مشهد حواري: في العيادة / المستشفى",
      sceneTitleFr: "Scène : Chez le médecin",
      speaker1Avatar: "👨‍⚕️",
      speaker1RoleAr: "الطبيب",
      speaker1RoleFr: "Médecin",
      speaker2Avatar: "🧑",
      speaker2RoleAr: "المريض",
      speaker2RoleFr: "Patient",
    };
  }

  if (["سوق", "بيع", "شراء", "سعر", "ثمن", "تاجر", "marché", "commerce"].some((k) => fullText.includes(k))) {
    return {
      sceneBadge: { primary: "🛒", secondary: "💰", ...PALETTES.gold },
      sceneTitleAr: "مشهد حواري: في السوق",
      sceneTitleFr: "Scène : Au marché",
      speaker1Avatar: "🏪",
      speaker1RoleAr: "البائع",
      speaker1RoleFr: "Commerçant",
      speaker2Avatar: "🛍️",
      speaker2RoleAr: "المشتري",
      speaker2RoleFr: "Client",
    };
  }

  if (["عائلة", "أسرة", "أب", "أم", "بيت", "منزل", "famille", "maison"].some((k) => fullText.includes(k))) {
    return {
      sceneBadge: { primary: "🏠", secondary: "👨‍👩‍👧‍👦", ...PALETTES.rose },
      sceneTitleAr: "مشهد حواري: في البيت مع العائلة",
      sceneTitleFr: "Scène : En famille à la maison",
      speaker1Avatar: "🧔",
      speaker1RoleAr: "الطرف الأول",
      speaker1RoleFr: "Interlocuteur 1",
      speaker2Avatar: "👩",
      speaker2RoleAr: "الطرف الثاني",
      speaker2RoleFr: "Interlocuteur 2",
    };
  }

  if (["سفر", "طريق", "اتجاه", "مدينة", "قرية", "voyage", "direction"].some((k) => fullText.includes(k))) {
    return {
      sceneBadge: { primary: "🧭", secondary: "🌍", ...PALETTES.sky },
      sceneTitleAr: "مشهد حواري: في الطريق والسفر",
      sceneTitleFr: "Scène : En déplacement",
      speaker1Avatar: "🧳",
      speaker1RoleAr: "المسافر",
      speaker1RoleFr: "Voyageur",
      speaker2Avatar: "🙋",
      speaker2RoleAr: "الدليل",
      speaker2RoleFr: "Habitant",
    };
  }

  return {
    sceneBadge: getThemeSymbol(themeContext),
    sceneTitleAr: "مشهد حواري من الحياة اليومية",
    sceneTitleFr: "Scène de conversation quotidienne",
    speaker1Avatar: "🧑",
    speaker1RoleAr: "المتحدث الأول",
    speaker1RoleFr: "Interlocuteur A",
    speaker2Avatar: "👩",
    speaker2RoleAr: "المتحدث الثاني",
    speaker2RoleFr: "Interlocuteur B",
  };
}
