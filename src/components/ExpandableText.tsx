import { useId, useLayoutEffect, useRef, useState } from 'react'

// Text, der auf drei Zeilen gekürzt wird und sich per «Mehr anzeigen» aufklappen lässt
// Der Link erscheint nur, wenn der Text tatsächlich länger als drei Zeilen ist.

export function ExpandableText({ text }: { text: string }) {
  const id = useId()
  const ref = useRef<HTMLParagraphElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [overflowing, setOverflowing] = useState(false)

  // Gekürzt? Beim Ändern der Breite (z. B. Fenster drehen) erneut prüfen
  useLayoutEffect(() => {
    const element = ref.current
    if (!element || expanded) return
    const check = () => setOverflowing(element.scrollHeight > element.clientHeight + 1)
    check()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(check)
    observer.observe(element)
    return () => observer.disconnect()
  }, [text, expanded])

  return (
    <div>
      <p
        id={id}
        ref={ref}
        className={`text-xs leading-relaxed text-muted-foreground ${expanded ? '' : 'line-clamp-3'}`}
      >
        {text}
      </p>
      {(overflowing || expanded) && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded(!expanded)}
          className="mt-1 text-xs text-muted-foreground/80 hover:text-foreground"
        >
          {expanded ? 'Weniger anzeigen' : 'Mehr anzeigen'}
        </button>
      )}
    </div>
  )
}
