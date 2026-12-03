import { Mail, MapPin, Phone, Plus } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { PageHead } from '../../components/layout'
import { useMeta } from '../../components/seo'
import { CopyText, Field, Notice, Photo, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { eur, phoneHref, rangeLabel } from '../../lib/format'
import { PAGES, zoneFor } from '../../lib/seo'
import { faqGroups } from '../../lib/faq'
import type { Zone } from '../../lib/types'
import { useAuth, useCatalog, useQuote } from '../../lib/store'

// ------------------------------------------------------------------ Prestations

const lowerFirst = (t: string) => t.charAt(0).toLowerCase() + t.slice(1)

/** « Votre commune » → le tarif de sa zone, avec et sans installation. */
function TownPrice({ zones, install }: { zones: Zone[]; install: number | null }) {
  const { settings } = useCatalog()
  const [town, setTown] = useState('')
  const towns = zones.flatMap((z) => z.description.split(/,\s*/).map((t) => t.trim())).filter(Boolean)
  const query = town.trim()
  const zone = query.length >= 3 ? zoneFor(zones, query) : null
  // Nom tel qu'il est écrit dans nos zones (« chambery » → « Chambéry »)
  const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const name = towns.find((t) => norm(t) === norm(query)) ?? query
  const phone = settings.company.phone
  return (
    <div className="rounded-[8px] bg-creme p-5">
      <label htmlFor="commune" className="block font-bold">
        Votre commune
      </label>
      <input
        id="commune"
        className="input mt-2 max-w-sm"
        list="communes"
        value={town}
        onChange={(e) => setTown(e.target.value)}
        placeholder="Montmélian, Chambéry, Annecy…"
        autoComplete="address-level2"
      />
      <datalist id="communes">
        {towns.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
      <div className="mt-3 min-h-[3rem] text-[15px]" aria-live="polite">
        {query.length < 3 ? null : zone ? (
          zone.price === null ? (
            <p>
              <span className="font-semibold">{name}</span> : livraison sur devis ({lowerFirst(zone.name)}).{' '}
              <Link to="/contact?devis=1" className="link">
                Demander un prix
              </Link>
              , réponse {settings.booking.response_delay}.
            </p>
          ) : (
            <p className="tabular">
              <span className="font-semibold">{name}</span> : livraison et reprise <span className="font-bold">{eur(zone.price)}</span>
              {install !== null && (
                <>
                  , avec installation et démontage <span className="font-bold">{eur(zone.price + install)}</span>
                </>
              )}
              .
            </p>
          )
        ) : (
          <p>
            Cette commune n’est pas dans notre liste.{' '}
            <Link to="/contact?devis=1" className="link">
              Demandez-nous le prix
            </Link>{' '}
            ou appelez le{' '}
            <a href={phoneHref(phone)} className="link whitespace-nowrap">
              {phone}
            </a>
            .
          </p>
        )}
      </div>
    </div>
  )
}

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
            <TownPrice zones={zones} install={installPrice} />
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
                      <p className="text-[15px] text-muted">{z.description}</p>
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
  // Le formulaire repart à zéro quand on passe de « Contact » à « Devis sur mesure »
  return <ContactForm key={quote ? `devis-${packSlug ?? ''}` : 'contact'} quote={quote} packSlug={packSlug} />
}

function ContactForm({ quote, packSlug }: { quote: boolean; packSlug?: string | null }) {
  const { settings, packs } = useCatalog()
  const { user } = useAuth()
  const { state: dates, end } = useQuote()
  // Pack déjà réservé (lien depuis l'accueil) : on pré-remplit la demande avec le pack et les dates
  const pack = packSlug ? packs.find((k) => k.slug === packSlug) : undefined
  const prefill = pack
    ? `Bonjour, le ${pack.name} est déjà réservé${dates.start && end ? ` ${rangeLabel(dates.start, end).toLowerCase()}` : ' à mes dates'}. Pouvez-vous me proposer une solution (autres dates ou matériel équivalent) ?\n\nNombre d’invités : \nLieu : `
    : ''
  useMeta(PAGES['/contact'])
  const c = settings.company
  const [form, setForm] = useState({
    name: user?.full_name ?? '',
    email: user?.email ?? '',
    phone: user?.phone ?? '',
    subject: pack ? `${pack.name} déjà réservé : autre solution` : quote ? 'Demande de devis sur mesure' : '',
    body: prefill,
  })
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!form.name.trim() || !/^\S+@\S+\.\S+$/.test(form.email) || form.body.trim().length < 5) {
      setError('Indiquez votre nom, une adresse e-mail valide et votre message.')
      return
    }
    setState('sending')
    try {
      await api.sendContact(form)
      setState('sent')
    } catch (err) {
      setError((err as Error).message)
      setState('idle')
    }
  }

  return (
    <>
      {quote ? (
        <PageHead title="Devis sur mesure">
          Mairie, association, entreprise, durée particulière, livraison en station ou technicien sur place : décrivez votre événement, nous vous envoyons un
          devis {settings.booking.response_delay}.
        </PageHead>
      ) : (
        <PageHead title="Nous contacter">
          Une question sur le matériel, une date à vérifier, un événement particulier ? Écrivez-nous ou appelez directement.
        </PageHead>
      )}
      <div className="wrap mt-12 grid gap-10 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-5">
          <a href={phoneHref(c.phone)} className="panel flex items-center gap-4 p-5 hover:border-bordeaux/40">
            <span className="grid size-11 place-items-center rounded-[6px] bg-nuit text-or-2">
              <Phone className="size-5" strokeWidth={1.7} />
            </span>
            <span>
              <span className="block text-[13px] text-muted">Téléphone</span>
              <span className="tabular block text-lg font-bold">{c.phone}</span>
            </span>
          </a>
          <div className="panel flex items-center gap-4 p-5">
            <span className="grid size-11 place-items-center rounded-[6px] bg-nuit text-or-2">
              <Mail className="size-5" strokeWidth={1.7} />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] text-muted">E-mail</span>
              <span className="block font-bold break-all">
                <CopyText text={c.email} />
              </span>
            </span>
          </div>
          <div className="panel flex items-center gap-4 p-5">
            <span className="grid size-11 place-items-center rounded-[6px] bg-nuit text-or-2">
              <MapPin className="size-5" strokeWidth={1.7} />
            </span>
            <span>
              <span className="block text-[13px] text-muted">Retrait du matériel, sur rendez-vous</span>
              <span className="block font-bold">
                {c.address}, {c.postal_code} {c.city}
              </span>
            </span>
          </div>
        </div>

        <div className="panel p-5 md:p-7">
          {state === 'sent' ? (
            <div className="py-6 text-center">
              <p className="display text-[34px]">Message envoyé</p>
              <p className="mx-auto mt-2 max-w-sm text-muted">Merci {form.name.split(' ')[0]}, nous vous répondons {settings.booking.response_delay}.</p>
              <Link to="/" className="btn btn-outline mt-6">
                Retour à l’accueil
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="grid gap-4" noValidate>
              <h2 className="text-xl font-bold">{quote ? 'Votre demande de devis' : 'Envoyer un message'}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nom" htmlFor="c-name">
                  <input id="c-name" className="input" autoComplete="name" value={form.name} onChange={set('name')} required />
                </Field>
                <Field label="Téléphone" htmlFor="c-phone" optional>
                  <input id="c-phone" className="input" type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} />
                </Field>
              </div>
              <Field label="E-mail" htmlFor="c-email">
                <input id="c-email" className="input" type="email" autoComplete="email" value={form.email} onChange={set('email')} required />
              </Field>
              <Field label="Sujet" htmlFor="c-subject" optional>
                <input id="c-subject" className="input" value={form.subject} onChange={set('subject')} placeholder="Mariage le 13 juin, fête de village…" />
              </Field>
              <Field label="Message" htmlFor="c-body">
                <textarea
                  id="c-body"
                  className="input min-h-36"
                  value={form.body}
                  onChange={set('body')}
                  placeholder={quote ? 'Date et lieu, type d’événement, nombre de personnes, matériel souhaité, livraison ou installation…' : undefined}
                  required
                />
              </Field>
              {error && <Notice tone="bad">{error}</Notice>}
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

function LegalShell({ path, title, updated, children }: { path: string; title: string; updated?: string; children: ReactNode }) {
  useMeta(PAGES[path])
  return (
    <>
      <PageHead kicker="Informations légales" title={title} />
      <article className="wrap mt-10 max-w-[62ch] space-y-4 text-[16px] leading-relaxed text-ink/85 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-1.5">
        {children}
        {updated && <p className="pt-6 text-[14px] text-muted">Dernière mise à jour : {updated}</p>}
      </article>
    </>
  )
}

export function CgvPage() {
  const { settings } = useCatalog()
  const c = settings.company
  const b = settings.booking
  return (
    <LegalShell path="/cgv" title="Conditions de location" updated="novembre 2026">
      <p>
        Les présentes conditions s’appliquent à toute location de matériel de sonorisation et d’éclairage proposée par {c.name}, {c.owner}, {c.address},{' '}
        {c.postal_code} {c.city} (SIRET {c.siret}), ci-après « le loueur ».
      </p>
      <h2>1. Réservation et devis</h2>
      <p>
        Le client compose sa réservation sur le site en indiquant les dates, le matériel et les prestations souhaitées. Les disponibilités affichées tiennent compte
        des réservations en cours et des indisponibilités du loueur. Les prix affichés sont nets ({c.vat_note}). Pour une durée sur mesure, une livraison sur devis
        ou un article loué sur demande, le loueur établit un devis, valable {b.quote_validity_days} jours. Les photos du site sont non contractuelles : seul le
        matériel indiqué sur la réservation fait foi.
      </p>
      <h2>2. Paiement et confirmation</h2>
      <p>
        La réservation est confirmée dès le paiement, au choix du client, d’un acompte de {b.deposit_percent} % du montant total ou de la totalité, réglé en
        ligne par carte bancaire sur une page de paiement sécurisée. Le matériel est réservé au client pendant le paiement ; tant que rien n’est réglé, la date
        n’est pas garantie. Si le client a payé l’acompte : {lowerFirst(b.balance_note)}
      </p>
      <p>
        Un paiement qui arrive alors que la réservation ne peut plus être confirmée (réservation annulée ou déjà réglée, ou délai de paiement dépassé et matériel
        réservé entre-temps par un autre client) est remboursé intégralement, et le client en est informé par e-mail.
      </p>
      <h2>3. Caution</h2>
      <p>
        Une caution de {eur(b.caution_amount)} est demandée à la remise du matériel ({b.caution_method}). Certains articles et packs, signalés sur leur fiche, font
        l’objet d’une caution plus élevée : c’est alors elle qui s’applique. La caution est rendue au retour du matériel, après vérification de son état.
      </p>
      <h2>4. Durée de location</h2>
      <ul>
        <li>Forfait 24 h : {b.day_label.toLowerCase()}.</li>
        <li>Forfait week-end : {b.weekend_label.toLowerCase()}.</li>
        <li>Toute autre durée fait l’objet d’un devis.</li>
      </ul>
      <p>Les horaires précis de retrait, de livraison et de retour sont convenus avec le client. Un retard de restitution non prévenu peut être facturé.</p>
      <h2>5. Responsabilité du client</h2>
      <p>
        Le client est responsable du matériel pendant toute la durée de mise à disposition (vol, casse, détérioration). Il l’utilise dans des conditions normales,
        à l’abri de la pluie et de l’humidité, sur une installation électrique conforme. Il s’assure que le lieu autorise l’usage de la machine à fumée et des
        effets lumineux. Toute dégradation est facturée au prix de la réparation ou du remplacement, déduction faite de la caution.
      </p>
      <h2>6. Livraison, installation et présence technique</h2>
      <p>
        Les frais de livraison et de reprise dépendent de la distance et sont indiqués sur le devis. Le client garantit un accès praticable et une alimentation
        électrique à proximité. L’installation comprend la mise en place, le réglage et le démontage du matériel loué.
      </p>
      <h2>7. Annulation</h2>
      <ul>
        <li>{b.cancellation_early}</li>
        <li>{b.cancellation_late}</li>
      </ul>
      <p>Une réservation qui n’est pas encore payée peut être annulée sans frais depuis l’espace client.</p>
      <h2>8. Réclamations et médiation</h2>
      <p>
        Pour toute réclamation, contactez-nous par e-mail ({c.email}) ou par téléphone ({c.phone}) : une solution amiable sera toujours recherchée en premier.
        {c.mediator_name?.trim() ? (
          <>
            {' '}
            À défaut d’accord, vous pouvez recourir gratuitement au médiateur de la consommation : {c.mediator_name}
            {c.mediator_url?.trim() ? ` (${c.mediator_url.trim()})` : ''}.
          </>
        ) : null}
      </p>
      <h2>9. Droit applicable</h2>
      <p>Les présentes conditions sont soumises au droit français.</p>
    </LegalShell>
  )
}

export function MentionsPage() {
  const { settings } = useCatalog()
  const c = settings.company
  return (
    <LegalShell path="/mentions-legales" title="Mentions légales">
      <h2>Éditeur du site</h2>
      <p>
        {c.name}, {c.owner}, {c.status}
        <br />
        {c.address}, {c.postal_code} {c.city}
        <br />
        SIRET : {c.siret}
        <br />
        Téléphone : {c.phone} · E-mail : {c.email}
        <br />
        {c.vat_note}
      </p>
      <p>Directeur de la publication : {c.owner}.</p>
      <h2>Hébergement</h2>
      <p>
        Site hébergé par Cloudflare, Inc., 101 Townsend Street, San Francisco, CA 94107, États-Unis, téléphone : +1 888 993 5273, cloudflare.com.
      </p>
      <p>
        Comptes clients et réservations hébergés par Supabase Pte. Ltd., 65 Chulia Street #38-02/03, OCBC Centre, Singapour 049513, legal@supabase.io,
        supabase.com, sur des serveurs situés dans l’Union européenne.
      </p>
      <h2>Propriété intellectuelle</h2>
      <p>
        Les textes, le logo et les photos d’installations du site appartiennent à {c.name} : toute reproduction sans autorisation est interdite. Les marques citées
        et les visuels de produits fournis par les fabricants restent la propriété de leurs détenteurs respectifs.
      </p>
    </LegalShell>
  )
}

export function PrivacyPage() {
  const { settings } = useCatalog()
  const c = settings.company
  return (
    <LegalShell path="/confidentialite" title="Confidentialité" updated="novembre 2026">
      <p>{c.name} attache de l’importance à la protection de vos données personnelles. Cette page explique quelles données sont collectées, pourquoi, et comment exercer vos droits.</p>
      <h2>Responsable du traitement</h2>
      <p>
        {c.owner}, {c.name} ({c.status}), {c.address}, {c.postal_code} {c.city}. Contact : {c.email}.
      </p>
      <h2>Données collectées</h2>
      <ul>
        <li>À la création de votre compte : nom, adresse e-mail, téléphone, mot de passe (enregistré chiffré).</li>
        <li>Pour chaque réservation : dates, matériel, adresse de livraison, informations sur l’événement et votre message.</li>
        <li>Par le formulaire de contact : nom, e-mail, téléphone facultatif et message.</li>
      </ul>
      <h2>Utilisation et bases légales</h2>
      <ul>
        <li>Gérer votre compte, vos réservations, la livraison et le paiement : exécution du contrat de location.</li>
        <li>Établir et conserver les factures : obligation légale.</li>
        <li>Répondre à vos messages et demandes de devis : mesures précontractuelles prises à votre demande.</li>
        <li>Sécuriser le site et prévenir les abus : intérêt légitime.</li>
      </ul>
      <p>Vos données ne sont ni vendues ni cédées, et ne servent à aucune publicité.</p>
      <h2>Paiement</h2>
      <p>
        Le paiement se fait sur la page de paiement sécurisée de Stripe. Vos données bancaires sont saisies chez Stripe et ne transitent jamais par notre site.
      </p>
      <h2>Destinataires et prestataires</h2>
      <p>
        Vos données sont traitées par {c.owner} et par nos prestataires techniques : Supabase (base de données et comptes, serveurs dans l’Union européenne), Stripe
        (paiement), Resend (envoi des e-mails) et Cloudflare (hébergement du site). Certains sont établis hors de l’Union européenne : ces transferts sont encadrés
        par des garanties prévues par le RGPD (clauses contractuelles types de la Commission européenne ou cadre de protection des données UE–États-Unis).
      </p>
      <h2>Durée de conservation</h2>
      <ul>
        <li>Compte client : jusqu’à sa suppression, que vous pouvez demander à tout moment.</li>
        <li>Réservations et factures : dix ans, durée imposée pour les pièces comptables.</li>
        <li>Messages du formulaire de contact : le temps de vous répondre, puis trois ans au plus.</li>
      </ul>
      <h2>Cookies</h2>
      <p>
        Le site n’utilise ni publicité ni outil de mesure d’audience. Il enregistre seulement dans votre navigateur votre session de connexion et votre réservation en
        cours, indispensables à son fonctionnement : aucun consentement n’est donc demandé.
      </p>
      <h2>Vos droits</h2>
      <p>
        Vous pouvez demander l’accès à vos données, leur rectification, leur effacement, leur portabilité, la limitation de leur traitement ou vous y opposer, en
        écrivant à {c.email}. Nous vous répondons dans un délai d’un mois. Si vous estimez que vos droits ne sont pas respectés, vous pouvez adresser une
        réclamation à la CNIL (cnil.fr).
      </p>
    </LegalShell>
  )
}
