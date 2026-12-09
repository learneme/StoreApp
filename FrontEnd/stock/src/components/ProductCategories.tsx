import { useMemo, useState, type FormEvent } from "react";
import { stockApi } from "../lib/api";
import { localized, translate } from "../../../shared/localizer";
import type { ProductCategory } from "../types/stock";

export default function ProductCategories({
  categories,
  refresh,
}: {
  categories: ProductCategory[];
  refresh: () => Promise<void>;
}) {
  const [open, setOpen] = useState(!categories.length);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<ProductCategory | null>(null);
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return categories;
    return categories.filter((category) =>
      `${category.name} ${category.name_ar ?? ""}`.toLowerCase().includes(term)
    );
  }, [categories, search]);

  const clear = () => {
    setEditing(null);
    setName("");
    setNameAr("");
  };

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await stockApi.saveCategory(
        { name: name.trim(), name_ar: nameAr.trim() },
        editing?.id
      );
      await refresh();
      clear();
      setNotice(editing ? "Category updated." : "Category added.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save this category.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(category: ProductCategory) {
    const message = category.product_count
      ? `Delete “${localized(category, "name")}”? ${category.product_count} product(s) will become uncategorised.`
      : `Delete “${localized(category, "name")}”?`;
    if (!window.confirm(message)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await stockApi.deleteCategory(category.id);
      await refresh();
      if (editing?.id === category.id) clear();
      setNotice("Category deleted.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to delete this category.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel lm-record-form">
      <div className="category-manager-head">
        <button className="button button-secondary" aria-expanded={open} onClick={() => setOpen(!open)}>
          Manage product categories
        </button>
        <small>Categories describe what a product is. Block and subblock describe where it is stored.</small>
      </div>
      {open && <>
        <p>Group products by type (for example Sensors or Tools). A category is separate from the storage location.</p>
        {error && <p role="alert" className="error-banner">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <label className="field" style={{ maxWidth: 320 }}>
          <span>Search categories</span>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Type to filter the list..."
          />
        </label>
        <div className="category-manager-list">
          {visible.map((category) => (
            <div key={category.id}>
              <span>{localized(category, "name")}</span>
              <small>{category.product_count} product{category.product_count === 1 ? "" : "s"}</small>
              <button
                type="button"
                className="button button-secondary"
                disabled={busy}
                onClick={() => {
                  setEditing(category);
                  setName(category.name);
                  setNameAr(category.name_ar || "");
                }}
              >
                Edit
              </button>
              <button
                type="button"
                className="button button-secondary"
                disabled={busy}
                onClick={() => void remove(category)}
              >
                {translate("Delete")}
              </button>
            </div>
          ))}
          {!visible.length && <p className="muted">{search ? "No categories match your search." : "No product categories yet."}</p>}
        </div>
        <form className="lm-record-form" onSubmit={save}>
          <h3>{editing ? "Edit product category" : "Add product category"}</h3>
          <div className="lm-form-grid">
            <label>
              Name
              <input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
            </label>
            <label>
              Arabic name (optional)
              <input dir="rtl" maxLength={100} value={nameAr} onChange={(event) => setNameAr(event.target.value)} />
            </label>
          </div>
          <div className="lm-inline-actions">
            <button className="button button-primary" disabled={busy}>
              {busy ? "Saving…" : editing ? "Save changes" : "Add category"}
            </button>
            {editing && <button className="button button-secondary" type="button" onClick={clear}>Cancel</button>}
          </div>
        </form>
      </>}
    </section>
  );
}
