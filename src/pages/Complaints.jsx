import React, { useState } from "react";
import {
  useApp,
  Head,
  Panel,
  Field,
  Form,
  Tabs,
  Tag,
  Empty,
  SearchBox,
  datetime,
  request,
} from "../ui";
import { hostels, messes, categories, statuses } from "../../shared/config.mjs";
import { Plus, ThumbsUp, ShieldCheck, Clock3 } from "lucide-react";
function SubmitComplaint() {
  const { act, close } = useApp(),
    [type, T] = useState("Hostel");
  return (
    <>
      <Tabs values={["Hostel", "Mess"]} value={type} onChange={T} />
      <Form
        key={type}
        label="Submit complaint"
        submit={async (f) => {
          const { file, ...d } = Object.fromEntries(f);
          if (file?.size) {
            const fd = new FormData();
            fd.set("file", file);
            d.photo = (await request("files/photo", fd)).id;
          }
          await act("complaint", { ...d, type, hidden: f.has("hidden") });
          close();
        }}
      >
        <div className="formgrid">
          <Field
            name="location"
            label={type === "Hostel" ? "Hostel block" : "Mess"}
            options={type === "Hostel" ? hostels : messes}
          />
          {type === "Hostel" ? (
            <Field name="room" label="Room number" />
          ) : (
            <Field
              name="meal"
              label="Meal"
              options={["Breakfast", "Lunch", "Snacks", "Dinner"]}
            />
          )}
        </div>
        <Field
          name="category"
          label="Issue category"
          options={categories[type]}
        />
        <Field name="title" label="Short title" minLength={4} />
        <Field
          name="description"
          label="Describe the issue"
          type="textarea"
          minLength={8}
        />
        {type === "Mess" && (
          <Field
            type="file"
            name="file"
            label="Photo (JPEG or PNG, up to 5 MB)"
            accept="image/png,image/jpeg"
            required={false}
          />
        )}
        <label>
          <input type="checkbox" name="hidden" /> Hide my name from other
          students
        </label>
      </Form>
    </>
  );
}
export function Transparency({ stats }) {
  return (
    <div className="metricrow">
      {[
        ["Open complaints", stats.open],
        ["Resolved", stats.resolved],
        [
          "Average resolution",
          stats.averageHours == null ? "—" : stats.averageHours + " h",
        ],
      ].map(([l, v]) => (
        <div className="panel metric" key={l}>
          <small>{l}</small>
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  );
}
export function Complaints() {
  const { data, u, act, open, close } = useApp(),
    staff = ["admin", "warden", "mess_incharge"].includes(u.role),
    [tab, T] = useState(staff ? "Authority inbox" : "My complaints"),
    [q, Q] = useState(""),
    [status, S] = useState("All statuses"),
    [kind, K] = useState("All types");
  const list = data.complaints.filter(
    (x) =>
      (tab === "Authority inbox"
        ? x.manage
        : tab === "My complaints"
          ? x.own
          : true) &&
      (status === "All statuses" || x.status === status) &&
      (kind === "All types" || x.type === kind) &&
      x.title.toLowerCase().includes(q.toLowerCase()),
  );
  function detail(x) {
    const next = {
      Submitted: "Acknowledged",
      Acknowledged: "In progress",
      "In progress": "Resolved",
      Resolved: "Reopened",
      Reopened: "Acknowledged",
    }[x.status];
    open(
      x.title,
      <>
        <Tag>
          {x.type} · {x.category}
        </Tag>
        <p className="detailcopy">{x.description || x.title}</p>
        <p className="muted">
          {[x.author, x.location, x.room, x.meal].filter(Boolean).join(" · ")}
        </p>
        {x.authority && <p>Assigned to {x.authority}</p>}
        {x.photo && (
          <a href={"/api/files/" + x.photo}>Download attached photo</a>
        )}
        {x.timeline?.map((t, i) => (
          <div className="timeline" key={i}>
            <strong>{t.status}</strong>
            <small>
              {datetime(t.at)} · {t.remark}
            </small>
          </div>
        ))}
        {(x.manage || (x.own && x.status === "Resolved")) && (
          <Form
            label={"Mark " + next}
            submit={async (f) => {
              await act("complaintStatus", {
                id: x.id,
                status: next,
                remark: f.get("remark"),
              });
              close();
            }}
          >
            <Field name="remark" label="Status update remarks" minLength={2} />
          </Form>
        )}
      </>,
    );
  }
  return (
    <>
      <Head
        title="Complaints"
        sub="Report a campus issue and follow its progress."
        action={
          u.role === "student" && (
            <button
              className="primary"
              onClick={() => open("Report an issue", <SubmitComplaint />)}
            >
              <Plus />
              New complaint
            </button>
          )
        }
      />
      <Tabs
        values={[
          ...(staff ? ["Authority inbox"] : []),
          "My complaints",
          "Community",
          "Transparency",
        ]}
        value={tab}
        onChange={T}
      />
      {tab === "Transparency" ? (
        <>
          <Transparency stats={data.transparency} />
          <a className="textbtn" href="/transparency">
            Open public transparency page ↗
          </a>
        </>
      ) : (
        <>
          <div className="tools">
            <SearchBox value={q} onChange={Q} placeholder="Search complaints" />
            <select
              aria-label="Filter status"
              value={status}
              onChange={(e) => S(e.target.value)}
            >
              {["All statuses", ...statuses].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select
              aria-label="Complaint type"
              value={kind}
              onChange={(e) => K(e.target.value)}
            >
              {["All types", "Hostel", "Mess"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="cards">
            {list.map((x) => (
              <article key={x.id} className="panel contentcard">
                <div className="between">
                  <Tag>{x.type}</Tag>
                  <Tag color={x.escalated ? "orange" : "green"}>
                    {x.escalated ? "Escalated" : x.status}
                  </Tag>
                </div>
                <button className="cardtitle" onClick={() => detail(x)}>
                  {x.title}
                </button>
                <p>
                  {x.location} · {x.category}
                </p>
                <small>
                  {x.author} · {x.status}
                </small>
                {x.manage && ["Submitted", "Reopened"].includes(x.status) && (
                  <small>
                    <Clock3 size={13} /> Acknowledgement{" "}
                    {Math.max(
                      0,
                      Math.ceil(
                        (Date.parse(x.timeline.at(-1).at) +
                          data.config.slaHours * 3600000 -
                          Date.now()) /
                          3600000,
                      ),
                    )}{" "}
                    h remaining
                  </small>
                )}
                <div className="cardactions">
                  <button className="secondary" onClick={() => detail(x)}>
                    View details
                  </button>
                  {u.role === "student" && (
                    <button
                      className={"secondary " + (x.voted ? "selected" : "")}
                      onClick={() =>
                        act("complaintVote", { id: x.id, on: !x.voted })
                      }
                    >
                      <ThumbsUp size={14} /> {x.votes}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
          {!list.length && <Empty text="No complaints in this view" />}
        </>
      )}
    </>
  );
}
