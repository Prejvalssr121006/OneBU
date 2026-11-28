import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { once } from "node:events";
import net from "node:net";
import { MongoMemoryServer } from "mongodb-memory-server";
import { parseEnrollment, ROLES } from "../shared/config.mjs";
import { samplePdf } from "../shared/modules/resources.mjs";
test(
  "Express + real MongoDB: account, role, upload and student journeys",
  { timeout: 150000 },
  async (t) => {
    const dir = await mkdtemp(path.join(tmpdir(), "onebu-http-")),
      m = await MongoMemoryServer.create({
        instance: {
          args: process.platform === "win32" ? [] : ["--nounixsocket"],
        },
      });
    const listener = net.createServer();
    listener.listen(0, "127.0.0.1");
    await once(listener, "listening");
    const port = listener.address().port;
    await new Promise((r) => listener.close(r));
    const secret = randomBytes(32).toString("hex"),
      password = randomBytes(18).toString("hex");
    const server = spawn(process.execPath, [path.resolve("server/index.mjs")], {
      cwd: dir,
      env: {
        ...process.env,
        MONGO_URI: m.getUri("onebu"),
        JWT_SECRET: secret,
        DEMO_PASSWORD: password,
        DEMO_MODE: "true",
        NODE_ENV: "test",
        PORT: String(port),
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let logs = "";
    server.stdout.on("data", (x) => (logs += x));
    server.stderr.on("data", (x) => (logs += x));
    t.after(async () => {
      if (server.exitCode === null) {
        server.kill("SIGTERM");
        await once(server, "exit");
      }
      await m.stop();
      await rm(dir, { recursive: true, force: true });
    });
    const base = "http://127.0.0.1:" + port + "/api/";
    let ready = false;
    for (let n = 0; n < 160; n++) {
      try {
        if ((await fetch(base + "auth/me")).ok) {
          ready = true;
          break;
        }
      } catch {}
      if (server.exitCode !== null) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    assert(ready, logs);
    const post = (p, d, c) =>
      fetch(base + p, {
        method: "POST",
        headers: {
          ...(d instanceof FormData
            ? {}
            : { "Content-Type": "application/json" }),
          ...(c ? { Cookie: c } : {}),
        },
        body: d instanceof FormData ? d : JSON.stringify(d),
      });
    const get = (p, c) => fetch(base + p, { headers: c ? { Cookie: c } : {} });
    async function data(res) {
      const d = await res.json();
      assert(res.ok, JSON.stringify(d));
      return d;
    }
    const getCookie = (res) => res.headers.get("set-cookie").split(";")[0];
    const demo = async (role) => getCookie(await post("auth/demo", { role }));
    assert.equal((await get("dashboard")).status, 401);
    const cookies = {};
    for (const role of ROLES) {
      cookies[role] = await demo(role);
      assert.equal(
        (await data(await get("auth/me", cookies[role]))).user.role,
        role,
      );
    }
    const account = {
      ...parseEnrollment("E24CSEU0765"),
      email: "integration@example.test",
      password,
      enrollment: "E24CSEU0765",
    };
    assert.equal(
      (await post("auth/signup", { ...account, role: "admin" })).status,
      400,
    );
    const sr = await post("auth/signup", account);
    assert.match(sr.headers.get("set-cookie"), /HttpOnly/);
    assert.equal((await data(sr)).role, "student");
    assert.equal((await post("auth/signup", account)).status, 409);
    const lr = await post("auth/login", { email: account.email, password });
    assert.equal(lr.status, 200);
    const c = getCookie(lr);
    const action = async (op, body, cookie = c) =>
      data(await post("actions/" + op, body, cookie));
    const dash = async (cookie = c) => data(await get("dashboard", cookie));
    assert.equal((await dash()).resources.length, 40);
    await action("attendance", {
      subject: "Algorithms",
      attended: 8,
      total: 10,
    });
    await action(
      "attendanceCSV",
      { csv: "enrollment,subject,attended,total\nE24CSEU0765,Algorithms,9,11" },
      cookies.faculty,
    );
    assert.equal((await dash()).attendance[0].attended, 9);
    await action("applyClub", {
      id: "form0",
      note: "I would like to help with registration.",
    });
    await action("rsvp", { id: "build", on: true });
    await action("track", { id: "job0", stage: "Saved" });
    await action("track", { id: "job0", stage: "Applied" });
    await action("register", { id: "or2", on: true });
    const state = await dash();
    assert(state.forms.find((x) => x.id === "form0").applied);
    assert(state.events.find((x) => x.id === "build").rsvp);
    assert.equal(
      state.opportunities.find((x) => x.id === "job0").stage,
      "Applied",
    );
    assert(state.orientations.find((x) => x.id === "or2").registered);
    const pdf = samplePdf({
      branch: "CSE",
      semester: 3,
      subject: "Data Structures",
      title: "Quiz",
      type: "Notes",
    });
    const upload = async (kind, bytes, mime, name) => {
      const fd = new FormData();
      fd.set("file", new Blob([bytes], { type: mime }), name);
      return post("files/" + kind, fd, c);
    };
    assert.equal(
      (await upload("pdf", "fake", "application/pdf", "fake.pdf")).status,
      400,
    );
    const attachment = await data(
      await upload("pdf", pdf, "application/pdf", "notes.pdf"),
    );
    const resource = await action("resource", {
      branch: "CSE",
      semester: 3,
      subject: "Algorithms",
      title: "Integration notes",
      type: "Notes",
      file: attachment.id,
    });
    let download = await get("resources/" + resource.id + "/download", c);
    assert.equal(await download.text(), pdf);
    assert.equal(
      (await dash()).resources.find((x) => x.id === resource.id).downloads,
      1,
    );
    await action("report", {
      id: resource.id,
      reason: "Review the semester tag",
    });
    await action(
      "moderate",
      { id: resource.id, decision: "Verify" },
      cookies.faculty,
    );
    assert((await dash()).resources.find((x) => x.id === resource.id).verified);
    const photo = await data(
      await upload(
        "photo",
        Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jqXkAAAAASUVORK5CYII=",
          "base64",
        ),
        "image/png",
        "issue.png",
      ),
    );
    const item = await action("complaint", {
      type: "Mess",
      title: "Test meal delay",
      description: "Student demo service request",
      location: "North Mess",
      meal: "Lunch",
      category: "Delay",
      hidden: true,
      photo: photo.id,
    });
    const peer = (await dash(cookies.student)).complaints.find(
      (x) => x.id === item.id,
    );
    assert.equal(peer.author, "Anonymous student");
    assert(!peer.photo);
    assert.equal((await get("files/" + photo.id, cookies.student)).status, 403);
    assert.equal(
      (await get("files/" + photo.id, cookies.mess_incharge)).status,
      200,
    );
    for (const status of ["Acknowledged", "In progress", "Resolved"])
      await action(
        "complaintStatus",
        { id: item.id, status, remark: "Demo status update" },
        cookies.mess_incharge,
      );
    await action("complaintStatus", {
      id: item.id,
      status: "Reopened",
      remark: "Issue returned",
    });
    assert.equal(
      (await dash()).complaints.find((x) => x.id === item.id).timeline.length,
      5,
    );
    assert.deepEqual(
      Object.keys(await data(await get("transparency"))).sort(),
      ["averageHours", "open", "resolved"],
    );
    assert.equal((await post("staff", { role: "admin" }, c)).status, 403);
    await data(
      await post(
        "staff",
        {
          role: "warden",
          email: "staff@example.test",
          password,
          name: "Warden Demo",
          scope: ["Cedar Block"],
        },
        cookies.admin,
      ),
    );
    const forged = await fetch(base + "actions/track", {
      method: "POST",
      headers: {
        Cookie: c,
        Origin: "https://other.invalid",
        "Content-Type": "application/json",
      },
      body: "{}",
    });
    assert.equal(forged.status, 403);
    assert.match(
      (await post("auth/logout", {}, c)).headers.get("set-cookie"),
      /onebu=;/,
    );
  },
);
