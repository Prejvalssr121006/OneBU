import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  useApp,
  Head,
  Panel,
  Tabs,
  Field,
  Form,
  Tag,
  Empty,
  CalendarList,
  datetime,
  fmt,
  remain,
} from "../ui";
import { formStatus } from "../../shared/modules/clubs.mjs";
import {
  MapPin,
  Plus,
  Clock3,
  Code2,
  Music,
  Camera,
  Drama,
  Trophy,
  Bot,
  Lightbulb,
  Footprints,
  CalendarDays,
  Check,
} from "lucide-react";
const icons = [Code2, Music, Footprints, Camera, Bot, Lightbulb, Drama, Trophy];
export function Clubs() {
  const { data, u, open, close, act } = useApp(),
    [params, setParams] = useSearchParams(),
    tab = params.get("tab") || "Events",
    [v, V] = useState("List"),
    [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, []);
  const can = ["club_admin", "admin"].includes(u.role),
    clubs = data.clubs
      .filter((c) => u.role !== "club_admin" || u.club === c.name)
      .map((c) => c.name);
  function event(x) {
    open(
      x.title,
      <>
        {x.id === "jam" && (
          <img
            className="poster"
            src="/art/design-jam.svg"
            alt="CSI Design Jam poster"
          />
        )}
        <Tag>{x.club}</Tag>
        <p className="detailcopy">{x.description}</p>
        <p className="muted">
          {datetime(x.date)} · {x.venue} · {x.count} attending
        </p>
        {u.role === "student" && (
          <button
            className="primary"
            disabled={Date.parse(x.date) < Date.now()}
            onClick={async () => {
              await act("rsvp", { id: x.id, on: !x.rsvp });
              close();
            }}
          >
            {x.rsvp ? "Cancel RSVP" : "RSVP to event"}
          </button>
        )}
      </>,
    );
  }
  useEffect(() => {
    const x = data.events.find((e) => e.id === params.get("event"));
    if (x) {
      event(x);
      setParams({ tab: "Events" }, { replace: true });
    }
  }, [params.get("event")]);
  function create() {
    const form = tab === "Forms";
    open(
      form ? "Post a club form" : "Create an event",
      <Form
        label="Publish"
        submit={async (f) => {
          const d = Object.fromEntries(f);
          for (const k of ["date", "opens", "closes"])
            if (d[k]) d[k] = new Date(d[k]).toISOString();
          await act(form ? "clubForm" : "event", d);
          close();
        }}
      >
        <Field name="title" label="Title" />
        <Field name="club" label="Club" options={clubs} />
        <Field name="description" label="Description" type="textarea" />
        {form ? (
          <>
            <Field name="opens" label="Opens" type="datetime-local" />
            <Field name="closes" label="Closes" type="datetime-local" />
          </>
        ) : (
          <>
            <Field name="date" label="Date and time" type="datetime-local" />
            <Field name="venue" label="Venue" />
          </>
        )}
      </Form>,
    );
  }
  return (
    <>
      <Head
        title="Clubs & events"
        sub="Find your community and take part in campus life."
        action={
          can &&
          tab !== "Directory" && (
            <button className="primary" onClick={create}>
              <Plus />
              {tab === "Forms" ? "Post form" : "Create event"}
            </button>
          )
        }
      />
      <div className="tools">
        <Tabs
          values={["Events", "Forms", "Directory"]}
          value={tab}
          onChange={(t) => setParams({ tab: t })}
        />
        {tab === "Events" && (
          <Tabs values={["List", "Calendar"]} value={v} onChange={V} />
        )}
      </div>
      {tab === "Directory" ? (
        <div className="cards">
          {data.clubs.map((c, i) => {
            const Icon = icons[i % 8];
            return (
              <article key={c.id} className="panel contentcard">
                <span className="tileicon">
                  <Icon />
                </span>
                <h3>{c.name}</h3>
                <p>{c.description}</p>
                <small>Placeholder club · Demo directory</small>
              </article>
            );
          })}
        </div>
      ) : tab === "Forms" ? (
        <div className="cards">
          {[...data.forms]
            .sort(
              (a, b) =>
                (formStatus(a) === "Open" ? 0 : 1) -
                (formStatus(b) === "Open" ? 0 : 1),
            )
            .map((f) => {
              const s = formStatus(f),
                soon =
                  s === "Open" &&
                  Date.parse(f.closes) - Date.now() < 3 * 86400000;
              return (
                <article key={f.id} className="panel contentcard">
                  <div className="between">
                    <Tag>{f.club}</Tag>
                    <Tag
                      color={soon ? "orange" : s === "Open" ? "green" : "gray"}
                    >
                      {soon ? "Closing soon" : s}
                    </Tag>
                  </div>
                  <h3>{f.title}</h3>
                  <p>{f.description}</p>
                  <small>
                    <Clock3 size={14} />
                    {s === "Upcoming"
                      ? "Opens " + datetime(f.opens)
                      : s === "Closed"
                        ? "Closed " + fmt(f.closes)
                        : remain(f.closes) + " left"}
                  </small>
                  {u.role === "student" && (
                    <button
                      disabled={s !== "Open" || f.applied}
                      className="secondary"
                      onClick={() =>
                        open(
                          f.title,
                          <Form
                            label="Submit application"
                            submit={async (fd) => {
                              await act("applyClub", {
                                id: f.id,
                                note: fd.get("note"),
                              });
                              close();
                            }}
                          >
                            <Field
                              name="note"
                              type="textarea"
                              label="Why would you like to join?"
                              minLength={5}
                            />
                          </Form>,
                        )
                      }
                    >
                      {f.applied
                        ? "Applied"
                        : s === "Open"
                          ? "Apply"
                          : "Applications " + s.toLowerCase()}
                    </button>
                  )}
                  {f.applications && (
                    <button
                      className="textbtn"
                      onClick={() =>
                        open(
                          "Applications",
                          f.applications.length ? (
                            f.applications.map((a) => (
                              <div className="listrow" key={a.user}>
                                <div>
                                  <strong>{a.name}</strong>
                                  <p>{a.note}</p>
                                </div>
                              </div>
                            ))
                          ) : (
                            <Empty text="No applications yet" />
                          ),
                        )
                      }
                    >
                      {f.applications.length} applications
                    </button>
                  )}
                </article>
              );
            })}
        </div>
      ) : v === "Calendar" ? (
        <CalendarList items={data.events} onItem={event} />
      ) : (
        <div className="cards">
          {data.events.map((x) => (
            <article key={x.id} className="panel contentcard">
              {x.id === "jam" ? (
                <img
                  src="/art/design-jam.svg"
                  className="poster"
                  alt="CSI Design Jam poster"
                />
              ) : (
                <span className="tileicon">
                  <CalendarDays />
                </span>
              )}
              <div className="between">
                <Tag>{x.club}</Tag>
                <small>{fmt(x.date)}</small>
              </div>
              <h3>{x.title}</h3>
              <p>{x.description}</p>
              <small>
                <MapPin size={14} />
                {x.venue}
              </small>
              <button className="secondary" onClick={() => event(x)}>
                {x.rsvp ? "RSVP confirmed · Details" : "Event details"}
              </button>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
