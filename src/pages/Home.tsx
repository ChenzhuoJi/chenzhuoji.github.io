import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { usePosts } from '../hooks/usePosts'
import { sortPostsByDate } from '../utils/posts'
import { site } from '../data/site'
import photos from '../data/photos'
import '../retro.css'

/* ── 首页：90 年代个人主页 ─────────────────────────────────────
   这一页故意不套站内的版式：没有页眉、页脚、图标、无衬线字体，
   只用浏览器默认样式——衬线字体、<hr>、蓝色下划线链接、<ul>。
   路由上它也不在 BaseLayout 里（见 App.tsx）。
   样式全部写在 src/retro.css，只在 .retro 作用域内生效。
   ───────────────────────────────────────────────────────────── */

const RECENT = 5
const COUNTER_KEY = 'axoking:visitors'
const SESSION_KEY = 'axoking:counted'

function safeGet(key: string) {
  try {
    return Number(localStorage.getItem(key) ?? 0) || 0
  } catch {
    return 0
  }
}

/** 老式访客计数器：每个会话 +1，六位补零。 */
function useVisitorCount() {
  const [count, setCount] = useState<number | null>(null)

  useEffect(() => {
    let next = safeGet(COUNTER_KEY)
    try {
      if (!sessionStorage.getItem(SESSION_KEY)) {
        next += 1
        localStorage.setItem(COUNTER_KEY, String(next))
        sessionStorage.setItem(SESSION_KEY, '1')
      }
    } catch {
      /* 隐私模式下只显示当前值，不写盘 */
    }
    setCount(next)
  }, [])

  return count === null ? '······' : String(count).padStart(6, '0')
}

export default function Home() {
  const posts = usePosts()
  const sorted = useMemo(() => sortPostsByDate(posts), [posts])
  const latest = sorted.slice(0, RECENT)
  const updated = sorted[0]?.meta.date ?? ''
  const visitors = useVisitorCount()
  const github = site.social.find((item) => item.label === 'GitHub')

  // 全站只有这一页强制白底（90 年代的页面没有暗色模式）
  useEffect(() => {
    const root = document.documentElement
    root.classList.add('retro-root')
    return () => root.classList.remove('retro-root')
  }, [])

  return (
    <>
      <Helmet>
        <title>{site.handle}</title>
        <meta name="description" content={site.description} />
      </Helmet>

      <main className="retro">
        <div className="retro__body">
          <h1>{site.handle}</h1>
          <p>
            <small>个人主页 · 建于 {site.since} 年</small>
          </p>

          <hr />

          {/* 自述：换成你自己的话 */}
          <p>欢迎光临。我是 AxoKing。</p>
          <p>
            这里放我自己写的字、自己拍的照片。没有评论区，也没有推送，
            想看什么自己翻。
          </p>

          <hr />

          <h2>目录</h2>
          <ul>
            <li>
              <Link to="/posts">文章</Link>，共 {posts.length} 篇
            </li>
            <li>
              <Link to="/gallery">影</Link>，共 {photos.length} 张
            </li>
            {github && (
              <li>
                <a href={github.href} target="_blank" rel="noreferrer">
                  GitHub
                </a>
              </li>
            )}
            <li>
              <a href="/rss.xml">RSS</a>
            </li>
          </ul>

          <hr />

          <h2>最近更新</h2>
          <ul>
            {latest.map((post) => (
              <li key={post.meta.slug}>
                {post.meta.date}{' '}
                <Link to={`/posts/${post.meta.slug}`}>{post.meta.title}</Link>
              </li>
            ))}
          </ul>

          <hr />

          <p>
            <small>
              本页最后更新：{updated}　　你是第 {visitors} 位来访者
            </small>
          </p>
          <p>
            <small>建议 800 × 600 分辨率浏览。本站由手工编写。</small>
          </p>
        </div>
      </main>
    </>
  )
}
