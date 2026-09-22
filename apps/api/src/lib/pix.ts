/**
 * Builds a static PIX BR Code (EMV) payload for copy-paste and QR.
 * Spec: Bacen BR Code / EMV QRCPS-MPM.
 */
function emv(id: string, value: string): string {
  const len = String(value.length).padStart(2, "0");
  return `${id}${len}${value}`;
}

function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if (crc & 0x8000) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function sanitizeMerchantField(value: string, max: number): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 ]/g, "")
    .toUpperCase()
    .slice(0, max);
}

/** EMV alphanumeric special (ans), single-byte only — required by PIX readers. */
function sanitizePixMessage(value: string, max: number): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 $%*+\-.\/:]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function buildPixPayload(options: {
  key: string;
  merchantName: string;
  merchantCity: string;
  amount: number;
  txid?: string;
  /** Payer-visible message (Merchant Account Information ID 02 / infoAdicional). */
  message?: string;
}): string {
  const amount = options.amount.toFixed(2);
  const gui = emv("00", "BR.GOV.BCB.PIX");
  const keyField = emv("01", options.key);

  // Template 26 max 99 chars; GUI + chave + infoAdicional share that budget.
  let messageField = "";
  const rawMessage = options.message?.trim();
  if (rawMessage) {
    const maxMessage = Math.max(0, Math.min(72, 99 - gui.length - keyField.length - 4));
    const message = sanitizePixMessage(rawMessage, maxMessage);
    if (message) {
      messageField = emv("02", message);
    }
  }

  const merchantAccount = gui + keyField + messageField;
  const additional =
    options.txid != null
      ? emv("05", options.txid.replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "RIFA")
      : emv("05", "***");

  const payloadWithoutCrc =
    emv("00", "01") +
    emv("26", merchantAccount) +
    emv("52", "0000") +
    emv("53", "986") +
    emv("54", amount) +
    emv("58", "BR") +
    emv("59", sanitizeMerchantField(options.merchantName, 25)) +
    emv("60", sanitizeMerchantField(options.merchantCity, 15)) +
    emv("62", additional) +
    "6304";

  return payloadWithoutCrc + crc16(payloadWithoutCrc);
}
