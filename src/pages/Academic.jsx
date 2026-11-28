import { useSearchParams } from "react-router-dom";
import React, { useState } from "react";
import {
  CalendarDays,
  BookOpen,
  Clock3,
  MapPin,
  Plus,
  Pin,
  ChevronRight,
  CalendarClock,
} from "lucide-react";
import {
  useApp,
  Head,
  Panel,
  Empty,
  Tabs,
  Tag,
  Field,
  Form,
  Modal,
  SearchBox,
  fmt,
  datetime,
} from "../ui";
import { branches, days, campusParts } from "../../shared/config.mjs";
export const colors = {
  Exam: "purple",
  Club: "green",
  Internship: "orange",
  General: "blue",
  Event: "pink",
};
export function noticeDetail(n, open) {
  open(
    n.title,
    <>
      <Tag color={colors[n.kind]}>{n.kind}</Tag>
      <p className="detailcopy">{n.body}</p>
      <p className="muted">
        {n.author} · {fmt(n.created)} · Expires {fmt(n.expires)}
      </p>
    </>,
  );
}
export function NoticeRows({ list }) {
  const { open } = useApp();
  return list.length ? (
    list.map((n) => (
      <button
        key={n.id}
        className="noticeRow"
        onClick={() => noticeDetail(n, open)}
      >
        <span className="noticeMeta">
          <Tag color={colors[n.kind]}>{n.kind}</Tag>
          {n.pinned && <Pin size={13} />}
          <small>{fmt(n.created)}</small>
        </span>
        <strong>{n.title}</strong>
        <small>{n.author}</small>
      </button>
    ))
  ) : (
    <Empty text="No notices for this audience" />
  );
}
export function ClassRows({ list, edit }) {
  return list.length ? (
    list.map((x, i) => (
      <div className="classrow" key={x.id}>
        <div className="classTimes">
          <strong>{x.start}</strong>
          <small>{x.end}</small>
        </div>
        <div className={"classline line" + (i % 3)} />
        <div className="classinfo">
          <strong>{x.title}</strong>
          <small>
            <MapPin size={12} />
            {x.room}
            <span>·</span>
            {x.code}
          </small>
        </div>
        {edit ? (
          <button className="textbtn" onClick={() => edit(x)}>
            Edit
          </button>
        ) : (
          <Tag color={x.kind === "Lab" ? "orange" : "purple"}>{x.kind}</Tag>
        )}
      </div>
    ))
  ) : (
    <Empty text="No classes scheduled" />
  );
}
function Target({ item = {} }) {
  return (
    <>
      <Field
        name="branch"
        label="Branch"
        options={[["", "All branches"], ...Object.entries(branches)]}
        initial={item.branch}
      />
      <Field
        name="stream"
        label="Stream (blank for all)"
        required={false}
        initial={item.stream}
      />
      <Field
        name="batch"
        label="Batch year (blank for all)"
        type="number"
        min="2000"
        max="2100"
        required={false}
        initial={item.batch}
      />
    </>
  );
}
export function Academic({ type }) {
  const [params] = useSearchParams();
  const { data, u, act, open, close } = useApp(),
    [tab, T] = useState(
      type === "Timetable"
        ? "Day"
        : params.get("tab") === "Exams"
          ? "Exams"
          : "Notices",
    ),
    [day, D] = useState(
      params.has("day") ? Number(params.get("day")) : campusParts().day,
    ),
    [search, S] = useState(""),
    [kind, K] = useState("All"),
    [branch, B] = useState(u.branch || "CSE");
  const can = ["admin", "faculty"].includes(u.role),
    writer = can || ["club_admin", "placement_cell"].includes(u.role);
  const classes = data.classes
    .filter((x) => !x.branch || x.branch === branch)
    .sort((a, b) => a.start.localeCompare(b.start));
  const next = classes
    .map((x) => ({
      ...x,
      distance:
        ((x.day - campusParts().day + 7) % 7) +
        (x.day === campusParts().day && x.end <= campusParts().time ? 7 : 0),
    }))
    .sort(
      (a, b) => a.distance - b.distance || a.start.localeCompare(b.start),
    )[0];
  function editor(op, x = {}) {
    open(
      op === "timetable"
        ? x.id
          ? "Edit class"
          : "Add a class"
        : op === "exam"
          ? "Schedule an exam"
          : "Publish a notice",
      <Form
        submit={async (f) => {
          const d = Object.fromEntries(f);
          if (d.batch) d.batch = Number(d.batch);
          if (op === "timetable") {
            d.day = Number(d.day);
            if (x.id) d.id = x.id;
          }
          if (d.date) d.date = new Date(d.date).toISOString();
          if (d.expires) d.expires = new Date(d.expires).toISOString();
          if (op === "notice") d.pinned = f.has("pinned");
          await act(op, d);
          close();
        }}
      >
        <Field
          name="title"
          label={op === "timetable" ? "Subject" : "Title"}
          initial={x.title}
        />
        {op === "timetable" ? (
          <>
            <Field name="code" label="Subject code" initial={x.code} />
            <Field name="teacher" label="Faculty" initial={x.teacher} />
            <Field
              name="day"
              label="Day"
              options={days.map((v, i) => [i, v])}
              initial={x.day ?? day}
            />
            <div className="formgrid">
              <Field name="start" label="Start" type="time" initial={x.start} />
              <Field name="end" label="End" type="time" initial={x.end} />
            </div>
            <Field
              name="kind"
              label="Class type"
              options={["Lecture", "Lab", "Tutorial"]}
              initial={x.kind}
            />
          </>
        ) : op === "exam" ? (
          <>
            <Field name="kind" label="Exam type" initial="Mid-semester exam" />
            <Field name="date" label="Date and time" type="datetime-local" />
          </>
        ) : (
          <>
            <Field name="body" label="Message" type="textarea" />
            <Field name="kind" label="Category" options={Object.keys(colors)} />
            <Field name="expires" label="Expires" type="datetime-local" />
            <label>
              <input type="checkbox" name="pinned" /> Pin this notice
            </label>
          </>
        )}
        {op !== "notice" && <Field name="room" label="Room" initial={x.room} />}
        <Target item={x} />
      </Form>,
    );
  }
  if (type === "Timetable")
    return (
      <>
        <Head
          title="Timetable"
          sub="Your teaching week, class by class."
          action={
            can && (
              <button className="primary" onClick={() => editor("timetable")}>
                <Plus />
                Add class
              </button>
            )
          }
        />
        {next && (
          <div className="highlight">
            <CalendarClock />
            <div>
              <small>NEXT SCHEDULED CLASS</small>
              <h2>{next.title}</h2>
              <p>
                {days[next.day]} · {next.start}–{next.end} · {next.room} ·{" "}
                {next.teacher}
              </p>
            </div>
          </div>
        )}
        <div className="tools">
          <Tabs values={["Day", "Week"]} value={tab} onChange={T} />
          {can && (
            <select
              aria-label="Timetable branch"
              value={branch}
              onChange={(e) => B(e.target.value)}
            >
              {Object.keys(branches).map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          )}
        </div>
        {tab === "Day" && (
          <Tabs
            values={days}
            value={days[day]}
            onChange={(d) => D(days.indexOf(d))}
          />
        )}
        <div className="stack">
          {(tab === "Day" ? [day] : [1, 2, 3, 4, 5, 6, 0]).map((d) => (
            <Panel key={d} title={days[d] + " classes"} icon={CalendarDays}>
              <ClassRows
                list={classes.filter((x) => x.day === d)}
                edit={can ? (x) => editor("timetable", x) : null}
              />
            </Panel>
          ))}
        </div>
      </>
    );
  return (
    <>
      <Head
        title="Notices & exams"
        sub="Updates and examination dates for your academic cohort."
        action={
          (tab === "Exams" ? can : writer) && (
            <button
              className="primary"
              onClick={() => editor(tab === "Exams" ? "exam" : "notice")}
            >
              <Plus />
              Create
            </button>
          )
        }
      />
      <Tabs values={["Notices", "Exams"]} value={tab} onChange={T} />
      {tab === "Exams" ? (
        <Panel title="Exam schedule">
          {data.exams.length ? (
            data.exams.map((x) => (
              <div className="listrow" key={x.id}>
                <CalendarDays />
                <div>
                  <strong>{x.title}</strong>
                  <small>
                    {datetime(x.date)} · {x.room} · {x.branch}
                  </small>
                </div>
              </div>
            ))
          ) : (
            <Empty text="No exams scheduled" />
          )}
        </Panel>
      ) : (
        <>
          <div className="tools">
            <SearchBox
              placeholder="Search notices"
              value={search}
              onChange={S}
            />
            <select
              aria-label="Notice category"
              value={kind}
              onChange={(e) => K(e.target.value)}
            >
              {["All", ...Object.keys(colors)].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          <Panel title="Notice board">
            <NoticeRows
              list={data.notices.filter(
                (x) =>
                  (kind === "All" || x.kind === kind) &&
                  (x.title + " " + x.body)
                    .toLowerCase()
                    .includes(search.toLowerCase()),
              )}
            />
          </Panel>
        </>
      )}
    </>
  );
}
