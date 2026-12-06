import { ArrowRight, CalendarCheck, Phone, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { DatesBar, DatesButton, PackCard, ProductCard } from '../../components/catalog'
import { PageHead } from '../../components/layout'
import { useMeta } from '../../components/seo'
import { ProductVisual } from '../../components/ui'
import { GUESTS, capacityOf, packFor } from '../../lib/advice'
import { contentFor } from '../../lib/events'
import { eur, phoneHref } from '../../lib/format'
import { EVENT_PAGES } from '../../lib/seo'
import { useCatalog } from '../../lib/store'
import type { Catalog, Pack, Product } from '../../lib/types'
import NotFound from './NotFound'

// Pages « mariage », « anniversaire » et « soirée d'entreprise » : le conseil d'abord (combien d'invités,
// les moments de l'événement), puis les packs, puis les compléments. Le contenu vient de src/lib/events.ts.

/** Liens vers les articles et packs cités dans un conseil ; ce qui est déjà dans le pack principal est signalé. */
function CatalogLinks({ slugs, cat, mainPack }: { slugs: string[]; cat: Catalog; mainPack?: Pack }) {
  const items = slugs
    .map((s) => {
      const p = cat.products.find((x) => x.slug === s && x.visible !== false)
      if (p) {
        const inPack = mainPack?.items.some((it) => it.product_id === p.id)
        const note = inPack
          ? `dans le ${mainPack!.name}`
          : p.rental_mode === 'sur_demande'
            ? 'sur demande'
            : p.price_24h
              ? `${eur(p.price_24h)} / 24 h`
              : ''
        return { to: `/materiel/${p.slug}`, name: p.name, note }
      }
      const k = cat.packs.find((x) => x.slug === s && x.visible !== false)
      if (k) return { to: `/packs/${k.slug}`, name: k.name, note: k.price_24h ? `${eur(k.price_24h)} / 24 h` : '' }
      return null
    })
    .filter((x): x is { to: string; name: string; note: string } => !!x)
  if (!items.length) return null
  return (
    <ul className="mt-3 flex flex-wrap gap-2">
      {items.map((it) => (
        <li key={it.to}>
          <Link
            to={it.to}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line-2 bg-white px-3.5 text-[14px] font-semibold hover:border-bordeaux/50 hover:text-bordeaux"
          >
            {it.name}
            {it.note && <span className="tabular font-normal whitespace-nowrap text-muted">{it.note}</span>}
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** « Combien d'invités ? » : met en avant le pack adapté parmi ceux de la page. */
function GuestPicker({ packs, value, onChange }: { packs: Pack[]; value: number | null; onChange: (g: number | null) => void }) {
  const advised = value === null ? null : packFor(packs, value)
  return (
    <div className="mt-6 rounded-[8px] bg-creme p-5">
      <p className="font-bold" id="invites">
        Combien d’invités ?
      </p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-labelledby="invites">
        {GUESTS.map((g) => {
          const on = value === g.max
          return (
            <button
              key={g.label}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? null : g.max)}
              className={`min-h-10 rounded-full border px-3.5 text-[14px] font-semibold transition-colors ${on ? 'border-bordeaux bg-bordeaux text-white' : 'border-line-2 bg-white hover:border-muted'}`}
            >
              {g.label}
            </button>
          )
        })}
      </div>
      {value !== null && (
        <p className="mt-3 text-[15px]" aria-live="polite">
          {advised ? (
            <>
              Nous conseillons le <span className="font-bold text-bordeaux">{advised.name}</span> ({advised.audience.toLowerCase()}) : il est mis en avant
              ci-dessous.{' '}
              <a href={`#pack-${advised.slug}`} className="link">
                Le voir
              </a>
            </>
          ) : (
            <>
              Au-delà, nous composons l’installation avec vous :{' '}
              <Link to="/contact?devis=1" className="link">
                demander un devis
              </Link>
              .
            </>
          )}
        </p>
      )}
    </div>
  )
}

export default function EventPageView() {
  const { pathname } = useLocation()
  const event = EVENT_PAGES.find((e) => e.path === pathname.replace(/\/+$/, ''))
  const cat = useCatalog()
  const [guests, setGuests] = useState<number | null>(null)
  useMeta(event ? event.meta : { title: 'Page introuvable', description: '', noindex: true })
  if (!event) return <NotFound />

  const { settings, zones, products, packs, services } = cat
  const c = settings.company
  const content = contentFor(event, cat)
  const shownPacks = event.packs.map((s) => packs.find((k) => k.slug === s && k.visible !== false)).filter((k): k is Pack => !!k)
  const mainPack = shownPacks[0]
  // Compléments : ni déjà dans le pack principal, ni déjà cités dans les conseils
  const cited = new Set(content.moments.flatMap((m) => m.links ?? []))
  const shownProducts = event.products
    .map((s) => products.find((p) => p.slug === s && p.visible !== false))
    .filter((p): p is Product => !!p)
    .filter((p) => !mainPack?.items.some((it) => it.product_id === p.id) && !cited.has(p.slug))
  const advised = guests === null ? null : packFor(shownPacks, guests)
  const others = EVENT_PAGES.filter((e) => e.path !== event.path)
  const isCorporate = event.path === '/soiree-entreprise'
  const prices = zones.map((z) => z.price).filter((v): v is number => v !== null && v > 0)
  const minZone = prices.length ? Math.min(...prices) : null
  const install = services.find((s) => s.id === 'installation' && s.visible !== false)
  const firstName = c.owner?.trim().split(/\s+/)[0] ?? ''
  const MomentList = content.chronological ? 'ol' : 'ul'

  return (
    <>
      <PageHead
        title={event.heading}
        compact
        actions={
          <>
            <DatesButton className="btn btn-gold">
              <CalendarCheck className="size-[18px]" strokeWidth={1.8} /> Vérifier ma date
            </DatesButton>
            {isCorporate ? (
              <Link to="/contact?devis=1" className="btn btn-dark">
                Demander un devis
              </Link>
            ) : (
              <a href={phoneHref(c.phone)} className="btn btn-dark tabular">
                <Phone className="size-4" /> {c.phone}
              </a>
            )}
          </>
        }
      >
        {content.intro}
      </PageHead>

      <div className="wrap -mt-6">
        <DatesBar />
      </div>

      <section className="wrap mt-12" aria-labelledby="moments">
        <h2 id="moments" className="display text-[34px] md:text-[42px]">
          {content.momentsTitle}
        </h2>
        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
          <figure className="lg:sticky lg:top-24">
            <div className="panel aspect-[4/3] overflow-hidden">
              <ProductVisual photo={event.photo} icon="speaker" label={event.photoAlt} />
            </div>
            <figcaption className="mt-2 text-[14px] text-muted">Une de nos installations.</figcaption>
          </figure>
          <div>
            <MomentList className="space-y-6">
              {content.moments.map((m) => (
                <li key={m.title} className="border-l-2 border-or pl-5">
                  <h3 className="text-[19px] font-bold">{m.title}</h3>
                  <p className="mt-1 text-[16px] text-ink/80">{m.text}</p>
                  {m.links && <CatalogLinks slugs={m.links} cat={cat} mainPack={mainPack} />}
                </li>
              ))}
            </MomentList>
            {/* Le conseil par invités suppose une jauge sur le pack principal (« Jusqu'à 200 personnes ») */}
            {mainPack && capacityOf(mainPack.audience) !== null && <GuestPicker packs={shownPacks} value={guests} onChange={setGuests} />}
          </div>
        </div>
      </section>

      {shownPacks.length > 0 && (
        <section className="wrap mt-16" aria-labelledby="packs-conseilles">
          <h2 id="packs-conseilles" className="display text-[34px] md:text-[42px]">
            {shownPacks.length > 1 ? 'Les packs conseillés' : 'Le pack conseillé'}
          </h2>
          <p className="mt-2 max-w-2xl text-muted">Le matériel déjà assorti. Choisissez vos dates pour voir s’il est disponible.</p>
          <div className="mt-6 space-y-6">
            {shownPacks.map((k) => (
              <PackCard key={k.id} pack={k} large heading="h3" advised={advised?.id === k.id} />
            ))}
          </div>
        </section>
      )}

      {shownProducts.length > 0 && (
        <section className="wrap mt-16" aria-labelledby="materiel-utile">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="materiel-utile" className="display text-[30px] md:text-[36px]">
              À ajouter si besoin
            </h2>
            <Link to="/materiel" className="link inline-flex items-center gap-1.5">
              Tout le catalogue <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {shownProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      <section className="wrap mt-16" aria-labelledby="livraison">
        <div className="rounded-[8px] bg-creme p-5 md:flex md:items-center md:justify-between md:gap-8 md:p-6">
          <div>
            <h2 id="livraison" className="text-lg font-bold">
              Livraison et installation
            </h2>
            <p className="tabular mt-1 text-[15px] text-ink/85">
              Retrait gratuit à {c.city}
              {minZone !== null && <> · livraison et reprise dès {eur(minZone)} selon la distance</>}
              {install?.price ? <> · installation {eur(install.price)}</> : null}
            </p>
          </div>
          <Link to="/prestations" className="link mt-3 inline-flex shrink-0 items-center gap-1.5 md:mt-0">
            Le prix pour votre commune <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>

      <section className="wrap mt-16" aria-labelledby="questions">
        <h2 id="questions" className="display text-[34px] md:text-[42px]">
          Questions fréquentes
        </h2>
        <div className="mt-5 divide-y divide-line rounded-[8px] border border-line bg-white">
          {content.faq.map(([q, a]) => (
            <details key={q} className="group px-5 py-4">
              <summary className="cursor-pointer list-none font-semibold marker:hidden">
                <span className="flex items-center justify-between gap-4">
                  {q}
                  <Plus className="size-5 shrink-0 text-or-ink transition-transform group-open:rotate-45" aria-hidden="true" />
                </span>
              </summary>
              <p className="mt-2 text-[15px] text-ink/80">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="wrap mt-16">
        <div className="flex flex-col items-start gap-6 rounded-[10px] bg-nuit px-6 py-10 text-creme md:flex-row md:items-center md:justify-between md:px-12">
          <div>
            <h2 className="display text-[32px] md:text-[42px]">{firstName ? `Un doute ? ${firstName} vous conseille` : 'Un doute ? On vous conseille'}</h2>
            <p className="mt-2 max-w-lg text-creme/80">
              Dites-nous votre nombre d’invités et votre salle : nous vous aidons à choisir. Appelez le{' '}
              <a href={phoneHref(c.phone)} className="font-semibold whitespace-nowrap text-or-3 underline decoration-or-3/40 underline-offset-[3px]">
                {c.phone}
              </a>{' '}
              ou{' '}
              <Link to={isCorporate ? '/contact?devis=1' : '/contact'} className="font-semibold text-or-3 underline decoration-or-3/40 underline-offset-[3px]">
                {isCorporate ? 'demandez un devis' : 'écrivez-nous'}
              </Link>
              .
            </p>
          </div>
          <DatesButton className="btn btn-gold shrink-0">
            <CalendarCheck className="size-[18px]" strokeWidth={1.8} /> Vérifier ma date
          </DatesButton>
        </div>
        <p className="mt-6 text-[15px] text-muted">
          Vous préparez aussi{' '}
          {others.map((o, i) => (
            <span key={o.path}>
              {i > 0 && (i === others.length - 1 ? ' ou ' : ', ')}
              <Link to={o.path} className="link">
                {o.phrase}
              </Link>
            </span>
          ))}
          {' ?'}
        </p>
      </section>
    </>
  )
}
