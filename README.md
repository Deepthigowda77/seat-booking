# Seat Booking
Stack: React, Hono on Bun (TypeScript), PostgreSQL, Drizzle ORM.

Needs Bun 1.2+ and PostgreSQL (Docker shown).

    bun install
    cp .env.example .env
    docker compose up -d
    bun run db:push
    bun run db:seed
    bun run dev          # http://localhost:3000
    bun run race-test    # second terminal, while the server runs

API: GET /seats, POST /holds {seatId,name}, POST /payments {holdId,amount:499}

Design: conditional UPDATE for holds, lazy expiry, unique payments.hold_id for idempotency. Payment is simulated.
