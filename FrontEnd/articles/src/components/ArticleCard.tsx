import { ArrowUpRight, Clock3 } from 'lucide-react'
import type { Article } from '../types'
import { articleHref } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { articleLanguage, articleText, dateLabel } from '../lib/article'
import { translate } from '../../../shared/localizer'
export function Cover({ article, language }: { article: Article; language: string }) {
  return article.image
    ? <img className="article-cover" src={article.image} alt={articleText(article, 'image_alt', language)} loading="lazy" />
    : null
}
export default function ArticleCard({ article, featured = false, showTaxonomy = true }: { article: Article; featured?: boolean; showTaxonomy?: boolean }) {
  const { lang } = useI18n()
  const language = articleLanguage(article, lang)
  return <article className={`blog-card ${featured ? 'featured-card' : ''} ${!article.image ? 'text-only-card' : ''}`} data-no-translate>
    {article.image && <a className="card-image-link" href={articleHref(article.slug)} aria-label={articleText(article, 'title', language)} tabIndex={-1}>
      <Cover article={article} language={language} />
    </a>}
    <div className="card-copy" dir={language === 'ar' ? 'rtl' : 'ltr'} lang={language}>
      {featured && <span className="feature-label">{translate('Featured article', lang)}</span>}
      <div className="card-kicker">
        {showTaxonomy && <span>{article.categories[0] ? (language === 'ar' ? article.categories[0].name_ar || article.categories[0].name : article.categories[0].name) : 'Learn Me'}</span>}
        <span className="language-badge">{article.language === 'both' ? 'EN / ع' : article.language === 'ar' ? 'عربي' : 'EN'}</span>
      </div>
      <h2><a href={articleHref(article.slug)}>{articleText(article, 'title', language) || article.title || article.title_ar}</a></h2>
      <p>{articleText(article, 'summary', language)}</p>
      <div className="card-meta">
        <span><Clock3 size={14} /> {article.reading_time} {translate('min read', lang)}</span>
        <span>{dateLabel(article.published_at, lang)}</span>
        <a className="card-arrow-link" href={articleHref(article.slug)} aria-label={translate('Read article', lang)}>
          <ArrowUpRight size={19} />
        </a>
      </div>
    </div>
  </article>
}
