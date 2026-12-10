// Base Linguini v2 : entrées (mots, phrases simples, répliques de dialogues), leçons et questions.
// Les données sont embarquées (src/data/base.json, généré par export_base_json.py) : aucun serveur requis.
import data from "../data/base.json";

export type Niveau = 1 | 2;
export type Categorie = "mot" | "phrase" | "dialogue";

export interface Entree {
  id: string;
  type: string;        // "mot" | "phrase" | "réplique"
  niveau: number;
  pular: string;       // écriture latine du pulaar
  lecture_fr: string;  // respelling latin lu par la voix française
  translit_ar: string;
  trad: string;        // traduction arabe
  source_id: string;
}

export interface Lecon {
  id: string;
  niveau: number;
  type: Categorie;
  titre: string;
  ordre: number;
  items: string[];
}

/** Question : le mot en pulaar est affiché, l'élève devine son sens parmi des traductions arabes. */
export interface Question {
  entryId: string;
  options: { id: string; text: string }[];
}

export const CATEGORIES: { type: Categorie; label: string; subtitle: string; tone: "green" | "gold" | "red" }[] = [
  { type: "mot", label: "Mots", subtitle: "Vocabulaire du quotidien", tone: "green" },
  { type: "phrase", label: "Phrases simples", subtitle: "Expressions courtes", tone: "gold" },
  { type: "dialogue", label: "Dialogues", subtitle: "Conversations complètes", tone: "red" },
];

export const NIVEAUX: { value: Niveau; label: string; description: string }[] = [
  { value: 1, label: "Niveau 1", description: "Premiers pas : salutations, questions simples, vocabulaire de base" },
  { value: 2, label: "Niveau 2", description: "Un cran plus loin : phrases et conversations plus riches" },
];

const ENTREES = data.entries as Entree[];
const LECONS = data.lessons as Lecon[];
const PAR_ID = new Map(ENTREES.map((e) => [e.id, e]));

/** Parcours d'un niveau : mots, puis phrases simples, puis dialogues (déblocage séquentiel). */
export function parcours(niveau: Niveau): Lecon[] {
  return CATEGORIES.flatMap((c) =>
    LECONS.filter((l) => l.niveau === niveau && l.type === c.type).sort((a, b) => a.ordre - b.ordre),
  );
}

function melanger<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Questions d'une leçon : mot pulaar affiché, quatre traductions arabes proposées (une seule juste). */
export function questions(lecon: Lecon, niveau: Niveau): Question[] {
  return lecon.items.map((id) => {
    const cible = PAR_ID.get(id)!;
    const leurres = melanger(
      ENTREES.filter((e) => e.niveau === niveau && e.type === cible.type && e.id !== cible.id && e.trad !== cible.trad),
    ).slice(0, 3);
    const options = melanger([cible, ...leurres]).map((e) => ({ id: e.id, text: e.trad }));
    return { entryId: cible.id, options };
  });
}

export function entree(id: string): Entree {
  return PAR_ID.get(id)!;
}

// ---------- Prononciation (synthèse vocale du navigateur) ----------
// On lit l'écriture phonétique latine (lecture_fr) avec une voix française,
// en retirant les crochets qui seraient lus à voix haute.
// Les voix se chargent de façon asynchrone : on attend qu'elles soient disponibles.
function voixDisponibles(): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    const s = window.speechSynthesis;
    const deja = s.getVoices();
    if (deja.length) return resolve(deja);
    const delai = window.setTimeout(() => resolve(s.getVoices()), 1500);
    s.addEventListener("voiceschanged", () => {
      window.clearTimeout(delai);
      resolve(s.getVoices());
    }, { once: true });
  });
}

/** Lit le mot. Renvoie un message d'erreur lisible, ou null si la lecture a démarré correctement. */
export async function lire(e: Entree): Promise<string | null> {
  const texte = e.lecture_fr.replace(/[\[\]]/g, "");
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return "La synthèse vocale n'est pas disponible dans ce navigateur. Essaie Chrome ou Edge.";
  }
  const s = window.speechSynthesis;
  const voix = await voixDisponibles();
  const voixFr = voix.find((v) => v.lang.toLowerCase().startsWith("fr"));
  s.cancel();
  await new Promise((r) => window.setTimeout(r, 120)); // Chrome perd parfois une lecture lancée juste après cancel()

  const u = new SpeechSynthesisUtterance(texte);
  u.lang = "fr-FR";
  u.rate = 0.8;
  if (voixFr) u.voice = voixFr;

  return new Promise((resolve) => {
    u.onend = () => resolve(null);
    u.onerror = (ev) => {
      resolve(`La lecture a échoué (${ev.error}).`);
    };
    s.speak(u);
    if (!voixFr) {
      resolve("Aucune voix française n'est installée sur cet appareil : la lecture utilise la voix par défaut.");
    }
  });
}
