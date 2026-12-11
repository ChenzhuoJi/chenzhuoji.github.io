import { useMemo } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import MarkdownRenderer from '../components/MarkdownRenderer'
import TOC from '../components/TOC'
import Icon from '../components/Icon'
import NotFound from './NotFound'
import { usePost, usePosts } from '../hooks/usePosts'
import { sortPostsByDate } from '../utils/posts'
import { site } from '../data/site'

export default function Post() {
  const { slug } = useParams<{ slug: string }>()
  const post = usePost(slug ?? '')
  const posts = usePosts()

  const list = useMemo(() => sortPostsByDate(posts), [posts])

  if (!post) return <NotFound />

  const index = list.findIndex((item) => item.meta.slug === post.meta.slug)
  const prev = index > 0 ? list[index - 1] : undefined
  const next = index >= 0 && index < list.length - 1 ? list[index + 1] : undefined

  return (
    <article className="post">
      <Helmet>
        <title>{`${post.meta.title} · ${site.name}`}</title>
        {post.meta.description && <meta name="description" content={post.meta.description} />}
      </Helmet>

      <div className="post-tools">
        <Link className="icon-btn" to="/posts" aria-label="返回文章" title="返回文章">
          <Icon name="arrow-left" />
        </Link>
        <TOC content={post.content} />
      </div>

      <time className="post-dateline" dateTime={post.meta.date}>
        {post.meta.date.replace(/-/g, '.')}
      </time>

      <h1 className="post-title">{post.meta.title}</h1>

      <div className="post-body">
        <MarkdownRenderer content={post.content} />
      </div>

      <nav className="post-nav" aria-label="上下篇">
        {prev ? (
          <Link
            className="icon-btn"
            to={`/posts/${prev.meta.slug}`}
            aria-label={`上一篇：${prev.meta.title}`}
            title={`上一篇：${prev.meta.title}`}
          >
            <Icon name="arrow-left" />
          </Link>
        ) : (
          <span className="icon-btn" aria-hidden="true" />
        )}

        {next ? (
          <Link
            className="icon-btn"
            to={`/posts/${next.meta.slug}`}
            aria-label={`下一篇：${next.meta.title}`}
            title={`下一篇：${next.meta.title}`}
          >
            <Icon name="arrow-right" />
          </Link>
        ) : (
          <span className="icon-btn" aria-hidden="true" />
        )}
      </nav>
    </article>
  )
}
