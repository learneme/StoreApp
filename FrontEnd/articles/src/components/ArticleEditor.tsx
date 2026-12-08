import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, Eye, ImagePlus, Save, Send, X } from 'lucide-react'
import DOMPurify from 'dompurify'
import type { Article, Language, Taxonomy } from '../types'
import { api, articleHref, errorMessage, home } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { translate } from '../../../shared/localizer'
import RichTextEditor from './RichTextEditor'

type Draft = {
  title: string; title_ar: string; summary: string; summary_ar: string
  content: string; content_ar: string; image_alt: string; image_alt_ar: string
  language: Language; is_featured: boolean; published_at: string
  category_ids: number[]; tag_ids: number[]
}
function localDate(value: string | null) {
  if (!value) return ''
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
export default function ArticleEditor({ article, categories: initialCategories, tags: initialTags }: {
  article?: Article; categories: Taxonomy[]; tags: Taxonomy[]
}) {
  const { lang } = useI18n()
  const tr = (en: string, ar: string) => lang === 'ar' ? ar : translate(en, lang)
  const [draft, setDraft] = useState<Draft>({
    title: article?.title || '', title_ar: article?.title_ar || '',
    summary: article?.summary || '', summary_ar: article?.summary_ar || '',
    content: article?.content || '', content_ar: article?.content_ar || '',
    image_alt: article?.image_alt || '', image_alt_ar: article?.image_alt_ar || '',
    language: article?.language || 'en', is_featured: article?.is_featured || false,
    published_at: localDate(article?.published_at || null),
    category_ids: article?.categories.map(item => item.id) || [], tag_ids: article?.tags.map(item => item.id) || [],
  })
  const [tab, setTab] = useState<'en' | 'ar'>(article?.language === 'ar' ? 'ar' : 'en')
  const [categories, setCategories] = useState(initialCategories)
  const [tags, setTags] = useState(initialTags)
  const [taxonomyKind, setTaxonomyKind] = useState<'categories' | 'tags' | null>(null)
  const [taxonomyName, setTaxonomyName] = useState('')
  const [taxonomyArabic, setTaxonomyArabic] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [removeImage, setRemoveImage] = useState(false)
  const [uploadedPreview, setUploadedPreview] = useState('')
  const imagePreview = uploadedPreview || (removeImage ? '' : article?.image || '')
  const [preview, setPreview] = useState(false)
  const [busy, setBusy] = useState(false)
  const [taxonomyBusy, setTaxonomyBusy] = useState(false)
  const [error, setError] = useState('')
  const dirty = useRef(false)
  const saved = useRef(false)
  const field = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    dirty.current = true
    setDraft(current => ({ ...current, [key]: value }))
  }
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty.current && !saved.current) { event.preventDefault(); event.returnValue = '' }
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])
  useEffect(() => {
    return () => { if (uploadedPreview) URL.revokeObjectURL(uploadedPreview) }
  }, [uploadedPreview])

  const toggle = (key: 'category_ids' | 'tag_ids', id: number) => field(key,
    draft[key].includes(id) ? draft[key].filter(value => value !== id) : [...draft[key], id])

  async function createTaxonomy() {
    if (!taxonomyKind || !taxonomyName.trim()) return
    setTaxonomyBusy(true); setError('')
    try {
      const item = await api<Taxonomy>(`/${taxonomyKind}/`, {
        method: 'POST', body: JSON.stringify({ name: taxonomyName.trim(), name_ar: taxonomyArabic.trim() }),
      })
      if (taxonomyKind === 'categories') { setCategories(current => [...current, item]); field('category_ids', [...draft.category_ids, item.id]) }
      else { setTags(current => [...current, item]); field('tag_ids', [...draft.tag_ids, item.id]) }
      setTaxonomyKind(null); setTaxonomyName(''); setTaxonomyArabic('')
    } catch (err) { setError(errorMessage(err)) } finally { setTaxonomyBusy(false) }
  }

  async function save(publish: boolean) {
    setBusy(true); setError('')
    try {
      const payload = {
        ...draft,
        published_at: draft.published_at === localDate(article?.published_at || '')
          ? article?.published_at || null
          : draft.published_at ? new Date(draft.published_at).toISOString() : null,
        is_published: publish,
        ...(removeImage ? { image: null } : {}),
      }
      const body = new FormData()
      body.set('data', JSON.stringify(payload))
      if (image) body.set('image', image)
      const result = await api<Article>(article ? `/articles/${encodeURIComponent(article.slug)}/` : '/articles/', {
        method: article ? 'PATCH' : 'POST', body,
      })
      saved.current = true
      window.location.assign(articleHref(result.slug))
    } catch (err) { setError(errorMessage(err)); setBusy(false) }
  }
  const suffix = tab === 'ar' ? '_ar' : ''
  const titleKey = `title${suffix}` as 'title' | 'title_ar'
  const summaryKey = `summary${suffix}` as 'summary' | 'summary_ar'
  const contentKey = `content${suffix}` as 'content' | 'content_ar'
  const altKey = `image_alt${suffix}` as 'image_alt' | 'image_alt_ar'
  const words = new DOMParser().parseFromString(draft[contentKey], 'text/html').body.textContent?.trim().split(/\s+/).filter(Boolean).length || 0
  function submit(event: FormEvent) { event.preventDefault(); void save(true) }

  return <main className="lm-wrap editor-page" data-no-translate>
    <a className="back-link" href={`${home}?view=manage`}><ArrowLeft size={16} /> {tr('Back to articles', 'العودة إلى المقالات')}</a>
    <form onSubmit={submit}>
      <div className="page-heading">
        <div><div className="section-kicker">{tr('EDITORIAL STUDIO', 'استوديو التحرير')}</div>
          <h1>{article ? tr('Edit your story', 'تعديل المقال') : tr('Make room for a new idea.', 'مساحة لفكرة جديدة.')}</h1>
          <p>{tr('Write, organise, and share something worth learning.', 'اكتب ونظّم وشارك ما يستحق التعلم.')}</p>
        </div>
        <div className="button-row">
          <button type="button" className="btn btn-outline btn-small" onClick={() => setPreview(!preview)}><Eye size={16} /> {preview ? tr('Write', 'كتابة') : tr('Preview', 'معاينة')}</button>
          <button type="button" className="btn btn-outline btn-small" disabled={busy} onClick={() => void save(false)}><Save size={16} /> {tr('Save draft', 'حفظ مسودة')}</button>
          <button className="btn btn-primary btn-small" disabled={busy}><Send size={16} /> {busy ? tr('Saving…', 'جارٍ الحفظ…') : article?.is_published ? tr('Update article', 'تحديث المقال') : tr('Publish', 'نشر')}</button>
        </div>
      </div>
      {error && <div className="notice error" role="alert">{error}</div>}
      <fieldset className="editor-fieldset" disabled={busy}>
        <div className="editor-layout">
          <section className="editor-main panel">
            <div className="editor-tabs" role="group" aria-label={translate("Content language", lang)}>
              {(['en', 'ar'] as const).filter(language => draft.language === 'both' || language === draft.language).map(language =>
                <button key={language} type="button" className={tab === language ? 'active' : ''} aria-pressed={tab === language} onClick={() => setTab(language)}>
                  {translate(language === 'en' ? 'English' : 'Arabic', lang)}
                </button>)}
              <span>{words} {tr('words', 'كلمة')} · {Math.max(1, Math.ceil(words / 200))} {tr('min read', 'دقائق قراءة')}</span>
            </div>
            {preview ? <article dir={tab === 'ar' ? 'rtl' : 'ltr'} lang={tab} className="article-preview-body">
              {imagePreview && <img className="preview-cover" src={imagePreview} alt={draft[altKey]} />}
              <h1>{draft[titleKey] || tr('Your article title', 'عنوان المقال')}</h1>
              <p className="reader-summary">{draft[summaryKey]}</p>
              <div className="article-prose" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(draft[contentKey]) }} />
            </article> : <div className="writing-fields" dir={tab === 'ar' ? 'rtl' : 'ltr'} lang={tab}>
              <label>{tr('Title', 'العنوان')}<input className="title-input" value={draft[titleKey]} maxLength={220}
                placeholder={tab === 'ar' ? 'عنوان يستحق القراءة…' : translate('A title worth reading…', lang)} onChange={event => field(titleKey, event.target.value)} /></label>
              <label>{tr('Summary', 'الملخص')}<textarea rows={3} maxLength={600} value={draft[summaryKey]}
                placeholder={tab === 'ar' ? 'ما الذي سيتعلمه القارئ؟' : translate('What will the reader learn? A short introduction for article cards.', lang)}
                onChange={event => field(summaryKey, event.target.value)} /><small>{draft[summaryKey].length}/600</small></label>
              <div className="field-label">{tr('The story', 'المحتوى')}</div>
              <RichTextEditor key={`${tab}-${preview}`} value={draft[contentKey]} arabic={tab === 'ar'} onChange={value => field(contentKey, value)} />
            </div>}
          </section>
          <aside className="editor-sidebar">
            <section className="panel">
              <h2>{tr('Publishing', 'النشر')}</h2>
              <label>{tr('Available languages', 'اللغات المتاحة')}<select value={draft.language} onChange={event => {
                const value = event.target.value as Language
                field('language', value)
                if (value !== 'both') setTab(value)
              }}>
                <option value="en">{tr('English only', 'الإنجليزية فقط')}</option>
                <option value="ar">{tr('Arabic only', 'العربية فقط')}</option>
                <option value="both">{tr('English & Arabic', 'الإنجليزية والعربية')}</option>
              </select></label>
              <p className="help-text">{tr('Bilingual articles need a title and content in both languages before publishing. Drafts can be unfinished.', 'تحتاج المقالات ثنائية اللغة إلى عنوان ومحتوى بكلتا اللغتين قبل النشر. يمكن حفظ المسودات غير المكتملة.')}</p>
              <label className="check-label"><input type="checkbox" checked={draft.is_featured} onChange={event => field('is_featured', event.target.checked)} />{tr('Feature this article', 'تمييز هذا المقال')}</label>
              <label>{tr('Publication date (your local time)', 'تاريخ النشر (توقيتك المحلي)')}<input type="datetime-local" value={draft.published_at} onChange={event => field('published_at', event.target.value)} /></label>
              <p className="help-text">{tr('Leave empty to publish now, or choose a future date to schedule.', 'اتركه فارغاً للنشر الآن، أو اختر تاريخاً لاحقاً لجدولة النشر.')}</p>
            </section>
            <section className="panel">
              <h2>{tr('Cover image', 'صورة الغلاف')}</h2>
              {imagePreview ? <div className="image-preview"><img src={imagePreview} alt="" /><button type="button" aria-label="Remove cover image" onClick={() => { setImage(null); setUploadedPreview(''); setRemoveImage(true); dirty.current = true }}><X size={16} /></button></div>
                : <div className="upload-placeholder"><ImagePlus size={28} /><span>{tr('Give your story a cover', 'اختر غلافاً لمقالك')}</span></div>}
              <label className="upload-label">{tr('Upload image', 'تحميل صورة')}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={event => {
                const file = event.target.files?.[0]
                if (file) {
                  if (file.size > 8 * 1024 * 1024) { setError(tr('Choose an image smaller than 8 MB.', 'اختر صورة أصغر من 8 ميغابايت.')); return }
                  setImage(file); setUploadedPreview(URL.createObjectURL(file)); setRemoveImage(false); dirty.current = true
                }
              }} /></label>
              <small className="help-text">{translate('JPG, PNG, WebP, GIF · 8 MB', lang)}</small>
              <label>{tr('Image description', 'وصف الصورة')} ({tab.toUpperCase()})<input maxLength={240} dir={tab === 'ar' ? 'rtl' : 'ltr'} value={draft[altKey]} onChange={event => field(altKey, event.target.value)} /></label>
            </section>
            {(['categories', 'tags'] as const).map(kind => <section className="panel" key={kind}>
              <div className="panel-heading"><h2>{kind === 'categories' ? tr('Categories', 'التصنيفات') : tr('Tags', 'الوسوم')}</h2>
                <button type="button" className="text-btn" onClick={() => { setTaxonomyKind(kind); setTaxonomyName(''); setTaxonomyArabic('') }}>+ {tr('New', 'جديد')}</button></div>
              <div className="taxonomy-options">
                {(kind === 'categories' ? categories : tags).map(item =>
                  <label className="check-label" key={item.id}><input type="checkbox"
                    checked={draft[kind === 'categories' ? 'category_ids' : 'tag_ids'].includes(item.id)}
                    onChange={() => toggle(kind === 'categories' ? 'category_ids' : 'tag_ids', item.id)} />
                    {lang === 'ar' ? item.name_ar || item.name : item.name}</label>)}
                {!(kind === 'categories' ? categories : tags).length && <p className="help-text">{tr('Add your first one above.', 'أضف أول عنصر من الزر أعلاه.')}</p>}
              </div>
              {taxonomyKind === kind && <div className="taxonomy-create" onKeyDown={event => {
                if (event.key === 'Enter' && (event.target as HTMLElement).tagName === 'INPUT') {
                  event.preventDefault()
                  if (!taxonomyBusy) void createTaxonomy()
                }
              }}>
                <label>{tr('Name', 'الاسم')}<input value={taxonomyName} maxLength={kind === 'tags' ? 80 : 120} onChange={event => setTaxonomyName(event.target.value)} /></label>
                <label>{tr('Arabic name (optional)', 'الاسم بالعربية (اختياري)')}<input dir="rtl" value={taxonomyArabic} maxLength={kind === 'tags' ? 80 : 120} onChange={event => setTaxonomyArabic(event.target.value)} /></label>
                <div className="button-row"><button type="button" className="btn btn-primary btn-small" disabled={taxonomyBusy || !taxonomyName.trim()} onClick={() => void createTaxonomy()}>{tr('Add', 'إضافة')}</button>
                  <button type="button" className="text-btn" onClick={() => setTaxonomyKind(null)}>{tr('Cancel', 'إلغاء')}</button></div>
              </div>}
            </section>)}
          </aside>
        </div>
      </fieldset>
    </form>
  </main>
}
