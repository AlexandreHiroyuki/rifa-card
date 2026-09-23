export const UNIT_PRICE_SINGLE = 3.0;
export const UNIT_PRICE_BULK = 2.5;

export function getUnitPrice(quantity: number): number {
  return quantity >= 2 ? UNIT_PRICE_BULK : UNIT_PRICE_SINGLE;
}

export function getTotalPrice(quantity: number): number {
  return roundMoney(quantity * getUnitPrice(quantity));
}

export function getDiscount(quantity: number): number {
  if (quantity < 2) return 0;
  return roundMoney(quantity * (UNIT_PRICE_SINGLE - UNIT_PRICE_BULK));
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatBRL(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

/** Default seller code prefix (first vendor in the list). Format: `{prefix}-{NNN}`. */
export const DEFAULT_RAFFLE_PREFIX = "10";

/**
 * Seller identifier embedded in raffle numbers (`{prefix}-{NNN}`).
 * Usually 2 digits (`10`…`99`); from 100+ sellers it grows to 3+ digits (`100-001`).
 */
export function defaultRafflePrefix(): string {
  return DEFAULT_RAFFLE_PREFIX;
}

/** Formats as `{prefix}-{NNN}` e.g. `10-001`, `100-042`. */
export function formatRaffleNumber(prefix: string, sequence: number): string {
  return `${prefix}-${String(sequence).padStart(3, "0")}`;
}

export function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  return digits.length > 0 ? digits : null;
}

export function normalizeInstagram(
  instagram: string | null | undefined,
): string | null {
  if (!instagram) return null;
  const cleaned = instagram.trim().replace(/^@+/, "").toLowerCase();
  return cleaned.length > 0 ? cleaned : null;
}

export function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}
