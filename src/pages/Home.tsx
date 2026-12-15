import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { usePosts } from '../hooks/usePosts'
import { sortPostsByDate } from '../utils/posts'
import { site } from '../data/site'
import projects, { sortProjects } from '../data/projects'
import '../retro.css'

/* ── 首页：90 年代个人主页 ─────────────────────────────────────
   正文故意保留浏览器默认排版：<hr>、列表符号、下划线链接、双栏。
   但页眉、页脚、主题、搜索与站内共用（路由在 BaseLayout 里，见 App.tsx），
   所以颜色一律走 index.css 的 token，跟随暗色模式。
   样式全部写在 src/retro.css，只在 .retro 作用域内生效。
   ───────────────────────────────────────────────────────────── */

const RECENT = 5
const RECENT_PROJECTS = 3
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
  const latestProjects = useMemo(
    () => sortProjects(projects).slice(0, RECENT_PROJECTS),
    [],
  )
  const updated = sorted[0]?.meta.date ?? ''
  const visitors = useVisitorCount()

  return (
    <>
      <Helmet>
        <title>{site.handle}</title>
        <meta name="description" content={site.description} />
      </Helmet>

      <div className="retro">
        <div className="retro__body">
          {/* 左栏：介绍 */}
          <div className="retro__col retro__col--intro">
            <h1>{site.handle}</h1>


            {/* 自述：换成你自己的话 */}
            <p>Hi. I'm AxoKing。</p>
            <p>
              Nankai University, Tianjin, China
            </p>
            
            <p>
              I am a statistics major, and I am currently researching image algorithms. Although LLMs are very powerful, many problems in the image field are still difficult to solve. Recently, this field has acquired a new name—multimodality.
            </p>
            
            <p>
              I have recently become very interested in C++, and I am learning the features of C++11. My goal is to be able to understand the implementation of an open-source library.
            </p>

            <p>
              I like the idea of code explaining code. In the past, we used documentation to explain code, but in the era of AI development, documentation seems to have become a guide meant only for AI to read. AI documentation is too noisy, and to deeply understand a project, one should read its code directly. Of course, to understand anything, one should not look only at its manual.
            </p>
            <p>
              <Link to="/posts">文章</Link>，共 {posts.length} 篇
            </p>
            <p>
              <Link to="/projects">项目</Link>，共 {projects.length} 个
            </p>
          </div>

          {/* 右栏：最近更新。文章与项目各自一组，空的那组不渲染 */}
          <div className="retro__col retro__col--content">
            {latest.length > 0 && (
              <>
                <h2>最近更新</h2>
                <ul>
                  {latest.map((post) => (
                    <li key={post.meta.slug}>
                      {post.meta.date}{' '}
                      <Link to={`/posts/${post.meta.slug}`}>{post.meta.title}</Link>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {latestProjects.length > 0 && (
              <>
                {latest.length > 0 && <hr />}
                <h2>项目</h2>
                <ul>
                  {latestProjects.map((project) => (
                    <li key={project.slug}>
                      {project.year}{' '}
                      <Link to={`/projects/${project.slug}`}>{project.name}</Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <div className="retro__col retro__footer">
            <hr />

            <p>
              <small>
                {updated ? `本页最后更新：${updated}　　` : ''}你是第 {visitors} 位来访者
              </small>
            </p>
            <p>
              <small>
                Developed by Pi
              </small>
            </p>
          </div>
        </div>
      </div>
    </>
  )
}
