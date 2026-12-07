import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { communeLabel, deliveryFor, searchCommunes, type Commune, type DeliveryQuote } from '../lib/delivery'
import { eur, phoneHref } from '../lib/format'
import { useCatalog } from '../lib/store'
import type { Zone } from '../lib/types'

const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/**
 * « Votre commune » → le prix de la livraison, pour n'importe quelle commune.
 * Les suggestions viennent de l'API officielle des communes ; le prix, des zones de l'administration.
 * `onZone` reçoit la zone trouvée (par exemple pour la reporter dans la réservation).
 */
export function CommunePrice({ onZone, label = 'Votre commune' }: { onZone?: (zone: Zone, quote: DeliveryQuote) => void; label?: string }) {
  const { zones, services, settings } = useCatalog()
  const c = settings.company
  const install = services.find((s) => s.id === 'installation' && s.visible !== false)
  const id = useId()
  const [text, setText] = useState('')
  const [options, setOptions] = useState<Commune[]>([])
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [quote, setQuote] = useState<DeliveryQuote | null>(null)
  const lastPicked = useRef('')

  // Suggestions pendant la frappe (un appel toutes les 250 ms au plus)
  useEffect(() => {
    const q = text.replace(/\s*\(\w+\)\s*$/, '')
    if (q.trim().length < 2) {
      setOptions([])
      return
    }
    const ctrl = new AbortController()
    const t = setTimeout(() => {
      searchCommunes(q, ctrl.signal)
        .then(setOptions)
        .catch(() => {})
    }, 250)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [text])

  // Une commune est choisie quand le texte correspond exactement à une suggestion : tapée en entier
  // (« Chambéry ») ou choisie dans la liste (« Chambéry (73) »). Les deux désignent la même commune,
  // donc passer de l'une à l'autre garde le prix affiché.
  useEffect(() => {
    const picked =
      options.find((o) => communeLabel(o) === text) ?? options.find((o) => norm(o.nom) === norm(text) && options.filter((x) => norm(x.nom) === norm(text)).length === 1)
    if (!picked) {
      // Le texte ne désigne plus une commune (on tape autre chose) : le prix précédent disparaît.
      // Pendant qu'une nouvelle liste arrive, le texte d'une commune déjà choisie reste valable.
      if (lastPicked.current && text !== lastPicked.current && norm(text) !== norm(lastPicked.current.replace(/\s*\(\w+\)\s*$/, ''))) {
        lastPicked.current = ''
        setState('idle')
      }
      return
    }
    const label = communeLabel(picked)
    if (label === lastPicked.current) return
    lastPicked.current = label
    setState('loading')
    deliveryFor(picked, zones, c)
      .then((r) => {
        if (lastPicked.current !== label) return // une autre commune a été choisie entre-temps
        setQuote(r)
        setState('done')
        if (r.zone) onZone?.(r.zone, r)
      })
      .catch(() => {
        if (lastPicked.current !== label) return
        lastPicked.current = '' // pour pouvoir réessayer la même commune
        setState('error')
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, options])

  const price = quote?.zone?.price ?? null
  return (
    <div>
      <label htmlFor={id} className="block font-bold">
        {label}
      </label>
      <input
        id={id}
        className="input mt-2 max-w-sm"
        list={`${id}-liste`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Montmélian, Chambéry, Annecy…"
        autoComplete="off"
        aria-describedby={`${id}-resultat`}
      />
      <datalist id={`${id}-liste`}>
        {options.map((o) => (
          <option key={communeLabel(o) + (o.codesPostaux?.[0] ?? '')} value={communeLabel(o)} />
        ))}
      </datalist>
      <div id={`${id}-resultat`} className="mt-3 min-h-[3rem] text-[15px]" aria-live="polite">
        {state === 'loading' && <p className="text-muted">Calcul de la distance…</p>}
        {state === 'error' && (
          <p>
            Calcul indisponible pour le moment : appelez-nous au{' '}
            <a href={phoneHref(c.phone)} className="link whitespace-nowrap">
              {c.phone}
            </a>
            .
          </p>
        )}
        {state === 'done' && quote && (
          <div className="space-y-1">
            {price !== null ? (
              <p className="tabular">
                <span className="font-semibold">{quote.commune}</span>
                {quote.km !== null && <> est à environ {quote.km} km de notre dépôt</>} : livraison et reprise <span className="font-bold">{eur(price)}</span>
                {install?.price != null && (
                  <>
                    , avec installation et démontage <span className="font-bold">{eur(price + install.price)}</span>
                  </>
                )}
                .
              </p>
            ) : (
              <p>
                <span className="font-semibold">{quote.commune}</span>
                {quote.km !== null && <> est à environ {quote.km} km de notre dépôt</>} : livraison sur devis.{' '}
                <Link to="/contact?devis=1" className="link">
                  Demander un prix
                </Link>
                , réponse {settings.booking.response_delay}.
              </p>
            )}
            {quote.estimated && price !== null && (
              <p className="text-[14px] text-muted">Prix estimé d’après la distance, confirmé à la réservation. En station de ski, la livraison se fait sur devis.</p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
