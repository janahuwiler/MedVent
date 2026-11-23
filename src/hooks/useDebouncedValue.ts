import { useEffect, useState } from 'react'

// Liefert den Wert erst, wenn er sich eine Weile nicht mehr geändert hat
// Beispiel Suchfeld: Die Suche startet erst, wenn man kurz aufhört zu tippen, nicht bei jedem Buchstaben.

export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])

  return debounced
}
