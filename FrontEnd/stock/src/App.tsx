import { useCallback, useEffect, useState } from "react";
import ProductFormModal from "./components/ProductFormModal";
import { LanguageSwitcher, useI18n } from "./lib/i18n";
import { currentLanguage, localized } from "../../shared/localizer";
import { imageUrl, stockApi } from "./lib/api";
import type { ApiPage, Block, Product, SubBlock } from "./types/stock";
import logo from "./assets/learn-me-logo.png";
import "./App.css";

const homeHref = import.meta.env.DEV ? 'http://127.0.0.1:5175/' : '/stock/';

const contacts = {
  phone: '0540 17 50 75',
  email: 'Learn.me.schooldz@gmail.com',
  telegram: 'https://t.me/learnmeschool',
  tiktok: 'https://www.tiktok.com/@learn_me_dz',
  instagram: 'https://www.instagram.com/learn_me_dz',
}

function formatPrice(value: string | number): string {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return String(value);
  const arabic = currentLanguage() === "ar";
  return new Intl.NumberFormat(arabic ? "ar-DZ" : "en-DZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount) + (arabic ? " د.ج" : " DZD");
}

function initials(value: string): string {
  return value.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
}

function App() {
  const { lang } = useI18n();
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [subblocks, setSubblocks] = useState<SubBlock[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [nextPage, setNextPage] = useState<string | null>(null);
  const [selectedBlock, setSelectedBlock] = useState<number | null>(null);
  const [selectedSubblock, setSelectedSubblock] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [saving, setSaving] = useState(false);
  const [directoryError, setDirectoryError] = useState("");
  const [productError, setProductError] = useState("");
  const [notice, setNotice] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const selectedBlockData = blocks.find((block) => block.id === selectedBlock) ?? null;
  const selectedSubblockData = subblocks.find((item) => item.id === selectedSubblock) ?? null;
  

  const loadDirectory = useCallback(async () => {
    setDirectoryError("");
    try {
      const [blockPage, subblockPage] = await Promise.all([
        stockApi.getList<Block>("/blocks/"),
        stockApi.getList<SubBlock>("/subblocks/"),
      ]);
      setBlocks(blockPage.items);
      setSubblocks(subblockPage.items);
    } catch (error) {
      setDirectoryError(error instanceof Error ? error.message : "Could not load stock locations.");
    }
  }, []);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setProductError("");
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (selectedBlock !== null) params.set("block", String(selectedBlock));
      if (selectedSubblock !== null) params.set("subblock", String(selectedSubblock));
      params.set("ordering", "name");

      try {
        const query = params.toString();
        const page = await stockApi.getList<Product>(`/products/${query ? `?${query}` : ""}`, controller.signal);
        setProducts(page.items);
        setTotalProducts(page.count);
        setNextPage(page.next);
      } catch (error) {
        if (!controller.signal.aborted) {
          setProductError(error instanceof Error ? error.message : "Could not load products.");
          setProducts([]);
          setTotalProducts(0);
          setNextPage(null);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, search.trim() ? 300 : 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [search, selectedBlock, selectedSubblock]);

  const lowStockCount = products.filter((product) => product.quantity > 0 && product.quantity <= 5).length;
  const outOfStockCount = products.filter((product) => product.quantity === 0).length;

  function chooseBlock(blockId: number | null) {
    // Clicking the selected block again collapses it and clears the filter.
    const next = blockId !== null && selectedBlock === blockId ? null : blockId;
    setSelectedBlock(next);
    setSelectedSubblock(null);
  }

  function startCreate() {
    setEditingProduct(null);
    setModalOpen(true);
  }

  function startEdit(product: Product) {
    setEditingProduct(product);
    setModalOpen(true);
  }

  async function saveProduct(formData: FormData) {
    setSaving(true);
    try {
      if (editingProduct) {
        await stockApi.updateProduct(editingProduct.id, formData);
        setNotice("Product details updated.");
      } else {
        await stockApi.createProduct(formData);
        setNotice("Product created successfully.");
      }
      setModalOpen(false);
      setEditingProduct(null);
      await refreshProducts();
      window.setTimeout(() => setNotice(""), 3500);
    } finally {
      setSaving(false);
    }
  }

  async function refreshProducts() {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (selectedBlock !== null) params.set("block", String(selectedBlock));
    if (selectedSubblock !== null) params.set("subblock", String(selectedSubblock));
    params.set("ordering", "name");
    const query = params.toString();
    const page = await stockApi.getList<Product>(`/products/${query ? `?${query}` : ""}`);
    setProducts(page.items);
    setTotalProducts(page.count);
    setNextPage(page.next);
  }

  async function deleteProduct(product: Product) {
    const confirmed = window.confirm(
      `Delete “${localized(product, "name", lang)}” (${product.reference})? Products with stock history may not be deletable.`
    );
    if (!confirmed) return;

    try {
      await stockApi.deleteProduct(product.id);
      setNotice("Product deleted.");
      await refreshProducts();
      window.setTimeout(() => setNotice(""), 3500);
    } catch (error) {
      setProductError(error instanceof Error ? error.message : "Could not delete this product.");
    }
  }

  async function loadMore() {
    if (!nextPage || loadingMore) return;
    setLoadingMore(true);
    try {
      const page: ApiPage<Product> = await stockApi.getPage<Product>(nextPage);
      setProducts((current) => [...current, ...page.items]);
      setNextPage(page.next);
    } catch (error) {
      setProductError(error instanceof Error ? error.message : "Could not load more products.");
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div className="stock-app-shell">
      <aside className="sidebar">
        <a className="brand-lockup" href="/" aria-label="Learn Me home">
          <img src={logo} alt="Learn Me" />
          <div><small>LEARNING</small><strong>STOCK</strong></div>
        </a>

        <div className="sidebar-section-label">WORKSPACE</div>
        <button className="sidebar-link sidebar-link-active" type="button">
          <span className="nav-icon">▦</span> Stock overview
        </button>

        <div className="sidebar-section-label">OTHER WORKSPACES</div>
        <nav className="workspace-nav" aria-label="Other workspaces">
          <a className="sidebar-link" href="/store/"><span className="nav-icon">◈</span> Store</a>
          <a className="sidebar-link" href="/formations/"><span className="nav-icon">⌁</span> Formations</a>
          <a className="sidebar-link" href="/management/"><span className="nav-icon">✓</span> Management</a>
        </nav>
        <div className="sidebar-section-heading">
          <span>LOCATIONS</span>
          <span className="count-pill">{blocks.length}</span>
        </div>
        <nav className="location-nav" aria-label="Stock locations">
          <button
            className={`location-link ${selectedBlock === null ? "location-link-selected" : ""}`}
            type="button"
            onClick={() => chooseBlock(null)}
          >
            <span className="location-icon">▤</span>
            <span>All products</span>
          </button>
          {blocks.map((block) => {
            const blockSubblocks = subblocks.filter((item) => item.block === block.id);
            const isSelected = selectedBlock === block.id;
            return (
              <div className="location-group" key={block.id}>
                <button
                  className={`location-link ${isSelected ? "location-link-selected" : ""}`}
                  type="button"
                  onClick={() => chooseBlock(block.id)}
                  aria-expanded={isSelected}
                  aria-controls={`subblocks-${block.id}`}
                >
                  <span className="location-icon">▣</span>
                  <span className="location-name">{localized(block, "name", lang)}</span>
                  <span className="location-chevron">{isSelected ? "⌄" : "›"}</span>
                </button>
                {isSelected && blockSubblocks.length > 0 && (
                  <div className="subblock-nav" id={`subblocks-${block.id}`}>
                    <button
                      type="button"
                      className={`subblock-link ${selectedSubblock === null ? "subblock-link-selected" : ""}`}
                      onClick={() => setSelectedSubblock(null)}
                    >
                      All in {localized(block, "name", lang)}
                    </button>
                    {blockSubblocks.map((subblock) => (
                      <button
                        type="button"
                        key={subblock.id}
                        className={`subblock-link ${selectedSubblock === subblock.id ? "subblock-link-selected" : ""}`}
                        onClick={() => setSelectedSubblock(subblock.id)}
                      >
                        <span className="subblock-dot" />
                        <span>{localized(subblock, "name", lang)}</span>
                        <small>{subblock.product_count}</small>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          {!blocks.length && !directoryError && <p className="sidebar-empty">No blocks created yet.</p>}
        </nav>
        {directoryError && <p className="sidebar-error">{directoryError}</p>}

        <div className="sidebar-bottom">
          <div className="sidebar-tip-mark">i</div>
          <div><strong>Stock tip</strong><p>Keep product references unique and product descriptions informative.</p></div>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="breadcrumbs"><a href="/">Learn Me</a><b>/</b><span>Workspace</span><b>/</b><strong>Stock</strong></div>
          <div className="topbar-right">
            <LanguageSwitcher />
            <span className="system-status"><i /> Inventory workspace</span>
            <div className="user-avatar" title="Signed-in user">ST</div>
          </div>
        </header>

        <div className="page-content">
          <section className="page-heading">
            <div>
              <span className="eyebrow">INVENTORY MANAGEMENT</span>
              <h1>Stock overview</h1>
              <p>Manage your products and organize your storage locations.</p>
            </div>
            <button className="button button-primary add-product-button" type="button" onClick={startCreate}>
              <span className="button-plus">＋</span> Add product
            </button>
          </section>

          <section className="summary-grid" aria-label="Product summary">
            <div className="summary-card summary-card-primary">
              <div className="summary-topline"><span>PRODUCTS IN VIEW</span><span className="summary-icon">▤</span></div>
              <strong>{totalProducts.toLocaleString()}</strong>
              <small>{selectedSubblockData ? localized(selectedSubblockData, "name", lang) : selectedBlockData ? localized(selectedBlockData, "name", lang) : "Across all stock locations"}</small>
            </div>
            <div className="summary-card">
              <div className="summary-topline"><span>LOW STOCK</span><span className="summary-icon summary-icon-amber">⌁</span></div>
              <strong>{lowStockCount}</strong>
              <small>1–5 units · loaded records</small>
            </div>
            <div className="summary-card">
              <div className="summary-topline"><span>OUT OF STOCK</span><span className="summary-icon summary-icon-red">○</span></div>
              <strong>{outOfStockCount}</strong>
              <small>0 units · loaded records</small>
            </div>
            <div className="summary-card">
              <div className="summary-topline"><span>LOCATIONS</span><span className="summary-icon summary-icon-violet">⌖</span></div>
              <strong>{blocks.length}<em> / {subblocks.length}</em></strong>
              <small>Blocks / subblocks</small>
            </div>
          </section>

          {blocks.length > 0 && (
            <section className="storage-panel" aria-label="Storage map">
              <div className="storage-head">
                <div>
                  <span className="eyebrow">STORAGE MAP</span>
                  <h2>Browse by location</h2>
                  <p>Open a block to see its subblocks. Click the same block again to close it.</p>
                </div>
                <button type="button" className="storage-reset" onClick={() => chooseBlock(null)} disabled={selectedBlock === null}>
                  Reset filter
                </button>
              </div>
              <div className="storage-grid">
                {blocks.map((block) => {
                  const blockSubblocks = subblocks.filter((item) => item.block === block.id);
                  const isSelected = selectedBlock === block.id;
                  return (
                    <article className={`storage-card ${isSelected ? "storage-card-active" : ""}`} key={block.id}>
                      <button
                        type="button"
                        className="storage-card-head"
                        onClick={() => chooseBlock(block.id)}
                        aria-expanded={isSelected}
                      >
                        <span className="storage-card-icon">▣</span>
                        <span className="storage-card-copy">
                          <strong>{localized(block, "name", lang)}</strong>
                          <small>{blockSubblocks.length} subblock{blockSubblocks.length === 1 ? "" : "s"}</small>
                        </span>
                        <span className="storage-card-toggle" aria-hidden="true">{isSelected ? "−" : "+"}</span>
                      </button>
                      {isSelected && (
                        <div className="storage-subblocks">
                          <button
                            type="button"
                            className={`storage-subblock ${selectedSubblock === null ? "storage-subblock-active" : ""}`}
                            onClick={() => setSelectedSubblock(null)}
                          >
                            <span>All in {localized(block, "name", lang)}</span>
                          </button>
                          {blockSubblocks.length === 0 && <p className="storage-empty">No subblocks yet.</p>}
                          {blockSubblocks.map((subblock) => (
                            <button
                              type="button"
                              key={subblock.id}
                              className={`storage-subblock ${selectedSubblock === subblock.id ? "storage-subblock-active" : ""}`}
                              onClick={() => setSelectedSubblock(subblock.id)}
                            >
                              <span>{localized(subblock, "name", lang)}</span>
                              <small>{subblock.product_count}</small>
                            </button>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          <section className="catalog-panel">
            <div className="catalog-heading">
              <div>
                <div className="catalog-title-line">
                  <h2>Product catalogue</h2>
                  <span className="result-count">{totalProducts} {totalProducts === 1 ? "item" : "items"}</span>
                </div>
                <p>
                  {selectedSubblockData
                    ? `${selectedBlockData ? localized(selectedBlockData, "name", lang) : localized(selectedSubblockData, "block_name", lang)} / ${localized(selectedSubblockData, "name", lang)}`
                    : selectedBlockData
                      ? `All products stored in ${localized(selectedBlockData, "name", lang)}`
                      : "Browse and manage every product in your inventory"}
                </p>
              </div>
              <div className="catalog-tools">
                <label className="search-box">
                  <span className="search-icon">⌕</span>
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search products, descriptions, references..."
                    aria-label="Search products"
                  />
                  {search && <button type="button" className="clear-search" onClick={() => setSearch("")} aria-label="Clear search">×</button>}
                  {!search && <kbd>⌘ K</kbd>}
                </label>
              </div>
            </div>

            <div className="filter-bar">
              <div className="filter-context">
                <span className="filter-label">LOCATION</span>
                <button type="button" className={`filter-chip ${selectedBlock === null ? "filter-chip-active" : ""}`} onClick={() => chooseBlock(null)}>All stock</button>
                {selectedBlockData && <><span className="filter-divider">/</span><span className="filter-current">{localized(selectedBlockData, "name", lang)}</span></>}
                {selectedSubblockData && <><span className="filter-divider">/</span><span className="filter-current">{localized(selectedSubblockData, "name", lang)}</span></>}
              </div>
              <span className="filter-hint">Search includes product names, references, descriptions and notes</span>
            </div>

            {notice && <div className="notice-banner" role="status"><span>✓</span>{notice}<button type="button" onClick={() => setNotice("")}>×</button></div>}
            {productError && <div className="error-banner" role="alert"><span>!</span><div>{productError}</div><button type="button" onClick={() => setProductError("")}>Dismiss</button></div>}

            <div className="table-wrap">
              <table className="product-table">
                <thead>
                  <tr>
                    <th>PRODUCT</th>
                    <th>REFERENCE</th>
                    <th>STORAGE LOCATION</th>
                    <th>QUANTITY</th>
                    <th>PRICE</th>
                    <th className="actions-heading">ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={6}><div className="table-state"><span className="spinner" />Loading products...</div></td></tr>
                  ) : products.length === 0 ? (
                    <tr><td colSpan={6}>
                      <div className="empty-state">
                        <div className="empty-illustration">▤</div>
                        <h3>{search ? "No matching products" : "No products here yet"}</h3>
                        <p>{search ? "Try another product name, reference or search term." : "Add your first product or choose another stock location."}</p>
                        {!search && <button type="button" className="button button-primary button-small" onClick={startCreate}>＋ Add product</button>}
                      </div>
                    </td></tr>
                  ) : products.map((product) => {
                    const src = imageUrl(product.image);
                    return (
                      <tr key={product.id}>
                        <td>
                          <div className="product-identity">
                            {src ? <img className="product-thumbnail" src={src} alt="" /> : <div className="product-thumbnail product-fallback">{initials(localized(product, "name", lang))}</div>}
                            <div className="product-name-cell"><strong>{localized(product, "name", lang)}</strong><span>{localized(product, "description", lang) || "No description added"}</span></div>
                          </div>
                        </td>
                        <td><span className="reference-code">{product.reference}</span></td>
                        <td>
                          <div className="location-cell"><strong>{localized(product, "block_name", lang) || "—"}</strong><span>{localized(product, "subblock_name", lang) || "No subblock"}{product.coordinate ? ` · Shelf ${product.coordinate}` : ""}</span></div>
                        </td>
                        <td>
                          <span className={`quantity-badge ${product.quantity === 0 ? "quantity-empty" : product.quantity <= 5 ? "quantity-low" : "quantity-good"}`}>
                            <i />{product.quantity} <small>{product.quantity === 1 ? "unit" : "units"}</small>
                          </span>
                        </td>
                        <td><span className="price-value">{formatPrice(product.price)}</span></td>
                        <td>
                          <div className="row-actions">
                            <button className="row-action" type="button" onClick={() => startEdit(product)} aria-label={`Edit ${localized(product, "name", lang)}`} title="Edit product">✎</button>
                            <button className="row-action row-action-danger" type="button" onClick={() => void deleteProduct(product)} aria-label={`Delete ${localized(product, "name", lang)}`} title="Delete product">⌫</button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="table-footer">
              <span>Showing <strong>{products.length}</strong> of <strong>{totalProducts}</strong> products</span>
              {nextPage && <button className="button button-secondary button-small" type="button" onClick={() => void loadMore()} disabled={loadingMore}>{loadingMore ? "Loading..." : "Load more products"} <span>↓</span></button>}
            </div>
          </section>

          <footer className="site-footer">
            <div className="footer-main">
              <div className="footer-brand">
                <a className="brand" href={homeHref}><img src={logo} alt="Learn Me" /><span><strong>Learn Me</strong><small>STOCK MANAGEMENT</small></span></a>
                <p>Product quantities, storage locations, and stock movements.</p>
                <b>TAKE UP YOUR MIND</b>
              </div>
              <div>
                <h4>Explore</h4>
                <a href={homeHref}>Home</a>
                <a href="/formations/">Formations</a>
                <a href="/courses/">Courses</a>
                <a href="/articles/">Resources</a>
              </div>
              <div>
                <h4>Get in touch</h4>
                <span><a href={`mailto:${contacts.email}`}>{contacts.email}</a></span>
                <a href={`tel:+213540175075`}>📞 {contacts.phone}</a>
                <a href={contacts.telegram} target="_blank" rel="noreferrer">Telegram ↗</a>
                <a href={contacts.tiktok} target="_blank" rel="noreferrer">TikTok ↗</a>
                <a href={contacts.instagram} target="_blank" rel="noreferrer">Instagram ↗</a>
              </div>
              <div className="footer-quote">
                <span className="footer-quote-icon" aria-hidden="true">✳</span>
                <h3>Stay curious.<br />Keep building.</h3>
                <span>Take your mind up.</span>
              </div>
            </div>
            <div className="footer-bottom">
              <span>© {new Date().getFullYear()} Learn Me. All rights reserved.</span>
              <a href={homeHref}>Back to main site ↗</a>
            </div>
          </footer>
        </div>
      </main>

      <ProductFormModal
        open={modalOpen}
        product={editingProduct}
        blocks={blocks}
        subblocks={subblocks}
        saving={saving}
        onClose={() => { if (!saving) setModalOpen(false); }}
        onSave={saveProduct}
      />
    </div>
  );
}

export default App;
