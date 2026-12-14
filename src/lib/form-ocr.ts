import "server-only";
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CATALOG } from "./catalog";
import { bestMatch } from "./match";
import type { ParsedPhotoList, ParsedPhotoRow } from "./vision-parse";

type Word = { x: number; y: number; text: string; conf: number };

const UNITS = new Set(["adet", "koli", "kg", "paket", "rulo", "litre", "lt", "g"]);

function parseTsv(tsv: string): Word[] {
  const words: Word[] = [];
  for (const line of tsv.split(/\r?\n/).slice(1)) {
    if (!line.trim()) continue;
    const cells = line.split("\t");
    if (cells.length < 12) continue;
    const text = cells[11]?.trim() ?? "";
    const conf = Number(cells[10]);
    const x = Number(cells[6]);
    const y = Number(cells[7]);
    if (!text || !Number.isFinite(conf) || conf < 45 || !Number.isFinite(x) || !Number.isFinite(y)) continue;
    words.push({ x, y, text, conf });
  }
  return words;
}

function linesOf(words: Word[]): Word[][] {
  const sorted = [...words].sort((a, b) => a.y - b.y || a.x - b.x);
  const lines: Word[][] = [];
  for (const word of sorted) {
    const line = lines.at(-1);
    const anchor = line?.[line.length - 1];
    if (line && anchor && Math.abs(anchor.y - word.y) <= 18) line.push(word);
    else lines.push([word]);
  }
  for (const line of lines) line.sort((a, b) => a.x - b.x);
  return lines;
}

function isQuantity(text: string): boolean {
  return /^\d{1,4}(?:[.,]\d{1,3})?$/.test(text);
}

function dateIn(text: string): string | null {
  const match = text.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  if (!match) return null;
  const day = match[1].padStart(2, "0");
  const month = match[2].padStart(2, "0");
  const year = match[3];
  if (Number(month) < 1 || Number(month) > 12 || Number(day) < 1 || Number(day) > 31) return null;
  return `${year}-${month}-${day}`;
}

function isUnit(text: string): boolean {
  return UNITS.has(text.toLocaleLowerCase("tr-TR"));
}

function rowsOnLine(line: Word[]): ParsedPhotoRow[] {
  const names = line.filter((word) => !isQuantity(word.text) && !isUnit(word.text)).sort((a, b) => a.x - b.x);
  const extras = line.filter((word) => isQuantity(word.text) || isUnit(word.text));
  if (names.length === 0) return [];
  let splitAt = Number.POSITIVE_INFINITY;
  let widest = 90;
  for (let index = 1; index < names.length; index += 1) {
    const gap = names[index].x - names[index - 1].x;
    if (gap > widest) {
      widest = gap;
      splitAt = (names[index].x + names[index - 1].x) / 2;
    }
  }
  const groups = [names.filter((word) => word.x < splitAt), names.filter((word) => word.x >= splitAt)].filter((group) => group.length > 0);
  const catalog = CATALOG.map((item, index) => ({ id: String(index), name: item.name, unit: item.unit, category: item.category }));
  const rows: ParsedPhotoRow[] = [];
  for (const group of groups) {
    const edge = Math.max(...group.map((word) => word.x));
    const later = groups
      .map((candidate) => Math.min(...candidate.map((word) => word.x)))
      .filter((start) => start > edge)
      .sort((a, b) => a - b)[0];
    const limit = later ?? Number.POSITIVE_INFINITY;
    const quantity = extras
      .filter((word) => isQuantity(word.text) && word.x > edge && word.x < limit)
      .sort((a, b) => a.x - b.x)[0];
    if (!quantity) continue;
    const unitWord = extras.find((word) => isUnit(word.text) && word.x >= quantity.x && word.x < quantity.x + 90);
    const rawName = group.map((word) => word.text).join(" ");
    const matched = bestMatch(rawName, catalog);
    if (!matched) continue;
    rows.push({
      name: matched.name,
      quantity: quantity.text.replace(".", ","),
      unit: unitWord ? unitWord.text.toLocaleLowerCase("tr-TR") : matched.unit,
    });
  }
  return rows;
}

export async function tesseractAvailable(): Promise<boolean> {
  return new Promise((resolve) => {
    const child = spawn("tesseract", ["--version"]);
    child.on("error", () => resolve(false));
    child.on("close", (code) => resolve(code === 0));
  });
}

async function readImage(bytes: Uint8Array): Promise<{ date: string | null; rows: ParsedPhotoRow[] }> {
  const dir = await mkdtemp(join(tmpdir(), "depo-ocr-"));
  const file = join(dir, "page.jpg");
  try {
    await writeFile(file, bytes);
    const tsv = await new Promise<string>((resolve, reject) => {
      const child = spawn("tesseract", [file, "stdout", "-l", "tur", "--psm", "6", "tsv"]);
      let out = "";
      let err = "";
      const timer = setTimeout(() => {
        child.kill();
        reject(new Error("ocr-timeout"));
      }, 20000);
      child.stdout.on("data", (chunk) => {
        out += chunk.toString();
      });
      child.stderr.on("data", (chunk) => {
        err += chunk.toString();
      });
      child.on("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
      child.on("close", (code) => {
        clearTimeout(timer);
        if (code === 0) resolve(out);
        else reject(new Error(err.slice(0, 200) || "ocr-failed"));
      });
    });
    const words = parseTsv(tsv);
    let date: string | null = null;
    for (const word of words) {
      date = dateIn(word.text) ?? date;
    }
    const rows = linesOf(words).flatMap((line) => rowsOnLine(line));
    return { date, rows };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function readFormLocally(images: Uint8Array[]): Promise<ParsedPhotoList> {
  const rows: ParsedPhotoRow[] = [];
  let date: string | null = null;
  for (const image of images) {
    const page = await readImage(image);
    if (!date && page.date) date = page.date;
    rows.push(...page.rows);
  }
  return { date, rows: rows.slice(0, 200) };
}
