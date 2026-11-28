import bcrypt from "bcryptjs";
import { database, ensureSeed } from "./repo.mjs";
import { act, dashboard } from "../shared/domain.mjs";
import {
  allow,
  fail,
  credentials,
  signup,
  staff,
  sign,
  verify,
  safeUser,
} from "../shared/auth.mjs";
import { demoProfile } from "../shared/seed.mjs";
import {
  transparency,
  responsible,
  escalate,
} from "../shared/modules/complaints.mjs";
import { samplePdf } from "../shared/modules/resources.mjs";
import bundledAssets from "onebu:assets";
const json = (value, status = 200, headers = {}) =>
  new Response(JSON.stringify(value), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
const cookie = (value, age) =>
  "onebu=" + value + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + age;
async function session(u, s) {
  return json(safeUser(u), 200, {
    "Set-Cookie": cookie(await sign(u.id, s), 28800),
  });
}
let lastEscalation = 0;
async function handle(req, env) {
  const url = new URL(req.url),
    p = url.pathname,
    post = req.method === "POST",
    get = req.method === "GET";
  if (!p.startsWith("/api/")) {
    if (!get && req.method !== "HEAD")
      return new Response(null, { status: 405 });
    const asset =
      bundledAssets[p] ||
      (!p.split("/").at(-1).includes(".") && bundledAssets["/index.html"]);
    if (!asset) return new Response("File not found", { status: 404 });
    const body = Uint8Array.from(atob(asset[1]), (x) => x.charCodeAt(0));
    return new Response(req.method === "HEAD" ? null : body, {
      headers: {
        "Content-Type": asset[0],
        "Cache-Control": p.startsWith("/assets/")
          ? "public, max-age=31536000, immutable"
          : "no-cache",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "Content-Security-Policy":
          "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'",
      },
    });
  }
  if (!get && !post) fail(405, "Method unavailable");
  if (
    post &&
    req.headers.get("Origin") &&
    req.headers.get("Origin") !== url.origin
  )
    fail(403, "Origin mismatch");
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32)
    fail(503, "Session configuration unavailable");
  const r = database(env.DB);
  await ensureSeed(env.DB, r);
  const conf = {
    threshold: Math.max(
      1,
      Math.min(99, Number(env.ATTENDANCE_THRESHOLD) || 75),
    ),
    slaHours: Math.max(0.01, Number(env.COMPLAINT_SLA_HOURS) || 24),
  };
  if (get && p === "/api/transparency") return json(await transparency(r));
  const id = await verify(
      req.headers
        .get("Cookie")
        ?.split(/;\s*/)
        .find((x) => x.startsWith("onebu="))
        ?.slice(6),
      env.JWT_SECRET,
    ),
    u = id && (await r.get("user", id));
  if (get && p === "/api/auth/me")
    return json({ user: u ? safeUser(u) : null, demo: false, guest: true });
  if (post && p.startsWith("/api/auth/")) {
    const now = Date.now(),
      period = 900000,
      k =
        (req.headers.get("CF-Connecting-IP") || "site") +
        "-" +
        Math.floor(now / period);
    const a = await env.DB.prepare(
      "INSERT INTO auth_limits(key,hits,expires) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET hits=hits+1 RETURNING hits",
    )
      .bind(k, now + period)
      .first();
    if (a.hits > 60) fail(429, "Too many attempts. Please try later.");
    if (a.hits === 1)
      await env.DB.prepare("DELETE FROM auth_limits WHERE expires < ?")
        .bind(now)
        .run();
  }
  const max = p.startsWith("/api/files/") ? 5 * 1024 * 1024 + 8192 : 512 * 1024;
  async function readBounded() {
    if (Number(req.headers.get("Content-Length")) > max)
      fail(413, "Request too large");
    const reader = req.body?.getReader(),
      chunks = [];
    let size = 0;
    if (reader)
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > max) {
          await reader.cancel();
          fail(413, "Request too large");
        }
        chunks.push(value);
      }
    return new Blob(chunks, {
      type: req.headers.get("Content-Type") || "application/json",
    });
  }
  const body = async () => {
    const blob = await readBounded();
    try {
      return JSON.parse(await blob.text());
    } catch {
      fail(400, "Invalid JSON");
    }
  };
  if (post && p === "/api/auth/logout")
    return json({ ok: true }, 200, { "Set-Cookie": cookie("", 0) });
  if (post && p === "/api/auth/demo") {
    const input = await body();
    if (input.role && input.role !== "student")
      fail(403, "Staff demo access is local only");
    const guestId = crypto.randomUUID(),
      { enrollment, ...base } = demoProfile(),
      student = {
        ...base,
        id: guestId,
        email: "guest-" + guestId + "@onebu.demo",
        guest: true,
      };
    await r.add("user", student);
    for (const t of ["attendance", "tracker"]) {
      const v = await r.get(t, "demo-student");
      if (v) await r.add(t, { ...v, id: guestId });
    }
    return session(student, env.JWT_SECRET);
  }
  if (post && p === "/api/auth/signup") {
    const { password, ...d } = signup.parse(await body());
    const student = await r.add("user", {
      ...d,
      name: d.email.split("@")[0],
      id: crypto.randomUUID(),
      role: "student",
      hash: await bcrypt.hash(password, 10),
    });
    return session(student, env.JWT_SECRET);
  }
  if (post && p === "/api/auth/login") {
    const d = credentials.parse(await body());
    const row = await env.DB.prepare(
      "SELECT data FROM records WHERE type='user' AND json_extract(data,'$.email')=?",
    )
      .bind(d.email)
      .first();
    const user = row && JSON.parse(row.data);
    if (!user?.hash || !(await bcrypt.compare(d.password, user.hash)))
      fail(401, "Email or password is incorrect");
    return session(user, env.JWT_SECRET);
  }
  allow(u);
  if (post && p === "/api/staff") {
    allow(u, "admin");
    const { password, ...d } = staff.parse(await body());
    return json(
      safeUser(
        await r.add("user", {
          ...d,
          id: crypto.randomUUID(),
          hash: await bcrypt.hash(password, 10),
        }),
      ),
    );
  }
  if (get && p === "/api/dashboard") {
    if (Date.now() - lastEscalation > 60000) {
      await escalate(r, conf.slaHours);
      lastEscalation = Date.now();
    }
    return json(await dashboard(r, u, conf));
  }
  if (post && p.startsWith("/api/actions/"))
    return json(await act(r, u, p.slice(13), await body(), conf));
  if (post && p.startsWith("/api/files/")) {
    const kind = p.split("/").pop();
    allow(
      u,
      ...(kind === "photo" ? ["student"] : ["student", "faculty", "admin"]),
    );
    const blob = await readBounded();
    let fd;
    try {
      fd = await new Response(blob).formData();
    } catch {
      fail(400, "Invalid file upload");
    }
    const f = fd.get("file");
    if (!f || typeof f === "string" || f.size > 5 * 1024 * 1024)
      fail(400, "Select a file up to 5 MB");
    const b = new Uint8Array(await f.arrayBuffer());
    const mime =
      String.fromCharCode(...b.slice(0, 5)) === "%PDF-"
        ? "application/pdf"
        : b.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10"
          ? "image/png"
          : b[0] === 255 && b[1] === 216 && b[2] === 255
            ? "image/jpeg"
            : "";
    if (
      !mime ||
      f.type !== mime ||
      (kind === "pdf"
        ? mime !== "application/pdf"
        : kind !== "photo" || !mime.startsWith("image/"))
    )
      fail(400, "Invalid file type");
    const id = crypto.randomUUID();
    await env.BUCKET.put(id, b);
    try {
      await r.add("files", { id, kind, mime, owner: u.id });
    } catch (e) {
      await env.BUCKET.delete(id);
      throw e;
    }
    return json({ id });
  }
  if (get && p.startsWith("/api/files/")) {
    const f = await r.get("files", p.split("/").pop());
    if (!f) fail(404, "File missing");
    if (
      f.owner !== u.id &&
      u.role !== "admin" &&
      !(
        f.kind === "photo" &&
        (await r.list("complaints")).some(
          (x) => x.photo === f.id && responsible(u, x),
        )
      )
    )
      fail(403, "File access denied");
    const obj = await env.BUCKET.get(f.id);
    if (!obj) fail(404, "File missing");
    return download(obj.body, f.mime, "attachment." + f.mime.split("/")[1]);
  }
  const match = /^\/api\/resources\/([^/]+)\/download$/.exec(p);
  if (get && match) {
    const x = await r.get("resources", match[1]);
    if (!x || x.moderation === "Removed") fail(404, "Resource unavailable");
    const bytes = x.sample
      ? samplePdf(x)
      : (await env.BUCKET.get(x.file))?.body;
    if (!bytes) fail(404, "File unavailable");
    await r.change("resources", x.id, (d) => ({
      ...d,
      downloads: d.downloads + 1,
    }));
    return download(bytes, "application/pdf", "onebu-resource.pdf");
  }
  fail(404, "Route unavailable");
}
function download(bytes, mime, name) {
  return new Response(bytes, {
    headers: {
      "Content-Type": mime,
      "Content-Disposition": 'attachment; filename="' + name + '"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
export default {
  async fetch(req, env) {
    try {
      return await handle(req, env);
    } catch (e) {
      if (!e.status && e.name !== "ZodError") console.error(String(e));
      return json(
        {
          error:
            e.name === "ZodError"
              ? e.issues
                  .map((i) => i.path.join(".") + " " + i.message)
                  .join(", ")
              : e.status
                ? e.message
                : "The server could not complete the request",
        },
        e.name === "ZodError" ? 400 : e.status || 500,
      );
    }
  },
  async scheduled(_, env) {
    await escalate(database(env.DB), Number(env.COMPLAINT_SLA_HOURS) || 24);
  },
};
