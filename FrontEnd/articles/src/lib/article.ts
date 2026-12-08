import type { Article } from '../types'

export function articleLanguage(article: Article, preferred: string): 'en' | 'ar' {
  return article.language === 'both' ? (preferred === 'ar' ? 'ar' : 'en') : article.language
}

export function articleText(article: Article, field: 'title' | 'summary' | 'content' | 'image_alt', language: string) {
  return (language === 'ar' ? article[`${field}_ar`] : article[field]) || ''
}

export function dateLabel(value: string | null, language: string) {
  return value ? new Date(value).toLocaleDateString(language === 'ar' ? 'ar-DZ' : language === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''
}
