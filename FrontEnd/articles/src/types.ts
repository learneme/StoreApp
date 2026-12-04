export type Language = 'en' | 'ar' | 'both'
export type Taxonomy = { id: number; name: string; name_ar: string; slug: string; article_count?: number }
export type Article = {
  id: number; slug: string; title: string; title_ar: string
  summary: string; summary_ar: string; content?: string; content_ar?: string
  image: string | null; image_alt: string; image_alt_ar: string
  language: Language; categories: Taxonomy[]; tags: Taxonomy[]
  author_name: string; reading_time: number; is_published: boolean; is_featured: boolean
  published_at: string | null; created_at: string; updated_at: string; related_articles?: Article[]
}
export type Page<T> = { results: T[]; count: number; next: string | null; previous: string | null }
export type User = { id: number; username: string; display_name: string; is_staff: boolean; is_superuser: boolean }
export type Stats = { total: number; published: number; drafts: number; scheduled: number; featured: number }
