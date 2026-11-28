import { fail } from "../shared/auth.mjs";
import { records } from "../shared/seed.mjs";
const insert = "INSERT INTO records(type,id,data) VALUES (?,?,?)";
export function database(db) {
  const sql = (q, ...v) => db.prepare(q).bind(...v);
  return {
    async list(t) {
      return (
        await sql("SELECT data FROM records WHERE type=?", t).all()
      ).results.map((x) => JSON.parse(x.data));
    },
    async get(t, id) {
      const v = await sql(
        "SELECT data FROM records WHERE type=? AND id=?",
        t,
        id,
      ).first();
      return v && JSON.parse(v.data);
    },
    async ensure(t, d) {
      await sql(
        insert.replace("INSERT", "INSERT OR IGNORE"),
        t,
        d.id,
        JSON.stringify(d),
      ).run();
    },
    async add(t, d) {
      try {
        await sql(insert, t, d.id, JSON.stringify(d)).run();
      } catch (e) {
        if (String(e).includes("UNIQUE"))
          fail(409, "This account or record already exists");
        throw e;
      }
      return d;
    },
    async change(t, id, fn) {
      for (let n = 0; n < 6; n++) {
        const x = await sql(
          "SELECT data,version FROM records WHERE type=? AND id=?",
          t,
          id,
        ).first();
        if (!x) fail(404, "Item unavailable");
        const d = fn(JSON.parse(x.data));
        const v = await sql(
          "UPDATE records SET data=?,version=version+1 WHERE type=? AND id=? AND version=?",
          JSON.stringify(d),
          t,
          id,
          x.version,
        ).run();
        if (v.meta.changes) return d;
      }
      fail(409, "Please retry your update");
    },
  };
}
export async function ensureSeed(db, r) {
  if (await r.get("meta", "seeded")) return;
  const rows = [...records(), ["meta", { id: "seeded", version: 1 }]],
    statements = [];
  for (let i = 0; i < rows.length; i += 20) {
    const batch = rows.slice(i, i + 20);
    statements.push(
      db
        .prepare(
          "INSERT OR IGNORE INTO records(type,id,data) VALUES " +
            batch.map(() => "(?,?,?)").join(","),
        )
        .bind(...batch.flatMap(([t, d]) => [t, d.id, JSON.stringify(d)])),
    );
  }
  await db.batch(statements);
}
