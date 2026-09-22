import type { Context, Next } from "hono";
import { getCookie } from "hono/cookie";
import { DASHBOARD_COOKIE, env } from "../env.js";

export async function requireDashboardAuth(c: Context, next: Next) {
  const cookie = getCookie(c, DASHBOARD_COOKIE);
  if (cookie !== env.dashboardSecret) {
    return c.json({ error: "Não autorizado" }, 401);
  }
  await next();
}
