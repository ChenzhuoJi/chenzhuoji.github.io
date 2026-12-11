import { useRef, useState } from 'react'
import ResponsiveImage from './ResponsiveImage'
import GalleryLightbox, { type LightboxItem } from './GalleryLightbox'
import Icon from './Icon'

export interface FilmstripImage {
  src: string
  alt?: string
}

interface Props {
  images: FilmstripImage[]
}

export default function Filmstrip({ images }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState<number | null>(null)

  const scrollByFrame = (dir: number) => {
    const el = scrollRef.current
    if (!el) return
    const frame = el.querySelector<HTMLElement>('[data-frame]')
    const step = frame ? frame.offsetWidth + 8 : el.clientWidth * 0.6
    el.scrollBy({ left: dir * step, behavior: 'smooth' })
  }

  if (images.length === 0) return null

  const items: LightboxItem[] = images.map((image) => ({
    src: image.src,
    alt: image.alt ?? '',
    caption: image.alt,
  }))

  return (
    <div className="strip">
      <div ref={scrollRef} className="strip-track">
        {images.map((image, index) => (
          <button
            key={`${image.src}-${index}`}
            data-frame
            type="button"
            className="strip-frame"
            onClick={() => setOpen(index)}
            aria-label={image.alt ? `查看照片：${image.alt}` : '查看照片'}
            title={image.alt || '查看照片'}
          >
            <ResponsiveImage
              src={image.src}
              alt={image.alt ?? ''}
              sizes="(min-width: 760px) 300px, (min-width: 480px) 46vw, 78vw"
            />
            {image.alt && <span className="strip-cap">{image.alt}</span>}
          </button>
        ))}
      </div>

      {images.length > 1 && (
        <div className="strip-nav">
          <button type="button" onClick={() => scrollByFrame(-1)} aria-label="上一张" title="上一张">
            <Icon name="arrow-left" size={14} />
          </button>
          <button type="button" onClick={() => scrollByFrame(1)} aria-label="下一张" title="下一张">
            <Icon name="arrow-right" size={14} />
          </button>
        </div>
      )}

      <GalleryLightbox
        items={items}
        index={open}
        onIndexChange={setOpen}
        onClose={() => setOpen(null)}
      />
    </div>
  )
}
