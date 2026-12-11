import type { ReactNode } from 'react'

/* ── 24 格线性图标 ─────────────────────────────────────────────
   路径照抄 design/minimal/index.html 的 symbol 表；stroke-width 1.4。
   图标本身是装饰性的（aria-hidden），可访问名放在包住它的
   <a> / <button> 上：每个控件都必须同时有 aria-label 与 title。
   ─────────────────────────────────────────────────────────── */

export type IconName =
  | 'list'
  | 'image'
  | 'book'
  | 'search'
  | 'moon'
  | 'sun'
  | 'arrow-left'
  | 'arrow-right'
  | 'arrow-down'
  | 'calendar'
  | 'clock'
  | 'tag'
  | 'rss'
  | 'github'
  | 'home'
  | 'info'
  | 'x'
  | 'refresh'

const PATHS: Record<IconName, ReactNode> = {  list: <path d="M4 7h16M4 12h16M4 17h16" />,
  image: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1" />
      <circle cx="8.5" cy="9" r="1.4" />
      <path d="m4 17 5-5 4 4 3-3 4 4" />
    </>
  ),
  book: (
    <>
      <path d="M12 6c-2-2-5-2-8-1v14c3-1 6-1 8 1 2-2 5-2 8-1V5c-3-1-6-1-8 1Z" />
      <path d="M12 6v14" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  moon: <path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  'arrow-left': <path d="M19 12H5M11 6l-6 6 6 6" />,
  'arrow-right': <path d="M5 12h14M13 6l6 6-6 6" />,
  'arrow-down': <path d="M12 5v14M6 13l6 6 6-6" />,
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="1" />
      <path d="M8 3v4M16 3v4M3 10h18" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l3 2" />
    </>
  ),
  tag: (
    <>
      <path d="M3 12V3h9l9 9-9 9-9-9Z" />
      <circle cx="8" cy="8" r="1.2" />
    </>
  ),
  rss: (
    <>
      <path d="M5 19a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" />
      <path d="M4 11a9 9 0 0 1 9 9M4 5a15 15 0 0 1 15 15" />
    </>
  ),
  github: (
    <path d="M12 2C6.5 2 2 6.6 2 12.3c0 4.6 2.9 8.5 6.9 9.9.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.4-3.4-1.4-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.6 2.4 1.1 3 .9.1-.7.4-1.1.6-1.4-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.7 1a9.3 9.3 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10.3 10.3 0 0 0 22 12.3C22 6.6 17.5 2 12 2Z" />
  ),
  home: <path d="M4 11 12 4l8 7v9h-6v-6H10v6H4Z" />,
  info: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
  x: <path d="M6 6l12 12M18 6 6 18" />,
  /* 稿子里没有刷新，按同一套 24 格补齐：顺时针箭头 + 右上折角 */
  refresh: (
    <>
      <path d="M20 12a8 8 0 1 1-2.34-5.66" />
      <path d="M20 4v5h-5" />
    </>
  ),
}

/** 当前页：实心变体，和未选中的线性图标拉开明显差别 */
const ACTIVE: Partial<Record<IconName, ReactNode>> = {
  // 三条实心横杠
  list: (
    <>
      <rect x="4" y="6.1" width="16" height="2.4" fill="currentColor" stroke="none" />
      <rect x="4" y="10.8" width="16" height="2.4" fill="currentColor" stroke="none" />
      <rect x="4" y="15.5" width="16" height="2.4" fill="currentColor" stroke="none" />
    </>
  ),
  // 实心相框，图形用纸色挖出来
  image: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1" fill="currentColor" stroke="none" />
      <circle cx="8.5" cy="9" r="1.9" fill="var(--paper)" stroke="none" />
      <path
        d="m4 17 5-5 4 4 3-3 4 4"
        fill="none"
        stroke="var(--paper)"
        strokeWidth="1.8"
      />
    </>
  ),
  // 实心封面，书脊用纸色压一道
  book: (
    <>
      <path
        d="M12 6c-2-2-5-2-8-1v14c3-1 6-1 8 1 2-2 5-2 8-1V5c-3-1-6-1-8 1Z"
        fill="currentColor"
        stroke="none"
      />
      <path d="M12 6v14" fill="none" stroke="var(--paper)" strokeWidth="1.6" />
    </>
  ),
}

interface Props {
  name: IconName
  /** 边长，默认 16；元信息里用 12，移动端页眉用 14 */
  size?: number
  className?: string
  /** github 这类面性图标：实心填充、不描边 */
  filled?: boolean
  /** 当前页：状态长进图标内部，而不是额外加点 */
  active?: boolean
}

export default function Icon({ name, size = 16, className, filled = false, active = false }: Props) {
  const shape = active && ACTIVE[name] ? ACTIVE[name] : PATHS[name]

  return (
    <svg
      className={className ? `icon ${className}` : 'icon'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke={filled ? 'none' : 'currentColor'}
      aria-hidden="true"
      focusable="false"
    >
      {shape}
    </svg>
  )
}
