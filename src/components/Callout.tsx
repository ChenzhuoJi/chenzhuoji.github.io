import type { ReactNode } from 'react'

export type CalloutKind = 'axolotl' | 'gpt'

interface Props {
  kind: CalloutKind
  title: string
  /** 额外的修饰类，比如 callout--small */
  extraClass?: string
  children: ReactNode
}

/** 只留标题与 2px 左竖线；不再有图标牌与彩色底 */
export default function Callout({ kind, title, extraClass, children }: Props) {
  return (
    <aside className={`callout callout--${kind}${extraClass ? ` ${extraClass}` : ''}`}>
      {title && <p className="callout__title">{title}</p>}
      <div className="callout__body">{children}</div>
    </aside>
  )
}
