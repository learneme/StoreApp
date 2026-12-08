import { useState } from "react";
import { managementApi } from "../lib/api";
import { translate } from "../../../shared/localizer";
import type { Group, Worker } from "../types/management";

export default function Groups({ groups, workers, onChange }: { groups: Group[]; workers: Worker[]; onChange: (groups: Group[]) => void }) {
  const [editing, setEditing] = useState<Group | null>(null);
  const [name, setName] = useState("");
  const [members, setMembers] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const reset = () => { setEditing(null); setName(""); setMembers([]); };
  return <details className="lm-record-form"><summary>Manage groups</summary>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    <div className="lm-table-scroll"><table><tbody>{groups.map(group => <tr key={group.id}><td data-no-translate>{group.name}</td><td><div className="lm-inline-actions">
      <button className="button button-quiet" disabled={busy} onClick={() => { setEditing(group); setName(group.name); setMembers(group.member_ids); }}>Edit</button>
      <button className="button button-quiet" disabled={busy} onClick={async () => {
        if (!window.confirm(translate("Delete group?"))) return;
        setBusy(true); setError(""); setNotice("");
        try { await managementApi.deleteGroup(group.id); onChange(groups.filter(item => item.id !== group.id)); reset(); setNotice("Group deleted."); }
        catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to save group."); }
        finally { setBusy(false); }
      }}>Delete</button>
    </div></td></tr>)}</tbody></table></div>
    <form onSubmit={async event => {
      event.preventDefault(); setBusy(true); setError(""); setNotice("");
      try {
        const group = await managementApi.saveGroup({ name, member_ids: members }, editing?.id);
        onChange([...groups.filter(item => item.id !== group.id), group].sort((a, b) => a.name.localeCompare(b.name)));
        reset(); setNotice("Group saved.");
      } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to save group."); }
      finally { setBusy(false); }
    }}>
      <div className="lm-form-grid"><label>Group name<input required maxLength={150} value={name} onChange={e => setName(e.target.value)} /></label></div>
      <fieldset><legend>Members</legend>{workers.map(worker => <label className="lm-check" key={worker.id}><input type="checkbox" checked={members.includes(worker.id)} onChange={e => setMembers(e.target.checked ? [...members, worker.id] : members.filter(id => id !== worker.id))} /><span data-no-translate>{worker.display_name}</span></label>)}</fieldset>
      <div className="lm-inline-actions"><button className="button button-primary" disabled={busy}>{editing ? "Save changes" : "Create group"}</button>{editing && <button type="button" className="button button-quiet" onClick={reset}>Cancel</button>}</div>
    </form>
  </details>;
}
