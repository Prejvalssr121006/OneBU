import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  useApp,
  Head,
  Panel,
  Field,
  Form,
  Tag,
  Tabs,
  SearchBox,
  Empty,
  CalendarList,
  fmt,
  datetime,
} from "../ui";
import { branches } from "../../shared/config.mjs";
import { stages } from "../../shared/modules/careers.mjs";
import {
  Plus,
  Bookmark,
  ArrowUpRight,
  CalendarDays,
  MapPin,
} from "lucide-react";
export function Careers() {
  const { data, u, open, close, act } = useApp(),
    [params, setParams] = useSearchParams(),
    tab = params.get("tab") || "Opportunities",
    [elig, E] = useState(false),
    [q, Q] = useState(params.get("q") || ""),
    [kind, K] = useState("All");
  const can = ["admin", "placement_cell"].includes(u.role),
    student = u.role === "student";
  function post() {
    const job = tab === "Opportunities" || tab === "Tracker";
    open(
      job ? "Post an opportunity" : "Publish career content",
      <Form
        label="Publish"
        submit={async (f) => {
          const d = Object.fromEntries(f);
          if (job) {
            d.branches = d.branch ? [d.branch] : [];
            delete d.branch;
            d.batches = d.batch ? [Number(d.batch)] : [];
            delete d.batch;
            d.deadline = new Date(d.deadline).toISOString();
          } else
            d.date = d.date
              ? new Date(d.date).toISOString()
              : new Date().toISOString();
          await act(job ? "opportunity" : "orientation", d);
          close();
        }}
      >
        <Field name="title" label={job ? "Role title" : "Title"} />
        <Field
          name="kind"
          label="Type"
          options={
            job
              ? ["Internship", "Placement"]
              : ["Visit", "Session", "Tip", "Roadmap"]
          }
          initial={tab === "Company visits" ? "Visit" : undefined}
        />
        <Field
          name="branch"
          label="Eligible branch"
          options={[["", "All branches"], ...Object.entries(branches)]}
        />
        {job ? (
          <>
            <Field name="company" label="Company" />
            <Field name="location" label="Location" />
            <Field
              name="batch"
              label="Batch year (blank for all)"
              type="number"
              required={false}
            />
            <Field name="url" label="HTTPS application link" type="url" />
            <Field name="deadline" label="Deadline" type="datetime-local" />
          </>
        ) : (
          <>
            <Field
              name="date"
              label="Date and time"
              type="datetime-local"
              required={false}
            />
            <Field name="venue" label="Venue" required={false} />
          </>
        )}
        <Field
          name={job ? "description" : "body"}
          label="Details"
          type="textarea"
        />
      </Form>,
    );
  }
  function jobDetail(x) {
    open(
      x.company + " · " + x.title,
      <>
        <Tag color={x.eligible ? "green" : "gray"}>
          {x.eligible ? "Eligible for you" : "Eligibility restricted"}
        </Tag>
        <p className="detailcopy">{x.description}</p>
        <p>
          {x.branches.join(", ") || "All branches"} ·{" "}
          {x.batches.join(", ") || "All batches"}
        </p>
        <p className="muted">
          {x.location} · Deadline {datetime(x.deadline)}
        </p>
        <div className="cardactions">
          <a className="primary" target="_blank" rel="noreferrer" href={x.url}>
            Company careers <ArrowUpRight size={14} />
          </a>
          {student &&
            x.eligible &&
            !x.stage?.match(/Applied|Shortlisted|Selected/) && (
              <button
                className="secondary"
                onClick={async () => {
                  await act("track", { id: x.id, stage: "Applied" });
                  close();
                }}
              >
                Mark as applied
              </button>
            )}
        </div>
      </>,
    );
  }
  const rows = data.opportunities.filter(
    (x) =>
      (!elig || x.eligible) &&
      (kind === "All" || x.kind === kind) &&
      (x.company + " " + x.title).toLowerCase().includes(q.toLowerCase()) &&
      (tab !== "Tracker" || x.stage),
  );
  return (
    <>
      <Head
        title="Careers"
        sub="Discover opportunities and keep your applications organised."
        action={
          can && (
            <button className="primary" onClick={post}>
              <Plus />
              Post
            </button>
          )
        }
      />
      <Tabs
        values={["Opportunities", "Tracker", "Company visits", "Orientation"]}
        value={tab}
        onChange={(v) => setParams({ tab: v })}
      />
      {tab === "Company visits" ? (
        <CalendarList
          items={data.orientations.filter((x) => x.kind === "Visit")}
          onItem={(x) =>
            open(
              x.title,
              <>
                <p>{x.body}</p>
                <p className="muted">
                  {datetime(x.date)} · {x.venue}
                </p>
              </>,
            )
          }
        />
      ) : tab === "Orientation" ? (
        <div className="cards">
          {data.orientations
            .filter((x) => x.kind !== "Visit")
            .map((x) => (
              <article key={x.id} className="panel contentcard">
                <Tag>{x.kind === "Tip" ? "Résumé tip" : x.kind}</Tag>
                <h3>{x.title}</h3>
                <p>{x.body}</p>
                {x.kind === "Session" && (
                  <>
                    <small>
                      {datetime(x.date)} · {x.venue}
                    </small>
                    {student && (
                      <button
                        className="secondary"
                        onClick={() =>
                          act("register", { id: x.id, on: !x.registered })
                        }
                      >
                        {x.registered
                          ? "Cancel registration"
                          : "Register for session"}
                      </button>
                    )}
                  </>
                )}
              </article>
            ))}
        </div>
      ) : (
        <>
          <div className="tools">
            <SearchBox
              value={q}
              onChange={Q}
              placeholder="Search roles or companies"
            />
            <select
              aria-label="Opportunity type"
              value={kind}
              onChange={(e) => K(e.target.value)}
            >
              {["All", "Internship", "Placement"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            <label className="check">
              <input
                type="checkbox"
                checked={elig}
                onChange={(e) => E(e.target.checked)}
              />
              Eligible for me
            </label>
          </div>
          <div className="cards">
            {rows.map((x) => (
              <article key={x.id} className="panel contentcard">
                <div className="between">
                  <div className="companyicon">
                    {x.company.slice(0, 2).toUpperCase()}
                  </div>
                  <Tag color={x.kind === "Placement" ? "blue" : "purple"}>
                    {x.kind}
                  </Tag>
                </div>
                <div>
                  <small>{x.company}</small>
                  <h3>{x.title}</h3>
                </div>
                <p>
                  {x.location} · {x.branches.join(", ") || "All branches"}
                </p>
                <small>
                  <CalendarDays size={14} />
                  Apply by {fmt(x.deadline)}
                </small>
                <div className="cardactions">
                  <button className="secondary" onClick={() => jobDetail(x)}>
                    View opportunity <ArrowUpRight size={14} />
                  </button>
                  {student && (!x.stage || x.stage === "Saved") && (
                    <button
                      className={"iconbtn " + (x.stage ? "selected" : "")}
                      aria-label={
                        x.stage ? "Unsave opportunity" : "Save opportunity"
                      }
                      onClick={() =>
                        act("track", {
                          id: x.id,
                          stage: x.stage ? "" : "Saved",
                        })
                      }
                    >
                      <Bookmark
                        size={17}
                        fill={x.stage ? "currentColor" : "none"}
                      />
                    </button>
                  )}
                </div>
                {tab === "Tracker" && (
                  <label className="field">
                    <span>Application status</span>
                    <select
                      value={x.stage}
                      onChange={(e) =>
                        act("track", { id: x.id, stage: e.target.value })
                      }
                    >
                      {stages.map((s, i) => (
                        <option
                          key={s}
                          disabled={i > stages.indexOf(x.stage) + 1}
                        >
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </article>
            ))}
          </div>
          {!rows.length && <Empty text="No opportunities in this view" />}
        </>
      )}
    </>
  );
}
