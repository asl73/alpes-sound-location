import { ArrowRight, ChevronRight, Expand } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router'
import { AddControl, DatesBar, PackCard, PriceLine, ProductCard, StockNote } from '../../components/catalog'
import { PageHead } from '../../components/layout'
import { useMeta } from '../../components/seo'
import { PhotoStrip } from '../../components/gallery'
import { CategoryIcon, Lightbox, Notice, Photo, ProductVisual } from '../../components/ui'
import { eur, phoneHref } from '../../lib/format'
import { packStock } from '../../lib/rules'
import { PAGES, eventForPack, packMeta, privateMeta, productMeta } from '../../lib/seo'
import { useCatalog, useQuote } from '../../lib/store'
import { GUESTS, capacityOf, packFor } from '../../lib/advice'
import type { Pack, Product } from '../../lib/types'
import { useState } from 'react'
import NotFound from './NotFound'

export function CatalogPage() {
  const { categories, products, packs, settings } = useCatalog()
  const { state, end, datesError, availability, available } = useQuote()
  const [params] = useSearchParams()
  const [onlyFree, setOnlyFree] = useState(false)
  useMeta(PAGES['/materiel'])
  const withItems = categories.filter((c) => products.some((p) => p.category_id === c.id))
  const requested = params.get('categorie')
  // Un lien ancien ou mal tapé (?categorie=xyz) affiche tout le catalogue plutôt qu'une page vide
  const active = requested && withItems.some((c) => c.id === requested) ? requested : null
  const unknown = !!requested && !active
  const shown = active ? withItems.filter((c) => c.id === active) : withItems
  const datesChosen = !!state.start && !!end && !datesError
  const visible = (p: Product) => !onlyFree || !availability || available(p.id) > 0
  const c = settings.company

  return (
    <>
      <PageHead title="Le matériel" compact>
        {datesChosen
          ? 'La disponibilité à vos dates s’affiche sur chaque article.'
          : 'Indiquez vos dates : la disponibilité de chaque article s’affiche aussitôt.'}{' '}
        Matériel vérifié avant chaque départ, à retirer à {c.city} ou livré et installé en {c.area}.
      </PageHead>
      <div className="wrap -mt-6">
        <DatesBar />
        <ChooseHelp packs={packs} products={products} phone={c.phone} />
        <div className="sticky z-30 -mx-4 mt-6 border-b border-line bg-paper px-4 py-3" style={{ top: 'calc(env(safe-area-inset-top, 0px) + 72px)' }}>
          <div className="flex items-center gap-3">
            <nav className="no-scrollbar flex min-w-0 flex-1 gap-2 overflow-x-auto" aria-label="Catégories">
              {[{ id: null as string | null, name: 'Tout le matériel' }, ...withItems].map((cat) => {
                const on = (cat.id ?? null) === active
                return (
                  <Link
                    key={cat.id ?? 'tout'}
                    to={cat.id ? `?categorie=${cat.id}` : '.'}
                    replace
                    preventScrollReset
                    aria-current={on ? 'page' : undefined}
                    className={`inline-flex min-h-10 shrink-0 items-center rounded-full border px-4 text-[14px] font-semibold whitespace-nowrap transition-colors ${on ? 'border-nuit bg-nuit text-creme' : 'border-line-2 bg-white hover:border-muted'}`}
                  >
                    {cat.name}
                  </Link>
                )
              })}
            </nav>
            {availability && (
              <label className="hidden shrink-0 cursor-pointer items-center gap-2 text-[14px] font-semibold sm:flex">
                <input type="checkbox" className="size-4 accent-bordeaux" checked={onlyFree} onChange={(e) => setOnlyFree(e.target.checked)} />
                Disponibles seulement
              </label>
            )}
          </div>
          {availability && (
            <label className="mt-2 flex cursor-pointer items-center gap-2 text-[14px] font-semibold sm:hidden">
              <input type="checkbox" className="size-4 accent-bordeaux" checked={onlyFree} onChange={(e) => setOnlyFree(e.target.checked)} />
              Disponibles seulement
            </label>
          )}
        </div>
        {unknown && (
          <div className="mt-6">
            <Notice tone="info">Cette catégorie n’existe plus : voici tout le matériel.</Notice>
          </div>
        )}
        <div className="mt-8 space-y-14">
          {shown.map((cat) => {
            const list = products.filter((p) => p.category_id === cat.id && visible(p))
            if (!list.length)
              return onlyFree && active ? (
                <p key={cat.id} className="text-muted">
                  Rien de libre dans cette catégorie à vos dates.{' '}
                  <button type="button" className="link" onClick={() => setOnlyFree(false)}>
                    Tout afficher
                  </button>
                </p>
              ) : null
            return (
              <section key={cat.id} aria-labelledby={`cat-${cat.id}`} className="scroll-mt-40">
                <div className="mb-5 flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-[6px] bg-nuit text-or-2">
                    <CategoryIcon icon={cat.icon} />
                  </span>
                  <div>
                    <h2 id={`cat-${cat.id}`} className="display text-[30px]">
                      {cat.name}
                    </h2>
                    <p className="text-[14px] text-muted">{cat.description}</p>
                  </div>
                </div>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      </div>
    </>
  )
}

/** « Vous ne savez pas quoi choisir ? » en haut du catalogue : nombre d'invités → pack conseillé, ou un appel. */
function ChooseHelp({ packs, products, phone }: { packs: Pack[]; products: Product[]; phone: string }) {
  const [guests, setGuests] = useState<number | null>(null)
  const pack = guests === null ? null : packFor(packs, guests)
  // Sono complète à l'unité dont la jauge couvre aussi ce nombre d'invités
  const single =
    guests === null
      ? null
      : (products
          .map((p) => ({ p, cap: capacityOf(p.summary) }))
          .filter((x) => x.cap !== null && x.cap >= guests)
          .sort((a, b) => a.cap! - b.cap!)[0]?.p ?? null)
  return (
    <section className="mt-5 rounded-[8px] bg-creme p-5 md:p-6" aria-labelledby="choisir">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between lg:gap-10">
        <div>
          <h2 id="choisir" className="text-lg font-bold">
            Vous ne savez pas quoi choisir ?
          </h2>
          <p className="mt-1 text-muted">
            Dites-nous combien vous serez, ou appelez-nous au{' '}
            <a href={phoneHref(phone)} className="font-semibold whitespace-nowrap text-bordeaux underline decoration-bordeaux/30 underline-offset-[3px]">
              {phone}
            </a>
            .
          </p>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Nombre d’invités">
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
        </div>
        <div className="lg:max-w-[46%] lg:pt-1" aria-live="polite">
          {guests === null ? (
            <div className="flex flex-wrap gap-3">
              <Link to="/packs" className="btn btn-primary">
                Voir les packs <ArrowRight className="size-4" />
              </Link>
              <Link to="/packs/sur-mesure" className="btn btn-outline">
                Composer mon pack
              </Link>
            </div>
          ) : pack ? (
            <div>
              <p className="text-[15px]">
                Nous conseillons le <span className="font-bold text-bordeaux">{pack.name}</span>, le matériel déjà assorti
                {pack.price_24h !== null && <>, dès <span className="tabular font-semibold">{eur(pack.price_24h)}</span></>}.
                {single && (
                  <>
                    {' '}
                    Pour le son seul :{' '}
                    <Link to={`/materiel/${single.slug}`} className="link">
                      {single.name}
                    </Link>
                    .
                  </>
                )}
              </p>
              <Link to={`/packs/${pack.slug}`} className="btn btn-primary mt-3">
                Voir le {pack.name} <ArrowRight className="size-4" />
              </Link>
            </div>
          ) : (
            <div>
              <p className="text-[15px]">Au-delà de 200 invités, nous composons l’installation avec vous.</p>
              <Link to="/contact?devis=1" className="btn btn-primary mt-3">
                Demander un devis
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export function ProductPage() {
  const { slug } = useParams()
  const { products, categories, packs, settings } = useCatalog()
  const { availability, available, state } = useQuote()
  const product = products.find((p) => p.slug === slug)
  const [photo, setPhoto] = useState(0)
  const [viewer, setViewer] = useState<number | null>(null)
  useMeta(product ? productMeta(product) : privateMeta('Article introuvable'))
  if (!product) return <NotFound />
  const cat = categories.find((c) => c.id === product.category_id)
  const inPacks = packs.filter((k) => k.items.some((it) => it.product_id === product.id))
  const avail = availability ? available(product.id) : null
  const current = Math.min(photo, Math.max(0, product.photos.length - 1))

  return (
    <div className="wrap pt-6">
      <nav className="flex items-center gap-1.5 text-[14px] text-muted" aria-label="Fil d’Ariane">
        <Link to="/materiel" className="hover:text-ink">
          Matériel
        </Link>
        <ChevronRight className="size-4" />
        <Link to={`/materiel?categorie=${cat?.id ?? ''}`} className="hover:text-ink">
          {cat?.name}
        </Link>
      </nav>

      <div className="mt-5 grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
        <div className="min-w-0">
          {product.photos.length > 0 ? (
            <button
              type="button"
              onClick={() => setViewer(current)}
              className="group relative block aspect-[4/3] w-full overflow-hidden rounded-[8px] outline-offset-2 focus-visible:outline-2 focus-visible:outline-bordeaux"
              aria-label={`Agrandir la photo : ${product.name}`}
            >
              <ProductVisual photo={product.photos[current]} icon={cat?.icon ?? 'box'} label={product.name} size="lg" />
              <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-nuit/75 px-3 py-1.5 text-[13px] font-semibold text-creme backdrop-blur">
                <Expand className="size-3.5" /> Agrandir
              </span>
            </button>
          ) : (
            <div className="aspect-[4/3] overflow-hidden rounded-[8px]">
              <ProductVisual icon={cat?.icon ?? 'box'} label={product.name} size="lg" />
            </div>
          )}
          {product.photos.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto">
              {product.photos.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setPhoto(i)}
                  className={`size-20 shrink-0 overflow-hidden rounded-[6px] border-2 ${i === current ? 'border-bordeaux' : 'border-transparent'}`}
                  aria-label={`Afficher la photo ${i + 1}`}
                  aria-pressed={i === current}
                >
                  <Photo src={src} alt="" sizes="80px" />
                </button>
              ))}
            </div>
          )}
          {product.photos.length > 0 && <p className="mt-2 text-[13px] text-muted">Photos non contractuelles.</p>}
          <Lightbox photos={product.photos.map((src) => ({ src, caption: product.name }))} index={viewer} onIndex={setViewer} onClose={() => setViewer(null)} />
        </div>

        <div>
          {(product.brand || product.model) && <p className="text-muted">{[product.brand, product.model].filter(Boolean).join(' ')}</p>}
          <h1 className="display mt-1 text-[44px] md:text-[56px]">{product.name}</h1>
          <p className="mt-3 text-[17px] text-ink/80">{product.summary}</p>

          <div className="mt-6 rounded-[8px] border border-line bg-white p-5">
            <PriceLine item={product} unit={`Prix ${product.unit_label}`} />
            <p className="mt-2 text-[14px] text-muted">Plus long ou en semaine : tarif sur devis.</p>
            <div className="mt-4">
              <DatesBar />
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <StockNote available={avail} total={product.quantity} />
              <AddControl
                kind="product"
                id={product.id}
                name={product.name}
                max={avail ?? product.quantity}
                disabled={product.rental_mode === 'pack_uniquement'}
                disabledLabel="Uniquement en pack"
              />
            </div>
          </div>

          {product.rental_mode === 'sur_demande' && (
            <div className="mt-4">
              <Notice tone="warn" title="Location sur demande">
                Nous validons chaque location de cet article avant de confirmer.{product.caution ? ` Caution spécifique : ${eur(product.caution)}.` : ''}
              </Notice>
            </div>
          )}

          {product.included.length > 0 && (
            <div className="mt-6">
              <p className="font-bold">Fourni avec</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] text-ink/85 marker:text-or">
                {product.included.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="mt-12 grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
        <section>
          <h2 className="display text-[30px]">Fiche technique</h2>
          <dl className="mt-4 divide-y divide-line overflow-hidden rounded-[8px] border border-line bg-white">
            {product.specs.map((s) => (
              <div key={s.label} className="grid grid-cols-[minmax(0,10rem)_1fr] gap-4 px-4 py-3 text-[15px]">
                <dt className="text-muted">{s.label}</dt>
                <dd className="tabular font-semibold">{s.value}</dd>
              </div>
            ))}
            <div className="grid grid-cols-[minmax(0,10rem)_1fr] gap-4 px-4 py-3 text-[15px]">
              <dt className="text-muted">En stock</dt>
              <dd className="tabular font-semibold">{product.quantity}</dd>
            </div>
          </dl>
          {product.description && <p className="mt-6 max-w-prose text-[16px] text-ink/85">{product.description}</p>}
        </section>
        <section>
          {inPacks.length > 0 && (
            <>
              <h2 className="display text-[30px]">Inclus dans</h2>
              <ul className="mt-4 space-y-2">
                {inPacks.map((k) => {
                  const stock = availability ? packStock(k, available) : null
                  return (
                    <li key={k.id}>
                      <Link to={`/packs/${k.slug}`} className="panel flex items-center justify-between gap-4 px-4 py-3 hover:border-bordeaux/40">
                        <span>
                          <span className="block font-bold">{k.name}</span>
                          <span className="block text-[14px] text-muted">{k.audience}</span>
                        </span>
                        <span className="tabular text-right text-[14px]">
                          <span className="block font-bold">{eur(state.formula === '24h' ? k.price_24h : k.price_weekend)}</span>
                          <span className="text-muted">{stock === 0 ? 'indisponible' : state.formula === '24h' ? 'les 24 h' : 'le week-end'}</span>
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
          <div className="mt-6 rounded-[8px] bg-creme p-5 text-[15px]">
            <p className="font-bold">Paiement et caution</p>
            <p className="mt-1 text-ink/80">
              Acompte de {settings.booking.deposit_percent} % ou totalité à la réservation, payé en ligne. Caution de {eur(product.caution ?? settings.booking.caution_amount)} par{' '}
              {settings.booking.caution_method}.
            </p>
          </div>
        </section>
      </div>
    </div>
  )
}

/** Encart vers le pack sur mesure. */
function CustomPackBanner() {
  const { settings } = useCatalog()
  const pct = Math.round(settings.booking.custom_discount_percent ?? 0)
  const min = settings.booking.custom_discount_min_items ?? 3
  return (
    <div className="mt-8 flex flex-col items-start gap-4 rounded-[10px] bg-nuit p-6 text-creme md:flex-row md:items-center md:justify-between md:p-8">
      <div>
        <p className="display text-[30px]">Aucun pack ne vous correspond ?</p>
        <p className="mt-1 max-w-xl text-creme/80">
          Composez le vôtre : le son, les micros et la lumière, article par article.{pct > 0 && ` Dès ${min} articles différents, ${pct} % de remise.`}
        </p>
      </div>
      <Link to="/packs/sur-mesure" className="btn btn-gold shrink-0">
        Composer mon pack <ArrowRight className="size-4" />
      </Link>
    </div>
  )
}

export function PacksPage() {
  const { packs } = useCatalog()
  useMeta(PAGES['/packs'])
  return (
    <>
      <PageHead
        kicker="Packs"
        title="Les packs"
        actions={
          <Link to="/packs/sur-mesure" className="btn btn-gold">
            Composer mon pack <ArrowRight className="size-4" />
          </Link>
        }
      >
        Le matériel assorti pour chaque type d’événement, moins cher qu’à l’unité. Vous pouvez aussi composer le vôtre, article par article.
      </PageHead>
      <div className="wrap -mt-6">
        <DatesBar />
        <div className="mt-8 space-y-6">
          {packs.map((p) => (
            <PackCard key={p.id} pack={p} large heading="h2" />
          ))}
        </div>
        <CustomPackBanner />
      </div>
    </>
  )
}

export function PackPage() {
  const { slug } = useParams()
  const { packs, settings } = useCatalog()
  const pack = packs.find((p) => p.slug === slug)
  useMeta(pack ? packMeta(pack) : privateMeta('Pack introuvable'))
  if (!pack) return <NotFound />
  const others = packs.filter((p) => p.id !== pack.id)
  const event = eventForPack(pack.slug)
  return (
    <div className="wrap pt-6">
      <nav className="flex items-center gap-1.5 text-[14px] text-muted" aria-label="Fil d’Ariane">
        <Link to="/packs" className="hover:text-ink">
          Packs
        </Link>
        <ChevronRight className="size-4" />
        <span>{pack.name}</span>
      </nav>
      <p className="mt-6 text-[13px] font-semibold text-or-ink">{pack.audience}</p>
      <h1 className="display mt-1 text-[48px] md:text-[64px]">{pack.name}</h1>
      <p className="mt-3 max-w-[58ch] text-[17px] text-ink/80">{pack.description}</p>
      {event && (
        <Link to={event.path} className="link mt-3 inline-flex items-center gap-1.5 text-[15px]">
          {event.heading} : nos conseils <ArrowRight className="size-4" />
        </Link>
      )}
      <div className="mt-6">
        <DatesBar />
      </div>
      <div className="mt-6">
        <PackCard pack={pack} large heading="h2" />
      </div>
      <div className="mt-6 rounded-[8px] bg-creme p-5 text-[15px]">
        <p className="font-bold">Paiement et caution</p>
        <p className="mt-1 text-ink/80">
          Acompte de {settings.booking.deposit_percent} % ou totalité à la réservation, payé en ligne. Caution de {eur(pack.caution ?? settings.booking.caution_amount)} par{' '}
          {settings.booking.caution_method}.
        </p>
      </div>
      {pack.photos.length > 1 && (
        <section className="mt-10" aria-labelledby="pack-photos">
          <h2 id="pack-photos" className="display text-[30px]">
            En situation
          </h2>
          <div className="mt-4">
            <PhotoStrip photos={pack.photos.slice(1)} label={pack.name} note="Photos non contractuelles : le contenu exact du pack est détaillé ci-dessus." />
          </div>
        </section>
      )}
      {others.length > 0 && (
        <section className="mt-14">
          <h2 className="display text-[30px]">Les autres packs</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {others.map((p) => (
              <Link key={p.id} to={`/packs/${p.slug}`} className="panel flex items-center justify-between gap-3 px-4 py-3 hover:border-bordeaux/40">
                <span>
                  <span className="block font-bold">{p.name}</span>
                  <span className="text-[14px] text-muted">{p.audience}</span>
                </span>
                <ChevronRight className="size-5 text-muted" />
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
