const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const list = (await (await fetch(`${BASE}/seats`)).json()) as { id: number; status: string }[];
const seat = list.find((s) => s.status === "free"); // a free seat, so every run is a fair race
if (!seat) throw new Error("No free seat left. Wait 5 minutes or reset the database.");
const codes = await Promise.all(Array.from({ length: 50 }, (_, i) =>
  fetch(`${BASE}/holds`, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ seatId: seat.id, name: `racer-${i}` }) }).then((r) => r.status)));
const ok = codes.filter((s) => s === 201).length;
const rejected = codes.filter((s) => s === 409).length;
console.log(`Seat ${seat.id}: ${ok} succeeded, ${rejected} rejected, ${50 - ok - rejected} errors`);
process.exit(ok === 1 && rejected === 49 ? 0 : 1);
