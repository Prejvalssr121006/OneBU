import React, { useState, useEffect, useCallback, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  LayoutDashboard,
  CalendarDays,
  Megaphone,
  ChartNoAxesCombined,
  LibraryBig,
  UsersRound,
  MessageSquareText,
  BriefcaseBusiness,
  ChevronRight,
  ChevronDown,
  Search,
  Bell,
  Moon,
  Sun,
  Menu,
  X,
  Layers3,
  SlidersHorizontal,
  LogOut,
  MapPin,
  Check,
  ShieldCheck,
  PanelLeft,
  Building2,
  Command,
  ArrowUpRight,
  CircleHelp,
  BookOpen,
  UserRound,
  Ellipsis,
  Settings2,
  GraduationCap,
} from "lucide-react";
import { Home } from "./pages/Home";
import { Academic, noticeDetail } from "./pages/Academic";
import { Attendance } from "./pages/Attendance";
import { Complaints, Transparency } from "./pages/Complaints";
import { Clubs } from "./pages/Clubs";
import { Resources } from "./pages/Resources";
import { Careers } from "./pages/Careers";
import { Auth } from "./Auth";
import {
  Context,
  Logo,
  Modal,
  Empty,
  request,
  Tag,
  Field,
  Form,
  SearchBox,
  datetime,
  useApp,
  Head,
} from "./ui";
import { ROLES, hostels, messes } from "../shared/config.mjs";
import "./styles.css";
const qc = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 15000 },
  },
});
const links = [
  [
    "Workspace",
    [
      ["Overview", "/", LayoutDashboard],
      ["Timetable", "/timetable", CalendarDays],
      ["Attendance", "/attendance", ChartNoAxesCombined],
      ["Notices & exams", "/notices", Megaphone],
    ],
  ],
  [
    "Campus life",
    [
      ["Clubs & events", "/clubs", UsersRound],
      ["Complaints", "/complaints", MessageSquareText],
    ],
  ],
  [
    "Learning & growth",
    [
      ["Resources", "/resources", LibraryBig],
      ["Careers", "/careers", BriefcaseBusiness],
    ],
  ],
];
const navs = links.flatMap((x) => x[1]),
  roleName = (r) =>
    ({
      mess_incharge: "Mess in-charge",
      club_admin: "Club admin",
      placement_cell: "Placement cell",
    })[r] || r[0].toUpperCase() + r.slice(1);
function SearchDialog() {
  const { data, close, open } = useApp(),
    [q, Q] = useState(""),
    nav = useNavigate();
  const items = [
    ...navs.map(([title, url]) => ({ title, url, type: "Page" })),
    ...data.notices.map((x) => ({
      title: x.title,
      type: "Notice",
      click: () => noticeDetail(x, open),
    })),
    ...data.events.map((x) => ({
      title: x.title,
      url: "/clubs?event=" + x.id,
      type: "Event",
    })),
    ...data.resources.map((x) => ({
      title: x.title,
      url:
        "/resources?q=" + encodeURIComponent(x.title) + "&branch=" + x.branch,
      type: "Resource",
    })),
    ...data.opportunities.map((x) => ({
      title: x.company + " · " + x.title,
      url: "/careers?q=" + encodeURIComponent(x.company + " " + x.title),
      type: "Career",
    })),
    ...data.classes.map((x) => ({
      title: x.title + " · " + x.room,
      url: "/timetable?day=" + x.day,
      type: "Class",
    })),
  ];
  const list = items
    .filter((x) => x.title.toLowerCase().includes(q.toLowerCase()))
    .slice(0, 18);
  return (
    <>
      <SearchBox
        value={q}
        onChange={Q}
        placeholder="Search pages, subjects, notices, and more"
      />
      <div className="results">
        {list.map((x, i) => (
          <button
            key={i}
            onClick={() => {
              if (x.click) x.click();
              else {
                close();
                nav(x.url);
              }
            }}
          >
            <Search size={14} />
            <strong>{x.title}</strong>
            <small>{x.type}</small>
            <ChevronRight size={14} />
          </button>
        ))}
        {!list.length && <Empty text="No results found" />}
      </div>
    </>
  );
}
function StaffForm() {
  const { close, toast } = useApp(),
    [role, R] = useState("faculty");
  return (
    <Form
      label="Create staff account"
      submit={async (f) => {
        const d = Object.fromEntries(f);
        if (d.scope) d.scope = [d.scope];
        await request("staff", d);
        toast("Staff account created");
        close();
      }}
    >
      <Field name="name" label="Staff name" />
      <Field name="email" type="email" label="Email" />
      <Field
        name="password"
        type="password"
        label="Initial password"
        minLength={8}
      />
      <Field
        name="role"
        label="Staff role"
        options={ROLES.slice(1).map((r) => [r, roleName(r)])}
        onChange={(e) => R(e.target.value)}
      />
      {["warden", "mess_incharge"].includes(role) && (
        <Field
          name="scope"
          label="Assigned location"
          options={role === "warden" ? hostels : messes}
        />
      )}{" "}
      {role === "club_admin" && (
        <Field
          name="club"
          label="Assigned club"
          options={[
            "CSI",
            "Music",
            "Dance",
            "Photography",
            "Robotics",
            "Entrepreneurship",
            "Drama",
            "Sports",
          ]}
        />
      )}
    </Form>
  );
}
function PublicStats() {
  const result = useQuery({
    queryKey: ["publicstats"],
    queryFn: () => request("transparency"),
  });
  return (
    <main className="publicpage">
      <Logo />
      <Head
        title="Campus transparency"
        sub="Aggregate hostel and mess complaint statistics."
      />
      {result.data ? (
        <Transparency stats={result.data} />
      ) : result.isError ? (
        <p>Could not load statistics.</p>
      ) : (
        <Loading />
      )}
      <Link className="textbtn" to="/">
        Back to OneBU
      </Link>
    </main>
  );
}
function Loading() {
  return (
    <div className="loading" role="status" aria-label="Loading dashboard">
      <Logo />
      <div className="skeleton" />
      <div className="skeleton slim" />
      <div className="skeleton" />
    </div>
  );
}
function Shell() {
  const client = useQueryClient(),
    nav = useNavigate(),
    loc = useLocation(),
    [modal, M] = useState(null),
    [drawer, D] = useState(false),
    [msg, Msg] = useState(""),
    [dark, Dark] = useState(
      () => localStorage.getItem("onebu-theme") === "dark",
    ),
    [signedOut, SO] = useState(
      () => sessionStorage.getItem("onebu-signedout") === "yes",
    ),
    [read, Read] = useState(
      () => localStorage.getItem("onebu-notice-read") || "",
    ),
    timer = useRef();
  const auth = useQuery({
    queryKey: ["session"],
    queryFn: async () => {
      let d = await request("auth/me");
      if (!d.user && d.guest && !signedOut) {
        d.user = await request("auth/demo", {});
      }
      return d;
    },
    staleTime: Infinity,
  });
  const u = auth.data?.user;
  const dash = useQuery({
    queryKey: ["dashboard", u?.id],
    queryFn: () => request("dashboard"),
    enabled: !!u,
    refetchInterval: 60000,
  });
  const data = dash.data;
  const refresh = () =>
    client.invalidateQueries({ queryKey: ["dashboard", u?.id] });
  const close = useCallback(() => M(null), []),
    open = useCallback((title, body) => {
      D(false);
      M({ title, body });
    }, []);
  function toast(m) {
    clearTimeout(timer.current);
    Msg(m);
    timer.current = setTimeout(() => Msg(""), 3200);
  }
  async function act(op, d) {
    try {
      const r = await request("actions/" + op, d);
      await refresh();
      toast("Changes saved");
      return r;
    } catch (e) {
      toast(e.message);
      throw e;
    }
  }
  async function done() {
    SO(false);
    sessionStorage.removeItem("onebu-signedout");
    await client.invalidateQueries({ queryKey: ["session"] });
    await client.invalidateQueries({ queryKey: ["dashboard"] });
    close();
    nav("/");
  }
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("onebu-theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(() => {
    D(false);
    window.scrollTo(0, 0);
  }, [loc.pathname, loc.search]);
  useEffect(() => {
    const k = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && u) {
        e.preventDefault();
        open("Search OneBU", <SearchDialog />);
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [u, open]);
  if (auth.isLoading || (u && dash.isLoading)) return <Loading />;
  if (auth.error || dash.error)
    return (
      <div className="loading">
        <Logo />
        <h2>Workspace unavailable</h2>
        <p>{(auth.error || dash.error).message}</p>
        <button
          className="primary"
          onClick={() => {
            auth.refetch();
            dash.refetch();
          }}
        >
          Retry
        </button>
      </div>
    );
  if (!u)
    return <Auth done={done} demo={auth.data?.demo} guest={auth.data?.guest} />;
  const label = navs.find((n) => n[1] === loc.pathname)?.[0] || "Workspace",
    initials = u.name
      .split(" ")
      .slice(0, 2)
      .map((x) => x[0].toUpperCase())
      .join(""),
    latest = data?.notices.reduce(
      (a, b) => (b.created > a ? b.created : a),
      "",
    );
  function logout() {
    request("auth/logout", {})
      .then(() => {
        sessionStorage.setItem("onebu-signedout", "yes");
        SO(true);
        client.setQueryData(["session"], { ...auth.data, user: null });
        client.removeQueries({ queryKey: ["dashboard"] });
        D(false);
        close();
        nav("/");
      })
      .catch((e) => toast(e.message));
  }
  function profile() {
    open(
      "My account",
      <div className="profilebox">
        <div className="avatar big">{initials}</div>
        <h3>{u.name}</h3>
        <p>{u.email}</p>
        <Tag>{roleName(u.role)}</Tag>
        <p className="muted">
          {[u.enrollment, u.branch, u.stream, u.batch]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {u.role === "admin" && (
          <button
            className="secondary"
            onClick={() => open("Create staff account", <StaffForm />)}
          >
            Create staff account
          </button>
        )}
        {auth.data.demo && (
          <label className="field">
            <span>Development demo role</span>
            <select
              defaultValue={u.role}
              onChange={async (e) => {
                await request("auth/demo", { role: e.target.value });
                await done();
                toast("Demo role switched");
              }}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {roleName(r)}
                </option>
              ))}
            </select>
          </label>
        )}
        <button className="secondary" onClick={logout}>
          <LogOut size={15} />
          Sign out
        </button>
      </div>,
    );
  }
  function notifications() {
    Read(latest);
    localStorage.setItem("onebu-notice-read", latest || "");
    open(
      "Notifications",
      <div className="results">
        {data.notices.slice(0, 8).map((n) => (
          <button key={n.id} onClick={() => noticeDetail(n, open)}>
            <Megaphone size={16} />
            <div>
              <strong>{n.title}</strong>
              <small>
                {n.author} · {datetime(n.created)}
              </small>
            </div>
            <ChevronRight size={14} />
          </button>
        ))}
      </div>,
    );
  }
  return (
    <Context.Provider value={{ u, data, refresh, act, open, close, toast }}>
      <a className="skip" href="#main">
        Skip to content
      </a>
      {drawer && (
        <button
          className="drawerback"
          aria-label="Close navigation"
          onClick={() => D(false)}
        />
      )}
      <aside className={drawer ? "sidebar shown" : "sidebar"}>
        <div className="brandblock">
          <Link to="/" aria-label="OneBU Overview">
            <Logo />
          </Link>
          <span>Student workspace</span>
        </div>
        <nav>
          {links.map(([group, items]) => (
            <div className="navgroup" key={group}>
              <h4>{group}</h4>
              {items.map(([n, p, I]) => (
                <NavLink to={p} end key={p} onClick={() => D(false)}>
                  <I size={18} />
                  {n}
                  {p === "/notices" && (
                    <small>
                      {
                        data.notices.filter(
                          (x) => Date.now() - Date.parse(x.created) < 86400000,
                        ).length
                      }
                    </small>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebottom">
          <div className="campusmark">
            <span>
              <GraduationCap size={20} />
            </span>
            <div>
              <strong>Bennett University</strong>
              <small>Greater Noida</small>
            </div>
          </div>
          <button onClick={profile} className="sideuser">
            <span className="avatar">{initials}</span>
            <div>
              <strong>{u.name}</strong>
              <small>
                {u.role === "student"
                  ? u.branch + " · Batch " + u.batch
                  : roleName(u.role)}
              </small>
            </div>
            <ChevronDown size={15} />
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <button
            className="mobilemenu iconbtn"
            aria-label="Open navigation"
            onClick={() => D(true)}
          >
            <Menu />
          </button>
          <div className="crumb">
            <PanelLeft size={16} />
            <span>Workspace</span>
            <ChevronRight size={13} />
            <strong>{label}</strong>
          </div>
          <div className="topactions">
            <button
              className="globalSearch"
              onClick={() => open("Search OneBU", <SearchDialog />)}
            >
              <Search size={16} />
              <span>Search anything...</span>
              <kbd>
                {/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl"} K
              </kbd>
            </button>
            <button
              className="iconbtn theme"
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              onClick={() => Dark(!dark)}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              className="iconbtn bell"
              aria-label="Notifications"
              onClick={notifications}
            >
              <Bell size={18} />
              {latest !== read && <i />}
            </button>
            <div className="divider" />
            <button
              className="avatar"
              onClick={profile}
              aria-label="Open account menu"
            >
              {initials}
            </button>
          </div>
        </header>
        <main id="main" className="main">
          <Routes key={loc.pathname + loc.search}>
            <Route index element={<Home />} />
            <Route
              path="timetable"
              element={<Academic key="timetable" type="Timetable" />}
            />
            <Route
              path="notices"
              element={<Academic key="notices" type="Notices" />}
            />
            <Route path="attendance" element={<Attendance />} />
            <Route path="complaints" element={<Complaints />} />
            <Route path="clubs" element={<Clubs />} />
            <Route path="resources" element={<Resources />} />
            <Route path="careers" element={<Careers />} />
            <Route
              path="*"
              element={
                <>
                  <Empty text="Page not found" />
                  <Link to="/">Go to overview</Link>
                </>
              }
            />
          </Routes>
        </main>
      </div>
      <nav className="bottomnav">
        {[navs[0], navs[1], navs[4], navs[7]].map(([n, p, I]) => (
          <NavLink end to={p} key={p}>
            <I size={19} />
            <span>
              {n === "Clubs & events" ? "Clubs" : n === "Overview" ? "Home" : n}
            </span>
          </NavLink>
        ))}
        <button onClick={() => D(!drawer)}>
          <Menu size={19} />
          <span>More</span>
        </button>
      </nav>
      {modal && (
        <Modal title={modal.title} close={close}>
          {modal.body}
        </Modal>
      )}
      {msg && (
        <div className="toast" role="status">
          <Check size={16} />
          {msg}
        </div>
      )}
    </Context.Provider>
  );
}
createRoot(document.getElementById("root")).render(
  <QueryClientProvider client={qc}>
    <BrowserRouter>
      <Routes>
        <Route path="/transparency" element={<PublicStats />} />
        <Route path="*" element={<Shell />} />
      </Routes>
    </BrowserRouter>
  </QueryClientProvider>,
);
