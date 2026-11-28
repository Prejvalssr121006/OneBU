import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { records, demoProfile } from "../shared/seed.mjs";
import { parseEnrollment } from "../shared/config.mjs";
import { sign, verify, signup } from "../shared/auth.mjs";
import { dashboard, act } from "../shared/domain.mjs";
import { attendanceMath } from "../shared/modules/attendance.mjs";
import { escalate, transparency } from "../shared/modules/complaints.mjs";
import { samplePdf } from "../shared/modules/resources.mjs";
import { fileType } from "../server/files.mjs";
function fixture() {
  const data = new Map();
  const key = (t, id) => t + "/" + id;
  const set = (t, d) => {
    data.set(key(t, d.id), structuredClone(d));
    return d;
  };
  for (const [t, d] of records()) set(t, d);
  for (const role of [
    "student",
    "warden",
    "faculty",
    "club_admin",
    "admin",
    "mess_incharge",
    "placement_cell",
  ])
    set("user", demoProfile(role));
  const r = {
    get: async (t, id) => structuredClone(data.get(key(t, id))),
    list: async (t) =>
      [...data]
        .filter(([k]) => k.startsWith(t + "/"))
        .map(([, d]) => structuredClone(d)),
    add: async (t, d) => set(t, d),
    ensure: async (t, d) => {
      if (!data.has(key(t, d.id))) set(t, d);
    },
    change: async (t, id, fn) => set(t, fn(await r.get(t, id))),
  };
  return r;
}
const settings = { threshold: 75, slaHours: 24 };
const s = demoProfile(),
  w = demoProfile("warden"),
  f = demoProfile("faculty");
test("config-driven cohort suggestions and strict student signup", () => {
  const d = {
    ...parseEnrollment("e24cseu0123"),
    email: "v@example.test",
    password: "passfixture",
    enrollment: "E24CSEU0123",
  };
  assert.equal(d.batch, 2024);
  assert.equal(d.stream, "Core");
  assert.equal(parseEnrollment("manual"), null);
  assert(signup.safeParse(d).success);
  assert(!signup.safeParse({ ...d, role: "admin" }).success);
  assert(!signup.safeParse({ ...d, stream: "Unrecognised" }).success);
});
test("signed cookie identity rejects invalid tokens", async () => {
  const secret = randomBytes(32).toString("hex"),
    token = await sign("test", secret);
  assert.equal(await verify(token, secret), "test");
  assert.equal(await verify(token, secret + "a"), undefined);
});
test("seed totals and audience projection", async () => {
  const r = fixture(),
    d = await dashboard(r, s, settings);
  for (const [type, n] of [
    ["notices", 30],
    ["clubs", 8],
    ["opportunities", 15],
    ["resources", 40],
    ["complaints", 20],
  ])
    assert.equal((await r.list(type)).length, n);
  assert(d.classes.every((x) => x.branch === "CSE"));
  assert.equal(d.clubs[0].name, "CSI");
  await assert.rejects(dashboard(r, null, settings), { status: 401 });
  await assert.rejects(act(r, s, "timetable", {}, settings), { status: 403 });
});
test("complaint ownership, privacy, assignment and complete timeline", async () => {
  const r = fixture(),
    { id } = await act(
      r,
      s,
      "complaint",
      {
        type: "Hostel",
        location: "Maple Block",
        room: "A-101",
        category: "Water",
        title: "Water cooler leak",
        description: "The cooler leaks near the library.",
        hidden: true,
      },
      settings,
    );
  const peer = { ...s, id: "other" };
  const row = (await dashboard(r, peer, settings)).complaints.find(
    (c) => c.id === id,
  );
  assert.equal(row.author, "Anonymous student");
  assert(!row.room && !row.timeline && !row.owner);
  await assert.rejects(
    act(
      r,
      demoProfile("mess_incharge"),
      "complaintStatus",
      { id, status: "Acknowledged", remark: "ok" },
      settings,
    ),
    { status: 403 },
  );
  for (const status of ["Acknowledged", "In progress", "Resolved", "Reopened"])
    await act(
      r,
      status === "Reopened" ? s : w,
      "complaintStatus",
      { id, status, remark: "Service update" },
      settings,
    );
  assert.equal((await r.get("complaints", id)).timeline.length, 5);
  await escalate(r, 24, Date.now() + 25 * 3600000);
  assert.equal((await r.get("complaints", id)).authority, "Chief warden");
  assert.deepEqual(Object.keys(await transparency(r)).sort(), [
    "averageHours",
    "open",
    "resolved",
  ]);
});
test("attendance math covers thresholds, zero and recovery", () => {
  for (let p = 50; p <= 90; p += 5)
    for (let t = 1; t <= 20; t++)
      for (let a = 0; a <= t; a++) {
        const x = attendanceMath(a, t, p);
        if (x.good) {
          assert(a * 100 >= (t + x.miss) * p);
          assert(a * 100 < (t + x.miss + 1) * p);
        } else {
          assert((a + x.need) * 100 >= (t + x.need) * p);
          assert((a + x.need - 1) * 100 < (t + x.need - 1) * p);
        }
      }
  assert.equal(attendanceMath(0, 0, 75).pct, null);
});
test("CSV validates every row before writing and retries safely", async () => {
  const r = fixture(),
    csv = 'enrollment,subject,attended,total\nE24CSEU0123,"Math, applied",8,10';
  await assert.rejects(
    act(
      r,
      f,
      "attendanceCSV",
      { csv: csv + "\nUNKNOWN,Network,3,5" },
      settings,
    ),
  );
  assert(
    !(await r.get("attendance", s.id)).entries.some(
      (x) => x.subject === "Math, applied",
    ),
  );
  for (let i = 0; i < 2; i++)
    await act(r, f, "attendanceCSV", { csv }, settings);
  assert.equal(
    (await r.get("attendance", s.id)).entries.filter(
      (x) => x.subject === "Math, applied",
    ).length,
    1,
  );
});
test("RSVP and application duplicates are idempotent; closed forms reject", async () => {
  const r = fixture();
  for (let i = 0; i < 2; i++) {
    await act(r, s, "rsvp", { id: "jam", on: true }, settings);
    await act(
      r,
      s,
      "applyClub",
      { id: "form0", note: "I can help with the event." },
      settings,
    );
  }
  assert.equal((await r.get("events", "jam")).attendees.length, 1);
  assert.equal((await r.get("forms", "form0")).applications.length, 1);
  await assert.rejects(
    act(r, s, "applyClub", { id: "form7", note: "Interested" }, settings),
    { status: 409 },
  );
});
test("PDF, reporting, verification and moderation", async () => {
  const r = fixture(),
    x = await r.get("resources", "res0");
  assert.equal(fileType(Buffer.from(samplePdf(x))), "application/pdf");
  assert.equal(fileType(Buffer.from("not a PDF")), undefined);
  await act(
    r,
    s,
    "report",
    { id: x.id, reason: "Check the semester" },
    settings,
  );
  await assert.rejects(
    act(r, s, "moderate", { id: x.id, decision: "Remove" }, settings),
    { status: 403 },
  );
  await act(r, f, "moderate", { id: x.id, decision: "Remove" }, settings);
  assert(
    !(await dashboard(r, s, settings)).resources.some((v) => v.id === x.id),
  );
});
test("career eligibility, tracking and posted content guards", async () => {
  const r = fixture();
  await assert.rejects(
    act(r, s, "track", { id: "job3", stage: "Applied" }, settings),
    { status: 400 },
  );
  await assert.rejects(
    act(r, s, "track", { id: "job0", stage: "Selected" }, settings),
    { status: 409 },
  );
  for (const stage of ["Applied", "Shortlisted", "Selected"])
    await act(r, s, "track", { id: "job0", stage }, settings);
  assert.equal((await r.get("tracker", s.id)).entries.job0, "Selected");
  await assert.rejects(act(r, s, "opportunity", {}, settings), { status: 403 });
});
