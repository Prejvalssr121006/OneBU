import { z } from "zod";
import { allow, fail } from "../auth.mjs";
import { branches } from "../config.mjs";
export const stages = ["Saved", "Applied", "Shortlisted", "Selected"];
export const eligible = (x, u) =>
  (!x.branches.length || x.branches.includes(u.branch)) &&
  (!x.batches.length || x.batches.includes(Number(u.batch)));
const companies = [
  [
    "Microsoft",
    "Software Engineering Intern",
    "https://careers.microsoft.com/",
  ],
  ["Adobe", "Product Engineering Intern", "https://careers.adobe.com/"],
  [
    "Atlassian",
    "Graduate Software Engineer",
    "https://www.atlassian.com/company/careers",
  ],
  ["Siemens", "Embedded Systems Intern", "https://jobs.siemens.com/"],
  [
    "Tata Motors",
    "Graduate Engineer Trainee",
    "https://careers.tatamotors.com/",
  ],
  [
    "Accenture",
    "Application Developer",
    "https://www.accenture.com/in-en/careers",
  ],
  [
    "Deloitte",
    "Technology Analyst",
    "https://www.deloitte.com/global/en/careers.html",
  ],
  ["Bosch", "Controls Engineering Intern", "https://www.bosch.in/careers/"],
  ["SAP", "Cloud Platform Intern", "https://jobs.sap.com/"],
  ["Infosys", "Systems Engineer", "https://www.infosys.com/careers/"],
  ["Flipkart", "Product Analyst Intern", "https://www.flipkartcareers.com/"],
  ["Qualcomm", "Firmware Intern", "https://careers.qualcomm.com/"],
  ["Mahindra", "Manufacturing Trainee", "https://www.mahindra.com/careers"],
  ["IBM", "Associate Developer", "https://www.ibm.com/careers"],
  ["Cisco", "Network Engineering Intern", "https://jobs.cisco.com/"],
];
export function careerSeed({ add, date }) {
  companies.forEach(([company, title, url], i) =>
    add("opportunities", {
      id: "job" + i,
      company,
      title,
      url,
      kind: /Intern/.test(title) ? "Internship" : "Placement",
      branches: [["CSE"], ["CSE", "ECE"], [], ["ECE"], ["ME"]][i % 5],
      batches: i % 4 === 3 ? [2023] : [2023, 2024],
      deadline: date(5 + i),
      location: ["Bengaluru", "Noida", "Hyderabad", "Pune"][i % 4],
      description:
        "Illustrative campus opening. Review the role, prepare your résumé, and use the company careers portal to explore current listings.",
    }),
  );
  add("tracker", {
    id: "demo-student",
    entries: { job0: "Saved", job1: "Saved", job2: "Applied" },
  });
  [
    ["Visit", "Microsoft campus interaction", "Placement Hall", 4],
    ["Visit", "Siemens engineering meet", "Seminar Hall C", 9],
    ["Session", "Résumé review studio", "Career Centre", 2],
    ["Session", "Ace the technical interview", "Lab B-12", 6],
    ["Tip", "Write impact-first bullet points", "", 0],
    ["Tip", "Tailor the first half of your résumé", "", 0],
    ["Roadmap", "Software engineering pathway", "", 0],
    ["Roadmap", "Embedded systems pathway", "", 0],
    ["Roadmap", "Mechanical design pathway", "", 0],
  ].forEach(([kind, title, venue, n], i) =>
    add("orientations", {
      id: "or" + i,
      kind,
      title,
      venue,
      date: date(n),
      branch: i === 6 ? "CSE" : i === 7 ? "ECE" : i === 8 ? "ME" : "",
      body: [
        "Meet engineers and learn about the interview process.",
        "Explore industrial automation roles with the visiting team.",
        "Bring a one-page résumé and a project you can discuss.",
        "Practise explaining constraints, edge cases, and trade-offs.",
        "Lead with the outcome, quantify it where possible, and explain your contribution.",
        "Match skills to the role and link one relevant project with a clear README.",
        "Start with data structures, build a deployed project, then practise timed interviews.",
        "Learn C and microcontrollers, build a sensor prototype, then document timing and power tests.",
        "Practise CAD, model a mechanical assembly, and document design decisions in a portfolio.",
      ][i],
      registrants: [],
    }),
  );
}
export async function careersRead(r, u) {
  const track = (await r.get("tracker", u.id))?.entries || {};
  return {
    opportunities: (await r.list("opportunities"))
      .map((x) => ({
        ...x,
        eligible: eligible(x, u),
        stage: track[x.id] || "",
      }))
      .sort((a, b) => a.deadline.localeCompare(b.deadline)),
    orientations: (await r.list("orientations"))
      .filter(
        (x) =>
          u.role === "placement_cell" ||
          u.role === "admin" ||
          !x.branch ||
          x.branch === u.branch,
      )
      .map(({ registrants, ...x }) => ({
        ...x,
        registered: registrants.includes(u.id),
        count: registrants.length,
      })),
  };
}
const name = z.string().trim().min(2).max(150),
  body = z.string().trim().min(8).max(2000);
export const careerActions = {
  async opportunity(r, u, raw) {
    allow(u, "placement_cell", "admin");
    const d = z
      .object({
        title: name,
        company: name,
        location: name,
        kind: z.enum(["Internship", "Placement"]),
        branches: z.array(z.enum(Object.keys(branches))).max(3),
        batches: z.array(z.number().int().min(2000).max(2100)).max(10),
        deadline: z.string().datetime(),
        url: z
          .string()
          .url()
          .regex(/^https:\/\//),
        description: body,
      })
      .parse(raw);
    return r.add("opportunities", { ...d, id: crypto.randomUUID() });
  },
  async track(r, u, raw) {
    allow(u, "student");
    const { id, stage } = z
      .object({
        id: z.string().regex(/^[\w-]+$/),
        stage: z.enum(["", ...stages]),
      })
      .parse(raw);
    const x = await r.get("opportunities", id);
    if (!x) fail(404, "Opportunity unavailable");
    await r.ensure("tracker", { id: u.id, entries: {} });
    await r.change("tracker", u.id, (t) => {
      const old = t.entries[id] || "";
      if (
        !["", "Saved", "Applied"].includes(stage) &&
        stages.indexOf(stage) > stages.indexOf(old) + 1
      )
        fail(409, "Update the previous stage first");
      if (
        stage === "Applied" &&
        !["Applied", "Shortlisted", "Selected"].includes(old) &&
        (!eligible(x, u) || Date.parse(x.deadline) <= Date.now())
      )
        fail(400, "Eligibility or deadline requirements are not met");
      const entries = { ...t.entries };
      if (stage) entries[id] = stage;
      else delete entries[id];
      return { ...t, entries };
    });
    return { ok: true };
  },
  async orientation(r, u, raw) {
    allow(u, "placement_cell", "admin");
    const d = z
      .object({
        kind: z.enum(["Visit", "Session", "Tip", "Roadmap"]),
        title: name,
        body,
        branch: z.enum(["", ...Object.keys(branches)]),
        date: z.string().datetime(),
        venue: z.string().max(100),
      })
      .parse(raw);
    return r.add("orientations", {
      ...d,
      id: crypto.randomUUID(),
      registrants: [],
    });
  },
  async register(r, u, raw) {
    allow(u, "student");
    const { id, on } = z.object({ id: z.string(), on: z.boolean() }).parse(raw);
    await r.change("orientations", id, (x) => {
      if (
        x.kind !== "Session" ||
        Date.parse(x.date) <= Date.now() ||
        (x.branch && x.branch !== u.branch)
      )
        fail(400, "Registration unavailable");
      return {
        ...x,
        registrants: [
          ...x.registrants.filter((i) => i !== u.id),
          ...(on ? [u.id] : []),
        ],
      };
    });
    return { ok: true };
  },
};
