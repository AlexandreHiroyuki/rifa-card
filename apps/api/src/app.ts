import { Hono } from "hono";
import { cors } from "hono/cors";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { createOrderSchema } from "@rifa-card/shared";
import { ZodError } from "zod";
import {
  DASHBOARD_COOKIE,
  GITHUB_OAUTH_STATE_COOKIE,
  env,
} from "./env.js";
import {
  getDashboardUserFromCookie,
  requireDashboardAuth,
} from "./middleware/auth.js";
import {
  cancelOrder,
  confirmOrder,
  createOrder,
  drawRaffleCard,
  getOrderById,
  getWallet,
  listDashboardOrders,
} from "./services/orders.js";
import {
  createGitHubAuthorizationURL,
  exchangeGitHubCode,
  fetchGitHubUser,
  generateOAuthState,
  isGitHubLoginAllowed,
} from "./lib/github.js";
import { createDashboardSession } from "./lib/session.js";

function zodErrorMessage(err: ZodError): string {
  return err.errors[0]?.message ?? "Dados inválidos";
}

const SESSION_MAX_AGE = 60 * 60 * 24 * 30;
const OAUTH_STATE_MAX_AGE = 60 * 10;

function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "Lax" as const,
    path: "/",
    secure: env.cookieSecure,
    maxAge: SESSION_MAX_AGE,
  };
}

export function createApp() {
  const routes = new Hono();

  routes.use(
    "*",
    cors({
      origin: (origin) => origin || env.publicAppUrl,
      credentials: true,
    }),
  );

  routes.get("/health", (c) => c.json({ ok: true }));

  routes.get("/config", (c) =>
    c.json({
      organizationName: env.organizationName,
      eventTitle: env.eventTitle,
      publicAppUrl: env.publicAppUrl,
    }),
  );

  routes.post("/orders", async (c) => {
    try {
      const body = await c.req.json();
      const input = createOrderSchema.parse(body);
      const result = await createOrder(input);
      return c.json(result, 201);
    } catch (err) {
      if (err instanceof ZodError) {
        return c.json({ error: zodErrorMessage(err) }, 400);
      }
      console.error(err);
      return c.json({ error: "Não foi possível criar o pedido" }, 500);
    }
  });

  routes.get("/orders/:orderId", async (c) => {
    const order = await getOrderById(c.req.param("orderId"));
    if (!order) {
      return c.json({ error: "Pedido não encontrado" }, 404);
    }
    return c.json(order);
  });

  routes.get("/wallet/:userId", async (c) => {
    const wallet = await getWallet(c.req.param("userId"));
    if (!wallet) {
      return c.json({ error: "Carteira não encontrada" }, 404);
    }
    return c.json(wallet);
  });

  routes.post("/wallet/:userId/raffles/:number/draw", async (c) => {
    const userId = c.req.param("userId");
    const number = decodeURIComponent(c.req.param("number"));
    const result = await drawRaffleCard(userId, number);
    if (!result.ok) {
      return c.json({ error: result.error }, result.status);
    }
    return c.json({
      number: result.number,
      cardIndex: result.cardIndex,
      card: result.card,
      alreadyDrawn: result.alreadyDrawn,
    });
  });

  routes.get("/auth/dashboard", (c) => {
    const user = getDashboardUserFromCookie(c);
    if (!user) {
      return c.json({ authenticated: false });
    }
    return c.json({
      authenticated: true,
      user: { id: user.githubId, login: user.login },
    });
  });

  routes.get("/auth/github", (c) => {
    if (env.githubAllowedLogins.length === 0) {
      return c.json(
        {
          error:
            "GITHUB_ALLOWED_LOGINS não configurado — nenhum usuário pode acessar o dashboard",
        },
        500,
      );
    }

    const state = generateOAuthState();
    const url = createGitHubAuthorizationURL(state);

    setCookie(c, GITHUB_OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      sameSite: "Lax",
      path: "/",
      secure: env.cookieSecure,
      maxAge: OAUTH_STATE_MAX_AGE,
    });

    return c.redirect(url.toString());
  });

  routes.get("/auth/github/callback", async (c) => {
    const code = c.req.query("code");
    const state = c.req.query("state");
    const storedState = getCookie(c, GITHUB_OAUTH_STATE_COOKIE);
    const dashboardUrl = `${env.publicAppUrl}/dashboard`;

    deleteCookie(c, GITHUB_OAUTH_STATE_COOKIE, { path: "/" });

    if (!code || !state || !storedState || state !== storedState) {
      return c.redirect(`${dashboardUrl}?auth_error=invalid_state`);
    }

    try {
      const accessToken = await exchangeGitHubCode(code);
      const ghUser = await fetchGitHubUser(accessToken);

      if (!isGitHubLoginAllowed(ghUser.login)) {
        return c.redirect(`${dashboardUrl}?auth_error=not_allowed`);
      }

      const session = createDashboardSession(
        {
          githubId: String(ghUser.id),
          login: ghUser.login,
        },
        env.sessionSecret,
        SESSION_MAX_AGE,
      );

      setCookie(c, DASHBOARD_COOKIE, session, sessionCookieOptions());
      return c.redirect(dashboardUrl);
    } catch (err) {
      console.error("GitHub OAuth callback failed", err);
      return c.redirect(`${dashboardUrl}?auth_error=oauth_failed`);
    }
  });

  routes.post("/auth/dashboard/logout", (c) => {
    deleteCookie(c, DASHBOARD_COOKIE, { path: "/" });
    return c.json({ ok: true });
  });

  routes.get("/dashboard/orders", requireDashboardAuth, async (c) => {
    const data = await listDashboardOrders();
    return c.json(data);
  });

  routes.post(
    "/dashboard/orders/:id/confirm",
    requireDashboardAuth,
    async (c) => {
      const result = await confirmOrder(c.req.param("id")!);
      if (!result.ok) {
        return c.json({ error: result.error }, result.status);
      }
      return c.json({ ok: true, numbers: result.numbers });
    },
  );

  routes.post(
    "/dashboard/orders/:id/cancel",
    requireDashboardAuth,
    async (c) => {
      const result = await cancelOrder(c.req.param("id")!);
      if (!result.ok) {
        return c.json({ error: result.error }, result.status);
      }
      return c.json({ ok: true });
    },
  );

  // Mount at /api (public URL) and / (Vercel may strip the /api rewrite prefix).
  const app = new Hono();
  app.route("/api", routes);
  app.route("/", routes);
  return app;
}
