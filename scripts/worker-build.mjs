import { build } from "esbuild";
import { readdir, readFile, mkdir, copyFile } from "node:fs/promises";
import path from "node:path";
const assets = {};
const types = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".html": "text/html",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
  ".csv": "text/csv",
};
async function collect(dir) {
  for (const f of await readdir(dir, { withFileTypes: true })) {
    const name = path.join(dir, f.name);
    if (f.isDirectory()) await collect(name);
    else
      assets["/" + path.relative("dist", name).split(path.sep).join("/")] = [
        types[path.extname(name)] || "application/octet-stream",
        (await readFile(name)).toString("base64"),
      ];
  }
}
await collect("dist");
await mkdir("dist/server", { recursive: true });
await mkdir("dist/.openai", { recursive: true });
await copyFile(".openai/hosting.json", "dist/.openai/hosting.json");
await build({
  entryPoints: ["worker/index.mjs"],
  bundle: true,
  minify: true,
  format: "esm",
  platform: "browser",
  outfile: "dist/server/index.js",
  plugins: [
    {
      name: "frontend-assets",
      setup(b) {
        b.onResolve({ filter: /^onebu:assets$/ }, () => ({
          path: "assets",
          namespace: "onebu",
        }));
        b.onLoad({ filter: /.*/, namespace: "onebu" }, () => ({
          contents: JSON.stringify(assets),
          loader: "json",
        }));
      },
    },
  ],
});
