import { ArrowRight, CalendarCheck, Phone, Plus, Truck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { AddControl, DatesBar, DatesButton } from '../../components/catalog'
import { PageHead } from '../../components/layout'
import { useMeta } from '../../components/seo'
import { GUESTS, packFor } from '../../lib/advice'
import { eur, phoneHref } from '../../lib/format'
import { packStock, unitPrice } from '../../lib/rules'
import { EVENT_PAGES, TOWN_PAGES } from '../../lib/seo'
import { useCatalog, useQuote, useToast } from '../../lib/store'
import { townContent, townPageFor } from '../../lib/towns'
import NotFound from './NotFound'

// Pages « Location sono à Chambéry », « à Annecy »… : ce qui est propre à la ville d'abord (le prix livré ici,
// les communes au même tarif), puis les packs en version courte. Le contenu vient de src/lib/towns.ts.

export default function TownPageView() {
  const { pathname } = useLocation()
  const page = TOWN_PAGES.find((t) => t.path === pathname.replace(/\/+$/, ''))
  const cat = useCatalog()
  const q = useQuote()
  const toast = useToast()
  const [guests, setGuests] = useState<number | null>(null)
  useMeta(page?.meta ?? TOWN_PAGES[0].meta)
  const content = page ? townContent(page, cat) : null
  const zone = content?.zone ?? null

  // La zone de la ville est retenue pour la réservation (sans imposer la livraison : le retrait reste possible)
  useEffect(() => {
    if (zone && !q.state.zone_id) q.update({ zone_id: zone.id })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zone?.id])

  if (!page || !content) return <NotFound />

  const { packs, settings } = cat
  const c = settings.company
  const { install, deliveryLine, same, faq } = content
  const shownPacks = packs.filter((k) => k.visible !== false)
  const others = TOWN_PAGES.filter((t) => t.path !== page.path)
  const formula = q.state.formula === '24h' ? '24h' : 'weekend'
  const datesChosen = !!q.state.start && !!q.end && !q.datesError
  const delivered = q.state.delivery_mode !== 'retrait' && q.state.zone_id === zone?.id
  const advised = guests === null ? null : packFor(shownPacks, guests)
  const priceHere = zone ? (zone.price === null ? 'sur devis' : eur(zone.price)) : 'nous appeler'

  const deliverHere = () => {
    if (!zone) return
    q.update({ delivery_mode: 'livraison', zone_id: zone.id })
    toast(`Livraison ${page.at} ajoutée à votre réservation`)
  }

  return (
    <>
      <PageHead
        title={`Location de sono et d’éclairage ${page.at}`}
        compact
        actions={
          <>
            {datesChosen ? (
              <a href="#packs-ville" className="btn btn-gold">
                Voir les packs disponibles
              </a>
            ) : (
              <DatesButton className="btn btn-gold">
                <CalendarCheck className="size-[18px]" strokeWidth={1.8} /> Vérifier ma date
              </DatesButton>
            )}
            <a href={phoneHref(c.phone)} className="btn btn-dark tabular">
              <Phone className="size-4" /> {c.phone}
            </a>
          </>
        }
      >
        <span className="block font-semibold text-white">
          Livraison et reprise {page.at} : {priceHere} · retrait gratuit à {c.city}
        </span>
        <span className="mt-1 block">{page.situation}</span>
      </PageHead>

      <div className="wrap -mt-6">
        <DatesBar />
      </div>

      <section className="wrap mt-12 grid gap-8 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]" aria-labelledby="livraison-ville">
        <div>
          <h2 id="livraison-ville" className="display text-[34px] text-bordeaux md:text-[42px]">
            Livraison {page.at}
          </h2>
          <p className="mt-3 max-w-[58ch] text-[17px] text-ink/80">{deliveryLine}</p>
          {same.length > 0 && (
            <p className="mt-3 max-w-[58ch] text-[17px] text-ink/80">
              Même tarif pour :{' '}
              {same.map((t, i) => {
                const tp = townPageFor(t)
                return (
                  <span key={t}>
                    {i > 0 && ', '}
                    {tp ? (
                      <Link to={tp.path} className="link">
                        {t}
                      </Link>
                    ) : (
                      t
                    )}
                  </span>
                )
              })}
              .
            </p>
          )}
          <p className="mt-3 max-w-[58ch] text-[17px] text-ink/80">
            Ou retrait gratuit à notre dépôt, {c.address}, {c.postal_code} {c.city}, sur rendez-vous.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
            {zone && zone.price !== null && (
              delivered ? (
                <span className="text-[15px] font-semibold text-ok">Livraison {page.at} choisie pour votre réservation</span>
              ) : (
                <button type="button" className="btn btn-outline btn-sm" onClick={deliverHere}>
                  <Truck className="size-4" aria-hidden="true" /> Me faire livrer {page.at}
                </button>
              )
            )}
            <Link to="/prestations" className="link inline-flex items-center gap-1.5">
              Une autre commune ? Le prix pour la vôtre <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
        <dl className="grid gap-px self-start overflow-hidden rounded-[10px] border border-line bg-line text-[15px]">
          <div className="flex items-baseline justify-between gap-4 bg-white px-5 py-4">
            <dt className="text-muted">Retrait à {c.city}</dt>
            <dd className="font-bold">Gratuit</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 bg-white px-5 py-4">
            <dt className="text-muted">Livraison et reprise {page.at}</dt>
            <dd className="tabular font-bold whitespace-nowrap">{zone ? (zone.price === null ? 'Sur devis' : eur(zone.price)) : 'Nous appeler'}</dd>
          </div>
          {install && (
            <div className="flex items-baseline justify-between gap-4 bg-white px-5 py-4">
              <dt className="text-muted">{install.name}</dt>
              <dd className="tabular text-right font-bold">
                {eur(install.price)}
                <span className="block text-[13px] font-normal text-muted">{install.unit_label}</span>
              </dd>
            </div>
          )}
        </dl>
      </section>

      {shownPacks.length > 0 && (
        <section id="packs-ville" className="wrap mt-16 scroll-mt-28" aria-labelledby="packs-ville-titre">
          <h2 id="packs-ville-titre" className="display text-[34px] text-bordeaux md:text-[42px]">
            Les packs livrés {page.at}
          </h2>
          <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Nombre d’invités">
            <span className="mr-1 text-[15px] text-muted">Combien d’invités ?</span>
            {GUESTS.map((g) => {
              const on = guests === g.max
              return (
                <button
                  key={g.label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setGuests(on ? null : g.max)}
                  className={`min-h-10 rounded-full border px-3.5 text-[14px] font-semibold transition-colors ${on ? 'border-bordeaux bg-bordeaux text-white' : 'border-line-2 bg-white hover:border-muted'}`}
                >
                  {g.label}
                </button>
              )
            })}
          </div>
          {guests !== null && !advised && (
            <p className="mt-3 text-[15px]">
              Au-delà, nous composons l’installation avec vous :{' '}
              <Link to="/contact?devis=1" className="link">
                demander un devis
              </Link>
              .
            </p>
          )}
          <ul className="mt-5 divide-y divide-line rounded-[10px] border border-line bg-white">
            {shownPacks.map((k) => {
              const price = unitPrice(k, formula)
              const withDelivery = price !== null && zone?.price != null ? price + zone.price : null
              const withInstall = withDelivery !== null && install?.price != null ? withDelivery + install.price : null
              const stock = q.availability ? packStock(k, q.available) : null
              const on = advised?.id === k.id
              return (
                <li key={k.id} className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between md:p-5 ${on ? 'bg-or/10' : ''}`}>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <Link to={`/packs/${k.slug}`} className="text-[18px] font-bold hover:text-bordeaux">
                        {k.name}
                      </Link>
                      {on && <span className="rounded-full bg-or-3 px-2 py-0.5 text-[12px] font-bold text-nuit">Conseillé pour vous</span>}
                    </p>
                    <p className="text-[14px] text-muted">{k.audience}</p>
                    <p className="tabular mt-1 text-[15px]">
                      <span className="font-semibold">{eur(price)}</span> {formula === '24h' ? 'les 24 h' : 'le week-end'}
                      {withDelivery !== null && (
                        <>
                          {' '}
                          · livré {page.at} : <span className="font-semibold">{eur(withDelivery)}</span>
                        </>
                      )}
                      {withInstall !== null && (
                        <>
                          {' '}
                          · installé : <span className="font-semibold">{eur(withInstall)}</span>
                        </>
                      )}
                    </p>
                    {stock === 0 && <p className="text-[14px] font-medium text-bad">Indisponible à vos dates</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <Link to={`/packs/${k.slug}`} className="link text-[14px]">
                      Le contenu
                    </Link>
                    {stock !== 0 && <AddControl kind="pack" id={k.id} name={k.name} max={stock ?? 1} />}
                  </div>
                </li>
              )
            })}
          </ul>
          <p className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px]">
            <span className="text-muted">Nos conseils selon votre fête :</span>
            {EVENT_PAGES.map((e) => (
              <Link key={e.path} to={e.path} className="link">
                {e.label}
              </Link>
            ))}
            <Link to="/contact?devis=1" className="link">
              Fête de village, association
            </Link>
          </p>
        </section>
      )}

      <section className="wrap mt-16" aria-labelledby="questions-ville">
        <h2 id="questions-ville" className="display text-[34px] text-bordeaux md:text-[42px]">
          Questions fréquentes
        </h2>
        <div className="mt-5 divide-y divide-line rounded-[10px] border border-line bg-white">
          {faq.map(([qq, a], i) => (
            <details key={qq} className="group px-5 py-4">
              <summary className="cursor-pointer list-none font-semibold marker:hidden">
                <span className="flex items-center justify-between gap-4">
                  {qq}
                  <Plus className="size-5 shrink-0 text-or-ink transition-transform group-open:rotate-45" aria-hidden="true" />
                </span>
              </summary>
              <p className="mt-2 max-w-[65ch] text-[15px] text-ink/80">{a}</p>
              {i === faq.length - 1 && (
                <Link to="/contact?devis=1" className="link mt-2 inline-block text-[15px]">
                  Demander un devis
                </Link>
              )}
            </details>
          ))}
        </div>
      </section>

      <section className="wrap mt-16" aria-labelledby="autres-villes">
        <h2 id="autres-villes" className="text-xl font-bold">
          Nous livrons aussi
        </h2>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
          {others.map((t) => (
            <li key={t.path}>
              <Link to={t.path} className="link">
                {t.town}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="wrap mt-16">
        <div className="flex flex-col items-start gap-6 rounded-[20px] bg-bordeaux px-6 py-10 text-creme md:flex-row md:items-center md:justify-between md:px-12">
          <div>
            <h2 className="display text-[32px] text-white md:text-[42px]">Une date en tête ?</h2>
            <p className="mt-2 max-w-lg text-creme/85">
              Réservez en ligne en quelques minutes, ou appelez-nous au{' '}
              <a href={phoneHref(c.phone)} className="font-semibold whitespace-nowrap text-or-3 underline decoration-or-3/40 underline-offset-[3px]">
                {c.phone}
              </a>
              .
            </p>
          </div>
          <DatesButton className="btn btn-gold">
            <CalendarCheck className="size-[18px]" strokeWidth={1.8} /> Vérifier ma date
          </DatesButton>
        </div>
      </section>
    </>
  )
}
