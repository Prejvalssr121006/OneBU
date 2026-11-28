import mongoose from "mongoose";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
export const production = process.env.NODE_ENV === "production";
export const demo = !production && process.env.DEMO_MODE !== "false";
let memory;
export async function localValue(name) {
  await mkdir(".data", { recursive: true, mode: 0o700 });
  const path = ".data/" + name;
  try {
    return (await readFile(path, "utf8")).trim();
  } catch {
    try {
      await writeFile(path, randomBytes(32).toString("base64url"), {
        flag: "wx",
        mode: 0o600,
      });
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
    }
    return (await readFile(path, "utf8")).trim();
  }
}
export async function connect() {
  let uri = process.env.MONGO_URI;
  if (!uri) {
    if (production) throw Error("Production requires MONGO_URI");
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    await mkdir(".data/mongo", { recursive: true });
    memory = await MongoMemoryServer.create({
      instance: {
        args: process.platform === "win32" ? [] : ["--nounixsocket"],
        dbPath: ".data/mongo",
        storageEngine: "wiredTiger",
        dbName: "onebu",
      },
    });
    uri = memory.getUri("onebu");
  }
  await mongoose.connect(uri);
  await Model.init();
}
export async function disconnect() {
  await mongoose.disconnect();
  if (memory) await memory.stop({ doCleanup: false });
}
const schema = new mongoose.Schema(
  {
    _id: String,
    type: { type: String, required: true, index: true },
    v: { type: Number, default: 0 },
    data: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { versionKey: false, minimize: false },
);
schema.index(
  { "data.email": 1 },
  { unique: true, partialFilterExpression: { type: "user" } },
);
schema.index(
  { "data.enrollment": 1 },
  {
    unique: true,
    partialFilterExpression: {
      type: "user",
      "data.enrollment": { $type: "string" },
    },
  },
);
const Model = mongoose.model("Record", schema);
const mongo = {
  async list(type) {
    return (await Model.find({ type }).lean()).map((r) => r.data);
  },
  async get(type, id) {
    return (await Model.findById(type + "/" + id).lean())?.data;
  },
  async add(type, data) {
    await Model.create({ _id: type + "/" + data.id, type, data });
    return data;
  },
  async ensure(type, data) {
    await Model.updateOne(
      { _id: type + "/" + data.id },
      { $setOnInsert: { type, data, v: 0 } },
      { upsert: true },
    );
  },
  async change(type, id, fn) {
    for (let i = 0; i < 8; i++) {
      const r = await Model.findById(type + "/" + id).lean();
      if (!r) throw Object.assign(Error("Item not found"), { status: 404 });
      const data = fn(r.data);
      if (
        (
          await Model.updateOne(
            { _id: r._id, v: r.v },
            { $set: { data }, $inc: { v: 1 } },
          )
        ).modifiedCount
      )
        return data;
    }
    throw Object.assign(Error("Please retry your update"), { status: 409 });
  },
};

export const repo = mongo;
