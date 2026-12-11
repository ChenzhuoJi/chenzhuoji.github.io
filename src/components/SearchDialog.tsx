import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useSearch } from '../hooks/useSearch'
import Icon from './Icon'

interface Props {
  open: boolean
  onClose: () => void
}

export default function SearchDialog({ open, onClose }: Props) {
  const { query, setQuery, results } = useSearch()
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return

    inputRef.current?.focus()
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)

    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="search-overlay" role="dialog" aria-modal="true" aria-label="搜索">
      <div className="search-inner">
        <div className="search-bar">
          <Icon name="search" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="搜索"
            autoComplete="off"
            spellCheck={false}
          />
          <button type="button" className="search-close" onClick={onClose} aria-label="关闭" title="关闭">
            <Icon name="x" />
          </button>
        </div>

        <div className="search-results">
          {results.map((result) => (
            <Link
              key={result.slug}
              to={`/posts/${result.slug}`}
              onClick={onClose}
              className="search-result"
            >
              <span className="search-title">{result.title}</span>
              <time className="search-date" dateTime={result.date}>
                {result.date.replace(/-/g, '.')}
              </time>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
