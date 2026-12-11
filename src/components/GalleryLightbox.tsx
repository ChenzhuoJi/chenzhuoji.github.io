import { useEffect, useRef } from 'react'
import ResponsiveImage from './ResponsiveImage'
import Icon from './Icon'

export interface LightboxItem {
  src: string
  alt: string
  caption?: string
  meta?: string
}

interface Props {
  items: LightboxItem[]
  /** null 表示关闭 */
  index: number | null
  onIndexChange: (index: number) => void
  onClose: () => void
}

export default function GalleryLightbox({ items, index, onIndexChange, onClose }: Props) {
  const touchX = useRef<number | null>(null)

  const hasPrev = index !== null && index > 0
  const hasNext = index !== null && index < items.length - 1

  useEffect(() => {
    if (index === null) return

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowLeft' && hasPrev) onIndexChange(index - 1)
      if (event.key === 'ArrowRight' && hasNext) onIndexChange(index + 1)
    }

    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)

    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [index, hasPrev, hasNext, onClose, onIndexChange])

  if (index === null) return null

  const item = items[index]

  const swipeEnd = (clientX: number) => {
    if (touchX.current === null) return
    const dx = clientX - touchX.current
    touchX.current = null
    if (Math.abs(dx) < 48) return
    if (dx < 0 && hasNext) onIndexChange(index + 1)
    if (dx > 0 && hasPrev) onIndexChange(index - 1)
  }

  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={item.caption || item.alt}>
      <div className="lightbox-bar">
        <span>
          {String(index + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
        </span>
        <button type="button" className="lightbox-close" onClick={onClose} aria-label="关闭" title="关闭">
          <Icon name="x" />
        </button>
      </div>

      <div
        className="lightbox-stage"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose()
        }}
        onTouchStart={(event) => {
          touchX.current = event.touches[0].clientX
        }}
        onTouchEnd={(event) => swipeEnd(event.changedTouches[0].clientX)}
      >
        {hasPrev && (
          <button
            type="button"
            className="lightbox-arrow lightbox-arrow--prev"
            onClick={() => onIndexChange(index - 1)}
            aria-label="上一张"
            title="上一张"
          >
            <Icon name="arrow-left" />
          </button>
        )}

        <ResponsiveImage src={item.src} alt={item.alt} sizes="94vw" loading="eager" />

        {hasNext && (
          <button
            type="button"
            className="lightbox-arrow lightbox-arrow--next"
            onClick={() => onIndexChange(index + 1)}
            aria-label="下一张"
            title="下一张"
          >
            <Icon name="arrow-right" />
          </button>
        )}
      </div>

      {(item.caption || item.meta) && (
        <div className="lightbox-foot">
          {item.caption && <p className="lightbox-caption">{item.caption}</p>}
          {item.meta && <p className="lightbox-meta">{item.meta}</p>}
        </div>
      )}
    </div>
  )
}
