import { defaultRafflePrefix } from "@rifa-card/shared";
import { loadDotenv } from "./lib/load-dotenv.js";

loadDotenv();

export type AppEnv = {
  port: number;
  organizationName: string;
  eventTitle: string;
  publicAppUrl: string;
  databaseUrl: string;
  pixKey: string;
  pixMerchantName: string;
  pixMerchantCity: string;
  pixMessage: string;
  cookieSecure: boolean;
  rafflePrefix: string;
  githubClientId: string;
  githubClientSecret: string;
  githubAllowedLogins: string[];
  sessionSecret: string;
  githubRedirectUri: string;
};

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function parseAllowedLogins(raw: string | undefined): string[] {
  if (!raw?.trim()) return [];
  return raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

function resolvePublicAppUrl(): string {
  const explicit = process.env.PUBLIC_APP_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, "");

  const vercelHost =
    process.env.VERCEL_URL?.trim() ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelHost) {
    const host = vercelHost.replace(/^https?:\/\//, "").replace(/\/$/, "");
    return `https://${host}`;
  }

  throw new Error("Missing required environment variable: PUBLIC_APP_URL");
}

function buildEnv(): AppEnv {
  const publicAppUrl = resolvePublicAppUrl();
  return {
    port: Number(process.env.PORT ?? 3001),
    organizationName: required("ORGANIZATION_NAME"),
    eventTitle: required("EVENT_TITLE"),
    publicAppUrl,
    databaseUrl: required("DATABASE_URL"),
    pixKey: required("PIX_KEY"),
    pixMerchantName: required("PIX_MERCHANT_NAME"),
    pixMerchantCity: required("PIX_MERCHANT_CITY"),
    pixMessage: process.env.PIX_MESSAGE?.trim() || "",
    cookieSecure:
      process.env.COOKIE_SECURE === "true" ||
      (process.env.COOKIE_SECURE !== "false" && process.env.VERCEL === "1"),
    rafflePrefix: process.env.RAFFLE_PREFIX?.trim() || defaultRafflePrefix(),
    githubClientId: required("GITHUB_CLIENT_ID"),
    githubClientSecret: required("GITHUB_CLIENT_SECRET"),
    githubAllowedLogins: parseAllowedLogins(process.env.GITHUB_ALLOWED_LOGINS),
    sessionSecret: required("SESSION_SECRET"),
    githubRedirectUri:
      process.env.GITHUB_REDIRECT_URI?.trim() ||
      `${publicAppUrl}/api/auth/github/callback`,
  };
}

let cached: AppEnv | undefined;

/** Validate/load env on first use so the Vercel entry can catch boot errors. */
export function getEnv(): AppEnv {
  if (!cached) cached = buildEnv();
  return cached;
}

export const env: AppEnv = new Proxy({} as AppEnv, {
  get(_target, prop, receiver) {
    return Reflect.get(getEnv(), prop, receiver);
  },
});

export const DASHBOARD_COOKIE = "rifa_dashboard";
export const GITHUB_OAUTH_STATE_COOKIE = "rifa_github_oauth_state";
