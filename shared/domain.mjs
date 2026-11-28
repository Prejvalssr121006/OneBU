import { allow, fail } from "./auth.mjs";
import { academicRead, academicActions } from "./modules/academic.mjs";
export const readers = [academicRead],
  actions = { ...academicActions };
export async function dashboard(repo, user, config) {
  allow(user);
  return Object.assign(
    { config },
    ...(await Promise.all(readers.map((f) => f(repo, user, config)))),
  );
}
export async function act(repo, user, op, data, config) {
  allow(user);
  if (!Object.hasOwn(actions, op)) fail(404, "Unknown action");
  return actions[op](repo, user, data, config);
}
import { complaintsRead, complaintActions } from "./modules/complaints.mjs";
readers.push(complaintsRead);
Object.assign(actions, complaintActions);
import { attendanceRead, attendanceActions } from "./modules/attendance.mjs";
readers.push(attendanceRead);
Object.assign(actions, attendanceActions);
import { clubsRead, clubActions } from "./modules/clubs.mjs";
readers.push(clubsRead);
Object.assign(actions, clubActions);
import { resourcesRead, resourceActions } from "./modules/resources.mjs";
readers.push(resourcesRead);
Object.assign(actions, resourceActions);
import { careersRead, careerActions } from "./modules/careers.mjs";
readers.push(careersRead);
Object.assign(actions, careerActions);
