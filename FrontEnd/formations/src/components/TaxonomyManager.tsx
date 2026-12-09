import { useMemo, useState } from "react";
import { api } from "../lib/api";
import { localized, translate } from "../../../shared/localizer";
import type { Category, Tag } from "../types/formations";

export default function TaxonomyManager({ kind, items, runMutation }: {
  kind: "categories" | "tags"; items: (Category | Tag)[];
  runMutation: (work: () => Promise<unknown>, success: string) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState<Category | Tag | null>(null);
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return items;
    return items.filter((item) =>
      `${item.name} ${item.name_ar ?? ""}`.toLowerCase().includes(term)
    );
  }, [items, search]);
  const reset = () => { setEditing(null); setName(""); setNameAr(""); };
  return <section>
    <h3>{kind === "categories" ? "Categories" : "Tags"}</h3>
    <label>Search {kind}
      <input
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder={`Type to filter ${kind}...`}
      />
    </label>
    <div className="lm-table-scroll"><table><tbody>{visible.map(item => <tr key={item.id}>
      <td data-no-translate>{localized(item, "name")}</td>
      <td><div className="lm-inline-actions">
        <button disabled={busy} className="outline-btn" onClick={() => { setEditing(item); setName(item.name); setNameAr(item.name_ar || ""); }}>Edit</button>
        <button disabled={busy} className="outline-btn" onClick={async () => {
          if (!window.confirm(translate("Delete this category or tag? It will be removed from linked formations."))) return;
          setBusy(true);
          if (await runMutation(() => api.delete(`/${kind}/${item.slug}/`), "Category or tag deleted.")) reset();
          setBusy(false);
        }}>Delete</button>
      </div></td>
    </tr>)}</tbody></table></div>
    {!visible.length && <p className="muted">{search ? `No ${kind} match your search.` : `No ${kind} yet.`}</p>}
    <form onSubmit={async event => {
      event.preventDefault(); setBusy(true);
      const payload = { name: name.trim(), name_ar: nameAr.trim() };
      const saved = await runMutation(() => editing
        ? api.patch(`/${kind}/${editing.slug}/`, payload)
        : api.post(`/${kind}/`, payload), kind === "categories" ? "Category saved." : "Tag saved.");
      if (saved) reset();
      setBusy(false);
    }}>
      <div className="lm-form-grid">
        <label>Name<input required maxLength={kind === "tags" ? 60 : 100} value={name} onChange={e => setName(e.target.value)} /></label>
        <label>Arabic name (optional)<input dir="rtl" maxLength={kind === "tags" ? 60 : 100} value={nameAr} onChange={e => setNameAr(e.target.value)} /></label>
      </div>
      <div className="lm-inline-actions"><button disabled={busy} className="btn btn-primary">{editing ? "Save changes" : kind === "categories" ? "Add category" : "Add tag"}</button>
        {editing && <button type="button" className="outline-btn" onClick={reset}>Cancel</button>}</div>
    </form>
  </section>;
}
