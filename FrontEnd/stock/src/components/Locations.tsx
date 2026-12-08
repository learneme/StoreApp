import { useState } from "react";
import type { FormEvent } from "react";
import { stockApi } from "../lib/api";
import { localized, translate } from "../../../shared/localizer";
import type { Block, SubBlock } from "../types/stock";

export default function Locations({ blocks, subblocks, refresh }: { blocks: Block[]; subblocks: SubBlock[]; refresh: () => Promise<void> }) {
  const [open, setOpen] = useState(!blocks.length);
  const [kind, setKind] = useState<"blocks" | "subblocks">("blocks");
  const [id, setId] = useState<number | undefined>();
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [block, setBlock] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const clear = () => { setId(undefined); setName(""); setNameAr(""); };
  const save = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      await stockApi.saveLocation(kind, { name: name.trim(), name_ar: nameAr.trim(), ...(kind === "subblocks" ? { block: Number(block) } : {}) }, id);
      await refresh(); clear(); setNotice("Location saved.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to save location."); }
    finally { setBusy(false); }
  };
  const remove = async (path: "blocks" | "subblocks", item: Block | SubBlock) => {
    if (!window.confirm(`${translate("Delete location?")} ${localized(item, "name")}`)) return;
    setBusy(true); setError(""); setNotice("");
    try { await stockApi.deleteLocation(path, item.id); await refresh(); clear(); setNotice("Location deleted."); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to delete location."); }
    finally { setBusy(false); }
  };
  return <section className="panel lm-record-form">
    <button className="button button-secondary" aria-expanded={open} onClick={() => setOpen(!open)}>Manage blocks & subblocks</button>
    {open && <>
      <p>Create storage locations here, then select them when adding a product.</p>
      {error && <p role="alert" className="error-banner">{error}</p>}{notice && <p role="status">{notice}</p>}
      <div className="lm-table-scroll"><table><thead><tr><th>Block</th><th>Subblocks</th><th>Actions</th></tr></thead><tbody>{blocks.map(b => <tr key={b.id}><td data-no-translate>{localized(b, "name")}</td><td>{subblocks.filter(s => s.block === b.id).map(s => <div className="lm-inline-actions" key={s.id}><span data-no-translate>{localized(s, "name")}</span><button type="button" className="button button-secondary" disabled={busy} onClick={() => { setKind("subblocks"); setId(s.id); setBlock(String(s.block)); setName(s.name); setNameAr(s.name_ar || ""); }}>Edit</button><button className="button button-secondary" disabled={busy} onClick={() => void remove("subblocks", s)}>Delete</button></div>)}</td><td><div className="lm-inline-actions"><button className="button button-secondary" disabled={busy} onClick={() => { setKind("blocks"); setId(b.id); setName(b.name); setNameAr(b.name_ar || ""); }}>Edit block</button><button className="button button-secondary" disabled={busy} onClick={() => { clear(); setKind("subblocks"); setBlock(String(b.id)); }}>Add subblock</button><button className="button button-secondary" disabled={busy} onClick={() => void remove("blocks", b)}>Delete block</button></div></td></tr>)}</tbody></table></div>
      <form className="lm-record-form" onSubmit={save}>
        <h3>{id ? "Edit location" : "Add location"}</h3>
        <div className="lm-form-grid">
          <label>Location type<select value={kind} onChange={e => { setKind(e.target.value as typeof kind); clear(); }}><option value="blocks">Block</option><option value="subblocks">Subblock</option></select></label>
          {kind === "subblocks" && <label>Parent block<select required value={block} onChange={e => setBlock(e.target.value)}><option value="">Choose a block</option>{blocks.map(b => <option key={b.id} value={b.id}>{localized(b, "name")}</option>)}</select></label>}
          <label>Name<input required maxLength={50} value={name} onChange={e => setName(e.target.value)} /></label>
          <label>Arabic name (optional)<input dir="rtl" maxLength={50} value={nameAr} onChange={e => setNameAr(e.target.value)} /></label>
        </div>
        <div className="lm-inline-actions"><button className="button button-primary" disabled={busy || (kind === "subblocks" && !blocks.length)}>{busy ? "Saving…" : "Save location"}</button>{id && <button className="button button-secondary" type="button" onClick={clear}>Cancel</button>}</div>
        {kind === "subblocks" && !blocks.length && <p>Create a block first.</p>}
      </form>
    </>}
  </section>;
}
