import { Link } from 'react-router'
import { PageHeader } from '../components/PageHeader.tsx'

export function NotFoundPage() {
  return (
    <>
      <PageHeader title="Seite nicht gefunden">Diese Adresse gibt es in MedVent nicht.</PageHeader>
      <Link to="/" className="text-sm text-primary hover:underline">
        Zum Dashboard
      </Link>
    </>
  )
}
