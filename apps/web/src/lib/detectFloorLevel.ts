type FloorMatcher = {
  re: RegExp;
  level: string | ((match: RegExpMatchArray) => string);
};

const FLOOR_MATCHERS: FloorMatcher[] = [
  { re: /\b(basement|cellar)\b/i, level: "Basement" },
  { re: /\b(mezzanine|mezz\.?)\b/i, level: "Mezzanine" },
  { re: /\b(roof\s*plan|roof\s*level|\broof\b)\b/i, level: "Roof" },
  {
    re: /\bground\s*(?:floor|level|fl\.?)\b|\bG\.?\s*F\.?\b|\bGF\b/i,
    level: "Ground floor",
  },
  {
    re: /\bfirst\s*(?:floor|level|fl\.?)\b|\b1\s*(?:st|ST)\s*floor\b|\bFF\b|\b1F\b/i,
    level: "First floor",
  },
  {
    re: /\bsecond\s*(?:floor|level|fl\.?)\b|\b2\s*(?:nd|ND)\s*floor\b|\b2F\b/i,
    level: "Second floor",
  },
  {
    re: /\bthird\s*(?:floor|level|fl\.?)\b|\b3\s*(?:rd|RD)\s*floor\b|\b3F\b/i,
    level: "Third floor",
  },
  {
    re: /\bfourth\s*(?:floor|level|fl\.?)\b|\b4\s*(?:th|TH)\s*floor\b|\b4F\b/i,
    level: "Fourth floor",
  },
  {
    re: /\bfifth\s*(?:floor|level|fl\.?)\b|\b5\s*(?:th|TH)\s*floor\b|\b5F\b/i,
    level: "Fifth floor",
  },
  {
    re: /\bsixth\s*(?:floor|level|fl\.?)\b|\b6\s*(?:th|TH)\s*floor\b|\b6F\b/i,
    level: "Sixth floor",
  },
  {
    re: /\bseventh\s*(?:floor|level|fl\.?)\b|\b7\s*(?:th|TH)\s*floor\b|\b7F\b/i,
    level: "Seventh floor",
  },
  {
    re: /\blevel\s*0?(\d+)\b|\bfloor\s*0?(\d+)\b|\bL\s*0?(\d+)\b|\b0?(\d+)\s*(?:st|nd|rd|th)\s*(?:floor|fl\.?|level)\b/i,
    level: (match) =>
      levelFromNumber(parseInt(match[1] ?? match[2] ?? match[3] ?? match[4], 10)),
  },
];

const NUMBER_WORDS: Record<number, string> = {
  0: "Ground floor",
  1: "First floor",
  2: "Second floor",
  3: "Third floor",
  4: "Fourth floor",
  5: "Fifth floor",
  6: "Sixth floor",
  7: "Seventh floor",
};

function levelFromNumber(n: number): string {
  if (Number.isNaN(n)) return "Unknown level";
  return NUMBER_WORDS[n] ?? `Level ${n}`;
}

function normalizeOcrText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function levelFromMatcher(match: RegExpMatchArray, level: FloorMatcher["level"]): string {
  return typeof level === "function" ? level(match) : level;
}

export function detectAllFloorLevelsFromText(text: string): string[] {
  const normalized = normalizeOcrText(text);
  if (!normalized) return [];

  const found: string[] = [];
  for (const matcher of FLOOR_MATCHERS) {
    const globalRe = new RegExp(matcher.re.source, matcher.re.flags + "g");
    let match: RegExpExecArray | null;
    while ((match = globalRe.exec(normalized)) !== null) {
      const value = levelFromMatcher(match, matcher.level);
      if (!found.includes(value)) found.push(value);
    }
  }
  return found;
}

export function detectFloorLevelFromText(text: string): string | null {
  return detectAllFloorLevelsFromText(text)[0] ?? null;
}

export function pickUnusedFloorLevel(
  candidates: string[],
  usedLevels: Set<string>
): string | null {
  return candidates.find((level) => !usedLevels.has(level)) ?? null;
}
