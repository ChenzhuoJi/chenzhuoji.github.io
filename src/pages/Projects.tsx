import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import projects, { sortProjects } from '../data/projects'
import { site } from '../data/site'
import Icon from '../components/Icon'

/* ── 项目 ─────────────────────────────────────────────────────
   和文章列表同一套行式索引：年份 82px | 名称 1fr。
   数据在 src/data/projects.ts，页面不认具体项目。
   ─────────────────────────────────────────────────────────── */

export default function Projects() {
  const list = sortProjects(projects)

  return (
    <>
      <Helmet>
        <title>{`${site.name} · 项目`}</title>
        <meta name="description" content={site.description} />
      </Helmet>

      <ol className="index projects">
        {list.map((project) => (
          <li key={project.slug}>
            <Link className="row__link" to={`/projects/${project.slug}`}>
              <time dateTime={String(project.year)}>{project.year}</time>
              <span className="row__title">
                {project.name}
                <span className="row__arrow" aria-hidden="true">
                  <Icon name="arrow-right" size={14} />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </>
  )
}
