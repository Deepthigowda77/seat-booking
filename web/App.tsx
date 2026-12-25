import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

type Seat = { id: number; status: "free" | "held" | "booked" };
type Hold = { holdId: string; seatId: number; expiresAt: string };
type Note = { kind: "" | "ok" | "bad"; text: string };
const post = (url: string, body: unknown) =>
  fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const label = { free: "Available", held: "On hold", booked: "Booked" };

function SeatPage({ onHold }: { onHold: (h: Hold) => void }) {
  const [seats, setSeats] = useState<Seat[]>([]);
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<number>();
  const [note, setNote] = useState<Note>({ kind: "", text: "Tap a green seat to choose it." });
  const [busy, setBusy] = useState(false);
  const load = () => fetch("/seats").then((r) => r.json()).then(setSeats)
    .catch(() => setNote({ kind: "bad", text: "Can't load seats. Check that the server is running." }));
  useEffect(() => { load(); const t = setInterval(load, 3000); return () => clearInterval(t); }, []);
  useEffect(() => {
    if (picked && seats.some((s) => s.id === picked && s.status !== "free")) {
      setPicked(undefined);
      setNote({ kind: "bad", text: `Seat ${picked} was just taken. Choose another seat.` });
    }
  }, [seats]);
  const count = (s: Seat["status"]) => seats.filter((x) => x.status === s).length;
  const hold = async () => {
    setBusy(true);
    try {
      const res = await post("/holds", { seatId: picked, name });
      const data = await res.json();
      if (res.ok) return onHold(data);
      setNote({ kind: "bad", text: `${data.error}. Choose another seat.` });
      setPicked(undefined); load();
    } catch {
      setNote({ kind: "bad", text: "Couldn't hold the seat. Try again." });
    } finally { setBusy(false); }
  };
  return (<>
    <h1>Choose your seat</h1>
    <div>{count("free")} of 100 seats available</div>
    <div className="stage">Stage</div>
    <div className="grid">{seats.map((s) => (
      <button key={s.id} disabled={s.status !== "free"} title={`Seat ${s.id}: ${label[s.status]}`}
        aria-label={`Seat ${s.id}: ${label[s.status]}`} aria-pressed={picked === s.id}
        className={`seat ${s.status} ${picked === s.id ? "picked" : ""}`}
        onClick={() => { setPicked(s.id); setNote({ kind: "ok", text: `Seat ${s.id} is available. Enter your name and hold it.` }); }}>{s.id}</button>
    ))}</div>
    <div className="legend">
      <span><i className="free" />Available ({count("free")})</span>
      <span><i className="held" />On hold ({count("held")})</span>
      <span><i className="booked" />Booked ({count("booked")})</span>
    </div>
    <div className="bar">
      <div role="status" className={`note ${note.kind}`} style={{ margin: "0 auto .6rem", display: "block" }}>{note.text}</div>
      <div>
        <input aria-label="Your name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn" disabled={busy || !picked || !name.trim()} onClick={hold}>{picked ? `Hold seat ${picked}` : "Hold seat"}</button>
        <button className="btn alt" onClick={load}>Refresh</button>
      </div>
    </div>
  </>);
}

function PaymentPage({ hold, onBack }: { hold: Hold; onBack: () => void }) {
  const [log, setLog] = useState<Note[]>([]);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const left = Math.max(0, Math.floor((Date.parse(hold.expiresAt) - now) / 1000));
  const paid = log.some((n) => n.kind === "ok");
  const pay = async () => { // both buttons send the identical call
    let note: Note;
    try {
      const res = await post("/payments", { holdId: hold.holdId, amount: 499 });
      const data = await res.json();
      note = !res.ok ? { kind: "bad", text: data.error }
        : data.status === "success" ? { kind: "ok", text: `Payment successful. Seat ${hold.seatId} is booked. Transaction ${data.transactionId}` }
        : { kind: "bad", text: `Payment failed because the hold expired. Transaction ${data.transactionId}` };
    } catch { note = { kind: "bad", text: "No response. It is safe to press Pay again." }; }
    setLog((l) => [...l, note]);
  };
  return (<div className="ticket">
    <h1>{paid ? "Seat booked" : "Complete your payment"}</h1>
    <p>Seat {hold.seatId}, ₹499</p>
    {!paid && <><div className="time">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</div>
      <p>{left ? "Your seat is held until the timer ends." : "Time is up. Go back and choose a seat again."}</p></>}
    <div className="row">
      <button className="btn" onClick={pay}>Pay ₹499</button>
      <button className="btn alt" onClick={pay}>Send duplicate</button>
      <button className="btn alt" onClick={onBack}>Back to seats</button>
    </div>
    <div role="status">{log.map((n, i) => <div key={i} className={`note ${n.kind}`}>{n.text}</div>)}</div>
  </div>);
}

function App() {
  const [hold, setHold] = useState<Hold | null>(() => JSON.parse(sessionStorage.getItem("hold") ?? "null"));
  const save = (h: Hold | null) => { sessionStorage.setItem("hold", JSON.stringify(h)); setHold(h); };
  return hold ? <PaymentPage hold={hold} onBack={() => save(null)} /> : <SeatPage onHold={save} />;
}
createRoot(document.getElementById("root")!).render(<App />);