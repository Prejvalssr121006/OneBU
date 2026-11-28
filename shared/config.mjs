export const ROLES = [
  "student",
  "faculty",
  "warden",
  "mess_incharge",
  "club_admin",
  "placement_cell",
  "admin",
];
export const branches = {
  CSE: "Computer Science & Engineering",
  ECE: "Electronics & Communication",
  ME: "Mechanical Engineering",
};
export const streams = {
  CSE: ["Core", "Artificial Intelligence", "Data Science"],
  ECE: ["Core", "Embedded Systems"],
  ME: ["Core", "Robotics"],
};
export const schools = [
  "School of Computer Science Engineering and Technology",
  "School of Engineering and Applied Sciences",
];
export const years = () =>
  Array.from({ length: 9 }, (_, i) => new Date().getFullYear() + 1 - i);
export const enrollmentRule = {
  pattern: /^E(\d{2})(CSE|ECE|ME)([A-Z])(\d{3,5})$/,
  school: { CSE: schools[0], ECE: schools[1], ME: schools[1] },
  stream: { U: "Core", A: "Artificial Intelligence", D: "Data Science" },
};
export function parseEnrollment(value) {
  const m = enrollmentRule.pattern.exec(value.trim().toUpperCase());
  if (!m) return null;
  return {
    batch: 2000 + Number(m[1]),
    branch: m[2],
    stream: streams[m[2]].includes(enrollmentRule.stream[m[3]])
      ? enrollmentRule.stream[m[3]]
      : "Core",
    school: enrollmentRule.school[m[2]],
  };
}
export const hostels = ["Maple Block", "Cedar Block"],
  messes = ["North Mess", "South Mess"];
export const categories = {
  Hostel: [
    "Maintenance",
    "Electrical",
    "Water",
    "Wi-Fi",
    "Cleanliness",
    "Safety",
    "Other",
  ],
  Mess: ["Hygiene", "Quality", "Quantity", "Delay", "Other"],
};
export const statuses = [
  "Submitted",
  "Acknowledged",
  "In progress",
  "Resolved",
  "Reopened",
];
export const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const audience = (item, user) =>
  (!item.branch || item.branch === user.branch) &&
  (!item.stream || item.stream === user.stream) &&
  (!item.batch || Number(item.batch) === Number(user.batch));
export const campusParts = (at = new Date()) => {
  const f = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const p = Object.fromEntries(f.map((x) => [x.type, x.value]));
  return { day: days.indexOf(p.weekday), time: p.hour + ":" + p.minute };
};
export const dayMs = 86400000;
