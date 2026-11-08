import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  api,
  errorMessage,
  mediaUrl,
} from "./lib/api";
import type {
  Cart,
  CartItem,
  CatalogFacets,
  CustomerAddress,
  CustomerContact,
  CustomerHistory,
  CustomerProfile,
  Delivery,
  MostSoldRow,
  Product,
  ProductHistory,
  Proforma,
  Sale,
  StockMovement,
  UserRole,
  WishlistItem,
} from "./types/store";
import "./App.css";

type Tab = "catalog" | "wishlist" | "cart" | "account" | "orders" | "proformas" | "pos" | "journal" | "customers" | "pricing" | "deliveries";
type Toast = { kind: "success" | "error" | "info"; text: string };
type PosLine = { product_id: number; quantity: number; final_unit_price?: string; discount_reason?: string };
type DeliveryForm = {
  provider: Delivery["provider"];
  recipient_name: string;
  phone: string;
  address_line: string;
  city: string;
  wilaya: string;
  postal_code: string;
  delivery_notes: string;
};

const DELIVERY_STATUSES: Delivery["status"][] = ["PENDING", "READY", "SHIPPED", "IN_TRANSIT", "DELIVERED", "RETURNED", "FAILED", "CANCELLED"];
const PROVIDERS: Array<{ value: Delivery["provider"]; label: string }> = [
  { value: "IN_HOUSE", label: "Store delivery" },
  { value: "YALIDINE", label: "Yalidine" },
  { value: "ALGERIA_POST", label: "Algérie Poste" },
  { value: "OTHER", label: "Other carrier" },
];

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></>,
    bag: <><path d="M5 8h14l1 13H4L5 8Z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /></>,
    heart: <path d="M20.8 8.8c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.8 4.8 0 0 1 12 6.2a4.8 4.8 0 0 1 8.8 2.6Z" />,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    box: <><path d="m3 7 9-4 9 4-9 4-9-4Z" /><path d="M3 7v10l9 4 9-4V7M12 11v10" /></>,
    receipt: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
    truck: <><path d="M3 6h11v11H3zM14 10h4l3 4v3h-7z" /><circle cx="7" cy="19" r="2" /><circle cx="18" cy="19" r="2" /></>,
    users: <><circle cx="9" cy="8" r="3" /><path d="M3 21a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M18 15a5 5 0 0 1 3 5" /></>,
    chart: <><path d="M4 20V5M4 20h17" /><path d="m7 15 4-4 3 2 5-7" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    edit: <><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16z" /></>,
    trash: <><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6" /><path d="M10 11v5M14 11v5" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
    filter: <><path d="M4 6h16M7 12h10m-7 6h4" /></>,
    cash: <><rect x="2.5" y="5" width="19" height="14" rx="2" /><circle cx="12" cy="12" r="3" /><path d="M6 9h.01M18 15h.01" /></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2" /></>,
    phone: <path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
    send: <path d="m22 2-7 20-4-9-9-4 20-7Z" />,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || <circle cx="12" cy="12" r="8" />}</svg>;
}

function money(value: string | number | null | undefined): string {
  const amount = Number(value || 0);
  return new Intl.NumberFormat("en-DZ", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number.isFinite(amount) ? amount : 0) + " DZD";
}

function dateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("en-DZ", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function productImage(value: string | null): string {
  return value ? mediaUrl(value) : "";
}

function getDisplayName(profile: CustomerProfile | null): string {
  if (!profile) return "Guest";
  return profile.customer_type === "COMPANY" && profile.company_name
    ? profile.company_name
    : `${profile.first_name} ${profile.last_name}`.trim() || profile.username;
}

function StatusBadge({ value }: { value: string }) {
  const labels: Record<string, string> = {
    UNPAID: "Unpaid", PARTIAL: "Partially paid", PAID: "Paid", REFUNDED: "Refunded",
    CONFIRMED: "Confirmed", COMPLETED: "Completed", RETURNED: "Returned", CANCELLED: "Cancelled",
    PENDING: "Pending", READY: "Ready", SHIPPED: "Shipped", IN_TRANSIT: "In transit",
    DELIVERED: "Delivered", FAILED: "Failed", IN_STORE: "In store", DELIVERY: "Delivery",
    ISSUED: "Issued", ACCEPTED: "Accepted", CONVERTED: "Converted", EXPIRED: "Expired", DRAFT: "Draft",
  };
  return <span className={`badge badge-${value.toLowerCase().replace(/_/g, "-")}`}>{labels[value] || value.replace(/_/g, " ")}</span>;
}

function Modal({ title, children, onClose, wide = false }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className={`modal-card ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-heading"><div><span className="eyebrow">CIRCUIT STORE</span><h2>{title}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close" /></button></div>
      {children}
    </section>
  </div>;
}

function ProductCard({ product, onOpen, onAdd, onWish, staffMode }: { product: Product; onOpen: () => void; onAdd: () => void; onWish: () => void; staffMode: boolean }) {
  return <article className="product-card">
    <button className="product-image" onClick={onOpen} aria-label={`View ${product.name}`}>
      {productImage(product.image) ? <img src={productImage(product.image)} alt={product.name} /> : <div className="product-placeholder"><Icon name="box" size={33} /><span>COMPONENT</span></div>}
      <span className={`stock-pill ${product.quantity > 0 ? "available" : "unavailable"}`}>{product.quantity > 0 ? "In stock" : "Out of stock"}</span>
      {typeof product.units_sold === "number" && product.units_sold > 0 && <span className="best-seller-pill">★ Top seller</span>}
    </button>
    <div className="product-card-body">
      <div className="product-ref">{product.reference}</div>
      <button className="product-title-button" onClick={onOpen}><h3>{product.name}</h3></button>
      <p className="product-location">{[product.block_name, product.subblock_name].filter(Boolean).join(" / ") || "Electronic components"}</p>
      <div className="product-card-footer"><strong>{money(product.price)}</strong><div className="product-card-actions">
        {!staffMode && <button className="round-action" onClick={onWish} title="Add to wishlist"><Icon name="heart" size={16} /></button>}
        <button className="add-button" disabled={product.quantity < 1} onClick={onAdd}><Icon name="plus" size={15} /> Add</button>
      </div></div>
    </div>
  </article>;
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return <div className="empty-state"><div className="empty-state-icon"><Icon name="box" size={26} /></div><h3>{title}</h3><p>{description}</p></div>;
}

function App() {
  const [role, setRole] = useState<UserRole>("guest");
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("catalog");
  const [toast, setToast] = useState<Toast | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "register" | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [productSearch, setProductSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("all");
  const [productsLoading, setProductsLoading] = useState(true);
  const [facets, setFacets] = useState<CatalogFacets | null>(null);
  const [blockFilter, setBlockFilter] = useState("");
  const [subblockFilter, setSubblockFilter] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [bestSellerOnly, setBestSellerOnly] = useState(false);
  const [sortOrder, setSortOrder] = useState("name");
  const [historyProduct, setHistoryProduct] = useState<Product | null>(null);
  const [historyCustomer, setHistoryCustomer] = useState<CustomerProfile | null>(null);
  const [awaitingSales, setAwaitingSales] = useState<Sale[]>([]);

  const [cart, setCart] = useState<Cart | null>(null);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [proformas, setProformas] = useState<Proforma[]>([]);
  const [contacts, setContacts] = useState<CustomerContact[]>([]);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);

  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [mostSold, setMostSold] = useState<MostSoldRow[]>([]);
  const [staffProductSearch, setStaffProductSearch] = useState("");
  const [saleSearch, setSaleSearch] = useState("");
  const [saleDateFrom, setSaleDateFrom] = useState("");
  const [saleDateTo, setSaleDateTo] = useState("");
  const [saleProductFilter, setSaleProductFilter] = useState("");

  const [loginData, setLoginData] = useState({ username: "", password: "" });
  const [registerData, setRegisterData] = useState({ username: "", email: "", password: "", first_name: "", last_name: "", phone: "", customer_type: "INDIVIDUAL" as "INDIVIDUAL" | "COMPANY", company_name: "" });
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutAddressId, setCheckoutAddressId] = useState("");
  const [checkoutMethod, setCheckoutMethod] = useState<"IN_STORE" | "DELIVERY">("IN_STORE");
  const [checkoutShipping, setCheckoutShipping] = useState("0");
  const [checkoutNote, setCheckoutNote] = useState("");
  const [deliveryForm, setDeliveryForm] = useState<DeliveryForm>({ provider: "YALIDINE", recipient_name: "", phone: "", address_line: "", city: "", wilaya: "", postal_code: "", delivery_notes: "" });

  const [contactForm, setContactForm] = useState({ contact_type: "INSTAGRAM" as CustomerContact["contact_type"], label: "", value: "", is_primary: false });
  const [addressForm, setAddressForm] = useState({ label: "Home", recipient_name: "", phone: "", address_line: "", city: "", wilaya: "", postal_code: "", delivery_notes: "", is_default: false });
  const [editingContactId, setEditingContactId] = useState<number | null>(null);
  const [editingAddressId, setEditingAddressId] = useState<number | null>(null);
  const [profileForm, setProfileForm] = useState({ customer_type: "INDIVIDUAL", company_name: "", phone: "" });

  const [posCustomerId, setPosCustomerId] = useState("");
  const [posProductId, setPosProductId] = useState("");
  const [posQuantity, setPosQuantity] = useState("1");
  const [posFinalPrice, setPosFinalPrice] = useState("");
  const [posDiscountReason, setPosDiscountReason] = useState("");
  const [posLines, setPosLines] = useState<PosLine[]>([]);
  const [posMethod, setPosMethod] = useState<"IN_STORE" | "DELIVERY">("IN_STORE");
  const [posShipping, setPosShipping] = useState("0");
  const [posCash, setPosCash] = useState("0");
  const [posNote, setPosNote] = useState("");
  const [posDelivery, setPosDelivery] = useState<DeliveryForm>({ provider: "YALIDINE", recipient_name: "", phone: "", address_line: "", city: "", wilaya: "", postal_code: "", delivery_notes: "" });

  const [customerSearch, setCustomerSearch] = useState("");
  const [newCustomer, setNewCustomer] = useState({ username: "", email: "", password: "", first_name: "", last_name: "", phone: "", customer_type: "INDIVIDUAL" as "INDIVIDUAL" | "COMPANY", company_name: "" });
  const [priceProduct, setPriceProduct] = useState<Product | null>(null);
  const [priceForm, setPriceForm] = useState({ price: "", purchase_price: "", price_change_reason: "" });
  const [stockForm, setStockForm] = useState({ product_id: "", action_type: "IN" as "IN" | "ADJUSTMENT", quantity: "1", new_purchase_price: "", note: "" });

  const [proformaCustomerId, setProformaCustomerId] = useState("");
  const [proformaProductId, setProformaProductId] = useState("");
  const [proformaQuantity, setProformaQuantity] = useState("1");
  const [proformaPrice, setProformaPrice] = useState("");
  const [proformaLines, setProformaLines] = useState<Array<{ product_id: number; quantity: number; final_unit_price?: string }>>([]);
  const [proformaValidUntil, setProformaValidUntil] = useState("");
  const [proformaNote, setProformaNote] = useState("");

  const [cashSale, setCashSale] = useState<Sale | null>(null);
  const [cashAmount, setCashAmount] = useState("");
  const [cashNote, setCashNote] = useState("");

  const [detailsSale, setDetailsSale] = useState<Sale | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const notify = useCallback((kind: Toast["kind"], text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => setToast((current) => current?.text === text ? null : current), 4500);
  }, []);

  const catalogParams = useMemo(() => {
    const params: Record<string, string> = {};
    if (blockFilter) params.block = blockFilter;
    if (subblockFilter) params.subblock = subblockFilter;
    if (minPrice) params.min_price = minPrice;
    if (maxPrice) params.max_price = maxPrice;
    if (bestSellerOnly) params.best_seller = "true";
    if (sortOrder) params.ordering = sortOrder;
    return params;
  }, [blockFilter, subblockFilter, minPrice, maxPrice, bestSellerOnly, sortOrder]);

  const loadProducts = useCallback(async (search: string, stock: string, extra: Record<string, string> = {}) => {
    setProductsLoading(true);
    try {
      const params: Record<string, string> = { ...extra };
      if (search.trim()) params.search = search.trim();
      if (stock === "in") params.in_stock = "true";
      if (stock === "out") params.in_stock = "false";
      const rows = await api.list<Product>("/products/", params);
      setProducts(rows);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setProductsLoading(false);
    }
  }, []);

  const reloadCatalog = useCallback(
    () => loadProducts(productSearch, stockFilter, catalogParams),
    [loadProducts, productSearch, stockFilter, catalogParams],
  );

  const loadCustomerWorkspace = useCallback(async () => {
    const results = await Promise.allSettled([
      api.get<CustomerProfile>("/me/"),
      api.get<Cart>("/cart/"),
      api.list<WishlistItem>("/wishlist/"),
      api.list<Sale>("/sales/"),
      api.list<Proforma>("/proformas/"),
      api.list<CustomerContact>("/contacts/"),
      api.list<CustomerAddress>("/addresses/"),
    ]);
    if (results[0].status === "fulfilled") {
      const data = results[0].value;
      setProfile(data);
      setProfileForm({ customer_type: data.customer_type, company_name: data.company_name || "", phone: data.phone || "" });
    }
    if (results[1].status === "fulfilled") setCart(results[1].value);
    if (results[2].status === "fulfilled") setWishlist(results[2].value);
    if (results[3].status === "fulfilled") setSales(results[3].value);
    if (results[4].status === "fulfilled") setProformas(results[4].value);
    if (results[5].status === "fulfilled") setContacts(results[5].value);
    if (results[6].status === "fulfilled") setAddresses(results[6].value);
    const profileResult = results[0];
    if (profileResult.status === "rejected") throw profileResult.reason;
  }, []);

  const loadStaffWorkspace = useCallback(async () => {
    const results = await Promise.allSettled([
      api.list<CustomerProfile>("/customers/"),
      api.list<Sale>("/sales/"),
      api.list<Delivery>("/deliveries/"),
      api.list<StockMovement>("/stock-movements/"),
      api.list<MostSoldRow>("/sales/most-sold/"),
      api.list<Proforma>("/proformas/"),
      api.list<Sale>("/sales/awaiting-delivery/"),
    ]);
    if (results[0].status === "fulfilled") setCustomers(results[0].value);
    if (results[1].status === "fulfilled") setSales(results[1].value);
    if (results[2].status === "fulfilled") setDeliveries(results[2].value);
    if (results[3].status === "fulfilled") setMovements(results[3].value);
    if (results[4].status === "fulfilled") setMostSold(results[4].value);
    if (results[5].status === "fulfilled") setProformas(results[5].value);
    if (results[6].status === "fulfilled") setAwaitingSales(results[6].value);
    const failed = results.find((result) => result.status === "rejected") as PromiseRejectedResult | undefined;
    if (failed) notify("error", errorMessage(failed.reason));
  }, [notify]);

  const detectRole = useCallback(async (): Promise<UserRole> => {
    try {
      const customer = await api.get<CustomerProfile>("/me/");
      setProfile(customer);
      setProfileForm({ customer_type: customer.customer_type, company_name: customer.company_name || "", phone: customer.phone || "" });
      return "customer";
    } catch {
      // The /me/ endpoint is customer-only. Staff accounts are detected through /customers/.
    }
    try {
      await api.list<CustomerProfile>("/customers/");
      return "staff";
    } catch {
      return "guest";
    }
  }, []);

  const refreshWorkspace = useCallback(async (nextRole: UserRole) => {
    if (nextRole === "customer") {
      await loadCustomerWorkspace();
    } else if (nextRole === "staff") {
      await loadStaffWorkspace();
    }
  }, [loadCustomerWorkspace, loadStaffWorkspace]);

  useEffect(() => {
    const hasCredentials = Boolean(localStorage.getItem("access") || localStorage.getItem("access_token") || document.cookie.includes("sessionid="));
    if (hasCredentials) {
      void (async () => {
        const detected = await detectRole();
        setRole(detected);
        await reloadCatalog();
        if (detected !== "guest") {
          try { await refreshWorkspace(detected); } catch (err) { setError(errorMessage(err)); }
        }
      })();
    }
  }, [detectRole, loadProducts, refreshWorkspace]);

  useEffect(() => {
    const timer = window.setTimeout(
      () => void loadProducts(productSearch, stockFilter, catalogParams),
      productSearch ? 250 : 0,
    );
    return () => window.clearTimeout(timer);
  }, [productSearch, stockFilter, catalogParams, loadProducts]);

  useEffect(() => {
    void api.get<CatalogFacets>("/products/facets/").then(setFacets).catch(() => setFacets(null));
  }, []);

  const navItems = useMemo(() => {
    if (role === "staff") return [
      { id: "catalog" as Tab, label: "Catalogue", icon: "box" },
      { id: "pos" as Tab, label: "Point of sale", icon: "bag" },
      { id: "journal" as Tab, label: "Sales journal", icon: "receipt" },
      { id: "customers" as Tab, label: "Customers", icon: "users" },
      { id: "pricing" as Tab, label: "Prices & stock", icon: "chart" },
      { id: "deliveries" as Tab, label: "Deliveries", icon: "truck" },
      { id: "proformas" as Tab, label: "Proformas", icon: "receipt" },
    ];
    if (role === "customer") return [
      { id: "catalog" as Tab, label: "Catalogue", icon: "box" },
      { id: "wishlist" as Tab, label: "Wishlist", icon: "heart" },
      { id: "cart" as Tab, label: "Cart", icon: "bag" },
      { id: "orders" as Tab, label: "My purchases", icon: "receipt" },
      { id: "proformas" as Tab, label: "Proformas", icon: "receipt" },
      { id: "account" as Tab, label: "My account", icon: "user" },
    ];
    return [{ id: "catalog" as Tab, label: "Catalogue", icon: "box" }];
  }, [role]);

  function openTab(tab: Tab) {
    setActiveTab(tab);
    setIsMobileMenuOpen(false);
    setError("");
    if (tab === "cart" && role === "customer") void api.get<Cart>("/cart/").then(setCart).catch((err) => notify("error", errorMessage(err)));
    if ((tab === "orders" || tab === "journal") && role !== "guest") void loadSalesForCurrentRole();
    if (tab === "deliveries" && role === "staff") {
      void Promise.all([
        api.list<Delivery>("/deliveries/").then(setDeliveries),
        api.list<Sale>("/sales/awaiting-delivery/").then(setAwaitingSales),
      ]).catch((err) => notify("error", errorMessage(err)));
    }
    if (tab === "customers" && role === "staff") void api.list<CustomerProfile>("/customers/").then(setCustomers).catch((err) => notify("error", errorMessage(err)));
  }

  async function loadSalesForCurrentRole(params?: Record<string, string>) {
    try { setSales(await api.list<Sale>("/sales/", params)); }
    catch (err) { notify("error", errorMessage(err)); }
  }

  async function signIn(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.login(loginData.username, loginData.password);
      const detected = await detectRole();
      if (detected === "guest") throw new Error("This account is not registered as a store customer or staff member.");
      setRole(detected);
      await refreshWorkspace(detected);
      await reloadCatalog();
      setAuthMode(null);
      setLoginData({ username: "", password: "" });
      setActiveTab(detected === "staff" ? "pos" : "catalog");
      notify("success", `Welcome back${detected === "staff" ? ", staff member" : ""}.`);
    } catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  }

  async function registerCustomer(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.post("/register/", registerData);
      await api.login(registerData.username, registerData.password);
      const detected = await detectRole();
      setRole(detected);
      await refreshWorkspace(detected);
      await reloadCatalog();
      setAuthMode(null);
      setActiveTab("catalog");
      notify("success", "Your customer account has been created.");
    } catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  }

  function signOut() {
    api.logout();
    setRole("guest");
    setProfile(null);
    setCart(null);
    setWishlist([]);
    setSales([]);
    setProformas([]);
    setContacts([]);
    setAddresses([]);
    setActiveTab("catalog");
    notify("info", "You have signed out.");
  }

  async function addToCart(product: Product, qty = 1) {
    if (role !== "customer") { setAuthMode("login"); notify("info", "Sign in as a customer to add products to your cart."); return; }
    try {
      const nextCart = await api.post<Cart>("/cart/add-item/", { product_id: product.id, quantity: qty });
      setCart(nextCart);
      notify("success", `${product.name} added to your cart.`);
    } catch (err) { notify("error", errorMessage(err)); }
  }

  async function addToWishlist(product: Product) {
    if (role !== "customer") { setAuthMode("login"); return; }
    try {
      await api.post("/wishlist/", { product_id: product.id });
      setWishlist(await api.list<WishlistItem>("/wishlist/"));
      notify("success", "Added to your wishlist.");
    } catch (err) { notify("error", errorMessage(err)); }
  }

  async function removeWishlist(id: number) {
    try { await api.delete(`/wishlist/${id}/`); setWishlist((items) => items.filter((item) => item.id !== id)); }
    catch (err) { notify("error", errorMessage(err)); }
  }

  async function changeCartItem(item: CartItem, quantity: number) {
    try {
      if (quantity < 1) await api.delete(`/cart-items/${item.id}/`);
      else await api.patch(`/cart-items/${item.id}/`, { quantity });
      setCart(await api.get<Cart>("/cart/"));
    } catch (err) { notify("error", errorMessage(err)); }
  }

  function openCheckout() {
    const preferred = addresses.find((address) => address.is_default) || addresses[0];
    setCheckoutAddressId(preferred ? String(preferred.id) : "");
    if (preferred) setDeliveryForm({ provider: "YALIDINE", recipient_name: preferred.recipient_name, phone: preferred.phone, address_line: preferred.address_line, city: preferred.city, wilaya: preferred.wilaya, postal_code: preferred.postal_code, delivery_notes: preferred.delivery_notes });
    else if (profile) setDeliveryForm((current) => ({ ...current, recipient_name: `${profile.first_name} ${profile.last_name}`.trim(), phone: profile.phone }));
    setCheckoutOpen(true);
  }


  function chooseCheckoutAddress(addressId: string) {
    setCheckoutAddressId(addressId);
    const address = addresses.find((item) => String(item.id) === addressId);
    if (!address) return;
    setDeliveryForm({
      provider: deliveryForm.provider,
      recipient_name: address.recipient_name,
      phone: address.phone,
      address_line: address.address_line,
      city: address.city,
      wilaya: address.wilaya,
      postal_code: address.postal_code,
      delivery_notes: address.delivery_notes,
    });
  }

  async function checkoutCart(event: FormEvent) {
    event.preventDefault();
    if (!cart?.items.length) return;
    setBusy(true);
    try {
      const payload: Record<string, unknown> = { fulfillment_method: checkoutMethod, shipping_fee: checkoutShipping || "0", customer_note: checkoutNote };
      if (checkoutMethod === "DELIVERY") payload.delivery = deliveryForm;
      const sale = await api.post<Sale>("/cart/checkout/", payload);
      setCheckoutOpen(false);
      setCart(await api.get<Cart>("/cart/"));
      setSales((current) => [sale, ...current]);
      setActiveTab("orders");
      await reloadCatalog();
      notify("success", `Order ${sale.reference} has been placed. Payment is cash on collection/delivery.`);
    } catch (err) { notify("error", errorMessage(err)); }
    finally { setBusy(false); }
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    try {
      const updated = await api.patch<CustomerProfile>("/me/profile/", profileForm);
      setProfile((current) => current ? { ...current, ...updated } : updated);
      notify("success", "Account details updated.");
    } catch (err) { notify("error", errorMessage(err)); }
  }

  async function saveContact(event: FormEvent) {
    event.preventDefault();
    try {
      if (editingContactId) await api.patch(`/contacts/${editingContactId}/`, contactForm);
      else await api.post("/contacts/", contactForm);
      setContacts(await api.list<CustomerContact>("/contacts/"));
      setEditingContactId(null);
      setContactForm({ contact_type: "INSTAGRAM", label: "", value: "", is_primary: false });
      notify("success", "Contact saved.");
    } catch (err) { notify("error", errorMessage(err)); }
  }

  async function deleteContact(id: number) {
    try { await api.delete(`/contacts/${id}/`); setContacts((rows) => rows.filter((row) => row.id !== id)); }
    catch (err) { notify("error", errorMessage(err)); }
  }

  async function saveAddress(event: FormEvent) {
    event.preventDefault();
    try {
      if (editingAddressId) await api.patch(`/addresses/${editingAddressId}/`, addressForm);
      else await api.post("/addresses/", addressForm);
      setAddresses(await api.list<CustomerAddress>("/addresses/"));
      setEditingAddressId(null);
      setAddressForm({ label: "Home", recipient_name: "", phone: "", address_line: "", city: "", wilaya: "", postal_code: "", delivery_notes: "", is_default: false });
      notify("success", "Delivery address saved.");
    } catch (err) { notify("error", errorMessage(err)); }
  }

  async function deleteAddress(id: number) {
    try { await api.delete(`/addresses/${id}/`); setAddresses((rows) => rows.filter((row) => row.id !== id)); }
    catch (err) { notify("error", errorMessage(err)); }
  }

  async function deactivateCustomer(customer: CustomerProfile) {
    const label = customer.company_name || `${customer.first_name} ${customer.last_name}`.trim() || customer.username;
    if (!window.confirm(`Deactivate the customer account for ${label}? Their previous sales and invoices will be preserved.`)) return;
    try {
      await api.delete(`/customers/${customer.id}/`);
      setCustomers((rows) => rows.filter((row) => row.id !== customer.id));
      notify("success", "Customer account deactivated.");
    } catch (err) { notify("error", errorMessage(err)); }
  }

  async function createStaffCustomer(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api.post("/customers/", newCustomer);
      setCustomers(await api.list<CustomerProfile>("/customers/"));
      setNewCustomer({ username: "", email: "", password: "", first_name: "", last_name: "", phone: "", customer_type: "INDIVIDUAL", company_name: "" });
      notify("success", "Customer account created.");
    } catch (err) { notify("error", errorMessage(err)); }
    finally { setBusy(false); }
  }

  function addPosLine() {
    const productId = Number(posProductId);
    const quantity = Number(posQuantity);
    if (!productId || !Number.isInteger(quantity) || quantity < 1) { notify("error", "Choose a product and a valid quantity."); return; }
    const existing = posLines.find((line) => line.product_id === productId);
    if (existing) {
      setPosLines((rows) => rows.map((line) => line.product_id === productId ? { ...line, quantity: line.quantity + quantity } : line));
    } else {
      const line: PosLine = { product_id: productId, quantity };
      if (posFinalPrice.trim()) line.final_unit_price = posFinalPrice.trim();
      if (posDiscountReason.trim()) line.discount_reason = posDiscountReason.trim();
      setPosLines((rows) => [...rows, line]);
    }
    setPosProductId(""); setPosQuantity("1"); setPosFinalPrice(""); setPosDiscountReason("");
  }

  function updatePosLine(productId: number, update: Partial<PosLine>) {
    setPosLines((rows) => rows.map((line) => line.product_id === productId ? { ...line, ...update } : line));
  }

  const posTotal = posLines.reduce((sum, line) => {
    const product = products.find((item) => item.id === line.product_id);
    return sum + Number(line.final_unit_price || product?.price || 0) * line.quantity;
  }, 0) + Number(posShipping || 0);

  async function submitPosSale(event: FormEvent) {
    event.preventDefault();
    if (!posLines.length) { notify("error", "Add at least one product to the sale."); return; }
    setBusy(true);
    try {
      const payload: Record<string, unknown> = {
        fulfillment_method: posMethod,
        items: posLines,
        shipping_fee: posShipping || "0",
        cash_received: posCash || "0",
        customer_note: posNote,
        internal_note: "",
      };
      if (posCustomerId) payload.customer_id = Number(posCustomerId);
      if (posMethod === "DELIVERY") payload.delivery = posDelivery;
      const sale = await api.post<Sale>("/sales/", payload);
      setPosLines([]); setPosCustomerId(""); setPosCash("0"); setPosNote("");
      setSales((rows) => [sale, ...rows]);
      await Promise.all([reloadCatalog(), loadStaffWorkspace()]);
      notify("success", `Sale ${sale.reference} saved. ${money(sale.total)} total.`);
    } catch (err) { notify("error", errorMessage(err)); }
    finally { setBusy(false); }
  }

  async function loadJournal() {
    const params: Record<string, string> = {};
    if (saleDateFrom) params.date_from = saleDateFrom;
    if (saleDateTo) params.date_to = saleDateTo;
    if (saleProductFilter) params.product = saleProductFilter;
    if (saleSearch.trim()) params.search = saleSearch.trim();
    await loadSalesForCurrentRole(params);
    try {
      const best = await api.list<MostSoldRow>("/sales/most-sold/", {
        date_from: saleDateFrom || undefined,
        date_to: saleDateTo || undefined,
      });
      setMostSold(best);
    } catch (err) { notify("error", errorMessage(err)); }
  }

  async function recordCashPayment(event: FormEvent) {
    event.preventDefault();
    if (!cashSale) return;
    setBusy(true);
    try {
      await api.post("/payments/", { sale_id: cashSale.id, amount: cashAmount, note: cashNote });
      setCashSale(null); setCashAmount(""); setCashNote("");
      await loadStaffWorkspace();
      notify("success", "Cash payment recorded.");
    } catch (err) { notify("error", errorMessage(err)); }
    finally { setBusy(false); }
  }

  async function completeSale(sale: Sale) {
    try {
      const updated = await api.post<Sale>(`/sales/${sale.id}/complete/`, {});
      setSales((rows) => rows.map((row) => row.id === sale.id ? updated : row));
      notify("success", `${sale.reference} marked completed.`);
    } catch (err) { notify("error", errorMessage(err)); }
  }

  async function cancelSale(sale: Sale) {
    if (!window.confirm(`Cancel ${sale.reference}? Stock will be returned only if no cash has been recorded.`)) return;
    try {
      const updated = await api.post<Sale>(`/sales/${sale.id}/cancel/`, {});
      setSales((rows) => rows.map((row) => row.id === sale.id ? updated : row));
      await reloadCatalog();
      notify("success", "Sale cancelled and stock restored.");
    } catch (err) { notify("error", errorMessage(err)); }
  }

  async function returnSale(sale: Sale) {
    const reason = window.prompt(`Return ${sale.reference}? The products will be added back to stock. Reason (optional):`, "");
    if (reason === null) return;
    try {
      const updated = await api.post<Sale>(`/sales/${sale.id}/return/`, { reason });
      setSales((rows) => rows.map((row) => row.id === updated.id ? updated : row));
      setAwaitingSales((rows) => rows.filter((row) => row.id !== updated.id));
      await Promise.all([reloadCatalog(), loadStaffWorkspace()]);
      notify("success", `${sale.reference} marked returned and stock restored.`);
    } catch (err) { notify("error", errorMessage(err)); }
  }

  async function returnDelivery(delivery: Delivery) {
    if (!window.confirm("Mark this delivery as returned? The sale items will be restored to stock and the delivery task will be closed.")) return;
    try {
      const updated = await api.post<Delivery>(`/deliveries/${delivery.id}/return/`, {});
      setDeliveries((rows) => rows.map((row) => row.id === updated.id ? updated : row));
      await Promise.all([reloadCatalog(), loadStaffWorkspace()]);
      notify("success", "Delivery returned; stock restored.");
    } catch (err) { notify("error", errorMessage(err)); }
  }

  async function updateDelivery(delivery: Delivery, patch: Partial<Delivery>) {
    try {
      const updated = await api.patch<Delivery>(`/deliveries/${delivery.id}/`, patch);
      setDeliveries((rows) => rows.map((row) => row.id === delivery.id ? updated : row));
      notify("success", "Delivery updated.");
    } catch (err) { notify("error", errorMessage(err)); }
  }

  function openPriceEditor(product: Product) {
    setPriceProduct(product);
    setPriceForm({ price: product.price, purchase_price: product.purchase_price || "0.00", price_change_reason: "" });
  }

  async function saveProductPrices(event: FormEvent) {
    event.preventDefault();
    if (!priceProduct) return;
    try {
      const updated = await api.patch<Product>(`/products/${priceProduct.id}/`, priceForm);
      setProducts((rows) => rows.map((row) => row.id === updated.id ? { ...row, ...updated } : row));
      setPriceProduct(null);
      notify("success", "Product prices updated.");
    } catch (err) { notify("error", errorMessage(err)); }
  }

  async function createStockMovement(event: FormEvent) {
    event.preventDefault();
    try {
      const body: Record<string, unknown> = {
        product_id: Number(stockForm.product_id),
        action_type: stockForm.action_type,
        quantity: Number(stockForm.quantity),
        note: stockForm.note,
      };
      if (stockForm.new_purchase_price.trim()) body.new_purchase_price = stockForm.new_purchase_price;
      await api.post("/stock-movements/", body);
      setStockForm({ product_id: "", action_type: "IN", quantity: "1", new_purchase_price: "", note: "" });
      setMovements(await api.list<StockMovement>("/stock-movements/"));
      await reloadCatalog();
      notify("success", stockForm.action_type === "IN" ? "Stock received." : "Stock quantity adjusted.");
    } catch (err) { notify("error", errorMessage(err)); }
  }

  function addProformaLine() {
    const id = Number(proformaProductId);
    const qty = Number(proformaQuantity);
    if (!id || !Number.isInteger(qty) || qty < 1) { notify("error", "Choose a product and valid quantity."); return; }
    const row: { product_id: number; quantity: number; final_unit_price?: string } = { product_id: id, quantity: qty };
    if (proformaPrice.trim()) row.final_unit_price = proformaPrice.trim();
    setProformaLines((lines) => [...lines, row]);
    setProformaProductId(""); setProformaQuantity("1"); setProformaPrice("");
  }

  async function createProforma(event: FormEvent) {
    event.preventDefault();
    if (!proformaLines.length) { notify("error", "Add at least one product to the proforma."); return; }
    const payload: Record<string, unknown> = { items: proformaLines, valid_until: proformaValidUntil || null, note: proformaNote };
    if (role === "staff") {
      if (!proformaCustomerId) { notify("error", "Select a customer for this proforma."); return; }
      payload.customer_id = Number(proformaCustomerId);
    }
    try {
      const created = await api.post<Proforma>("/proformas/", payload);
      setProformas((rows) => [created, ...rows]);
      setProformaLines([]); setProformaCustomerId(""); setProformaNote(""); setProformaValidUntil("");
      notify("success", `Proforma ${created.reference} created.`);
    } catch (err) { notify("error", errorMessage(err)); }
  }

  async function convertProforma(proforma: Proforma) {
    const methodInput = window.prompt("Enter IN_STORE for collection or DELIVERY for shipment:", "IN_STORE");
    if (methodInput === null) return;
    const method = methodInput.trim().toUpperCase();
    if (method !== "IN_STORE" && method !== "DELIVERY") { notify("error", "Enter IN_STORE or DELIVERY."); return; }
    const payload: Record<string, unknown> = { fulfillment_method: method };
    if (method === "DELIVERY") {
      const recipient_name = window.prompt("Recipient name:", profile ? `${profile.first_name} ${profile.last_name}`.trim() : "") || "";
      const phone = window.prompt("Phone number:", profile?.phone || "") || "";
      const address_line = window.prompt("Delivery address:") || "";
      const city = window.prompt("City:") || "";
      const wilaya = window.prompt("Wilaya:") || "";
      if (![recipient_name, phone, address_line, city, wilaya].every(Boolean)) { notify("error", "All delivery fields are required."); return; }
      payload.delivery = { provider: "YALIDINE", recipient_name, phone, address_line, city, wilaya };
    }
    try {
      await api.post(`/proformas/${proforma.id}/convert/`, payload);
      setProformas(await api.list<Proforma>("/proformas/"));
      await loadSalesForCurrentRole();
      await reloadCatalog();
      notify("success", "Proforma converted into a sale.");
    } catch (err) { notify("error", errorMessage(err)); }
  }

  async function openDocument(path: string, pdf: boolean) {
    try { await api.document(path, pdf); }
    catch (err) { notify("error", errorMessage(err)); }
  }

  const cartSubtotal = Number(cart?.subtotal || 0);
  const currentBlock = facets?.blocks.find((block) => String(block.id) === blockFilter) || null;
  const visibleProducts = products;

  function clearFilters() {
    setBlockFilter("");
    setSubblockFilter("");
    setMinPrice("");
    setMaxPrice("");
    setBestSellerOnly(false);
    setSortOrder("name");
    setStockFilter("all");
  }
  const filteredCustomers = customers.filter((customer) => {
    const text = `${customer.username} ${customer.email} ${customer.first_name} ${customer.last_name} ${customer.company_name} ${customer.phone}`.toLowerCase();
    return text.includes(customerSearch.toLowerCase());
  });
  const posProduct = products.find((product) => product.id === Number(posProductId)) || null;

  return <div className="store-app">
    <div className="utility-bar"><div className="page-container utility-inner"><span>Electronics components · Tools · Maker supplies</span><span>Algeria <b>•</b> Prices in DZD <b>•</b> Cash payment only</span></div></div>
    <header className="site-header">
      <div className="page-container header-inner">
        <button className="brand" onClick={() => openTab("catalog")} aria-label="Go to catalogue"><span className="brand-mark"><span /><span /><span /></span><span className="brand-copy"><strong>CIRCUIT<span>STORE</span></strong><small>Components for your ideas</small></span></button>
        <button className="mobile-menu-button" onClick={() => setIsMobileMenuOpen((open) => !open)} aria-label="Toggle menu"><Icon name="menu" /></button>
        <nav className={`main-nav ${isMobileMenuOpen ? "nav-open" : ""}`}>
          {navItems.map((item) => <button key={item.id} className={activeTab === item.id ? "nav-link active" : "nav-link"} onClick={() => openTab(item.id)}><Icon name={item.icon} size={16} />{item.label}{item.id === "cart" && role === "customer" && cart?.item_count ? <i className="nav-count">{cart.item_count}</i> : null}</button>)}
        </nav>
        <div className="header-actions">
          {role === "guest" ? <><button className="header-login" onClick={() => setAuthMode("login")}>Sign in</button><button className="button button-dark button-small" onClick={() => setAuthMode("register")}>Create account</button></> : <><span className="signed-in-as">{role === "staff" ? "Staff workspace" : getDisplayName(profile)}</span><button className="icon-button header-logout" onClick={signOut} title="Sign out"><Icon name="logout" size={16} /></button></>}
        </div>
      </div>
    </header>

    <main>
      {activeTab === "catalog" && <>
        <section className="store-hero"><div className="page-container hero-grid"><div className="hero-copy"><span className="eyebrow">THE COMPONENTS YOU NEED</span><h1>Build something<br /><em>extraordinary.</em></h1><p>Discover electronic components, development boards, modules and tools selected for makers, students and engineers.</p><div className="hero-actions"><button className="button button-lime" onClick={() => document.getElementById("catalogue-grid")?.scrollIntoView({ behavior: "smooth" })}>Explore catalogue <Icon name="arrow" size={16} /></button><span><b>Cash payment</b> · Store pickup or delivery</span></div></div><div className="hero-art"><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" /><div className="hero-chip"><span>IC</span><div className="chip-pins" /><strong>ENGINEER<br />YOUR IDEA</strong><small>COMPONENTS · MODULES · TOOLS</small></div><div className="hero-float float-a">3.3V <small>logic</small></div><div className="hero-float float-b">DZD <small>local pricing</small></div></div></div></section>
        <section className="page-container catalogue-section" id="catalogue-grid"><div className="section-heading"><div><span className="eyebrow">PRODUCT CATALOGUE</span><h2>Find your next component</h2><p>Search by product name, reference or technical description.</p></div><div className="catalogue-count">{products.length} <span>products loaded</span></div></div>
          <div className="catalogue-toolbar"><label className="search-field"><Icon name="search" size={19} /><input value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder="Search components, references, modules..." /></label><div className="filter-select"><Icon name="filter" size={16} /><select value={blockFilter} aria-label="Filter by category" onChange={(event) => { setBlockFilter(event.target.value); setSubblockFilter(""); }}><option value="">All categories</option>{facets?.blocks.map((block) => <option key={block.id} value={block.id}>{block.name} ({block.product_count})</option>)}</select></div>{currentBlock && currentBlock.subblocks.length > 0 && <div className="filter-select"><select value={subblockFilter} aria-label="Filter by subcategory" onChange={(event) => setSubblockFilter(event.target.value)}><option value="">All {currentBlock.name.toLowerCase()} types</option>{currentBlock.subblocks.map((subblock) => <option key={subblock.id} value={subblock.id}>{subblock.name} ({subblock.product_count})</option>)}</select></div>}<div className="filter-select"><select value={sortOrder} aria-label="Sort products" onChange={(event) => setSortOrder(event.target.value)}><option value="name">Name A–Z</option><option value="-name">Name Z–A</option><option value="price">Price: low to high</option><option value="-price">Price: high to low</option><option value="-quantity">Most stocked</option><option value="units_sold">Best selling</option></select></div><div className="filter-select"><select value={stockFilter} aria-label="Filter by availability" onChange={(event) => setStockFilter(event.target.value)}><option value="all">All availability</option><option value="in">In stock</option><option value="out">Out of stock</option></select></div></div>
          <div className="catalogue-advanced"><label className="price-field"><span>Min DZD</span><input type="number" min="0" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} placeholder={facets ? facets.price_range.min : "0"} /></label><label className="price-field"><span>Max DZD</span><input type="number" min="0" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} placeholder={facets ? facets.price_range.max : "—"} /></label><button type="button" className={bestSellerOnly ? "filter-chip active" : "filter-chip"} onClick={() => setBestSellerOnly((value) => !value)}>★ Best sellers only</button>{(blockFilter || subblockFilter || minPrice || maxPrice || bestSellerOnly || sortOrder !== "name" || stockFilter !== "all") && <button type="button" className="text-button" onClick={clearFilters}>Reset filters</button>}</div>
          {error && <div className="inline-error">{error}</div>}
          {productsLoading ? <div className="loading-block"><span className="spinner" /> Loading catalogue...</div> : visibleProducts.length ? <div className="product-grid">{visibleProducts.map((product) => <ProductCard key={product.id} product={product} staffMode={role === "staff"} onOpen={() => setSelectedProduct(product)} onAdd={() => role === "staff" ? (setActiveTab("pos"), setPosProductId(String(product.id))) : void addToCart(product)} onWish={() => void addToWishlist(product)} />)}</div> : <EmptyState title="No products found" description="Try another search term or change the availability filter." />}
        </section>
      </>}

      {activeTab === "wishlist" && role === "customer" && <section className="page-container content-page"><PageTitle eyebrow="YOUR SAVED ITEMS" title="Wishlist" description="Keep the components you are interested in close at hand." />{wishlist.length ? <div className="product-grid">{wishlist.map((entry) => <ProductCard key={entry.id} product={entry.product} staffMode={false} onOpen={() => setSelectedProduct(entry.product)} onAdd={() => void addToCart(entry.product)} onWish={() => void removeWishlist(entry.id)} />)}</div> : <EmptyState title="Your wishlist is empty" description="Save components from the catalogue and they will appear here." />}</section>}

      {activeTab === "cart" && role === "customer" && <section className="page-container content-page"><PageTitle eyebrow="READY WHEN YOU ARE" title="Shopping cart" description="Review your items before confirming the order." />{cart?.items.length ? <div className="cart-layout"><div className="panel cart-items-panel">{cart.items.map((item) => <div className="cart-line" key={item.id}><div className="cart-thumb">{productImage(item.product.image) ? <img src={productImage(item.product.image)} alt="" /> : <Icon name="box" />}</div><div className="cart-line-main"><strong>{item.product.name}</strong><small>{item.product.reference}</small><span>{money(item.product.price)} each</span></div><div className="quantity-control"><button onClick={() => void changeCartItem(item, item.quantity - 1)} aria-label="Decrease">−</button><span>{item.quantity}</span><button onClick={() => void changeCartItem(item, item.quantity + 1)} aria-label="Increase">+</button></div><strong className="cart-line-total">{money(item.line_total)}</strong><button className="row-icon danger" onClick={() => void changeCartItem(item, 0)} aria-label="Remove item"><Icon name="trash" size={16} /></button></div>)}</div><aside className="panel cart-summary"><span className="eyebrow">ORDER SUMMARY</span><div className="summary-row"><span>Items ({cart.item_count})</span><strong>{money(cartSubtotal)}</strong></div><div className="summary-row"><span>Delivery</span><span>Calculated at checkout</span></div><div className="summary-total"><span>Subtotal</span><strong>{money(cartSubtotal)}</strong></div><button className="button button-dark button-full" onClick={openCheckout}>Continue to checkout <Icon name="arrow" /></button><p className="cash-note"><Icon name="cash" size={15} /> Cash is collected in store or on delivery.</p></aside></div> : <EmptyState title="Your cart is empty" description="Browse the catalogue and add the products you need." />}</section>}

      {activeTab === "account" && role === "customer" && <section className="page-container content-page"><PageTitle eyebrow="CUSTOMER PROFILE" title="My account" description="Manage your company details, contact options and delivery addresses." />{profile && <div className="account-grid"><section className="panel account-panel"><PanelTitle title="Account details" subtitle="Your customer information" /><form className="form-grid" onSubmit={saveProfile}><label className="field"><span>Account type</span><select value={profileForm.customer_type} onChange={(event) => setProfileForm({ ...profileForm, customer_type: event.target.value })}><option value="INDIVIDUAL">Individual</option><option value="COMPANY">Company</option></select></label><label className="field"><span>Phone number</span><input required value={profileForm.phone} onChange={(event) => setProfileForm({ ...profileForm, phone: event.target.value })} /></label>{profileForm.customer_type === "COMPANY" && <label className="field field-wide"><span>Company name</span><input required value={profileForm.company_name} onChange={(event) => setProfileForm({ ...profileForm, company_name: event.target.value })} /></label>}<div className="profile-identity field-wide"><strong>{profile.username}</strong><span>{profile.email}</span></div><div className="field-wide"><button className="button button-dark" type="submit">Save profile</button></div></form></section>
          <section className="panel account-panel"><PanelTitle title="Contact methods" subtitle="Phone, Instagram, TikTok, Messenger and more" />{contacts.map((contact) => <div className="manage-row" key={contact.id}><div><strong>{contact.label || contact.contact_type}</strong><span>{contact.value}</span></div><div className="manage-actions"><button className="row-icon" onClick={() => { setEditingContactId(contact.id); setContactForm({ contact_type: contact.contact_type, label: contact.label, value: contact.value, is_primary: contact.is_primary }); }}><Icon name="edit" size={15} /></button><button className="row-icon danger" onClick={() => void deleteContact(contact.id)}><Icon name="trash" size={15} /></button></div></div>)}<form className="compact-form" onSubmit={saveContact}><div className="form-grid"><label className="field"><span>Contact type</span><select value={contactForm.contact_type} onChange={(event) => setContactForm({ ...contactForm, contact_type: event.target.value as CustomerContact["contact_type"] })}><option value="PHONE">Phone</option><option value="INSTAGRAM">Instagram</option><option value="TIKTOK">TikTok</option><option value="MESSENGER">Messenger</option><option value="WHATSAPP">WhatsApp</option><option value="FACEBOOK">Facebook</option><option value="OTHER">Other</option></select></label><label className="field"><span>Label</span><input value={contactForm.label} onChange={(event) => setContactForm({ ...contactForm, label: event.target.value })} placeholder="Personal / Work" /></label><label className="field field-wide"><span>Contact link or number</span><input required value={contactForm.value} onChange={(event) => setContactForm({ ...contactForm, value: event.target.value })} placeholder="@username or phone number" /></label><label className="check-field field-wide"><input type="checkbox" checked={contactForm.is_primary} onChange={(event) => setContactForm({ ...contactForm, is_primary: event.target.checked })} /> Primary contact</label></div><div className="form-actions"><button className="button button-outline" type="submit">{editingContactId ? "Update contact" : "Add contact"}</button>{editingContactId && <button type="button" className="text-button" onClick={() => { setEditingContactId(null); setContactForm({ contact_type: "INSTAGRAM", label: "", value: "", is_primary: false }); }}>Cancel</button>}</div></form></section>
          <section className="panel account-panel field-wide"><PanelTitle title="Delivery addresses" subtitle="Save addresses to make future delivery checkout faster" />{addresses.map((address) => <div className="manage-row" key={address.id}><div><strong>{address.label} {address.is_default && <span className="mini-label">DEFAULT</span>}</strong><span>{address.recipient_name} · {address.phone}</span><small>{address.address_line}, {address.city}, {address.wilaya}</small></div><div className="manage-actions"><button className="row-icon" onClick={() => { setEditingAddressId(address.id); setAddressForm({ label: address.label, recipient_name: address.recipient_name, phone: address.phone, address_line: address.address_line, city: address.city, wilaya: address.wilaya, postal_code: address.postal_code, delivery_notes: address.delivery_notes, is_default: address.is_default }); }}><Icon name="edit" size={15} /></button><button className="row-icon danger" onClick={() => void deleteAddress(address.id)}><Icon name="trash" size={15} /></button></div></div>)}<form className="compact-form" onSubmit={saveAddress}><div className="form-grid"><label className="field"><span>Label</span><input value={addressForm.label} onChange={(event) => setAddressForm({ ...addressForm, label: event.target.value })} /></label><label className="field"><span>Recipient name</span><input required value={addressForm.recipient_name} onChange={(event) => setAddressForm({ ...addressForm, recipient_name: event.target.value })} /></label><label className="field"><span>Phone</span><input required value={addressForm.phone} onChange={(event) => setAddressForm({ ...addressForm, phone: event.target.value })} /></label><label className="field"><span>City</span><input required value={addressForm.city} onChange={(event) => setAddressForm({ ...addressForm, city: event.target.value })} /></label><label className="field"><span>Wilaya</span><input required value={addressForm.wilaya} onChange={(event) => setAddressForm({ ...addressForm, wilaya: event.target.value })} /></label><label className="field"><span>Postal code</span><input value={addressForm.postal_code} onChange={(event) => setAddressForm({ ...addressForm, postal_code: event.target.value })} /></label><label className="field field-wide"><span>Address</span><textarea required value={addressForm.address_line} onChange={(event) => setAddressForm({ ...addressForm, address_line: event.target.value })} /></label><label className="field field-wide"><span>Delivery notes</span><textarea value={addressForm.delivery_notes} onChange={(event) => setAddressForm({ ...addressForm, delivery_notes: event.target.value })} /></label><label className="check-field field-wide"><input type="checkbox" checked={addressForm.is_default} onChange={(event) => setAddressForm({ ...addressForm, is_default: event.target.checked })} /> Make default address</label></div><div className="form-actions"><button className="button button-outline" type="submit">{editingAddressId ? "Update address" : "Add address"}</button>{editingAddressId && <button className="text-button" type="button" onClick={() => setEditingAddressId(null)}>Cancel</button>}</div></form></section></div>}</section>}

      {activeTab === "orders" && role === "customer" && <section className="page-container content-page"><PageTitle eyebrow="ORDER HISTORY" title="My purchases" description="Track your orders, cash payments and invoices." />{sales.length ? <SaleTable sales={sales} staff={false} onView={setDetailsSale} onInvoice={(sale) => void openDocument(`/sales/${sale.id}/invoice-html/`, false)} onPdf={(sale) => void openDocument(`/sales/${sale.id}/invoice-pdf/`, true)} /> : <EmptyState title="No purchases yet" description="Your confirmed store purchases will appear here." />}</section>}

      {activeTab === "proformas" && (role === "customer" || role === "staff") && <section className="page-container content-page"><PageTitle eyebrow="QUOTATIONS" title="Proforma invoices" description="Create a quotation before confirming a purchase. Proformas do not reserve stock." /><div className="two-column-content"><section className="panel form-panel"><PanelTitle title="Create proforma" subtitle={role === "staff" ? "Prepare a quotation for a customer" : "Prepare a personal quotation"} /><form onSubmit={createProforma} className="form-stack">{role === "staff" && <label className="field"><span>Customer</span><select required value={proformaCustomerId} onChange={(event) => setProformaCustomerId(event.target.value)}><option value="">Select customer</option>{customers.map((customer) => <option key={customer.id} value={customer.user}>{customer.company_name || `${customer.first_name} ${customer.last_name}`.trim() || customer.username} · {customer.phone}</option>)}</select></label>}<div className="form-grid"><label className="field field-wide"><span>Product</span><select value={proformaProductId} onChange={(event) => setProformaProductId(event.target.value)}><option value="">Choose product</option>{products.map((product) => <option key={product.id} value={product.id}>{product.reference} · {product.name} ({money(product.price)})</option>)}</select></label><label className="field"><span>Quantity</span><input type="number" min="1" value={proformaQuantity} onChange={(event) => setProformaQuantity(event.target.value)} /></label>{role === "staff" && <label className="field"><span>Agreed unit price (optional)</span><input type="number" min="0" step="0.01" value={proformaPrice} onChange={(event) => setProformaPrice(event.target.value)} placeholder="Use listed price" /></label>}</div><button className="button button-outline" type="button" onClick={addProformaLine}><Icon name="plus" size={15} /> Add line</button>{proformaLines.length > 0 && <div className="simple-line-list">{proformaLines.map((line, index) => { const product = products.find((row) => row.id === line.product_id); return <div key={`${line.product_id}-${index}`}><span>{line.quantity} × {product?.name || `Product ${line.product_id}`}</span><strong>{money((Number(line.final_unit_price || product?.price || 0) * line.quantity))}</strong><button type="button" className="row-icon danger" onClick={() => setProformaLines((rows) => rows.filter((_, i) => i !== index))}><Icon name="trash" size={14} /></button></div>; })}</div>}<label className="field"><span>Valid until</span><input type="date" value={proformaValidUntil} onChange={(event) => setProformaValidUntil(event.target.value)} /></label><label className="field"><span>Note</span><textarea value={proformaNote} onChange={(event) => setProformaNote(event.target.value)} /></label><button className="button button-dark" type="submit">Create proforma</button></form></section><section className="panel list-panel"><PanelTitle title="Your proformas" subtitle="HTML and PDF versions are available" />{proformas.length ? proformas.map((item) => <div className="document-row" key={item.id}><div><strong>{item.reference}</strong><span>{dateTime(item.created_at)} · {money(item.total)}</span><small>{role === "staff" ? item.customer_name : item.status}</small></div><div className="document-actions"><StatusBadge value={item.status} /><button className="row-icon" title="Open HTML" onClick={() => void openDocument(`/proformas/${item.id}/html/`, false)}><Icon name="receipt" size={15} /></button><button className="row-icon" title="Download PDF" onClick={() => void openDocument(`/proformas/${item.id}/pdf/`, true)}><Icon name="arrow" size={15} /></button>{(item.status === "ISSUED" || item.status === "ACCEPTED") && <button className="button button-small button-outline" onClick={() => void convertProforma(item)}>Convert</button>}</div></div>) : <EmptyState title="No proformas" description="Your created quotations will appear here." />}</section></div></section>}

      {activeTab === "pos" && role === "staff" && <section className="page-container content-page"><PageTitle eyebrow="STAFF WORKSPACE" title="Point of sale" description="Create a sale for a customer or a walk-in purchase. Record cash received now or later." /><div className="pos-layout"><section className="panel pos-builder"><PanelTitle title="Build a sale" subtitle="Add products and set an optional final price per line." /><form onSubmit={submitPosSale} className="form-stack"><label className="field"><span>Customer account (optional)</span><select value={posCustomerId} onChange={(event) => setPosCustomerId(event.target.value)}><option value="">Walk-in customer</option>{customers.map((customer) => <option key={customer.id} value={customer.user}>{customer.company_name || `${customer.first_name} ${customer.last_name}`.trim() || customer.username}</option>)}</select></label><div className="form-grid"><label className="field field-wide"><span>Product</span><select value={posProductId} onChange={(event) => setPosProductId(event.target.value)}><option value="">Select available product</option>{products.filter((product) => product.quantity > 0).map((product) => <option key={product.id} value={product.id}>{product.reference} · {product.name} — {money(product.price)} (qty {product.quantity})</option>)}</select></label><label className="field"><span>Quantity</span><input type="number" min="1" value={posQuantity} onChange={(event) => setPosQuantity(event.target.value)} /></label><label className="field"><span>Final unit price (optional)</span><input type="number" min="0" step="0.01" value={posFinalPrice} onChange={(event) => setPosFinalPrice(event.target.value)} placeholder={posProduct ? money(posProduct.price) : "Listed price"} /></label><label className="field field-wide"><span>Discount reason (required when discounted)</span><input value={posDiscountReason} onChange={(event) => setPosDiscountReason(event.target.value)} placeholder="Customer discount / bulk purchase..." /></label></div><button className="button button-outline" type="button" onClick={addPosLine}><Icon name="plus" size={15} /> Add product to sale</button>
              {posLines.length > 0 && <div className="pos-lines">{posLines.map((line) => { const product = products.find((row) => row.id === line.product_id); return <div className="pos-line" key={line.product_id}><div><strong>{product?.name}</strong><small>{product?.reference}</small><label className="pos-qty-inline"><span>Qty</span><input type="number" min="1" value={line.quantity} onChange={(event) => updatePosLine(line.product_id, { quantity: Math.max(1, Number(event.target.value) || 1) })} /></label></div><strong>{money(Number(line.final_unit_price || product?.price || 0) * line.quantity)}</strong><button type="button" className="row-icon danger" onClick={() => setPosLines((rows) => rows.filter((row) => row.product_id !== line.product_id))}><Icon name="trash" size={15} /></button></div>; })}</div>}
              <div className="form-divider" /><div className="form-grid"><label className="field"><span>Purchase method</span><select value={posMethod} onChange={(event) => setPosMethod(event.target.value as "IN_STORE" | "DELIVERY")}><option value="IN_STORE">In-store collection</option><option value="DELIVERY">Delivery</option></select></label><label className="field"><span>Cash received now (DZD)</span><input type="number" min="0" step="0.01" value={posCash} onChange={(event) => setPosCash(event.target.value)} /></label><label className="field"><span>Delivery fee (DZD)</span><input type="number" min="0" step="0.01" disabled={posMethod !== "DELIVERY"} value={posShipping} onChange={(event) => setPosShipping(event.target.value)} /></label><label className="field"><span>Customer note</span><input value={posNote} onChange={(event) => setPosNote(event.target.value)} /></label></div>
              {posMethod === "DELIVERY" && <DeliveryFields value={posDelivery} onChange={setPosDelivery} />}
              <div className="pos-submit-row"><div><span>Sale total</span><strong>{money(posTotal)}</strong></div><button className="button button-dark" type="submit" disabled={busy || posLines.length === 0}>{busy ? "Saving..." : "Confirm sale"}</button></div>
            </form></section><aside className="pos-aside"><div className="panel mini-stat-panel"><span className="eyebrow">TODAY'S SALES</span><strong>{money(sales.filter((sale) => sale.created_at.slice(0, 10) === new Date().toISOString().slice(0, 10)).reduce((sum, sale) => sum + Number(sale.total), 0))}</strong><small>Value of sales loaded in this workspace</small></div><div className="panel note-panel"><div className="note-icon"><Icon name="cash" size={20} /></div><h3>Cash-only checkout</h3><p>Every payment is recorded as cash. You can record a partial cash collection now and add the remaining amount later from the sales journal.</p></div><div className="panel note-panel"><div className="note-icon"><Icon name="truck" size={20} /></div><h3>Delivery workflow</h3><p>Delivery orders automatically create a task for the Delivery group in your Management app.</p></div></aside></div></section>}

      {activeTab === "journal" && role === "staff" && <section className="page-container content-page"><PageTitle eyebrow="SALES & DEMAND" title="Sales journal" description="Filter sales by date, product or reference, and review the products customers buy most." /><div className="journal-filters panel"><label className="field"><span>Search</span><input value={saleSearch} onChange={(event) => setSaleSearch(event.target.value)} placeholder="Sale reference / customer / item" /></label><label className="field"><span>From</span><input type="date" value={saleDateFrom} onChange={(event) => setSaleDateFrom(event.target.value)} /></label><label className="field"><span>To</span><input type="date" value={saleDateTo} onChange={(event) => setSaleDateTo(event.target.value)} /></label><label className="field"><span>Product</span><select value={saleProductFilter} onChange={(event) => setSaleProductFilter(event.target.value)}><option value="">All products</option>{products.map((product) => <option key={product.id} value={product.id}>{product.reference} · {product.name}</option>)}</select></label><button className="button button-dark" onClick={() => void loadJournal()}>Apply filters</button></div><div className="journal-summary-grid"><div className="summary-card"><span>Sales in result</span><strong>{sales.length}</strong></div><div className="summary-card"><span>Gross total</span><strong>{money(sales.reduce((sum, sale) => sum + Number(sale.total), 0))}</strong></div><div className="summary-card"><span>Cash collected</span><strong>{money(sales.reduce((sum, sale) => sum + Number(sale.amount_paid), 0))}</strong></div><div className="summary-card"><span>Outstanding</span><strong>{money(sales.reduce((sum, sale) => sum + Number(sale.balance_due), 0))}</strong></div></div><div className="panel table-panel"><PanelTitle title="Sales" subtitle="Newest transactions first" /><SaleTable sales={sales} staff onView={setDetailsSale} onInvoice={(sale) => void openDocument(`/sales/${sale.id}/invoice-html/`, false)} onPdf={(sale) => void openDocument(`/sales/${sale.id}/invoice-pdf/`, true)} onCash={setCashSale} onComplete={completeSale} onCancel={cancelSale} onReturn={returnSale} /></div><div className="panel table-panel top-products-panel"><PanelTitle title="Most sold products" subtitle="Ranked by total units sold in the selected date range" /><div className="table-wrap"><table><thead><tr><th>RANK</th><th>PRODUCT</th><th>REFERENCE</th><th>UNITS SOLD</th><th>REVENUE</th></tr></thead><tbody>{mostSold.slice(0, 20).map((row, index) => <tr key={row.product_id}><td>#{index + 1}</td><td><strong>{row.product_name}</strong></td><td><code>{row.product_reference}</code></td><td>{row.units_sold}</td><td>{money(row.revenue)}</td></tr>)}</tbody></table>{!mostSold.length && <EmptyState title="No sales data" description="Most-sold products will appear after sales are recorded." />}</div></div></section>}

      {activeTab === "customers" && role === "staff" && <section className="page-container content-page"><PageTitle eyebrow="CUSTOMER ACCOUNTS" title="Customers" description="Create customer accounts for people who call, visit the store or contact you online." /><div className="two-column-content customers-layout"><section className="panel form-panel"><PanelTitle title="Create customer account" subtitle="The customer can use these credentials to sign in later." /><form className="form-stack" onSubmit={createStaffCustomer}><div className="form-grid"><label className="field"><span>Username</span><input required value={newCustomer.username} onChange={(event) => setNewCustomer({ ...newCustomer, username: event.target.value })} /></label><label className="field"><span>Email</span><input required type="email" value={newCustomer.email} onChange={(event) => setNewCustomer({ ...newCustomer, email: event.target.value })} /></label><label className="field"><span>Password</span><input required minLength={8} type="password" value={newCustomer.password} onChange={(event) => setNewCustomer({ ...newCustomer, password: event.target.value })} /></label><label className="field"><span>Phone</span><input required value={newCustomer.phone} onChange={(event) => setNewCustomer({ ...newCustomer, phone: event.target.value })} /></label><label className="field"><span>First name</span><input value={newCustomer.first_name} onChange={(event) => setNewCustomer({ ...newCustomer, first_name: event.target.value })} /></label><label className="field"><span>Last name</span><input value={newCustomer.last_name} onChange={(event) => setNewCustomer({ ...newCustomer, last_name: event.target.value })} /></label><label className="field field-wide"><span>Account type</span><select value={newCustomer.customer_type} onChange={(event) => setNewCustomer({ ...newCustomer, customer_type: event.target.value as "INDIVIDUAL" | "COMPANY" })}><option value="INDIVIDUAL">Individual</option><option value="COMPANY">Company</option></select></label>{newCustomer.customer_type === "COMPANY" && <label className="field field-wide"><span>Company name</span><input required value={newCustomer.company_name} onChange={(event) => setNewCustomer({ ...newCustomer, company_name: event.target.value })} /></label>}</div><button className="button button-dark" type="submit" disabled={busy}>{busy ? "Creating..." : "Create account"}</button></form></section><section className="panel list-panel"><div className="panel-heading-inline"><PanelTitle title="Customer directory" subtitle={`${customers.length} accounts`} /><label className="search-field compact-search"><Icon name="search" size={16} /><input value={customerSearch} onChange={(event) => setCustomerSearch(event.target.value)} placeholder="Search customers" /></label></div>{filteredCustomers.map((customer) => <div className="customer-row" key={customer.id}><div className="customer-avatar">{(customer.company_name || customer.first_name || customer.username).slice(0, 1).toUpperCase()}</div><div className="customer-row-main"><strong>{customer.company_name || `${customer.first_name} ${customer.last_name}`.trim() || customer.username}</strong><span>{customer.email}</span><small>{customer.phone} · {customer.customer_type === "COMPANY" ? "Company" : "Individual"}</small></div><div className="customer-contact-count"><b>{customer.addresses?.length || 0}</b><small>addresses</small></div><button className="row-icon" title="Customer history" onClick={() => setHistoryCustomer(customer)}><Icon name="chart" size={15} /></button><button className="row-icon danger" title="Deactivate customer account" onClick={() => void deactivateCustomer(customer)}><Icon name="trash" size={15} /></button></div>)}{!filteredCustomers.length && <EmptyState title="No customers found" description="Create a customer account or change your search." />}</section></div></section>}

      {activeTab === "pricing" && role === "staff" && <section className="page-container content-page"><PageTitle eyebrow="INVENTORY CONNECTION" title="Prices & stock" description="Update cost and selling prices, receive stock and review stock movements. Product creation remains in the Stock app." /><div className="pricing-layout"><section className="panel table-panel"><div className="panel-heading-inline"><PanelTitle title="Product prices" subtitle="Selling price is shown to customers; purchase cost is staff-only." /><label className="search-field compact-search"><Icon name="search" size={16} /><input value={staffProductSearch} onChange={(event) => setStaffProductSearch(event.target.value)} placeholder="Search products" /></label></div><div className="table-wrap"><table><thead><tr><th>PRODUCT</th><th>STOCK</th><th>PURCHASE COST</th><th>SELL PRICE</th><th /></tr></thead><tbody>{products.filter((p) => `${p.name} ${p.reference}`.toLowerCase().includes(staffProductSearch.toLowerCase())).map((product) => <tr key={product.id}><td><div className="table-product"><div className="table-thumb">{productImage(product.image) ? <img src={productImage(product.image)} alt="" /> : <Icon name="box" />}</div><div><strong>{product.name}</strong><small>{product.reference}</small></div></div></td><td>{product.quantity}</td><td>{money(product.purchase_price || "0")}</td><td><strong>{money(product.price)}</strong></td><td><div className="table-actions"><button className="button button-small button-outline" onClick={() => openPriceEditor(product)}>Edit prices</button><button className="row-icon" title="Product history" onClick={() => setHistoryProduct(product)}><Icon name="chart" size={15} /></button></div></td></tr>)}</tbody></table></div></section><section className="panel form-panel"><PanelTitle title="Stock movement" subtitle="Use IN for received stock or ADJUSTMENT to set the verified total." /><form className="form-stack" onSubmit={createStockMovement}><label className="field"><span>Product</span><select required value={stockForm.product_id} onChange={(event) => setStockForm({ ...stockForm, product_id: event.target.value })}><option value="">Select product</option>{products.map((product) => <option key={product.id} value={product.id}>{product.reference} · {product.name}</option>)}</select></label><label className="field"><span>Action</span><select value={stockForm.action_type} onChange={(event) => setStockForm({ ...stockForm, action_type: event.target.value as "IN" | "ADJUSTMENT", quantity: "1" })}><option value="IN">Stock in — add units</option><option value="ADJUSTMENT">Adjustment — set total stock</option></select></label><label className="field"><span>{stockForm.action_type === "IN" ? "Quantity received" : "New total quantity"}</span><input required type="number" min={stockForm.action_type === "IN" ? 1 : 0} value={stockForm.quantity} onChange={(event) => setStockForm({ ...stockForm, quantity: event.target.value })} /></label><label className="field"><span>New purchase cost (optional)</span><input type="number" min="0" step="0.01" value={stockForm.new_purchase_price} onChange={(event) => setStockForm({ ...stockForm, new_purchase_price: event.target.value })} placeholder="Leave unchanged" /></label><label className="field"><span>Movement note</span><textarea value={stockForm.note} onChange={(event) => setStockForm({ ...stockForm, note: event.target.value })} placeholder="Supplier, invoice reference, stock count..." /></label><button className="button button-dark" type="submit">Record movement</button></form></section></div><section className="panel table-panel movement-panel"><PanelTitle title="Recent stock movements" subtitle="Latest 200 records from the shared Stock ledger" /><div className="table-wrap"><table><thead><tr><th>DATE</th><th>PRODUCT</th><th>ACTION</th><th>QUANTITY</th><th>WORKER</th><th>NOTE</th></tr></thead><tbody>{movements.slice(0, 40).map((movement) => <tr key={movement.id}><td>{dateTime(movement.update_date)}</td><td><strong>{movement.product_name}</strong><small className="table-subline">{movement.reference}</small></td><td><StatusBadge value={movement.action_type} /></td><td>{movement.quantity}</td><td>{movement.user}</td><td>{movement.note || "—"}</td></tr>)}</tbody></table></div></section></section>}

      {activeTab === "deliveries" && role === "staff" && <section className="page-container content-page"><PageTitle eyebrow="DELIVERY OPERATIONS" title="Deliveries" description="Prepare orders, record carrier tracking details and update delivery progress. Returns restore stock automatically." /><section className="panel table-panel"><PanelTitle title="Awaiting delivery" subtitle="Sales still waiting to go out or in transit. Record a return when a parcel comes back." /><div className="table-wrap"><table><thead><tr><th>SALE</th><th>CUSTOMER</th><th>DESTINATION</th><th>TOTAL</th><th>PAYMENT</th><th>DELIVERY</th><th>ACTION</th></tr></thead><tbody>{awaitingSales.map((sale) => <tr key={sale.id}><td><code>{sale.reference}</code><small className="table-subline">{dateTime(sale.created_at)}</small></td><td><strong>{sale.customer_name || "Walk-in customer"}</strong><small className="table-subline">{sale.customer_phone}</small></td><td>{sale.delivery ? `${sale.delivery.city}, ${sale.delivery.wilaya}` : "—"}<small className="table-subline">{sale.delivery?.recipient_name}</small></td><td><strong>{money(sale.total)}</strong></td><td><StatusBadge value={sale.payment_status} /></td><td><StatusBadge value={sale.delivery?.status || "PENDING"} /></td><td><button className="button button-small button-outline return-button" onClick={() => void returnSale(sale)}>Mark returned</button></td></tr>)}</tbody></table>{!awaitingSales.length && <EmptyState title="Nothing awaiting delivery" description="Delivery orders that are not delivered yet will appear here until they are delivered or returned." />}</div></section><section className="panel table-panel"><PanelTitle title="Delivery records" subtitle="Every delivery created by checkout or the point of sale." /><div className="table-wrap"><table><thead><tr><th>SALE</th><th>RECIPIENT</th><th>DESTINATION</th><th>PROVIDER</th><th>STATUS</th><th>TRACKING</th><th>UPDATE</th></tr></thead><tbody>{deliveries.map((delivery) => <DeliveryRow key={delivery.id} delivery={delivery} onSave={updateDelivery} onReturn={returnDelivery} />)}</tbody></table>{!deliveries.length && <EmptyState title="No delivery orders" description="Delivery orders created through checkout will appear here." />}</div></section></section>}
    </main>

    <footer className="site-footer"><div className="page-container footer-main"><div className="footer-brand-block"><div className="footer-brand"><span className="brand-mark"><span /><span /><span /></span><div><strong>LEARN ME STORE</strong><small>Electronic components & maker supplies</small></div></div><p>Practical kits and components for students, makers and engineers. Cash payment only, store pickup or delivery across Algeria.</p></div><div className="footer-contact"><span className="eyebrow">CONTACT US</span><a href="tel:+213540175075"><Icon name="phone" size={14} /> 0540 17 50 75</a><a href="mailto:Learn.me.schooldz@gmail.com"><Icon name="mail" size={14} /> Learn.me.schooldz@gmail.com</a><a href="https://t.me/learnmeschool" target="_blank" rel="noreferrer"><Icon name="send" size={14} /> t.me/learnmeschool</a><a href="https://tiktok.com/@learn_me_dz" target="_blank" rel="noreferrer"><Icon name="arrow" size={14} /> tiktok.com/@learn_me_dz</a><a href="https://instagram.com/learn_me_dz" target="_blank" rel="noreferrer"><Icon name="heart" size={14} /> instagram.com/learn_me_dz</a></div><div className="footer-links"><span className="eyebrow">EXPLORE</span><a href="/">Home</a><a href="/formations/">Learn Me school</a><a href="/store/">Circuit Store</a><a href="/admin/">Staff admin</a></div></div><div className="page-container footer-bottom"><p>© {new Date().getFullYear()} Circuit Store · Cash payment only · Algeria</p><span>Built for makers, students and engineers.</span></div></footer>

    {selectedProduct && <Modal title={selectedProduct.name} onClose={() => setSelectedProduct(null)} wide><div className="product-detail"><div className="detail-image">{productImage(selectedProduct.image) ? <img src={productImage(selectedProduct.image)} alt={selectedProduct.name} /> : <div className="product-placeholder"><Icon name="box" size={42} /><span>COMPONENT</span></div>}</div><div className="detail-info"><span className="product-ref">{selectedProduct.reference}</span><h2>{selectedProduct.name}</h2><div className="detail-location"><Icon name="pin" size={15} /> {[selectedProduct.block_name, selectedProduct.subblock_name].filter(Boolean).join(" / ") || "Store catalogue"}</div><p>{selectedProduct.description || "No additional product description."}</p><div className="detail-stock"><span className={selectedProduct.quantity > 0 ? "dot dot-green" : "dot dot-red"} />{selectedProduct.quantity > 0 ? `${selectedProduct.quantity} units available` : "Currently out of stock"}{typeof selectedProduct.units_sold === "number" ? ` · ${selectedProduct.units_sold} sold` : ""}</div><div className="detail-price">{money(selectedProduct.price)}</div><div className="detail-actions">{role === "staff" ? <><button className="button button-dark" onClick={() => { setSelectedProduct(null); setActiveTab("pos"); setPosProductId(String(selectedProduct.id)); }}>Add to POS</button><button className="button button-outline" onClick={() => { setHistoryProduct(selectedProduct); setSelectedProduct(null); }}><Icon name="chart" size={15} /> History</button></> : <><button className="button button-dark" disabled={selectedProduct.quantity < 1} onClick={() => void addToCart(selectedProduct)}>Add to cart</button>{role === "customer" && <button className="button button-outline" onClick={() => void addToWishlist(selectedProduct)}><Icon name="heart" size={15} /> Wishlist</button>}</>}</div></div></div></Modal>}

    {authMode && <Modal title={authMode === "login" ? "Welcome back" : "Create your customer account"} onClose={() => { setAuthMode(null); setError(""); }}>
      {authMode === "login" ? <form className="form-stack" onSubmit={signIn}><p className="modal-description">Sign in to manage your cart, wishlist and purchases. Staff can use their employee account.</p><label className="field"><span>Username</span><input autoComplete="username" required value={loginData.username} onChange={(event) => setLoginData({ ...loginData, username: event.target.value })} /></label><label className="field"><span>Password</span><input type="password" autoComplete="current-password" required value={loginData.password} onChange={(event) => setLoginData({ ...loginData, password: event.target.value })} /></label>{error && <div className="inline-error">{error}</div>}<button className="button button-dark button-full" disabled={busy}>{busy ? "Signing in..." : "Sign in"}</button><p className="auth-switch">New customer? <button type="button" onClick={() => { setAuthMode("register"); setError(""); }}>Create an account</button></p></form> : <form className="form-stack" onSubmit={registerCustomer}><p className="modal-description">Create an account to save products, place orders and request proforma invoices.</p><div className="form-grid"><label className="field"><span>Username</span><input required value={registerData.username} onChange={(event) => setRegisterData({ ...registerData, username: event.target.value })} /></label><label className="field"><span>Email</span><input required type="email" value={registerData.email} onChange={(event) => setRegisterData({ ...registerData, email: event.target.value })} /></label><label className="field"><span>Password (8+ characters)</span><input required type="password" minLength={8} value={registerData.password} onChange={(event) => setRegisterData({ ...registerData, password: event.target.value })} /></label><label className="field"><span>Phone</span><input required value={registerData.phone} onChange={(event) => setRegisterData({ ...registerData, phone: event.target.value })} /></label><label className="field"><span>First name</span><input value={registerData.first_name} onChange={(event) => setRegisterData({ ...registerData, first_name: event.target.value })} /></label><label className="field"><span>Last name</span><input value={registerData.last_name} onChange={(event) => setRegisterData({ ...registerData, last_name: event.target.value })} /></label><label className="field field-wide"><span>Account type</span><select value={registerData.customer_type} onChange={(event) => setRegisterData({ ...registerData, customer_type: event.target.value as "INDIVIDUAL" | "COMPANY" })}><option value="INDIVIDUAL">Individual</option><option value="COMPANY">Company</option></select></label>{registerData.customer_type === "COMPANY" && <label className="field field-wide"><span>Company name</span><input required value={registerData.company_name} onChange={(event) => setRegisterData({ ...registerData, company_name: event.target.value })} /></label>}</div>{error && <div className="inline-error">{error}</div>}<button className="button button-dark button-full" disabled={busy}>{busy ? "Creating account..." : "Create account"}</button><p className="auth-switch">Already registered? <button type="button" onClick={() => { setAuthMode("login"); setError(""); }}>Sign in</button></p></form>}
    </Modal>}

    {checkoutOpen && <Modal title="Checkout" onClose={() => setCheckoutOpen(false)} wide><form className="form-stack" onSubmit={checkoutCart}><div className="checkout-summary"><span>{cart?.item_count || 0} item(s)</span><strong>{money(cartSubtotal)}</strong></div><div className="checkout-methods"><button type="button" className={checkoutMethod === "IN_STORE" ? "method-option selected" : "method-option"} onClick={() => setCheckoutMethod("IN_STORE")}><Icon name="bag" size={20} /><strong>Buy in store</strong><small>Collect and pay cash at the store</small></button><button type="button" className={checkoutMethod === "DELIVERY" ? "method-option selected" : "method-option"} onClick={() => setCheckoutMethod("DELIVERY")}><Icon name="truck" size={20} /><strong>Delivery</strong><small>Pay cash when your order arrives</small></button></div>{checkoutMethod === "DELIVERY" && <>{addresses.length > 0 && <label className="field"><span>Use a saved address</span><select value={checkoutAddressId} onChange={(event) => chooseCheckoutAddress(event.target.value)}><option value="">Enter a different address</option>{addresses.map((address) => <option key={address.id} value={address.id}>{address.label} · {address.city}, {address.wilaya}{address.is_default ? " (default)" : ""}</option>)}</select></label>}<DeliveryFields value={deliveryForm} onChange={setDeliveryForm} /><label className="field"><span>Delivery fee (DZD)</span><input type="number" min="0" step="0.01" value={checkoutShipping} onChange={(event) => setCheckoutShipping(event.target.value)} /></label><p className="helper-note">Yalidine and other carriers are selected here. Carrier booking and tracking are handled by store staff.</p></>}<label className="field"><span>Order note (optional)</span><textarea value={checkoutNote} onChange={(event) => setCheckoutNote(event.target.value)} /></label><button className="button button-dark button-full" type="submit" disabled={busy}>{busy ? "Placing order..." : "Confirm order"}</button><p className="cash-note"><Icon name="cash" size={15} /> Payment is cash only. No online payment is collected here.</p></form></Modal>}

    {priceProduct && <Modal title="Update product prices" onClose={() => setPriceProduct(null)}><form className="form-stack" onSubmit={saveProductPrices}><p className="modal-description">{priceProduct.reference} · {priceProduct.name}. Only staff can see purchase cost.</p><label className="field"><span>Selling price (DZD)</span><input required type="number" min="0" step="0.01" value={priceForm.price} onChange={(event) => setPriceForm({ ...priceForm, price: event.target.value })} /></label><label className="field"><span>Purchase cost (DZD)</span><input required type="number" min="0" step="0.01" value={priceForm.purchase_price} onChange={(event) => setPriceForm({ ...priceForm, purchase_price: event.target.value })} /></label><label className="field"><span>Reason for price change</span><textarea value={priceForm.price_change_reason} onChange={(event) => setPriceForm({ ...priceForm, price_change_reason: event.target.value })} /></label><button className="button button-dark button-full">Save prices</button><p className="helper-note">Selling below purchase cost requires superuser approval in the backend.</p></form></Modal>}

    {cashSale && <Modal title={`Record cash · ${cashSale.reference}`} onClose={() => setCashSale(null)}><form className="form-stack" onSubmit={recordCashPayment}><div className="checkout-summary"><span>Outstanding balance</span><strong>{money(cashSale.balance_due)}</strong></div><label className="field"><span>Cash received (DZD)</span><input required type="number" min="0.01" max={cashSale.balance_due} step="0.01" value={cashAmount} onChange={(event) => setCashAmount(event.target.value)} /></label><label className="field"><span>Note</span><textarea value={cashNote} onChange={(event) => setCashNote(event.target.value)} placeholder="Cash collected at counter" /></label><button className="button button-dark button-full" disabled={busy}>Record cash payment</button></form></Modal>}

    {detailsSale && <Modal title={`Sale ${detailsSale.reference}`} onClose={() => setDetailsSale(null)} wide><div className="sale-details"><div className="sale-detail-top"><div><span className="eyebrow">CUSTOMER</span><h3>{detailsSale.customer_name || "Walk-in customer"}</h3><p>{detailsSale.customer_email} · {detailsSale.customer_phone}</p></div><div className="sale-badges"><StatusBadge value={detailsSale.status} /><StatusBadge value={detailsSale.payment_status} /></div></div><div className="table-wrap"><table><thead><tr><th>PRODUCT</th><th>REFERENCE</th><th>QTY</th><th>UNIT PRICE</th><th>TOTAL</th></tr></thead><tbody>{detailsSale.items.map((item) => <tr key={item.id}><td>{item.product_name}</td><td>{item.product_reference}</td><td>{item.quantity}</td><td>{money(item.final_unit_price)}</td><td>{money(item.line_total)}</td></tr>)}</tbody></table></div><div className="sale-totals"><span>Total <strong>{money(detailsSale.total)}</strong></span><span>Cash received <strong>{money(detailsSale.amount_paid)}</strong></span><span>Balance <strong>{money(detailsSale.balance_due)}</strong></span></div>{detailsSale.delivery && <div className="delivery-detail"><strong>Delivery address</strong><p>{detailsSale.delivery.recipient_name} · {detailsSale.delivery.phone}<br />{detailsSale.delivery.address_line}, {detailsSale.delivery.city}, {detailsSale.delivery.wilaya}</p></div>}<div className="document-actions"><button className="button button-outline" onClick={() => void openDocument(`/sales/${detailsSale.id}/invoice-html/`, false)}>Open HTML invoice</button><button className="button button-outline" onClick={() => void openDocument(`/sales/${detailsSale.id}/invoice-pdf/`, true)}>Open PDF invoice</button>{role === "staff" && (detailsSale.status === "CONFIRMED" || detailsSale.status === "COMPLETED") && <button className="button button-outline return-button" onClick={() => { const sale = detailsSale; setDetailsSale(null); void returnSale(sale); }}>Return & restock</button>}</div></div></Modal>}

    {historyProduct && <ProductHistoryModal product={historyProduct} onClose={() => setHistoryProduct(null)} />}

    {historyCustomer && <CustomerHistoryModal customer={historyCustomer} onClose={() => setHistoryCustomer(null)} />}

    {toast && <div className={`toast toast-${toast.kind}`}><span>{toast.text}</span><button onClick={() => setToast(null)}><Icon name="close" size={15} /></button></div>}
  </div>;
}

function PageTitle({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div className="page-title"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div></div>;
}

function PanelTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return <div className="panel-heading"><div><h2>{title}</h2><p>{subtitle}</p></div></div>;
}

function DeliveryFields({ value, onChange }: { value: DeliveryForm; onChange: (value: DeliveryForm) => void }) {
  const set = (key: keyof DeliveryForm, next: string) => onChange({ ...value, [key]: next });
  return <div className="delivery-fields"><div className="form-grid"><label className="field"><span>Delivery provider</span><select value={value.provider} onChange={(event) => set("provider", event.target.value as DeliveryForm["provider"])}>{PROVIDERS.map((provider) => <option key={provider.value} value={provider.value}>{provider.label}</option>)}</select></label><label className="field"><span>Recipient name</span><input required value={value.recipient_name} onChange={(event) => set("recipient_name", event.target.value)} /></label><label className="field"><span>Phone number</span><input required value={value.phone} onChange={(event) => set("phone", event.target.value)} /></label><label className="field"><span>City</span><input required value={value.city} onChange={(event) => set("city", event.target.value)} /></label><label className="field"><span>Wilaya</span><input required value={value.wilaya} onChange={(event) => set("wilaya", event.target.value)} /></label><label className="field"><span>Postal code</span><input value={value.postal_code} onChange={(event) => set("postal_code", event.target.value)} /></label><label className="field field-wide"><span>Full address</span><textarea required value={value.address_line} onChange={(event) => set("address_line", event.target.value)} /></label><label className="field field-wide"><span>Delivery notes</span><textarea value={value.delivery_notes} onChange={(event) => set("delivery_notes", event.target.value)} /></label></div></div>;
}

function SaleTable({ sales, staff, onView, onInvoice, onPdf, onCash, onComplete, onCancel, onReturn }: { sales: Sale[]; staff: boolean; onView: (sale: Sale) => void; onInvoice: (sale: Sale) => void; onPdf: (sale: Sale) => void; onCash?: (sale: Sale) => void; onComplete?: (sale: Sale) => void; onCancel?: (sale: Sale) => void; onReturn?: (sale: Sale) => void }) {
  return <div className="table-wrap"><table><thead><tr><th>REFERENCE</th><th>CUSTOMER</th><th>DATE</th><th>FULFILMENT</th><th>TOTAL</th><th>PAYMENT</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>{sales.map((sale) => <tr key={sale.id}><td><code>{sale.reference}</code></td><td><strong>{sale.customer_name || "Walk-in customer"}</strong>{sale.customer_phone && <small className="table-subline">{sale.customer_phone}</small>}</td><td>{dateTime(sale.created_at)}</td><td><StatusBadge value={sale.fulfillment_method} /></td><td><strong>{money(sale.total)}</strong></td><td><StatusBadge value={sale.payment_status} /><small className="table-subline">Due: {money(sale.balance_due)}</small></td><td><StatusBadge value={sale.status} /></td><td><div className="table-actions"><button className="row-icon" title="Details" onClick={() => onView(sale)}><Icon name="receipt" size={15} /></button><button className="row-icon" title="HTML invoice" onClick={() => onInvoice(sale)}><Icon name="box" size={15} /></button><button className="row-icon" title="PDF invoice" onClick={() => onPdf(sale)}><Icon name="arrow" size={15} /></button>{staff && sale.balance_due !== "0.00" && (sale.status === "CONFIRMED" || sale.status === "COMPLETED") && onCash && <button className="row-icon" title="Record cash" onClick={() => onCash(sale)}><Icon name="cash" size={15} /></button>}{staff && sale.status === "CONFIRMED" && onComplete && <button className="row-icon" title="Complete" onClick={() => onComplete(sale)}><Icon name="check" size={15} /></button>}{staff && onReturn && (sale.status === "CONFIRMED" || sale.status === "COMPLETED") && <button className="row-icon" title="Return sale and restore stock" onClick={() => onReturn(sale)}><Icon name="truck" size={15} /></button>}{staff && sale.status !== "CANCELLED" && sale.status !== "RETURNED" && sale.amount_paid === "0.00" && onCancel && <button className="row-icon danger" title="Cancel sale" onClick={() => onCancel(sale)}><Icon name="trash" size={15} /></button>}</div></td></tr>)}</tbody></table>{!sales.length && <EmptyState title="No sales found" description="Sales will appear here after a customer checks out or staff creates a POS sale." />}</div>;
}

function DeliveryRow({ delivery, onSave, onReturn }: { delivery: Delivery; onSave: (delivery: Delivery, patch: Partial<Delivery>) => void; onReturn: (delivery: Delivery) => void }) {
  const [status, setStatus] = useState<Delivery["status"]>(delivery.status);
  const [tracking, setTracking] = useState(delivery.tracking_number);
  useEffect(() => { setStatus(delivery.status); setTracking(delivery.tracking_number); }, [delivery.status, delivery.tracking_number]);
  const canReturn = delivery.status !== "RETURNED" && delivery.status !== "CANCELLED";
  return <tr><td><code>#{delivery.sale}</code></td><td><strong>{delivery.recipient_name}</strong><small className="table-subline">{delivery.phone}</small></td><td>{delivery.city}, {delivery.wilaya}<small className="table-subline">{delivery.address_line}</small></td><td>{delivery.provider_display || delivery.provider}</td><td><select className="table-select" value={status} onChange={(event) => setStatus(event.target.value as Delivery["status"])}>{DELIVERY_STATUSES.map((item) => <option key={item} value={item}>{item.replace(/_/g, " ")}</option>)}</select></td><td><input className="table-input" value={tracking} onChange={(event) => setTracking(event.target.value)} placeholder="Tracking number" /></td><td><div className="table-actions"><button className="button button-small button-outline" onClick={() => onSave(delivery, { status, tracking_number: tracking })}>Save</button>{canReturn && <button className="button button-small button-outline return-button" onClick={() => onReturn(delivery)}>Return</button>}</div></td></tr>;
}

function ProductHistoryModal({ product, onClose }: { product: Product; onClose: () => void }) {
  const [data, setData] = useState<ProductHistory | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setData(null);
    setError("");
    void api.get<ProductHistory>(`/products/${product.id}/history/`).then(setData).catch((err) => setError(errorMessage(err)));
  }, [product.id]);
  return <Modal title={`Product history · ${product.name}`} onClose={onClose} wide>
    {error && <div className="inline-error">{error}</div>}
    {!data && !error && <div className="loading-block"><span className="spinner" /> Loading product history...</div>}
    {data && <>
      <div className="history-summary">
        <div><span>Units sold</span><strong>{data.summary.units_sold}</strong></div>
        <div><span>Revenue</span><strong>{money(data.summary.revenue)}</strong></div>
        <div><span>Sales</span><strong>{data.summary.sale_count}</strong></div>
        <div><span>Stock on hand</span><strong>{data.summary.stock_on_hand}</strong></div>
        <div><span>Last sold</span><strong>{dateTime(data.summary.last_sold_at)}</strong></div>
      </div>
      <div className="history-columns">
        <section>
          <h3>Recent sales</h3>
          <div className="table-wrap"><table><thead><tr><th>SALE</th><th>DATE</th><th>QTY</th><th>TOTAL</th></tr></thead><tbody>{data.sales.slice(0, 12).map((row, index) => <tr key={`${row.sale_id}-${index}`}><td><code>{row.reference}</code><small className="table-subline">{row.status}</small></td><td>{dateTime(row.created_at)}</td><td>{row.quantity}</td><td>{money(row.line_total)}</td></tr>)}</tbody></table>{!data.sales.length && <p className="helper-note">No sales recorded for this product yet.</p>}</div>
        </section>
        <section>
          <h3>Price changes</h3>
          <div className="table-wrap"><table><thead><tr><th>DATE</th><th>SELL PRICE</th><th>COST</th><th>BY</th></tr></thead><tbody>{data.price_history.slice(0, 10).map((row) => <tr key={row.id}><td>{dateTime(row.changed_at)}</td><td>{money(row.old_selling_price)} → <strong>{money(row.new_selling_price)}</strong></td><td>{money(row.old_purchase_price)} → {money(row.new_purchase_price)}</td><td>{row.changed_by_name || "System"}</td></tr>)}</tbody></table>{!data.price_history.length && <p className="helper-note">No price changes recorded.</p>}</div>
        </section>
      </div>
      <section className="history-section">
        <h3>Stock movements</h3>
        <div className="table-wrap"><table><thead><tr><th>DATE</th><th>ACTION</th><th>QTY</th><th>WORKER</th><th>NOTE</th></tr></thead><tbody>{data.stock_movements.slice(0, 12).map((row) => <tr key={row.id}><td>{dateTime(row.update_date)}</td><td><StatusBadge value={row.action_type} /></td><td>{row.quantity}</td><td>{row.user || "—"}</td><td>{row.note || "—"}</td></tr>)}</tbody></table></div>
      </section>
    </>}
  </Modal>;
}

function CustomerHistoryModal({ customer, onClose }: { customer: CustomerProfile; onClose: () => void }) {
  const [data, setData] = useState<CustomerHistory | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setData(null);
    setError("");
    void api.get<CustomerHistory>(`/customers/${customer.id}/history/`).then(setData).catch((err) => setError(errorMessage(err)));
  }, [customer.id]);
  return <Modal title={`Customer history · ${getDisplayName(customer)}`} onClose={onClose} wide>
    {error && <div className="inline-error">{error}</div>}
    {!data && !error && <div className="loading-block"><span className="spinner" /> Loading customer history...</div>}
    {data && <>
      <div className="history-summary">
        <div><span>Total purchases</span><strong>{data.summary.active_count}</strong></div>
        <div><span>Total value</span><strong>{money(data.summary.total_value)}</strong></div>
        <div><span>Cash paid</span><strong>{money(data.summary.total_paid)}</strong></div>
        <div><span>Outstanding</span><strong>{money(data.summary.outstanding)}</strong></div>
        <div><span>Returned</span><strong>{data.summary.returned_count}</strong></div>
      </div>
      <p className="helper-note history-contact">{customer.phone} · {customer.email} · Last purchase {dateTime(data.summary.last_purchase_at)}</p>
      <div className="history-columns">
        <section>
          <h3>Purchases</h3>
          <div className="table-wrap"><table><thead><tr><th>SALE</th><th>DATE</th><th>TOTAL</th><th>DUE</th><th>STATUS</th></tr></thead><tbody>{data.sales.slice(0, 20).map((sale) => <tr key={sale.id}><td><code>{sale.reference}</code></td><td>{dateTime(sale.created_at)}</td><td>{money(sale.total)}</td><td>{money(sale.balance_due)}</td><td><StatusBadge value={sale.status} /></td></tr>)}</tbody></table>{!data.sales.length && <p className="helper-note">No purchases recorded.</p>}</div>
        </section>
        <section>
          <h3>Top products</h3>
          <div className="table-wrap"><table><thead><tr><th>PRODUCT</th><th>UNITS</th><th>SPEND</th></tr></thead><tbody>{data.top_products.map((row) => <tr key={row.product_id}><td><strong>{row.product_name}</strong><small className="table-subline">{row.product_reference}</small></td><td>{row.units}</td><td>{money(row.spend)}</td></tr>)}</tbody></table>{!data.top_products.length && <p className="helper-note">No product purchases yet.</p>}</div>
        </section>
      </div>
      <section className="history-section">
        <h3>Proforma invoices ({data.summary.proforma_count})</h3>
        <div className="table-wrap"><table><thead><tr><th>REFERENCE</th><th>DATE</th><th>TOTAL</th><th>STATUS</th></tr></thead><tbody>{data.proformas.slice(0, 10).map((proforma) => <tr key={proforma.id}><td><code>{proforma.reference}</code></td><td>{dateTime(proforma.created_at)}</td><td>{money(proforma.total)}</td><td><StatusBadge value={proforma.status} /></td></tr>)}</tbody></table>{!data.proformas.length && <p className="helper-note">No proformas created for this customer.</p>}</div>
      </section>
    </>}
  </Modal>;
}

export default App;
