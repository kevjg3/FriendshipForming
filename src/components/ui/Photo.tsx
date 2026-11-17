import { photoUrl } from '../../lib/photo'

interface PhotoProps {
  photo: string
  alt: string
  /** Requested pixel width; a 2x version is offered for sharp screens. */
  width: number
  ratio?: number
  className?: string
  eager?: boolean
}

/** Fixed aspect ratio so the layout does not jump while the image loads. */
export function Photo({ photo, alt, width, ratio = 4 / 5, className = '', eager = false }: PhotoProps) {
  const height = Math.round(width / ratio)
  return (
    <img
      src={photoUrl(photo, width, height)}
      srcSet={`${photoUrl(photo, width, height)} 1x, ${photoUrl(photo, width * 2, height * 2)} 2x`}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      style={{ aspectRatio: String(ratio) }}
      className={`w-full bg-line object-cover ${className}`}
    />
  )
}
