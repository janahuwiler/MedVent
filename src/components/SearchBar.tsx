import { Search } from 'lucide-react'
import { type SubmitEvent, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'

// Suchfeld im Kopfbereich: führt zur Suchseite /suche?q=… (übergreifende Suche)

export function SearchBar() {
  const [params] = useSearchParams()
  const [query, setQuery] = useState(params.get('q') ?? '')
  const navigate = useNavigate()

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const q = query.trim()
    if (q) void navigate(`/suche?q=${encodeURIComponent(q)}`)
  }

  return (
    <form role="search" onSubmit={submit} className="relative w-full max-w-xl">
      <label htmlFor="global-search" className="sr-only">
        Filme, Musik und Events suchen
      </label>
      <Search
        size={16}
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <input
        id="global-search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Filme, Musik und Events suchen …"
        maxLength={100}
        className="w-full rounded-md border border-border bg-muted py-2 pr-3 pl-9 text-sm placeholder:text-muted-foreground"
      />
    </form>
  )
}
