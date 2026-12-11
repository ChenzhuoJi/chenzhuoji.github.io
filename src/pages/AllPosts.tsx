import { useMemo } from 'react'
import { Helmet } from 'react-helmet-async'
import { usePosts } from '../hooks/usePosts'
import { sortPostsByDate } from '../utils/posts'
import { site } from '../data/site'
import ArchiveRows from '../components/ArchiveRows'

export default function AllPosts() {
  const posts = usePosts()

  const years = useMemo(() => {
    const groups = new Map<string, typeof posts>()
    for (const post of sortPostsByDate(posts)) {
      const key = post.meta.date.slice(0, 4)
      const list = groups.get(key) ?? []
      list.push(post)
      groups.set(key, list)
    }
    return [...groups.entries()]
  }, [posts])

  return (
    <>
      <Helmet>
        <title>{`${site.name} · 文章`}</title>
        <meta name="description" content={site.description} />
      </Helmet>

      {years.map(([year, list]) => (
        <section key={year}>
          <div className="year-head">
            <b>{year}</b>
            <span>{String(list.length).padStart(2, '0')}</span>
          </div>
          <ArchiveRows posts={list} />
        </section>
      ))}
    </>
  )
}
