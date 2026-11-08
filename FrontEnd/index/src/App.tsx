import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import "./App.css";

type World = "school" | "store";
type JourneyTab = "learn" | "build" | "manage";

interface NamedRow {
  id: number;
  name: string;
  product_count?: number;
  subblocks?: NamedRow[];
}

interface Formation {
  id: number;
  title: string;
  slug: string;
  short_description: string;
  level: string;
  duration_hours: number;
  price: string;
  categories: Array<{ id: number; name: string }>;
}

interface Product {
  id: number;
  name: string;
  reference: string;
  price: string;
  quantity: number;
  block_name?: string;
  subblock_name?: string;
  units_sold?: number | null;
}

interface Facets {
  blocks: NamedRow[];
}

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    arrowUp: <><path d="M7 17 17 7M8 7h9v9" /></>,
    cap: <><path d="m2 9 10-5 10 5-10 5L2 9Z" /><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5M22 9v5" /></>,
    bag: <><path d="M5 8h14l1 13H4L5 8Z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /></>,
    chip: <><rect x="7" y="7" width="10" height="10" rx="2" /><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    spark: <><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" /><circle cx="12" cy="12" r="3" /></>,
    book: <><path d="M4 4h7a3 3 0 0 1 3 3v13a3 3 0 0 0-3-3H4V4Z" /><path d="M20 4h-3a3 3 0 0 0-3 3v13a3 3 0 0 1 3-3h3V4Z" /></>,
    cart: <><circle cx="9" cy="20" r="1.5" /><circle cx="18" cy="20" r="1.5" /><path d="M2 3h3l2.5 12h11L21 7H6" /></>,
    heart: <path d="M20.8 8.8c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.8 4.8 0 0 1 12 6.2a4.8 4.8 0 0 1 8.8 2.6Z" />,
    receipt: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
    truck: <><path d="M3 6h11v11H3zM14 10h4l3 4v3h-7z" /><circle cx="7" cy="19" r="2" /><circle cx="18" cy="19" r="2" /></>,
    users: <><circle cx="9" cy="8" r="3" /><path d="M3 21a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M18 15a5 5 0 0 1 3 5" /></>,
    chart: <><path d="M4 20V5M4 20h17" /><path d="m7 15 4-4 3 2 5-7" /></>,
    shield: <><path d="M12 3 4 6v6c0 5 3.4 8.3 8 9 4.6-.7 8-4 8-9V6l-8-3Z" /><path d="m9 12 2 2 4-4" /></>,
    phone: <path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
    send: <path d="m22 2-7 20-4-9-9-4 20-7Z" />,
    play: <path d="m8 5 11 7-11 7V5Z" />,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    chevron: <path d="m6 9 6 6 6-6" />,
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] || <circle cx="12" cy="12" r="8" />}
    </svg>
  );
}

function money(value: string | number | null | undefined): string {
  const amount = Number(value || 0);
  return `${new Intl.NumberFormat("en-DZ", { maximumFractionDigits: 0 }).format(Number.isFinite(amount) ? amount : 0)} DZD`;
}

function normalize<T>(data: unknown): { items: T[]; count: number } {
  if (Array.isArray(data)) return { items: data as T[], count: data.length };
  if (data && typeof data === "object" && Array.isArray((data as { results?: unknown }).results)) {
    const page = data as { results: T[]; count?: number };
    return { items: page.results, count: page.count ?? page.results.length };
  }
  return { items: [], count: 0 };
}

const JOURNEYS: Record<JourneyTab, { eyebrow: string; title: string; steps: Array<{ icon: string; title: string; body: string }> }> = {
  learn: {
    eyebrow: "FOR STUDENTS",
    title: "Learn at your own pace, with real equipment",
    steps: [
      { icon: "cap", title: "Choose a formation", body: "Browse programmes in electronics, robotics, programming and more. Compare levels, duration and price." },
      { icon: "book", title: "Apply to a season", body: "Join an open season, reserve a place and follow every step of your application from your student account." },
      { icon: "chip", title: "Build with the school kit", body: "Each formation lists the store components you need, so you arrive ready to practise on real hardware." },
    ],
  },
  build: {
    eyebrow: "FOR MAKERS & CUSTOMERS",
    title: "Find the parts, plan the order, collect it your way",
    steps: [
      { icon: "cart", title: "Search the catalogue", body: "Filter by category, price and availability, or open the best-sellers list for proven components." },
      { icon: "heart", title: "Save and compare", body: "Keep a wishlist, build a cart with live totals and request a proforma invoice before you commit." },
      { icon: "truck", title: "Pick up or get it delivered", body: "Pay cash in store or on delivery. Track your order, download the invoice and return items when needed." },
    ],
  },
  manage: {
    eyebrow: "FOR STAFF & WORKERS",
    title: "Run the school and the shop from one workspace",
    steps: [
      { icon: "users", title: "Manage customers", body: "Create accounts, review purchase history and follow up on outstanding cash balances." },
      { icon: "receipt", title: "Sell and document", body: "Use the point of sale, apply discounts, record partial cash payments and issue PDF invoices." },
      { icon: "chart", title: "Follow the numbers", body: "Track stock movements, product price history, best sellers and delivery returns in real time." },
    ],
  },
};

const FAQ = [
  {
    q: "Do I have to pay online?",
    a: "No. Learn Me does not take online payments. Store purchases are settled in cash at the shop or on delivery, and school fees are collected directly by the administration.",
  },
  {
    q: "How do formation component kits work?",
    a: "When a formation is created, workers link the store products needed for its practical work. Students see the kit on the formation page and can buy the parts from Circuit Store.",
  },
  {
    q: "Can I get an invoice before buying?",
    a: "Yes. Create a proforma invoice from your customer account or ask staff at the counter. It becomes a sale once you confirm it, and the PDF is available immediately.",
  },
  {
    q: "What happens when a delivery comes back?",
    a: "Staff mark the delivery or sale as returned. Every unit goes back into stock through the audited stock ledger and the item disappears from the awaiting-delivery list.",
  },
  {
    q: "Can companies open a store account?",
    a: "Yes. Customers can register as individuals or companies. Staff can also create an account for a customer who visits or calls the store.",
  },
];

export default function App() {
  const [world, setWorld] = useState<World>("school");
  const [journey, setJourney] = useState<JourneyTab>("learn");
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [formations, setFormations] = useState<Formation[]>([]);
  const [formationCount, setFormationCount] = useState(0);
  const [bestSellers, setBestSellers] = useState<Product[]>([]);
  const [facets, setFacets] = useState<Facets | null>(null);
  const [liveLoading, setLiveLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const [formationResult, productResult, facetResult] = await Promise.allSettled([
        fetch("/formations/api/catalog/").then((response) => response.json()),
        fetch("/store/api/products/best-sellers/?limit=4").then((response) => response.json()),
        fetch("/store/api/products/facets/").then((response) => response.json()),
      ]);
      if (cancelled) return;
      if (formationResult.status === "fulfilled") {
        const page = normalize<Formation>(formationResult.value);
        setFormations(page.items.slice(0, 3));
        setFormationCount(page.count);
      }
      if (productResult.status === "fulfilled") {
        setBestSellers(normalize<Product>(productResult.value).items.slice(0, 4));
      }
      if (facetResult.status === "fulfilled") {
        setFacets(facetResult.value as Facets);
      }
      setLiveLoading(false);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const productCount = useMemo(
    () => facets?.blocks.reduce((sum, block) => sum + (block.product_count || 0), 0) || 0,
    [facets],
  );
  const categoryCount = facets?.blocks.length || 0;
  const hero = world === "school"
    ? {
      eyebrow: "LEARN ME SCHOOL",
      title: <>Learn the skills.<br /><em>Build the future.</em></>,
      body: "Practical technology formations for curious beginners and ambitious makers. Learn electronics, robotics, programming and repair with clear seasons, real projects and a student workspace that keeps you organised.",
      primary: { label: "Explore formations", href: "/formations/" },
      secondary: { label: "See how it works", href: "#journey" },
      badges: ["Open seasons", "Student accounts", "Practical kits"],
    }
    : {
      eyebrow: "CIRCUIT STORE",
      title: <>Every part for<br /><em>your next build.</em></>,
      body: "Components, development boards, modules and tools selected for students and engineers. Search by category and price, save what you like, build a cart and pay cash in store or on delivery.",
      primary: { label: "Shop the store", href: "/store/" },
      secondary: { label: "Browse best sellers", href: "#store" },
      badges: ["Cash on delivery", "Proforma invoices", "Real stock levels"],
    };

  const activeJourney = JOURNEYS[journey];

  return <div className="landing">
    <div className="top-strip">
      <div className="page">
        <span>Learn Me · School & Circuit Store</span>
        <span className="top-contact">
          <a href="tel:+213540175075"><Icon name="phone" size={12} /> 0540 17 50 75</a>
          <a href="mailto:Learn.me.schooldz@gmail.com"><Icon name="mail" size={12} /> Learn.me.schooldz@gmail.com</a>
        </span>
      </div>
    </div>

    <header className="lp-header">
      <div className="page header-row">
        <a className="lp-brand" href="/" aria-label="Learn Me home">
          <span className="lp-logo"><Icon name="cap" size={19} /></span>
          <span className="lp-brand-copy">
            <strong>LEARN<span>ME</span></strong>
            <small>School · Components · Makers</small>
          </span>
        </a>
        <button className="menu-toggle" onClick={() => setMenuOpen((open) => !open)} aria-label="Toggle navigation">
          <Icon name={menuOpen ? "close" : "menu"} size={19} />
        </button>
        <nav className={menuOpen ? "lp-nav open" : "lp-nav"}>
          <a href="#worlds" onClick={() => setMenuOpen(false)}>Discover</a>
          <a href="#journey" onClick={() => setMenuOpen(false)}>How it works</a>
          <a href="#school" onClick={() => setMenuOpen(false)}>School</a>
          <a href="#store" onClick={() => setMenuOpen(false)}>Store</a>
          <a href="#contact" onClick={() => setMenuOpen(false)}>Contact</a>
        </nav>
        <div className="header-ctas">
          <a className="ghost-btn" href="/formations/">School app</a>
          <a className="solid-btn" href="/store/">Store app <Icon name="arrowUp" size={14} /></a>
        </div>
      </div>
    </header>

    <main>
      <section className="lp-hero">
        <div className="page hero-grid">
          <div className="hero-copy">
            <div className="world-switch" role="tablist" aria-label="Choose a world">
              <button role="tab" aria-selected={world === "school"} className={world === "school" ? "active" : ""} onClick={() => setWorld("school")}>
                <Icon name="cap" size={15} /> School
              </button>
              <button role="tab" aria-selected={world === "store"} className={world === "store" ? "active" : ""} onClick={() => setWorld("store")}>
                <Icon name="bag" size={15} /> Store
              </button>
            </div>
            <span className="lp-eyebrow">{hero.eyebrow}</span>
            <h1>{hero.title}</h1>
            <p>{hero.body}</p>
            <div className="hero-actions">
              <a className="solid-btn large" href={hero.primary.href}>{hero.primary.label} <Icon name="arrow" size={16} /></a>
              <a className="ghost-btn large" href={hero.secondary.href}>{hero.secondary.label}</a>
            </div>
            <div className="hero-badges">
              {hero.badges.map((badge) => <span key={badge}><Icon name="check" size={13} /> {badge}</span>)}
            </div>
          </div>

          <div className={`hero-visual ${world}`}>
            <div className="visual-grid" />
            <div className="visual-card">
              <div className="visual-top">
                <span className="visual-tag">{world === "school" ? "LEARNING PATH" : "STORE LIVE"}</span>
                <span className="pulse-dot" />
              </div>
              {world === "school" ? <>
                <div className="visual-icon"><Icon name="cap" size={34} /></div>
                <h3>Build skills that ship</h3>
                <p>From first circuit to final project, every season combines theory, practice and a component kit.</p>
                <div className="visual-stats">
                  <div><strong>{formationCount || "—"}</strong><span>formations</span></div>
                  <div><strong>{liveLoading ? "…" : "2"}</strong><span>learning tracks</span></div>
                  <div><strong>100%</strong><span>practical</span></div>
                </div>
              </> : <>
                <div className="visual-icon"><Icon name="chip" size={34} /></div>
                <h3>Parts that match your project</h3>
                <p>Live stock from the shop floor, honest prices and a team that knows what you are building.</p>
                <div className="visual-stats">
                  <div><strong>{liveLoading ? "…" : productCount}</strong><span>products</span></div>
                  <div><strong>{liveLoading ? "…" : categoryCount}</strong><span>categories</span></div>
                  <div><strong>Cash</strong><span>on delivery</span></div>
                </div>
              </>}
              <div className="visual-foot">
                <span>{world === "school" ? "Applications open" : "Best sellers refreshed live"}</span>
                <a href={world === "school" ? "/formations/" : "/store/"}>Open app <Icon name="arrowUp" size={13} /></a>
              </div>
            </div>
            <div className="float-card float-one"><Icon name="spark" size={16} /><span>Hands-on learning</span></div>
            <div className="float-card float-two"><Icon name="shield" size={16} /><span>Cash payment only</span></div>
          </div>
        </div>
        <div className="page stats-strip">
          <div><strong>{liveLoading ? "…" : formationCount}</strong><span>Formations published</span></div>
          <div><strong>{liveLoading ? "…" : productCount}</strong><span>Products in stock</span></div>
          <div><strong>{liveLoading ? "…" : categoryCount}</strong><span>Store categories</span></div>
          <div><strong>0</strong><span>Online payment required</span></div>
        </div>
      </section>

      <section id="worlds" className="lp-section worlds-section">
        <div className="page">
          <div className="section-head">
            <span className="lp-eyebrow">ONE PLACE, TWO WORLDS</span>
            <h2>Come to learn. Leave with what you need to build.</h2>
            <p>Learn Me and Circuit Store share the same address and the same obsession: turning ideas into working things.</p>
          </div>
          <div className="world-grid">
            <article className="world-card school-card">
              <div className="world-card-top">
                <span className="world-icon"><Icon name="cap" size={25} /></span>
                <span className="world-pill">LEARN ME SCHOOL</span>
              </div>
              <h3>A school for people who make things</h3>
              <p>Structured formations, open seasons and a student portal that keeps applications, payments and class sessions in one place.</p>
              <ul>
                <li><Icon name="check" size={14} /> Electronics, robotics, programming and repair tracks</li>
                <li><Icon name="check" size={14} /> Beginner to advanced levels with clear duration and pricing</li>
                <li><Icon name="check" size={14} /> Component kits linked to each practical formation</li>
              </ul>
              <a className="world-link" href="/formations/">Enter the school app <Icon name="arrow" size={16} /></a>
            </article>
            <article className="world-card store-card">
              <div className="world-card-top">
                <span className="world-icon"><Icon name="bag" size={25} /></span>
                <span className="world-pill">CIRCUIT STORE</span>
              </div>
              <h3>The component shop next door</h3>
              <p>Search a live catalogue, compare by category and price, save favourites and order for pickup or delivery anywhere in Algeria.</p>
              <ul>
                <li><Icon name="check" size={14} /> Best sellers ranked by real units sold</li>
                <li><Icon name="check" size={14} /> Wishlist, cart and proforma invoices</li>
                <li><Icon name="check" size={14} /> Cash sales, partial payments and delivery returns</li>
              </ul>
              <a className="world-link" href="/store/">Enter the store app <Icon name="arrow" size={16} /></a>
            </article>
          </div>
        </div>
      </section>

      <section id="journey" className="lp-section journey-section">
        <div className="page">
          <div className="section-head">
            <span className="lp-eyebrow">HOW IT WORKS</span>
            <h2>Choose your path through Learn Me</h2>
            <p>Three different journeys, one connected workspace.</p>
          </div>
          <div className="journey-tabs" role="tablist" aria-label="Journey">
            {(["learn", "build", "manage"] as JourneyTab[]).map((tab) => <button key={tab} role="tab" aria-selected={journey === tab} className={journey === tab ? "active" : ""} onClick={() => setJourney(tab)}>{tab === "learn" ? "I want to learn" : tab === "build" ? "I want to build" : "I run the shop"}</button>)}
          </div>
          <div className="journey-panel">
            <div className="journey-intro">
              <span className="lp-eyebrow">{activeJourney.eyebrow}</span>
              <h3>{activeJourney.title}</h3>
              <a className="ghost-btn" href={journey === "manage" ? "/admin/" : journey === "learn" ? "/formations/" : "/store/"}>
                {journey === "manage" ? "Open staff area" : journey === "learn" ? "Start learning" : "Start shopping"} <Icon name="arrowUp" size={14} />
              </a>
            </div>
            <div className="journey-steps">
              {activeJourney.steps.map((step, index) => <div className="journey-step" key={step.title}>
                <span className="step-number">0{index + 1}</span>
                <span className="step-icon"><Icon name={step.icon} size={20} /></span>
                <h4>{step.title}</h4>
                <p>{step.body}</p>
              </div>)}
            </div>
          </div>
        </div>
      </section>

      <section id="school" className="lp-section school-section">
        <div className="page">
          <div className="section-head split-head">
            <div>
              <span className="lp-eyebrow">INSIDE THE SCHOOL</span>
              <h2>Formations that end with something built</h2>
            </div>
            <a className="ghost-btn" href="/formations/">See all formations <Icon name="arrow" size={15} /></a>
          </div>
          <div className="formation-grid">
            {formations.length ? formations.map((formation) => <article className="formation-preview" key={formation.id}>
              <span className="formation-category">{formation.categories?.[0]?.name || "Formation"}</span>
              <h3>{formation.title}</h3>
              <p>{formation.short_description}</p>
              <div className="formation-meta">
                <span><Icon name="clock" size={13} /> {formation.duration_hours} hours</span>
                <span>{formation.level.replace(/_/g, " ").toLowerCase()}</span>
                <strong>{money(formation.price)}</strong>
              </div>
              <a href="/formations/">Open formation <Icon name="arrow" size={15} /></a>
            </article>) : <div className="formation-placeholder">{liveLoading ? "Loading formations…" : "Formations will appear here as soon as they are published. Open the school app to browse the catalogue."}</div>}
          </div>
          <div className="feature-strip">
            <div><Icon name="book" size={18} /><strong>Programs & seasons</strong><span>Clear start dates and capacity</span></div>
            <div><Icon name="users" size={18} /><strong>Student portal</strong><span>Applications, payments, attendance</span></div>
            <div><Icon name="chip" size={18} /><strong>Component kits</strong><span>Every formation linked to real parts</span></div>
            <div><Icon name="chart" size={18} /><strong>Worker tools</strong><span>Seasons, classes and reporting</span></div>
          </div>
        </div>
      </section>

      <section id="store" className="lp-section store-section">
        <div className="page">
          <div className="section-head split-head">
            <div>
              <span className="lp-eyebrow">INSIDE THE STORE</span>
              <h2>Real stock, real prices, real people</h2>
            </div>
            <a className="ghost-btn" href="/store/">Open the catalogue <Icon name="arrow" size={15} /></a>
          </div>
          <div className="store-layout">
            <div className="store-features">
              <div className="store-feature"><span><Icon name="cart" size={20} /></span><div><h4>Cart & wishlist</h4><p>Keep a shortlist, check live totals and move items into a cart when you are ready.</p></div></div>
              <div className="store-feature"><span><Icon name="receipt" size={20} /></span><div><h4>Proforma invoices</h4><p>Generate a quotation with one click, download the PDF and convert it into a sale later.</p></div></div>
              <div className="store-feature"><span><Icon name="truck" size={20} /></span><div><h4>Pickup or delivery</h4><p>Collect in store or receive your parcel. Cash is collected on collection or delivery.</p></div></div>
              <div className="store-feature"><span><Icon name="shield" size={20} /></span><div><h4>Returns that restock</h4><p>When an order comes back, every unit is returned to stock and documented in the ledger.</p></div></div>
            </div>
            <aside className="bestsellers-card">
              <div className="bestsellers-head">
                <div><span className="lp-eyebrow">BEST SELLERS</span><h3>What makers buy most</h3></div>
                <Icon name="chart" size={20} />
              </div>
              {bestSellers.length ? <div className="bestseller-list">
                {bestSellers.map((product, index) => <a href="/store/" className="bestseller-row" key={product.id}>
                  <span className="rank">0{index + 1}</span>
                  <div><strong>{product.name}</strong><small>{product.reference}{product.block_name ? ` · ${product.block_name}` : ""}</small></div>
                  <div className="bestseller-price"><strong>{money(product.price)}</strong><small>{product.units_sold ? `${product.units_sold} sold` : "in catalogue"}</small></div>
                </a>)}
              </div> : <p className="bestseller-empty">{liveLoading ? "Loading best sellers…" : "Best sellers appear after the first sales are recorded."}</p>}
              <a className="bestsellers-link" href="/store/">Browse every product <Icon name="arrow" size={15} /></a>
            </aside>
          </div>
          <div className="store-note">
            <Icon name="shield" size={18} />
            <p><strong>No online payment.</strong> Orders are reserved for cash settlement in store or on delivery. Staff record partial payments and issue receipts from the point of sale.</p>
          </div>
        </div>
      </section>

      <section className="lp-section faq-section">
        <div className="page faq-grid">
          <div className="section-head">
            <span className="lp-eyebrow">GOOD TO KNOW</span>
            <h2>Questions before you start?</h2>
            <p>If your question is not here, call or message us — we answer every channel below.</p>
            <a className="solid-btn" href="#contact">Talk to Learn Me <Icon name="arrow" size={15} /></a>
          </div>
          <div className="faq-list">
            {FAQ.map((item, index) => <div className={openFaq === index ? "faq-item open" : "faq-item"} key={item.q}>
              <button onClick={() => setOpenFaq((current) => current === index ? null : index)} aria-expanded={openFaq === index}>
                <span>{item.q}</span><Icon name="chevron" size={17} />
              </button>
              {openFaq === index && <p>{item.a}</p>}
            </div>)}
          </div>
        </div>
      </section>

      <section id="contact" className="lp-section contact-section">
        <div className="page">
          <div className="contact-card">
            <div className="contact-intro">
              <span className="lp-eyebrow">CONTACT LEARN ME</span>
              <h2>Let's build something together.</h2>
              <p>Visit the school and store, call us, or send a message on the channel you prefer. We usually reply the same day.</p>
              <div className="contact-ctas">
                <a className="solid-btn large" href="/formations/">Explore the school <Icon name="arrow" size={16} /></a>
                <a className="ghost-btn large light" href="/store/">Visit the store</a>
              </div>
            </div>
            <div className="contact-grid">
              <a className="contact-tile" href="tel:+213540175075">
                <span className="contact-icon"><Icon name="phone" size={20} /></span>
                <small>CALL US</small>
                <strong>0540 17 50 75</strong>
                <span>Tap to call</span>
              </a>
              <a className="contact-tile" href="mailto:Learn.me.schooldz@gmail.com">
                <span className="contact-icon"><Icon name="mail" size={20} /></span>
                <small>EMAIL</small>
                <strong>Learn.me.schooldz@gmail.com</strong>
                <span>Write to the team</span>
              </a>
              <a className="contact-tile" href="https://t.me/learnmeschool" target="_blank" rel="noreferrer">
                <span className="contact-icon"><Icon name="send" size={20} /></span>
                <small>TELEGRAM</small>
                <strong>t.me/learnmeschool</strong>
                <span>Fast questions & updates</span>
              </a>
              <a className="contact-tile" href="https://tiktok.com/@learn_me_dz" target="_blank" rel="noreferrer">
                <span className="contact-icon"><Icon name="play" size={20} /></span>
                <small>TIKTOK</small>
                <strong>@learn_me_dz</strong>
                <span>Projects and behind the scenes</span>
              </a>
              <a className="contact-tile" href="https://instagram.com/learn_me_dz" target="_blank" rel="noreferrer">
                <span className="contact-icon"><Icon name="heart" size={20} /></span>
                <small>INSTAGRAM</small>
                <strong>@learn_me_dz</strong>
                <span>Photos from the school & shop</span>
              </a>
              <div className="contact-tile static">
                <span className="contact-icon"><Icon name="shield" size={20} /></span>
                <small>PAYMENT</small>
                <strong>Cash only</strong>
                <span>In store or on delivery</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>

    <footer className="lp-footer">
      <div className="page footer-top">
        <div className="footer-brand">
          <span className="lp-logo"><Icon name="cap" size={19} /></span>
          <div><strong>LEARN ME</strong><small>School · Circuit Store · Algeria</small></div>
        </div>
        <div className="footer-cols">
          <div><span>APPS</span><a href="/formations/">School app</a><a href="/store/">Store app</a><a href="/admin/">Staff area</a></div>
          <div><span>EXPLORE</span><a href="#worlds">Discover</a><a href="#journey">How it works</a><a href="#store">Best sellers</a></div>
          <div><span>CONTACT</span><a href="tel:+213540175075">0540 17 50 75</a><a href="mailto:Learn.me.schooldz@gmail.com">Learn.me.schooldz@gmail.com</a><a href="https://t.me/learnmeschool" target="_blank" rel="noreferrer">t.me/learnmeschool</a><a href="https://tiktok.com/@learn_me_dz" target="_blank" rel="noreferrer">tiktok.com/@learn_me_dz</a><a href="https://instagram.com/learn_me_dz" target="_blank" rel="noreferrer">instagram.com/learn_me_dz</a></div>
        </div>
      </div>
      <div className="page footer-bottom">
        <span>© {new Date().getFullYear()} Learn Me. All rights reserved.</span>
        <span>Cash payment only · Made for makers, students and engineers.</span>
      </div>
    </footer>
  </div>;
}
