import { dbToMilli, milliToDb } from "./stock";

export const UNITS = [
  "adet",
  "kg",
  "g",
  "litre",
  "ml",
  "koli",
  "kutu",
  "paket",
  "palet",
  "rulo",
  "metre",
  "çuval",
] as const;

export const TYPE_LABEL = {
  giris: "Giriş",
  cikis: "Çıkış",
  sayim: "Sayım düzeltme",
} as const;

const ISTANBUL = "Europe/Istanbul";

export function formatMilli(milli: number): string {
  const negative = milli < 0;
  const abs = Math.abs(Math.round(milli));
  const whole = Math.trunc(abs / 1000);
  const frac = abs % 1000;
  const grouped = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 }).format(whole);
  const sign = negative ? "−" : "";
  if (frac === 0) return sign + grouped;
  const fracText = String(frac).padStart(3, "0").replace(/0+$/, "");
  return `${sign}${grouped},${fracText}`;
}

export function formatDbNumber(value: unknown): string {
  return formatMilli(dbToMilli(value));
}

export function formatSignedMilli(milli: number): string {
  if (milli > 0) return `+${formatMilli(milli)}`;
  return formatMilli(milli);
}

export function milliToInput(milli: number): string {
  const abs = Math.abs(Math.round(milli));
  const whole = Math.trunc(abs / 1000);
  const frac = abs % 1000;
  if (frac === 0) return String(whole);
  return `${whole},${String(frac).padStart(3, "0").replace(/0+$/, "")}`;
}

export function partyLabel(type: "giris" | "cikis" | "sayim"): string {
  if (type === "giris") return "Tedarikçi";
  if (type === "cikis") return "Müşteri";
  return "İlgili kişi";
}

export function quantityLabel(type: "giris" | "cikis" | "sayim"): string {
  return type === "sayim" ? "Sayılan miktar" : "Miktar";
}

export function formatDateTime(value: Date | string | number): string {
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: ISTANBUL,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatLongDate(value = new Date()): string {
  const formatted = new Intl.DateTimeFormat("tr-TR", {
    timeZone: ISTANBUL,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(value);
  return formatted.charAt(0).toLocaleUpperCase("tr-TR") + formatted.slice(1);
}

export function istanbulParts(value = new Date()): { year: string; month: string; day: string; hour: string; minute: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ISTANBUL,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(value);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute") };
}

export function istanbulDateInput(value = new Date()): string {
  const parts = istanbulParts(value);
  return `${parts.day}.${parts.month}.${parts.year}`;
}

export function istanbulTimeInput(value = new Date()): string {
  const parts = istanbulParts(value);
  return `${parts.hour}:${parts.minute}`;
}

export function istanbulDayStart(day: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const date = new Date(`${day}T00:00:00+03:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function istanbulDayEnd(day: string): Date | null {
  const start = istanbulDayStart(day);
  if (!start) return null;
  return new Date(start.getTime() + 24 * 60 * 60 * 1000);
}

export function istanbulStamp(value = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ISTANBUL,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function parseHappenedAt(input: unknown): Date | null {
  if (typeof input !== "string") return null;
  const value = input.trim();
  let date: Date | null = null;
  const turkish = /^(\d{2})\.(\d{2})\.(\d{4})(?:[ T](\d{2}):(\d{2}))?$/.exec(value);
  if (turkish) {
    const [, day, month, year, hour = "00", minute = "00"] = turkish;
    date = new Date(`${year}-${month}-${day}T${hour}:${minute}:00+03:00`);
    if (Number.isNaN(date.getTime())) return null;
    const parts = istanbulParts(date);
    if (parts.day !== day || parts.month !== month || parts.year !== year || parts.hour !== hour || parts.minute !== minute) {
      return null;
    }
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    date = new Date(`${value}T00:00:00+03:00`);
  } else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
    date = new Date(`${value}:00+03:00`);
  } else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    date = new Date(value);
  }
  if (!date || Number.isNaN(date.getTime())) return null;
  const min = Date.parse("2000-01-01T00:00:00+03:00");
  const max = Date.parse("2100-01-01T00:00:00+03:00");
  if (date.getTime() < min || date.getTime() >= max) return null;
  return date;
}

export function foldTr(value: string): string {
  return value.toLocaleLowerCase("tr-TR");
}

export function csvNumber(milli: number): string {
  return milliToDb(milli).replace(".", ",");
}
