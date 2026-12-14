import "server-only";
import { CATALOG } from "./catalog";
import { readFormLocally, tesseractAvailable } from "./form-ocr";
import { parseVisionPayload, type ParsedPhotoList } from "./vision-parse";

export class VisionError extends Error {
  code: "missing_key" | "upstream" | "unreadable";
  constructor(code: VisionError["code"], message: string) {
    super(message);
    this.name = "VisionError";
    this.code = code;
  }
}

export type PhotoRead = ParsedPhotoList & { reader: "grok" | "local" };

const PROMPT = `Bu fotoğraf bir restoran malzeme fişidir. Üstte "TARİH:" satırı vardır. Altında iki sütun basılı ürün adı vardır. Her adın sağındaki boş hücreye miktar, bazen de birim (adet, koli, kg, paket, rulo, litre) el yazısıyla yazılır.

Kurallar:
- Sol sütunu yukarıdan aşağı, sonra sağ sütunu yukarıdan aşağı oku.
- Miktar hücresi boşsa o satırı JSON'a koyma. Miktar uydurma.
- Ürün adını fişteki basılı yazıma olabildiğince yakın tut.
- Yalnızca sayı varsa unit null olsun. Birim yazıldıysa unit alanına yaz.
- TARİH doluysa date alanını YYYY-MM-DD yap. Boşsa null.
- quantity alanı birim içermesin. Türkçe virgül ondalık olabilir.
- Yalnızca JSON döndür: {"date": string | null, "rows": [{"name": string, "quantity": string, "unit": string | null}]}

Fişteki basılı adlar şunlar olabilir:
${CATALOG.map((item) => item.name).join("\n")}`;

function key(): string {
  return process.env.XAI_API_KEY?.trim() ?? "";
}

async function askGrok(images: { mime: string; data: Uint8Array }[]): Promise<string> {
  const content: unknown[] = images.map((image) => ({
    type: "image_url",
    image_url: { url: `data:${image.mime};base64,${Buffer.from(image.data).toString("base64")}`, detail: "high" },
  }));
  content.push({ type: "text", text: PROMPT });
  const bodies = [
    { model: "grok-4.7", reasoning_effort: "low", temperature: 0, response_format: { type: "json_object" }, messages: [{ role: "user", content }] },
    { model: "grok-4.7", temperature: 0, messages: [{ role: "user", content }] },
  ];
  let lastStatus = 0;
  for (const [index, body] of bodies.entries()) {
    const response = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: { authorization: `Bearer ${key()}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(55000),
    });
    lastStatus = response.status;
    if (response.status === 400 && index === 0) continue;
    if (response.status === 401 || response.status === 403) {
      throw new VisionError("upstream", "xAI anahtarı geçersiz. Apps > App Secrets altından XAI_API_KEY değerini kontrol edin.");
    }
    if (!response.ok) {
      throw new VisionError("upstream", "Fotoğraf okunamadı. Biraz sonra yeniden deneyin.");
    }
    const payload = (await response.json()) as { choices?: { message?: { content?: unknown } }[] };
    const message = payload.choices?.[0]?.message?.content;
    if (typeof message === "string" && message.trim()) return message;
    if (Array.isArray(message)) {
      const text = message
        .map((part) => (typeof part === "object" && part && "text" in part && typeof part.text === "string" ? part.text : ""))
        .join("\n")
        .trim();
      if (text) return text;
    }
    throw new VisionError("unreadable", "Fotoğraftaki liste okunamadı.");
  }
  console.error("vision request failed", lastStatus);
  throw new VisionError("upstream", "Fotoğraf okunamadı. Biraz sonra yeniden deneyin.");
}

export async function readStockPhotos(images: { mime: string; data: Uint8Array }[]): Promise<PhotoRead> {
  if (images.length === 0) throw new VisionError("unreadable", "Fotoğraf seçin.");
  if (key()) {
    try {
      const parsed = parseVisionPayload(await askGrok(images));
      return { ...parsed, reader: "grok" };
    } catch (error) {
      if (error instanceof VisionError) throw error;
      if (error instanceof SyntaxError) throw new VisionError("unreadable", "Fotoğraftaki liste okunamadı.");
      console.error("vision request failed", error instanceof Error ? error.name : "error");
      throw new VisionError("upstream", "Fotoğraf okunamadı. Biraz sonra yeniden deneyin.");
    }
  }
  if (await tesseractAvailable()) {
    try {
      const parsed = await readFormLocally(images.map((image) => image.data));
      return { ...parsed, reader: "local" };
    } catch (error) {
      console.error("local form read failed", error instanceof Error ? error.name : "error");
    }
  }
  throw new VisionError(
    "missing_key",
    "Fotoğraf okumak için xAI anahtarı gerekli. console.x.ai adresinden bir anahtar alıp XAI_API_KEY olarak kaydedin.",
  );
}
