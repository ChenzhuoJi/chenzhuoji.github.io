import { Link } from 'react-router-dom'
import type { Post } from '../types'
import Icon from './Icon'

interface Props {
  posts: Post[]
}

/** 行式索引：日期 82px | 标题 1fr */
export default function ArchiveRows({ posts }: Props) {
  return (
    <ol className="index">
      {posts.map((post) => (
        <li key={post.meta.slug}>
          <Link className="row__link" to={`/posts/${post.meta.slug}`}>
            <time dateTime={post.meta.date}>{post.meta.date.replace(/-/g, '.')}</time>
            <span className="row__title">
              {post.meta.title}
              <span className="row__arrow" aria-hidden="true">
                <Icon name="arrow-right" size={14} />
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  )
}
