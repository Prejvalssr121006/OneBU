import { z } from "zod";
import { branches, audience, campusParts, days } from "../config.mjs";
import { allow, fail } from "../auth.mjs";
const target = {
  branch: z.enum(["", ...Object.keys(branches)]).default(""),
  stream: z.string().max(50).default(""),
  batch: z
    .union([z.literal(""), z.number().int().min(2000).max(2100)])
    .default(""),
};
export const noticeKinds = ["General", "Exam", "Internship", "Club", "Event"];
const text = z.string().trim().min(2).max(180),
  time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const subjects = {
  CSE: [
    "Data Structures & Algorithms",
    "Database Management Systems",
    "Computer Networks",
    "Operating Systems",
  ],
  ECE: [
    "Digital Signal Processing",
    "Microprocessors",
    "Communication Systems",
    "Analog Circuits",
  ],
  ME: [
    "Thermodynamics",
    "Fluid Mechanics",
    "Machine Design",
    "Engineering Materials",
  ],
};
export function academicSeed({ add, date, now }) {
  for (const [b, titles] of Object.entries(subjects)) {
    for (let day = 0; day < 7; day++) {
      if (day === 0 && campusParts(new Date(now)).day !== 0) continue;
      const slots = [
        ["09:00", "10:00"],
        ["11:00", "12:00"],
        ["14:00", "15:30"],
      ];
      slots.forEach(([start, end], i) =>
        add("classes", {
          id: b + day + i,
          title: titles[i],
          start,
          end,
          day,
          room: ["A-204", "B-112", "Lab C-03"][i],
          teacher: ["Dr. Meera Nair", "Prof. Raj Malhotra", "Dr. Kavya Iyer"][
            i
          ],
          kind: i === 2 ? "Lab" : "Lecture",
          branch: b,
          batch: 2024,
          stream: "",
          code: b + (201 + i),
        }),
      );
    }
    add("exams", {
      id: b + "exam",
      title: titles[0],
      date: date(6),
      room: "Examination Hall A",
      branch: b,
      kind: "Mid-semester exam",
    });
  }
  const headlines = [
    "Mid-semester examination schedule released",
    "CSI Design Jam registrations are open",
    "Winter internship applications now open",
    "Library hours extended for exam week",
    "Build at Bennett registrations open",
    "Exam seating plan available",
    "Photography walk this weekend",
    "Campus placement briefing",
    "Updated shuttle timings",
    "Inter-hostel football trials",
    "Practical examination guidelines",
    "Robotics club induction",
    "Summer research internships",
    "Library reading room update",
    "Open mic at the amphitheatre",
    "Semester registration window",
    "Music society auditions",
    "Industry mentorship intake",
    "Wi-Fi maintenance window",
    "Annual cultural evening",
    "Exam admit card collection",
    "Entrepreneurship meetup",
    "Career readiness workshop",
    "Student feedback survey",
    "Sports day registrations",
    "Department viva schedule",
    "Drama workshop applications",
    "Product internship briefing",
    "Academic calendar update",
    "Campus sustainability drive",
  ];
  for (let i = 0; i < 30; i++) {
    const kind = ["Exam", "Club", "Internship", "General", "Event"][i % 5];
    add("notices", {
      id: "n" + i,
      title: headlines[i],
      kind,
      body: [
        "The academic office has published the department schedule. Check the Exams tab for your subject, date and venue.",
        "Registration is open to interested students. Visit Clubs & Events to see the details and closing date.",
        "Review eligibility and deadlines in the Careers workspace. Bring a current résumé to the briefing.",
        "Please check the updated arrangements with the student services desk in the main academic block.",
        "Join fellow students at the campus activity centre. Find the event and reserve your place in Clubs & Events.",
      ][i % 5],
      author: [
        "Academic Office",
        "CSI Chapter",
        "Placement Cell",
        "Student Services",
        "Campus Affairs",
      ][i % 5],
      created: date(-Math.floor(i / 3), -i % 3),
      expires: date(8 + (i % 7)),
      pinned: i === 0,
      branch: i % 6 === 5 ? "ECE" : "",
      stream: i % 9 === 6 ? "Core" : "",
      batch: i % 7 === 6 ? 2024 : "",
    });
  }
}
export async function academicRead(repo, u) {
  const [c, n, e] = await Promise.all(
    ["classes", "notices", "exams"].map((k) => repo.list(k)),
  );
  const admin = ["admin", "faculty"].includes(u.role);
  return {
    classes: c.filter((x) => admin || audience(x, u)),
    notices: n
      .filter((x) => audience(x, u) && Date.parse(x.expires) > Date.now())
      .sort(
        (a, b) => b.pinned - a.pinned || b.created.localeCompare(a.created),
      ),
    exams: e
      .filter((x) => admin || audience(x, u))
      .sort((a, b) => a.date.localeCompare(b.date)),
  };
}
export const academicActions = {
  async timetable(repo, u, raw) {
    allow(u, "faculty", "admin");
    const d = z
      .object({
        id: z.string().max(100).optional(),
        title: text,
        code: text,
        teacher: text,
        room: text,
        day: z.number().int().min(0).max(6),
        start: time,
        end: time,
        kind: z.enum(["Lecture", "Lab", "Tutorial"]),
        ...target,
      })
      .refine((x) => x.end > x.start, "End time must follow start time")
      .parse(raw);
    return d.id
      ? repo.change("classes", d.id, () => d)
      : repo.add("classes", { ...d, id: crypto.randomUUID() });
  },
  async notice(repo, u, raw) {
    allow(u, "faculty", "admin", "club_admin", "placement_cell");
    const d = z
      .object({
        title: text,
        body: z.string().min(5).max(3000),
        kind: z.enum(noticeKinds),
        expires: z.string().datetime(),
        pinned: z.boolean().default(false),
        ...target,
      })
      .parse(raw);
    if (Date.parse(d.expires) <= Date.now())
      fail(400, "Choose a future expiry");
    return repo.add("notices", {
      ...d,
      id: crypto.randomUUID(),
      author: u.name,
      created: new Date().toISOString(),
    });
  },
  async exam(repo, u, raw) {
    allow(u, "faculty", "admin");
    const d = z
      .object({
        title: text,
        room: text,
        kind: text,
        date: z.string().datetime(),
        ...target,
      })
      .parse(raw);
    return repo.add("exams", { ...d, id: crypto.randomUUID() });
  },
};
