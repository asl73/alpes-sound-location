import { Link } from 'react-router'
import { townPageFor } from '../lib/towns'

/** La liste de communes d'une zone, avec un lien vers la page de la ville quand elle existe. */
export function ZoneTowns({ text, className = '' }: { text: string; className?: string }) {
  const towns = text.split(/,\s*/).map((t) => t.trim()).filter(Boolean)
  return (
    <p className={className}>
      {towns.map((t, i) => {
        const page = townPageFor(t)
        return (
          <span key={t}>
            {i > 0 && ', '}
            {page ? (
              <Link to={page.path} className="underline decoration-current/30 underline-offset-[3px] hover:text-bordeaux">
                {t}
              </Link>
            ) : (
              t
            )}
          </span>
        )
      })}
    </p>
  )
}
