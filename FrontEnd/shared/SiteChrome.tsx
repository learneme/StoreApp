import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { getAccount, guestAccount, signOut } from './account'
import type { SiteAccount } from './account'
import type { Lang } from './localizer'
import { translate } from './localizer'

type Section = 'home' | 'formations' | 'courses' | 'store' | 'articles' | 'stock' | 'management'
const navigation: [Section, string, string, string][] = [
  ['home', '/', 'Home', 'الرئيسية'],
  ['formations', '/formations/', 'Formations', 'الدورات'],
  ['store', '/store/', 'Store', 'المتجر'],
  ['articles', '/articles/', 'Articles', 'المقالات'],
]
const workspaces = [
  ['/admin/', 'Overview', 'نظرة عامة'], ['/formations/?workspace=1', 'Formations', 'الدورات'],
  ['/store/?workspace=1', 'Store', 'المتجر'], ['/stock/', 'Stock', 'المخزون'],
  ['/articles/?view=manage', 'Articles', 'المقالات'], ['/management/', 'Team', 'الفريق'],
]

export function SiteHeader({ current, lang, onLanguage, actions, onLogin, staff }: {
  current: Section; lang: Lang; onLanguage: (language: Lang) => void;
  actions?: ReactNode; onLogin?: () => void; staff?: boolean
}) {
  const [menu, setMenu] = useState(false)
  const [accountMenu, setAccountMenu] = useState(false)
  const [account, setAccount] = useState<SiteAccount>(guestAccount)
  const [error, setError] = useState('')
  const header = useRef<HTMLElement>(null)
  const tr = (en: string, ar: string) => lang === 'ar' ? ar : translate(en, lang)
  useEffect(() => {
    let active = true
    const refresh = () => { void getAccount().then(value => { if (active) setAccount(value) }).catch(() => { if (active) setAccount(guestAccount) }) }
    refresh()
    window.addEventListener('learnme:account', refresh)
    window.addEventListener('focus', refresh)
    return () => { active = false; window.removeEventListener('learnme:account', refresh); window.removeEventListener('focus', refresh) }
  }, [])
  useEffect(() => {
    if (!menu && !accountMenu) return
    const close = (event: PointerEvent) => { if (!header.current?.contains(event.target as Node)) { setMenu(false); setAccountMenu(false) } }
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { setMenu(false); setAccountMenu(false) } }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', key) }
  }, [menu, accountMenu])
  return <>
    <a href="#main-content" className="lm-skip" data-no-translate>{tr('Skip to content', 'انتقل إلى المحتوى')}</a>
    <header className="lm-site-header" ref={header} data-no-translate>
      <div className="lm-header-inner">
        <a className="lm-site-brand" href="/" aria-label={tr('Learn Me home', 'الرئيسية Learn Me')}>
          <img src="/static/index/learn-me-logo.png" alt="Learn Me" width="72" height="56" />
        </a>
        <nav className={`lm-site-nav ${menu ? 'is-open' : ''}`} id="lm-site-navigation" aria-label={tr('Main navigation', 'التنقل الرئيسي')}>
          {navigation.map(([id, href, en, ar]) => <a key={id} href={href} aria-current={id === current || (id === 'formations' && current === 'courses') ? 'page' : undefined}>{tr(en, ar)}</a>)}
        </nav>
        <div className="lm-site-actions">
          <div className="lm-site-language" role="group" aria-label={tr('Language', 'اللغة')}>
            <button type="button" lang="en" aria-pressed={lang === 'en'} onClick={() => onLanguage('en')}>EN</button>
            <button type="button" lang="fr" aria-pressed={lang === 'fr'} onClick={() => onLanguage('fr')}>FR</button>
            <button type="button" lang="ar" aria-pressed={lang === 'ar'} onClick={() => onLanguage('ar')}>ع</button>
          </div>
          {actions}
          {account.authenticated || staff ? <div className="lm-account">
            <button type="button" className="lm-account-trigger" onClick={() => { setAccountMenu(!accountMenu); setMenu(false) }} aria-expanded={accountMenu} aria-controls="lm-account-menu">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21v-2a8 8 0 0 1 16 0v2" /></svg>
              <span>{account.is_staff || staff ? tr('Workspace', 'مساحة العمل') : tr('Account', 'حسابي')}</span>
            </button>
            {accountMenu && <div className="lm-account-menu" id="lm-account-menu">
              {account.name && <div className="lm-account-name">{account.name}</div>}
              {account.is_staff || staff
                ? workspaces.map(([href, en, ar]) => <a key={href} href={href}>{tr(en, ar)}</a>)
                : <><a href="/formations/?account=1">{tr('My learning', 'تعلمي')}</a><a href="/store/?account=1">{tr('My purchases', 'مشترياتي')}</a></>}
              <button type="button" onClick={() => void signOut().catch(err => setError(err.message))}>{tr('Sign out', 'تسجيل الخروج')}</button>
              {error && <p role="alert">{error}</p>}
            </div>}
          </div> : onLogin
            ? <button type="button" className="lm-sign-in" onClick={onLogin}>{tr('Sign in', 'تسجيل الدخول')}</button>
            : <a className="lm-sign-in" href="/formations/?signin=1">{tr('Sign in', 'تسجيل الدخول')}</a>}
          <button type="button" className="lm-menu-toggle" onClick={() => { setMenu(!menu); setAccountMenu(false) }} aria-expanded={menu} aria-controls="lm-site-navigation" aria-label={tr('Toggle navigation', 'فتح القائمة')}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">{menu ? <path d="m6 6 12 12M6 18 18 6" /> : <path d="M4 6h16M4 12h16M4 18h16" />}</svg>
          </button>
        </div>
      </div>
    </header>
  </>
}

export function SiteFooter({ lang }: { lang: Lang }) {
  const tr = (en: string, ar: string) => lang === 'ar' ? ar : translate(en, lang)
  return <footer className="lm-site-footer" data-no-translate>
    <div className="lm-footer-inner">
      <div><a className="lm-footer-brand" href="/">Learn Me</a><p>{tr('Learning, electronics, and practical ideas.', 'تعلّم، إلكترونيات، وأفكار عملية.')}</p><span>{tr('Algeria', 'الجزائر')}</span></div>
      <nav aria-label={tr('Explore Learn Me', 'استكشف Learn Me')}>{navigation.map(([id, href, en, ar]) => <a key={id} href={href}>{tr(en, ar)}</a>)}</nav>
      <div className="lm-footer-contact"><a href="mailto:Learn.me.schooldz@gmail.com">Learn.me.schooldz@gmail.com</a><a href="tel:+213540175075" dir="ltr">0540 17 50 75</a><div><a href="https://www.instagram.com/learn_me_dz" target="_blank" rel="noreferrer">Instagram</a><a href="https://t.me/learnmeschool" target="_blank" rel="noreferrer">Telegram</a></div></div>
    </div>
    <div className="lm-footer-bottom"><span>© Learn Me</span><a href="#top">{tr('Back to top', 'العودة للأعلى')} ↑</a></div>
  </footer>
}
