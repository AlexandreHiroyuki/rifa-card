import { loadDotenv } from "./lib/load-dotenv.js";

loadDotenv();

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 3001),
  organizationName: required("ORGANIZATION_NAME"),
  eventTitle: required("EVENT_TITLE"),
  publicAppUrl: required("PUBLIC_APP_URL").replace(/\/$/, ""),
  databaseUrl: required("DATABASE_URL"),
  pixKey: required("PIX_KEY"),
  pixMerchantName: required("PIX_MERCHANT_NAME"),
  pixMerchantCity: required("PIX_MERCHANT_CITY"),
  /** Mensagem exibida ao pagador no PIX (infoAdicional / EMV 26-02). */
  pixMessage: process.env.PIX_MESSAGE?.trim() || "",
  dashboardSecret: required("DASHBOARD_SECRET"),
  cookieSecure: process.env.COOKIE_SECURE === "true",
  rafflePrefix: process.env.RAFFLE_PREFIX?.trim() || "10",
};

export const DASHBOARD_COOKIE = "rifa_dashboard";
