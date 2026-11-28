import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Clock3,
  Activity,
  BookOpen,
  Ticket,
  BriefcaseBusiness,
  CalendarClock,
  Megaphone,
  Sparkles,
  MapPin,
  GraduationCap,
  Flag,
  TrendingUp,
} from "lucide-react";
import { useApp, Head, Panel, Tag, fmt, remain, Empty } from "../ui";
import { campusParts } from "../../shared/config.mjs";
import { ClassRows, NoticeRows } from "./Academic";
function MiniChart({ values, label }) {
  const hi = Math.max(...values, 1),
    lo = Math.min(...values, 0),
    points = values
      .map((v, i) =>
        [
          1 + (i * 60) / Math.max(1, values.length - 1),
          25 - ((v - lo) * 21) / Math.max(1, hi - lo),
        ].join(","),
      )
      .join(" ");
  return (
    <svg viewBox="0 0 63 28" role="img" aria-label={label}>
      <title>{label}</title>
      <polyline
        points={points}
        stroke="currentColor"
        strokeWidth="2"
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
export function Home() {
  const { u, data, open } = useApp(),
    now = new Date(),
    p = campusParts(),
    classes = data.classes
      .filter((x) => x.day === p.day && (!x.branch || x.branch === u.branch))
      .sort((a, b) => a.start.localeCompare(b.start)),
    a = data.attendance || [],
    total = a.reduce((n, x) => n + x.total, 0),
    pct = total
      ? Math.round((100 * a.reduce((n, x) => n + x.attended, 0)) / total)
      : 0,
    forms = (data.forms || []).filter(
      (f) => Date.parse(f.opens) <= now && Date.parse(f.closes) > now,
    ),
    saved = (data.opportunities || []).filter(
      (x) => x.stage === "Saved",
    ).length,
    exam = data.exams.find((x) => Date.parse(x.date) > now),
    event = (data.events || []).find((x) => x.id === "build"),
    greet =
      Number(p.time.slice(0, 2)) < 12
        ? "morning"
        : Number(p.time.slice(0, 2)) < 17
          ? "afternoon"
          : "evening";
  const stats = [
    [
      Activity,
      "Overall attendance",
      total ? pct + "%" : "—",
      total
        ? pct >= data.config.threshold
          ? "Above threshold"
          : "Below threshold"
        : "No entries yet",
      "green",
      "/attendance",
    ],
    [
      CalendarDays,
      "Classes today",
      String(classes.length).padStart(2, "0"),
      "Scheduled today",
      "blue",
      "/timetable",
    ],
    [
      Ticket,
      "Open club forms",
      String(forms.length).padStart(2, "0"),
      "Accepting applications",
      "purple",
      "/clubs?tab=Forms",
    ],
    [
      BriefcaseBusiness,
      "Saved opportunities",
      String(saved).padStart(2, "0"),
      "In your tracker",
      "orange",
      "/careers?tab=Tracker",
    ],
  ];
  const charts = [
    [
      a.map((x) => (x.total ? (100 * x.attended) / x.total : 0)),
      "Attendance by subject",
    ],
    [
      Array.from(
        { length: 7 },
        (_, i) =>
          data.classes.filter(
            (x) =>
              x.day === (i + 1) % 7 && (!x.branch || x.branch === u.branch),
          ).length,
      ),
      "Class count Monday to Sunday",
    ],
    [
      Array.from(
        { length: 7 },
        (_, i) =>
          forms.filter((x) => Date.parse(x.closes) > Date.now() + i * 86400000)
            .length,
      ),
      "Open forms remaining over the next week",
    ],
    [
      ["Saved", "Applied", "Shortlisted", "Selected"].map(
        (s) => data.opportunities.filter((x) => x.stage === s).length,
      ),
      "Opportunities by tracker stage",
    ],
  ];
  return (
    <>
      <Head
        title={
          <>
            Good {greet}, {u.name.split(" ")[0]}{" "}
            <span className="wave">👋</span>
          </>
        }
        sub="Here’s your campus at a glance."
        action={
          <div className="datechip">
            <CalendarDays size={15} />
            {fmt(now, {
              weekday: "short",
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </div>
        }
      />
      <section className="hero">
        <div className="heroArt" />
        <div className="heroCopy">
          <span className="spot">
            <Sparkles size={12} /> CAMPUS SPOTLIGHT
          </span>
          <h2>Build at Bennett {now.getFullYear()}</h2>
          <p>48 hours of ideas, code, and collaboration.</p>
          <Link to="/clubs?event=build">
            Explore event <ArrowRight size={15} />
          </Link>
        </div>
        <span className="heroEventDate">
          <CalendarDays size={13} />
          {fmt(event?.date || new Date(now.getTime() + 7 * 86400000))} · Main
          Campus
        </span>
      </section>
      <div className="sectlabel">
        <h2>At a glance</h2>
        <span>
          <i /> Today’s overview
        </span>
      </div>
      <div className="statgrid">
        {stats.map(([Icon, label, val, detail, color, url], i) => (
          <Link to={url} className={"stat " + color} key={label}>
            <div>
              <span className="statIcon">
                <Icon size={17} />
              </span>
              <span>{label}</span>
            </div>
            <div className="statval">
              <strong>{val}</strong>
              <MiniChart values={charts[i][0]} label={charts[i][1]} />
            </div>
            <small>
              {i === 0 && <span className="tinyDot" />}
              {detail}
            </small>
          </Link>
        ))}
      </div>
      <div className="homegrid">
        <div className="stack">
          <Panel
            title="Today’s schedule"
            icon={CalendarClock}
            to="/timetable"
            link="View timetable"
          >
            <ClassRows list={classes} />
          </Panel>
          {exam && (
            <div className="examcard">
              <div>
                <Tag color="purple">NEXT EXAM</Tag>
                <h3>{exam.title}</h3>
                <p>
                  {fmt(exam.date)} · {exam.room}
                </p>
                <Link to="/notices?tab=Exams">
                  In {remain(exam.date)} <ArrowRight size={13} />
                </Link>
              </div>
              <img src="/art/books.svg" alt="" />
            </div>
          )}
        </div>
        <div className="stack">
          <Panel title="Campus notices" icon={Megaphone} to="/notices">
            <NoticeRows list={data.notices.slice(0, 3)} />
          </Panel>
        </div>
      </div>
      <div className="homegrid">
        <Panel title="Closing soon" icon={Ticket} to="/clubs?tab=Forms">
          {forms
            .filter((x) => Date.parse(x.closes) - Date.now() < 3 * 86400000)
            .map((x) => (
              <Link key={x.id} className="listrow" to="/clubs?tab=Forms">
                <div>
                  <strong>{x.title}</strong>
                  <small>
                    {x.club} · {remain(x.closes)} left
                  </small>
                </div>
                <ArrowUpRight size={15} />
              </Link>
            ))}
          {!forms.some(
            (x) => Date.parse(x.closes) - Date.now() < 3 * 86400000,
          ) && <Empty text="No upcoming form deadlines" />}
        </Panel>
        <Panel title="Attendance watch" icon={Activity} to="/attendance">
          {a
            .filter(
              (x) =>
                x.total && (100 * x.attended) / x.total < data.config.threshold,
            )
            .map((x) => (
              <div className="listrow" key={x.id}>
                <div>
                  <strong>{x.subject}</strong>
                  <small>
                    {Math.round((x.attended / x.total) * 100)}% · Below{" "}
                    {data.config.threshold}% threshold
                  </small>
                </div>
              </div>
            ))}
          {!a.some(
            (x) =>
              x.total && (100 * x.attended) / x.total < data.config.threshold,
          ) && <Empty text="All subjects on track" />}
        </Panel>
      </div>
    </>
  );
}
