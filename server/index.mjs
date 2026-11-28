import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import bcrypt from "bcrypt";
import { randomUUID } from "node:crypto";
import path from "node:path";
import {
  connect,
  disconnect,
  repo,
  localValue,
  production,
  demo,
} from "./db.mjs";
import { seed } from "./seed.mjs";
import {
  credentials,
  signup,
  staff,
  allow,
  safeUser,
  sign,
  verify,
  fail,
} from "../shared/auth.mjs";
import { demoProfile } from "../shared/seed.mjs";
import { ROLES } from "../shared/config.mjs";
import { apiRoutes } from "./routes.mjs";
await connect();
if (!(await repo.get("meta", "seeded")) && !production) await seed();
const secret =
  process.env.JWT_SECRET || (!production && (await localValue("jwt-secret")));
if (!secret || secret.length < 32)
  throw Error("Set JWT_SECRET to at least 32 random characters");
const app = express();
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        "script-src": ["'self'"],
        "style-src": ["'self'", "'unsafe-inline'"],
      },
    },
  }),
  cookieParser(),
  express.json({ limit: "512kb" }),
);
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (
    !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
    req.headers.origin &&
    new URL(req.headers.origin).host !== req.headers.host &&
    req.headers.origin !== process.env.APP_ORIGIN
  )
    return res.status(403).json({ error: "Origin mismatch" });
  next();
});
app.use(
  "/api/auth",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 80,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many attempts. Try again later." },
  }),
);
app.use("/api", async (req, res, next) => {
  const id = await verify(req.cookies.onebu, secret);
  req.user = id ? await repo.get("user", id) : null;
  next();
});
const cookie = {
  httpOnly: true,
  sameSite: "lax",
  secure: production,
  path: "/",
};
async function session(res, user) {
  res.cookie("onebu", await sign(user.id, secret), {
    ...cookie,
    maxAge: 8 * 3600000,
  });
  res.json(safeUser(user));
}
app.get("/api/auth/me", (q, r) =>
  r.json({ user: q.user ? safeUser(q.user) : null, demo, guest: demo }),
);
app.post("/api/auth/login", async (q, r) => {
  const d = credentials.parse(q.body);
  const u = (await repo.list("user")).find((u) => u.email === d.email);
  if (
    !u ||
    (production && u.demo) ||
    !(await bcrypt.compare(d.password, u.hash))
  )
    fail(401, "Email or password is incorrect");
  await session(r, u);
});
app.post("/api/auth/signup", async (q, r) => {
  const { password, ...d } = signup.parse(q.body);
  const u = await repo.add("user", {
    ...d,
    name: d.email.split("@")[0],
    id: randomUUID(),
    role: "student",
    hash: await bcrypt.hash(password, 12),
  });
  await session(r, u);
});
app.post("/api/auth/demo", async (q, r) => {
  if (!demo) fail(404, "Unavailable");
  const role = q.body.role ?? "student";
  if (!ROLES.includes(role)) fail(400, "Unknown role");
  await session(r, await repo.get("user", demoProfile(role).id));
});
app.post("/api/auth/logout", (q, r) =>
  r.clearCookie("onebu", cookie).json({ ok: true }),
);
app.post("/api/staff", async (q, r) => {
  allow(q.user, "admin");
  const { password, ...d } = staff.parse(q.body);
  r.json(
    safeUser(
      await repo.add("user", {
        ...d,
        id: randomUUID(),
        hash: await bcrypt.hash(password, 12),
      }),
    ),
  );
});
apiRoutes(app, repo);
app.use("/api", (q, r) => r.status(404).json({ error: "Route not found" }));
app.use(express.static("dist"));
app.get("/{*path}", (q, r) => r.sendFile(path.resolve("dist/index.html")));
app.use((e, q, r, n) => {
  const status =
    e.code === 11000 ? 409 : e.name === "ZodError" ? 400 : e.status || 500;
  r.status(status).json({
    error:
      e.code === 11000
        ? "This account or record already exists"
        : e.name === "ZodError"
          ? e.issues.map((i) => i.path.join(".") + " " + i.message).join(", ")
          : status < 500
            ? e.message
            : "Server error",
  });
  if (status >= 500) console.error(e);
});
const server = app.listen(Number(process.env.PORT) || 4000, "0.0.0.0", () =>
  console.log("OneBU API listening"),
);
for (const s of ["SIGTERM", "SIGINT"])
  process.on(s, () =>
    server.close(async () => {
      await disconnect();
      process.exit();
    }),
  );
