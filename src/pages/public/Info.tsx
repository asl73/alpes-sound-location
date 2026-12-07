import { Mail, MapPin, Phone, Plus } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { PageHead } from '../../components/layout'
import { useMeta } from '../../components/seo'
import { CopyText, Field, Notice, Photo, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { eur, phoneHref, rangeLabel } from '../../lib/format'
import { PAGES } from '../../lib/seo'
import { faqGroups } from '../../lib/faq'
import { LEGAL_PAGES, LEGAL_UPDATED, type LegalBlock, type LegalPage } from '../../lib/legal'
import type { Settings } from '../../lib/types'
import { ZoneTowns } from '../../components/towns'
import { CommunePrice } from '../../components/commune'
import { EVENT_TYPES } from '../../lib/rules'
import { useAuth, useCatalog, useQuote } from '../../lib/store'

// ------------------------------------------------------------------ Prestations

const lowerFirst = (t: string) => t.charAt(0).toLowerCase() + t.slice(1)

export function ServicesPage() {
  const { zones, services, settings, products, packs } = useCatalog()
  // Caution plus élevée pour certains articles ou packs (XDJ-RR, Pack Mariage…)
  const special = Math.max(0, ...products.map((p) => p.caution ?? 0), ...packs.map((k) => k.caution ?? 0))
  const install = services.find((s) => s.id === 'installation')
  const tech = services.find((s) => s.id === 'technicien')
  const b = settings.booking
  const c = settings.company
  const prices = zones.map((z) => z.price).filter((v): v is number => v !== null)
  const minZone = prices.length ? Math.min(...prices) : null
  const installPrice = install?.price ?? null
  useMeta(PAGES['/prestations'])

  // Une phrase par formule : le détail des prix est dans le tableau juste dessous
  const formulas = [
    { title: 'Vous venez le chercher', price: 'Gratuit', text: `À ${c.city}, ${c.address}.` },
    { title: 'Nous livrons', price: minZone !== null ? `dès ${eur(minZone)}` : 'Selon la distance', text: 'Aller et reprise compris.' },
    {
      title: 'Nous livrons et installons',
      price: minZone !== null && installPrice !== null ? `dès ${eur(minZone + installPrice)}` : 'Sur devis',
      text: 'Tout est prêt quand vous arrivez, et démonté après.',
    },
  ]

  return (
    <>
      <PageHead
        title="Livraison et installation"
        compact
        actions={
          <>
            <Link to="/packs" className="btn btn-gold">
              Choisir mon matériel
            </Link>
            <a href={phoneHref(c.phone)} className="btn btn-dark tabular">
              <Phone className="size-[18px]" strokeWidth={1.8} /> {c.phone}
            </a>
          </>
        }
      >
        Venez chercher le matériel, ou laissez-nous le livrer et l’installer.
      </PageHead>

      <section className="wrap mt-12" aria-labelledby="formules">
        <h2 id="formules" className="sr-only">
          Les formules
        </h2>
        <ol className="grid gap-px overflow-hidden rounded-[8px] border border-line bg-line md:grid-cols-3">
          {formulas.map((f) => (
            <li key={f.title} className="bg-white p-5">
              <h3 className="font-bold">{f.title}</h3>
              <p className="tabular mt-1 text-xl font-bold text-bordeaux">{f.price}</p>
              <p className="mt-1 text-[15px] text-muted">{f.text}</p>
            </li>
          ))}
        </ol>
        {tech && (
          <p className="mt-4 text-[15px] text-ink/80">
            <span className="font-semibold">En option :</span> {lowerFirst(tech.name)},{' '}
            <span className="tabular font-semibold">{eur(tech.price)}</span> {tech.unit_label}.
          </p>
        )}
      </section>

      <section className="wrap mt-16 grid gap-8 lg:grid-cols-[1.2fr_1fr]" aria-labelledby="tarifs">
        <div>
          <h2 id="tarifs" className="display text-[34px]">
            Combien pour chez vous ?
          </h2>
          <p className="mt-2 text-muted">Selon la distance par la route depuis {c.city}.</p>
          <div className="mt-5">
            <div className="rounded-[8px] bg-creme p-5">
              <CommunePrice />
            </div>
          </div>
          <div className="panel mt-5 overflow-hidden">
            <table className="w-full text-left text-[15px]">
              <caption className="sr-only">Prix de la livraison et de l’installation selon la distance</caption>
              <thead className="bg-nuit text-[13px] text-creme">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Où ?</th>
                  <th scope="col" className="hidden px-4 py-2.5 text-right font-semibold sm:table-cell">Livraison</th>
                  {installPrice !== null && (
                    <th scope="col" className="hidden px-4 py-2.5 text-right font-semibold whitespace-nowrap sm:table-cell">
                      Avec installation
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {zones.map((z) => (
                  <tr key={z.id} className="border-t border-line align-top">
                    <th scope="row" className="px-4 py-3 font-normal">
                      <p className="font-semibold">{z.name}</p>
                      <ZoneTowns text={z.description} className="text-[15px] text-muted" />
                      {/* Sur téléphone, les prix passent sous la zone plutôt qu'en colonnes trop étroites */}
                      {z.price !== null && (
                        <p className="tabular mt-1.5 sm:hidden">
                          Livraison <span className="font-bold">{eur(z.price)}</span>
                          {installPrice !== null && (
                            <>
                              {' '}
                              · avec installation <span className="font-bold">{eur(z.price + installPrice)}</span>
                            </>
                          )}
                        </p>
                      )}
                      {z.price === null && (
                        <Link to="/contact?devis=1" className="link mt-1 inline-block text-[15px]">
                          Demander un prix
                        </Link>
                      )}
                    </th>
                    <td className="tabular hidden px-4 py-3 text-right font-bold whitespace-nowrap sm:table-cell">{eur(z.price)}</td>
                    {installPrice !== null && (
                      <td className="tabular hidden px-4 py-3 text-right font-bold whitespace-nowrap sm:table-cell">{z.price === null ? 'Sur devis' : eur(z.price + installPrice)}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <figure className="lg:pt-[4.25rem]">
          <div className="aspect-[4/3] overflow-hidden rounded-[8px] lg:aspect-[4/5]">
            <Photo src="/photos/salle-poutres.jpg" alt="Deux enceintes sur pieds et un jeu de lumière installés dans une salle aux poutres apparentes" sizes="(min-width: 1024px) 480px, 100vw" />
          </div>
          <figcaption className="mt-2 text-[14px] text-muted">Une de nos installations.</figcaption>
        </figure>
      </section>

      <section className="wrap mt-16" aria-labelledby="conditions">
        <h2 id="conditions" className="display text-[34px]">
          Bon à savoir
        </h2>
        <dl className="mt-5 grid gap-x-10 gap-y-4 text-[15px] md:grid-cols-2">
          {(
            [
              ['Paiement', `Acompte de ${b.deposit_percent} % ou totalité, par carte en ligne. Mairies, associations, entreprises : virement ou chèque possibles.`],
              ['Caution', `${eur(b.caution_amount)}${special > b.caution_amount ? ` (${eur(special)} pour certains packs)` : ''}, par ${b.caution_method}.`],
              ['Sur place', 'Une prise électrique à proximité. Dehors, un abri contre la pluie (tonnelle ou barnum).'],
              ['Réservation', `Au moins ${b.min_notice_days} jours avant. Pour un mariage ou un week-end de juin, plusieurs mois avant.`],
            ] as [string, ReactNode][]
          ).map(([t, d]) => (
            <div key={t}>
              <dt className="font-bold">{t}</dt>
              <dd className="mt-0.5 text-muted">{d}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 text-[14px] text-muted">
          Solde, annulation, casse :{' '}
          <Link to="/questions-frequentes" className="link">
            toutes les questions fréquentes
          </Link>
          .
        </p>
      </section>

      <section className="wrap mt-16">
        <div className="flex flex-col items-start gap-5 rounded-[20px] bg-bordeaux px-6 py-9 text-creme md:flex-row md:items-center md:justify-between md:px-10">
          <h2 className="display text-[32px] text-white md:text-[40px]">On s’occupe de tout ?</h2>
          <div className="flex flex-wrap gap-3">
            <Link to="/packs" className="btn btn-gold">
              Choisir mon matériel
            </Link>
            <Link to="/contact?devis=1" className="btn btn-dark">
              Demander un devis
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}

// ------------------------------------------------------------------ Questions fréquentes

export function FaqPage() {
  const { settings } = useCatalog()
  const groups = faqGroups(settings)
  const c = settings.company
  useMeta(PAGES['/questions-frequentes'])
  return (
    <>
      <PageHead title="Questions fréquentes" compact>
        Vous ne trouvez pas votre réponse ? Appelez-nous au{' '}
        <a href={phoneHref(c.phone)} className="font-semibold whitespace-nowrap text-or-3 underline decoration-or-3/40 underline-offset-[3px]">
          {c.phone}
        </a>
        .
      </PageHead>
      <div className="wrap mt-10 grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav className="lg:sticky lg:top-28 lg:self-start" aria-label="Thèmes">
          <ul className="flex flex-wrap gap-2 lg:flex-col lg:gap-1">
            {groups.map((g) => (
              <li key={g.id}>
                <a href={`#${g.id}`} className="inline-flex min-h-10 items-center rounded-full border border-line-2 bg-white px-4 text-[14px] font-semibold hover:border-muted lg:rounded-[6px] lg:border-0 lg:bg-transparent lg:px-0 lg:hover:text-bordeaux">
                  {g.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="space-y-12">
          {groups.map((g) => (
            <section key={g.id} id={g.id} className="scroll-mt-28" aria-labelledby={`${g.id}-titre`}>
              <h2 id={`${g.id}-titre`} className="display text-[30px]">
                {g.title}
              </h2>
              <div className="mt-4 divide-y divide-line rounded-[8px] border border-line bg-white">
                {g.items.map(([q, a]) => (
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
          ))}
          <p className="text-[14px] text-muted">
            Le détail figure dans nos{' '}
            <Link to="/cgv" className="link">
              conditions générales de location
            </Link>
            .
          </p>
        </div>
      </div>
    </>
  )
}

// ------------------------------------------------------------------ Contact

export function ContactPage() {
  const [params] = useSearchParams()
  const quote = params.has('devis')
  const packSlug = params.get('pack')
  const fromCart = params.get('depuis') === 'reservation'
  // Le formulaire repart à zéro quand on passe de « Contact » à « Devis sur mesure »
  return <ContactForm key={quote ? `devis-${packSlug ?? ''}-${fromCart}` : 'contact'} quote={quote} packSlug={packSlug} fromCart={fromCart} />
}

const QUOTE_META = {
  title: 'Devis sur mesure',
  description: 'Mariage, fête de village, séminaire ou besoin particulier : décrivez votre événement en Savoie, nous vous envoyons un devis de sono et d’éclairage.',
}

const GUEST_CHOICES = ['Moins de 50', '50 à 120', '120 à 200', 'Plus de 200', 'Je ne sais pas encore']
const LOGISTICS = [
  { id: 'livraison', label: 'Livraison et reprise' },
  { id: 'installation', label: 'Installation et réglage' },
  { id: 'technicien', label: 'Un technicien pendant l’événement' },
] as const

type ContactFields = {
  name: string
  email: string
  phone: string
  subject: string
  body: string
  org: string
  eventType: string
  date: string
  town: string
  guests: string
  logistics: string[]
}
type Errors = Partial<Record<'name' | 'email' | 'body' | 'date' | 'town', string>>

const dateFr = (iso: string) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '')

function ContactForm({ quote, packSlug, fromCart = false }: { quote: boolean; packSlug?: string | null; fromCart?: boolean }) {
  const { settings, packs, zones } = useCatalog()
  const { user } = useAuth()
  const { state: dates, end, quote: cart } = useQuote()
  // Pack déjà réservé (lien depuis l'accueil) : on pré-remplit la demande avec le pack et les dates
  const pack = packSlug ? packs.find((k) => k.slug === packSlug) : undefined
  // Réservation préparée sur le site, envoyée en devis pour un paiement par virement ou chèque
  const cartLines = cart.items.filter((it) => it.kind === 'product' || it.kind === 'pack').map((it) => `- ${it.quantity} × ${it.name}`)
  const fromCartText =
    fromCart && cartLines.length
      ? `Réservation préparée sur le site${dates.start && end ? ` (${rangeLabel(dates.start, end).toLowerCase()})` : ''} :\n${cartLines.join('\n')}\n\nPaiement souhaité : virement ou chèque.`
      : ''
  const prefill = fromCartText
    ? fromCartText
    : pack
    ? `Le ${pack.name} est déjà réservé${dates.start && end ? ` ${rangeLabel(dates.start, end).toLowerCase()}` : ' à mes dates'}. Pouvez-vous me proposer une solution (autres dates ou matériel équivalent) ?`
    : ''
  useMeta(quote ? QUOTE_META : PAGES['/contact'])
  const c = settings.company
  const firstName = c.owner?.trim().split(/\s+/)[0] ?? ''
  const towns = zones.flatMap((z) => z.description.split(/,\s*/).map((t) => t.trim())).filter(Boolean)

  // Brouillon gardé le temps de la visite : quitter la page pour vérifier un pack ne fait rien perdre
  const draftKey = `asl-contact-${quote ? 'devis' : 'message'}`
  const [form, setForm] = useState<ContactFields>(() => {
    const blank: ContactFields = {
      name: user?.full_name ?? '',
      email: user?.email ?? '',
      phone: user?.phone ?? '',
      subject: pack ? `${pack.name} déjà réservé : autre solution` : '',
      body: prefill,
      org: '',
      eventType: '',
      date: dates.start ?? '',
      town: '',
      guests: '',
      logistics: fromCart
        ? dates.delivery_mode === 'livraison_installation'
          ? ['livraison', 'installation']
          : dates.delivery_mode === 'livraison'
            ? ['livraison']
            : []
        : [],
    }
    if (pack || fromCartText) return blank
    try {
      const saved = sessionStorage.getItem(draftKey)
      return saved ? { ...blank, ...(JSON.parse(saved) as Partial<ContactFields>) } : blank
    } catch {
      return blank
    }
  })
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [errors, setErrors] = useState<Errors>({})
  const [sendError, setSendError] = useState<string | null>(null)
  const doneRef = useRef<HTMLDivElement>(null)
  const set = (k: keyof ContactFields) => (e: { target: { value: string } }) => {
    const value = e.target.value
    setForm((f) => {
      const next = { ...f, [k]: value }
      try {
        sessionStorage.setItem(draftKey, JSON.stringify(next))
      } catch {
        // stockage refusé : pas de brouillon
      }
      return next
    })
    if (k in errors) setErrors((er) => ({ ...er, [k]: undefined }))
  }
  // Le compte se charge parfois après le formulaire : on complète alors les coordonnées restées vides
  useEffect(() => {
    if (!user) return
    setForm((f) => ({
      ...f,
      name: f.name || user.full_name || '',
      email: f.email || user.email || '',
      phone: f.phone || user.phone || '',
    }))
  }, [user])
  const toggle = (id: string) => setForm((f) => ({ ...f, logistics: f.logistics.includes(id) ? f.logistics.filter((x) => x !== id) : [...f.logistics, id] }))

  // Confirmation : on l'amène à l'écran et on y place le focus (elle remplace un formulaire plus haut)
  useEffect(() => {
    if (state !== 'sent') return
    doneRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    doneRef.current?.focus({ preventScroll: true })
  }, [state])

  const validate = (): Errors => {
    const er: Errors = {}
    if (!form.name.trim()) er.name = 'Indiquez votre nom.'
    if (!form.email.trim()) er.email = 'Indiquez votre adresse e-mail.'
    else if (!/^\S+@\S+\.\S+$/.test(form.email)) er.email = 'Adresse incomplète : par exemple nom@gmail.com.'
    if (quote) {
      if (!form.date) er.date = 'Indiquez la date de votre événement.'
      if (form.town.trim().length < 2) er.town = 'Indiquez la commune de votre événement.'
    } else if (form.body.trim().length < 5) er.body = 'Écrivez votre message.'
    return er
  }

  // La demande de devis part comme un message : ses réponses sont écrites en tête, lisibles telles quelles
  const composed = (): { subject: string; body: string } => {
    if (!quote) return { subject: form.subject, body: form.body }
    const wants = LOGISTICS.filter((l) => form.logistics.includes(l.id)).map((l) => l.label.toLowerCase())
    const lines = [
      form.eventType && `Événement : ${form.eventType}`,
      `Date : ${dateFr(form.date)}`,
      `Commune : ${form.town.trim()}`,
      form.guests && `Invités : ${form.guests}`,
      form.org.trim() && `Structure : ${form.org.trim()}`,
      `Souhaité : ${wants.length ? wants.join(', ') : 'retrait sur place'}`,
    ].filter(Boolean)
    const subject = form.subject || `Devis : ${form.eventType || 'événement'} le ${dateFr(form.date)} à ${form.town.trim()}`
    return { subject, body: `${lines.join('\n')}${form.body.trim() ? `\n\n${form.body.trim()}` : ''}` }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSendError(null)
    const er = validate()
    setErrors(er)
    // Dans l'ordre de la page : l'événement d'abord, puis les coordonnées
    const first = (quote ? (['date', 'town', 'name', 'email'] as const) : (['name', 'email', 'body'] as const)).find((k) => er[k])
    if (first) {
      document.getElementById(`c-${first}`)?.focus()
      return
    }
    setState('sending')
    try {
      const { subject, body } = composed()
      await api.sendContact({ name: form.name, email: form.email, phone: form.phone, subject, body })
      try {
        sessionStorage.removeItem(draftKey)
      } catch {
        // rien à nettoyer
      }
      setState('sent')
    } catch (err) {
      setSendError(`${(err as Error).message} Vous pouvez aussi nous appeler au ${c.phone}.`)
      setState('idle')
    }
  }

  const errorCount = Object.values(errors).filter(Boolean).length

  return (
    <>
      {quote ? (
        <PageHead title="Devis sur mesure" compact>
          Mariage, fête de village, séminaire ou besoin particulier : décrivez votre événement, nous vous proposons le bon matériel et un prix{' '}
          {settings.booking.response_delay}.
        </PageHead>
      ) : (
        <PageHead title="Nous contacter" compact>
          Une question sur le matériel, une date à vérifier ? Écrivez-nous ou appelez directement. Réponse {settings.booking.response_delay}.
        </PageHead>
      )}
      <div className="wrap mt-10 grid gap-10 lg:mt-12 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-5">
          {firstName && (
            <p className="text-[17px]">
              Vous parlerez à <span className="font-bold">{firstName}</span>, qui s’occupe de votre location du début à la fin.
            </p>
          )}
          <a href={phoneHref(c.phone)} className="panel flex items-center gap-4 p-5 hover:border-bordeaux/40">
            <span className="grid size-11 shrink-0 place-items-center rounded-[6px] bg-nuit text-or-2">
              <Phone className="size-5" strokeWidth={1.7} />
            </span>
            <span>
              <span className="block text-[13px] text-muted">Téléphone</span>
              <span className="tabular block text-lg font-bold">{c.phone}</span>
            </span>
          </a>
          <div className="panel flex items-center gap-4 p-5">
            <span className="grid size-11 shrink-0 place-items-center rounded-[6px] bg-nuit text-or-2">
              <Mail className="size-5" strokeWidth={1.7} />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] text-muted">E-mail</span>
              <span className="flex items-center gap-1.5">
                <a href={`mailto:${c.email}`} className="font-bold [overflow-wrap:anywhere] hover:text-bordeaux">
                  {c.email}
                </a>
                <CopyText text={c.email} label="" />
              </span>
            </span>
          </div>
          <div className="panel flex items-center gap-4 p-5">
            <span className="grid size-11 shrink-0 place-items-center rounded-[6px] bg-nuit text-or-2">
              <MapPin className="size-5" strokeWidth={1.7} />
            </span>
            <span>
              <span className="block text-[13px] text-muted">Adresse, retrait sur rendez-vous</span>
              <span className="block font-bold">
                {c.address}, {c.postal_code} {c.city}
              </span>
              <span className="block text-[14px] text-muted">Livraison en {c.area}</span>
            </span>
          </div>
          {quote ? (
            <p className="text-[15px] text-muted">
              Date et matériel déjà choisis ?{' '}
              <Link to="/packs" className="link">
                Réservez directement en ligne
              </Link>
              . Ce formulaire est pour les besoins particuliers.
            </p>
          ) : (
            <p className="text-[15px] text-muted">
              Vous voulez un prix pour votre événement ?{' '}
              <Link to="/contact?devis=1" className="link">
                Demandez un devis
              </Link>
              .
            </p>
          )}
        </div>

        <div className="panel order-first p-5 md:p-7 lg:order-none">
          {state === 'sent' ? (
            <div ref={doneRef} tabIndex={-1} role="status" className="py-6 text-center outline-none">
              <p className="display text-[34px]">{quote ? 'Demande de devis envoyée' : 'Message envoyé'}</p>
              <p className="mx-auto mt-2 max-w-sm text-muted">
                Merci {form.name.split(' ')[0]}, nous vous répondons {settings.booking.response_delay} à {form.email}.
              </p>
              {quote && (
                <dl className="mx-auto mt-5 max-w-sm rounded-[8px] bg-creme p-4 text-left text-[15px]">
                  {[
                    ['Événement', form.eventType],
                    ['Date', dateFr(form.date)],
                    ['Commune', form.town],
                    ['Invités', form.guests],
                  ]
                    .filter(([, v]) => v)
                    .map(([k, v]) => (
                      <div key={k} className="flex gap-2">
                        <dt className="text-muted">{k} :</dt>
                        <dd className="font-semibold">{v}</dd>
                      </div>
                    ))}
                </dl>
              )}
              <p className="mt-4 text-[15px] text-muted">
                Une précision à ajouter ? Appelez le{' '}
                <a href={phoneHref(c.phone)} className="link whitespace-nowrap">
                  {c.phone}
                </a>
                .
              </p>
              <Link to="/" className="btn btn-outline mt-6">
                Retour à l’accueil
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="grid gap-4" noValidate>
              <h2 className="text-xl font-bold">{quote ? 'Votre événement' : 'Envoyer un message'}</h2>
              {quote && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Date" htmlFor="c-date" error={errors.date}>
                      <input id="c-date" className="input" type="date" value={form.date} onChange={set('date')} required />
                    </Field>
                    <Field label="Commune" htmlFor="c-town" error={errors.town}>
                      <input id="c-town" className="input" list="c-towns" value={form.town} onChange={set('town')} autoComplete="address-level2" required />
                    </Field>
                    <datalist id="c-towns">
                      {towns.map((t) => (
                        <option key={t} value={t} />
                      ))}
                    </datalist>
                    <Field label="Type d’événement" htmlFor="c-type" optional>
                      <select id="c-type" className="input" value={form.eventType} onChange={set('eventType')}>
                        <option value="">Choisir…</option>
                        {EVENT_TYPES.map((t) => (
                          <option key={t}>{t}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Nombre d’invités" htmlFor="c-guests" optional>
                      <select id="c-guests" className="input" value={form.guests} onChange={set('guests')}>
                        <option value="">Choisir…</option>
                        {GUEST_CHOICES.map((g) => (
                          <option key={g}>{g}</option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <fieldset>
                    <legend className="label">Vous souhaitez</legend>
                    <div className="flex flex-wrap gap-x-6 gap-y-1">
                      {LOGISTICS.map((l) => (
                        <label key={l.id} className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-[15px]">
                          <input type="checkbox" className="size-4 accent-bordeaux" checked={form.logistics.includes(l.id)} onChange={() => toggle(l.id)} />
                          {l.label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <hr className="border-line" />
                </>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nom" htmlFor="c-name" error={errors.name}>
                  <input id="c-name" className="input" autoComplete="name" value={form.name} onChange={set('name')} required />
                </Field>
                <Field label="Téléphone" htmlFor="c-phone" optional hint={quote ? 'Pour vous rappeler si une précision manque.' : undefined}>
                  <input id="c-phone" className="input" type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} />
                </Field>
              </div>
              <Field label="E-mail" htmlFor="c-email" error={errors.email}>
                <input id="c-email" className="input" type="email" autoComplete="email" value={form.email} onChange={set('email')} required />
              </Field>
              {quote ? (
                <Field label="Mairie, association ou entreprise" htmlFor="c-org" optional>
                  <input id="c-org" className="input" autoComplete="organization" value={form.org} onChange={set('org')} />
                </Field>
              ) : (
                <Field label="Sujet" htmlFor="c-subject" optional>
                  <input id="c-subject" className="input" value={form.subject} onChange={set('subject')} placeholder="Question sur une enceinte, une disponibilité…" />
                </Field>
              )}
              <Field
                label={quote ? 'Précisions' : 'Message'}
                htmlFor="c-body"
                optional={quote}
                error={errors.body}
                hint={quote ? 'Lieu (salle, plein air), horaires, matériel que vous avez déjà…' : undefined}
              >
                <textarea id="c-body" className="input min-h-32" value={form.body} onChange={set('body')} required={!quote} />
              </Field>
              {errorCount > 0 && (
                <p className="text-[14px] font-medium text-bad" role="alert" key={JSON.stringify(errors)}>
                  {errorCount > 1 ? `${errorCount} champs à compléter, signalés en rouge.` : 'Un champ à compléter, signalé en rouge.'}
                </p>
              )}
              {sendError && <Notice tone="bad">{sendError}</Notice>}
              <div>
                <button type="submit" className="btn btn-primary" disabled={state === 'sending'}>
                  {state === 'sending' && <Spinner className="size-4" />} {quote ? 'Envoyer ma demande de devis' : 'Envoyer le message'}
                </button>
              </div>
              <p className="text-[13px] text-muted">
                Vos coordonnées servent uniquement à vous répondre. Voir notre{' '}
                <Link to="/confidentialite" className="link font-normal">
                  politique de confidentialité
                </Link>
                .
              </p>
            </form>
          )}
        </div>
      </div>
    </>
  )
}

// ------------------------------------------------------------------ Pages légales

const LEGAL_LINKS = [
  { to: '/cgv', label: 'Conditions de location' },
  { to: '/mentions-legales', label: 'Mentions légales' },
  { to: '/confidentialite', label: 'Confidentialité' },
]

/** Une page légale : date, l'essentiel, sommaire, articles avec ancres, liens vers les autres pages. */
export function LegalView({ page, settings }: { page: LegalPage; settings: Settings }) {
  const c = settings.company
  const { hash } = useLocation()
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  // Lien direct vers un article (/cgv#annulation)
  useEffect(() => {
    const id = hash.slice(1)
    if (id && page.sections.some((s) => s.id === id)) setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 0)
  }, [hash, page])
  const block = (bl: LegalBlock, i: number) =>
    'p' in bl ? (
      <p key={i}>{bl.p}</p>
    ) : 'ul' in bl ? (
      <ul key={i}>
        {bl.ul.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    ) : 'lines' in bl ? (
      <p key={i}>
        {bl.lines.map((l, j) => (
          <span key={j} className="block">
            {l}
          </span>
        ))}
      </p>
    ) : (
      <p key={i}>
        E-mail :{' '}
        <a href={`mailto:${c.email}`} className="link font-normal break-all">
          {c.email}
        </a>{' '}
        · Téléphone :{' '}
        <a href={phoneHref(c.phone)} className="link tabular font-normal whitespace-nowrap">
          {c.phone}
        </a>
      </p>
    )
  return (
    <>
      <PageHead title={page.title} compact>
        <p className="text-[15px]">Dernière mise à jour : {LEGAL_UPDATED}</p>
      </PageHead>
      <article className="wrap mt-10 max-w-[68ch] space-y-4 text-[16px] leading-relaxed text-ink/85 [&_h2]:mt-10 [&_h2]:scroll-mt-28 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-1.5">
        {page.intro && <p>{page.intro}</p>}
        {page.essentials && (
          <section className="rounded-[8px] bg-creme p-5" aria-labelledby="essentiel">
            <h2 id="essentiel" className="!mt-0 !text-lg">
              L’essentiel
            </h2>
            <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-[auto_1fr]">
              {page.essentials.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="font-semibold text-ink">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
        {page.sections.length > 3 && (
          <nav aria-label="Sommaire" className="border-y border-line py-4">
            <p className="font-semibold text-ink">Sommaire</p>
            <ol className="mt-2 grid gap-x-6 gap-y-1 text-[15px] sm:grid-cols-2">
              {page.sections.map((s) => (
                <li key={s.id} className="!ml-0 !list-none !pl-0">
                  <a
                    href={`#${s.id}`}
                    className="hover:text-bordeaux hover:underline"
                    onClick={(e) => {
                      e.preventDefault()
                      go(s.id)
                    }}
                  >
                    {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}
        {page.sections.map((s) => (
          <section key={s.id} className="space-y-4">
            <h2 id={s.id}>{s.title}</h2>
            {s.blocks.map(block)}
          </section>
        ))}
        <nav aria-label="Autres informations légales" className="!mt-12 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-5 text-[15px]">
          {LEGAL_LINKS.filter((l) => l.to !== page.path).map((l) => (
            <Link key={l.to} to={l.to} className="link font-normal">
              {l.label}
            </Link>
          ))}
          <Link to="/contact" className="link font-normal">
            Nous contacter
          </Link>
        </nav>
      </article>
    </>
  )
}

function LegalRoute({ path }: { path: keyof typeof LEGAL_PAGES & string }) {
  const settings = useCatalog().settings
  useMeta(PAGES[path])
  return <LegalView page={LEGAL_PAGES[path](settings)} settings={settings} />
}

export const CgvPage = () => <LegalRoute path="/cgv" />
export const MentionsPage = () => <LegalRoute path="/mentions-legales" />
export const PrivacyPage = () => <LegalRoute path="/confidentialite" />
