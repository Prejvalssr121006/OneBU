import { useSearchParams } from "react-router-dom";
import React, { useState } from "react";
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
  request,
} from "../ui";
import { branches } from "../../shared/config.mjs";
import { resourceTypes } from "../../shared/modules/resources.mjs";
import {
  FileText,
  ThumbsUp,
  Download,
  Flag,
  Upload,
  BadgeCheck,
  MapPin,
  Mail,
} from "lucide-react";
export function Resources() {
  const [params] = useSearchParams();
  const { data, u, act, open, close, refresh, toast } = useApp(),
    [tab, T] = useState("Library"),
    [b, B] = useState(params.get("branch") || u.branch || ""),
    [sem, S] = useState(""),
    [sub, U] = useState(""),
    [q, Q] = useState(params.get("q") || ""),
    [type, Y] = useState("");
  const can = ["admin", "faculty"].includes(u.role),
    branchRows = data.resources.filter((x) => !b || x.branch === b),
    semRows = branchRows.filter((x) => !sem || String(x.semester) === sem),
    list =
      tab === "Moderation"
        ? data.resources.filter((x) => x.moderation === "Reported")
        : semRows.filter(
            (x) =>
              (!sub || x.subject === sub) &&
              (!type || x.type === type) &&
              x.title.toLowerCase().includes(q.toLowerCase()) &&
              x.moderation !== "Removed",
          );
  function upload() {
    open(
      "Upload an academic resource",
      <Form
        label="Publish resource"
        submit={async (f) => {
          const { file, ...d } = Object.fromEntries(f);
          if (file.size > 5 * 1024 * 1024)
            throw Error("Maximum PDF size is 5 MB");
          const fd = new FormData();
          fd.set("file", file);
          await act("resource", {
            ...d,
            semester: Number(d.semester),
            file: (await request("files/pdf", fd)).id,
          });
          close();
        }}
      >
        <Field name="title" label="Resource title" />
        <Field
          name="branch"
          label="Branch"
          options={Object.entries(branches)}
        />
        <div className="formgrid">
          <Field
            name="semester"
            label="Semester"
            type="number"
            min="1"
            max="10"
          />
          <Field name="subject" label="Subject" />
        </div>
        <Field name="type" label="Resource type" options={resourceTypes} />
        <Field
          type="file"
          name="file"
          accept="application/pdf"
          label="PDF file (up to 5 MB)"
        />
      </Form>,
    );
  }
  async function download(x) {
    try {
      const res = await fetch("/api/resources/" + x.id + "/download");
      if (!res.ok) throw Error("Download unavailable");
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = x.title + ".pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      await refresh();
    } catch (e) {
      toast(e.message);
    }
  }
  return (
    <>
      <Head
        title="Academic resources"
        sub="Course materials and faculty contacts in one place."
        action={
          ["student", "faculty", "admin"].includes(u.role) && (
            <button className="primary" onClick={upload}>
              <Upload />
              Upload PDF
            </button>
          )
        }
      />
      <Tabs
        values={[
          "Library",
          "Faculty directory",
          ...(can ? ["Moderation"] : []),
        ]}
        value={tab}
        onChange={T}
      />
      {tab === "Faculty directory" ? (
        <div className="cards">
          {data.faculty.map((x) => (
            <article key={x.id} className="panel contentcard">
              <div className="avatar">
                {x.name
                  .split(" ")
                  .slice(-2)
                  .map((n) => n[0])
                  .join("")}
              </div>
              <h3>{x.name}</h3>
              <Tag>{x.branch}</Tag>
              <small>
                <MapPin size={14} />
                {x.office} · {x.hours}
              </small>
              <a href={"mailto:" + x.email}>{x.email}</a>
            </article>
          ))}
        </div>
      ) : (
        <>
          {tab === "Library" && (
            <div className="tools filters">
              <SearchBox
                value={q}
                onChange={Q}
                placeholder="Search resources"
              />
              {[
                [
                  "Branch",
                  b,
                  (v) => {
                    B(v);
                    S("");
                    U("");
                  },
                  Object.keys(branches),
                ],
                [
                  "Semester",
                  sem,
                  (v) => {
                    S(v);
                    U("");
                  },
                  [...new Set(branchRows.map((x) => x.semester))].sort(),
                ],
                [
                  "Subject",
                  sub,
                  U,
                  [...new Set(semRows.map((x) => x.subject))],
                ],
                ["Type", type, Y, resourceTypes],
              ].map(([l, v, set, opts]) => (
                <select
                  key={l}
                  aria-label={l}
                  value={v}
                  onChange={(e) => set(e.target.value)}
                >
                  <option value="">{l} · All</option>
                  {opts.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              ))}
            </div>
          )}
          <div className="cards">
            {list.map((x) => (
              <article key={x.id} className="panel contentcard">
                <div className="between">
                  <span className="tileicon">
                    <FileText />
                  </span>
                  {x.verified && (
                    <Tag color="green">
                      <BadgeCheck size={12} />
                      Faculty verified
                    </Tag>
                  )}
                </div>
                <small>
                  {x.branch} / Semester {x.semester} / {x.subject}
                </small>
                <h3>{x.title}</h3>
                <Tag>{x.type}</Tag>
                <p>
                  {x.uploader} · {x.downloads} downloads
                </p>
                {tab === "Moderation" ? (
                  <>
                    <p>{x.reports.map((r) => r.reason).join(" · ")}</p>
                    <div className="cardactions">
                      {["Verify", "Dismiss report", "Remove"].map(
                        (decision) => (
                          <button
                            key={decision}
                            className="secondary"
                            onClick={() =>
                              act("moderate", { id: x.id, decision })
                            }
                          >
                            {decision}
                          </button>
                        ),
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="cardactions">
                      <button className="secondary" onClick={() => download(x)}>
                        <Download size={15} />
                        PDF
                      </button>
                      <button
                        className="secondary"
                        aria-label={"Upvote " + x.title}
                        aria-pressed={x.voted}
                        onClick={() =>
                          act("resourceVote", { id: x.id, on: !x.voted })
                        }
                      >
                        <ThumbsUp size={14} />
                        {x.votes}
                      </button>
                      <button
                        className="iconbtn"
                        disabled={x.reported}
                        aria-label="Report resource"
                        onClick={() =>
                          open(
                            "Report resource",
                            <Form
                              label="Send report"
                              submit={async (f) => {
                                await act("report", {
                                  id: x.id,
                                  reason: f.get("reason"),
                                });
                                close();
                              }}
                            >
                              <Field
                                name="reason"
                                label="Reason for reporting"
                                type="textarea"
                                minLength={5}
                              />
                            </Form>,
                          )
                        }
                      >
                        <Flag size={15} />
                      </button>
                    </div>
                    {can && !x.verified && (
                      <button
                        className="textbtn"
                        onClick={() =>
                          act("moderate", { id: x.id, decision: "Verify" })
                        }
                      >
                        Verify resource
                      </button>
                    )}
                  </>
                )}
              </article>
            ))}
          </div>
          {!list.length && (
            <Empty
              text={
                tab === "Moderation"
                  ? "Moderation queue is clear"
                  : "No matching resources"
              }
            />
          )}
        </>
      )}
    </>
  );
}
