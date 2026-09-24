import { and, asc, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import {
  DEFAULT_RAFFLE_PREFIX,
  formatRaffleNumber,
  getCardByIndex,
  getDiscount,
  getTotalPrice,
  getUnitPrice,
  pickRandomCardIndex,
  UNDRAWN_CARD_INDEX,
  type CreateOrderInput,
} from "@rifa-card/shared";
import { db } from "../db/index.js";
import { orders, raffles, users, type User } from "../db/schema.js";
import { env } from "../env.js";
import { buildPixPayload } from "../lib/pix.js";

function money(value: number): string {
  return value.toFixed(2);
}

async function findUserByContact(
  phone: string | null,
  instagram: string | null,
): Promise<User | null> {
  if (phone) {
    const [byPhone] = await db
      .select()
      .from(users)
      .where(eq(users.phone, phone))
      .limit(1);
    if (byPhone) return byPhone;
  }
  if (instagram) {
    const [byIg] = await db
      .select()
      .from(users)
      .where(eq(users.instagram, instagram))
      .limit(1);
    if (byIg) return byIg;
  }
  return null;
}

async function upsertBuyer(input: CreateOrderInput): Promise<User> {
  const existing = await findUserByContact(input.phone, input.instagram);

  if (!existing) {
    const [created] = await db
      .insert(users)
      .values({
        name: input.name,
        phone: input.phone,
        instagram: input.instagram,
      })
      .returning();
    return created;
  }

  let nextPhone = existing.phone;
  let nextInstagram = existing.instagram;

  // Fill empty contact fields only when they don't collide with another user
  if (!existing.phone && input.phone) {
    const [conflict] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.phone, input.phone))
      .limit(1);
    if (!conflict) nextPhone = input.phone;
  }
  if (!existing.instagram && input.instagram) {
    const [conflict] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.instagram, input.instagram))
      .limit(1);
    if (!conflict) nextInstagram = input.instagram;
  }

  const [updated] = await db
    .update(users)
    .set({
      name: input.name,
      phone: nextPhone,
      instagram: nextInstagram,
    })
    .where(eq(users.id, existing.id))
    .returning();

  return updated;
}

async function allocateRaffleNumbers(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  quantity: number,
  userId: string,
  orderId: string,
  confirmedAt: Date,
): Promise<string[]> {
  const prefix = env.rafflePrefix || DEFAULT_RAFFLE_PREFIX;

  // Only confirmed orders own raffle rows — lock to keep the sequence contiguous
  await tx.execute(sql`SELECT number FROM raffles FOR UPDATE`);

  const existing = await tx.select({ number: raffles.number }).from(raffles);

  let maxSeq = 0;
  for (const row of existing) {
    const parts = row.number.split("-");
    const n = Number(parts[parts.length - 1]);
    if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
  }

  const numbers: string[] = [];
  for (let i = 1; i <= quantity; i += 1) {
    const seq = maxSeq + i;
    if (seq > 999_999) {
      throw new Error("Limite de números de rifa excedido");
    }
    numbers.push(formatRaffleNumber(prefix, seq));
  }

  await tx.insert(raffles).values(
    numbers.map((number) => ({
      number,
      userId,
      orderId,
      orderedAt: confirmedAt,
      confirmedAt,
    })),
  );

  return numbers;
}

function pixForOrder(orderId: string, amount: number): string {
  return buildPixPayload({
    key: env.pixKey,
    merchantName: env.pixMerchantName,
    merchantCity: env.pixMerchantCity,
    amount,
    txid: orderId.replace(/-/g, "").slice(0, 25),
    message: env.pixMessage || undefined,
  });
}

export async function createOrder(input: CreateOrderInput) {
  const user = await upsertBuyer(input);
  const unitPrice = getUnitPrice(input.quantity);
  const totalAmount = getTotalPrice(input.quantity);
  const discount = getDiscount(input.quantity);

  const [order] = await db
    .insert(orders)
    .values({
      userId: user.id,
      quantity: String(input.quantity),
      unitPrice: money(unitPrice),
      totalAmount: money(totalAmount),
      status: "pending",
    })
    .returning();

  // Numbers are assigned only when the seller confirms payment
  const pixCopyPaste = pixForOrder(order.id, totalAmount);

  return {
    orderId: order.id,
    userId: user.id,
    userName: user.name,
    quantity: input.quantity,
    unitPrice,
    totalAmount,
    discount,
    numbers: [] as string[],
    pixCopyPaste,
    status: order.status,
    createdAt: order.createdAt.toISOString(),
  };
}

export async function getOrderById(orderId: string) {
  const [row] = await db
    .select({
      order: orders,
      user: users,
    })
    .from(orders)
    .innerJoin(users, eq(orders.userId, users.id))
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!row) return null;

  const numbers = await db
    .select({ number: raffles.number })
    .from(raffles)
    .where(eq(raffles.orderId, orderId))
    .orderBy(asc(raffles.number));

  const totalAmount = Number(row.order.totalAmount);
  const unitPrice = Number(row.order.unitPrice);
  const quantity = Number(row.order.quantity);

  return {
    orderId: row.order.id,
    userId: row.user.id,
    userName: row.user.name,
    quantity,
    unitPrice,
    totalAmount,
    discount: getDiscount(quantity),
    numbers: numbers.map((n) => n.number),
    pixCopyPaste:
      row.order.status === "pending"
        ? pixForOrder(row.order.id, totalAmount)
        : null,
    status: row.order.status,
    createdAt: row.order.createdAt.toISOString(),
    organizationName: env.organizationName,
    eventTitle: env.eventTitle,
  };
}

export async function getWallet(userId: string) {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) return null;

  const pendingOrders = await db
    .select()
    .from(orders)
    .where(and(eq(orders.userId, userId), eq(orders.status, "pending")))
    .orderBy(desc(orders.createdAt));

  const pending = await Promise.all(
    pendingOrders.map(async (order) => {
      const numbers = await db
        .select({ number: raffles.number })
        .from(raffles)
        .where(eq(raffles.orderId, order.id))
        .orderBy(asc(raffles.number));

      const totalAmount = Number(order.totalAmount);
      return {
        orderId: order.id,
        quantity: Number(order.quantity),
        totalAmount,
        numbers: numbers.map((n) => n.number),
        pixCopyPaste: pixForOrder(order.id, totalAmount),
        createdAt: order.createdAt.toISOString(),
      };
    }),
  );

  const confirmed = await db
    .select({ number: raffles.number, cardIndex: raffles.cardIndex })
    .from(raffles)
    .where(and(eq(raffles.userId, userId), isNotNull(raffles.confirmedAt)))
    .orderBy(asc(raffles.number));

  return {
    user: {
      id: user.id,
      name: user.name,
      instagram: user.instagram,
      phone: user.phone,
    },
    pending,
    confirmed: confirmed.map((r) => ({
      number: r.number,
      cardIndex: r.cardIndex,
    })),
    confirmedNumbers: confirmed.map((r) => r.number),
    organizationName: env.organizationName,
    eventTitle: env.eventTitle,
    walletUrl: `${env.publicAppUrl}/carteira/${user.id}`,
  };
}

export async function drawRaffleCard(userId: string, raffleNumber: string) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(raffles)
      .where(
        and(eq(raffles.number, raffleNumber), eq(raffles.userId, userId)),
      )
      .limit(1);

    if (!row) {
      return {
        ok: false as const,
        error: "Número não encontrado nesta carteira",
        status: 404 as const,
      };
    }
    if (!row.confirmedAt) {
      return {
        ok: false as const,
        error: "Só é possível sortear cartas de números confirmados",
        status: 400 as const,
      };
    }

    if (row.cardIndex !== UNDRAWN_CARD_INDEX) {
      const card = getCardByIndex(row.cardIndex);
      return {
        ok: true as const,
        number: row.number,
        cardIndex: row.cardIndex,
        card: card ?? null,
        alreadyDrawn: true as const,
      };
    }

    const cardIndex = pickRandomCardIndex();
    const [updated] = await tx
      .update(raffles)
      .set({ cardIndex })
      .where(
        and(
          eq(raffles.number, raffleNumber),
          eq(raffles.userId, userId),
          eq(raffles.cardIndex, UNDRAWN_CARD_INDEX),
        ),
      )
      .returning();

    if (!updated) {
      const [again] = await tx
        .select()
        .from(raffles)
        .where(eq(raffles.number, raffleNumber))
        .limit(1);
      const card = again ? getCardByIndex(again.cardIndex) : undefined;
      return {
        ok: true as const,
        number: raffleNumber,
        cardIndex: again?.cardIndex ?? cardIndex,
        card: card ?? null,
        alreadyDrawn: true as const,
      };
    }

    return {
      ok: true as const,
      number: updated.number,
      cardIndex: updated.cardIndex,
      card: getCardByIndex(updated.cardIndex) ?? null,
      alreadyDrawn: false as const,
    };
  });
}

async function attachOrderDetails(orderRows: (typeof orders.$inferSelect)[]) {
  if (orderRows.length === 0) return [];

  const userIds = [...new Set(orderRows.map((o) => o.userId))];
  const orderIds = orderRows.map((o) => o.id);

  const userRows = await db
    .select()
    .from(users)
    .where(inArray(users.id, userIds));
  const userMap = new Map(userRows.map((u) => [u.id, u]));

  const raffleRows = await db
    .select()
    .from(raffles)
    .where(inArray(raffles.orderId, orderIds))
    .orderBy(asc(raffles.number));

  const byOrder = new Map<string, string[]>();
  for (const r of raffleRows) {
    const list = byOrder.get(r.orderId) ?? [];
    list.push(r.number);
    byOrder.set(r.orderId, list);
  }

  return orderRows.map((order) => {
    const user = userMap.get(order.userId)!;
    return {
      orderId: order.id,
      status: order.status,
      quantity: Number(order.quantity),
      unitPrice: Number(order.unitPrice),
      totalAmount: Number(order.totalAmount),
      createdAt: order.createdAt.toISOString(),
      confirmedAt: order.confirmedAt?.toISOString() ?? null,
      numbers: byOrder.get(order.id) ?? [],
      user: {
        id: user.id,
        name: user.name,
        instagram: user.instagram,
        phone: user.phone,
        walletUrl: `${env.publicAppUrl}/carteira/${user.id}`,
      },
    };
  });
}

export async function listDashboardOrders() {
  const pendingRows = await db
    .select()
    .from(orders)
    .where(eq(orders.status, "pending"))
    .orderBy(desc(orders.createdAt));

  const confirmedRows = await db
    .select()
    .from(orders)
    .where(eq(orders.status, "confirmed"))
    .orderBy(desc(orders.confirmedAt));

  return {
    pending: await attachOrderDetails(pendingRows),
    confirmed: await attachOrderDetails(confirmedRows),
  };
}

export async function confirmOrder(orderId: string) {
  return db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!order) {
      return {
        ok: false as const,
        error: "Pedido não encontrado",
        status: 404 as const,
      };
    }
    if (order.status !== "pending") {
      return {
        ok: false as const,
        error: "Só é possível confirmar pedidos pendentes",
        status: 400 as const,
      };
    }

    const now = new Date();

    // Legacy pending orders may already have reserved rows — just stamp them.
    // New flow: allocate contiguous numbers only at confirmation time.
    const existingForOrder = await tx
      .select({ number: raffles.number })
      .from(raffles)
      .where(eq(raffles.orderId, orderId));

    let numbers: string[];
    if (existingForOrder.length > 0) {
      await tx
        .update(raffles)
        .set({ confirmedAt: now })
        .where(eq(raffles.orderId, orderId));
      numbers = existingForOrder.map((r) => r.number);
    } else {
      numbers = await allocateRaffleNumbers(
        tx,
        Number(order.quantity),
        order.userId,
        order.id,
        now,
      );
    }

    await tx
      .update(orders)
      .set({ status: "confirmed", confirmedAt: now })
      .where(eq(orders.id, orderId));

    return { ok: true as const, numbers };
  });
}

export async function cancelOrder(orderId: string) {
  return db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!order) {
      return {
        ok: false as const,
        error: "Pedido não encontrado",
        status: 404 as const,
      };
    }
    if (order.status !== "pending") {
      return {
        ok: false as const,
        error: "Só é possível cancelar pedidos pendentes",
        status: 400 as const,
      };
    }

    // New flow has no rows yet; delete still clears any legacy reservations
    await tx.delete(raffles).where(eq(raffles.orderId, orderId));
    await tx
      .update(orders)
      .set({ status: "cancelled" })
      .where(eq(orders.id, orderId));

    return { ok: true as const };
  });
}
