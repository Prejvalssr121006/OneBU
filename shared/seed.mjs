import { ROLES, branches, schools, dayMs } from "./config.mjs";
export const names = [
  "Vedant Sharma",
  "Dr. Meera Nair",
  "Ravi Menon",
  "Anita Rao",
  "Ishaan Gupta",
  "Priya Mehta",
  "Arjun Sethi",
];
export const demoProfile = (role = "student") => ({
  id: "demo-" + role,
  role,
  name: names[ROLES.indexOf(role)],
  email: role + "@onebu.demo",
  branch: "CSE",
  stream: "Core",
  school: schools[0],
  batch: 2024,
  scope:
    role === "warden"
      ? ["Maple Block"]
      : role === "mess_incharge"
        ? ["North Mess"]
        : [],
  club: "CSI",
  demo: true,
  ...(role === "student" ? { enrollment: "E24CSEU0123" } : {}),
});
export const seeders = [];
export function records(now = Date.now()) {
  const rows = [];
  const add = (type, data) => rows.push([type, data]);
  const date = (days, hours = 0) =>
    new Date(now + days * dayMs + hours * 3600000).toISOString();
  for (const fn of seeders) fn({ add, date, now });
  return rows;
}
import { academicSeed } from "./modules/academic.mjs";
seeders.push(academicSeed);
import { complaintSeed } from "./modules/complaints.mjs";
seeders.push(complaintSeed);
import { attendanceSeed } from "./modules/attendance.mjs";
seeders.push(attendanceSeed);
import { clubSeed } from "./modules/clubs.mjs";
seeders.push(clubSeed);
import { resourceSeed } from "./modules/resources.mjs";
seeders.push(resourceSeed);
import { careerSeed } from "./modules/careers.mjs";
seeders.push(careerSeed);
