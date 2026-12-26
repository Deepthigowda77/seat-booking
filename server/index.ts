import { Hono } from "hono";
import { and, asc, eq, gt, lte, or, sql } from "drizzle-orm";
import { db } from "./db";
import { seats, holds, payments } from "./schema";
import page from "../web/index.html";

const app = new Hono();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

app.get("/seats", async (c) => {
  // An expired hold is reported as free (rule 2).
  const rows = await db.select({
    id: seats.id,
    status: sql<string>`case when ${seats.status} = 'held' and ${seats.expiresAt} <= now() then 'free' else ${seats.status} end`,
  }).from(seats).orderBy(asc(seats.id));
  return c.json(rows);
});

app.post("/holds", async (c) => {
  const body = await c.req.json().catch(() => null);
  const seatId = body?.seatId;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!Number.isInteger(seatId) || seatId < 1 || seatId > 100 || !name)
    return c.json({ error: "name and seatId (1-100) are required" }, 400);

  const holdId = crypto.randomUUID();
  const hold = await db.transaction(async (tx) => {
    // Atomic check-and-claim (rule 1). Postgres locks the row; waiters re-check WHERE.
    const [seat] = await tx.update(seats)
      .set({ status: "held", holdId, expiresAt: sql`now() + interval '5 minutes'` })
      .where(and(eq(seats.id, seatId),
        or(eq(seats.status, "free"), and(eq(seats.status, "held"), lte(seats.expiresAt, sql`now()`)))))
      .returning();
    if (!seat) return null;
    await tx.insert(holds).values({ id: holdId, seatId, name, expiresAt: seat.expiresAt! });
    return { holdId, seatId, expiresAt: seat.expiresAt };
  });
  return hold ? c.json(hold, 201) : c.json({ error: "Seat is not available" }, 409);
});

app.post("/payments", async (c) => {
  const body = await c.req.json().catch(() => null);
  const holdId = body?.holdId;
  if (typeof holdId !== "string" || !UUID.test(holdId) || body.amount !== 499)
    return c.json({ error: "valid holdId and amount 499 are required" }, 400);
  const [hold] = await db.select().from(holds).where(eq(holds.id, holdId));
  if (!hold) return c.json({ error: "Hold not found" }, 404);

  const result = await db.transaction(async (tx) => {
    // Claim the payment first (rule 3). A concurrent duplicate waits here, then inserts nothing.
    const [created] = await tx.insert(payments)
      .values({ holdId, amount: 499, status: "pending" })
      .onConflictDoNothing({ target: payments.holdId }).returning();
    if (!created) {
      const [old] = await tx.select().from(payments).where(eq(payments.holdId, holdId));
      return { transactionId: old!.id, status: old!.status };
    }
    const [booked] = await tx.update(seats).set({ status: "booked", expiresAt: null })
      .where(and(eq(seats.holdId, holdId), eq(seats.status, "held"), gt(seats.expiresAt, sql`now()`)))
      .returning();
    const status = booked ? "success" as const : "failed" as const; // failed = hold expired
    await tx.update(payments).set({ status }).where(eq(payments.id, created.id));
    return { transactionId: created.id, status };
  });
  return c.json(result);
});

const server = Bun.serve({ hostname: "0.0.0.0", port: Number(process.env.PORT) || 3000, routes: { "/": page }, fetch: app.fetch });
console.log(`Running on ${server.url}`);
