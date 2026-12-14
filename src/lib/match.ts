export type MatchCandidate = { id: string; name: string; unit: string; category: string };

function foldTr(value: string): string {
  return value.toLocaleLowerCase("tr-TR");
}

const TR_MAP: Record<string, string> = {
  ç: "c",
  ğ: "g",
  ı: "i",
  i: "i",
  ö: "o",
  ş: "s",
  ü: "u",
};

export function normalizeName(value: string): string {
  const folded = foldTr(value)
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9çğıöşü\s]/g, " ");
  return folded
    .split("")
    .map((char) => TR_MAP[char] ?? char)
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

function numbersOf(value: string): string[] {
  return value.match(/\d+/g) ?? [];
}

function tokens(value: string): string[] {
  return value.split(" ").filter(Boolean);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + cost);
      prev = current;
    }
  }
  return row[b.length];
}

export function nameScore(query: string, candidate: string): number {
  const left = normalizeName(query);
  const right = normalizeName(candidate);
  if (!left || !right) return 0;
  if (left === right || left.replace(/ /g, "") === right.replace(/ /g, "")) return 1;
  const leftNums = numbersOf(left);
  const rightNums = numbersOf(right);
  const numberPenalty = leftNums.length > 0 && rightNums.length > 0 && leftNums.join(",") !== rightNums.join(",") ? 0.45 : 1;
  const distance = levenshtein(left, right);
  const similar = 1 - distance / Math.max(left.length, right.length);
  const leftTokens = tokens(left);
  const rightTokens = new Set(tokens(right));
  const overlap = leftTokens.filter((token) => rightTokens.has(token)).length / leftTokens.length;
  let score = similar * 0.6 + overlap * 0.4;
  if ((right.includes(left) || left.includes(right)) && Math.min(left.length, right.length) / Math.max(left.length, right.length) > 0.45) {
    score = Math.max(score, 0.9);
  }
  return Math.round(score * numberPenalty * 1000) / 1000;
}

export function rankMatches(query: string, products: MatchCandidate[]): { product: MatchCandidate; score: number }[] {
  return products
    .map((product) => ({ product, score: nameScore(query, product.name) }))
    .filter((item) => item.score >= 0.45)
    .sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name, "tr"));
}

export function bestMatch(query: string, products: MatchCandidate[]): MatchCandidate | null {
  const ranked = rankMatches(query, products);
  const top = ranked[0];
  if (!top || top.score < 0.8) return null;
  const second = ranked[1];
  if (second && top.score - second.score < 0.06 && top.score < 0.98) return null;
  return top.product;
}
