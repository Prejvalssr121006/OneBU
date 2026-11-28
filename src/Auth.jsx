import React, { useState } from "react";
import { Logo, Form, Field, request } from "./ui";
import {
  parseEnrollment,
  branches,
  streams,
  schools,
  years,
} from "../shared/config.mjs";
import { ArrowLeft, GraduationCap } from "lucide-react";
export function Auth({ done, demo, guest }) {
  const [signup, S] = useState(false),
    [step, P] = useState(1),
    [id, I] = useState(""),
    [info, F] = useState({
      school: schools[0],
      branch: "",
      stream: "",
      batch: 2024,
    }),
    [error, E] = useState("");
  function set(k, v) {
    F((s) => ({
      ...s,
      [k]: v,
      ...(k === "branch" ? { stream: streams[v]?.[0] || "" } : {}),
    }));
  }
  return (
    <div className="authpage">
      <div className="authbrand">
        <Logo />
        <div>
          <h1>
            Your campus.
            <br />
            One workspace.
          </h1>
          <p>Bennett University · Greater Noida</p>
        </div>
        <img src="/art/campus.svg" alt="Illustrated university campus" />
      </div>
      <main className="authform">
        <Tagline />
        <h1>
          {signup
            ? step === 1
              ? "Find your cohort"
              : "Create your account"
            : "Welcome back"}
        </h1>
        <p>
          {signup
            ? "Step " + step + " of 2 · Student signup"
            : "Sign in to your OneBU workspace."}
        </p>
        {signup && step === 1 ? (
          <Form
            label="Continue"
            submit={async () => {
              if (!info.branch || !info.stream)
                throw Error("Choose your branch and stream");
              P(2);
            }}
          >
            <label className="field">
              <span>Enrollment number</span>
              <input
                value={id}
                minLength={4}
                maxLength={30}
                pattern="[A-Za-z0-9\-]+"
                onChange={(e) => {
                  let v = e.target.value.toUpperCase();
                  I(v);
                  const d = parseEnrollment(v);
                  F(
                    d || {
                      school: schools[0],
                      branch: "",
                      stream: "",
                      batch: 2024,
                    },
                  );
                }}
                required
                placeholder="E24CSEU0123"
              />
            </label>
            <small>
              {parseEnrollment(id)
                ? "Suggested from your enrollment. You can edit every field."
                : "Choose your school, branch, stream and batch below."}
            </small>
            {[
              ["school", "School", schools],
              [
                "branch",
                "Branch",
                [["", "Select branch"], ...Object.entries(branches)],
              ],
              [
                "stream",
                "Stream",
                info.branch
                  ? streams[info.branch]
                  : [["", "Select branch first"]],
              ],
              ["batch", "Batch year", years()],
            ].map(([key, label, opts]) => (
              <label className="field" key={key}>
                <span>{label}</span>
                <select
                  value={info[key]}
                  required
                  onChange={(e) =>
                    set(
                      key,
                      key === "batch" ? Number(e.target.value) : e.target.value,
                    )
                  }
                >
                  {opts.map((o) => (
                    <option
                      key={Array.isArray(o) ? o[0] : o}
                      value={Array.isArray(o) ? o[0] : o}
                    >
                      {Array.isArray(o) ? o[1] : o}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </Form>
        ) : (
          <Form
            key={signup ? "signup" : "login"}
            label={signup ? "Create student account" : "Sign in"}
            submit={async (f) => {
              const d = Object.fromEntries(f);
              await request(
                "auth/" + (signup ? "signup" : "login"),
                signup ? { ...d, ...info, enrollment: id } : d,
              );
              await done();
            }}
          >
            <Field
              name="email"
              label="Email"
              type="email"
              autoComplete="email"
            />
            <Field
              type="password"
              name="password"
              label="Password"
              minLength="8"
              maxLength="72"
              autoComplete={signup ? "new-password" : "current-password"}
            />
          </Form>
        )}
        {signup && step === 2 && (
          <button className="textbtn" onClick={() => P(1)}>
            Back to cohort details
          </button>
        )}
        <button
          className="textbtn"
          onClick={() => {
            S(!signup);
            P(1);
          }}
        >
          {signup
            ? "Already have an account? Sign in"
            : "New student? Create an account"}
        </button>
        {guest && (
          <button
            className="secondary"
            onClick={async () => {
              try {
                await request("auth/demo", {});
                await done();
              } catch (e) {
                E(e.message);
              }
            }}
          >
            Explore the student demo
          </button>
        )}
        {error && <p className="error">{error}</p>}
      </main>
    </div>
  );
}
function Tagline() {
  return (
    <div className="authicon">
      <GraduationCap size={24} />
    </div>
  );
}
