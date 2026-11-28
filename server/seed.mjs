import { staff } from "../shared/auth.mjs";
import bcrypt from "bcrypt";
import { connect, disconnect, repo, localValue, production } from "./db.mjs";
import { records, demoProfile } from "../shared/seed.mjs";
import { ROLES } from "../shared/config.mjs";
import { pathToFileURL } from "node:url";
export async function seed() {
  for (const [type, data] of records()) await repo.ensure(type, data);
  if (!production) {
    const password =
      process.env.DEMO_PASSWORD || (await localValue("demo-password"));
    const hash = await bcrypt.hash(password, 12);
    for (const role of ROLES)
      await repo.ensure("user", { ...demoProfile(role), hash });
  }
  if (production && process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const d = staff.parse({
      name: "Campus administrator",
      role: "admin",
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    });
    await repo.ensure("user", {
      id: "bootstrap-admin",
      name: d.name,
      email: d.email,
      role: d.role,
      hash: await bcrypt.hash(d.password, 12),
    });
  }
  await repo.ensure("meta", { id: "seeded", version: 1 });
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await connect();
    await seed();
    console.log(
      "OneBU seed ready. Demo emails: <role>@onebu.demo. Generated password in .data/demo-password unless DEMO_PASSWORD is set.",
    );
  } finally {
    await disconnect();
  }
}
