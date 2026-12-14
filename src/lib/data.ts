import "server-only";
import { randomUUID } from "node:crypto";
import { sql, withTransaction, type Query } from "./db";
import { foldTr } from "./format";
import { actorName, GUEST_NAME } from "./viewer-label";
import type { Stage } from "./http";
import { negativeDetail } from "./messages";
import { applyMove, dbToMilli, milliToDb, replay, shortfall, sortMoves, type MoveType, type StockMove } from "./stock";
import type { MovementInput, ProductInput } from "./validate";

const MAX_PRODUCTS = 5000;
const MAX_MOVEMENTS = 50000;
const MAX_PER_PRODUCT = 10000;

export type ProductJson = {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  category: string;
  unit: string;
  location: string;
  minStockMilli: number;
  notes: string;
  stockMilli: number;
  critical: boolean;
  updatedAt: string;
};

export type MovementJson = {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  unit: string;
  type: MoveType;
  quantityMilli: number;
  deltaMilli: number;
  stockAfterMilli: number;
  happenedAt: string;
  createdAt: string;
  note: string;
  party: string;
  importId: string | null;
  actorName: string;
};

export type ProductFilter = { q: string; category: string; critical: boolean };
export type MovementFilter = {
  q: string;
  type: MoveType | "";
  productId: string;
  from: Date | null;
  to: Date | null;
};

type Fail = { ok: false; status: number; error: string; detail?: string; code?: string };

type ProductRow = {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  category: string;
  unit: string;
  location: string;
  min_stock: string | number;
  notes: string;
  updated_at: Date | string;
};

type MovementRow = {
  id: string;
  product_id: string;
  type: MoveType;
  quantity: string | number;
  happened_at: Date | string;
  note: string;
  party: string;
  created_at: Date | string;
  import_id?: string | null;
  actor_name?: string | null;
};

class InputError extends Error {
  status: number;
  code?: string;
  detail?: string;
  constructor(status: number, message: string, extra?: { code?: string; detail?: string }) {
    super(message);
    this.name = "InputError";
    this.status = status;
    this.code = extra?.code;
    this.detail = extra?.detail;
  }
}

function failure(error: unknown): Fail {
  if (error instanceof InputError) {
    return { ok: false, status: error.status, error: error.message, detail: error.detail, code: error.code };
  }
  const code = typeof error === "object" && error && "code" in error ? String((error as { code: unknown }).code) : "";
  if (code === "23505" || (error instanceof Error && /unique|duplicate key/i.test(error.message))) {
    return { ok: false, status: 409, error: "Bu stok kodu zaten kayıtlı." };
  }
  console.error("database query failed", code || (error instanceof Error ? error.name : "error"));
  return { ok: false, status: 500, error: "İşlem tamamlanamadı." };
}

function asIso(value: Date | string | number): string {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString();
}

function timeOf(value: Date | string): number {
  const date = value instanceof Date ? value : new Date(value);
  const ms = date.getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

function rowToMove(row: MovementRow): StockMove {
  return {
    id: row.id,
    type: row.type,
    milli: dbToMilli(row.quantity),
    happenedAt: timeOf(row.happened_at),
    createdAt: timeOf(row.created_at),
  };
}

function presentProduct(row: ProductRow, stockMilli: number): ProductJson {
  const minStockMilli = dbToMilli(row.min_stock);
  return {
    id: row.id,
    name: row.name,
    sku: row.sku,
    barcode: row.barcode,
    category: row.category,
    unit: row.unit,
    location: row.location,
    minStockMilli,
    notes: row.notes,
    stockMilli,
    critical: minStockMilli > 0 && stockMilli <= minStockMilli,
    updatedAt: asIso(row.updated_at),
  };
}

function walk(moves: StockMove[]): { stock: number; before: Map<string, number>; after: Map<string, number> } {
  let stock = 0;
  const before = new Map<string, number>();
  const after = new Map<string, number>();
  for (const move of sortMoves(moves)) {
    before.set(move.id, stock);
    stock = applyMove(stock, move);
    after.set(move.id, stock);
  }
  return { stock, before, after };
}

function presentMovement(row: MovementRow, product: ProductRow, walked: ReturnType<typeof walk>): MovementJson {
  const after = walked.after.get(row.id) ?? 0;
  const before = walked.before.get(row.id) ?? 0;
  return {
    id: row.id,
    productId: product.id,
    productName: product.name,
    sku: product.sku,
    unit: product.unit,
    type: row.type,
    quantityMilli: dbToMilli(row.quantity),
    deltaMilli: after - before,
    stockAfterMilli: after,
    happenedAt: asIso(row.happened_at),
    createdAt: asIso(row.created_at),
    note: row.note,
    party: row.party,
    importId: row.import_id ?? null,
    actorName: actorName(row.actor_name),
  };
}

async function snapshot(stage: Stage, query: Query = sql): Promise<{
  products: ProductJson[];
  movements: MovementJson[];
  categories: string[];
}> {
  const products = await query<ProductRow>("select * from products where stage = $1", [stage]);
  const movements = await query<MovementRow>("select * from movements where stage = $1", [stage]);
  if (products.length > MAX_PRODUCTS || movements.length > MAX_MOVEMENTS) {
    throw new InputError(400, "Kayıt sınırı aşıldı.");
  }
  const grouped = new Map<string, MovementRow[]>();
  for (const row of movements) {
    const list = grouped.get(row.product_id) ?? [];
    list.push(row);
    grouped.set(row.product_id, list);
  }
  const productJson: ProductJson[] = [];
  const movementJson: MovementJson[] = [];
  for (const product of products) {
    const rows = grouped.get(product.id) ?? [];
    const walked = walk(rows.map(rowToMove));
    productJson.push(presentProduct(product, walked.stock));
    for (const row of rows) movementJson.push(presentMovement(row, product, walked));
  }
  productJson.sort((a, b) => a.name.localeCompare(b.name, "tr"));
  movementJson.sort((a, b) => Date.parse(b.happenedAt) - Date.parse(a.happenedAt) || b.id.localeCompare(a.id));
  const categories = [...new Set(productJson.map((product) => product.category).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "tr"),
  );
  return { products: productJson, movements: movementJson, categories };
}

function matchProduct(product: ProductJson, filter: ProductFilter): boolean {
  if (filter.critical && !product.critical) return false;
  if (filter.category && product.category !== filter.category) return false;
  const query = filter.q.trim();
  if (!query) return true;
  const needle = foldTr(query);
  return [product.name, product.sku, product.barcode ?? "", product.category, product.location, product.unit].some((value) =>
    foldTr(value).includes(needle),
  );
}

function matchMovement(movement: MovementJson, filter: MovementFilter): boolean {
  if (filter.type && movement.type !== filter.type) return false;
  if (filter.productId && movement.productId !== filter.productId) return false;
  const at = Date.parse(movement.happenedAt);
  if (filter.from && at < filter.from.getTime()) return false;
  if (filter.to && at >= filter.to.getTime()) return false;
  const query = filter.q.trim();
  if (!query) return true;
  const needle = foldTr(query);
  return [movement.productName, movement.sku, movement.party, movement.note, movement.unit].some((value) =>
    foldTr(value).includes(needle),
  );
}

function assertStock(moves: StockMove[], focusId: string, unit: string, action: "save" | "delete"): void {
  const gap = shortfall(moves);
  if (!gap) return;
  throw new InputError(409, "Stok eksiye düşemez.", {
    code: "negative_stock",
    detail: negativeDetail(gap, unit, focusId, action),
  });
}

async function lockProduct(q: Query, stage: Stage, id: string): Promise<ProductRow | null> {
  const rows = await q<ProductRow>("select * from products where id = $1 and stage = $2 for update", [id, stage]);
  return rows[0] ?? null;
}

async function countOf(q: Query, text: string, params: unknown[]): Promise<number> {
  const rows = await q<{ n: number | string }>(text, params);
  return Number(rows[0]?.n ?? 0);
}

export async function listProducts(stage: Stage, filter: ProductFilter) {
  try {
    const snap = await snapshot(stage);
    return { ok: true as const, products: snap.products.filter((product) => matchProduct(product, filter)), categories: snap.categories };
  } catch (error) {
    return failure(error);
  }
}

export async function getProduct(stage: Stage, id: string) {
  try {
    const snap = await snapshot(stage);
    const product = snap.products.find((item) => item.id === id);
    if (!product) return { ok: false as const, status: 404, error: "Ürün bulunamadı." };
    const movements = snap.movements.filter((item) => item.productId === id);
    return { ok: true as const, product, movements };
  } catch (error) {
    return failure(error);
  }
}

export async function createProduct(stage: Stage, input: ProductInput) {
  try {
    const product = await withTransaction(async (q) => {
      const count = await countOf(q, "select count(*)::int as n from products where stage = $1", [stage]);
      if (count >= MAX_PRODUCTS) throw new InputError(400, "Ürün sınırına ulaşıldı.");
      const id = randomUUID();
      const now = new Date().toISOString();
      await q(
        `insert into products (id, stage, name, sku, barcode, category, unit, location, min_stock, notes, created_at, updated_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11)`,
        [id, stage, input.name, input.sku, input.barcode, input.category, input.unit, input.location, milliToDb(input.minStockMilli), input.notes, now],
      );
      return presentProduct(
        {
          id,
          name: input.name,
          sku: input.sku,
          barcode: input.barcode,
          category: input.category,
          unit: input.unit,
          location: input.location,
          min_stock: milliToDb(input.minStockMilli),
          notes: input.notes,
          updated_at: now,
        },
        0,
      );
    });
    return { ok: true as const, product };
  } catch (error) {
    return failure(error);
  }
}

export async function updateProduct(stage: Stage, id: string, input: ProductInput) {
  try {
    const product = await withTransaction(async (q) => {
      const existing = await lockProduct(q, stage, id);
      if (!existing) throw new InputError(404, "Ürün bulunamadı.");
      const now = new Date().toISOString();
      await q(
        `update products set name=$1, sku=$2, barcode=$3, category=$4, unit=$5, location=$6, min_stock=$7, notes=$8, updated_at=$9
         where id=$10 and stage=$11`,
        [input.name, input.sku, input.barcode, input.category, input.unit, input.location, milliToDb(input.minStockMilli), input.notes, now, id, stage],
      );
      const moves = await q<MovementRow>("select * from movements where product_id = $1 and stage = $2", [id, stage]);
      const stock = replay(moves.map(rowToMove)).stockMilli;
      return presentProduct(
        { ...existing, ...inputToRow(input), id, updated_at: now },
        stock,
      );
    });
    return { ok: true as const, product };
  } catch (error) {
    return failure(error);
  }
}

function inputToRow(input: ProductInput): Omit<ProductRow, "id" | "updated_at"> {
  return {
    name: input.name,
    sku: input.sku,
    barcode: input.barcode,
    category: input.category,
    unit: input.unit,
    location: input.location,
    min_stock: milliToDb(input.minStockMilli),
    notes: input.notes,
  };
}

export async function deleteProduct(stage: Stage, id: string) {
  try {
    await withTransaction(async (q) => {
      const rows = await q<{ id: string }>("delete from products where id = $1 and stage = $2 returning id", [id, stage]);
      if (rows.length === 0) throw new InputError(404, "Ürün bulunamadı.");
    });
    return { ok: true as const };
  } catch (error) {
    return failure(error);
  }
}

export async function dashboard(stage: Stage) {
  try {
    const snap = await snapshot(stage);
    const critical = snap.products
      .filter((product) => product.critical)
      .sort((a, b) => {
        const ratio = (product: ProductJson) => (product.minStockMilli > 0 ? product.stockMilli / product.minStockMilli : 0);
        return ratio(a) - ratio(b) || a.name.localeCompare(b.name, "tr");
      });
    const totals = new Map<string, number>();
    for (const product of snap.products) totals.set(product.unit, (totals.get(product.unit) ?? 0) + product.stockMilli);
    const byUnit = [...totals.entries()]
      .map(([unit, milli]) => ({ unit, milli }))
      .sort((a, b) => b.milli - a.milli || a.unit.localeCompare(b.unit, "tr"));
    return {
      ok: true as const,
      productCount: snap.products.length,
      criticalCount: critical.length,
      stockedCount: snap.products.filter((product) => product.stockMilli > 0).length,
      byUnit,
      critical,
      recent: snap.movements.slice(0, 8),
    };
  } catch (error) {
    return failure(error);
  }
}

export async function listMovements(stage: Stage, filter: MovementFilter, page: { offset: number; limit: number }) {
  try {
    const snap = await snapshot(stage);
    const filtered = snap.movements.filter((movement) => matchMovement(movement, filter));
    const offset = Number.isFinite(page.offset) ? Math.max(0, Math.floor(page.offset)) : 0;
    const limit = Number.isFinite(page.limit) ? Math.min(100, Math.max(1, Math.floor(page.limit))) : 40;
    return { ok: true as const, movements: filtered.slice(offset, offset + limit), total: filtered.length };
  } catch (error) {
    return failure(error);
  }
}

export async function getMovement(stage: Stage, id: string) {
  try {
    const snap = await snapshot(stage);
    const movement = snap.movements.find((item) => item.id === id);
    if (!movement) return { ok: false as const, status: 404, error: "Hareket bulunamadı." };
    return { ok: true as const, movement };
  } catch (error) {
    return failure(error);
  }
}

export async function movementsForExport(stage: Stage, filter: MovementFilter) {
  try {
    const snap = await snapshot(stage);
    const movements = snap.movements.filter((movement) => matchMovement(movement, filter));
    if (movements.length > 10000) throw new InputError(400, "Dışa aktarma için kayıt sayısı çok yüksek. Filtreyi daraltın.");
    return { ok: true as const, movements };
  } catch (error) {
    return failure(error);
  }
}

export async function productsForExport(stage: Stage, filter: ProductFilter) {
  try {
    const snap = await snapshot(stage);
    const products = snap.products.filter((product) => matchProduct(product, filter));
    if (products.length > 10000) throw new InputError(400, "Dışa aktarma için kayıt sayısı çok yüksek. Filtreyi daraltın.");
    return { ok: true as const, products };
  } catch (error) {
    return failure(error);
  }
}

export async function createMovement(stage: Stage, input: MovementInput, recordedBy = GUEST_NAME) {
  try {
    const movement = await withTransaction(async (q) => {
      const total = await countOf(q, "select count(*)::int as n from movements where stage = $1", [stage]);
      if (total >= MAX_MOVEMENTS) throw new InputError(400, "Hareket sınırına ulaşıldı.");
      const product = await lockProduct(q, stage, input.productId);
      if (!product) throw new InputError(404, "Ürün bulunamadı.");
      const rows = await q<MovementRow>("select * from movements where product_id = $1 and stage = $2", [input.productId, stage]);
      if (rows.length >= MAX_PER_PRODUCT) throw new InputError(400, "Bu ürün için hareket sınırına ulaşıldı.");
      const id = randomUUID();
      const createdAt = new Date();
      const draft: StockMove = {
        id,
        type: input.type,
        milli: input.milli,
        happenedAt: input.happenedAt.getTime(),
        createdAt: createdAt.getTime(),
      };
      const moves = [...rows.map(rowToMove), draft];
      assertStock(moves, id, product.unit, "save");
      const row: MovementRow = {
        id,
        product_id: product.id,
        type: input.type,
        quantity: milliToDb(input.milli),
        happened_at: input.happenedAt.toISOString(),
        note: input.note,
        party: input.party,
        created_at: createdAt.toISOString(),
        actor_name: recordedBy,
      };
      await q(
        `insert into movements (id, stage, product_id, type, quantity, happened_at, note, party, created_at, actor_name)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [id, stage, product.id, input.type, milliToDb(input.milli), input.happenedAt.toISOString(), input.note, input.party, createdAt.toISOString(), recordedBy],
      );
      return presentMovement(row, product, walk(moves));
    });
    return { ok: true as const, movement };
  } catch (error) {
    return failure(error);
  }
}

export async function updateMovement(stage: Stage, id: string, input: MovementInput) {
  try {
    const movement = await withTransaction(async (q) => {
      const currentRows = await q<MovementRow>("select * from movements where id = $1 and stage = $2 for update", [id, stage]);
      const current = currentRows[0];
      if (!current) throw new InputError(404, "Hareket bulunamadı.");
      const productIds = [...new Set([current.product_id, input.productId])].sort();
      const products = new Map<string, ProductRow>();
      for (const productId of productIds) {
        const product = await lockProduct(q, stage, productId);
        if (product) products.set(productId, product);
      }
      const nextProduct = products.get(input.productId);
      const oldProduct = products.get(current.product_id);
      if (!nextProduct || !oldProduct) throw new InputError(404, "Ürün bulunamadı.");
      const updated: StockMove = {
        id,
        type: input.type,
        milli: input.milli,
        happenedAt: input.happenedAt.getTime(),
        createdAt: timeOf(current.created_at),
      };
      if (current.product_id === input.productId) {
        const moves = (await q<MovementRow>("select * from movements where product_id = $1 and stage = $2", [input.productId, stage])).map(rowToMove);
        assertStock(moves.map((move) => (move.id === id ? updated : move)), id, nextProduct.unit, "save");
      } else {
        const oldMoves = (await q<MovementRow>("select * from movements where product_id = $1 and stage = $2", [current.product_id, stage]))
          .map(rowToMove)
          .filter((move) => move.id !== id);
        const newRows = await q<MovementRow>("select * from movements where product_id = $1 and stage = $2", [input.productId, stage]);
        if (newRows.length >= MAX_PER_PRODUCT) throw new InputError(400, "Bu ürün için hareket sınırına ulaşıldı.");
        assertStock(oldMoves, id, oldProduct.unit, "delete");
        assertStock([...newRows.map(rowToMove), updated], id, nextProduct.unit, "save");
      }
      const createdAt = asIso(current.created_at);
      await q(
        `update movements set product_id=$1, type=$2, quantity=$3, happened_at=$4, note=$5, party=$6 where id=$7 and stage=$8`,
        [input.productId, input.type, milliToDb(input.milli), input.happenedAt.toISOString(), input.note, input.party, id, stage],
      );
      const row: MovementRow = {
        id,
        product_id: nextProduct.id,
        type: input.type,
        quantity: milliToDb(input.milli),
        happened_at: input.happenedAt.toISOString(),
        note: input.note,
        party: input.party,
        created_at: createdAt,
        actor_name: current.actor_name,
      };
      const finalRows = await q<MovementRow>("select * from movements where product_id = $1 and stage = $2", [nextProduct.id, stage]);
      return presentMovement(row, nextProduct, walk(finalRows.map(rowToMove)));
    });
    return { ok: true as const, movement };
  } catch (error) {
    return failure(error);
  }
}

function asciiSku(name: string): string {
  const map: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" };
  const folded = name.toLocaleLowerCase("tr-TR");
  const ascii = folded
    .split("")
    .map((char) => map[char] ?? char)
    .join("");
  const slug = ascii.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24).toUpperCase();
  return slug || "URUN";
}

export type ImportRowInput = {
  name: string;
  unit: string;
  milli: number;
  productId: string | null;
  category: string;
};

export async function importStockList(
  stage: Stage,
  input: {
    type: "giris" | "sayim";
    happenedAt: Date;
    party: string;
    note: string;
    images: { mime: string; bytes: Uint8Array }[];
    rows: ImportRowInput[];
    actorName?: string;
  },
) {
  try {
    if (input.rows.length === 0) throw new InputError(400, "Kaydedilecek satır yok.");
    if (input.rows.length > 200) throw new InputError(400, "Bir listede en fazla 200 satır olabilir.");
    if (input.images.length > 6) throw new InputError(400, "En fazla 6 fotoğraf eklenebilir.");
    const result = await withTransaction(async (q) => {
      const importId = randomUUID();
      const now = new Date();
      const photoNote = input.images.length > 0 ? "Fotoğraf listesi" : "";
      const note = [input.note.trim(), photoNote].filter(Boolean).join(" · ").slice(0, 2000);
      await q(
        `insert into stock_imports (id, stage, happened_at, movement_type, party, note, created_at)
         values ($1,$2,$3,$4,$5,$6,$7)`,
        [importId, stage, input.happenedAt.toISOString(), input.type, input.party, note, now.toISOString()],
      );
      for (const [position, image] of input.images.entries()) {
        await q(
          `insert into stock_import_images (id, import_id, position, content_type, bytes) values ($1,$2,$3,$4,$5)`,
          [randomUUID(), importId, position, image.mime, image.bytes],
        );
      }
      const skuRows = await q<{ sku: string }>("select sku from products where stage = $1", [stage]);
      const taken = new Set(skuRows.map((row) => row.sku.toLocaleLowerCase("tr-TR")));
      const productCount = await countOf(q, "select count(*)::int as n from products where stage = $1", [stage]);
      const resolved: { product: ProductRow; milli: number }[] = [];
      let created = 0;
      for (const row of input.rows) {
        if (input.type === "giris" && row.milli <= 0) throw new InputError(400, "Giriş miktarı sıfırdan büyük olmalı.");
        if (input.type === "sayim" && row.milli < 0) throw new InputError(400, "Sayılan miktar negatif olamaz.");
        if (row.productId) {
          const found = await q<ProductRow>("select * from products where id = $1 and stage = $2", [row.productId, stage]);
          if (!found[0]) throw new InputError(404, "Ürün bulunamadı.");
          resolved.push({ product: found[0], milli: row.milli });
          continue;
        }
        if (productCount + created >= MAX_PRODUCTS) throw new InputError(400, "Ürün sınırına ulaşıldı.");
        let sku = asciiSku(row.name);
        let suffix = 2;
        while (taken.has(sku.toLocaleLowerCase("tr-TR"))) {
          sku = `${asciiSku(row.name).slice(0, 20)}-${suffix}`;
          suffix += 1;
        }
        taken.add(sku.toLocaleLowerCase("tr-TR"));
        const id = randomUUID();
        const createdAt = now.toISOString();
        await q(
          `insert into products (id, stage, name, sku, barcode, category, unit, location, min_stock, notes, created_at, updated_at)
           values ($1,$2,$3,$4,null,$5,$6,'',0,'',$7,$7)`,
          [id, stage, row.name, sku, row.category || "Genel", row.unit, createdAt],
        );
        created += 1;
        resolved.push({
          product: {
            id,
            name: row.name,
            sku,
            barcode: null,
            category: row.category || "Genel",
            unit: row.unit,
            location: "",
            min_stock: "0",
            notes: "",
            updated_at: createdAt,
          },
          milli: row.milli,
        });
      }
      const ids = [...new Set(resolved.map((item) => item.product.id))].sort();
      for (const id of ids) await lockProduct(q, stage, id);
      for (const [index, item] of resolved.entries()) {
        const existing = await q<MovementRow>("select * from movements where product_id = $1 and stage = $2", [item.product.id, stage]);
        const id = randomUUID();
        const createdAt = new Date(now.getTime() + index);
        const draft: StockMove = {
          id,
          type: input.type,
          milli: item.milli,
          happenedAt: input.happenedAt.getTime(),
          createdAt: createdAt.getTime(),
        };
        assertStock([...existing.map(rowToMove), draft], id, item.product.unit, "save");
        await q(
          `insert into movements (id, stage, product_id, type, quantity, happened_at, note, party, created_at, import_id, actor_name)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [
            id,
            stage,
            item.product.id,
            input.type,
            milliToDb(item.milli),
            input.happenedAt.toISOString(),
            note,
            input.party,
            createdAt.toISOString(),
            importId,
            input.actorName?.trim() || GUEST_NAME,
          ],
        );
      }
      return { importId, count: resolved.length, createdProducts: created };
    });
    return { ok: true as const, ...result };
  } catch (error) {
    return failure(error);
  }
}

export async function readImportImage(stage: Stage, importId: string, position: number) {
  try {
    const rows = await sql<{ content_type: string; bytes: Uint8Array | Buffer }>(
      `select i.content_type, i.bytes
       from stock_import_images i
       join stock_imports s on s.id = i.import_id
       where s.id = $1 and s.stage = $2 and i.position = $3`,
      [importId, stage, position],
    );
    const row = rows[0];
    if (!row) return { ok: false as const, status: 404, error: "Fotoğraf bulunamadı." };
    const bytes = row.bytes instanceof Uint8Array ? row.bytes : new Uint8Array(row.bytes);
    return { ok: true as const, contentType: row.content_type, bytes };
  } catch (error) {
    return failure(error);
  }
}

export async function deleteMovement(stage: Stage, id: string) {
  try {
    await withTransaction(async (q) => {
      const currentRows = await q<MovementRow>("select * from movements where id = $1 and stage = $2 for update", [id, stage]);
      const current = currentRows[0];
      if (!current) throw new InputError(404, "Hareket bulunamadı.");
      const product = await lockProduct(q, stage, current.product_id);
      if (!product) throw new InputError(404, "Ürün bulunamadı.");
      const moves = (await q<MovementRow>("select * from movements where product_id = $1 and stage = $2", [current.product_id, stage]))
        .map(rowToMove)
        .filter((move) => move.id !== id);
      assertStock(moves, id, product.unit, "delete");
      await q("delete from movements where id = $1 and stage = $2", [id, stage]);
    });
    return { ok: true as const };
  } catch (error) {
    return failure(error);
  }
}
