import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, Check, Clock3, Edit3, LayoutDashboard, Menu, Plus, Search, Share2, SlidersHorizontal, Star, Trash2, X } from 'lucide-react'
import DOMPurify from 'dompurify'
import logo from './assets/learn-me-logo.png'
import { LanguageSwitcher, useI18n } from './lib/i18n'
import { allPages, api, articleHref, editHref, errorMessage, home } from './lib/api'
import type { Article, Page, Stats, Taxonomy, User } from './types'
import ArticleCard, { Cover } from './components/ArticleCard'
import { articleLanguage, articleText, dateLabel } from './lib/article'
import './App.css'

const ArticleEditor = lazy(() => import('./components/ArticleEditor'))
const params = new URLSearchParams(window.location.search)
const initialSlug = params.get('article') || (window.location.pathname.startsWith('/articles/')
  ? decodeURIComponent(window.location.pathname.split('/').filter(Boolean)[1] || '') : '')
type Remote<T> = { key: string; value: T | null; error: string }

function Loading() {
  return <div className="loading-state" role="status"><span className="spinner" /> Loading…</div>
}
function ErrorNotice({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="notice error" role="alert">{message}{retry && <button className="text-btn" onClick={retry}>Try again</button>}</div>
}
function Pagination({ page, count, next, onPage }: { page: number; count: number; next: boolean; onPage: (page: number) => void }) {
  const { lang } = useI18n()
  if (page === 1 && !next) return null
  return <nav className="pagination" aria-label="Article pages" data-no-translate>
    <button className="btn btn-outline btn-small" disabled={page === 1} onClick={() => onPage(page - 1)}><ArrowLeft size={16} /> {lang === 'ar' ? 'السابق' : 'Previous'}</button>
    <span>{lang === 'ar' ? 'الصفحة' : 'Page'} {page} · {count} {lang === 'ar' ? 'مقال' : 'articles'}</span>
    <button className="btn btn-outline btn-small" disabled={!next} onClick={() => onPage(page + 1)}>{lang === 'ar' ? 'التالي' : 'Next'} <ArrowRight size={16} /></button>
  </nav>
}

function Library({ categories, tags }: { categories: Taxonomy[]; tags: Taxonomy[] }) {
  const { lang } = useI18n()
  const tr = (en: string, ar: string) => lang === 'ar' ? ar : en
  const [search, setSearch] = useState(params.get('q') || '')
  const [query, setQuery] = useState(search)
  const [category, setCategory] = useState(params.get('category') || '')
  const [tag, setTag] = useState(params.get('tag') || '')
  const [language, setLanguage] = useState(params.get('language') || '')
  const [ordering, setOrdering] = useState(params.get('ordering') || '-published_at')
  const [page, setPage] = useState(Number(params.get('page')) > 0 ? Number(params.get('page')) : 1)
  const [result, setResult] = useState<Remote<Page<Article>> | null>(null)
  const [featured, setFeatured] = useState<Article | null>(null)
  const [retry, setRetry] = useState(0)
  const [showFilters, setShowFilters] = useState(false)
  const requestKey = JSON.stringify([query, category, tag, language, ordering, page, retry])
  const loading = result?.key !== requestKey
  const data = loading ? null : result?.value
  const error = loading ? '' : result?.error
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setQuery(search)
      if (query !== search) setPage(1)
    }, 300)
    return () => window.clearTimeout(timeout)
  }, [search, query])
  useEffect(() => {
    const controller = new AbortController()
    const queryParams = new URLSearchParams({ q: query, category, tag, language, ordering, page: String(page), status: 'live' })
    const visibleParams = new URLSearchParams(queryParams)
    visibleParams.delete('status')
    for (const [key, value] of [...visibleParams.entries()]) if (!value || (key === 'page' && value === '1')) visibleParams.delete(key)
    window.history.replaceState(null, '', `${home}?${visibleParams}`)
    api<Page<Article>>(`/articles/?${queryParams}`, { signal: controller.signal })
      .then(value => setResult({ key: requestKey, value, error: '' }))
      .catch(err => { if (!controller.signal.aborted) setResult({ key: requestKey, value: null, error: errorMessage(err) }) })
    return () => controller.abort()
  }, [query, category, tag, language, ordering, page, requestKey])
  useEffect(() => {
    const controller = new AbortController()
    api<Article | null>('/articles/featured/', { signal: controller.signal }).then(setFeatured).catch(() => {})
    return () => controller.abort()
  }, [])
  const filtered = Boolean(query || category || tag || language)
  const reset = () => { setSearch(''); setQuery(''); setCategory(''); setTag(''); setLanguage(''); setPage(1) }
  const changeFilter = (setter: (value: string) => void, value: string) => { setter(value); setPage(1) }
  return <main data-no-translate>
    <section className="blog-hero">
      <div className="lm-wrap">
        <div className="hero-topline"><span className="section-kicker">{tr('LEARN ME / THE JOURNAL', 'LEARN ME / المدونة')}</span><span>{tr('Stay curious. Keep building.', 'ابق فضولياً. واصل الابتكار.')}</span></div>
        <div className="blog-hero-copy"><h1>{tr('Good ideas.', 'أفكار ملهمة.')}<br /><span>{tr('Made to be shared.', 'تستحق المشاركة.')}</span></h1>
          <p>{tr('Practical guides, fresh perspectives, and notes from the workbench. A little inspiration for your next big idea.', 'أدلة عملية، وأفكار جديدة، وملاحظات من ورشة العمل. جرعة إلهام لفكرتك الكبيرة القادمة.')}</p></div>
        {featured && <ArticleCard article={featured} featured />}
      </div>
    </section>
    <section className="lm-wrap library-section" id="library">
      <div className="library-heading"><div><span className="section-kicker">{tr('EXPLORE THE LIBRARY', 'استكشف المكتبة')}</span><h2>{tr('Find your next read.', 'اكتشف قراءتك القادمة.')}</h2></div>
        <div className="search-box"><Search size={19} /><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={tr('Search ideas, topics, articles…', 'ابحث عن أفكار، مواضيع، مقالات…')} aria-label={tr('Search articles', 'البحث عن مقالات')} /></div></div>
      <div className="category-bar">
        <div className="category-pills">
          <button className={!category ? 'active' : ''} onClick={() => changeFilter(setCategory, '')}>{tr('All stories', 'كل المقالات')}</button>
          {categories.map(item => <button key={item.id} className={category === item.slug ? 'active' : ''} onClick={() => changeFilter(setCategory, item.slug)}>{lang === 'ar' ? item.name_ar || item.name : item.name} <small>{item.article_count || 0}</small></button>)}
        </div>
        <button className={`filter-toggle ${showFilters || tag || language ? 'active' : ''}`} aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}><SlidersHorizontal size={16} />{tr('Filters', 'تصفية')}</button>
      </div>
      {showFilters && <div className="filter-panel">
        <label>{tr('Language', 'اللغة')}<select value={language} onChange={event => changeFilter(setLanguage, event.target.value)}>
          <option value="">{tr('All languages', 'كل اللغات')}</option><option value="en">English</option><option value="ar">العربية</option><option value="both">{tr('Bilingual', 'ثنائي اللغة')}</option>
        </select></label>
        <label>{tr('Tag', 'الوسم')}<select value={tag} onChange={event => changeFilter(setTag, event.target.value)}>
          <option value="">{tr('All tags', 'كل الوسوم')}</option>{tags.map(item => <option key={item.id} value={item.slug}>{lang === 'ar' ? item.name_ar || item.name : item.name}</option>)}
        </select></label>
        <label>{tr('Sort by', 'ترتيب حسب')}<select value={ordering} onChange={event => changeFilter(setOrdering, event.target.value)}>
          <option value="-published_at">{tr('Newest first', 'الأحدث أولاً')}</option><option value="published_at">{tr('Oldest first', 'الأقدم أولاً')}</option><option value="title">{tr('Title', 'العنوان')}</option>
        </select></label>
      </div>}
      <div className="results-heading"><span aria-live="polite">{loading ? tr('Finding stories…', 'جارٍ البحث…') : `${data?.count || 0} ${tr('articles to explore', 'مقال للاستكشاف')}`}</span>
        {filtered && <button className="text-btn" onClick={reset}><X size={14} /> {tr('Clear filters', 'مسح التصفية')}</button>}</div>
      {error ? <ErrorNotice message={error} retry={() => setRetry(value => value + 1)} /> : loading ? <Loading /> : data?.results.length
        ? <><div className="article-grid">{data.results.map(article => <ArticleCard key={article.id} article={article} />)}</div>
          <Pagination page={page} count={data.count} next={Boolean(data.next)} onPage={value => { setPage(value); document.getElementById('library')?.scrollIntoView() }} /></>
        : <div className="empty-state"><BookOpen size={38} /><h3>{filtered ? tr('No stories found.', 'لم نجد مقالات.') : tr('The next chapter is coming.', 'الفصل القادم قريباً.')}</h3>
          <p>{filtered ? tr('Try another search or explore a different topic.', 'جرّب بحثاً آخر أو استكشف موضوعاً مختلفاً.') : tr('New guides and stories will appear here as they are published.', 'ستظهر الأدلة والمقالات الجديدة هنا عند نشرها.')}</p>
          {filtered && <button className="btn btn-outline btn-small" onClick={reset}>{tr('Show all articles', 'عرض كل المقالات')}</button>}</div>}
    </section>
    <section className="lm-wrap"><div className="blog-callout"><BookOpen size={36} /><div><h2>{tr('From reading to doing.', 'من القراءة إلى التطبيق.')}</h2><p>{tr('Put your new ideas into practice with a Learn Me formation.', 'طبّق أفكارك الجديدة في دورات Learn Me.')}</p></div><a className="btn btn-primary" href="/formations/">{tr('Explore formations', 'استكشف الدورات')} <ArrowRight size={17} /></a></div></section>
  </main>
}

function Reader({ article, canEdit }: { article: Article; canEdit: boolean }) {
  const { lang } = useI18n()
  const tr = (en: string, ar: string) => lang === 'ar' ? ar : en
  const [chosen, setChosen] = useState<'en' | 'ar' | null>(null)
  const language = chosen || articleLanguage(article, lang)
  const [shared, setShared] = useState(false)
  const [shareError, setShareError] = useState('')
  const [progress, setProgress] = useState(0)
  const [now] = useState(() => Date.now())
  const bodyRef = useRef<HTMLDivElement>(null)
  const [headings, setHeadings] = useState<{ id: string; title: string }[]>([])
  const content = DOMPurify.sanitize(articleText(article, 'content', language))
  useEffect(() => {
    document.title = `${articleText(article, 'title', language)} | Learn Me`
    const nodes = bodyRef.current?.querySelectorAll('h2, h3') || []
    setHeadings(Array.from(nodes).map((node, index) => {
      node.id = `section-${index}`
      return { id: node.id, title: node.textContent || '' }
    }))
    const onScroll = () => {
      const body = bodyRef.current
      if (body) {
        const rect = body.getBoundingClientRect()
        setProgress(Math.min(100, Math.max(0, ((window.innerHeight - rect.top) / rect.height) * 100)))
      }
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [article, language, content])
  const scheduled = article.is_published && article.published_at && Date.parse(article.published_at) > now
  async function share() {
    try { await navigator.clipboard.writeText(new URL(articleHref(article.slug), window.location.origin).href); setShared(true); setShareError('') }
    catch { setShareError(tr('Copy the article address from your browser to share it.', 'انسخ عنوان المقال من المتصفح لمشاركته.')) }
  }
  return <main className="lm-wrap reader-page" data-no-translate>
    <div className="reading-progress" style={{ width: `${progress}%` }} />
    <div className="reader-nav"><a className="back-link" href={home}><ArrowLeft size={16} />{tr('All articles', 'كل المقالات')}</a>
      <div className="button-row">{canEdit && <a className="btn btn-outline btn-small" href={editHref(article.slug)}><Edit3 size={15} />{tr('Edit article', 'تعديل المقال')}</a>}
        <button className="btn btn-outline btn-small" onClick={() => void share()}>{shared ? <Check size={15} /> : <Share2 size={15} />}{shared ? tr('Link copied', 'تم نسخ الرابط') : tr('Share', 'مشاركة')}</button></div>
    </div>
    {shareError && <p role="status" className="notice">{shareError}</p>}
    {(!article.is_published || scheduled) && <div className="notice">{scheduled ? tr('Scheduled article — only editors can see it until publication.', 'مقال مجدول — يظهر للمحررين فقط حتى موعد النشر.') : tr('Draft preview — this article is only visible to editors.', 'معاينة مسودة — هذا المقال مرئي للمحررين فقط.')}</div>}
    <div className="reader-layout">
      <article className="reader-article" dir={language === 'ar' ? 'rtl' : 'ltr'} lang={language}>
        <div className="reader-categories">{article.categories.map(item => <a key={item.id} href={`${home}?category=${encodeURIComponent(item.slug)}`}>{language === 'ar' ? item.name_ar || item.name : item.name}</a>)}</div>
        <h1>{articleText(article, 'title', language)}</h1>
        <p className="reader-summary">{articleText(article, 'summary', language)}</p>
        <div className="reader-meta"><span className="author-avatar">{(article.author_name || 'L').slice(0, 1).toUpperCase()}</span>
          <span><strong>{article.author_name || 'Learn Me'}</strong><small>{dateLabel(article.published_at || article.created_at, language)}</small></span>
          <span className="read-time"><Clock3 size={16} /> {article.reading_time} {language === 'ar' ? 'دقائق قراءة' : 'min read'}</span>
          {article.language === 'both' && <div className="reader-language" role="group" aria-label="Article language">
            <button className={language === 'en' ? 'active' : ''} aria-pressed={language === 'en'} onClick={() => setChosen('en')}>English</button>
            <button className={language === 'ar' ? 'active' : ''} aria-pressed={language === 'ar'} onClick={() => setChosen('ar')}>العربية</button>
          </div>}
        </div>
        {article.image && <div className="reader-cover"><Cover article={article} language={language} /></div>}
        <div className="article-prose" ref={bodyRef} dangerouslySetInnerHTML={{ __html: content }} />
        <div className="reader-tags">{article.tags.map(item => <a key={item.id} href={`${home}?tag=${encodeURIComponent(item.slug)}`}>#{language === 'ar' ? item.name_ar || item.name : item.name}</a>)}</div>
        <div className="reader-end"><BookOpen size={22} /><p>{tr('Keep your curiosity going.', 'واصل رحلة الفضول.')} <a href={home}>{tr('Explore more stories', 'استكشف المزيد من المقالات')} →</a></p></div>
      </article>
      <aside className="reader-sidebar">
        {headings.length > 0 && <section className="panel table-of-contents"><span className="section-kicker">{tr('IN THIS ARTICLE', 'في هذا المقال')}</span><nav aria-label="Table of contents">{headings.map(heading => <a key={heading.id} href={`#${heading.id}`}>{heading.title}</a>)}</nav></section>}
        <section><h2>{tr('Keep reading', 'اقرأ أيضاً')}</h2>
          {article.related_articles?.length ? article.related_articles.map(item => <ArticleCard key={item.id} article={item} />)
            : <div className="panel"><p>{tr('More ideas are on their way. Explore our practical formations in the meantime.', 'المزيد من الأفكار قريباً. استكشف دوراتنا العملية في هذه الأثناء.')}</p><a className="text-btn" href="/formations/">{tr('Explore formations', 'استكشف الدورات')} →</a></div>}
        </section>
      </aside>
    </div>
  </main>
}

function Manage() {
  const { lang } = useI18n()
  const tr = (en: string, ar: string) => lang === 'ar' ? ar : en
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<Remote<{ articles: Page<Article>; stats: Stats }> | null>(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState<number | null>(null)
  const [deleting, setDeleting] = useState<number | null>(null)
  const [now] = useState(() => Date.now())
  const requestKey = JSON.stringify([status, query, page, revision])
  const loading = result?.key !== requestKey
  const data = loading ? null : result?.value?.articles
  const stats = result?.value?.stats
  useEffect(() => {
    const timeout = window.setTimeout(() => { setQuery(search); setPage(1) }, 300)
    return () => window.clearTimeout(timeout)
  }, [search])
  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      api<Page<Article>>(`/articles/?${new URLSearchParams({ status, q: query, page: String(page), ordering: '-updated_at' })}`, { signal: controller.signal }),
      api<Stats>('/articles/meta/', { signal: controller.signal }),
    ]).then(([articles, summary]) => setResult({ key: requestKey, value: { articles, stats: summary }, error: '' }))
      .catch(err => { if (!controller.signal.aborted) setResult({ key: requestKey, value: null, error: errorMessage(err) }) })
    return () => controller.abort()
  }, [status, query, page, requestKey])
  async function mutate(article: Article, action: 'feature' | 'delete') {
    setBusy(article.id); setError('')
    try {
      await api(`/articles/${encodeURIComponent(article.slug)}/`, action === 'delete'
        ? { method: 'DELETE' } : { method: 'PATCH', body: JSON.stringify({ is_featured: !article.is_featured }) })
      setDeleting(null)
      if (action === 'delete' && data?.results.length === 1 && page > 1) setPage(page - 1)
      else setRevision(value => value + 1)
    } catch (err) { setError(errorMessage(err)) } finally { setBusy(null) }
  }
  return <main className="lm-wrap manage-page" data-no-translate>
    <a className="back-link" href={home}><ArrowLeft size={16} />{tr('Back to the journal', 'العودة إلى المدونة')}</a>
    <div className="page-heading"><div><span className="section-kicker">{tr('EDITORIAL STUDIO', 'استوديو التحرير')}</span><h1>{tr('Your stories, organised.', 'مقالاتك، بكل تنظيم.')}</h1><p>{tr('A home for every idea, from first draft to published guide.', 'مساحة لكل فكرة، من المسودة الأولى إلى الدليل المنشور.')}</p></div>
      <a className="btn btn-primary" href={`${home}?view=new`}><Plus size={18} />{tr('Write an article', 'كتابة مقال')}</a></div>
    <div className="stats-grid">{([
      ['total', tr('All articles', 'كل المقالات')], ['published', tr('Published', 'منشور')], ['drafts', tr('Drafts', 'مسودات')], ['scheduled', tr('Scheduled', 'مجدول')],
    ] as const).map(([key, label]) => <div className="panel stat-card" key={key}><span>{label}</span><strong>{stats?.[key] ?? '—'}</strong></div>)}</div>
    <div className="manage-filters"><div className="category-pills">{[['all', tr('All', 'الكل')], ['live', tr('Published', 'منشور')], ['draft', tr('Drafts', 'مسودات')], ['scheduled', tr('Scheduled', 'مجدول')]].map(([value, label]) =>
      <button key={value} className={status === value ? 'active' : ''} onClick={() => { setStatus(value); setPage(1) }}>{label}</button>)}</div>
      <div className="search-box"><Search size={18} /><input type="search" aria-label="Search your articles" placeholder={tr('Search your articles…', 'ابحث في مقالاتك…')} value={search} onChange={event => setSearch(event.target.value)} /></div></div>
    {(error || (!loading && result?.error)) && <ErrorNotice message={error || result?.error || ''} retry={() => { setError(''); setRevision(value => value + 1) }} />}
    {loading ? <Loading /> : <div className="manage-list">
      {data?.results.map(article => {
        const language = articleLanguage(article, lang)
        const scheduled = article.is_published && article.published_at && Date.parse(article.published_at) > now
        return <article className="manage-row" key={article.id}>
          <a href={articleHref(article.slug)} className="manage-cover"><Cover article={article} language={language} /></a>
          <div className="manage-copy"><a href={articleHref(article.slug)} dir="auto">{articleText(article, 'title', language) || article.title || article.title_ar}</a>
            <div><span className={`status-badge ${article.is_published ? 'live' : ''}`}>{scheduled ? tr('Scheduled', 'مجدول') : article.is_published ? tr('Published', 'منشور') : tr('Draft', 'مسودة')}</span>
              <span>{article.language === 'both' ? 'EN / ع' : article.language.toUpperCase()}</span><span>{dateLabel(article.updated_at, lang)}</span></div></div>
          <div className="row-actions">
            <button disabled={busy === article.id} aria-label={article.is_featured ? 'Remove featured' : 'Feature article'} aria-pressed={article.is_featured} className={article.is_featured ? 'starred' : ''} onClick={() => void mutate(article, 'feature')}><Star size={18} /></button>
            <a href={editHref(article.slug)} aria-label="Edit article"><Edit3 size={18} /></a>
            <button disabled={busy === article.id} aria-label="Delete article" onClick={() => setDeleting(article.id)}><Trash2 size={18} /></button>
          </div>
          {deleting === article.id && <div className="delete-confirm" role="alert">
            <span>{tr('Delete this article permanently?', 'حذف هذا المقال نهائياً؟')}</span>
            <button disabled={busy === article.id} className="btn btn-danger btn-small" onClick={() => void mutate(article, 'delete')}>{tr('Delete', 'حذف')}</button>
            <button className="text-btn" onClick={() => setDeleting(null)}>{tr('Cancel', 'إلغاء')}</button>
          </div>}
        </article>
      })}
      {!data?.results.length && <div className="empty-state"><Edit3 size={32} /><h3>{tr('Every story starts with an idea.', 'كل مقال يبدأ بفكرة.')}</h3><p>{tr('No articles in this view. Try another filter or write a new one.', 'لا توجد مقالات هنا. جرّب تصفية أخرى أو اكتب مقالاً جديداً.')}</p></div>}
    </div>}
    {data && <Pagination page={page} count={data.count} next={Boolean(data.next)} onPage={setPage} />}
  </main>
}

export default function App() {
  const { lang } = useI18n()
  const tr = (en: string, ar: string) => lang === 'ar' ? ar : en
  const [menuOpen, setMenuOpen] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [categories, setCategories] = useState<Taxonomy[]>([])
  const [tags, setTags] = useState<Taxonomy[]>([])
  const [taxonomiesReady, setTaxonomiesReady] = useState(false)
  const [taxonomyError, setTaxonomyError] = useState('')
  const [article, setArticle] = useState<Article | null>(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [year] = useState(() => new Date().getFullYear())
  const view = params.get('view') || 'library'
  const editing = view === 'new' || params.get('edit') === '1'
  const canEdit = Boolean(user?.is_staff || user?.is_superuser)
  useEffect(() => {
    let active = true
    api<User>('/me/').then(result => { if (active) setUser(result) }).catch(() => {})
      .finally(() => { if (active) setAuthReady(true) })
    return () => { active = false }
  }, [])
  useEffect(() => {
    let active = true
    Promise.all([allPages<Taxonomy>('/categories/'), allPages<Taxonomy>('/tags/')])
      .then(([categoryData, tagData]) => {
        if (active) { setCategories(categoryData); setTags(tagData); setTaxonomiesReady(true); setTaxonomyError('') }
      }).catch(err => { if (active) setTaxonomyError(errorMessage(err)) })
    return () => { active = false }
  }, [revision])
  useEffect(() => {
    if (!initialSlug || !authReady) return
    const controller = new AbortController()
    api<Article>(`/articles/${encodeURIComponent(initialSlug)}/`, { signal: controller.signal }).then(value => { setArticle(value); setError('') })
      .catch(err => { if (!controller.signal.aborted) setError(errorMessage(err)) })
    return () => controller.abort()
  }, [authReady, revision])
  let body
  if ((editing || view === 'manage') && !authReady) body = <Loading />
  else if ((editing || view === 'manage') && !canEdit) body = <div className="lm-wrap empty-state" data-no-translate><BookOpen size={38} /><h1>{tr('Your editorial workspace', 'مساحة التحرير الخاصة بك')}</h1><p>{tr('Sign in with an admin or manager account to write and manage articles.', 'سجّل الدخول بحساب مسؤول أو مدير لكتابة المقالات وإدارتها.')}</p><a className="btn btn-primary" href={`/admin/django/login/?next=${encodeURIComponent(window.location.pathname + window.location.search)}`}>{tr('Staff sign in', 'دخول الموظفين')}</a></div>
  else if (error) body = <div className="lm-wrap error-page"><ErrorNotice message={error} retry={() => setRevision(value => value + 1)} /><a href={home}>{tr('Back to articles', 'العودة إلى المقالات')}</a></div>
  else if (initialSlug && !article) body = <Loading />
  else if (editing) body = !taxonomiesReady
    ? taxonomyError ? <div className="lm-wrap error-page"><ErrorNotice message={taxonomyError} retry={() => setRevision(value => value + 1)} /></div> : <Loading />
    : <Suspense fallback={<Loading />}><ArticleEditor article={article || undefined} categories={categories} tags={tags} /></Suspense>
  else if (view === 'manage') body = <Manage />
  else if (article) body = <Reader article={article} canEdit={canEdit} />
  else body = <>{taxonomyError && <div className="lm-wrap"><ErrorNotice message={taxonomyError} retry={() => setRevision(value => value + 1)} /></div>}<Library categories={categories} tags={tags} /></>
  return <div className="lm-page blog-page" id="top">
    <header className="site-header"><div className="header-inner">
      <a className="brand" href="/" aria-label="Learn Me home"><img src={logo} alt="Learn Me" /></a>
      <button className="mobile-menu" aria-label="Toggle navigation" aria-expanded={menuOpen} aria-controls="primary-nav" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X /> : <Menu />}</button>
      <nav id="primary-nav" className={`main-nav ${menuOpen ? 'open' : ''}`} aria-label="Main navigation">
        <a href="/">Home</a><a href="/formations/">Formations</a><a href="/courses/">Courses</a><a href="/store/">Store</a><a href={home} aria-current="page">Articles</a>
      </nav>
      <div className="header-actions"><LanguageSwitcher />{canEdit
        ? <a className="btn btn-primary btn-small studio-link" href={`${home}?view=manage`}><LayoutDashboard size={16} /><span data-no-translate>{tr('Studio', 'الاستوديو')}</span></a>
        : <a className="text-btn staff-login" href={`/admin/django/login/?next=${encodeURIComponent('/articles/?view=manage')}`} data-no-translate>{tr('Staff sign in', 'دخول الموظفين')}</a>}</div>
    </div></header>
    {body}
    <footer className="site-footer" data-no-translate><div className="lm-wrap blog-footer"><div><a className="brand" href="/"><img src={logo} alt="Learn Me" /></a><p>{tr('For learners, makers, and curious minds.', 'للمتعلمين والمبتكرين والعقول الفضولية.')}</p></div><div><h3>{tr('Stay curious. Keep building.', 'ابق فضولياً. واصل الابتكار.')}</h3><a href="mailto:Learn.me.schooldz@gmail.com">Learn.me.schooldz@gmail.com</a></div><a href="#top">{tr('Back to top', 'العودة للأعلى')} ↑</a></div><div className="footer-bottom"><span>© {year} Learn Me</span><a href="/formations/">{tr('Learn something new', 'تعلّم شيئاً جديداً')} ↗</a></div></footer>
  </div>
}
