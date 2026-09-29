import { defaultRafflePrefix } from '@rifa-card/shared';
import { loadDotenv } from './lib/load-dotenv.js';

loadDotenv();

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
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

function resolvePublicAppUrl(): string {
  const explicit = process.env.PUBLIC_APP_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, "");

  // Vercel injects host without scheme (prefer deployment URL for preview OAuth)
  const vercelHost =
    process.env.VERCEL_URL?.trim() ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelHost) {
    const host = vercelHost.replace(/^https?:\/\//, "").replace(/\/$/, "");
    return `https://${host}`;
  }

  throw new Error("Missing required environment variable: PUBLIC_APP_URL");
}

const publicAppUrl = resolvePublicAppUrl();

export const env = {
  port: Number(process.env.PORT ?? 3001),
  organizationName: required("ORGANIZATION_NAME"),
  eventTitle: required("EVENT_TITLE"),
  publicAppUrl,
  databaseUrl: required("DATABASE_URL"),
  pixKey: required("PIX_KEY"),
  pixMerchantName: required("PIX_MERCHANT_NAME"),
  pixMerchantCity: required("PIX_MERCHANT_CITY"),
  /** Mensagem exibida ao pagador no PIX (infoAdicional / EMV 26-02). */
  pixMessage: process.env.PIX_MESSAGE?.trim() || "",
  cookieSecure:
    process.env.COOKIE_SECURE === "true" ||
    (process.env.COOKIE_SECURE !== "false" && process.env.VERCEL === "1"),
  /** Seller code in raffle numbers (`{prefix}-{NNN}`). Default `10`. */
  rafflePrefix: process.env.RAFFLE_PREFIX?.trim() || defaultRafflePrefix(),

  githubClientId: required("GITHUB_CLIENT_ID"),
  githubClientSecret: required("GITHUB_CLIENT_SECRET"),
  /** Comma-separated GitHub usernames allowed on the dashboard. */
  githubAllowedLogins: parseAllowedLogins(process.env.GITHUB_ALLOWED_LOGINS),
  /** Used to HMAC-sign the dashboard session cookie. */
  sessionSecret: required("SESSION_SECRET"),
  githubRedirectUri:
    process.env.GITHUB_REDIRECT_URI?.trim() ||
    `${publicAppUrl}/api/auth/github/callback`,
};

export const DASHBOARD_COOKIE = 'rifa_dashboard';
export const GITHUB_OAUTH_STATE_COOKIE = 'rifa_github_oauth_state';
