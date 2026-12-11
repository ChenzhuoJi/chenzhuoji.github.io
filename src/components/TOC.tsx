import { useEffect, useMemo, useRef, useState } from 'react'
import Icon from './Icon'

interface Props {
  content: string
}

/** 与 MarkdownRenderer 的 headingId 保持同一套规则，锚点才对得上 */
function headingId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
}

function extractHeadings(content: string): { id: string; text: string }[] {
  const headings: { id: string; text: string }[] = []
  const lines = content.split('\n')
  let inCodeBlock = false

  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) {
      inCodeBlock = !inCodeBlock
      continue
    }
    if (inCodeBlock) continue

    const match = line.match(/^##\s+(.+)$/)
    if (!match) continue
    headings.push({ id: headingId(match[1].trim()), text: match[1].trim() })
  }

  return headings
}

export default function TOC({ content }: Props) {
  const headings = useMemo(() => extractHeadings(content), [content])
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const popRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!open) return

    popRef.current?.focus()

    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        rootRef.current?.querySelector('button')?.focus()
      }
    }

    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (headings.length < 2) return null

  return (
    <div className="toc" ref={rootRef}>
      <button
        type="button"
        className="icon-btn"
        aria-label="目录"
        title="目录"
        aria-expanded={open}
        aria-controls="post-toc"
        onClick={() => setOpen((value) => !value)}
      >
        <Icon name="list" />
      </button>

      {open && (
        <nav className="toc-pop" id="post-toc" aria-label="文章目录" tabIndex={-1} ref={popRef}>
          <ol>
            {headings.map((heading) => (
              <li key={heading.id}>
                <a
                  href={`#${heading.id}`}
                  onClick={(event) => {
                    event.preventDefault()
                    setOpen(false)
                    document
                      .getElementById(heading.id)
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }}
                >
                  {heading.text}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}
    </div>
  )
}
