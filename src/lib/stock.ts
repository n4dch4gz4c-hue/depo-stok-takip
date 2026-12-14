export type MoveType = "giris" | "cikis" | "sayim";

export type StockMove = {
  id: string;
  type: MoveType;
  milli: number;
  happenedAt: number;
  createdAt: number;
};

const MAX_MILLI = 1_000_000_000_000;

export function parseMilli(input: unknown): number | null {
  let text: string | null = null;
  if (typeof input === "number") {
    if (!Number.isFinite(input)) return null;
    text = input.toFixed(3);
  } else if (typeof input === "string") {
    let raw = input.trim().replace(/\s/g, "");
    if (raw.includes(",")) raw = raw.replace(/\./g, "").replace(",", ".");
    text = raw;
  }
  if (text == null || text === "") return null;
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const [whole, frac = ""] = text.split(".");
  if (frac.length > 3 || whole.length > 10) return null;
  const milli = Number(whole) * 1000 + Number((frac + "000").slice(0, 3));
  if (!Number.isSafeInteger(milli) || milli > MAX_MILLI) return null;
  return milli;
}

export function milliToDb(milli: number): string {
  const abs = Math.abs(Math.round(milli));
  const whole = Math.trunc(abs / 1000);
  const frac = String(abs % 1000).padStart(3, "0");
  return `${milli < 0 ? "-" : ""}${whole}.${frac}`;
}

export function dbToMilli(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.round(value * 1000);
  }
  const text = String(value ?? "").trim();
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) return 0;
  const whole = Number(match[2]);
  const digits = match[3] ?? "";
  const frac = Number((digits + "000").slice(0, 3));
  let milli = whole * 1000 + frac;
  if ((digits[3] ?? "0") >= "5") milli += 1;
  return match[1] === "-" ? -milli : milli;
}

export function sortMoves(moves: StockMove[]): StockMove[] {
  return [...moves].sort(
    (a, b) => a.happenedAt - b.happenedAt || a.createdAt - b.createdAt || a.id.localeCompare(b.id),
  );
}

export function applyMove(stockMilli: number, move: StockMove): number {
  if (move.type === "giris") return stockMilli + move.milli;
  if (move.type === "cikis") return stockMilli - move.milli;
  return move.milli;
}

export function replay(moves: StockMove[]): {
  stockMilli: number;
  after: Map<string, number>;
  negativeId?: string;
} {
  let stock = 0;
  const after = new Map<string, number>();
  for (const move of sortMoves(moves)) {
    stock = applyMove(stock, move);
    after.set(move.id, stock);
    if (stock < 0 && after.size > 0) {
      return { stockMilli: stock, after, negativeId: move.id };
    }
  }
  return { stockMilli: stock, after };
}

export function stockBefore(moves: StockMove[], id: string): number | null {
  let stock = 0;
  for (const move of sortMoves(moves)) {
    if (move.id === id) return stock;
    stock = applyMove(stock, move);
  }
  return null;
}

export type Shortfall = {
  id: string;
  type: MoveType;
  before: number;
  quantity: number;
  at: number;
};

export function shortfall(moves: StockMove[]): Shortfall | null {
  const result = replay(moves);
  if (!result.negativeId) return null;
  const ordered = sortMoves(moves);
  const before = stockBefore(ordered, result.negativeId);
  const move = ordered.find((item) => item.id === result.negativeId);
  if (before == null || !move) return null;
  return {
    id: move.id,
    type: move.type,
    before,
    quantity: move.milli,
    at: move.happenedAt,
  };
}
