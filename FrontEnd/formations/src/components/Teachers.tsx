import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { api, errorMessage } from "../lib/api";
import { localized, currentLanguage } from "../../../shared/localizer";
import type { ClassSession, Formation } from "../types/formations";

type Teacher = { id: number; name: string; email: string; phone: string; is_active: boolean };
type Report = {
  results: ClassSession[]; count: number; next: string | null; previous: string | null;
  total_hours: string; completed_classes: number;
  totals: { teacher: number; teacher__name: string; total_hours: string; class_count: number }[];
};
type Mutation = (work: () => Promise<unknown>, success: string) => Promise<boolean>;

function useTeachers() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try { setTeachers(await api.list<Teacher>("/teachers/")); setError(""); }
    catch (caught) { setError(errorMessage(caught)); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  return { teachers, error, load };
}

export function SessionTeachingForm({ session, runMutation }: { session: ClassSession; runMutation: Mutation }) {
  const { teachers, error } = useTeachers();
  const [teacher, setTeacher] = useState(String(session.teacher || ""));
  const [hours, setHours] = useState(session.hours || "");
  const [completed, setCompleted] = useState(session.is_completed);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setSaveError("");
    const saved = await runMutation(() => api.patch(`/sessions/${session.id}/`, {
      teacher: teacher ? Number(teacher) : null, hours: hours || null, is_completed: completed,
    }), "Teaching record saved.");
    if (!saved) setSaveError("Unable to save teaching record. Check the teacher, hours and class date.");
    setSaving(false);
  };
  return <form className="panel lm-record-form" onSubmit={submit}>
    <h3>Teacher & teaching hours</h3>
    <p>Record the teacher who actually taught this class. Only completed classes count towards teaching-hour totals.</p>
    {error && <p role="alert">{error}</p>}
    {saveError && <p role="alert">{saveError}</p>}
    <div className="lm-form-grid">
      <label>Teacher<select required={completed} value={teacher} onChange={e => setTeacher(e.target.value)}><option value="">Choose a teacher</option>{teachers.filter(t => t.is_active || t.id === session.teacher).map(t => <option key={t.id} value={t.id}>{t.name}{!t.is_active ? " (Archived)" : ""}</option>)}</select></label>
      <label>Teaching hours<input type="number" step="0.01" min="0.01" max="24" required={completed} value={hours} onChange={e => setHours(e.target.value)} placeholder="2.5" /></label>
    </div>
    <label className="lm-check"><input type="checkbox" checked={completed} onChange={e => setCompleted(e.target.checked)} />Class completed</label>
    <button className="btn btn-primary" disabled={saving || !!error}>{saving ? "Saving…" : "Save teaching record"}</button>
  </form>;
}

export function FormationTeachers({ formations, runMutation }: { formations: Formation[]; runMutation: Mutation }) {
  const { teachers, error } = useTeachers();
  const [saving, setSaving] = useState<number | null>(null);
  return <details className="panel lm-record-form"><summary>Responsible teachers</summary>
    <p>Assign a responsible teacher to each formation. The actual teacher is recorded separately for every class.</p>
    {error && <p role="alert">{error}</p>}
    <div className="lm-form-grid">{formations.map(f => <label key={f.id}><span data-no-translate>{localized(f, "title")}</span><select disabled={saving !== null || !!error} value={f.teacher || ""} onChange={async e => {
      const teacher = e.target.value;
      setSaving(f.id);
      await runMutation(() => api.patch(`/catalog/${f.slug}/`, { teacher: teacher ? Number(teacher) : null }), "Responsible teacher updated.");
      setSaving(null);
    }}><option value="">Not assigned</option>{teachers.filter(t => t.is_active || t.id === f.teacher).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>)}</div>
  </details>;
}

export default function Teachers() {
  const { teachers, error: directoryError, load } = useTeachers();
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [form, setForm] = useState({ name: "", email: "", phone: "", is_active: true });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [teacher, setTeacher] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [revision, setRevision] = useState(0);
  const [session, setSession] = useState<ClassSession | null>(null);
  useEffect(() => {
    let active = true;
    setLoading(true);
    void api.get<Report>("/teachers/hours/", { teacher, from, to, page }).then(data => {
      if (active) { setReport(data); setError(""); }
    }).catch(caught => { if (active) { setReport(null); setError(errorMessage(caught)); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [teacher, from, to, page, revision]);
  const save = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      if (editing) await api.patch(`/teachers/${editing.id}/`, form);
      else await api.post("/teachers/", form);
      setEditing(null); setForm({ name: "", email: "", phone: "", is_active: true });
      await load(); setRevision(v => v + 1); setNotice("Teacher saved.");
    } catch (caught) { setError(errorMessage(caught)); } finally { setBusy(false); }
  };
  const number = (value: string | number) => new Intl.NumberFormat(currentLanguage(), { maximumFractionDigits: 2 }).format(Number(value));
  return <section>
    <div className="staff-page-heading"><div><h1>Teachers & hours</h1><p>Manage teachers and review completed teaching hours before preparing payments.</p></div></div>
    {(error || directoryError) && <p className="notice error" role="alert">{error || directoryError}</p>}
    {notice && <p role="status">{notice}</p>}
    <details className="panel lm-record-form" open={editing ? true : undefined}><summary>Teacher directory</summary>
      <div className="lm-table-scroll"><table><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Status</th><th>Actions</th></tr></thead><tbody>{teachers.map(t => <tr key={t.id}><td data-no-translate>{t.name}</td><td data-no-translate>{t.email || "—"}</td><td data-no-translate>{t.phone || "—"}</td><td>{t.is_active ? "Active" : "Archived"}</td><td><button className="outline-btn" onClick={() => { setEditing(t); setForm({ name: t.name, email: t.email, phone: t.phone, is_active: t.is_active }); }}>Edit</button></td></tr>)}</tbody></table></div>
      <form className="lm-record-form" onSubmit={save}><h3>{editing ? "Edit teacher" : "Add teacher"}</h3><div className="lm-form-grid">
        <label>Name<input required maxLength={180} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
        <label>Email<input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label>
        <label>Phone<input maxLength={30} value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></label>
        <label className="lm-check"><input type="checkbox" checked={form.is_active} onChange={e => setForm({ ...form, is_active: e.target.checked })} />Active</label>
      </div><div className="lm-inline-actions"><button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save teacher"}</button>{editing && <button type="button" className="outline-btn" onClick={() => { setEditing(null); setForm({ name: "", email: "", phone: "", is_active: true }); }}>Cancel</button>}</div></form>
    </details>
    <section className="panel lm-record-form"><h2>Teaching-hour report</h2>
      <div className="lm-form-grid"><label>Teacher<select value={teacher} onChange={e => { setTeacher(e.target.value); setPage(1); }}><option value="">All teachers</option>{teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label><label>From<input type="date" value={from} onChange={e => { setFrom(e.target.value); setPage(1); }} /></label><label>To<input type="date" min={from || undefined} value={to} onChange={e => { setTo(e.target.value); setPage(1); }} /></label></div>
      {loading ? <p role="status">Loading report…</p> : report && <>
        <p><strong>{number(report.total_hours)}</strong> <span>completed teaching hours</span> · {report.completed_classes} <span>completed classes</span></p>
        <div className="lm-table-scroll"><table><thead><tr><th>Teacher</th><th>Completed classes</th><th>Total hours</th></tr></thead><tbody>{report.totals.map(row => <tr key={row.teacher}><td data-no-translate>{row.teacher__name}</td><td>{row.class_count}</td><td>{number(row.total_hours)}</td></tr>)}</tbody></table></div>
        {!report.results.length && <p>No classes in this period.</p>}
        <div className="lm-table-scroll"><table><thead><tr><th>Date</th><th>Formation / program</th><th>Season</th><th>Class session</th><th>Teacher</th><th>Hours</th><th>Status</th><th>Actions</th></tr></thead><tbody>{report.results.map(row => <tr key={row.id}><td>{new Intl.DateTimeFormat(currentLanguage()).format(new Date(`${row.date}T12:00:00`))}</td><td data-no-translate>{row.target_title}</td><td data-no-translate>{row.season_name}</td><td>{row.session_number} <span data-no-translate>{row.topic}</span></td><td data-no-translate>{row.teacher_name || "—"}</td><td>{row.hours ? number(row.hours) : "—"}</td><td>{row.is_completed ? "Completed" : "Not completed"}</td><td><button className="outline-btn" onClick={() => setSession(row)}>Edit</button></td></tr>)}</tbody></table></div>
        <div className="lm-inline-actions"><button className="outline-btn" disabled={!report.previous} onClick={() => setPage(v => v - 1)}>Previous</button><span>{page} · {report.count} <span>classes</span></span><button className="outline-btn" disabled={!report.next} onClick={() => setPage(v => v + 1)}>Next</button></div>
      </>}
    </section>
    {session && <div className="modal-backdrop"><section className="modal-card" role="dialog" aria-modal="true" aria-label="Edit teaching record"><button className="outline-btn" onClick={() => setSession(null)}>Close</button><SessionTeachingForm key={session.id} session={session} runMutation={async (work, message) => {
      try { await work(); setNotice(message); setSession(null); setRevision(v => v + 1); return true; }
      catch (caught) { setError(errorMessage(caught)); return false; }
    }} /></section></div>}
  </section>;
}
