import { z } from "zod";
import { allow, fail } from "../auth.mjs";
const clubNames = [
  "CSI",
  "Music",
  "Dance",
  "Photography",
  "Robotics",
  "Entrepreneurship",
  "Drama",
  "Sports",
];
const desc = [
  "Build software, meet other developers, and share practical computing skills.",
  "Jam sessions, live sets, and campus performances.",
  "Choreography, auditions, and intercollegiate dance.",
  "Photo walks and weekly creative assignments.",
  "Workshops for building robots and embedded projects.",
  "Founder circles, pitch nights, and idea validation.",
  "Theatre productions and improvisation workshops.",
  "Campus leagues, training, and inter-hostel fixtures.",
];
export const formStatus = (f, now = Date.now()) =>
  now < Date.parse(f.opens)
    ? "Upcoming"
    : now >= Date.parse(f.closes)
      ? "Closed"
      : "Open";
export function clubSeed({ add, date, now }) {
  clubNames.forEach((name, i) => {
    add("clubs", {
      id: "club" + i,
      name,
      description: desc[i],
      contact: name.toLowerCase() + "@clubs.onebu.demo",
      placeholder: true,
    });
    add("forms", {
      id: "form" + i,
      club: name,
      title: [
        "Design Jam volunteer team",
        "Acoustic night auditions",
        "Dance crew tryouts",
        "Photo walk sign-up",
        "Robotics core committee",
        "Pitch night presenters",
        "Stage crew applications",
        "Inter-hostel team trials",
      ][i],
      description: desc[i] + " Tell us about your interest when applying.",
      opens: date(i === 5 ? 2 : -4),
      closes: date(i === 6 || i === 7 ? -1 : i + 1),
      applications: [],
    });
  });
  [
    [
      "build",
      "Build at Bennett " + new Date(now).getFullYear(),
      "CSI",
      "Main Campus",
      7,
    ],
    ["jam", "CSI Design Jam", "CSI", "Innovation Lab", 2],
    ["music", "Unplugged Friday", "Music", "Amphitheatre", 5],
    ["walk", "Golden hour photo walk", "Photography", "East Courtyard", 3],
    ["pitch", "Student pitch night", "Entrepreneurship", "Seminar Hall B", 10],
    [
      "sports",
      "Inter-hostel basketball finals",
      "Sports",
      "Sports Complex",
      12,
    ],
  ].forEach(([id, title, club, venue, n]) =>
    add("events", {
      id,
      title,
      club,
      venue,
      date: date(n),
      description:
        id === "build"
          ? "A 48-hour student hackathon at Bennett. Form a team, choose a challenge, and demo your prototype to the campus jury. Bring your laptop and your student ID."
          : desc[clubNames.indexOf(club)],
      attendees: [],
    }),
  );
}
export async function clubsRead(r, u) {
  const [clubs, forms, events] = await Promise.all(
    ["clubs", "forms", "events"].map((t) => r.list(t)),
  );
  return {
    clubs: clubs.sort((a, b) => a.id.localeCompare(b.id)),
    forms: forms
      .map(({ applications, ...f }) => ({
        ...f,
        applied: applications.some((x) => x.user === u.id),
        ...(u.role === "admin" || (u.role === "club_admin" && u.club === f.club)
          ? { applications }
          : {}),
      }))
      .sort((a, b) => a.closes.localeCompare(b.closes)),
    events: events
      .map(({ attendees, ...x }) => ({
        ...x,
        count: attendees.length,
        rsvp: attendees.includes(u.id),
      }))
      .sort((a, b) => a.date.localeCompare(b.date)),
  };
}
const name = z.string().trim().min(2).max(130),
  long = z.string().trim().min(8).max(1500);
export const clubActions = {
  async clubForm(r, u, raw) {
    allow(u, "club_admin", "admin");
    const d = z
      .object({
        club: name,
        title: name,
        description: long,
        opens: z.string().datetime(),
        closes: z.string().datetime(),
      })
      .refine((x) => x.closes > x.opens, "Close date must follow open date")
      .parse(raw);
    if (
      !clubNames.includes(d.club) ||
      (u.role === "club_admin" && d.club !== u.club)
    )
      fail(403, "Choose your assigned club");
    return r.add("forms", { ...d, id: crypto.randomUUID(), applications: [] });
  },
  async applyClub(r, u, raw) {
    allow(u, "student");
    const d = z
      .object({ id: z.string(), note: z.string().trim().min(5).max(600) })
      .parse(raw);
    await r.change("forms", d.id, (f) => {
      if (formStatus(f) !== "Open") fail(409, "This form is not open");
      if (f.applications.some((x) => x.user === u.id)) return f;
      return {
        ...f,
        applications: [
          ...f.applications,
          {
            user: u.id,
            name: u.name,
            note: d.note,
            at: new Date().toISOString(),
          },
        ],
      };
    });
    return { ok: true };
  },
  async event(r, u, raw) {
    allow(u, "club_admin", "admin");
    const d = z
      .object({
        title: name,
        club: name,
        venue: name,
        date: z.string().datetime(),
        description: long,
      })
      .parse(raw);
    if (
      !clubNames.includes(d.club) ||
      (u.role === "club_admin" && u.club !== d.club)
    )
      fail(403, "Choose your assigned club");
    return r.add("events", { ...d, id: crypto.randomUUID(), attendees: [] });
  },
  async rsvp(r, u, raw) {
    allow(u, "student");
    const d = z.object({ id: z.string(), on: z.boolean() }).parse(raw);
    await r.change("events", d.id, (x) => {
      if (Date.parse(x.date) < Date.now()) fail(409, "This event has ended");
      return {
        ...x,
        attendees: [
          ...x.attendees.filter((i) => i !== u.id),
          ...(d.on ? [u.id] : []),
        ],
      };
    });
    return { ok: true };
  },
};
