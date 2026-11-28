import cron from "node-cron";
import { escalate, transparency } from "../shared/modules/complaints.mjs";
import { fileRoutes } from "./files.mjs";
import { dashboard, act } from "../shared/domain.mjs";
export const settings = {
  threshold: Math.max(
    1,
    Math.min(99, Number(process.env.ATTENDANCE_THRESHOLD) || 75),
  ),
  slaHours: Math.max(0.01, Number(process.env.COMPLAINT_SLA_HOURS) || 24),
};
export function apiRoutes(app, repo) {
  fileRoutes(app, repo);
  cron.schedule("* * * * *", () =>
    escalate(repo, settings.slaHours).catch(console.error),
  );
  app.get("/api/transparency", async (q, r) =>
    r.json(await transparency(repo)),
  );
  app.get("/api/dashboard", async (q, r) =>
    r.json(await dashboard(repo, q.user, settings)),
  );
  app.post("/api/actions/:op", async (q, r) =>
    r.json(await act(repo, q.user, q.params.op, q.body, settings)),
  );
}
