import { z } from "zod";
import { branches, schools, streams, years, ROLES } from "./config.mjs";
import { SignJWT, jwtVerify } from "jose";
export const credentials = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .max(180)
      .transform((x) => x.toLowerCase()),
    password: z
      .string()
      .min(8)
      .max(72)
      .refine(
        (v) => new TextEncoder().encode(v).length <= 72,
        "Use up to 72 UTF-8 bytes",
      ),
  })
  .strict();
export const signup = credentials
  .extend({
    enrollment: z
      .string()
      .trim()
      .min(4)
      .max(30)
      .regex(/^[a-zA-Z0-9-]+$/)
      .transform((x) => x.toUpperCase()),
    branch: z.enum(Object.keys(branches)),
    school: z.enum(schools),
    stream: z.string(),
    batch: z
      .number()
      .int()
      .refine((x) => years().includes(x)),
  })
  .strict()
  .refine(
    (x) => streams[x.branch].includes(x.stream),
    "Select a stream for this branch",
  );
export const staff = credentials
  .extend({
    role: z.enum(ROLES.slice(1)),
    name: z.string().trim().min(2).max(80),
    scope: z.array(z.string().max(80)).max(5).default([]),
    club: z.string().max(70).optional(),
  })
  .strict();
export function safeUser({ hash, ...user }) {
  return user;
}
export async function sign(id, secret) {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer("onebu")
    .setSubject(id)
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(new TextEncoder().encode(secret));
}
export async function verify(token, secret) {
  if (!token) return;
  try {
    return (
      await jwtVerify(token, new TextEncoder().encode(secret), {
        issuer: "onebu",
        algorithms: ["HS256"],
      })
    ).payload.sub;
  } catch {
    return;
  }
}
export function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}
export const allow = (u, ...roles) => {
  if (!u) fail(401, "Please sign in");
  if (roles.length && !roles.includes(u.role))
    fail(403, "Your role does not have access");
};
