import assert from "node:assert/strict";
import test from "node:test";
import { bestMatch, nameScore } from "./match.ts";

const products = [
  ["HAMBURGER KÜLLAHI", "adet", "Ambalaj"],
  ["2'Lİ HAMBURGER KÜLLAH", "adet", "Ambalaj"],
  ["4'LÜ HAMBURGER KÜLLAH", "adet", "Ambalaj"],
  ["POS RULO (56X20)", "rulo", "Ambalaj"],
  ["YAZAR KASA RULO (56X30)", "rulo", "Ambalaj"],
  ["COLA", "adet", "İçecek"],
].map(([name, unit, category], index) => ({ id: String(index), name, unit, category }));

test("exact and near names match the printed product", () => {
  assert.equal(bestMatch("COLA", products)?.name, "COLA");
  assert.equal(bestMatch("hamburger kullahi", products)?.name, "HAMBURGER KÜLLAHI");
  assert.equal(bestMatch("pos rulo", products)?.name, "POS RULO (56X20)");
});

test("2'li and 4'lü wrappers stay apart", () => {
  assert.equal(bestMatch("2 li hamburger kullah", products)?.name, "2'Lİ HAMBURGER KÜLLAH");
  assert.ok(nameScore("2 li hamburger kullah", "4'LÜ HAMBURGER KÜLLAH") < nameScore("2 li hamburger kullah", "2'Lİ HAMBURGER KÜLLAH"));
});

test("a weak name is not forced onto a product", () => {
  assert.equal(bestMatch("xyz", products), null);
});
