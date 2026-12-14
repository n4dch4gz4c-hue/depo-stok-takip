import { formatDateTime, formatMilli } from "./format";
import type { Shortfall } from "./stock";

export function negativeDetail(gap: Shortfall, unit: string, focusId: string, action: "save" | "delete"): string {
  const before = formatMilli(gap.before);
  const quantity = formatMilli(gap.quantity);
  const when = formatDateTime(gap.at);
  if (action === "delete") {
    return `Bu hareket silinirse ${when} tarihindeki çıkış stoğu eksiye düşürür. O anda ${before} ${unit} kalır, çıkış ise ${quantity} ${unit}.`;
  }
  if (gap.id !== focusId) {
    return `Bu işlem ${when} tarihindeki çıkışı eksiye düşürür. O anda ${before} ${unit} kalır, çıkış ise ${quantity} ${unit}.`;
  }
  return `Bu tarih itibarıyla elde ${before} ${unit} var. ${quantity} ${unit} çıkış stoğu eksiye düşürür.`;
}
