import assert from "node:assert/strict";
import test from "node:test";
import { parseMilli, replay, shortfall, type StockMove } from "./stock.ts";

function move(partial: Partial<StockMove> & Pick<StockMove, "id" | "type" | "milli">): StockMove {
  return {
    happenedAt: partial.happenedAt ?? 0,
    createdAt: partial.createdAt ?? 0,
    ...partial,
  };
}

test("parseMilli accepts Turkish decimals and rejects junk", () => {
  assert.equal(parseMilli("1,5"), 1500);
  assert.equal(parseMilli("1.250,5"), 1_250_500);
  assert.equal(parseMilli("1.5"), 1500);
  assert.equal(parseMilli("10"), 10000);
  assert.equal(parseMilli("0,001"), 1);
  assert.equal(parseMilli("0"), 0);
  assert.equal(parseMilli(""), null);
  assert.equal(parseMilli("-2"), null);
  assert.equal(parseMilli("1.2345"), null);
  assert.equal(parseMilli("abc"), null);
});

test("giriş and çıkış replay to the running stock", () => {
  const result = replay([
    move({ id: "a", type: "giris", milli: 10000 }),
    move({ id: "b", type: "cikis", milli: 2500, happenedAt: 2 }),
  ]);
  assert.equal(result.negativeId, undefined);
  assert.equal(result.stockMilli, 7500);
  assert.equal(result.after.get("b"), 7500);
});

test("sayım sets the absolute stock", () => {
  const result = replay([
    move({ id: "a", type: "giris", milli: 5000 }),
    move({ id: "b", type: "sayim", milli: 3600, happenedAt: 2 }),
  ]);
  assert.equal(result.stockMilli, 3600);
});

test("çıkış cannot drive stock negative", () => {
  const moves = [
    move({ id: "a", type: "giris", milli: 1200 }),
    move({ id: "b", type: "cikis", milli: 4000, happenedAt: 2 }),
  ];
  const gap = shortfall(moves);
  assert.ok(gap);
  assert.equal(gap.id, "b");
  assert.equal(gap.before, 1200);
  assert.equal(gap.quantity, 4000);
});

test("removing an earlier giriş can make a later çıkış negative", () => {
  const moves = [
    move({ id: "out", type: "cikis", milli: 5000, happenedAt: 2 }),
  ];
  assert.equal(shortfall(moves)?.id, "out");
});

test("exact çıkış to zero is allowed", () => {
  const result = replay([
    move({ id: "a", type: "giris", milli: 3000 }),
    move({ id: "b", type: "cikis", milli: 3000, happenedAt: 2 }),
  ]);
  assert.equal(result.negativeId, undefined);
  assert.equal(result.stockMilli, 0);
});
