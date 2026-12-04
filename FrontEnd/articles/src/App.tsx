import { useState } from 'react'
import type { ReactNode } from 'react'
import logo from './assets/learn-me-logo.png'
import { LanguageSwitcher } from './lib/i18n'
import './App.css'

const contacts = {
  phone: '0540 17 50 75',
  email: 'Learn.me.schooldz@gmail.com',
  telegram: 'https://t.me/learnmeschool',
  tiktok: 'https://www.tiktok.com/@learn_me_dz',
  instagram: 'https://www.instagram.com/learn_me_dz',
}

function Svg({ children, size = 18, className }: { children: ReactNode; size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

const IconArrow = () => <Svg size={16}><path d="M7 17 17 7" /><path d="M8 7h9v9" /></Svg>
const IconBook = ({ size = 20 }: { size?: number }) => (
  <Svg size={size}>
    <path d="M12 6.6C10.4 5.1 8.1 4.5 4.8 4.5v13.2c3.3 0 5.6.6 7.2 2.1 1.6-1.5 3.9-2.1 7.2-2.1V4.5c-3.3 0-5.6.6-7.2 2.1Z" />
    <path d="M12 6.6v13.2" />
  </Svg>
)
const IconCpu = () => (
  <Svg>
    <rect x="7" y="7" width="10" height="10" rx="2" />
    <path d="M9.5 3v2.5M14.5 3v2.5M9.5 18.5V21M14.5 18.5V21M3 9.5h2.5M3 14.5h2.5M18.5 9.5H21M18.5 14.5H21" />
  </Svg>
)
const IconRadio = () => (
  <Svg>
    <circle cx="12" cy="12" r="2" />
    <path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 15.5a5 5 0 0 0 0-7M5.5 5.5a9 9 0 0 0 0 13M18.5 18.5a9 9 0 0 0 0-13" />
  </Svg>
)
const IconTool = () => (
  <Svg>
    <path d="M14.7 6.3a4 4 0 0 0-5.2 5.2L4 17v3h3l5.5-5.5a4 4 0 0 0 5.2-5.2l-2.6 2.6-2.4-2.4 2-3.2Z" />
  </Svg>
)
const IconBot = () => (
  <Svg>
    <rect x="4.5" y="8" width="15" height="11" rx="3" />
    <path d="M12 4.5V8M8.5 13h.01M15.5 13h.01M9 16h6" />
  </Svg>
)
const IconLayers = () => (
  <Svg>
    <path d="m12 3 8.5 4.5L12 12 3.5 7.5 12 3Z" />
    <path d="m3.5 12 8.5 4.5 8.5-4.5M3.5 16.5 12 21l8.5-4.5" />
  </Svg>
)
const IconSparkles = ({ size = 18 }: { size?: number }) => (
  <Svg size={size}>
    <path d="m12 3 1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3Z" />
    <path d="M18.5 15.5 19 17l1.5.5-1.5.5-.5 1.5-.5-1.5L16.5 17l1.5-.5.5-1Z" />
  </Svg>
)
const IconLightbulb = ({ size = 18 }: { size?: number }) => (
  <Svg size={size}>
    <path d="M9 18h6M10 21h4" />
    <path d="M8.2 14.5A6 6 0 1 1 15.8 14.5c-.9.7-1.3 1.6-1.3 2.5h-5c0-.9-.4-1.8-1.3-2.5Z" />
  </Svg>
)
const IconCheck = ({ size = 16 }: { size?: number }) => (
  <Svg size={size}><path d="m4.5 12.5 5 5 10-11" /></Svg>
)
const IconMail = ({ size = 18 }: { size?: number }) => (
  <Svg size={size}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3.5 7 8.5 6 8.5-6" />
  </Svg>
)
const IconCompass = () => (
  <Svg>
    <circle cx="12" cy="12" r="9" />
    <path d="m15.5 8.5-2.1 4.9-4.9 2.1 2.1-4.9 4.9-2.1Z" />
  </Svg>
)

const topics = [
  {
    icon: <IconCpu />,
    tag: 'Foundations',
    title: 'Electronics fundamentals',
    body: 'Voltage, current, resistance, and the ideas behind every circuit you will ever build.',
    tone: '',
  },
  {
    icon: <IconBook />,
    tag: 'Microcontrollers',
    title: 'Arduino & microcontrollers',
    body: 'Boards, pins, sketches, and the first programmable project that makes it all click.',
    tone: 'purple',
  },
  {
    icon: <IconRadio />,
    tag: 'Sensors',
    title: 'Sensors & modules',
    body: 'Measure the world around you and turn real readings into useful, visible actions.',
    tone: '',
  },
  {
    icon: <IconTool />,
    tag: 'Workshop',
    title: 'Tools & workshop',
    body: 'The right tools, safe habits, and a bench setup that lets you build without friction.',
    tone: 'orange',
  },
  {
    icon: <IconBot />,
    tag: 'Robotics',
    title: 'Robotics & automation',
    body: 'Motors, control, and the systems that let a project move and respond on its own.',
    tone: 'orange',
  },
  {
    icon: <IconLayers />,
    tag: 'Project notes',
    title: 'Build logs & project notes',
    body: 'Honest notes from real builds: what worked, what failed, and what to try next time.',
    tone: 'slate',
  },
]

function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)

  return (
    <div className="lm-page" id="top">
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="/" aria-label="Learn Me home">
            <img src={logo} alt="Learn Me logo" />
          </a>
          <button
            className="icon-btn"
            type="button"
            aria-label="Toggle navigation"
            aria-controls="primary-nav"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((value) => !value)}
          >
            <span /> <span /> <span />
          </button>
          <nav id="primary-nav" className={`main-nav ${menuOpen ? 'open' : ''}`} aria-label="Main navigation">
            <a href="/" onClick={closeMenu}>Home</a>
            <a href="/formations/" onClick={closeMenu}>Formations</a>
            <a href="/courses/" onClick={closeMenu}>Courses</a>
            <a href="/store/" onClick={closeMenu}>Store</a>
            <a href="/articles/" aria-current="page" onClick={closeMenu}>Articles</a>
          </nav>
          <div className="header-actions">
            <LanguageSwitcher />
            <a className="btn btn-primary btn-small" href="/formations/" onClick={closeMenu}>
              Explore formations <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      </header>

      <main className="lm-main">
        <section className="lm-hero">
          <div className="lm-wrap lm-hero-grid">
            <div className="lm-hero-copy">
              <div className="eyebrow"><span className="eyebrow-dot" /> LEARN ME · KNOWLEDGE HUB</div>
              <h1 className="lm-title">Ideas worth<br /><span className="accent">building</span><br />on.</h1>
              <p>Practical guides, clear explanations, and project notes for curious minds and makers. The Learn Me library is growing — here is what is taking shape.</p>
              <div className="lm-hero-actions">
                <a className="btn btn-primary" href="#library">Browse the library <IconArrow /></a>
                <a className="text-btn" href="/formations/">Learn with a formation <span aria-hidden="true">→</span></a>
              </div>
              <div className="lm-proof">
                <span className="lm-proof-mark"><IconSparkles /></span>
                <div>
                  <b>Practical. Clear. Made for makers.</b>
                  <small>Written around real projects and real components.</small>
                </div>
              </div>
            </div>

            <div className="lm-hero-art">
              <div className="lm-art-orbit one" />
              <div className="lm-art-orbit two" />
              <div className="article-preview">
                <div className="article-preview-top">
                  <span className="preview-badge">FEATURED GUIDE</span>
                  <span className="preview-dots" aria-hidden="true">•••</span>
                </div>
                <span className="preview-icon"><IconLightbulb size={22} /></span>
                <h2>What is a circuit, really?</h2>
                <p>A closed path, a source, and a few components. Start with the idea that makes the rest click.</p>
                <div className="preview-meta">
                  <span>6 min read</span>
                  <span>Foundations</span>
                </div>
                <div className="preview-line"><span /></div>
              </div>
              <div className="lm-art-chip a">
                <span className="chip-icon"><IconBook size={18} /></span>
                <div><b>Guides</b><small>Clear and practical</small></div>
              </div>
              <div className="lm-art-chip b orange">
                <span className="chip-icon"><IconLightbulb size={18} /></span>
                <div><b>Project notes</b><small>Learn from real builds</small></div>
              </div>
              <div className="lm-art-dots a" />
              <div className="lm-art-dots b" />
            </div>
          </div>
        </section>

        <section className="lm-section">
          <div className="lm-wrap">
            <div className="lm-feature">
              <div className="lm-feature-body">
                <div className="section-kicker">START HERE</div>
                <h3>What is a circuit, really?</h3>
                <p>A circuit is a closed path that lets electric current flow from a source, through components, and back again. Understand that one idea and a lot of electronics starts to make sense.</p>
                <ul>
                  <li><IconCheck /> <span>Every component has a job: to resist, store, switch, or measure.</span></li>
                  <li><IconCheck /> <span>A complete path is required — break it anywhere and the current stops.</span></li>
                  <li><IconCheck /> <span>Real circuits are drawn as diagrams so you can plan before you build.</span></li>
                </ul>
                <div className="feature-actions">
                  <a className="btn btn-primary btn-small" href="/formations/">Explore formations <IconArrow /></a>
                  <a className="text-btn" href="mailto:Learn.me.schooldz@gmail.com?subject=Learn%20Me%20article%20question">Ask us a question <span aria-hidden="true">↗</span></a>
                </div>
              </div>
              <aside className="lm-feature-aside">
                <div className="lm-note">
                  <IconBook />
                  <div><b>Beginner friendly</b><small>No previous electronics experience needed.</small></div>
                </div>
                <div className="lm-note">
                  <IconTool />
                  <div><b>No special tools needed</b><small>A breadboard, a few parts, and curiosity.</small></div>
                </div>
                <div className="lm-note">
                  <IconCompass />
                  <div><b>Pair it with a formation</b><small>Put the idea to work with guided practice.</small></div>
                </div>
              </aside>
            </div>
          </div>
        </section>

        <section className="lm-section tint" id="library">
          <div className="lm-wrap">
            <div className="lm-section-head">
              <div>
                <div className="section-kicker">THE LIBRARY</div>
                <h2 className="lm-title">Built around <span className="accent">real practice.</span></h2>
              </div>
              <p>Small, focused collections that connect theory to the bench. New guides are added as the school grows.</p>
            </div>
            <div className="lm-card-grid">
              {topics.map((topic) => (
                <article className="lm-card" key={topic.title}>
                  <div className="lm-card-top">
                    <span className={`lm-card-icon ${topic.tone}`.trim()}>{topic.icon}</span>
                    <span className="lm-card-tag">{topic.tag}</span>
                  </div>
                  <h3>{topic.title}</h3>
                  <p>{topic.body}</p>
                  <div className="lm-card-foot">
                    <span className="lm-card-status"><span className="status-dot" /> In preparation</span>
                    <span className="arrow"><IconArrow /></span>
                  </div>
                </article>
              ))}
            </div>
            <div className="library-note">
              <IconMail />
              <p>Looking for a specific topic? <a href="mailto:Learn.me.schooldz@gmail.com?subject=Learn%20Me%20article%20suggestion">Suggest an article or resource</a> and we will add it to the list.</p>
            </div>
          </div>
        </section>

        <section className="lm-section">
          <div className="lm-wrap">
            <div className="lm-cta">
              <div className="lm-cta-copy">
                <div className="section-kicker light">KEEP LEARNING</div>
                <h2 className="lm-title">Reading is a start.<br /><em>Building is the next step.</em></h2>
                <p>Join a formation to put the ideas into practice with real components, guided projects, and support from the Learn Me team.</p>
              </div>
              <div className="lm-cta-actions">
                <a className="btn btn-white" href="/formations/">Explore formations <span aria-hidden="true">↗</span></a>
                <span>Not sure where to begin? We are happy to help you choose.</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-main">
          <div className="footer-brand">
            <a className="brand" href="/"><img src={logo} alt="Learn Me logo" /><span><strong>Learn Me</strong><small>ELECTRONICS STORE</small></span></a>
            <p>Electronics for learners, makers, and curious minds.</p>
            <b>TAKE UP YOUR MIND</b>
          </div>
          <div>
            <h4>Explore</h4>
            <a href="/">Home</a>
            <a href="/formations/">Formations</a>
            <a href="/courses/">Courses</a>
            <a href="/articles/">Resources</a>
            <a href="/store/">Store</a>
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
          <a href="#top">Back to top ↗</a>
        </div>
      </footer>
    </div>
  )
}

export default App
