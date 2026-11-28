import { z } from "zod";
import { allow, fail } from "../auth.mjs";
import { parse } from "csv-parse/browser/esm/sync";
const count = z.number().int().min(0).max(100000),
  subject = z.string().trim().min(2).max(100);
const entry = z
  .object({ subject, attended: count, total: count })
  .refine((x) => x.attended <= x.total, "Attended cannot exceed total");
export function attendanceMath(a, t, p) {
  return {
    pct: t ? Number(((a * 100) / t).toFixed(1)) : null,
    good: t > 0 && a * 100 >= t * p,
    miss: t ? Math.max(0, Math.floor((a * 100 - t * p) / p)) : 0,
    need: Math.max(0, Math.ceil((t * p - a * 100) / (100 - p))),
  };
}
export function attendanceSeed({ add }) {
  add("attendance", {
    id: "demo-student",
    entries: [
      ["Data Structures & Algorithms", 26, 30],
      ["Database Management Systems", 28, 32],
      ["Computer Networks", 18, 25],
      ["Operating Systems", 30, 32],
      ["Engineering Mathematics", 24, 28],
    ].map(([subject, attended, total]) => ({ subject, attended, total })),
  });
}
export async function attendanceRead(r, u) {
  return {
    attendance: ((await r.get("attendance", u.id))?.entries || []).map((x) => ({
      ...x,
      id: x.subject,
    })),
  };
}
async function merge(r, id, entries) {
  await r.ensure("attendance", { id, entries: [] });
  await r.change("attendance", id, (x) => {
    const m = new Map(x.entries.map((x) => [x.subject.toLowerCase(), x]));
    entries.forEach((d) => m.set(d.subject.toLowerCase(), d));
    return { ...x, entries: [...m.values()] };
  });
}
export const attendanceActions = {
  async attendance(r, u, raw) {
    allow(u, "student");
    await merge(r, u.id, [entry.parse(raw)]);
    return { ok: true };
  },
  async attendanceCSV(r, u, raw) {
    allow(u, "faculty", "admin");
    const { csv } = z.object({ csv: z.string().max(256000) }).parse(raw);
    let rows;
    try {
      rows = parse(csv, {
        columns: true,
        bom: true,
        trim: true,
        skip_empty_lines: true,
      });
    } catch {
      fail(400, "Invalid CSV formatting");
    }
    if (!rows.length || rows.length > 1000)
      fail(400, "Upload 1–1000 data rows");
    const users = await r.list("user"),
      groups = new Map();
    for (const [index, x] of rows.entries()) {
      const s = users.find(
        (v) =>
          v.role === "student" && v.enrollment === x.enrollment?.toUpperCase(),
      );
      if (!s || !/^\d+$/.test(x.attended) || !/^\d+$/.test(x.total))
        fail(400, "Invalid enrollment or counts on row " + (index + 2));
      const d = entry.parse({
        subject: x.subject,
        attended: Number(x.attended),
        total: Number(x.total),
      });
      if (!groups.has(s.id)) groups.set(s.id, []);
      groups.get(s.id).push(d);
    }
    for (const [id, rows] of groups) await merge(r, id, rows);
    return { imported: rows.length };
  },
};
