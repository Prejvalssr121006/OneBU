import { z } from "zod";
import { allow, fail } from "../auth.mjs";
import { categories, hostels, messes, statuses } from "../config.mjs";
const rules = {
  Submitted: ["Acknowledged"],
  Acknowledged: ["In progress"],
  "In progress": ["Resolved"],
  Resolved: ["Reopened"],
  Reopened: ["Acknowledged"],
};
export const responsible = (u, x) =>
  u.role === "admin" ||
  ((x.type === "Hostel" ? u.role === "warden" : u.role === "mess_incharge") &&
    u.scope?.includes(x.location));
export async function escalate(repo, h, now = Date.now()) {
  for (const x of await repo.list("complaints"))
    if (
      ["Submitted", "Reopened"].includes(x.status) &&
      !x.escalated &&
      now - Date.parse(x.timeline.at(-1).at) >= h * 3600000
    )
      await repo.change("complaints", x.id, (r) =>
        ["Submitted", "Reopened"].includes(r.status) &&
        !r.escalated &&
        now - Date.parse(r.timeline.at(-1).at) >= h * 3600000
          ? {
              ...r,
              escalated: true,
              authority:
                r.type === "Hostel"
                  ? "Chief warden"
                  : "Campus services director",
            }
          : r,
      );
}
export async function transparency(repo) {
  const rows = await repo.list("complaints");
  const done = rows.filter((x) => x.status === "Resolved");
  return {
    open: rows.length - done.length,
    resolved: done.length,
    averageHours: done.length
      ? Math.round(
          (done.reduce(
            (s, x) =>
              s +
              (Date.parse(x.timeline.at(-1).at) - Date.parse(x.created)) /
                3600000,
            0,
          ) /
            done.length) *
            10,
        ) / 10
      : null,
  };
}
export async function complaintsRead(repo, u) {
  const rows = await repo.list("complaints");
  return {
    complaints: rows
      .sort((a, b) => b.created.localeCompare(a.created))
      .map((x) => {
        const own = x.owner === u.id,
          manage = responsible(u, x);
        return {
          id: x.id,
          title: x.title,
          type: x.type,
          location: x.location,
          category: x.category,
          status: x.status,
          created: x.created,
          escalated: x.escalated,
          votes: x.voters.length,
          voted: x.voters.includes(u.id),
          own,
          manage,
          author: x.hidden && !own && !manage ? "Anonymous student" : x.author,
          ...(own || manage
            ? {
                description: x.description,
                room: x.room,
                meal: x.meal,
                photo: x.photo,
                authority: x.authority,
                timeline: x.timeline,
              }
            : {}),
        };
      }),
    transparency: await transparency(repo),
  };
}
export const complaintActions = {
  async complaint(repo, u, raw) {
    allow(u, "student");
    const d = z
      .object({
        type: z.enum(["Hostel", "Mess"]),
        location: z.string(),
        title: z.string().trim().min(4).max(120),
        description: z.string().trim().min(8).max(1500),
        category: z.string(),
        room: z.string().max(15).optional(),
        meal: z.enum(["Breakfast", "Lunch", "Snacks", "Dinner"]).optional(),
        hidden: z.boolean(),
        photo: z.string().uuid().optional(),
      })
      .parse(raw);
    if (
      !(d.type === "Hostel" ? hostels : messes).includes(d.location) ||
      !categories[d.type].includes(d.category) ||
      (d.type === "Hostel" ? !d.room || d.photo : !d.meal)
    )
      fail(400, "Complete the location and issue details");
    if (d.photo) {
      const f = await repo.get("files", d.photo);
      if (!f || f.owner !== u.id || f.kind !== "photo")
        fail(400, "Invalid attachment");
    }
    const now = new Date().toISOString();
    return {
      id: (
        await repo.add("complaints", {
          ...d,
          id: crypto.randomUUID(),
          owner: u.id,
          author: u.name,
          created: now,
          status: "Submitted",
          authority:
            d.location + (d.type === "Hostel" ? " warden" : " in-charge"),
          escalated: false,
          voters: [],
          timeline: [
            { status: "Submitted", at: now, remark: "Complaint received" },
          ],
        })
      ).id,
    };
  },
  async complaintStatus(repo, u, raw) {
    const { id, status, remark } = z
      .object({
        id: z.string(),
        status: z.enum(statuses),
        remark: z.string().trim().min(2).max(500),
      })
      .parse(raw);
    await repo.change("complaints", id, (x) => {
      if (!responsible(u, x) && !(u.id === x.owner && status === "Reopened"))
        fail(403, "Assigned authority access required");
      if (!rules[x.status].includes(status))
        fail(409, "Invalid status transition");
      return {
        ...x,
        status,
        escalated: status === "Reopened" ? false : x.escalated,
        timeline: [
          ...x.timeline,
          { status, remark, at: new Date().toISOString() },
        ],
      };
    });
    return { ok: true };
  },
  async complaintVote(repo, u, raw) {
    allow(u, "student");
    const { id, on } = z.object({ id: z.string(), on: z.boolean() }).parse(raw);
    await repo.change("complaints", id, (x) => ({
      ...x,
      voters: [...x.voters.filter((v) => v !== u.id), ...(on ? [u.id] : [])],
    }));
    return { ok: true };
  },
};
export function complaintSeed({ add, date }) {
  const titles = [
    "Water cooler near the common room needs repair",
    "Lunch counter serving delay",
    "Study lounge Wi-Fi disconnects",
    "More vegetarian options at dinner",
    "Corridor light flickers on level two",
    "Clean drinking glasses at breakfast",
    "Bathroom tap leaking on second floor",
    "Portion sizes at the lunch counter",
    "Laundry room power socket loose",
    "Evening snacks arrive late",
    "Lift lobby needs cleaning",
    "Breakfast fruit quality",
    "Water pressure in the east wing",
    "Dinner queue near serving station",
    "Door closer needs repair",
    "Review handwashing facilities",
    "Common-room ceiling fan",
    "Add extra rice at lunch",
    "Stairwell lighting issue",
    "Food temperature at dinner",
  ];
  titles.forEach((title, i) => {
    const type = i % 2 ? "Mess" : "Hostel",
      location = (type === "Hostel" ? hostels : messes)[Math.floor(i / 2) % 2],
      ss = ["Submitted", "Acknowledged", "In progress", "Resolved", "Reopened"],
      idx = i % 5;
    add("complaints", {
      id: "c" + i,
      type,
      location,
      title,
      description:
        title + ". Please inspect the issue during the next service round.",
      room: type === "Hostel" ? "B-" + (201 + i) : "",
      meal: type === "Mess" ? "Lunch" : "",
      category: categories[type][i % categories[type].length],
      created: date(-4 - (i % 4)),
      status: ss[idx],
      owner: i % 4 === 0 ? "demo-student" : "seed-student-" + i,
      author:
        i % 4 === 0
          ? "Vedant Sharma"
          : ["Aditi Singh", "Kabir Shah", "Sara Roy"][i % 3],
      hidden: i % 3 === 0,
      escalated: i % 5 === 0,
      authority:
        i % 5 === 0
          ? type === "Hostel"
            ? "Chief warden"
            : "Campus services director"
          : location + " team",
      voters: Array.from({ length: i % 6 }, (_, j) => "peer-" + j),
      timeline: ss
        .slice(0, idx + 1)
        .map((status, j) => ({
          status,
          remark: [
            "Complaint received",
            "Assigned to service team",
            "Work has started",
            "Service completed",
            "Issue recurred",
          ][j],
          at: date(-4 - (i % 4), j * 4),
        })),
    });
  });
}
