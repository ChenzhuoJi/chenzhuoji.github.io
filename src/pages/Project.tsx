import { Link, useParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import ResponsiveImage from '../components/ResponsiveImage'
import NotFound from './NotFound'
import Icon from '../components/Icon'
import { getProject } from '../data/projects'
import { site } from '../data/site'

/* ── 项目详情 ─────────────────────────────────────────────────
   没有正文：项目页只放三样东西——标题、样张、可下载的文件。
   样张点开就是编译产物，读者不用先下载再判断要不要读。
   ─────────────────────────────────────────────────────────── */

export default function Project() {
  const { slug } = useParams<{ slug: string }>()
  const project = getProject(slug ?? '')

  if (!project) return <NotFound />

  // 样张指到第一个文件（PDF），没有文件就不可点
  const sampleHref = project.files?.[0]?.href

  const sample = project.sample && (
    <ResponsiveImage
      src={project.sample}
      alt={project.name}
      sizes="(min-width: 968px) 880px, 100vw"
      loading="eager"
    />
  )

  return (
    <article className="post project-page">
      <Helmet>
        <title>{`${project.name} · ${site.name}`}</title>
        <meta name="description" content={site.description} />
      </Helmet>

      <div className="post-tools">
        <Link className="icon-btn" to="/projects" aria-label="返回项目" title="返回项目">
          <Icon name="arrow-left" />
        </Link>
      </div>

      <h1 className="post-title">{project.name}</h1>

      {sample &&
        (sampleHref ? (
          <a className="project-sample" href={sampleHref} target="_blank" rel="noreferrer">
            {sample}
          </a>
        ) : (
          <div className="project-sample">{sample}</div>
        ))}

      {project.files && project.files.length > 0 && (
        <ul className="project-files">
          {project.files.map((file) => (
            <li key={file.href}>
              <a href={file.href}>{file.name}</a>
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}
