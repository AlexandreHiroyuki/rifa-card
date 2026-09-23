import { createHmac, timingSafeEqual } from "node:crypto";

export type DashboardSession = {
  githubId: string;
  login: string;
  exp: number;
};

function sign(body: string, secret: string): string {
  return createHmac("sha256", secret).update(body).digest("base64url");
}

export function createDashboardSession(
  user: { githubId: string; login: string },
  secret: string,
  maxAgeSeconds = 60 * 60 * 24 * 30,
): string {
  const payload: DashboardSession = {
    githubId: user.githubId,
    login: user.login,
    exp: Math.floor(Date.now() / 1000) + maxAgeSeconds,
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${body}.${sign(body, secret)}`;
}

export function readDashboardSession(
  token: string | undefined,
  secret: string,
): DashboardSession | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;

  const expected = sign(body, secret);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8"),
    ) as DashboardSession;
    if (
      typeof payload.githubId !== "string" ||
      typeof payload.login !== "string" ||
      typeof payload.exp !== "number"
    ) {
      return null;
    }
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}
