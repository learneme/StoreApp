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

const IconArrow = ({ size = 16 }: { size?: number }) => <Svg size={size}><path d="M7 17 17 7" /><path d="M8 7h9v9" /></Svg>
const IconBook = ({ size = 20 }: { size?: number }) => (
  <Svg size={size}>
    <path d="M12 6.6C10.4 5.1 8.1 4.5 4.8 4.5v13.2c3.3 0 5.6.6 7.2 2.1 1.6-1.5 3.9-2.1 7.2-2.1V4.5c-3.3 0-5.6.6-7.2 2.1Z" />
    <path d="M12 6.6v13.2" />
  </Svg>
)
const IconCode = () => <Svg><path d="m9 8-4 4 4 4M15 8l4 4-4 4" /></Svg>
const IconWifi = () => (
  <Svg>
    <path d="M4.5 10.5a11 11 0 0 1 15 0M7.5 13.8a7 7 0 0 1 9 0M10.4 17a3.2 3.2 0 0 1 3.2 0" />
    <path d="M12 20h.01" />
  </Svg>
)
const IconBot = () => (
  <Svg>
    <rect x="4.5" y="8" width="15" height="11" rx="3" />
    <path d="M12 4.5V8M8.5 13h.01M15.5 13h.01M9 16h6" />
  </Svg>
)
const IconLayers = ({ size = 18 }: { size?: number }) => (
  <Svg size={size}>
    <path d="m12 3 8.5 4.5L12 12 3.5 7.5 12 3Z" />
    <path d="m3.5 12 8.5 4.5 8.5-4.5M3.5 16.5 12 21l8.5-4.5" />
  </Svg>
)
const IconCheck = ({ size = 16 }: { size?: number }) => <Svg size={size}><path d="m4.5 12.5 5 5 10-11" /></Svg>
const IconSparkles = ({ size = 18 }: { size?: number }) => (
  <Svg size={size}>
    <path d="m12 3 1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3Z" />
    <path d="M18.5 15.5 19 17l1.5.5-1.5.5-.5 1.5-.5-1.5L16.5 17l1.5-.5.5-1Z" />
  </Svg>
)
const IconCompass = () => (
  <Svg>
    <circle cx="12" cy="12" r="9" />
    <path d="m15.5 8.5-2.1 4.9-4.9 2.1 2.1-4.9 4.9-2.1Z" />
  </Svg>
)
const IconUsers = ({ size = 18 }: { size?: number }) => (
  <Svg size={size}>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.2a3.2 3.2 0 0 1 0 5.6M17 19a6 6 0 0 0-2.2-4.6" />
  </Svg>
)
const IconClock = () => (
  <Svg>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 1.8" />
  </Svg>
)
const IconMail = ({ size = 18 }: { size?: number }) => (
  <Svg size={size}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3.5 7 8.5 6 8.5-6" />
  </Svg>
)

const tracks = [
  {
    icon: <IconBook />,
    tag: 'Foundation',
    level: 'Beginner',
    title: 'Electronics foundations',
    body: 'Build a solid mental model of voltage, current, and components before you touch a project.',
    topics: ['Circuits', 'Components', 'Measurement'],
    tone: '',
  },
  {
    icon: <IconCode />,
    tag: 'Programming',
    level: 'Beginner to intermediate',
    title: 'Arduino & programming',
    body: 'Write code, read inputs, and control real hardware with projects that respond to the world.',
    topics: ['Sketch basics', 'Inputs', 'Control'],
    tone: 'purple',
  },
  {
    icon: <IconWifi />,
    tag: 'Connected',
    level: 'Intermediate',
    title: 'IoT & connected devices',
    body: 'Connect projects to the internet, send sensor data, and build dashboards that tell a story.',
    topics: ['Networking', 'Sensors', 'Data'],
    tone: '',
  },
  {
    icon: <IconBot />,
    tag: 'Automation',
    level: 'Intermediate to advanced',
    title: 'Robotics & automation',
    body: 'Combine motors, sensors, and control logic into machines that move and make decisions.',
    topics: ['Motors', 'Control', 'Integration'],
    tone: 'orange',
  },
]

const steps = [
  {
    number: '01',
    title: 'Choose a path',
    body: 'Start with the track that matches where you are and where you want to go.',
  },
  {
    number: '02',
    title: 'Join a formation',
    body: 'Courses open through our live formations, so you learn with instructors and other students.',
  },
  {
    number: '03',
    title: 'Practice with real parts',
    body: 'Use real components and guided exercises instead of slides and simulations.',
  },
  {
    number: '04',
    title: 'Build your project',
    body: 'Finish with something that works — and the confidence to keep making.',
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
            <a href="/courses/" aria-current="page" onClick={closeMenu}>Courses</a>
            <a href="/store/" onClick={closeMenu}>Store</a>
            <a href="/articles/" onClick={closeMenu}>Articles</a>
          </nav>
          <div className="header-actions">
            <LanguageSwitcher />
            <a className="btn btn-primary btn-small" href="/formations/" onClick={closeMenu}>
              Join Learn Me <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      </header>

      <main className="lm-main">
        <section className="lm-hero">
          <div className="lm-wrap lm-hero-grid">
            <div className="lm-hero-copy">
              <div className="eyebrow"><span className="eyebrow-dot" /> LEARN ME · COURSES</div>
              <h1 className="lm-title">Learn step by step.<br /><span className="accent">Build without limits.</span></h1>
              <p>Structured course paths that turn curiosity into confidence — from your first circuit to connected devices and automation.</p>
              <div className="lm-hero-actions">
                <a className="btn btn-primary" href="/formations/">Start your learning journey <IconArrow /></a>
                <a className="text-btn" href="#paths">Explore learning paths <span aria-hidden="true">→</span></a>
              </div>
              <div className="lm-proof">
                <span className="lm-proof-mark"><IconCompass /></span>
                <div>
                  <b>Guided by real instructors.</b>
                  <small>Hands-on from the very first session.</small>
                </div>
              </div>
            </div>

            <div className="lm-hero-art">
              <div className="lm-art-orbit one" />
              <div className="lm-art-orbit two" />
              <div className="course-path-card">
                <div className="course-path-top">
                  <span className="path-badge">YOUR LEARNING PATH</span>
                  <span className="path-icon"><IconLayers size={18} /></span>
                </div>
                <div className="path-steps">
                  {['Discover', 'Experiment', 'Build', 'Master'].map((step, index) => (
                    <div className={`path-step ${index === 2 ? 'current' : ''}`} key={step}>
                      <span className="path-node">{index + 1}</span>
                      <div>
                        <b>{step}</b>
                        <small>{['Find your level', 'Try real parts', 'Make it work', 'Go further'][index]}</small>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="path-progress"><span /></div>
              </div>
              <div className="lm-art-chip a">
                <span className="chip-icon"><IconUsers size={18} /></span>
                <div><b>Small groups</b><small>Learn with support</small></div>
              </div>
              <div className="lm-art-chip b orange">
                <span className="chip-icon"><IconSparkles size={18} /></span>
                <div><b>Real components</b><small>Build as you learn</small></div>
              </div>
              <div className="lm-art-dots a" />
              <div className="lm-art-dots b" />
            </div>
          </div>
        </section>

        <div className="course-notice-wrap">
          <div className="lm-wrap">
            <div className="lm-notice">
              <IconClock />
              <div>
                <b>Courses are opening soon.</b>
                <p>The dedicated course workspace is being prepared. Until then, every learning path starts with a live formation at Learn Me.</p>
              </div>
              <a className="btn btn-ghost btn-small" href="/formations/">See formations <IconArrow /></a>
            </div>
          </div>
        </div>

        <section className="lm-section" id="paths">
          <div className="lm-wrap">
            <div className="lm-section-head">
              <div>
                <div className="section-kicker">LEARNING PATHS</div>
                <h2 className="lm-title">Choose a path. <span className="accent">Grow at your pace.</span></h2>
              </div>
              <p>Each path starts with the fundamentals and builds toward a project you can show, use, and improve.</p>
            </div>
            <div className="track-grid">
              {tracks.map((track) => (
                <article className="track-card" key={track.title}>
                  <div className="track-top">
                    <span className={`lm-card-icon ${track.tone}`.trim()}>{track.icon}</span>
                    <span className="track-level">{track.level}</span>
                  </div>
                  <span className="track-tag">{track.tag}</span>
                  <h3>{track.title}</h3>
                  <p>{track.body}</p>
                  <div className="track-topics">
                    {track.topics.map((topic) => <span key={topic}>{topic}</span>)}
                  </div>
                  <a className="track-link" href="/formations/">
                    Start with a formation <IconArrow size={15} />
                  </a>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="lm-section tint">
          <div className="lm-wrap">
            <div className="lm-section-head">
              <div>
                <div className="section-kicker">HOW IT WORKS</div>
                <h2 className="lm-title">A clear route from <span className="accent">idea to project.</span></h2>
              </div>
              <p>No endless theory. Each step gives you something to try, understand, and keep.</p>
            </div>
            <div className="lm-steps">
              {steps.map((step) => (
                <div className="lm-step" key={step.number}>
                  <span>{step.number}</span>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </div>
              ))}
            </div>
            <div className="lm-stats course-stats">
              <div className="lm-stat">
                <span className="stat-icon"><IconUsers /></span>
                <div><b>Small groups</b><small>Space to ask questions and get feedback.</small></div>
              </div>
              <div className="lm-stat">
                <span className="stat-icon"><IconLayers /></span>
                <div><b>Real components</b><small>Practice on the same parts used in projects.</small></div>
              </div>
              <div className="lm-stat">
                <span className="stat-icon"><IconCheck /></span>
                <div><b>Project-led</b><small>Finish with something you built yourself.</small></div>
              </div>
            </div>
          </div>
        </section>

        <section className="lm-section">
          <div className="lm-wrap">
            <div className="lm-cta">
              <div className="lm-cta-copy">
                <div className="section-kicker light">READY WHEN YOU ARE</div>
                <h2 className="lm-title">Your next skill starts<br /><em>with one formation.</em></h2>
                <p>Pick a formation, meet the team, and start building. Everything you need is already here.</p>
              </div>
              <div className="lm-cta-actions">
                <a className="btn btn-white" href="/formations/">Explore formations <span aria-hidden="true">↗</span></a>
                <span><IconMail size={16} /> Have a question? <a href={`mailto:${contacts.email}`}>Talk to our team.</a></span>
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
