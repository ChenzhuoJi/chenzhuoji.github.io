import matter from 'gray-matter'
import type { Post, PostMeta, SearchIndex } from '../types'

// 公开文章：永远打包。
const publicModules = import.meta.glob('/content/posts/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
})

// 私有文章只在 `npm run dev` 里加载；生产构建时整段被静态剔除，
// 连正文都不会进入 bundle（不是运行时过滤）。
const privateModules = import.meta.env.DEV
  ? import.meta.glob('/content/posts/private/**/*.md', {
      query: '?raw',
      import: 'default',
      eager: true,
    })
  : {}

const modules: Record<string, unknown> = { ...publicModules, ...privateModules }

function slugFromPath(path: string): string {
  return path.split('/').pop()?.replace(/\.md$/, '') ?? ''
}

/** 没写 order 的文章，排在同一天已编号的文章之后。 */
function orderValue(post: Post): number {
  return typeof post.meta.order === 'number' ? post.meta.order : Number.POSITIVE_INFINITY
}

/**
 * 站点统一的「从近到远」顺序。
 * 日期仍是最主要的依据；同一天再由 order 升序决定先后，
 * 没写 order 的排在后面，最后以 slug 兜底，保证每次构建一致。
 */
export function comparePostsByDateDesc(a: Post, b: Post): number {
  const byDate = b.meta.date.localeCompare(a.meta.date)
  if (byDate !== 0) return byDate

  const aOrder = orderValue(a)
  const bOrder = orderValue(b)
  if (aOrder !== bOrder) return aOrder < bOrder ? -1 : 1

  return a.meta.slug.localeCompare(b.meta.slug)
}

/** 按日期与同日 order 排序，返回新数组。 */
export function sortPostsByDate(posts: Post[]): Post[] {
  return [...posts].sort(comparePostsByDateDesc)
}

function readPost(raw: string, slug: string) {
  try {
    return matter(raw)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(`content/posts/${slug}.md 的 frontmatter 无法解析：${reason}`)
  }
}

export function getAllPosts(): Post[] {
  const posts: Post[] = []

  for (const [path, raw] of Object.entries(modules)) {
    const slug = slugFromPath(path)
    const { data, content } = readPost(raw as string, slug)
    const meta: PostMeta = {
      slug,
      title: data.title ?? slug,
      date: data.date ? new Date(data.date).toISOString().split('T')[0] : '0000-00-00',
      order: typeof data.order === 'number' ? data.order : undefined,
      description: data.description ?? '',
      draft: data.draft ?? false,
    }
    if (meta.draft) continue
    posts.push({ meta, content })
  }

  return posts.sort(comparePostsByDateDesc)
}

export function getPostBySlug(slug: string): Post | undefined {
  return getAllPosts().find((p) => p.meta.slug === slug)
}

export function buildSearchIndex(): SearchIndex[] {
  return getAllPosts().map((p) => ({
    slug: p.meta.slug,
    title: p.meta.title,
    date: p.meta.date,
    description: p.meta.description ?? '',
    content: p.content.slice(0, 2000),
  }))
}
