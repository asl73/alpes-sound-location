import { ArrowRight, CircleCheck, Sparkles, TriangleAlert, Users, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { AddControl, DatesBar, StockNote, UnavailableHelp } from '../../components/catalog'
import { PageHead } from '../../components/layout'
import { useMeta } from '../../components/seo'
import { CategoryIcon, ProductVisual } from '../../components/ui'
import { capacityOf, packFor, pairingOf } from '../../lib/advice'
import { eur, phoneHref, plural } from '../../lib/format'
import { customDiscount, itemsTotal, unitPrice } from '../../lib/rules'
import { PAGES } from '../../lib/seo'
import { useCatalog, useQuote, useToast } from '../../lib/store'
import type { Catalog, Product } from '../../lib/types'

type Size = 's' | 'm' | 'l' | 'xl'

/**
 * La sono conseillée selon le nombre d'invités (articles repérés par leur adresse, ignorés s'ils n'existent plus).
 * `guests` sert à proposer le pack tout prêt équivalent et à vérifier la couverture dans le récapitulatif.
 */
const ADVICE: Record<Size, { label: string; hint: string; guests: number; lines: [slug: string, qty: number][] }> = {
  s: { label: 'Jusqu’à 30', hint: 'Apéritif, fête à la maison', guests: 30, lines: [['enceinte-jbl-partybox-on-the-go', 1]] },
  m: { label: '30 à 60', hint: 'Anniversaire, fête de famille', guests: 60, lines: [['enceinte-alto-ts410', 2], ['pied-enceinte', 2]] },
  l: { label: '60 à 120', hint: 'Grande soirée, association', guests: 120, lines: [['sono-1600w-elokance', 1]] },
  xl: { label: 'Plus de 120', hint: 'Mariage, grande réception', guests: 200, lines: [['enceinte-alto-ts410', 4], ['caisson-alto-ts15s', 1], ['pied-enceinte', 4]] },
}

/** Moins cher d'abord : pour proposer un micro ou une lumière simple. */
const cheapest = (list: Product[], formula: ReturnType<typeof useQuote>['state']['formula']) =>
  [...list].sort((a, b) => (unitPrice(a, formula) ?? Infinity) - (unitPrice(b, formula) ?? Infinity))[0]

const minus = (t: string) => t.replace('-', '−')

function priceText(p: Product, formula: ReturnType<typeof useQuote>['state']['formula']) {
  const u = unitPrice(p, formula)
  if (u === null) return 'Prix sur devis'
  if (u === 0) return 'Offert'
  return `${eur(u)} ${formula === '24h' ? 'les 24 h' : 'le week-end'}`
}

/** Ce que la sélection couvre déjà : la plus grande jauge connue parmi les packs et les sonos complètes. */
function coverage(catalog: Catalog, lines: ReturnType<typeof useQuote>['state']['lines']) {
  let best: { cap: number; name: string } | null = null
  let hasSound = false
  for (const l of lines) {
    if (l.kind === 'pack') {
      const k = catalog.packs.find((x) => x.id === l.ref_id)
      if (!k) continue
      // Un pack contient toujours de quoi faire du son
      hasSound = true
      const cap = capacityOf(k.audience)
      if (cap && (!best || cap > best.cap)) best = { cap, name: k.name }
    } else {
      const p = catalog.products.find((x) => x.id === l.ref_id)
      if (!p) continue
      if (pairingOf(p) === 'alone') hasSound = true
      const cap = capacityOf(p.summary)
      if (cap && (!best || cap > best.cap)) best = { cap, name: p.name }
    }
  }
  return { best, hasSound }
}

/** Conseil selon la taille de l'événement : la sono, et en option la voix et la lumière. */
function Advice({ size, setSize }: { size: Size | null; setSize: (s: Size) => void }) {
  const catalog = useCatalog()
  const { products, packs, settings } = catalog
  const q = useQuote()
  const toast = useToast()
  const formula = q.state.formula
  const [speeches, setSpeeches] = useState(false)
  const [dance, setDance] = useState(false)
  const [applied, setApplied] = useState<string | null>(null)
  const advice = size ? ADVICE[size] : null
  const usable = (p: Product) => p.rental_mode !== 'pack_uniquement' && (!q.availability || q.available(p.id) > 0)
  const mic = cheapest(products.filter((p) => p.category_id === 'micros' && usable(p)), formula)
  const light = products.find((p) => p.slug === 'pied-4-par-led' && usable(p)) ?? cheapest(products.filter((p) => p.category_id === 'eclairage' && usable(p)), formula)
  const lines = [
    ...(advice?.lines ?? []).map(([slug, qty]) => ({ product: products.find((p) => p.slug === slug), qty })),
    ...(speeches && mic ? [{ product: mic, qty: 1 }] : []),
    ...(dance && light ? [{ product: light, qty: 1 }] : []),
  ].filter((l): l is { product: Product; qty: number } => !!l.product)
  const key = `${size}-${speeches}-${dance}`
  const adviceTotal = lines.reduce<number | null>((sum, l) => {
    const u = unitPrice(l.product, formula)
    return sum === null || u === null ? null : sum + u * l.qty
  }, 0)
  const ready = advice ? packFor(packs, advice.guests) : null
  const readyPrice = ready ? unitPrice(ready, formula) : null
  const { best, hasSound } = coverage(catalog, q.state.lines)

  const apply = () => {
    const short: string[] = []
    for (const { product, qty } of lines) {
      const max = q.availability ? q.available(product.id) : product.quantity
      const target = Math.min(Math.max(q.qtyOf('product', product.id), qty), max)
      if (target < qty) short.push(`${product.name} : ${max} disponible${max > 1 ? 's' : ''}`)
      if (target > 0) q.setQty('product', product.id, target)
    }
    setApplied(key)
    toast(short.length ? `Ajouté en partie, pas assez à vos dates (${short.join(', ')})` : 'Sélection ajoutée à votre pack', short.length ? 'bad' : 'ok')
  }

  return (
    <section className="panel p-5 md:p-6" aria-labelledby="pb-guests">
      <h2 id="pb-guests" className="flex items-center gap-2 text-lg font-bold">
        <Users className="size-5 text-or-ink" aria-hidden="true" /> Combien serez-vous ?
      </h2>
      <p className="mt-1 text-[15px] text-muted">Nous vous conseillons le matériel adapté. Vous pouvez ensuite tout ajuster.</p>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Nombre d’invités">
        {(Object.keys(ADVICE) as Size[]).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={size === k}
            onClick={() => setSize(k)}
            className={`rounded-[6px] border px-3 py-2.5 text-left transition-colors ${size === k ? 'border-bordeaux bg-bordeaux/[0.06]' : 'border-line-2 bg-white hover:border-bordeaux/50'}`}
          >
            <span className="block font-semibold">{ADVICE[k].label}</span>
            <span className="block text-[13px] text-muted">{ADVICE[k].hint}</span>
          </button>
        ))}
      </div>

      {advice && (
        <>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1">
            {mic && (
              <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-[15px]">
                <input type="checkbox" className="size-4 accent-bordeaux" checked={speeches} onChange={(e) => setSpeeches(e.target.checked)} />
                Des discours ou des annonces
              </label>
            )}
            {light && (
              <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-[15px]">
                <input type="checkbox" className="size-4 accent-bordeaux" checked={dance} onChange={(e) => setDance(e.target.checked)} />
                On danse : un peu de lumière
              </label>
            )}
          </div>

          {lines.length > 0 ? (
            <div className="mt-4 rounded-[6px] bg-creme p-4" aria-live="polite">
              {hasSound && best && (
                <p className="mb-2 text-[14px] text-ink/80">
                  Votre sélection contient déjà {best.name}, jusqu’à {best.cap} personnes.
                </p>
              )}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[15px]">
                  <span className="font-semibold">Notre conseil : </span>
                  {lines.map((l) => `${l.qty > 1 ? `${l.qty} × ` : ''}${l.product.name}`).join(', ')}
                  {adviceTotal !== null && <span className="tabular text-muted"> · environ {eur(adviceTotal)}</span>}
                </p>
                {applied === key ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-[14px] font-semibold text-ok">
                    <CircleCheck className="size-4" aria-hidden="true" /> Ajouté à votre pack
                  </span>
                ) : (
                  <button type="button" className={`btn btn-sm shrink-0 ${hasSound ? 'btn-outline' : 'btn-primary'}`} onClick={apply}>
                    <Sparkles className="size-4" aria-hidden="true" /> {hasSound ? 'Ajouter quand même' : 'Ajouter cette sélection'}
                  </button>
                )}
              </div>
              {ready && readyPrice !== null && (
                <p className="mt-3 border-t border-line pt-3 text-[14px] text-muted">
                  Ou le pack tout prêt :{' '}
                  <Link to={`/packs/${ready.slug}`} className="link">
                    {ready.name}
                  </Link>
                  , {ready.audience.toLowerCase()}, <span className="tabular font-semibold text-ink">{eur(readyPrice)}</span>, sono, micros et lumière déjà assortis.
                </p>
              )}
            </div>
          ) : (
            <p className="mt-4 rounded-[6px] bg-creme p-4 text-[15px]">
              Pour ce nombre d’invités, appelez-nous au{' '}
              <a href={phoneHref(settings.company.phone)} className="link whitespace-nowrap">
                {settings.company.phone}
              </a>
              : nous composons l’installation avec vous.
            </p>
          )}
        </>
      )}
    </section>
  )
}

/** Le pack en cours : matériel, cohérence, remise, total, et suite de la réservation. */
function PackSummary({ onContinue, size, withContinue = true }: { onContinue: () => void; size: Size | null; withContinue?: boolean }) {
  const catalog = useCatalog()
  const { settings, products } = catalog
  const q = useQuote()
  const [confirmClear, setConfirmClear] = useState(false)
  const items = q.quote.items.filter((i) => i.kind === 'product' || i.kind === 'pack' || i.kind === 'autre')
  const packs = items.filter((i) => i.kind === 'pack')
  const singles = items.filter((i) => i.kind === 'product')
  const discountLine = items.find((i) => i.kind === 'autre')
  const total = itemsTotal(items)
  const custom = customDiscount(items, settings)
  const base = singles.reduce((sum, it) => sum + (it.unit_price ?? 0) * it.quantity, 0)
  const { best, hasSound } = coverage(catalog, q.state.lines)
  // Un micro, une table ou un caisson sans enceinte ne font aucun son
  const needsSpeaker = q.state.lines.some((l) => {
    if (l.kind !== 'product') return false
    const p = products.find((x) => x.id === l.ref_id)
    return !!p && pairingOf(p) === 'needs-speaker'
  })
  const speaker = cheapest(
    products.filter((p) => pairingOf(p) === 'alone' && p.rental_mode !== 'pack_uniquement' && (!q.availability || q.available(p.id) > 0)),
    q.state.formula,
  )
  const guests = size ? ADVICE[size] : null

  const Line = ({ it }: { it: (typeof items)[number] }) => (
    <li className="flex items-start justify-between gap-3">
      <span className="min-w-0">
        {it.quantity > 1 && <span className="tabular font-semibold">{it.quantity} × </span>}
        {it.name}
      </span>
      <span className="flex shrink-0 items-center gap-1">
        <span className="tabular font-semibold">{it.unit_price === null ? 'Sur devis' : it.unit_price === 0 ? 'Offert' : eur(it.unit_price * it.quantity)}</span>
        {it.ref_id && (it.kind === 'product' || it.kind === 'pack') && (
          <button
            type="button"
            className="grid size-8 place-items-center rounded text-muted hover:bg-bad-bg hover:text-bad"
            onClick={() => q.remove(it.kind as 'product' | 'pack', it.ref_id!)}
            aria-label={`Retirer ${it.name}`}
          >
            <X className="size-4" />
          </button>
        )}
      </span>
    </li>
  )

  return (
    <div className="panel overflow-hidden">
      <div className="bg-nuit px-5 py-4 text-creme">
        <p className="font-bold">Votre sélection</p>
        <p className="text-[14px] text-creme/75">{plural(q.count, 'article', 'articles')}</p>
      </div>
      <div className="p-5">
        {items.length === 0 ? (
          <p className="text-[15px] text-muted">Ajoutez du matériel : il apparaît ici.</p>
        ) : (
          <div className="space-y-4 text-[15px]">
            {packs.length > 0 && (
              <div>
                <p className="text-[13px] font-semibold text-muted">Pack déjà choisi</p>
                <ul className="mt-1 space-y-1.5">
                  {packs.map((it, i) => (
                    <Line key={i} it={it} />
                  ))}
                </ul>
              </div>
            )}
            {singles.length > 0 && (
              <div>
                <p className="text-[13px] font-semibold text-muted">Vos articles à l’unité</p>
                <ul className="mt-1 space-y-1.5">
                  {singles.map((it, i) => (
                    <Line key={i} it={it} />
                  ))}
                </ul>
              </div>
            )}
            {discountLine && discountLine.unit_price !== null && (
              <p className="flex justify-between gap-3 font-semibold text-ok">
                <span>{discountLine.name}</span>
                <span className="tabular">{minus(eur(discountLine.unit_price))}</span>
              </p>
            )}
          </div>
        )}

        {needsSpeaker && !hasSound && (
          <div className="mt-4 rounded-[6px] bg-warn-bg p-3 text-[14px]" role="status">
            <p className="flex items-start gap-2 font-semibold">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> Il vous manque une enceinte : micros, table de mixage et caisson ne font pas de son
              seuls.
            </p>
            {speaker && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <span>
                  {speaker.name}, <span className="tabular">{priceText(speaker, q.state.formula)}</span>
                </span>
                <AddControl kind="product" id={speaker.id} name={speaker.name} max={q.availability ? q.available(speaker.id) : speaker.quantity} addedText={`${speaker.name} ajoutée à votre pack`} />
              </div>
            )}
          </div>
        )}

        {hasSound && (
          <p className="mt-4 text-[14px] text-ink/85">
            {best ? (
              <>
                Sono : jusqu’à <span className="font-semibold">{best.cap} personnes</span>
                {guests && (best.cap >= guests.guests ? ', adaptée à vos invités.' : `, un peu juste pour ${guests.label.toLowerCase()} invités.`)}
              </>
            ) : (
              'Votre sélection fait du son.'
            )}
          </p>
        )}

        {custom.percent > 0 && q.state.formula !== 'sur_mesure' && (
          <div className={`mt-4 rounded-[6px] p-3 text-[14px] ${custom.missing === 0 ? 'bg-ok-bg text-ok' : 'bg-creme text-ink/85'}`} role="status">
            {custom.missing === 0 ? (
              <p className="flex items-center gap-2 font-semibold">
                <CircleCheck className="size-4 shrink-0" aria-hidden="true" /> Remise de {custom.percent} % obtenue : vous économisez {eur(custom.amount)}
              </p>
            ) : (
              <>
                <p>
                  Encore <strong>{plural(custom.missing, 'article payant différent', 'articles payants différents')}</strong> à l’unité pour {custom.percent} % de remise
                  {base > 0 && <> (au moins {eur(Math.round(base * custom.percent) / 100)} d’économie)</>}. Les articles offerts ne comptent pas.
                </p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white" aria-hidden="true">
                  <div className="h-full rounded-full bg-or" style={{ width: `${Math.min((custom.distinct / custom.minItems) * 100, 100)}%` }} />
                </div>
              </>
            )}
          </div>
        )}

        <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-line pt-4">
          <span className="font-bold">Total matériel</span>
          <span className="tabular text-[22px] font-bold">{items.length ? eur(total, 'Sur devis') : eur(0)}</span>
        </div>
        <p className="mt-1 text-[13px] text-muted">Hors livraison et installation, à choisir à l’étape suivante.</p>
        {withContinue && (
          <button type="button" className="btn btn-primary mt-4 w-full" disabled={items.length === 0} onClick={onContinue}>
            Continuer ma réservation <ArrowRight className="size-4" />
          </button>
        )}
        {items.length > 0 && (
          <button
            type="button"
            className="mt-3 text-[14px] text-muted underline underline-offset-[3px] hover:text-bad"
            onClick={() => {
              if (!confirmClear) return setConfirmClear(true)
              q.clear()
              setConfirmClear(false)
            }}
            onBlur={() => setConfirmClear(false)}
          >
            {confirmClear ? 'Confirmer : tout retirer' : 'Vider ma sélection'}
          </button>
        )}
        <p className="mt-3 text-[14px]">
          Pas sûr ? Appelez-nous au{' '}
          <a href={phoneHref(settings.company.phone)} className="link whitespace-nowrap">
            {settings.company.phone}
          </a>
        </p>
      </div>
    </div>
  )
}

export default function PackBuilderPage() {
  const { categories, products, settings } = useCatalog()
  useMeta(PAGES['/packs/sur-mesure'])
  const q = useQuote()
  const navigate = useNavigate()
  const formula = q.state.formula
  const [size, setSize] = useState<Size | null>(null)
  const [sheet, setSheet] = useState(false)
  const items = q.quote.items.filter((i) => i.kind === 'product' || i.kind === 'pack' || i.kind === 'autre')
  const custom = customDiscount(items, settings)
  const total = itemsTotal(items)
  const go = () => navigate('/devis?etape=3')
  const shown = products.filter((p) => p.rental_mode !== 'pack_uniquement')

  return (
    <div className="pb-28 lg:pb-0">
      <PageHead title="Composez votre pack" compact>
        Le son, les micros et la lumière, article par article.
        {custom.percent > 0 && (
          <>
            {' '}
            Dès {custom.minItems} articles payants différents, {custom.percent} % de remise automatique.
          </>
        )}
      </PageHead>

      <div className="wrap -mt-6">
        <DatesBar />
        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-6">
            <Advice size={size} setSize={setSize} />
            <p className="text-[14px] text-muted">
              Vous préférez un pack tout prêt ?{' '}
              <Link to="/packs" className="link">
                Voir nos packs
              </Link>
            </p>
            {categories.map((c) => {
              const list = shown.filter((p) => p.category_id === c.id)
              if (!list.length) return null
              return (
                <section key={c.id} className="panel p-5 md:p-6" aria-labelledby={`pb-${c.id}`}>
                  <h2 id={`pb-${c.id}`} className="flex items-center gap-3 text-lg font-bold">
                    <span className="grid size-9 place-items-center rounded-[6px] bg-nuit text-or-2" aria-hidden="true">
                      <CategoryIcon icon={c.icon} />
                    </span>
                    {c.name}
                  </h2>
                  <ul className="mt-2 divide-y divide-line">
                    {list.map((p) => {
                      const avail = q.availability ? q.available(p.id) : null
                      const cap = capacityOf(p.summary)
                      const pairing = pairingOf(p)
                      return (
                        <li key={p.id} className="py-3">
                          <div className="flex items-center gap-3">
                            <Link to={`/materiel/${p.slug}`} className="block h-14 w-[74px] shrink-0 overflow-hidden rounded-[6px] border border-line" tabIndex={-1} aria-hidden="true">
                              <ProductVisual photo={p.photos[0]} icon={c.icon} label={p.name} size="sm" />
                            </Link>
                            <div className="min-w-0 flex-1">
                              <p className="leading-snug font-semibold">{p.name}</p>
                              <p className="tabular text-[13px] text-muted">
                                {priceText(p, formula)}
                                {cap && <> · jusqu’à {cap} personnes</>}
                              </p>
                              {pairing && (
                                <p className={`text-[13px] font-semibold ${pairing === 'alone' ? 'text-ok' : 'text-ink/80'}`}>
                                  {pairing === 'alone' ? 'Fonctionne seul' : 'À associer avec une enceinte'}
                                </p>
                              )}
                              {avail !== null && avail > 0 && avail < p.quantity && (
                                <div className="mt-1">
                                  <StockNote available={avail} total={p.quantity} />
                                </div>
                              )}
                            </div>
                            <AddControl kind="product" id={p.id} name={p.name} max={avail ?? p.quantity} quiet addedText={`${p.name} ajouté à votre pack`} />
                          </div>
                          {avail === 0 && (
                            <div className="mt-1 ml-[86px]">
                              <UnavailableHelp phone={settings.company.phone} />
                            </div>
                          )}
                          {p.rental_mode === 'sur_demande' && (
                            <p className="mt-1 ml-[86px] text-[13px] text-muted">
                              Réservé à la demande : vous payez en ligne, nous confirmons ensuite, et vous êtes remboursé si ce n’est pas possible.
                            </p>
                          )}
                          <details className="mt-1 ml-[86px]">
                            <summary className="cursor-pointer text-[13px] font-semibold text-bordeaux">En savoir plus</summary>
                            <p className="mt-1 text-[14px] text-ink/80">{p.summary}</p>
                            <Link to={`/materiel/${p.slug}`} className="link mt-1 inline-block text-[14px]">
                              Voir la fiche complète
                            </Link>
                          </details>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              )
            })}
          </div>
          <aside className="hidden lg:block">
            <div className="sticky top-[92px]">
              <PackSummary onContinue={go} size={size} />
            </div>
          </aside>
        </div>
      </div>

      {/* Sur téléphone : la barre du bas s'ouvre sur le détail de la sélection */}
      {sheet && (
        <div className="fixed inset-0 z-40 bg-nuit/50 lg:hidden" onClick={() => setSheet(false)} aria-hidden="true" />
      )}
      <div className="safe-bottom fixed inset-x-0 bottom-0 z-50 border-t border-line bg-white pt-3 shadow-[0_-8px_24px_rgb(42_14_26/0.08)] lg:hidden">
        <div className="wrap">
          {sheet && (
            <div id="pb-detail" className="mb-3 max-h-[60svh] overflow-y-auto">
              <PackSummary onContinue={go} size={size} withContinue={false} />
            </div>
          )}
          {!sheet && custom.percent > 0 && formula !== 'sur_mesure' && q.count > 0 && (
            <p className={`mb-2 text-[13px] ${custom.missing === 0 ? 'font-semibold text-ok' : 'text-muted'}`}>
              {custom.missing === 0
                ? `Remise de ${custom.percent} % appliquée : −${eur(custom.amount)}`
                : `Encore ${plural(custom.missing, 'article payant différent', 'articles payants différents')} pour −${custom.percent} %`}
            </p>
          )}
          <div className="flex items-center gap-3">
            <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setSheet((v) => !v)} aria-expanded={sheet} aria-controls="pb-detail">
              <span className="block text-[12px] text-muted">
                {plural(q.count, 'article', 'articles')} · <span className="underline underline-offset-2">{sheet ? 'masquer le détail' : 'voir le détail'}</span>
              </span>
              <span className="tabular block font-bold">{items.length ? eur(total, 'Sur devis') : eur(0)}</span>
            </button>
            <button type="button" className="btn btn-primary min-h-11 px-4" disabled={items.length === 0} onClick={go}>
              Continuer <ArrowRight className="size-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
