import { z } from "zod";
import { allow, fail } from "../auth.mjs";
import { branches } from "../config.mjs";
export const resourceTypes = ["Previous-year papers", "Notes", "Assignments"];
const catalog = [
  [
    "CSE",
    "Data Structures",
    "Compare array and linked-list insertion costs.",
    "Trace a breadth-first traversal on a six-node graph.",
  ],
  [
    "CSE",
    "Database Systems",
    "Explain how a foreign key maintains referential integrity.",
    "Normalize a student enrollment table to third normal form.",
  ],
  [
    "CSE",
    "Computer Networks",
    "Describe the role of TCP flow control.",
    "Compare routing decisions in two network topologies.",
  ],
  [
    "CSE",
    "Operating Systems",
    "Describe a critical section and a race condition.",
    "Trace round-robin scheduling with three ready processes.",
  ],
  [
    "ECE",
    "Digital Circuits",
    "Construct the truth table for a full adder.",
    "Simplify a four-variable Boolean expression.",
  ],
  [
    "ECE",
    "Signal Processing",
    "Define sampling frequency and aliasing.",
    "Compare finite and infinite impulse response filters.",
  ],
  [
    "ME",
    "Thermodynamics",
    "State the first law for a closed system.",
    "Compare work and heat in a cycle.",
  ],
  [
    "ME",
    "Fluid Mechanics",
    "Define the Reynolds number.",
    "Explain the assumptions behind Bernoulli equilibrium.",
  ],
];
const faculty = [
  ["Dr. Meera Nair", "CSE", "B-204", "Mon & Wed, 14:00–16:00"],
  ["Prof. Raj Malhotra", "CSE", "A-118", "Tue & Thu, 11:00–12:00"],
  ["Dr. Kavya Iyer", "CSE", "C-302", "Fri, 10:00–12:00"],
  ["Dr. Nisha Verma", "ECE", "B-214", "Mon, 10:00–12:00"],
  ["Prof. Neil Shah", "ME", "D-108", "Wed, 13:00–15:00"],
];
export function resourceSeed({ add, date }) {
  for (let i = 0; i < 40; i++) {
    const [branch, subject] = catalog[i % catalog.length],
      type = resourceTypes[Math.floor(i / 8) % 3],
      unit = Math.floor(i / 8) + 1;
    add("resources", {
      id: "res" + i,
      branch,
      subject,
      semester: [3, 4, 5, 6, 3][Math.floor(i / 8)],
      type,
      title:
        subject +
        " · " +
        (type === "Previous-year papers"
          ? "Practice paper"
          : type === "Notes"
            ? "Revision notes"
            : "Problem set") +
        " " +
        unit,
      uploader: faculty[i % 5][0],
      verified: i % 3 !== 0,
      moderation: i === 39 ? "Reported" : "Visible",
      reports:
        i === 39
          ? [{ user: "seed", reason: "Check the semester classification" }]
          : [],
      voters: Array.from({ length: i % 8 }, (_, j) => "s" + j),
      downloads: (i % 13) + 2,
      created: date(-i / 5),
      sample: true,
    });
  }
  faculty.forEach(([name, branch, office, hours], i) =>
    add("faculty", {
      id: "f" + i,
      name,
      branch,
      office,
      hours,
      email:
        [
          "meera.nair",
          "raj.malhotra",
          "kavya.iyer",
          "nisha.verma",
          "neil.shah",
        ][i] + "@onebu.demo",
    }),
  );
}
export function samplePdf(x) {
  const c = catalog.find((c) => c[1] === x.subject) || catalog[0],
    lines = [
      "OneBU | Bennett University student demo",
      x.title.replace("·", "-"),
      x.branch + " | Semester " + x.semester + " | " + x.type,
      "Original illustrative study material, prepared for the OneBU demo.",
      "",
      x.type === "Notes" ? "Revision prompts" : "Practice questions",
      "1. " + c[2],
      "2. " + c[3],
      "3. Give a worked example and explain your assumptions.",
      "",
      "Suggested study method",
      "Write a short definition, solve one example and check the result.",
    ];
  const esc = (s) => s.replace(/[^\x20-\x7e]/g, "-").replace(/[()\\]/g, "\\$&");
  let body =
    "BT /F1 12 Tf 48 780 Td 21 TL " +
    lines.map((l, i) => (i ? "T* " : "") + "(" + esc(l) + ") Tj").join("\n") +
    " ET";
  let objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + body.length + " >>\nstream\n" + body + "\nendstream",
  ];
  let out = "%PDF-1.4\n",
    offsets = [0];
  objects.forEach((o, i) => {
    offsets.push(out.length);
    out += i + 1 + " 0 obj\n" + o + "\nendobj\n";
  });
  const xref = out.length;
  return (
    out +
    "xref\n0 6\n0000000000 65535 f \n" +
    offsets
      .slice(1)
      .map((n) => String(n).padStart(10, "0") + " 00000 n \n")
      .join("") +
    "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
    xref +
    "\n%%EOF\n"
  );
}
export async function resourcesRead(r, u) {
  const can = ["admin", "faculty"].includes(u.role);
  return {
    resources: (await r.list("resources"))
      .filter((x) => can || x.moderation !== "Removed")
      .map(({ voters, reports, file, ...x }) => ({
        ...x,
        votes: voters.length,
        voted: voters.includes(u.id),
        reported: reports.some((v) => v.user === u.id),
        ...(can ? { reports } : {}),
      })),
    faculty: await r.list("faculty"),
  };
}
export const resourceActions = {
  async resource(r, u, raw) {
    allow(u, "student", "faculty", "admin");
    const d = z
      .object({
        title: z.string().trim().min(3).max(140),
        subject: z.string().trim().min(2).max(100),
        semester: z.number().int().min(1).max(10),
        type: z.enum(resourceTypes),
        branch: z.enum(Object.keys(branches)),
        file: z.string().uuid(),
      })
      .parse(raw);
    const f = await r.get("files", d.file);
    if (!f || f.owner !== u.id || f.kind !== "pdf")
      fail(400, "Invalid PDF attachment");
    return r.add("resources", {
      ...d,
      id: crypto.randomUUID(),
      uploader: u.name,
      verified: u.role === "faculty",
      moderation: "Visible",
      reports: [],
      voters: [],
      downloads: 0,
      created: new Date().toISOString(),
    });
  },
  async resourceVote(r, u, raw) {
    const { id, on } = z.object({ id: z.string(), on: z.boolean() }).parse(raw);
    await r.change("resources", id, (x) => {
      if (x.moderation === "Removed") fail(404, "Resource unavailable");
      return {
        ...x,
        voters: [...x.voters.filter((v) => v !== u.id), ...(on ? [u.id] : [])],
      };
    });
    return { ok: true };
  },
  async report(r, u, raw) {
    const { id, reason } = z
      .object({ id: z.string(), reason: z.string().trim().min(5).max(500) })
      .parse(raw);
    await r.change("resources", id, (x) => {
      if (x.moderation === "Removed") fail(404, "Resource unavailable");
      return {
        ...x,
        moderation: "Reported",
        reports: [
          ...x.reports.filter((v) => v.user !== u.id),
          { user: u.id, reason },
        ],
      };
    });
    return { ok: true };
  },
  async moderate(r, u, raw) {
    allow(u, "faculty", "admin");
    const { id, decision } = z
      .object({
        id: z.string(),
        decision: z.enum(["Verify", "Dismiss report", "Remove"]),
      })
      .parse(raw);
    await r.change("resources", id, (x) => ({
      ...x,
      verified: decision === "Verify" || x.verified,
      moderation: decision === "Remove" ? "Removed" : "Visible",
      reports: [],
    }));
    return { ok: true };
  },
};
