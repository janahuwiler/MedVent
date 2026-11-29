import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'

// Bild (Poster, Cover, Künstlerfoto); ohne Bild oder wenn es nicht lädt, erscheint ein Icon

type CoverImageProps = {
  src: string | null
  icon: LucideIcon
  /** Grösse, Form und Hintergrund des Rahmens, z. B. "size-14 rounded-full bg-area-music/10" */
  className: string
  /** Farbe des Icons */
  iconClassName: string
  iconSize?: number
}

export function CoverImage({ src, icon: Icon, className, iconClassName, iconSize = 20 }: CoverImageProps) {
  const [failed, setFailed] = useState(false)

  return (
    <div className={`flex shrink-0 items-center justify-center overflow-hidden ${className}`}>
      {src && !failed ? (
        <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-cover" />
      ) : (
        <Icon size={iconSize} aria-hidden="true" className={iconClassName} />
      )}
    </div>
  )
}
