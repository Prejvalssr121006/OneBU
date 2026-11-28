import React, { useState } from "react";
import { useApp, Head, Panel, Field, Form, Tag, Empty } from "../ui";
import { Plus, Upload, Calculator, Activity } from "lucide-react";
import { attendanceMath } from "../../shared/modules/attendance.mjs";
function Simulator({ item, p }) {
  const [a, A] = useState(0),
    [m, M] = useState(0);
  const result = attendanceMath(item.attended + a, item.total + a + m, p);
  return (
    <>
      <p className="detailcopy">
        Start with {item.attended} attended out of {item.total} classes in{" "}
        {item.subject}.
      </p>
      <div className="formgrid">
        {[
          ["Future classes attended", a, A],
          ["Future classes missed", m, M],
        ].map(([l, v, F]) => (
          <label className="field" key={l}>
            <span>{l}</span>
            <input
              type="number"
              min="0"
              max="1000"
              value={v}
              onChange={(e) =>
                F(
                  Math.max(
                    0,
                    Math.min(1000, Math.floor(Number(e.target.value))),
                  ),
                )
              }
            />
          </label>
        ))}
      </div>
      <div className="highlight">
        <Calculator />
        <div>
          <small>PROJECTED ATTENDANCE</small>
          <h2>{result.pct ?? "—"}%</h2>
          <p>{result.good ? "Above threshold" : "Below threshold"}</p>
        </div>
      </div>
    </>
  );
}
export function Attendance() {
  const { data, u, open, close, act } = useApp(),
    p = data.config.threshold;
  function edit(x = {}) {
    open(
      "Record subject attendance",
      <Form
        submit={async (f) => {
          await act("attendance", {
            subject: f.get("subject"),
            attended: Number(f.get("attended")),
            total: Number(f.get("total")),
          });
          close();
        }}
      >
        <Field
          name="subject"
          label="Subject"
          initial={x.subject}
          readOnly={!!x.subject}
        />
        <div className="formgrid">
          <Field
            type="number"
            name="attended"
            label="Classes attended"
            min="0"
            initial={x.attended}
          />
          <Field
            type="number"
            name="total"
            label="Total classes"
            min="0"
            initial={x.total}
          />
        </div>
      </Form>,
    );
  }
  function csv() {
    open(
      "Import attendance CSV",
      <Form
        label="Import records"
        submit={async (f) => {
          const file = f.get("file");
          if (file.size > 256000) throw Error("CSV must be under 256 KB");
          await act("attendanceCSV", { csv: await file.text() });
          close();
        }}
      >
        <p className="muted">
          Include the columns enrollment, subject, attended, total. Matching
          subject totals are replaced.
        </p>
        <a href="/attendance-template.csv" download>
          Download example CSV
        </a>
        <Field
          type="file"
          name="file"
          label="CSV file"
          accept=".csv,text/csv"
        />
      </Form>,
    );
  }
  return (
    <>
      <Head
        title="Attendance"
        sub={"Manually maintained attendance · " + p + "% target"}
        action={
          u.role === "student" ? (
            <button className="primary" onClick={() => edit()}>
              <Plus />
              Add subject
            </button>
          ) : (
            ["faculty", "admin"].includes(u.role) && (
              <button className="primary" onClick={csv}>
                <Upload />
                Import CSV
              </button>
            )
          )
        }
      />
      <div className="cards">
        {data.attendance.map((x) => {
          const v = attendanceMath(x.attended, x.total, p);
          return (
            <article key={x.id} className="panel contentcard">
              <div className="between">
                <Activity size={20} />
                <Tag color={v.good ? "green" : "orange"}>
                  {v.pct === null
                    ? "No classes"
                    : v.good
                      ? "On track"
                      : "Needs attention"}
                </Tag>
              </div>
              <h3>{x.subject}</h3>
              <div className="attnum">
                {v.pct ?? "—"}%{" "}
                <small>
                  {x.attended} / {x.total} classes
                </small>
              </div>
              <div className={"meter " + (v.good ? "green" : "orange")}>
                <i style={{ width: (v.pct || 0) + "%" }} />
              </div>
              <p>
                {!x.total
                  ? "Add your first class to see a projection."
                  : v.good
                    ? "You can miss " +
                      v.miss +
                      " more " +
                      (v.miss === 1 ? "class" : "classes") +
                      "."
                    : "You must attend the next " +
                      v.need +
                      " " +
                      (v.need === 1 ? "class" : "classes") +
                      "."}
              </p>
              <div className="cardactions">
                <button
                  className="secondary"
                  onClick={() =>
                    open("What-if simulator", <Simulator item={x} p={p} />)
                  }
                >
                  <Calculator size={14} />
                  What if?
                </button>
                <button className="textbtn" onClick={() => edit(x)}>
                  Edit totals
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {!data.attendance.length && (
        <Empty
          text={
            ["faculty", "admin"].includes(u.role)
              ? "Ready to import class attendance"
              : "No attendance entries yet"
          }
          detail={
            u.role === "student"
              ? "Add a subject and record your attended and total classes."
              : undefined
          }
        />
      )}
    </>
  );
}
