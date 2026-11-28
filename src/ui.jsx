import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  X,
  ChevronRight,
  Search,
  CalendarDays,
  Layers3,
  ArrowUpRight,
  Check,
  Inbox,
} from "lucide-react";
import { Link } from "react-router-dom";
export const Context = createContext(null);
export const useApp = () => useContext(Context);
export async function request(path, body) {
  const res = await fetch("/api/" + path, {
    method: body === undefined ? "GET" : "POST",
    credentials: "same-origin",
    headers:
      body === undefined || body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" },
    body:
      body === undefined
        ? undefined
        : body instanceof FormData
          ? body
          : JSON.stringify(body),
  });
  const data = await res
    .json()
    .catch(() => ({ error: "The server is unavailable" }));
  if (!res.ok) throw Error(data.error || "Request failed");
  return data;
}
export const fmt = (s, options = { day: "numeric", month: "short" }) =>
  new Date(s).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    ...options,
  });
export const datetime = (s) =>
  new Date(s).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
export const remain = (s) => {
  let n = Math.ceil((Date.parse(s) - Date.now()) / 60000);
  if (n <= 0) return "Closed";
  return n >= 1440
    ? Math.floor(n / 1440) + "d " + Math.floor((n % 1440) / 60) + "h"
    : n >= 60
      ? Math.floor(n / 60) + "h " + (n % 60) + "m"
      : n + "m";
};
export function Logo() {
  return (
    <div className="brand">
      <span>
        <Layers3 size={24} strokeWidth={2.4} />
      </span>
      <b>
        One<span>BU</span>
      </b>
    </div>
  );
}
export function Tag({ children, color = "purple" }) {
  return <span className={"tag " + color}>{children}</span>;
}
export function Head({ title, sub, action }) {
  return (
    <div className="pagehead">
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      {action}
    </div>
  );
}
export function Panel({
  title,
  icon: Icon,
  to,
  link = "View all",
  children,
  extra,
}) {
  return (
    <section className="panel">
      <header>
        <h2>
          {Icon && <Icon size={19} />} {title}
        </h2>
        {to && (
          <Link to={to}>
            {link} <ChevronRight size={14} />
          </Link>
        )}
        {extra}
      </header>
      {children}
    </section>
  );
}
export function Empty({ text = "No matches found", detail }) {
  return (
    <div className="empty">
      <Inbox size={23} />
      <strong>{text}</strong>
      {detail && <small>{detail}</small>}
    </div>
  );
}
export function Tabs({ values, value, onChange }) {
  return (
    <div className="tabs" role="group">
      {values.map((x) => (
        <button
          key={x}
          aria-pressed={value === x}
          className={value === x ? "active" : ""}
          onClick={() => onChange(x)}
        >
          {x}
        </button>
      ))}
    </div>
  );
}
export function SearchBox({ value, onChange, placeholder = "Search…" }) {
  return (
    <label className="searchField">
      <Search size={16} />
      <input
        aria-label={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}
export function Modal({ title, children, close }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current,
      prev = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      prev?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialoginner">
        <header>
          <h2>{title}</h2>
          <button className="iconbtn" aria-label="Close dialog" onClick={close}>
            <X size={19} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
export function Field({
  name,
  label,
  type = "text",
  options,
  initial,
  required = true,
  ...props
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {options ? (
        <select
          name={name}
          defaultValue={initial}
          required={required}
          {...props}
        >
          {options.map((o) => (
            <option
              value={Array.isArray(o) ? o[0] : o}
              key={Array.isArray(o) ? o[0] : o}
            >
              {Array.isArray(o) ? o[1] : o}
            </option>
          ))}
        </select>
      ) : type === "textarea" ? (
        <textarea
          name={name}
          defaultValue={initial}
          required={required}
          {...props}
        />
      ) : (
        <input
          name={name}
          type={type}
          defaultValue={initial}
          required={required}
          {...props}
        />
      )}
    </label>
  );
}
export function Form({ children, submit, label = "Save changes" }) {
  const [err, setErr] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <form
      className="form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setErr("");
        try {
          await submit(new FormData(e.currentTarget));
        } catch (e) {
          setErr(e.message);
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
      {err && (
        <div role="alert" className="error">
          {err}
        </div>
      )}
      <button className="primary" disabled={busy}>
        {busy ? "Saving…" : label}
      </button>
    </form>
  );
}
export function CalendarList({ items, onItem }) {
  const [month, setMonth] = useState(
      () =>
        new Date(
          new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
            new Date(),
          ) + "T12:00:00",
        ),
    ),
    y = month.getFullYear(),
    m = month.getMonth();
  const dateKey = (d) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(d));
  return (
    <div className="panel calendar">
      <header>
        <button
          className="secondary"
          onClick={() => setMonth(new Date(y, m - 1, 1))}
        >
          ‹ Prev
        </button>
        <h2>
          {month.toLocaleDateString("en-IN", {
            month: "long",
            year: "numeric",
          })}
        </h2>
        <button
          className="secondary"
          onClick={() => setMonth(new Date(y, m + 1, 1))}
        >
          Next ›
        </button>
      </header>
      <div className="monthgrid">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <b key={d}>{d}</b>
        ))}
        {Array.from({ length: new Date(y, m, 1).getDay() }, (_, i) => (
          <div key={"blank" + i} />
        ))}
        {Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => (
          <div key={i}>
            <small>{i + 1}</small>
            {items
              .filter(
                (x) => dateKey(x.date) === dateKey(new Date(y, m, i + 1, 12)),
              )
              .map((x) => (
                <button key={x.id} onClick={() => onItem(x)}>
                  {x.title}
                </button>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}
