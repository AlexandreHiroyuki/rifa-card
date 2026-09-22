import { Hono } from "hono";
import { cors } from "hono/cors";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import {
  createOrderSchema,
  dashboardLoginSchema,
} from "@rifa-card/shared";
import { ZodError } from "zod";
import { DASHBOARD_COOKIE, env } from "./env.js";
import { requireDashboardAuth } from "./middleware/auth.js";
import {
  cancelOrder,
  confirmOrder,
  createOrder,
  getOrderById,
  getWallet,
  listDashboardOrders,
} from "./services/orders.js";

function zodErrorMessage(err: ZodError): string {
  return err.errors[0]?.message ?? "Dados inválidos";
}

export function createApp() {
  const app = new Hono().basePath("/api");

  app.use(
    "*",
    cors({
      origin: (origin) => origin || env.publicAppUrl,
      credentials: true,
    }),
  );

  app.get("/health", (c) => c.json({ ok: true }));

  app.get("/config", (c) =>
    c.json({
      organizationName: env.organizationName,
      eventTitle: env.eventTitle,
      publicAppUrl: env.publicAppUrl,
    }),
  );

  app.post("/orders", async (c) => {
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

  app.get("/orders/:orderId", async (c) => {
    const order = await getOrderById(c.req.param("orderId"));
    if (!order) {
      return c.json({ error: "Pedido não encontrado" }, 404);
    }
    return c.json(order);
  });

  app.get("/wallet/:userId", async (c) => {
    const wallet = await getWallet(c.req.param("userId"));
    if (!wallet) {
      return c.json({ error: "Carteira não encontrada" }, 404);
    }
    return c.json(wallet);
  });

  app.get("/auth/dashboard", (c) => {
    const cookie = getCookie(c, DASHBOARD_COOKIE);
    return c.json({ authenticated: cookie === env.dashboardSecret });
  });

  app.post("/auth/dashboard", async (c) => {
    try {
      const body = await c.req.json();
      const { secret } = dashboardLoginSchema.parse(body);
      if (secret !== env.dashboardSecret) {
        return c.json({ error: "Senha incorreta" }, 401);
      }
      setCookie(c, DASHBOARD_COOKIE, env.dashboardSecret, {
        httpOnly: true,
        sameSite: "Lax",
        path: "/",
        secure: env.cookieSecure,
        maxAge: 60 * 60 * 24 * 30,
      });
      return c.json({ ok: true });
    } catch (err) {
      if (err instanceof ZodError) {
        return c.json({ error: zodErrorMessage(err) }, 400);
      }
      return c.json({ error: "Falha no login" }, 500);
    }
  });

  app.post("/auth/dashboard/logout", (c) => {
    deleteCookie(c, DASHBOARD_COOKIE, { path: "/" });
    return c.json({ ok: true });
  });

  app.get("/dashboard/orders", requireDashboardAuth, async (c) => {
    const data = await listDashboardOrders();
    return c.json(data);
  });

  app.post(
    "/dashboard/orders/:id/confirm",
    requireDashboardAuth,
    async (c) => {
      const result = await confirmOrder(c.req.param("id")!);
      if (!result.ok) {
        return c.json({ error: result.error }, result.status);
      }
      return c.json({ ok: true });
    },
  );

  app.post(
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

  return app;
}
