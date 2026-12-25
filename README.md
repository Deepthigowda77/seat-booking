# Seat Booking

A small demo app for reserving seats from a fixed pool of 100. Users pick a seat, hold it for five minutes, then complete a simulated payment (₹499) to book it. The UI shows live availability; holds and concurrent bookings are handled safely on the server.

## Technology

| Layer | Technology | Version (pinned / used in Docker) |
|-------|------------|-----------------------------------|
| Runtime | [Bun](https://bun.sh) (not Node.js) | **1.5+** (`oven/bun:1.5` in the app image) |
| Language | TypeScript | — |
| Frontend | React | 19 |
| Backend / HTTP | Hono on Bun | 4.x |
| Database | PostgreSQL | **17** (`postgres:17` in Compose) |
| ORM | Drizzle ORM + Drizzle Kit | 0.44 / 0.31 |

The app is a **single Bun process**: it serves the React UI and the REST API on one port. In Docker you get two services: `app` (UI + API) and `db` (PostgreSQL).

## Prerequisites (Docker)

- [Docker](https://docs.docker.com/get-docker/) with Docker Compose v2

You do not need Bun or Node.js installed on your machine if you only run via Docker.

## Run with Docker Compose

From this directory (the one that contains `docker-compose.yml`):

```bash
cd path/to/seat-booking/seat-booking
```

### Start

Build images (when the Dockerfile or app code changed) and run in the background:

```bash
docker compose up --build -d
```

On first start, the `app` service waits for PostgreSQL to be healthy, applies the schema (`db:push`), seeds 100 seats, then listens on port **3000**.

Open [http://localhost:3000](http://localhost:3000).

PostgreSQL is also published on **localhost:5432** (user `postgres`, password `postgres`, database `seats`) if you need direct DB access.

### Stop

Stop containers and remove the default Compose network (data in the anonymous Postgres volume is kept unless you remove volumes):

```bash
docker compose down
```

To stop without removing containers:

```bash
docker compose stop
```

Start again after a stop:

```bash
docker compose start
```

### Useful commands

```bash
docker compose logs -f app    # follow app logs
docker compose ps             # service status
```

### Automated tests (layout / Docker config)

With [Bun](https://bun.sh) installed locally:

```bash
bun install
bun test
```

## Local development (optional)

Without Docker for the app (PostgreSQL still via Compose or your own instance):

```bash
bun install
cp .env.example .env
docker compose up -d db          # database only
bun run db:push
bun run db:seed
bun run dev                      # http://localhost:3000
```

Race-condition check (server must be running):

```bash
bun run race-test
```

## API

| Method | Path | Body / notes |
|--------|------|----------------|
| `GET` | `/seats` | List seat id and status (`free`, `held`, `booked`) |
| `POST` | `/holds` | `{ "seatId": 1-100, "name": "..." }` |
| `POST` | `/payments` | `{ "holdId": "<uuid>", "amount": 499 }` |

## Design notes

- Holds use a conditional `UPDATE` so only one client can claim a free (or expired) seat.
- Expired holds are treated as free when listing seats.
- `payments.hold_id` is unique so duplicate payment requests are idempotent.
- Payment processing is simulated (no real gateway).