export interface PostMeta {
  slug: string
  title: string
  date: string
  /** 同一天内的先后（升序），未写的排在同日已编号文章之后 */
  order?: number
  /** 仅用于 SEO / 搜索，不渲染成摘要 */
  description?: string
  draft?: boolean
}

export interface Post {
  meta: PostMeta
  content: string
}

export interface SearchIndex {
  slug: string
  title: string
  date: string
  description: string
  content: string
}
