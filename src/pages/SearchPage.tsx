import { useSearchParams } from 'react-router'
import { PageHeader } from '../components/PageHeader.tsx'

export function SearchPage() {
  const [params] = useSearchParams()
  const query = params.get('q')?.trim() ?? ''

  return (
    <PageHeader title="Suche">
      {query ? `Ergebnisse für «${query}» in Filmen, Musik und Events.` : 'Suchbegriff oben eingeben.'}
    </PageHeader>
  )
}
