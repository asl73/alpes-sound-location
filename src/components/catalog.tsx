import { ArrowRight, CalendarDays, Check, Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { addDays, dateLong, eur, isoWeekday, phoneHref, rangeLabel, todayParis } from '../lib/format'
import { CATEGORY_LABEL, capacityOf, categoryRank, pairingOf } from '../lib/advice'
import { FORMULAS, firstBookableDay, packRetailValue, packStock, unitPrice } from '../lib/rules'
import { useCatalog, useQuote, useToast } from '../lib/store'
import type { Formula, Pack, Product } from '../lib/types'
import { Calendar, Modal, Pill, ProductVisual, QtyStepper, nextFridayFrom } from './ui'

// ------------------------------------------------------------------ Prix

export function PriceLine({ item, unit, compact = false }: { item: { price_24h: number | null; price_weekend: number | null }; unit?: string; compact?: boolean }) {
  const { state } = useQuote()
  const cells: { f: Formula; label: string; v: number | null }[] = [
    { f: '24h', label: '24 h', v: item.price_24h },
    { f: 'weekend', label: 'Week-end', v: item.price_weekend },
  ]
  // Le forfait choisi passe devant, en grand ; l'autre reste lisible en petit. En durée sur mesure, les deux à égalité.
  const chosen = cells.find((c) => c.f === state.formula)
  const ordered = chosen ? [chosen, ...cells.filter((c) => c !== chosen)] : cells
  return (
    <div className={`flex items-end gap-5 ${compact ? '' : 'flex-wrap'}`}>
      {ordered.map((c) => {
        const active = c === chosen
        const big = active || !chosen
        return (
          <div key={c.f} className="leading-tight">
            <p className={`text-[12px] font-medium ${active ? 'text-bordeaux' : 'text-muted'}`}>
              {c.label}
              {active && <span className="sr-only"> (votre forfait)</span>}
            </p>
            <p className={`tabular font-bold ${big ? 'text-[20px] text-ink' : 'text-[15px] text-ink/65'}`}>{c.v === 0 ? 'Offert' : eur(c.v)}</p>
          </div>
        )
      })}
      {unit && !compact && <p className="pb-0.5 text-[13px] text-muted">{unit}</p>}
    </div>
  )
}

// ------------------------------------------------------------------ Disponibilité

export function StockNote({ available, total }: { available: number | null; total: number }) {
  if (available === null) return <span className="text-[13px] text-muted">{total > 1 ? `${total} en stock` : 'En stock'}</span>
  if (available <= 0) return <Pill tone="bad">Indisponible à vos dates</Pill>
  if (available < total) return <Pill tone="warn">{available > 1 ? `${available} disponibles` : '1 disponible'} à vos dates</Pill>
  return <Pill tone="ok">{total > 1 ? `${total} disponibles à vos dates` : 'Disponible à vos dates'}</Pill>
}

// ------------------------------------------------------------------ Ajout au devis

export function AddControl({
  kind,
  id,
  name,
  max,
  disabled,
  disabledLabel,
  quiet = false,
  addedText,
}: {
  kind: 'product' | 'pack'
  id: string
  name: string
  max: number
  disabled?: boolean
  disabledLabel?: string
  /** Bouton en contour : pour une longue liste où le bouton principal est ailleurs. */
  quiet?: boolean
  /** Message après l'ajout (par défaut : « … ajouté à votre réservation »). */
  addedText?: string
}) {
  const { qtyOf, setQty, add } = useQuote()
  const toast = useToast()
  const qty = qtyOf(kind, id)
  if (disabled || max <= 0)
    return <span className="inline-flex min-h-10 items-center text-[14px] font-semibold text-muted">{disabled ? (disabledLabel ?? 'Indisponible') : 'Indisponible'}</span>
  if (qty > 0) return <QtyStepper value={qty} onChange={(n) => setQty(kind, id, n)} max={Math.max(max, qty)} label={name} size="sm" />
  return (
    <button
      type="button"
      className={`btn btn-sm ${quiet ? 'btn-outline' : 'btn-primary'}`}
      aria-label={`Ajouter ${name} à ma réservation`}
      onClick={() => {
        add(kind, id)
        toast(addedText ?? `${name} ajouté à votre réservation`)
      }}
    >
      <Plus className="size-4" /> Ajouter
    </button>
  )
}

// ------------------------------------------------------------------ Cartes

export function ProductCard({ product }: { product: Product }) {
  const { categories, settings } = useCatalog()
  const { availability, available } = useQuote()
  const cat = categories.find((c) => c.id === product.category_id)
  const avail = availability ? available(product.id) : null
  const packOnly = product.rental_mode === 'pack_uniquement'
  const pairing = pairingOf(product)
  const capacity = capacityOf(product.summary)
  // La marque n'est utile que si elle n'est pas déjà dans le nom
  const brand = [product.brand, product.model].filter(Boolean).join(' ')
  const showBrand = !!brand && !product.name.toLowerCase().includes((product.model ?? product.brand ?? '').toLowerCase())
  const href = `/materiel/${product.slug}`
  return (
    <article className="panel group relative flex flex-col overflow-hidden transition-shadow hover:shadow-[0_10px_28px_-16px_rgb(42_14_26/0.45)]">
      <div className="aspect-[4/3] overflow-hidden">
        <ProductVisual photo={product.photos[0]} icon={cat?.icon ?? 'box'} label={product.name} />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <p className="min-h-[1.25rem] text-[13px] text-muted">{showBrand ? brand : capacity ? `Jusqu’à ${capacity} personnes` : ''}</p>
          <h3 className="line-clamp-2 text-[17px] leading-snug font-bold">
            {/* Toute la carte mène à la fiche ; le bouton Ajouter reste au-dessus */}
            <Link to={href} className="after:absolute after:inset-0 group-hover:text-bordeaux">
              {product.name}
            </Link>
          </h3>
          <p className="mt-1 line-clamp-2 text-[14px] text-muted">{product.summary}</p>
          {pairing && (
            <p className={`mt-2 text-[13px] font-semibold ${pairing === 'alone' ? 'text-ok' : 'text-ink/80'}`}>
              {pairing === 'alone' ? 'Fonctionne seul' : 'À associer avec une enceinte'}
            </p>
          )}
        </div>
        <PriceLine item={product} compact />
        <div className="relative z-10 mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
          <StockNote available={avail} total={product.quantity} />
          <AddControl
            kind="product"
            id={product.id}
            name={product.name}
            max={avail ?? product.quantity}
            disabled={packOnly}
            disabledLabel="Uniquement en pack"
          />
        </div>
        {avail !== null && avail <= 0 && !packOnly && <UnavailableHelp phone={settings.company.phone} />}
        {product.rental_mode === 'sur_demande' && (
          <p className="text-[13px] text-muted">Réservé à la demande : vous payez en ligne, nous confirmons ensuite, et vous êtes remboursé si ce n’est pas possible.</p>
        )}
        <span className="inline-flex items-center gap-1 text-[14px] font-semibold text-bordeaux" aria-hidden="true">
          Voir le détail <ArrowRight className="size-4 transition-transform duration-300 ease-out group-hover:translate-x-0.5" />
        </span>
      </div>
    </article>
  )
}

/** Article pris à ces dates : une issue plutôt qu'une impasse. */
export function UnavailableHelp({ phone }: { phone: string }) {
  return (
    <p className="relative z-10 flex flex-wrap items-center gap-x-3 text-[13px] text-muted">
      <span>Pris à ces dates :</span>
      <DatesButton className="inline-flex min-h-9 items-center font-semibold text-bordeaux underline decoration-bordeaux/30 underline-offset-[3px]">autres dates</DatesButton>
      <a href={phoneHref(phone)} className="inline-flex min-h-9 items-center font-semibold whitespace-nowrap text-bordeaux underline decoration-bordeaux/30 underline-offset-[3px]">
        on trouve une solution : {phone}
      </a>
    </p>
  )
}

/** Contenu d'un pack, rangé par usage (le son, les micros, la lumière…) plutôt que dans l'ordre de saisie. */
export function PackContents({ pack }: { pack: Pack }) {
  const { products } = useCatalog()
  const lines = pack.items
    .map((it) => ({ it, p: products.find((x) => x.id === it.product_id) }))
    .filter((x): x is { it: (typeof pack.items)[number]; p: Product } => !!x.p)
    .sort((a, b) => categoryRank(a.p.category_id) - categoryRank(b.p.category_id))
  const groups: { label: string; lines: typeof lines }[] = []
  for (const l of lines) {
    const label = CATEGORY_LABEL[l.p.category_id] ?? 'Et aussi'
    const g = groups.find((x) => x.label === label)
    if (g) g.lines.push(l)
    else groups.push({ label, lines: [l] })
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {groups.map((g) => (
        <div key={g.label}>
          <p className="text-[13px] font-semibold text-muted">{g.label}</p>
          <ul className="mt-1 space-y-1 text-[15px]">
            {g.lines.map(({ it, p }) => (
              <li key={it.product_id} className="flex gap-2.5">
                <Check className="mt-1 size-4 shrink-0 text-or" strokeWidth={2.4} />
                <span>
                  <span className="tabular font-semibold">{it.quantity} ×</span>{' '}
                  <Link to={`/materiel/${p.slug}`} className="relative z-10 hover:text-bordeaux hover:underline">
                    {p.name}
                  </Link>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

/**
 * Économie réelle d'un pack : par rapport au prix à l'unité, et seulement si le pack reste moins cher
 * que le même matériel en « pack sur mesure » (remise automatique dès quelques articles différents).
 * Sinon on n'affiche aucune économie : elle serait trompeuse.
 */
function packSaving(pack: Pack, products: Product[], formula: Formula, discountPercent: number, minItems: number) {
  const retail = packRetailValue(pack, products, formula)
  const price = unitPrice(pack, formula)
  if (retail === null || price === null || retail <= price) return null
  const paid = pack.items.filter((it) => {
    const p = products.find((x) => x.id === it.product_id)
    return !!p && (unitPrice(p, formula) ?? 0) > 0
  }).length
  const custom = discountPercent > 0 && paid >= minItems ? retail * (1 - discountPercent / 100) : retail
  if (price >= custom) return null
  return { retail, amount: retail - price }
}

export function PackCard({
  pack,
  large = false,
  heading = 'h3',
  advised = false,
  onPackPage = false,
}: {
  pack: Pack
  large?: boolean
  heading?: 'h2' | 'h3'
  /** Pack conseillé pour le nombre d'invités indiqué : mis en avant. */
  advised?: boolean
  /** Sur la page du pack : pas de titre ni de lien vers la page elle-même (le titre est déjà en haut). */
  onPackPage?: boolean
}) {
  const Heading = heading
  const { products, settings } = useCatalog()
  const { state, availability, available, availabilityLoading } = useQuote()
  const formula = state.formula === 'sur_mesure' ? 'weekend' : state.formula
  const saving = packSaving(pack, products, formula, settings.booking.custom_discount_percent ?? 0, settings.booking.custom_discount_min_items ?? 3)
  const stock = availability ? packStock(pack, available) : null
  const caution = pack.caution ?? settings.booking.caution_amount
  return (
    <article
      id={`pack-${pack.slug}`}
      className={`panel flex scroll-mt-40 flex-col overflow-hidden transition-shadow ${large ? 'md:flex-row' : ''} ${advised ? 'ring-2 ring-or shadow-[0_14px_34px_-18px_rgb(122_37_64/0.55)]' : ''}`}
    >
      <figure className={`relative ${large ? 'aspect-[16/10] md:aspect-auto md:w-[42%]' : 'aspect-[16/9]'} overflow-hidden`}>
        <ProductVisual photo={pack.photos[0]} icon="speaker" label={`Exemple d’installation avec le ${pack.name}`} size={large ? 'lg' : 'md'} className="object-[50%_30%]" />
        {advised && <p className="absolute top-3 left-3 rounded-full bg-or-3 px-3 py-1 text-[13px] font-bold text-nuit">Conseillé pour vous</p>}
        {pack.photos[0] && <figcaption className="absolute right-3 bottom-3 rounded-[4px] bg-nuit/75 px-2 py-0.5 text-[12px] text-creme/90">Photo d’exemple</figcaption>}
      </figure>
      <div className="flex flex-1 flex-col gap-4 p-5 md:p-6">
        <div>
          {!onPackPage && (
            <Heading className="display text-[30px] text-ink">
              <Link to={`/packs/${pack.slug}`} className="hover:text-bordeaux">
                {pack.name}
              </Link>
            </Heading>
          )}
          {!onPackPage && pack.audience && <p className="mt-1 font-semibold text-bordeaux">{pack.audience}</p>}
          <p className="mt-1 text-[15px] text-muted">{pack.tagline}</p>
        </div>
        <PackContents pack={pack} />
        <div className="mt-auto flex flex-col gap-4 border-t border-line pt-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
          <div>
            <PriceLine item={pack} compact />
            {saving && (
              <p className="mt-1 text-[13px] text-ok">
                {eur(saving.amount)} de moins qu’en louant chaque article ({eur(saving.retail)})
              </p>
            )}
            {caution ? <p className="mt-1 text-[13px] text-muted">Caution {eur(caution)} : {settings.booking.caution_method}</p> : null}
          </div>
          <div className="flex flex-col gap-2 sm:items-end">
            {availabilityLoading ? (
              <span className="text-[13px] text-muted">Vérification de vos dates…</span>
            ) : (
              stock !== null && (stock > 0 ? <Pill tone="ok">Disponible à vos dates</Pill> : <Pill tone="bad">Indisponible à vos dates</Pill>)
            )}
            {stock !== 0 && (
              <div className="[&>.btn]:w-full sm:[&>.btn]:w-auto">
                <AddControl kind="pack" id={pack.id} name={pack.name} max={stock ?? 1} />
              </div>
            )}
            {!onPackPage && (
              <Link to={`/packs/${pack.slug}`} className="inline-flex min-h-10 items-center gap-1 text-[14px] font-semibold text-bordeaux sm:justify-end">
                Voir le détail du pack <ArrowRight className="size-4" />
              </Link>
            )}
          </div>
        </div>
        {stock === 0 && <UnavailableHelp phone={settings.company.phone} />}
      </div>
    </article>
  )
}

// ------------------------------------------------------------------ Choix des dates

export function DatesEditor({ stacked = false }: { stacked?: boolean }) {
  const { state, update, end, datesError } = useQuote()
  const { settings } = useCatalog()
  const today = todayParis()
  const min = firstBookableDay(settings, today)

  const setFormula = (f: Formula) => {
    if (f === state.formula) return
    let start = state.start
    let customEnd = state.customEnd
    if (f === 'weekend' && start) start = isoWeekday(start) === 5 ? start : nextFridayFrom(start)
    if (f === 'sur_mesure' && start && end) customEnd = end
    update({ formula: f, start, customEnd })
  }

  const pick = (iso: string) => {
    if (state.formula !== 'sur_mesure') return update({ start: iso, customEnd: null })
    if (!state.start || state.customEnd || iso <= state.start) return update({ start: iso, customEnd: null })
    update({ customEnd: iso })
  }

  const options: { f: Formula; help: string }[] = [
    { f: '24h', help: settings.booking.day_label },
    { f: 'weekend', help: settings.booking.weekend_label },
    { f: 'sur_mesure', help: 'Plusieurs jours en semaine ou plus long, tarif sur devis' },
  ]

  return (
    <div className={`grid gap-6 ${stacked ? '' : 'md:grid-cols-[1fr_minmax(0,340px)] md:gap-8'}`}>
      <div>
        <p className="label">Durée de location</p>
        <div className="grid gap-2" role="radiogroup" aria-label="Durée de location">
          {options.map((o) => {
            const active = state.formula === o.f
            return (
              <button
                key={o.f}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setFormula(o.f)}
                className={`flex items-start gap-3 rounded-[6px] border px-4 py-3 text-left transition-colors ${active ? 'border-bordeaux bg-bordeaux/[0.04]' : 'border-line-2 bg-white hover:border-muted'}`}
              >
                <span className={`mt-1 grid size-4 shrink-0 place-items-center rounded-full border-2 ${active ? 'border-bordeaux' : 'border-line-2'}`}>
                  {active && <span className="size-2 rounded-full bg-bordeaux" />}
                </span>
                <span>
                  <span className="block font-semibold">{FORMULAS[o.f].label}</span>
                  <span className="block text-[14px] text-muted">{o.help}</span>
                </span>
              </button>
            )
          })}
        </div>
        <div className="mt-5 rounded-[6px] bg-creme px-4 py-3">
          <p className="text-[13px] font-semibold text-muted">Vos dates</p>
          {state.start && end && !datesError ? (
            <p className="font-semibold">{rangeLabel(state.start, end)}</p>
          ) : state.formula === 'sur_mesure' && state.start ? (
            <p className="font-semibold">Retrait le {dateLong(state.start)}. Choisissez le jour du retour.</p>
          ) : (
            <p className="text-muted">
              {state.formula === 'weekend' ? 'Choisissez le vendredi de votre week-end.' : state.formula === '24h' ? 'Choisissez le jour du retrait.' : 'Choisissez le jour du retrait, puis celui du retour.'}
            </p>
          )}
          {datesError && state.start && <p className="mt-1 text-[14px] font-medium text-bad">{datesError}</p>}
        </div>
      </div>
      <div className="rounded-[8px] bg-paper p-4">
        <Calendar
          key={state.formula}
          value={state.start}
          rangeEnd={state.start && end ? end : null}
          onPick={pick}
          min={state.formula === 'weekend' ? nextFridayFrom(min) : min}
          mode={state.formula === 'weekend' ? 'friday' : 'day'}
        />
        {state.formula === 'weekend' && <p className="mt-3 text-center text-[13px] text-muted">Seuls les vendredis sont proposés : le week-end va jusqu’au lundi.</p>}
      </div>
    </div>
  )
}

/** Résumé des dates choisies, avec ouverture du sélecteur. Sert sur le catalogue et les fiches. */
/** Pied de la fenêtre des dates : l'action attendue, inactive tant que les dates manquent (on ferme avec la croix ou Échap). */
function DatesFooter({ ok, onDone }: { ok: boolean; onDone: () => void }) {
  return (
    <div className="mb-1">
      <button type="button" className="btn btn-primary w-full" onClick={onDone} disabled={!ok} aria-describedby={ok ? undefined : 'dates-footer-help'}>
        Voir les disponibilités
      </button>
      {!ok && (
        <p id="dates-footer-help" className="mt-2 text-center text-[13px] text-muted">
          Choisissez une date dans le calendrier.
        </p>
      )}
    </div>
  )
}

export function DatesBar({ dark = false }: { dark?: boolean }) {
  const { state, end, datesError, availabilityLoading, availabilityFailed } = useQuote()
  const { settings } = useCatalog()
  const [open, setOpen] = useState(false)
  const ok = state.start && end && !datesError
  return (
    <>
      <div className={`flex flex-wrap items-center justify-between gap-3 ${dark ? 'border-y border-nuit-3 py-3 text-creme' : 'rounded-[8px] bg-creme px-4 py-3'}`}>
        <div className="flex min-w-0 items-center gap-3">
          <CalendarDays className={`size-5 shrink-0 ${dark ? 'text-or-2' : 'text-bordeaux'}`} strokeWidth={1.7} />
          <div className="min-w-0">
            <p className={`text-[13px] ${dark ? 'text-creme/70' : 'text-muted'}`}>Durée : {FORMULAS[state.formula].label.toLowerCase()}</p>
            <p className="font-semibold">
              {ok ? rangeLabel(state.start!, end!) : 'Indiquez vos dates pour voir les disponibilités'}
              {availabilityLoading && <span className="ml-2 text-[13px] font-normal opacity-70">vérification…</span>}
            </p>
            {state.start && datesError && (
              <p className={`mt-1 text-[14px] font-medium ${dark ? 'text-[#f2b4ad]' : 'text-bad'}`} role="alert">
                {datesError}
              </p>
            )}
            {availabilityFailed && (
              <p className={`mt-1 text-[14px] ${dark ? 'text-creme/80' : 'text-ink/80'}`} role="status">
                Disponibilités non vérifiées pour le moment. Vous pouvez réserver : nous confirmons ensuite, ou appelez le{' '}
                <a href={phoneHref(settings.company.phone)} className="font-semibold whitespace-nowrap underline underline-offset-[3px]">
                  {settings.company.phone}
                </a>
                .
              </p>
            )}
          </div>
        </div>
        <button type="button" className={`btn btn-sm ${dark ? 'btn-dark' : 'btn-outline'}`} onClick={() => setOpen(true)}>
          {ok ? 'Modifier les dates' : state.start && datesError ? 'Corriger mes dates' : 'Choisir mes dates'}
        </button>
      </div>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Vos dates de location"
        footer={<DatesFooter ok={!!ok} onDone={() => setOpen(false)} />}
      >
        <DatesEditor stacked />
      </Modal>
    </>
  )
}

/** Bouton qui ouvre directement le choix des dates (même fenêtre que DatesBar). */
export function DatesButton({ className = 'btn btn-gold', children }: { className?: string; children: ReactNode }) {
  const { end, state, datesError } = useQuote()
  const [open, setOpen] = useState(false)
  const ok = state.start && end && !datesError
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {children}
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Vos dates de location"
        footer={<DatesFooter ok={!!ok} onDone={() => setOpen(false)} />}
      >
        <DatesEditor stacked />
      </Modal>
    </>
  )
}

export const weekendOf = (iso: string) => ({ start: iso, end: addDays(iso, 3) })
