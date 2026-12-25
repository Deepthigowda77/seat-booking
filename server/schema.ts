import { pgTable, integer, text, uuid, timestamp } from "drizzle-orm/pg-core";

// One row per physical seat: the single source of truth for who owns it.
export const seats = pgTable("seats", {
  id: integer("id").primaryKey(),
  status: text("status", { enum: ["free", "held", "booked"] }).notNull().default("free"),
  holdId: uuid("hold_id"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
});
export const holds = pgTable("holds", {
  id: uuid("id").primaryKey(),
  seatId: integer("seat_id").notNull().references(() => seats.id),
  name: text("name").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});
export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  holdId: uuid("hold_id").notNull().unique().references(() => holds.id), // blocks double payment
  amount: integer("amount").notNull(),
  status: text("status", { enum: ["pending", "success", "failed"] }).notNull(),
});
