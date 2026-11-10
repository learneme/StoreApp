import { useState } from 'react'
import type { MouseEvent } from 'react'
import { LanguageSwitcher } from './lib/i18n'
import './App.css'

const storeHref = import.meta.env.DEV ? 'http://127.0.0.1:5174/' : '/store/'

const modules = [
  {
    number: '01',
    icon: '▧',
    title: 'Electronics store',
    description: 'Explore components, development boards, tools, sensors, and practical kits for your next project.',
    detail: 'Browse products, compare details, save favourites, and prepare a proforma quotation.',
    href: storeHref,
    action: 'Explore the store',
    className: 'module-store',
  },
  {
    number: '02',
    icon: '⌁',
    title: 'Formations',
    description: 'Learn by doing with guided technology and electronics training designed around real projects.',
    detail: 'Discover learning paths, upcoming seasons, class information, and application details.',
    href: '/formations/',
    action: 'Discover formations',
    className: 'module-formations',
  },
  {
    number: '03',
    icon: '▤',
    title: 'Courses',
    description: 'Follow structured lessons and build your knowledge one concept and one project at a time.',
    detail: 'Open course content and continue your learning journey.',
    href: '/courses/',
    action: 'View courses',
    className: 'module-courses',
  },
  {
    number: '04',
    icon: '✳',
    title: 'Articles & resources',
    description: 'Read practical articles, references, and ideas from the world of electronics and technology.',
    detail: 'A growing library for curious minds and makers.',
    href: '/articles/',
    action: 'Read articles',
    className: 'module-articles',
  },
]

const workspace = [
  { icon: '▦', title: 'Stock management', text: 'Product quantities, storage locations, and stock movements.', href: '/stock/' },
  { icon: '◷', title: 'Team workspace', text: 'Internal tasks, delivery follow-up, and daily operations.', href: '/management/' },
]

const faqs = [
  {
    question: 'Do I need previous experience to join a formation?',
    answer: 'Each formation describes its level and prerequisites. Beginner-friendly options are available, and the team can help you choose a suitable starting point.',
  },
  {
    question: 'Can I buy the components used in a class?',
    answer: 'Yes. The Learn Me store brings together electronics components and practical equipment. Some formations also list the products needed for their projects.',
  },
  {
    question: 'How do I place an order?',
    answer: 'Browse the catalogue, add products to your cart, and submit your request. The team confirms the order and coordinates payment and delivery directly; payment is not processed online.',
  },
]

function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  const closeMenu = () => setMenuOpen(false)

  const goHome = (event: MouseEvent<HTMLAnchorElement>) => {
    closeMenu()
    if (window.location.pathname === '/') {
      event.preventDefault()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  return (
    <div className="landing-shell" id="top">
      <div className="announcement-bar">
        <span className="announcement-dot" />
        Learn something today. Build something tomorrow.
        <a href="/formations/">Explore upcoming formations <span aria-hidden="true">↗</span></a>
      </div>

      <header className="landing-header">
        <a className="landing-brand" href="/" aria-label="Learn Me home" onClick={goHome}>
          <img src="/static/index/learn-me-logo.png" alt="Learn Me logo" />
          <span><strong>Learn Me</strong><small>TAKE UP YOUR MIND</small></span>
        </a>
        <LanguageSwitcher />
        <button className="mobile-menu-button" type="button" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen((value) => !value)}>
          <span /> <span />
        </button>
        <nav className={`landing-nav ${menuOpen ? 'landing-nav-open' : ''}`} aria-label="Main navigation">
          <a href="#about" onClick={closeMenu}>About</a>
          <a href="#spaces" onClick={closeMenu}>Explore</a>
          <a href={storeHref} onClick={closeMenu}>Store</a>
          <a href="#approach" onClick={closeMenu}>Our approach</a>
          <a href="#faq" onClick={closeMenu}>FAQ</a>
          <a className="nav-contact" href="#contact" onClick={closeMenu}>Contact us <span>↗</span></a>
        </nav>
      </header>

      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-line" /> LEARN ME · SCHOOL & ELECTRONICS</div>
            <h1>Curiosity is the<br /><em>start of everything.</em></h1>
            <p className="hero-lead">Learn new skills, explore technology, and turn your ideas into real projects. Learn Me brings education and electronics together in one place.</p>
            <div className="hero-actions">
              <a className="button button-primary" href="/formations/">Find your formation <span>↗</span></a>
              <a className="button button-secondary" href={storeHref}>Explore electronics <span>→</span></a>
            </div>
            <div className="hero-proof">
              <div className="proof-avatars"><i>L</i><i>M</i><i>+</i></div>
              <span><strong>Learn with purpose.</strong><br />Create with confidence.</span>
            </div>
          </div>

          <div className="hero-visual" aria-label="A creative electronics and learning workspace illustration">
            <div className="visual-glow" />
            <div className="visual-orbit orbit-one" />
            <div className="visual-orbit orbit-two" />
            <div className="visual-chip">
              <div className="chip-top"><span>LM</span><span className="chip-status"><i /> READY TO BUILD</span></div>
              <div className="chip-core"><div className="core-ring"><span>✳</span></div></div>
              <div className="chip-pins"><b /><b /><b /><b /><b /><b /><b /><b /></div>
              <div className="chip-bottom"><span>LEARN</span><span>MAKE</span><span>REPEAT</span></div>
            </div>
            <div className="floating-card card-learning"><span className="floating-icon purple">⌁</span><div><b>Hands-on learning</b><small>Build, test, improve</small></div><span className="card-arrow">↗</span></div>
            <div className="floating-card card-components"><span className="floating-icon orange">▦</span><div><b>Real components</b><small>Ready for your ideas</small></div></div>
            <div className="visual-caption"><span>01 / 03</span><i /> THE MAKER MINDSET</div>
          </div>
          <div className="hero-bottom-line"><span>EDUCATION</span><span>·</span><span>ELECTRONICS</span><span>·</span><span>CREATIVITY</span><span className="line-fill" /><span>ALGERIA</span></div>
        </section>

        <section className="intro-strip" id="about">
          <div className="intro-title"><span className="section-kicker">A PLACE TO GROW</span><h2>More than lessons.<br /><em>A place to experiment.</em></h2></div>
          <div className="intro-text"><p>At Learn Me, we believe the best way to understand technology is to work with it. We connect structured learning with the tools, components, and support that help ideas become something real.</p><a className="text-link" href="/formations/">Get to know our formations <span>↗</span></a></div>
          <div className="intro-stamp"><span>LEARN</span><b>✳</b><span>CREATE</span></div>
        </section>

        <section className="spaces-section" id="spaces">
          <div className="section-heading-row">
            <div><span className="section-kicker">ONE PLACE · MANY POSSIBILITIES</span><h2>Explore the <em>Learn Me</em><br />world.</h2></div>
            <p>Choose the space that matches what you want to do next. Every section has its own workspace, built around a clear purpose.</p>
          </div>
          <div className="module-grid">
            {modules.map((module) => (
              <a href={module.href} className={`module-card ${module.className}`} key={module.number}>
                <div className="module-card-top"><span className="module-number">{module.number} / 04</span><span className="module-icon">{module.icon}</span></div>
                <div className="module-card-copy"><h3>{module.title}</h3><p>{module.description}</p><small>{module.detail}</small></div>
                <div className="module-card-action"><span>{module.action}</span><b>↗</b></div>
              </a>
            ))}
          </div>
        </section>

        <section className="approach-section" id="approach">
          <div className="approach-visual">
            <div className="approach-grid-bg" />
            <div className="approach-note note-top"><span>IDEA</span><b>01</b></div>
            <div className="approach-diagram"><div className="diagram-node node-idea">✦<small>IDEA</small></div><span className="diagram-link link-a" /><div className="diagram-node node-build">⌁<small>BUILD</small></div><span className="diagram-link link-b" /><div className="diagram-node node-learn">↗<small>LEARN</small></div><span className="diagram-link link-c" /><div className="diagram-node node-share">✳<small>SHARE</small></div></div>
            <div className="approach-note note-bottom"><b>REPEAT</b><span>MAKE IT BETTER</span></div>
          </div>
          <div className="approach-copy">
            <span className="section-kicker">HOW WE THINK</span>
            <h2>Understand it.<br /><em>Build it. Own it.</em></h2>
            <p>Technology becomes easier to understand when you can see it, touch it, and make it work. Our learning experience is designed to move from the fundamentals to practical results.</p>
            <div className="approach-steps">
              <div><b>01</b><span><strong>Learn the fundamentals</strong><small>Understand the concepts behind the technology.</small></span></div>
              <div><b>02</b><span><strong>Experiment in practice</strong><small>Use real components and guided projects.</small></span></div>
              <div><b>03</b><span><strong>Build your own ideas</strong><small>Develop confidence through making and testing.</small></span></div>
            </div>
            <a className="button button-dark" href="/courses/">Start learning <span>↗</span></a>
          </div>
        </section>

        <section className="workspace-section">
          <div className="workspace-heading"><span className="section-kicker">BEHIND THE SCENES</span><h2>Everything works<br /><em>better together.</em></h2></div>
          <div className="workspace-copy"><p>Our team uses dedicated workspaces to keep products, stock, fulfilment, and day-to-day operations connected.</p><div className="workspace-links">{workspace.map((item) => <a key={item.title} href={item.href}><span className="workspace-link-icon">{item.icon}</span><span><strong>{item.title}</strong><small>{item.text}</small></span><b>↗</b></a>)}</div></div>
        </section>

        <section className="quote-section"><div className="quote-mark">“</div><p>The goal is not only to learn how something works. It is to become confident enough to make it work yourself.</p><span>THE LEARN ME MINDSET</span><div className="quote-decoration">✳</div></section>

        <section className="faq-section" id="faq">
          <div className="faq-intro"><span className="section-kicker">GOOD TO KNOW</span><h2>Questions?<br /><em>Start here.</em></h2><p>Need a little more information before you begin? Here are a few useful details.</p><a className="text-link" href="mailto:Learn.me.schooldz@gmail.com">Ask us directly <span>↗</span></a></div>
          <div className="faq-list">{faqs.map((faq, index) => <div className={`faq-item ${openFaq === index ? 'faq-item-open' : ''}`} key={faq.question}><button type="button" onClick={() => setOpenFaq((current) => current === index ? null : index)} aria-expanded={openFaq === index}><span><small>0{index + 1}</small>{faq.question}</span><b>{openFaq === index ? '−' : '+'}</b></button>{openFaq === index && <p>{faq.answer}</p>}</div>)}</div>
        </section>

        <section className="contact-banner" id="contact"><div><span className="section-kicker">LET’S MAKE SOMETHING HAPPEN</span><h2>Your next idea<br />starts <em>right here.</em></h2><p>Tell us what you want to learn, what you want to build, or what you are looking for.</p></div><div className="contact-banner-actions"><a className="button button-light" href="mailto:Learn.me.schooldz@gmail.com">Talk to our team <span>↗</span></a><span>We’re happy to help you find the right next step.</span></div><div className="contact-banner-orbit" /></section>
      </main>

      <footer className="landing-footer">
        <div className="footer-main"><div className="footer-brand-col"><a className="landing-brand footer-brand" href="/" onClick={goHome}><img src="/static/index/learn-me-logo.png" alt="Learn Me logo" /><span><strong>Learn Me</strong><small>TAKE UP YOUR MIND</small></span></a><p>Practical learning, creative thinking, and electronics for curious minds.</p><span className="footer-location">ALGERIA · SCHOOL & ELECTRONICS</span></div>
          <div className="footer-column"><strong>Explore</strong><a href={storeHref}>Electronics store</a><a href="/formations/">Formations</a><a href="/courses/">Courses</a><a href="/articles/">Articles & resources</a></div>
          <div className="footer-column"><strong>Workspaces</strong><a href="/stock/">Stock management</a><a href="/management/">Team workspace</a><a href="/admin/">Staff access</a></div>
          <div className="footer-column footer-contact"><strong>Get in touch</strong><a href="tel:+213540175075">0540 17 50 75</a><a href="mailto:Learn.me.schooldz@gmail.com">Learn.me.schooldz@gmail.com</a><a href="https://t.me/learnmeschool" target="_blank" rel="noreferrer">Telegram ↗</a><a href="https://www.tiktok.com/@learn_me_dz" target="_blank" rel="noreferrer">TikTok ↗</a><a href="https://www.instagram.com/learn_me_dz" target="_blank" rel="noreferrer">Instagram ↗</a></div>
        </div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} Learn Me. All rights reserved.</span><span>Stay curious. Keep building. <b>✳</b></span><a href="#top" onClick={(event) => { event.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Back to top ↑</a></div>
      </footer>
    </div>
  )
}

export default App
