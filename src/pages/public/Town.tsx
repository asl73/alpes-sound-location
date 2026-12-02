import { ArrowRight, Phone } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { DatesBar, DatesButton, PackCard } from '../../components/catalog'
import { PageHead } from '../../components/layout'
import { useMeta } from '../../components/seo'
import { eur, phoneHref } from '../../lib/format'
import { EVENT_PAGES, TOWN_PAGES, zoneFor } from '../../lib/seo'
import { useCatalog } from '../../lib/store'
import NotFound from './NotFound'

// Pages « Location sono à Chambéry », « à Annecy »… : le prix de livraison vient des zones du catalogue,
// les packs et les prestations aussi. Rien n'est écrit en dur sauf une phrase de situation par ville.

const noDot = (t: string) => t.trim().replace(/[.\s]+$/, '')
const lowerFirst = (t: string) => t.charAt(0).toLowerCase() + t.slice(1)

export default function TownPageView() {
  const { pathname } = useLocation()
  const page = TOWN_PAGES.find((t) => t.path === pathname.replace(/\/+$/, ''))
  const cat = useCatalog()
  useMeta(page?.meta ?? TOWN_PAGES[0].meta)
  if (!page) return <NotFound />

  const { packs, zones, services, settings } = cat
  const c = settings.company
  const zone = zoneFor(zones, page.town)
  const install = services.find((s) => s.id === 'installation' && s.visible !== false)
  const tech = services.find((s) => s.id === 'technicien' && s.visible !== false)
  const shownPacks = packs.filter((k) => k.visible !== false)
  const others = TOWN_PAGES.filter((t) => t.path !== page.path)
  const deliveryLine = zone
    ? zone.price === null
      ? `${page.town} fait partie de la zone « ${zone.name} » : la livraison se fait sur devis, envoyé ${settings.booking.response_delay}.`
      : `${page.town} fait partie de la zone « ${zone.name} » : la livraison et la reprise du matériel coûtent ${eur(zone.price)}.`
    : `Appelez-nous au ${c.phone} pour connaître le prix de la livraison ${page.at}.`

  const faq: Array<[string, string]> = [
    [`Livrez-vous ${page.at} ?`, `Oui. ${deliveryLine} Vous pouvez aussi retirer le matériel gratuitement à ${c.city}.`],
    [
      'Pouvez-vous installer la sono sur place ?',
      install
        ? `Oui, avec la prestation « ${install.name} » (${eur(install.price)} ${install.unit_label}) : ${lowerFirst(noDot(install.description))}.${
            tech ? ` ${noDot(tech.description)} (${eur(tech.price)} ${tech.unit_label}).` : ''
          }`
        : `Oui : appelez-nous au ${c.phone} pour organiser l’installation.`,
    ],
    [
      'Comment réserver ?',
      `Choisissez vos dates sur le site : les disponibilités s’affichent en direct. La réservation est confirmée dès le paiement en ligne de l’acompte de ${settings.booking.deposit_percent} % ou de la totalité.`,
    ],
    [
      'Et pour une mairie, une association ou une entreprise ?',
      `Décrivez votre événement dans une demande de devis sur mesure : nous vous répondons ${settings.booking.response_delay}.`,
    ],
  ]

  return (
    <>
      <PageHead
        title={`Location de sono et d’éclairage ${page.at}`}
        actions={
          <>
            <DatesButton className="btn btn-gold">Vérifier ma date</DatesButton>
            <a href={phoneHref(c.phone)} className="btn btn-dark">
              <Phone className="size-4" /> {c.phone}
            </a>
          </>
        }
      >
        Sono, micros et jeux de lumière pour un mariage, un anniversaire ou une soirée d’entreprise {page.at}. {page.situation}
      </PageHead>

      <div className="wrap -mt-6">
        <DatesBar />
      </div>

      <section className="wrap mt-12 grid gap-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]" aria-labelledby="livraison-ville">
        <div>
          <h2 id="livraison-ville" className="display text-[34px] text-bordeaux md:text-[42px]">
            Livraison {page.at}
          </h2>
          <p className="mt-3 max-w-[58ch] text-[17px] text-ink/80">{deliveryLine}</p>
          <p className="mt-3 max-w-[58ch] text-[17px] text-ink/80">
            Le retrait à {c.city} est gratuit. Ajoutez l’installation pour trouver le matériel branché et réglé en arrivant.
          </p>
          <Link to="/prestations" className="link mt-4 inline-flex items-center gap-1.5">
            Livraison, installation et technicien <ArrowRight className="size-4" />
          </Link>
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
              <dd className="tabular font-bold whitespace-nowrap">
                {eur(install.price)} <span className="font-normal text-muted">{install.unit_label}</span>
              </dd>
            </div>
          )}
        </dl>
      </section>

      {shownPacks.length > 0 && (
        <section className="wrap mt-16" aria-labelledby="packs-ville">
          <h2 id="packs-ville" className="display text-[34px] text-bordeaux md:text-[42px]">
            Les packs à louer {page.at}
          </h2>
          <p className="mt-2 max-w-[60ch] text-muted">Le matériel déjà assorti, moins cher qu’à l’unité. Choisissez vos dates pour voir s’il est disponible.</p>
          <div className="mt-6 space-y-6">
            {shownPacks.map((k) => (
              <PackCard key={k.id} pack={k} large heading="h3" />
            ))}
          </div>
          <p className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px]">
            <span className="text-muted">Nos conseils selon votre fête :</span>
            {EVENT_PAGES.map((e) => (
              <Link key={e.path} to={e.path} className="link">
                {e.label}
              </Link>
            ))}
          </p>
        </section>
      )}

      <section className="wrap mt-16" aria-labelledby="questions-ville">
        <h2 id="questions-ville" className="display text-[34px] text-bordeaux md:text-[42px]">
          Questions fréquentes
        </h2>
        <div className="mt-5 divide-y divide-line rounded-[10px] border border-line bg-white">
          {faq.map(([q, a]) => (
            <details key={q} className="group px-5 py-4">
              <summary className="cursor-pointer list-none font-semibold marker:hidden">
                <span className="flex items-center justify-between gap-4">
                  {q}
                  <span className="text-xl text-or-ink transition-transform group-open:rotate-45" aria-hidden="true">
                    +
                  </span>
                </span>
              </summary>
              <p className="mt-2 max-w-[65ch] text-[15px] text-ink/80">{a}</p>
            </details>
          ))}
        </div>
        <p className="mt-4 text-[15px] text-muted">
          Besoin particulier ?{' '}
          <Link to="/contact?devis=1" className="link">
            Demandez un devis sur mesure
          </Link>
          .
        </p>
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
          <DatesButton className="btn btn-gold">Vérifier ma date</DatesButton>
        </div>
      </section>
    </>
  )
}
