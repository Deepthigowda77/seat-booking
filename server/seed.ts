import { db, client } from "./db";
import { seats } from "./schema";
await db.insert(seats).values(Array.from({ length: 100 }, (_, i) => ({ id: i + 1 }))).onConflictDoNothing();
console.log("100 seats ready");
await client.end();
