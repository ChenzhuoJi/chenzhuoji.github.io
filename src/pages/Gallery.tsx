import { useMemo, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import photos from '../data/photos'
import { site } from '../data/site'
import ResponsiveImage from '../components/ResponsiveImage'
import GalleryLightbox, { type LightboxItem } from '../components/GalleryLightbox'
import Icon from '../components/Icon'

const PHOTO_SIZES = '(min-width: 1080px) 360px, 33vw'

export default function Gallery() {
  const [index, setIndex] = useState<number | null>(null)

  const items = useMemo<LightboxItem[]>(
    () =>
      photos.map((photo) => ({
        src: photo.src,
        alt: photo.alt,
        caption: photo.caption,
        meta: `${photo.place} · ${photo.date}`,
      })),
    [],
  )

  return (
    <>
      <Helmet>
        <title>{`${site.name} · 照片`}</title>
        <meta name="description" content={site.description} />
      </Helmet>

      <div className="gallery-grid">
        {photos.map((photo, i) => (
          <button
            key={photo.src}
            type="button"
            className="tile"
            onClick={() => setIndex(i)}
            aria-label={`查看照片：${photo.caption}`}
          >
            <ResponsiveImage
              src={photo.src}
              alt={photo.alt}
              sizes={PHOTO_SIZES}
              loading={i < 3 ? 'eager' : 'lazy'}
            />
            <span className="tile-info" aria-hidden="true">
              <Icon name="info" size={12} />
            </span>
          </button>
        ))}
      </div>

      <GalleryLightbox
        items={items}
        index={index}
        onIndexChange={setIndex}
        onClose={() => setIndex(null)}
      />
    </>
  )
}
