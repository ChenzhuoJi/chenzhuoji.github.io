export interface ProjectFile {
  /** 链接上显示的文字，直接用文件名 */
  name: string
  href: string
}

export interface Project {
  /** 唯一标识，也是详情页地址 /projects/<slug> */
  slug: string
  name: string
  /** 展示年份，列表里放在最左那一列 */
  year: number
  /** 样张：站内图片路径，渲染时换成 WebP 变体 */
  sample?: string
  /** 可下载的文件（模板源码、编译产物等） */
  files?: ProjectFile[]
  /** 排序用，越小越靠前；不写就按年份从近到远 */
  order?: number
}

/**
 * 项目清单。新增一个项目就是往数组里加一项，页面不用改。
 * 文件放在 public/files/，样张放在 public/images/original/ 后跑 npm run images。
 */
const projects: Project[] = [
  {
    slug: 'typst-note-template',
    name: 'Typst 笔记模板',
    year: 2026,
    sample: '/images/original/note-template.png',
    files: [
      { name: 'note-template.typ', href: '/files/note-template.typ' },
      { name: 'note-template.pdf', href: '/files/note-template.pdf' },
    ],
  },
]

/** order 升序，未写的排后面；再按年份从近到远，最后以 slug 兜底。 */
export function sortProjects(list: Project[]): Project[] {
  const orderValue = (project: Project) =>
    typeof project.order === 'number' ? project.order : Number.POSITIVE_INFINITY

  return [...list].sort((a, b) => {
    const aOrder = orderValue(a)
    const bOrder = orderValue(b)
    if (aOrder !== bOrder) return aOrder < bOrder ? -1 : 1
    if (a.year !== b.year) return b.year - a.year
    return a.slug.localeCompare(b.slug)
  })
}

export function getProject(slug: string): Project | undefined {
  return projects.find((project) => project.slug === slug)
}

export default projects
