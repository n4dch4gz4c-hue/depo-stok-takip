import { TYPE_LABEL, formatDateTime } from "./format";
import { milliToDb } from "./stock";
import type { MovementJson, ProductJson } from "./data";

function xml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function csvText(value: string): string {
  const clean = value.replace(/[\r\n]+/g, " ");
  const safe = /^[=+\-@\t]/.test(clean) ? `'${clean}` : clean;
  return /[;"]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function csvMilli(milli: number): string {
  return milliToDb(milli).replace(".", ",");
}

function workbook(name: string, headers: string[], rows: string[]): string {
  const head = `<Row>${headers.map((header) => `<Cell><Data ss:Type="String">${xml(header)}</Data></Cell>`).join("")}</Row>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Worksheet ss:Name="${xml(name)}"><Table>${head}${rows.join("")}</Table></Worksheet>
</Workbook>`;
}

function textCell(value: string): string {
  return `<Cell><Data ss:Type="String">${xml(value)}</Data></Cell>`;
}

function numberCell(milli: number): string {
  return `<Cell><Data ss:Type="Number">${milliToDb(milli)}</Data></Cell>`;
}

export function productsCsv(products: ProductJson[]): string {
  const header = ["Ad", "Stok kodu", "Barkod", "Kategori", "Birim", "Raf", "Minimum stok", "Mevcut stok", "Kritik", "Not"];
  const lines = products.map((product) =>
    [
      csvText(product.name),
      csvText(product.sku),
      csvText(product.barcode ?? ""),
      csvText(product.category),
      csvText(product.unit),
      csvText(product.location),
      csvMilli(product.minStockMilli),
      csvMilli(product.stockMilli),
      product.critical ? "Evet" : "Hayır",
      csvText(product.notes),
    ].join(";"),
  );
  return `\uFEFF${[header.join(";"), ...lines].join("\r\n")}`;
}

export function productsXls(products: ProductJson[]): string {
  const headers = ["Ad", "Stok kodu", "Barkod", "Kategori", "Birim", "Raf", "Minimum stok", "Mevcut stok", "Kritik", "Not"];
  const rows = products.map(
    (product) =>
      `<Row>${textCell(product.name)}${textCell(product.sku)}${textCell(product.barcode ?? "")}${textCell(product.category)}${textCell(product.unit)}${textCell(product.location)}${numberCell(product.minStockMilli)}${numberCell(product.stockMilli)}${textCell(product.critical ? "Evet" : "Hayır")}${textCell(product.notes)}</Row>`,
  );
  return workbook("Ürünler", headers, rows);
}

export function movementsCsv(movements: MovementJson[]): string {
  const header = ["Tarih", "Ürün", "Stok kodu", "Tür", "Miktar", "Birim", "Fark", "İşlem sonrası stok", "Taraf", "Not"];
  const lines = movements.map((movement) =>
    [
      csvText(formatDateTime(movement.happenedAt)),
      csvText(movement.productName),
      csvText(movement.sku),
      csvText(TYPE_LABEL[movement.type]),
      csvMilli(movement.quantityMilli),
      csvText(movement.unit),
      csvMilli(movement.deltaMilli),
      csvMilli(movement.stockAfterMilli),
      csvText(movement.party),
      csvText(movement.note),
    ].join(";"),
  );
  return `\uFEFF${[header.join(";"), ...lines].join("\r\n")}`;
}

export function movementsXls(movements: MovementJson[]): string {
  const headers = ["Tarih", "Ürün", "Stok kodu", "Tür", "Miktar", "Birim", "Fark", "İşlem sonrası stok", "Taraf", "Not"];
  const rows = movements.map(
    (movement) =>
      `<Row>${textCell(formatDateTime(movement.happenedAt))}${textCell(movement.productName)}${textCell(movement.sku)}${textCell(TYPE_LABEL[movement.type])}${numberCell(movement.quantityMilli)}${textCell(movement.unit)}${numberCell(movement.deltaMilli)}${numberCell(movement.stockAfterMilli)}${textCell(movement.party)}${textCell(movement.note)}</Row>`,
  );
  return workbook("Hareketler", headers, rows);
}
