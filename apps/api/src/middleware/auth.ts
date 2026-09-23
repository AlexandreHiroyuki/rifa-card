import type { Context, Next } from "hono";
import { getCookie } from "hono/cookie";
import { DASHBOARD_COOKIE, env } from "../env.js";
import { readDashboardSession } from "../lib/session.js";

export type DashboardAuthUser = {
  githubId: string;
  login: string;
};

declare module "hono" {
  interface ContextVariableMap {
    dashboardUser: DashboardAuthUser;
  }
}

export function getDashboardUserFromCookie(
  c: Context,
): DashboardAuthUser | null {
  const session = readDashboardSession(
    getCookie(c, DASHBOARD_COOKIE),
    env.sessionSecret,
  );
  if (!session) return null;
  return { githubId: session.githubId, login: session.login };
}

export async function requireDashboardAuth(c: Context, next: Next) {
  const user = getDashboardUserFromCookie(c);
  if (!user) {
    return c.json({ error: "Não autorizado" }, 401);
  }
  c.set("dashboardUser", user);
  await next();
}
