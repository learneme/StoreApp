import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type {
  ApiUser,
  Attendance,
  Category,
  ClassSession,
  Enrollment,
  EnrollmentStatus,
  Formation,
  Payment,
  Program,
  Season,
  StudentProfile,
  Tag,
  UserRole,
  WishlistEntry,
} from "./types/formations";
import { api, errorMessage, mediaUrl } from "./lib/api";
import "./App.css";

type StaffTab = "overview" | "formations" | "programs" | "seasons" | "applications" | "students" | "attendance";
type ModalKind = "login" | "register" | "formation" | "program" | "season" | "student" | "session" | "payment" | null;
type Toast = { kind: "success" | "error" | "info"; text: string };

const LEVELS = [
  { value: "BEGINNER", label: "Beginner" },
  { value: "INTERMEDIATE", label: "Intermediate" },
  { value: "ADVANCED", label: "Advanced" },
  { value: "ALL_LEVELS", label: "All levels" },
] as const;

const ENROLLMENT_STATUSES: EnrollmentStatus[] = [
  "APPLIED", "CONTACTED", "SELECTED", "PAYMENT_PENDING", "CONFIRMED",
  "IN_PROGRESS", "COMPLETED", "REJECTED", "WITHDRAWN", "LEFT",
];

const STATUS_LABELS: Record<string, string> = {
  APPLIED: "Application received",
  CONTACTED: "Contacted",
  SELECTED: "Selected",
  PAYMENT_PENDING: "Payment pending",
  CONFIRMED: "Confirmed / paid",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
  LEFT: "Left before completion",
  DRAFT: "Draft",
  OPEN: "Open for applications",
  PUBLISHED: "Published",
  STARTED: "Started",
  CANCELLED: "Cancelled",
  PRESENT: "Present",
  ABSENT: "Absent",
  LATE: "Late",
  EXCUSED: "Excused",
};

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };
  const paths: Record<string, ReactNode> = {
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></>,
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22z" /><path d="M4 5.5V22M8 7h8M8 11h7" /></>,
    layers: <><path d="m12 3 9 5-9 5-9-5z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    chart: <><path d="M4 19V5M4 19h17" /><path d="m7 15 4-4 3 2 5-6" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
    edit: <><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16z" /></>,
    trash: <><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6" /><path d="M10 11v5M14 11v5" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
    filter: <><path d="M4 6h16M7 12h10m-7 6h4" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    heart: <><path d="M20.8 8.8c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.8 4.8 0 0 1 12 6.2a4.8 4.8 0 0 1 8.8 2.6Z" /></>,
  };
  return <svg {...common}>{paths[name] || <circle cx="12" cy="12" r="8" />}</svg>;
}

function money(value: string | number | null | undefined): string {
  const number = Number(value || 0);
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "DZD", maximumFractionDigits: 0 }).format(number);
}

function dateLabel(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

function dateTimeLabel(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function slugify(value: string): string {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function videoEmbedUrl(value: string): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.hostname.includes("youtu.be")) return `https://www.youtube-nocookie.com/embed/${url.pathname.slice(1)}`;
    if (url.hostname.includes("youtube.com")) {
      const pathParts = url.pathname.split("/").filter(Boolean);
      const id = url.searchParams.get("v") || pathParts[pathParts.length - 1];
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (url.hostname.includes("vimeo.com")) {
      const pathParts = url.pathname.split("/").filter(Boolean);
      const id = pathParts[pathParts.length - 1];
      return id && /^\d+$/.test(id) ? `https://player.vimeo.com/video/${id}` : null;
    }
  } catch {
    return null;
  }
  return null;
}

function allowedEnrollmentTransitions(status: EnrollmentStatus, isPaid: boolean): EnrollmentStatus[] {
  const transitions: Record<EnrollmentStatus, EnrollmentStatus[]> = {
    APPLIED: ["CONTACTED", "SELECTED", "REJECTED", "WITHDRAWN"],
    CONTACTED: ["SELECTED", "REJECTED", "WITHDRAWN"],
    SELECTED: ["PAYMENT_PENDING", "REJECTED", "WITHDRAWN"],
    PAYMENT_PENDING: ["REJECTED", "WITHDRAWN", ...(isPaid ? (["CONFIRMED"] as EnrollmentStatus[]) : [])],
    ENTRANCE_PAID: ["WITHDRAWN", "LEFT", ...(isPaid ? (["CONFIRMED"] as EnrollmentStatus[]) : [])],
    CONFIRMED: ["IN_PROGRESS", "LEFT", "COMPLETED"],
    IN_PROGRESS: ["LEFT", "COMPLETED"],
    COMPLETED: [],
    REJECTED: [],
    WITHDRAWN: [],
    LEFT: ["IN_PROGRESS"],
  };
  return transitions[status];
}

function StatusBadge({ value }: { value: string }) {
  return <span className={`status-badge status-${value.toLowerCase().replace(/_/g, "-")}`}>{STATUS_LABELS[value] || value}</span>;
}

function ModalShell({ title, children, onClose, wide = false }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className={`modal-card ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-heading"><div><span className="eyebrow">FORMATIONS</span><h2>{title}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close" /></button></div>
        {children}
      </section>
    </div>
  );
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return <div className="empty-state"><div className="empty-icon"><Icon name="book" size={25} /></div><h3>{title}</h3><p>{detail}</p></div>;
}

function ToastView({ toast, onClose }: { toast: Toast; onClose: () => void }) {
  return <div className={`toast toast-${toast.kind}`}><span>{toast.text}</span><button onClick={onClose} aria-label="Dismiss"><Icon name="close" size={15} /></button></div>;
}

function FormationCard({ formation, onOpen }: { formation: Formation; onOpen: () => void }) {
  return (
    <article className="formation-card">
      <button className="card-image-button" onClick={onOpen} aria-label={`Open ${formation.title}`}>
        {formation.image ? <img src={mediaUrl(formation.image)} alt={formation.title} /> : <div className="image-placeholder"><Icon name="book" size={32} /><span>Formation</span></div>}
        <span className="level-pill">{LEVELS.find((item) => item.value === formation.level)?.label || formation.level}</span>
      </button>
      <div className="formation-card-body">
        <div className="tag-row">{formation.categories.slice(0, 2).map((category) => <span className="mini-tag" key={category.id}>{category.name}</span>)}</div>
        <button className="title-button" onClick={onOpen}><h3>{formation.title}</h3></button>
        <p className="card-description">{formation.short_description || formation.description.slice(0, 110)}</p>
        <div className="card-meta"><span><Icon name="clock" size={15} /> {formation.duration_hours} hours</span>{formation.duration_weeks ? <span>{formation.duration_weeks} weeks</span> : null}</div>
        <div className="card-footer"><strong>{money(formation.price)}</strong><button className="text-action" onClick={onOpen}>Explore <Icon name="arrow" size={15} /></button></div>
      </div>
    </article>
  );
}

function App() {
  const [role, setRole] = useState<UserRole>("guest");
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [topPage, setTopPage] = useState<"catalog" | "programs" | "student" | "workspace">("catalog");
  const [staffTab, setStaffTab] = useState<StaffTab>("overview");
  const [modal, setModal] = useState<ModalKind>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [formations, setFormations] = useState<Formation[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [levelFilter, setLevelFilter] = useState("");
  const [selectedFormation, setSelectedFormation] = useState<Formation | null>(null);
  const [selectedProgram, setSelectedProgram] = useState<Program | null>(null);
  const [selectedSeasonId, setSelectedSeasonId] = useState<number | null>(null);

  const [wishlist, setWishlist] = useState<WishlistEntry[]>([]);
  const [myEnrollments, setMyEnrollments] = useState<Enrollment[]>([]);
  const [myPayments, setMyPayments] = useState<Payment[]>([]);

  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [sessions, setSessions] = useState<ClassSession[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [applicationFilter, setApplicationFilter] = useState("ALL");
  const [attendanceSeasonId, setAttendanceSeasonId] = useState("");
  const [attendanceSessionId, setAttendanceSessionId] = useState("");

  const notify = useCallback((kind: Toast["kind"], text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => setToast((current) => current?.text === text ? null : current), 5200);
  }, []);

  const loadPublicData = useCallback(async () => {
    setError("");
    const results = await Promise.allSettled([
      api.list<Formation>("/catalog/"),
      api.list<Program>("/programs/"),
      api.list<Category>("/categories/"),
      api.list<Tag>("/tags/"),
      api.list<Season>("/seasons/"),
    ]);
    if (results[0].status === "fulfilled") setFormations(results[0].value);
    else setError(errorMessage(results[0].reason));
    if (results[1].status === "fulfilled") setPrograms(results[1].value);
    if (results[2].status === "fulfilled") setCategories(results[2].value);
    if (results[3].status === "fulfilled") setTags(results[3].value);
    if (results[4].status === "fulfilled") setSeasons(results[4].value);
  }, []);

  const detectRole = useCallback(async (): Promise<ApiUser> => {
    try {
      const student = await api.get<StudentProfile>("/students/me/");
      return { role: "student", profile: student };
    } catch {
      // StudentMe returns 404 for workers; anonymous users are denied.
    }
    try {
      await api.list<StudentProfile>("/students/");
      return { role: "worker", profile: null };
    } catch {
      return { role: "guest", profile: null };
    }
  }, []);

  const loadStudentData = useCallback(async () => {
    const [wish, applications, paymentRecords] = await Promise.allSettled([
      api.list<WishlistEntry>("/wishlist/"),
      api.list<Enrollment>("/enrollments/"),
      api.list<Payment>("/payments/"),
    ]);
    if (wish.status === "fulfilled") setWishlist(wish.value);
    if (applications.status === "fulfilled") setMyEnrollments(applications.value);
    if (paymentRecords.status === "fulfilled") setMyPayments(paymentRecords.value);
  }, []);

  const loadWorkerData = useCallback(async () => {
    const results = await Promise.allSettled([
      api.list<StudentProfile>("/students/"),
      api.list<Enrollment>("/enrollments/"),
      api.list<Payment>("/payments/"),
      api.list<ClassSession>("/sessions/"),
      api.list<Attendance>("/attendance/"),
      api.list<Season>("/seasons/"),
      api.list<Formation>("/catalog/"),
      api.list<Program>("/programs/"),
      api.list<Category>("/categories/"),
      api.list<Tag>("/tags/"),
    ]);
    const assign = <T,>(index: number, setter: (data: T[]) => void) => {
      const result = results[index];
      if (result.status === "fulfilled") setter(result.value as T[]);
      else notify("error", errorMessage(result.reason));
    };
    assign<StudentProfile>(0, setStudents);
    assign<Enrollment>(1, setEnrollments);
    assign<Payment>(2, setPayments);
    assign<ClassSession>(3, setSessions);
    assign<Attendance>(4, setAttendance);
    assign<Season>(5, setSeasons);
    assign<Formation>(6, setFormations);
    assign<Program>(7, setPrograms);
    assign<Category>(8, setCategories);
    assign<Tag>(9, setTags);
  }, [notify]);

  const refreshRole = useCallback(async () => {
    const account = await detectRole();
    setRole(account.role);
    setProfile(account.profile);
    if (account.role === "student") setTopPage("student");
    if (account.role === "worker") setTopPage("workspace");
  }, [detectRole]);

  useEffect(() => {
    void loadPublicData();
    void refreshRole();
  }, [loadPublicData, refreshRole]);

  useEffect(() => {
    if (role === "student") void loadStudentData();
    if (role === "worker") void loadWorkerData();
  }, [role, loadStudentData, loadWorkerData]);

  const visibleFormations = useMemo(() => {
    const term = search.trim().toLowerCase();
    return formations.filter((formation) => {
      const matchesTerm = !term || [formation.title, formation.short_description, formation.description,
        ...formation.categories.map((item) => item.name), ...formation.tags.map((item) => item.name)]
        .join(" ").toLowerCase().includes(term);
      const matchesCategory = !categoryFilter || formation.categories.some((item) => String(item.id) === categoryFilter);
      const matchesTag = !tagFilter || formation.tags.some((item) => String(item.id) === tagFilter);
      const matchesLevel = !levelFilter || formation.level === levelFilter;
      return matchesTerm && matchesCategory && matchesTag && matchesLevel;
    });
  }, [formations, search, categoryFilter, tagFilter, levelFilter]);

  const openFormation = (formation: Formation) => {
    setSelectedFormation(formation);
    setSelectedSeasonId(null);
    setModal("formation");
  };

  const openProgram = (program: Program) => {
    setSelectedProgram(program);
    setSelectedSeasonId(null);
    setModal("program");
  };

  const openAuth = (mode: "login" | "register") => {
    setModal(mode);
  };

  const handleLogin = async (username: string, password: string) => {
    setBusy(true);
    try {
      await api.login(username, password);
      await refreshRole();
      setModal(null);
      notify("success", "You are signed in.");
    } catch (err) {
      notify("error", errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (payload: Record<string, string>) => {
    setBusy(true);
    try {
      await api.post("/students/register/", payload);
      setModal(null);
      notify("success", "Your student account has been created. Sign in to apply for formations.");
      openAuth("login");
    } catch (err) {
      notify("error", errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = () => {
    api.logout();
    setRole("guest");
    setProfile(null);
    setWishlist([]);
    setMyEnrollments([]);
    setMyPayments([]);
    setTopPage("catalog");
    notify("info", "You have been signed out from this interface.");
  };

  const addToWishlist = async (formation: Formation) => {
    if (role !== "student") {
      notify("info", "Create a student account and sign in to save formations.");
      openAuth("register");
      return;
    }
    try {
      const entry = await api.post<WishlistEntry>("/wishlist/", { formation: formation.id });
      setWishlist((current) => [entry, ...current]);
      notify("success", "Formation added to your wishlist.");
    } catch (err) {
      notify("error", errorMessage(err));
    }
  };

  const removeWishlist = async (entry: WishlistEntry) => {
    try {
      await api.delete(`/wishlist/${entry.id}/`);
      setWishlist((current) => current.filter((item) => item.id !== entry.id));
      notify("success", "Removed from wishlist.");
    } catch (err) {
      notify("error", errorMessage(err));
    }
  };

  const applyToSeason = async (seasonId: number) => {
    if (role !== "student") {
      notify("info", "Please sign in with your student account before applying.");
      openAuth("login");
      return;
    }
    setBusy(true);
    try {
      await api.post<Enrollment>("/enrollments/", { season: seasonId });
      await loadStudentData();
      setModal(null);
      notify("success", "Your application has been submitted. The school will contact you.");
    } catch (err) {
      notify("error", errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const runMutation = async (work: () => Promise<unknown>, success: string, reload = true) => {
    setBusy(true);
    try {
      await work();
      notify("success", success);
      if (reload) {
        await loadPublicData();
        if (role === "worker") await loadWorkerData();
      }
      return true;
    } catch (err) {
      notify("error", errorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const refreshAll = async () => {
    await loadPublicData();
    if (role === "worker") await loadWorkerData();
    if (role === "student") await loadStudentData();
    notify("success", "Data refreshed.");
  };

  const staffTitle = staffTab === "overview" ? "Overview" : staffTab[0].toUpperCase() + staffTab.slice(1);

  return (
    <div className="app-shell">
      <header className="site-header">
        <button className="brand" onClick={() => setTopPage("catalog")} aria-label="Go to formations home">
          <span className="brand-mark"><Icon name="book" size={21} /></span>
          <span><strong>Workshop</strong><small>LEARNING CENTER</small></span>
        </button>
        <nav className="main-nav" aria-label="Main navigation">
          <button className={topPage === "catalog" ? "active" : ""} onClick={() => setTopPage("catalog")}>Formations</button>
          <button className={topPage === "programs" ? "active" : ""} onClick={() => setTopPage("programs")}>Programs</button>
          {role === "student" && <button className={topPage === "student" ? "active" : ""} onClick={() => setTopPage("student")}>My learning</button>}
          {role === "worker" && <button className={topPage === "workspace" ? "active" : ""} onClick={() => setTopPage("workspace")}>Staff workspace</button>}
        </nav>
        <div className="header-actions">
          {role === "guest" ? <><button className="button button-quiet" onClick={() => openAuth("login")}>Sign in</button><button className="button button-dark" onClick={() => openAuth("register")}>Create account</button></> : <>
            <span className="account-chip"><span className="avatar">{(profile?.full_name || profile?.username || "S").slice(0, 1).toUpperCase()}</span><span>{profile?.full_name || profile?.username || (role === "worker" ? "Staff account" : "Student")}</span></span>
            <button className="icon-button" onClick={handleLogout} title="Sign out"><Icon name="logout" /></button>
          </>}
        </div>
      </header>

      {topPage === "catalog" && (
        <>
          <section className="hero-section">
            <div className="hero-copy"><span className="eyebrow light">PRACTICAL LEARNING · REAL SKILLS</span><h1>Build skills that<br /><em>move you forward.</em></h1><p>Hands-on electronics and technology training, taught step by step by people who work with the tools every day.</p><div className="hero-actions"><button className="button button-accent" onClick={() => document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" })}>Explore formations <Icon name="arrow" size={16} /></button><span className="hero-caption"><Icon name="check" size={15} /> Practical, focused, accessible</span></div></div>
            <div className="hero-art"><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" /><div className="hero-core"><span>01</span><strong>LEARN<br />BY DOING</strong><small>electronics · engineering · skills</small></div><div className="hero-floating float-top">◌ <span>Microcontrollers</span></div><div className="hero-floating float-bottom">⌁ <span>Hands-on projects</span></div></div>
          </section>
          <section className="trust-strip"><div><strong>{formations.length || "—"}</strong><span>Formations</span></div><div><strong>{programs.length || "—"}</strong><span>Learning programs</span></div><div><strong>Practical</strong><span>Project-focused teaching</span></div><div><strong>Flexible</strong><span>Scheduled seasons</span></div></section>
          <main id="catalog" className="content-section">
            <div className="section-heading"><div><span className="eyebrow">FIND YOUR NEXT SKILL</span><h2>Explore formations</h2><p>Search the catalogue or narrow it down by topic and level.</p></div><div className="result-count">{visibleFormations.length} formation{visibleFormations.length === 1 ? "" : "s"}</div></div>
            <div className="filter-panel">
              <label className="search-box"><Icon name="search" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search electronics, Arduino, soldering…" /></label>
              <label className="select-field"><span>Category</span><select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="">All categories</option>{categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}</select></label>
              <label className="select-field"><span>Tag</span><select value={tagFilter} onChange={(event) => setTagFilter(event.target.value)}><option value="">All tags</option>{tags.map((tag) => <option value={tag.id} key={tag.id}>{tag.name}</option>)}</select></label>
              <label className="select-field"><span>Level</span><select value={levelFilter} onChange={(event) => setLevelFilter(event.target.value)}><option value="">All levels</option>{LEVELS.map((level) => <option value={level.value} key={level.value}>{level.label}</option>)}</select></label>
              <button className="filter-reset" onClick={() => { setSearch(""); setCategoryFilter(""); setTagFilter(""); setLevelFilter(""); }}>Reset</button>
            </div>
            {error && <div className="inline-error">{error}</div>}
            {visibleFormations.length ? <div className="formation-grid">{visibleFormations.map((formation) => <FormationCard key={formation.id} formation={formation} onOpen={() => openFormation(formation)} />)}</div> : <EmptyState title="No formations found" detail="Try changing your search or filters. New courses may be added soon." />}
          </main>
          <section className="program-promo"><div><span className="eyebrow light">LEARN IN SEQUENCE</span><h2>Prefer a structured path?</h2><p>Explore programs that combine related formations into a guided learning journey.</p><button className="button button-accent" onClick={() => setTopPage("programs")}>Explore programs <Icon name="arrow" size={16} /></button></div><div className="promo-stack"><div className="stack-card stack-back">ELECTRONICS 03</div><div className="stack-card stack-mid">ELECTRONICS 02</div><div className="stack-card stack-front"><span>LEARNING PATH</span><strong>Electronics<br />from the ground up</strong><small>CURATED PROGRAM</small></div></div></section>
        </>
      )}

      {topPage === "programs" && <main className="content-section page-section"><div className="section-heading"><div><span className="eyebrow">STRUCTURED LEARNING</span><h2>Learning programs</h2><p>Follow a sequence of formations with one program price.</p></div><div className="result-count">{programs.length} program{programs.length === 1 ? "" : "s"}</div></div>{programs.length ? <div className="program-grid">{programs.map((program) => <article className="program-card" key={program.id}><button className="program-image" onClick={() => openProgram(program)}>{program.image ? <img src={mediaUrl(program.image)} alt={program.title} /> : <div className="image-placeholder"><Icon name="layers" size={32} /><span>Learning path</span></div>}</button><div className="program-card-body"><span className="eyebrow">{program.formations.length} FORMATIONS</span><button className="title-button" onClick={() => openProgram(program)}><h3>{program.title}</h3></button><p>{program.description || "A structured program built from related formations."}</p><div className="program-card-footer"><strong>{money(program.price)}</strong><button className="text-action" onClick={() => openProgram(program)}>View program <Icon name="arrow" size={15} /></button></div></div></article>)}</div> : <EmptyState title="No published programs yet" detail="Our learning programs will appear here when they are published." />}</main>}

      {topPage === "student" && role === "student" && <StudentDashboard profile={profile} wishlist={wishlist} enrollments={myEnrollments} payments={myPayments} onOpenFormation={(slug) => { const item = formations.find((formation) => formation.slug === slug); if (item) openFormation(item); }} onRemoveWishlist={removeWishlist} onBrowse={() => setTopPage("catalog")} />}

      {topPage === "workspace" && role === "worker" && <StaffWorkspace
        tab={staffTab} setTab={setStaffTab} staffTitle={staffTitle} busy={busy}
        formations={formations} programs={programs} categories={categories} tags={tags} seasons={seasons}
        students={students} enrollments={enrollments} payments={payments} sessions={sessions} attendance={attendance}
        applicationFilter={applicationFilter} setApplicationFilter={setApplicationFilter}
        attendanceSeasonId={attendanceSeasonId} setAttendanceSeasonId={setAttendanceSeasonId}
        attendanceSessionId={attendanceSessionId} setAttendanceSessionId={setAttendanceSessionId}
        refresh={refreshAll} runMutation={runMutation} notify={notify}
      />}

      {modal === "login" && <AuthModal mode="login" busy={busy} onClose={() => setModal(null)} onSubmit={handleLogin} onSwitch={() => openAuth("register")} />}
      {modal === "register" && <AuthModal mode="register" busy={busy} onClose={() => setModal(null)} onRegister={handleRegister} onSwitch={() => openAuth("login")} />}
      {modal === "formation" && selectedFormation && <FormationDetailModal
        formation={selectedFormation}
        seasons={seasons.filter((season) => season.formation === selectedFormation.id && season.status === "OPEN")}
        wished={wishlist.some((item) => item.formation === selectedFormation.id)}
        selectedSeasonId={selectedSeasonId} setSelectedSeasonId={setSelectedSeasonId}
        role={role} busy={busy} onClose={() => setModal(null)} onWishlist={() => addToWishlist(selectedFormation)}
        onApply={applyToSeason} onLogin={() => openAuth("login")} onRegister={() => openAuth("register")}
      />}
      {modal === "program" && selectedProgram && <ProgramDetailModal
        program={selectedProgram}
        formations={formations}
        seasons={seasons.filter((season) => season.program === selectedProgram.id && season.status === "OPEN")}
        selectedSeasonId={selectedSeasonId} setSelectedSeasonId={setSelectedSeasonId}
        role={role} busy={busy} onClose={() => setModal(null)} onApply={applyToSeason}
        onOpenFormation={openFormation} onLogin={() => openAuth("login")}
      />}

      {toast && <ToastView toast={toast} onClose={() => setToast(null)} />}
    </div>
  );
}

function AuthModal({ mode, busy, onClose, onSubmit, onRegister, onSwitch }: {
  mode: "login" | "register"; busy: boolean; onClose: () => void;
  onSubmit?: (username: string, password: string) => void;
  onRegister?: (payload: Record<string, string>) => void;
  onSwitch: () => void;
}) {
  const [form, setForm] = useState({ username: "", email: "", first_name: "", last_name: "", phone_number: "", password: "" });
  const update = (field: keyof typeof form, value: string) => setForm((current) => ({ ...current, [field]: value }));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (mode === "login") onSubmit?.(form.username, form.password);
    else onRegister?.(form);
  };
  return <ModalShell title={mode === "login" ? "Welcome back" : "Create your student account"} onClose={onClose}>
    <form className="form-stack" onSubmit={submit}>
      {mode === "register" && <><div className="form-two"><label className="form-field"><span>First name</span><input required value={form.first_name} onChange={(event) => update("first_name", event.target.value)} /></label><label className="form-field"><span>Last name</span><input required value={form.last_name} onChange={(event) => update("last_name", event.target.value)} /></label></div><label className="form-field"><span>Email address</span><input type="email" required value={form.email} onChange={(event) => update("email", event.target.value)} /></label><label className="form-field"><span>Phone number</span><input type="tel" required value={form.phone_number} onChange={(event) => update("phone_number", event.target.value)} /></label></>}
      <label className="form-field"><span>Username</span><input autoComplete="username" required value={form.username} onChange={(event) => update("username", event.target.value)} /></label>
      <label className="form-field"><span>Password</span><input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required value={form.password} onChange={(event) => update("password", event.target.value)} /></label>
      {mode === "register" && <p className="form-hint">Use a strong password. Your application is reviewed by the school team before your place is confirmed.</p>}
      <button className="button button-dark button-full" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
    </form>
    <div className="modal-switch">{mode === "login" ? "Don't have a student account?" : "Already have an account?"} <button onClick={onSwitch}>{mode === "login" ? "Register" : "Sign in"}</button></div>
  </ModalShell>;
}

function FormationDetailModal({ formation, seasons, wished, selectedSeasonId, setSelectedSeasonId, role, busy, onClose, onWishlist, onApply, onLogin, onRegister }: {
  formation: Formation; seasons: Season[]; wished: boolean; selectedSeasonId: number | null; setSelectedSeasonId: (id: number | null) => void;
  role: UserRole; busy: boolean; onClose: () => void; onWishlist: () => void; onApply: (id: number) => void; onLogin: () => void; onRegister: () => void;
}) {
  const selected = seasons.find((season) => season.id === selectedSeasonId) || seasons[0];
  return <ModalShell title={formation.title} onClose={onClose} wide>
    <div className="detail-layout"><div className="detail-media">{formation.image ? <img src={mediaUrl(formation.image)} alt={formation.title} /> : <div className="image-placeholder large"><Icon name="book" size={42} /><span>Formation</span></div>}{formation.video_url && (videoEmbedUrl(formation.video_url) ? <div className="video-frame"><iframe src={videoEmbedUrl(formation.video_url) || undefined} title={`${formation.title} introduction`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen /></div> : <a className="video-link" href={formation.video_url} target="_blank" rel="noreferrer">▶ Watch introduction video</a>)}</div><div className="detail-main"><div className="tag-row">{formation.categories.map((item) => <span className="mini-tag" key={item.id}>{item.name}</span>)}<span className="level-pill static">{LEVELS.find((item) => item.value === formation.level)?.label}</span></div><p className="detail-description">{formation.description}</p><div className="detail-facts"><div><strong>{formation.duration_hours}h</strong><span>Total hours</span></div><div><strong>{formation.duration_weeks || "Flexible"}</strong><span>Weeks</span></div><div><strong>{money(formation.price)}</strong><span>Formation price</span></div></div>{formation.tags.length > 0 && <div className="detail-tags"><span>Topics</span>{formation.tags.map((tag) => <span className="tag-outline" key={tag.id}>#{tag.name}</span>)}</div>}
      <div className="apply-panel"><div><span className="eyebrow">NEXT STEP</span><h3>Join an upcoming season</h3><p>Submit an application. The school team will contact you to confirm your interest and explain payment.</p></div>{seasons.length ? <><label className="form-field"><span>Available season</span><select value={selectedSeasonId ?? seasons[0].id} onChange={(event) => setSelectedSeasonId(Number(event.target.value))}>{seasons.map((season) => <option key={season.id} value={season.id}>{season.name} · {dateLabel(season.starts_on)} · {season.remaining_places} places left</option>)}</select></label><div className="apply-price"><strong>{money(selected?.effective_price || formation.price)}</strong><small>{selected ? `Starts ${dateLabel(selected.starts_on)}` : "Formation price"}</small></div><button className="button button-dark button-full" disabled={busy || !selected} onClick={() => selected && onApply(selected.id)}>{busy ? "Submitting…" : "Apply for this season"}</button></> : <div className="no-season">No open season is available right now. Save this formation and check again later.</div>}
      <button className="button button-outline button-full" onClick={onWishlist} disabled={wished}>{wished ? "Already in your wishlist" : "Save to my wishlist"}</button>{role === "guest" && <div className="auth-inline">You need a student account to apply. <button onClick={onRegister}>Create account</button> or <button onClick={onLogin}>sign in</button>.</div>}</div>
    </div></div>
  </ModalShell>;
}

function ProgramDetailModal({ program, formations, seasons, selectedSeasonId, setSelectedSeasonId, role, busy, onClose, onApply, onOpenFormation, onLogin }: {
  program: Program; formations: Formation[]; seasons: Season[]; selectedSeasonId: number | null; setSelectedSeasonId: (id: number | null) => void;
  role: UserRole; busy: boolean; onClose: () => void; onApply: (id: number) => void; onOpenFormation: (item: Formation) => void; onLogin: () => void;
}) {
  const selected = seasons.find((season) => season.id === selectedSeasonId) || seasons[0];
  const formationDetails = program.formations.map((summary) => formations.find((item) => item.id === summary.id)).filter((item): item is Formation => Boolean(item));
  return <ModalShell title={program.title} onClose={onClose} wide>
    <div className="detail-layout"><div className="detail-media">{program.image ? <img src={mediaUrl(program.image)} alt={program.title} /> : <div className="image-placeholder large"><Icon name="layers" size={42} /><span>Program</span></div>}<div className="program-total"><span>PROGRAM PRICE</span><strong>{money(program.price)}</strong></div></div><div className="detail-main"><span className="eyebrow">LEARNING PROGRAM</span><p className="detail-description">{program.description}</p><h3 className="subsection-title">Your learning path</h3><div className="program-timeline">{program.formations.map((item, index) => <div className="timeline-row" key={item.id}><span className="timeline-number">{index + 1}</span><div><strong>{item.title}</strong><small>{item.duration_hours} hours</small></div><button className="text-action" onClick={() => { const match = formationDetails.find((formation) => formation.id === item.id); if (match) onOpenFormation(match); }}>Details <Icon name="arrow" size={14} /></button></div>)}</div><div className="apply-panel"><div><span className="eyebrow">ENROLL IN THE PROGRAM</span><h3>Upcoming program season</h3></div>{seasons.length ? <><label className="form-field"><span>Available season</span><select value={selectedSeasonId ?? seasons[0].id} onChange={(event) => setSelectedSeasonId(Number(event.target.value))}>{seasons.map((season) => <option key={season.id} value={season.id}>{season.name} · {dateLabel(season.starts_on)} · {season.remaining_places} places left</option>)}</select></label><button className="button button-dark button-full" disabled={busy || !selected} onClick={() => selected && onApply(selected.id)}>{busy ? "Submitting…" : `Apply · ${money(selected?.effective_price || program.price)}`}</button></> : <div className="no-season">No open program season is available right now.</div>}{role === "guest" && <div className="auth-inline">Student account required. <button onClick={onLogin}>Sign in to apply</button>.</div>}</div></div></div>
  </ModalShell>;
}

function StudentDashboard({ profile, wishlist, enrollments, payments, onOpenFormation, onRemoveWishlist, onBrowse }: {
  profile: StudentProfile | null; wishlist: WishlistEntry[]; enrollments: Enrollment[]; payments: Payment[];
  onOpenFormation: (slug: string) => void; onRemoveWishlist: (entry: WishlistEntry) => void; onBrowse: () => void;
}) {
  const totalBalance = enrollments.reduce((sum, item) => sum + Number(item.balance_due || 0), 0);
  return <main className="content-section dashboard-page"><div className="dashboard-welcome"><div><span className="eyebrow">STUDENT AREA</span><h1>Welcome, {profile?.first_name || profile?.username || "student"}.</h1><p>Keep track of your applications, saved formations and payments.</p></div><div className="student-avatar">{(profile?.full_name || "S").slice(0, 1).toUpperCase()}</div></div>
    <div className="stats-grid student-stats"><div className="stat-card"><span>My applications</span><strong>{enrollments.length}</strong><small>All seasons</small></div><div className="stat-card"><span>Saved formations</span><strong>{wishlist.length}</strong><small>In your wishlist</small></div><div className="stat-card"><span>Payments made</span><strong>{payments.length}</strong><small>Recorded transactions</small></div><div className="stat-card"><span>Outstanding balance</span><strong>{money(totalBalance)}</strong><small>Across your applications</small></div></div>
    <div className="student-columns"><section className="panel"><div className="panel-heading"><div><span className="eyebrow">YOUR PROGRESS</span><h2>Applications</h2></div></div>{enrollments.length ? <div className="simple-list">{enrollments.map((item) => <div className="simple-list-row" key={item.id}><div><strong>{item.target_title}</strong><small>{item.season_name} · Applied {dateTimeLabel(item.applied_at)}</small></div><StatusBadge value={item.status} /><div className="list-amount"><strong>{money(item.amount_paid)}</strong><small>of {money(item.price_at_enrollment)}</small></div></div>)}</div> : <EmptyState title="No applications yet" detail="When you apply for a season, its progress will appear here." />}</section>
      <section className="panel"><div className="panel-heading"><div><span className="eyebrow">SAVED FOR LATER</span><h2>My wishlist</h2></div><button className="text-action" onClick={onBrowse}>Browse <Icon name="arrow" size={15} /></button></div>{wishlist.length ? <div className="simple-list">{wishlist.map((item) => <div className="simple-list-row" key={item.id}><div><strong>{item.formation_title}</strong><small>Saved {dateTimeLabel(item.created_at)}</small></div><button className="button button-small button-outline" onClick={() => onOpenFormation(item.formation_slug)}>View</button><button className="icon-button subtle-danger" onClick={() => onRemoveWishlist(item)} title="Remove"><Icon name="trash" size={16} /></button></div>)}</div> : <EmptyState title="Your wishlist is empty" detail="Save formations that interest you and come back when a new season opens." />}</section></div>
    <section className="panel payment-panel"><div className="panel-heading"><div><span className="eyebrow">PAYMENT HISTORY</span><h2>Payments</h2></div></div>{payments.length ? <div className="table-scroll"><table><thead><tr><th>Formation / season</th><th>Amount</th><th>Method</th><th>Received</th></tr></thead><tbody>{payments.map((payment) => <tr key={payment.id}><td><strong>{payment.enrollment_summary?.student}</strong><small>{payment.enrollment_summary?.season}</small></td><td>{money(payment.amount)}</td><td>{payment.method.replace(/_/g, " ")}</td><td>{dateTimeLabel(payment.received_at)}</td></tr>)}</tbody></table></div> : <p className="muted-text">No payments have been recorded yet.</p>}</section>
  </main>;
}

function StaffWorkspace(props: {
  tab: StaffTab; setTab: (tab: StaffTab) => void; staffTitle: string; busy: boolean;
  formations: Formation[]; programs: Program[]; categories: Category[]; tags: Tag[]; seasons: Season[];
  students: StudentProfile[]; enrollments: Enrollment[]; payments: Payment[]; sessions: ClassSession[]; attendance: Attendance[];
  applicationFilter: string; setApplicationFilter: (value: string) => void;
  attendanceSeasonId: string; setAttendanceSeasonId: (value: string) => void;
  attendanceSessionId: string; setAttendanceSessionId: (value: string) => void;
  refresh: () => void; runMutation: (work: () => Promise<unknown>, success: string, reload?: boolean) => Promise<boolean>; notify: (kind: Toast["kind"], text: string) => void;
}) {
  const [editor, setEditor] = useState<{ kind: "formation" | "program" | "season" | "student" | "session" | "payment" | "enrollment"; item?: Formation | Program | Season | StudentProfile | ClassSession | Enrollment } | null>(null);
  const [categoryName, setCategoryName] = useState("");
  const [categorySlug, setCategorySlug] = useState("");
  const [tagName, setTagName] = useState("");
  const [tagSlug, setTagSlug] = useState("");
  const [taxonomiesOpen, setTaxonomiesOpen] = useState(false);
  const [statusNotes, setStatusNotes] = useState<Record<number, string>>({});
  const [statusValues, setStatusValues] = useState<Record<number, EnrollmentStatus>>({});
  const [forceStart, setForceStart] = useState<Record<number, boolean>>({});

  const activeStudents = props.students.length;
  const pendingApplications = props.enrollments.filter((item) => ["APPLIED", "CONTACTED", "SELECTED", "PAYMENT_PENDING"].includes(item.status)).length;
  const inProgress = props.enrollments.filter((item) => item.status === "IN_PROGRESS").length;
  const totalReceived = props.payments.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const visibleEnrollments = props.enrollments.filter((item) => props.applicationFilter === "ALL" || item.status === props.applicationFilter);

  const staffNav: Array<{ id: StaffTab; label: string; icon: string }> = [
    { id: "overview", label: "Overview", icon: "chart" },
    { id: "formations", label: "Formations", icon: "book" },
    { id: "programs", label: "Programs", icon: "layers" },
    { id: "seasons", label: "Seasons", icon: "calendar" },
    { id: "applications", label: "Applications", icon: "bell" },
    { id: "students", label: "Students", icon: "users" },
    { id: "attendance", label: "Sessions & attendance", icon: "check" },
  ];

  const saveTaxonomy = async (kind: "categories" | "tags") => {
    const name = kind === "categories" ? categoryName : tagName;
    const slug = (kind === "categories" ? categorySlug : tagSlug) || slugify(name);
    if (!name.trim()) return;
    const success = await props.runMutation(() => api.post(`/${kind}/`, { name, slug }), `${kind === "categories" ? "Category" : "Tag"} created.`);
    if (success) {
      if (kind === "categories") { setCategoryName(""); setCategorySlug(""); }
      else { setTagName(""); setTagSlug(""); }
    }
  };

  const saveStatus = async (item: Enrollment) => {
    const status = statusValues[item.id] || item.status;
    if (status === item.status) return;
    const ok = await props.runMutation(() => api.post(`/enrollments/${item.id}/change-status/`, { status, note: statusNotes[item.id] || "" }), "Application status updated.");
    if (ok) setStatusNotes((current) => ({ ...current, [item.id]: "" }));
  };

  const startSeason = async (season: Season) => {
    const force = Boolean(forceStart[season.id]);
    const ok = await props.runMutation(() => api.post(`/seasons/${season.id}/start/`, { force }), force ? "Season started below capacity." : "Season started.");
    if (ok) setForceStart((current) => ({ ...current, [season.id]: false }));
  };

  const selectedSeason = props.seasons.find((season) => String(season.id) === props.attendanceSeasonId);
  const seasonSessions = props.sessions.filter((session) => !props.attendanceSeasonId || String(session.season) === props.attendanceSeasonId);
  const selectedSession = seasonSessions.find((session) => String(session.id) === props.attendanceSessionId);
  const roster = props.enrollments.filter((item) => String(item.season) === props.attendanceSeasonId && ["CONFIRMED", "IN_PROGRESS", "COMPLETED", "LEFT"].includes(item.status));

  const setAttendanceFor = async (enrollment: Enrollment, status: Attendance["status"]) => {
    if (!selectedSession) return;
    const existing = props.attendance.find((record) => record.session === selectedSession.id && record.enrollment === enrollment.id);
    await props.runMutation(
      () => existing
        ? api.patch(`/attendance/${existing.id}/`, { status })
        : api.post("/attendance/", { session: selectedSession.id, enrollment: enrollment.id, status }),
      "Attendance saved."
    );
  };

  return <main className="workspace-page">
    <aside className="workspace-sidebar"><div className="workspace-side-brand"><span className="brand-mark"><Icon name="book" /></span><div><strong>School desk</strong><small>STAFF WORKSPACE</small></div></div><span className="sidebar-label">WORKSPACE</span><nav>{staffNav.map((item) => <button key={item.id} className={props.tab === item.id ? "active" : ""} onClick={() => props.setTab(item.id)}><Icon name={item.icon} size={17} />{item.label}{item.id === "applications" && pendingApplications > 0 && <span className="nav-count">{pendingApplications}</span>}</button>)}</nav><div className="sidebar-bottom"><div className="sidebar-help"><strong>Keep things moving.</strong><p>Manage your catalogue, students and course activity from one place.</p></div><button className="sidebar-refresh" onClick={props.refresh}><Icon name="clock" size={15} /> Refresh data</button></div></aside>
    <section className="workspace-main"><div className="workspace-topbar"><div><span className="eyebrow">MANAGEMENT CONSOLE</span><h1>{props.staffTitle}</h1></div><button className="button button-dark" onClick={() => { if (props.tab === "formations") setEditor({ kind: "formation" }); else if (props.tab === "programs") setEditor({ kind: "program" }); else if (props.tab === "seasons") setEditor({ kind: "season" }); else if (props.tab === "students") setEditor({ kind: "student" }); else if (props.tab === "attendance") setEditor({ kind: "session" }); else if (props.tab === "applications") setEditor({ kind: "enrollment" }); else setEditor({ kind: "season" }); }}><Icon name="plus" size={16} />{props.tab === "formations" ? "Add formation" : props.tab === "programs" ? "Add program" : props.tab === "seasons" ? "Create season" : props.tab === "students" ? "Add student" : props.tab === "attendance" ? "Add class session" : props.tab === "applications" ? "Add application" : "New season"}</button></div>
      {props.tab === "overview" && <>
        <div className="workspace-intro"><div><h2>Training at a glance</h2><p>Here is the current activity across your school.</p></div><span className="date-stamp">{new Intl.DateTimeFormat(undefined, { dateStyle: "full" }).format(new Date())}</span></div>
        <div className="stats-grid workspace-stats"><div className="stat-card"><span>Students</span><strong>{activeStudents}</strong><small>Registered accounts</small></div><div className="stat-card"><span>Pending applications</span><strong>{pendingApplications}</strong><small>Need follow-up</small></div><div className="stat-card"><span>Active learners</span><strong>{inProgress}</strong><small>Currently in training</small></div><div className="stat-card"><span>Payments received</span><strong>{money(totalReceived)}</strong><small>Recorded payments</small></div></div>
        <div className="overview-grid"><section className="panel"><div className="panel-heading"><div><span className="eyebrow">NEEDS ATTENTION</span><h2>Recent applications</h2></div><button className="text-action" onClick={() => props.setTab("applications")}>View all <Icon name="arrow" size={14} /></button></div>{props.enrollments.slice(0, 6).map((item) => <div className="simple-list-row" key={item.id}><div><strong>{item.student_name}</strong><small>{item.target_title} · {item.season_name}</small></div><StatusBadge value={item.status} /></div>)}{!props.enrollments.length && <p className="muted-text">No applications yet.</p>}</section><section className="panel"><div className="panel-heading"><div><span className="eyebrow">COMING UP</span><h2>Upcoming seasons</h2></div><button className="text-action" onClick={() => props.setTab("seasons")}>View all <Icon name="arrow" size={14} /></button></div>{props.seasons.filter((season) => ["OPEN", "DRAFT", "STARTED"].includes(season.status)).slice(0, 6).map((season) => <div className="simple-list-row" key={season.id}><div><strong>{season.name}</strong><small>{season.target_title} · {dateLabel(season.starts_on)}</small></div><StatusBadge value={season.status} /></div>)}{!props.seasons.length && <p className="muted-text">No seasons created yet.</p>}</section></div>
      </>}

      {props.tab === "formations" && <>
        <div className="panel-heading page-panel-heading"><div><span className="eyebrow">COURSE CATALOGUE</span><h2>Manage formations</h2><p>Create courses, upload images, add descriptions and organize categories and tags.</p></div><button className="button button-outline" onClick={() => setTaxonomiesOpen((value) => !value)}><Icon name="filter" size={16} /> Categories & tags</button></div>
        {taxonomiesOpen && <section className="panel taxonomy-panel"><div className="form-two"><div><h3>Categories</h3><div className="taxonomy-list">{props.categories.map((item) => <span key={item.id}>{item.name}</span>)}</div><div className="taxonomy-add"><input value={categoryName} onChange={(event) => { setCategoryName(event.target.value); setCategorySlug(slugify(event.target.value)); }} placeholder="New category" /><button className="button button-small button-dark" onClick={() => void saveTaxonomy("categories")}>Add</button></div></div><div><h3>Tags</h3><div className="taxonomy-list">{props.tags.map((item) => <span key={item.id}>#{item.name}</span>)}</div><div className="taxonomy-add"><input value={tagName} onChange={(event) => { setTagName(event.target.value); setTagSlug(slugify(event.target.value)); }} placeholder="New tag" /><button className="button button-small button-dark" onClick={() => void saveTaxonomy("tags")}>Add</button></div></div></div></section>}
        <div className="catalog-manage-grid">{props.formations.map((formation) => <article className="manage-card" key={formation.id}><div className="manage-card-image">{formation.image ? <img src={mediaUrl(formation.image)} alt="" /> : <div className="image-placeholder"><Icon name="book" /></div>}<StatusBadge value={formation.is_published ? "PUBLISHED" : "DRAFT"} /></div><div className="manage-card-content"><span className="eyebrow">{formation.level.replace(/_/g, " ")}</span><h3>{formation.title}</h3><p>{formation.short_description || formation.description.slice(0, 90)}</p><div className="manage-card-bottom"><strong>{money(formation.price)}</strong><span>{formation.duration_hours}h · {formation.duration_weeks || "—"} weeks</span></div><div className="row-actions"><button className="button button-small button-outline" onClick={() => setEditor({ kind: "formation", item: formation })}><Icon name="edit" size={14} /> Edit</button><button className="button button-small button-quiet" onClick={() => { if (window.confirm(`Delete ${formation.title}?`)) void props.runMutation(() => api.delete(`/catalog/${formation.slug}/`), "Formation deleted."); }}><Icon name="trash" size={14} /> Delete</button></div></div></article>)}</div>
      </>}

      {props.tab === "programs" && <><div className="panel-heading page-panel-heading"><div><span className="eyebrow">LEARNING PATHS</span><h2>Programs</h2><p>Group formations into a learning sequence and set a program price.</p></div></div><div className="management-table panel"><table><thead><tr><th>Program</th><th>Included formations</th><th>Price</th><th>Visibility</th><th /></tr></thead><tbody>{props.programs.map((program) => <tr key={program.id}><td><strong>{program.title}</strong><small>/{program.slug}</small></td><td>{program.formations.map((item) => item.title).join(" · ") || "No formations added"}</td><td>{money(program.price)}</td><td><StatusBadge value={program.is_published ? "PUBLISHED" : "DRAFT"} /></td><td><div className="row-actions"><button className="icon-button" onClick={() => setEditor({ kind: "program", item: program })}><Icon name="edit" /></button><button className="icon-button subtle-danger" onClick={() => { if (window.confirm(`Delete ${program.title}?`)) void props.runMutation(() => api.delete(`/programs/${program.slug}/`), "Program deleted."); }}><Icon name="trash" /></button></div></td></tr>)}</tbody></table>{!props.programs.length && <EmptyState title="No programs yet" detail="Create a program to combine formations into a sequence." />}</div></>}

      {props.tab === "seasons" && <><div className="panel-heading page-panel-heading"><div><span className="eyebrow">SCHEDULED TRAINING</span><h2>Seasons</h2><p>Set dates and capacity, open registration and start seasons when ready.</p></div></div><div className="season-grid">{props.seasons.map((season) => <article className="season-card" key={season.id}><div className="season-card-head"><StatusBadge value={season.status} /><span>#{season.id}</span></div><h3>{season.name}</h3><p>{season.target_title}</p><div className="season-dates"><div><small>START</small><strong>{dateLabel(season.starts_on)}</strong></div><div><small>END</small><strong>{dateLabel(season.ends_on)}</strong></div></div><div className="capacity-track"><div style={{ width: `${Math.min(100, season.capacity ? season.confirmed_count / season.capacity * 100 : 0)}%` }} /></div><div className="capacity-caption"><span>{season.confirmed_count} confirmed</span><span>{season.capacity} capacity</span></div><div className="season-price"><strong>{money(season.effective_price)}</strong><span>{season.remaining_places} places remaining</span></div>{season.force_started && <p className="warning-note">Started below capacity.</p>}<div className="row-actions"><button className="button button-small button-outline" onClick={() => setEditor({ kind: "season", item: season })}><Icon name="edit" size={14} /> Edit</button>{season.status === "OPEN" && <><label className="check-inline"><input type="checkbox" checked={Boolean(forceStart[season.id])} onChange={(event) => setForceStart((current) => ({ ...current, [season.id]: event.target.checked }))} /> Force</label><button className="button button-small button-dark" onClick={() => void startSeason(season)}>Start season</button></>}</div></article>)}</div>{!props.seasons.length && <EmptyState title="No seasons created" detail="Create a season for a formation or an entire program." />}</>}

      {props.tab === "applications" && <><div className="panel-heading page-panel-heading"><div><span className="eyebrow">ADMISSIONS</span><h2>Applications & payments</h2><p>Contact applicants, select students, record payments and track their status.</p></div><div className="heading-actions"><select className="compact-select" value={props.applicationFilter} onChange={(event) => props.setApplicationFilter(event.target.value)}><option value="ALL">All statuses</option>{ENROLLMENT_STATUSES.map((status) => <option value={status} key={status}>{STATUS_LABELS[status]}</option>)}</select><button className="button button-dark" onClick={() => setEditor({ kind: "enrollment" })}><Icon name="plus" size={15} /> Add application</button></div></div><div className="management-table panel"><table><thead><tr><th>Student</th><th>Season / formation</th><th>Application</th><th>Payment</th><th>Update status</th></tr></thead><tbody>{visibleEnrollments.map((item) => <tr key={item.id}><td><strong>{item.student_name}</strong><small>Applied {dateTimeLabel(item.applied_at)}</small></td><td><strong>{item.target_title}</strong><small>{item.season_name}</small></td><td><StatusBadge value={item.status} /></td><td><strong>{money(item.amount_paid)}</strong><small>{money(item.balance_due)} due</small>{Number(item.balance_due) > 0 && ["SELECTED", "PAYMENT_PENDING", "CONFIRMED"].includes(item.status) && <button className="text-action" onClick={() => setEditor({ kind: "payment", item })}>Record payment</button>}</td><td><div className="status-editor"><select value={statusValues[item.id] || item.status} onChange={(event) => setStatusValues((current) => ({ ...current, [item.id]: event.target.value as EnrollmentStatus }))}><option value={item.status}>{STATUS_LABELS[item.status]}</option>{allowedEnrollmentTransitions(item.status, item.is_fully_paid).map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}</select><input value={statusNotes[item.id] || ""} onChange={(event) => setStatusNotes((current) => ({ ...current, [item.id]: event.target.value }))} placeholder="Optional note" /><button className="button button-small button-dark" onClick={() => void saveStatus(item)}>Save</button></div></td></tr>)}</tbody></table>{!visibleEnrollments.length && <EmptyState title="No applications" detail="Applications submitted by students will appear here." />}</div></>}

      {props.tab === "students" && <><div className="panel-heading page-panel-heading"><div><span className="eyebrow">STUDENT DIRECTORY</span><h2>Students</h2><p>Review student contact details or create an account for someone who contacted the school.</p></div></div><div className="management-table panel"><table><thead><tr><th>Student</th><th>Contact</th><th>Phone</th><th>Registered</th><th /></tr></thead><tbody>{props.students.map((student) => <tr key={student.id}><td><strong>{student.full_name}</strong><small>@{student.username}</small></td><td>{student.email}</td><td>{student.phone_number}</td><td>{dateLabel(student.created_at.slice(0, 10))}</td><td><button className="icon-button" title="Edit student details" onClick={() => setEditor({ kind: "student", item: student })}><Icon name="edit" /></button></td></tr>)}</tbody></table>{!props.students.length && <EmptyState title="No students registered" detail="Student accounts created online or by your team will appear here." />}</div></>}

      {props.tab === "attendance" && <><div className="panel-heading page-panel-heading"><div><span className="eyebrow">CLASS MANAGEMENT</span><h2>Sessions & attendance</h2><p>Schedule each class and mark attendance for enrolled students.</p></div><button className="button button-outline" onClick={() => setEditor({ kind: "session" })}><Icon name="plus" size={15} /> Add session</button></div><div className="attendance-controls panel"><label className="form-field"><span>Season</span><select value={props.attendanceSeasonId} onChange={(event) => { props.setAttendanceSeasonId(event.target.value); props.setAttendanceSessionId(""); }}><option value="">Choose a season</option>{props.seasons.map((season) => <option value={season.id} key={season.id}>{season.name}</option>)}</select></label><label className="form-field"><span>Class session</span><select value={props.attendanceSessionId} onChange={(event) => props.setAttendanceSessionId(event.target.value)} disabled={!props.attendanceSeasonId}><option value="">Choose a session</option>{seasonSessions.map((session) => <option key={session.id} value={session.id}>Session {session.session_number} · {dateLabel(session.date)} {session.topic ? `· ${session.topic}` : ""}</option>)}</select></label></div>{selectedSeason && selectedSession ? <div className="management-table panel"><div className="panel-heading compact-heading"><div><h2>Session {selectedSession.session_number} · {selectedSession.topic || selectedSeason.name}</h2><p>{dateLabel(selectedSession.date)} · {roster.length} students on roster</p></div></div><table><thead><tr><th>Student</th><th>Current attendance</th><th>Mark attendance</th></tr></thead><tbody>{roster.map((enrollment) => { const record = props.attendance.find((item) => item.session === selectedSession.id && item.enrollment === enrollment.id); return <tr key={enrollment.id}><td><strong>{enrollment.student_name}</strong><small>{enrollment.target_title}</small></td><td>{record ? <StatusBadge value={record.status} /> : <span className="muted-text">Not marked</span>}</td><td><div className="attendance-actions">{(["PRESENT", "ABSENT", "LATE", "EXCUSED"] as const).map((status) => <button key={status} className={`attendance-choice ${record?.status === status ? "selected" : ""}`} onClick={() => void setAttendanceFor(enrollment, status)}>{STATUS_LABELS[status]}</button>)}</div></td></tr>; })}</tbody></table>{!roster.length && <EmptyState title="No enrolled students" detail="Confirmed students will appear on the session roster." />}</div> : <div className="empty-panel"><EmptyState title="Choose a season and session" detail="Select a season and one of its class sessions to manage attendance." /></div>}</>}
    </section>

    {editor?.kind === "formation" && <FormationEditor item={editor.item as Formation | undefined} categories={props.categories} tags={props.tags} busy={props.busy} onClose={() => setEditor(null)} onSave={(payload) => props.runMutation(() => editor.item ? api.patch(`/catalog/${(editor.item as Formation).slug}/`, payload) : api.post("/catalog/", payload), editor.item ? "Formation updated." : "Formation created.").then((ok) => { if (ok) setEditor(null); return ok; })} />}
    {editor?.kind === "program" && <ProgramEditor item={editor.item as Program | undefined} formations={props.formations} busy={props.busy} onClose={() => setEditor(null)} onSave={(payload) => props.runMutation(() => editor.item ? api.patch(`/programs/${(editor.item as Program).slug}/`, payload) : api.post("/programs/", payload), editor.item ? "Program updated." : "Program created.").then((ok) => { if (ok) setEditor(null); return ok; })} />}
    {editor?.kind === "season" && <SeasonEditor item={editor.item as Season | undefined} formations={props.formations} programs={props.programs} busy={props.busy} onClose={() => setEditor(null)} onSave={(payload) => props.runMutation(() => editor.item ? api.patch(`/seasons/${(editor.item as Season).id}/`, payload) : api.post("/seasons/", payload), editor.item ? "Season updated." : "Season created.").then((ok) => { if (ok) setEditor(null); return ok; })} />}
    {editor?.kind === "student" && <StudentEditor item={editor.item as StudentProfile | undefined} busy={props.busy} onClose={() => setEditor(null)} onSave={(payload) => props.runMutation(() => editor.item ? api.patch(`/students/${(editor.item as StudentProfile).id}/`, payload) : api.post("/students/", payload), editor.item ? "Student details updated." : "Student account created.").then((ok) => { if (ok) setEditor(null); return ok; })} />}
    {editor?.kind === "session" && <SessionEditor seasons={props.seasons.filter((season) => season.status === "STARTED")} busy={props.busy} onClose={() => setEditor(null)} onSave={(payload) => props.runMutation(() => api.post("/sessions/", payload), "Class session created.").then((ok) => { if (ok) setEditor(null); return ok; })} />}
    {editor?.kind === "payment" && <PaymentEditor enrollment={editor.item as Enrollment} busy={props.busy} onClose={() => setEditor(null)} onSave={(payload) => props.runMutation(() => api.post("/payments/", payload), "Payment recorded.").then((ok) => { if (ok) setEditor(null); return ok; })} />}
    {editor?.kind === "enrollment" && <EnrollmentEditor students={props.students} seasons={props.seasons.filter((season) => season.status === "OPEN")} busy={props.busy} onClose={() => setEditor(null)} onSave={(payload) => props.runMutation(() => api.post("/enrollments/", payload), "Application created.").then((ok) => { if (ok) setEditor(null); return ok; })} />}
  </main>;
}

function FormationEditor({ item, categories, tags, busy, onClose, onSave }: {
  item?: Formation; categories: Category[]; tags: Tag[]; busy: boolean; onClose: () => void; onSave: (payload: FormData) => Promise<boolean>;
}) {
  const [form, setForm] = useState({ title: item?.title || "", slug: item?.slug || "", short_description: item?.short_description || "", description: item?.description || "", video_url: item?.video_url || "", level: item?.level || "BEGINNER", duration_hours: String(item?.duration_hours || 1), duration_weeks: item?.duration_weeks ? String(item.duration_weeks) : "", price: item?.price || "0", is_published: item?.is_published || false });
  const [categoryIds, setCategoryIds] = useState<number[]>(item?.categories.map((entry) => entry.id) || []);
  const [tagIds, setTagIds] = useState<number[]>(item?.tags.map((entry) => entry.id) || []);
  const [image, setImage] = useState<File | null>(null);
  const change = (key: keyof typeof form, value: string | boolean) => setForm((current) => ({ ...current, [key]: value }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const data = new FormData();
    Object.entries(form).forEach(([key, value]) => data.append(key, String(value)));
    if (image) data.append("image", image);
    categoryIds.forEach((id) => data.append("category_ids", String(id)));
    tagIds.forEach((id) => data.append("tag_ids", String(id)));
    await onSave(data);
  };
  return <ModalShell title={item ? "Edit formation" : "Create formation"} onClose={onClose} wide><form className="form-stack" onSubmit={submit}><div className="form-two"><label className="form-field"><span>Title</span><input required value={form.title} onChange={(event) => { change("title", event.target.value); if (!item) change("slug", slugify(event.target.value)); }} /></label><label className="form-field"><span>URL slug</span><input required value={form.slug} onChange={(event) => change("slug", event.target.value)} /></label></div><label className="form-field"><span>Short description</span><input maxLength={300} value={form.short_description} onChange={(event) => change("short_description", event.target.value)} /></label><label className="form-field"><span>Full description</span><textarea required rows={5} value={form.description} onChange={(event) => change("description", event.target.value)} /></label><div className="form-two"><label className="form-field"><span>Video URL</span><input type="url" value={form.video_url} onChange={(event) => change("video_url", event.target.value)} placeholder="https://youtube.com/..." /></label><label className="form-field"><span>Formation image</span><input type="file" accept="image/*" onChange={(event) => setImage(event.target.files?.[0] || null)} />{item?.image && <small>Current image is kept unless a new one is uploaded.</small>}</label></div><div className="form-three"><label className="form-field"><span>Level</span><select value={form.level} onChange={(event) => change("level", event.target.value)}>{LEVELS.map((level) => <option value={level.value} key={level.value}>{level.label}</option>)}</select></label><label className="form-field"><span>Hours</span><input type="number" min="1" required value={form.duration_hours} onChange={(event) => change("duration_hours", event.target.value)} /></label><label className="form-field"><span>Weeks (optional)</span><input type="number" min="1" value={form.duration_weeks} onChange={(event) => change("duration_weeks", event.target.value)} /></label></div><div className="form-two"><label className="form-field"><span>Price (DZD)</span><input type="number" min="0" step="0.01" required value={form.price} onChange={(event) => change("price", event.target.value)} /></label><label className="check-field"><input type="checkbox" checked={form.is_published} onChange={(event) => change("is_published", event.target.checked)} /><span>Publish this formation in the public catalogue</span></label></div><div className="choice-group"><span>Categories</span><div className="choice-list">{categories.map((category) => <label key={category.id}><input type="checkbox" checked={categoryIds.includes(category.id)} onChange={(event) => setCategoryIds((current) => event.target.checked ? [...current, category.id] : current.filter((id) => id !== category.id))} />{category.name}</label>)}</div></div><div className="choice-group"><span>Tags</span><div className="choice-list">{tags.map((tag) => <label key={tag.id}><input type="checkbox" checked={tagIds.includes(tag.id)} onChange={(event) => setTagIds((current) => event.target.checked ? [...current, tag.id] : current.filter((id) => id !== tag.id))} />{tag.name}</label>)}</div></div><div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button className="button button-dark" disabled={busy}>{busy ? "Saving…" : item ? "Save changes" : "Create formation"}</button></div></form></ModalShell>;
}

function ProgramEditor({ item, formations, busy, onClose, onSave }: {
  item?: Program; formations: Formation[]; busy: boolean; onClose: () => void; onSave: (payload: FormData) => Promise<boolean>;
}) {
  const [form, setForm] = useState({ title: item?.title || "", slug: item?.slug || "", description: item?.description || "", price: item?.price || "0", is_published: item?.is_published || false });
  const [formationIds, setFormationIds] = useState<number[]>(item?.formations.map((entry) => entry.id) || []);
  const [image, setImage] = useState<File | null>(null);
  const submit = async (event: FormEvent) => { event.preventDefault(); const data = new FormData(); Object.entries(form).forEach(([key, value]) => data.append(key, String(value))); if (image) data.append("image", image); formationIds.forEach((id) => data.append("formation_ids", String(id))); await onSave(data); };
  return <ModalShell title={item ? "Edit program" : "Create program"} onClose={onClose} wide><form className="form-stack" onSubmit={submit}><div className="form-two"><label className="form-field"><span>Program title</span><input required value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value, slug: item ? current.slug : slugify(event.target.value) }))} /></label><label className="form-field"><span>URL slug</span><input required value={form.slug} onChange={(event) => setForm((current) => ({ ...current, slug: event.target.value }))} /></label></div><label className="form-field"><span>Description</span><textarea rows={4} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} /></label><div className="form-two"><label className="form-field"><span>Program price (DZD)</span><input type="number" min="0" step="0.01" required value={form.price} onChange={(event) => setForm((current) => ({ ...current, price: event.target.value }))} /></label><label className="form-field"><span>Program image</span><input type="file" accept="image/*" onChange={(event) => setImage(event.target.files?.[0] || null)} /></label></div><div className="choice-group"><span>Formations in this program · select in the order you want them displayed</span><div className="choice-list vertical">{formations.map((formation) => <label key={formation.id}><input type="checkbox" checked={formationIds.includes(formation.id)} onChange={(event) => setFormationIds((current) => event.target.checked ? [...current, formation.id] : current.filter((id) => id !== formation.id))} />{formation.title}</label>)}</div></div><label className="check-field"><input type="checkbox" checked={form.is_published} onChange={(event) => setForm((current) => ({ ...current, is_published: event.target.checked }))} /><span>Publish this program</span></label><div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button className="button button-dark" disabled={busy}>{busy ? "Saving…" : item ? "Save changes" : "Create program"}</button></div></form></ModalShell>;
}

function SeasonEditor({ item, formations, programs, busy, onClose, onSave }: {
  item?: Season; formations: Formation[]; programs: Program[]; busy: boolean; onClose: () => void; onSave: (payload: Record<string, unknown>) => Promise<boolean>;
}) {
  const [targetType, setTargetType] = useState(item?.program ? "program" : "formation");
  const [form, setForm] = useState({ name: item?.name || "", formation: item?.formation ? String(item.formation) : "", program: item?.program ? String(item.program) : "", starts_on: item?.starts_on || "", ends_on: item?.ends_on || "", capacity: String(item?.capacity || 12), price_override: item?.price_override || "", status: item?.status || "DRAFT" });
  const submit = async (event: FormEvent) => { event.preventDefault(); await onSave({ name: form.name, formation: targetType === "formation" ? Number(form.formation) : null, program: targetType === "program" ? Number(form.program) : null, starts_on: form.starts_on, ends_on: form.ends_on, capacity: Number(form.capacity), price_override: form.price_override || null, status: form.status }); };
  return <ModalShell title={item ? "Edit season" : "Create season"} onClose={onClose}><form className="form-stack" onSubmit={submit}><label className="form-field"><span>Season name</span><input required value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} placeholder="December 2026 · Arduino" /></label><div className="segmented"><button type="button" className={targetType === "formation" ? "selected" : ""} onClick={() => setTargetType("formation")}>Formation</button><button type="button" className={targetType === "program" ? "selected" : ""} onClick={() => setTargetType("program")}>Program</button></div>{targetType === "formation" ? <label className="form-field"><span>Formation</span><select required value={form.formation} onChange={(event) => setForm((current) => ({ ...current, formation: event.target.value }))}><option value="">Select a formation</option>{formations.map((formation) => <option value={formation.id} key={formation.id}>{formation.title}</option>)}</select></label> : <label className="form-field"><span>Program</span><select required value={form.program} onChange={(event) => setForm((current) => ({ ...current, program: event.target.value }))}><option value="">Select a program</option>{programs.map((program) => <option value={program.id} key={program.id}>{program.title}</option>)}</select></label>}<div className="form-two"><label className="form-field"><span>Start date</span><input type="date" required value={form.starts_on} onChange={(event) => setForm((current) => ({ ...current, starts_on: event.target.value }))} /></label><label className="form-field"><span>End date</span><input type="date" required value={form.ends_on} onChange={(event) => setForm((current) => ({ ...current, ends_on: event.target.value }))} /></label></div><div className="form-two"><label className="form-field"><span>Student capacity</span><input type="number" min="1" required value={form.capacity} onChange={(event) => setForm((current) => ({ ...current, capacity: event.target.value }))} /></label><label className="form-field"><span>Price override (optional)</span><input type="number" min="0" step="0.01" value={form.price_override} onChange={(event) => setForm((current) => ({ ...current, price_override: event.target.value }))} placeholder="Use standard price" /></label></div><label className="form-field"><span>Registration status</span><select
  value={form.status}
  onChange={(event) =>
    setForm((current) => ({
      ...current,
      status: event.target.value as typeof current.status,
    }))
  }
><option value="DRAFT">Draft</option><option value="OPEN">Open for applications</option><option value="CANCELLED">Cancelled</option>{!["DRAFT", "OPEN", "CANCELLED"].includes(form.status) && <option value={form.status}>{STATUS_LABELS[form.status] || form.status}</option>}</select></label><div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button className="button button-dark" disabled={busy}>{busy ? "Saving…" : item ? "Save season" : "Create season"}</button></div></form></ModalShell>;
}

function StudentEditor({ item, busy, onClose, onSave }: { item?: StudentProfile; busy: boolean; onClose: () => void; onSave: (payload: Record<string, string>) => Promise<boolean> }) {
  const [form, setForm] = useState({ username: item?.username || "", email: item?.email || "", first_name: item?.first_name || "", last_name: item?.last_name || "", phone_number: item?.phone_number || "", password: "" });
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const payload = item
      ? { email: form.email, first_name: form.first_name, last_name: form.last_name, phone_number: form.phone_number }
      : form;
    await onSave(payload);
  };
  return <ModalShell title={item ? "Edit student details" : "Create student account"} onClose={onClose}><form className="form-stack" onSubmit={submit}><div className="form-two"><label className="form-field"><span>First name</span><input required value={form.first_name} onChange={(event) => setForm((current) => ({ ...current, first_name: event.target.value }))} /></label><label className="form-field"><span>Last name</span><input required value={form.last_name} onChange={(event) => setForm((current) => ({ ...current, last_name: event.target.value }))} /></label></div><label className="form-field"><span>Email</span><input required type="email" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} /></label><label className="form-field"><span>Phone number</span><input required type="tel" value={form.phone_number} onChange={(event) => setForm((current) => ({ ...current, phone_number: event.target.value }))} /></label>{!item && <><label className="form-field"><span>Username</span><input required value={form.username} onChange={(event) => setForm((current) => ({ ...current, username: event.target.value }))} /></label><label className="form-field"><span>Temporary password</span><input required type="password" value={form.password} onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))} /></label></>}<div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button className="button button-dark" disabled={busy}>{busy ? "Saving…" : item ? "Save student" : "Create student"}</button></div></form></ModalShell>;
}

function SessionEditor({ seasons, busy, onClose, onSave }: { seasons: Season[]; busy: boolean; onClose: () => void; onSave: (payload: Record<string, unknown>) => Promise<boolean> }) {
  const [form, setForm] = useState({ season: "", session_number: "1", date: "", starts_at: "", ends_at: "", topic: "", notes: "" });
  const submit = async (event: FormEvent) => { event.preventDefault(); await onSave({ ...form, season: Number(form.season), session_number: Number(form.session_number), starts_at: form.starts_at || null, ends_at: form.ends_at || null }); };
  return <ModalShell title="Add class session" onClose={onClose}><form className="form-stack" onSubmit={submit}><label className="form-field"><span>Started season</span><select required value={form.season} onChange={(event) => setForm((current) => ({ ...current, season: event.target.value }))}><option value="">Select season</option>{seasons.map((season) => <option key={season.id} value={season.id}>{season.name}</option>)}</select></label><div className="form-two"><label className="form-field"><span>Session number</span><input type="number" min="1" required value={form.session_number} onChange={(event) => setForm((current) => ({ ...current, session_number: event.target.value }))} /></label><label className="form-field"><span>Date</span><input type="date" required value={form.date} onChange={(event) => setForm((current) => ({ ...current, date: event.target.value }))} /></label></div><div className="form-two"><label className="form-field"><span>Starts at</span><input type="time" value={form.starts_at} onChange={(event) => setForm((current) => ({ ...current, starts_at: event.target.value }))} /></label><label className="form-field"><span>Ends at</span><input type="time" value={form.ends_at} onChange={(event) => setForm((current) => ({ ...current, ends_at: event.target.value }))} /></label></div><label className="form-field"><span>Topic</span><input value={form.topic} onChange={(event) => setForm((current) => ({ ...current, topic: event.target.value }))} /></label><label className="form-field"><span>Notes</span><textarea rows={3} value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} /></label><div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button className="button button-dark" disabled={busy || !seasons.length}>{busy ? "Saving…" : "Create session"}</button></div>{!seasons.length && <p className="form-hint">A season must be started before class sessions can be added.</p>}</form></ModalShell>;
}

function EnrollmentEditor({ students, seasons, busy, onClose, onSave }: { students: StudentProfile[]; seasons: Season[]; busy: boolean; onClose: () => void; onSave: (payload: Record<string, number>) => Promise<boolean> }) {
  const [studentId, setStudentId] = useState("");
  const [seasonId, setSeasonId] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    await onSave({ student_id: Number(studentId), season: Number(seasonId) });
  };
  return <ModalShell title="Create application" onClose={onClose}><form className="form-stack" onSubmit={submit}><p className="form-hint">Use this when a student contacts the school directly and a worker needs to register their application.</p><label className="form-field"><span>Student</span><select required value={studentId} onChange={(event) => setStudentId(event.target.value)}><option value="">Select student</option>{students.map((student) => <option key={student.id} value={student.id}>{student.full_name} · {student.phone_number}</option>)}</select></label><label className="form-field"><span>Open season</span><select required value={seasonId} onChange={(event) => setSeasonId(event.target.value)}><option value="">Select season</option>{seasons.map((season) => <option key={season.id} value={season.id}>{season.name} · {season.target_title}</option>)}</select></label><div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button className="button button-dark" disabled={busy || !students.length || !seasons.length}>{busy ? "Creating…" : "Create application"}</button></div>{(!students.length || !seasons.length) && <p className="form-hint">You need at least one student and one open season to create an application.</p>}</form></ModalShell>;
}

function PaymentEditor({ enrollment, busy, onClose, onSave }: { enrollment: Enrollment; busy: boolean; onClose: () => void; onSave: (payload: Record<string, unknown>) => Promise<boolean> }) {
  const [form, setForm] = useState({ amount: enrollment.balance_due, method: "CASH", reference: "", note: "" });
  const submit = async (event: FormEvent) => { event.preventDefault(); await onSave({ enrollment_id: enrollment.id, ...form }); };
  return <ModalShell title="Record a payment" onClose={onClose}><div className="payment-context"><strong>{enrollment.student_name}</strong><span>{enrollment.target_title} · {enrollment.season_name}</span><div><small>Outstanding balance</small><strong>{money(enrollment.balance_due)}</strong></div></div><form className="form-stack" onSubmit={submit}><label className="form-field"><span>Amount (DZD)</span><input type="number" min="0.01" max={enrollment.balance_due} step="0.01" required value={form.amount} onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))} /></label><label className="form-field"><span>Payment method</span><select value={form.method} onChange={(event) => setForm((current) => ({ ...current, method: event.target.value }))}><option value="CASH">Cash</option><option value="BANK_TRANSFER">Bank transfer</option><option value="CARD">Card</option><option value="OTHER">Other</option></select></label><label className="form-field"><span>Reference (optional)</span><input value={form.reference} onChange={(event) => setForm((current) => ({ ...current, reference: event.target.value }))} /></label><label className="form-field"><span>Note (optional)</span><textarea rows={2} value={form.note} onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))} /></label><div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button className="button button-dark" disabled={busy}>{busy ? "Saving…" : "Record payment"}</button></div></form></ModalShell>;
}

export default App;
