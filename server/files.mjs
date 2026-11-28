import multer from "multer";
import { mkdir, writeFile, readFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { allow, fail } from "../shared/auth.mjs";
import { responsible } from "../shared/modules/complaints.mjs";
import { samplePdf } from "../shared/modules/resources.mjs";
export function fileType(b) {
  if (b.subarray(0, 5).toString() === "%PDF-") return "application/pdf";
  if (b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
    return "image/png";
  if (b[0] === 255 && b[1] === 216 && b[2] === 255) return "image/jpeg";
}
export function fileRoutes(app, repo) {
  const dir = path.resolve(process.env.UPLOAD_DIR || "uploads"),
    upload = multer({
      storage: multer.memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 },
    });
  app.post(
    "/api/files/:kind",
    (q, r, n) => {
      allow(
        q.user,
        ...(q.params.kind === "photo"
          ? ["student"]
          : ["student", "faculty", "admin"]),
      );
      n();
    },
    (q, r, n) =>
      upload.single("file")(q, r, (e) =>
        e
          ? n(
              Object.assign(
                Error(
                  e.code === "LIMIT_FILE_SIZE"
                    ? "Maximum file size is 5 MB"
                    : "Invalid upload",
                ),
                { status: 400 },
              ),
            )
          : n(),
      ),
    async (q, r) => {
      const f = q.file,
        kind = q.params.kind,
        mime = f && fileType(f.buffer);
      if (
        !mime ||
        f.mimetype !== mime ||
        (kind === "photo"
          ? !mime.startsWith("image/")
          : kind !== "pdf" || mime !== "application/pdf")
      )
        fail(400, "Choose a valid PDF, JPEG or PNG for this upload");
      const id = randomUUID();
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, id), f.buffer, {
        flag: "wx",
        mode: 0o600,
      });
      try {
        await repo.add("files", { id, kind, mime, owner: q.user.id });
      } catch (e) {
        await unlink(path.join(dir, id));
        throw e;
      }
      r.json({ id });
    },
  );
  app.get("/api/resources/:id/download", async (q, r) => {
    allow(q.user);
    const x = await repo.get("resources", q.params.id);
    if (!x || x.moderation === "Removed") fail(404, "Resource unavailable");
    const bytes = x.sample
      ? Buffer.from(samplePdf(x))
      : await readFile(path.join(dir, x.file));
    await repo.change("resources", x.id, (v) => ({
      ...v,
      downloads: v.downloads + 1,
    }));
    r.set("Content-Disposition", 'attachment; filename="onebu-resource.pdf"')
      .type("application/pdf")
      .send(bytes);
  });
  app.get("/api/files/:id", async (q, r) => {
    allow(q.user);
    const f = await repo.get("files", q.params.id);
    if (!f) fail(404, "File unavailable");
    if (f.owner !== q.user.id && q.user.role !== "admin") {
      const ok =
        f.kind === "photo"
          ? (await repo.list("complaints")).some(
              (x) => x.photo === f.id && responsible(q.user, x),
            )
          : (await repo.list("resources")).some(
              (x) => x.file === f.id && x.moderation !== "Removed",
            );
      if (!ok) fail(403, "File access denied");
    }
    r.set(
      "Content-Disposition",
      'attachment; filename="onebu-' +
        (f.kind === "photo"
          ? "photo." + f.mime.split("/")[1]
          : "resource.pdf") +
        '"',
    )
      .type(f.mime)
      .send(await readFile(path.join(dir, f.id)));
  });
}
