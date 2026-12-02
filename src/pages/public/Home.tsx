import { ArrowRight, CalendarCheck, Phone, ShieldCheck, Truck } from 'lucide-react'
import { Link } from 'react-router'
import { useMeta } from '../../components/seo'
import { DatesBar, DatesButton } from '../../components/catalog'
import { PhotoMosaic } from '../../components/gallery'
import { Photo } from '../../components/ui'
import { eur, phoneHref } from '../../lib/format'
import { packStock } from '../../lib/rules'
import { EVENT_PAGES, PAGES } from '../../lib/seo'
import { useCatalog, useQuote } from '../../lib/store'

/** Une crête alpine qui se change en onde sonore : le motif du logo, à l'échelle de la page. */
function RidgeWave() {
  return (
    <svg viewBox="0 0 1440 220" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-x-0 bottom-0 h-[170px] w-full md:h-[220px]" aria-hidden="true">
      <defs>
        <linearGradient id="ridge-fade" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#b98a34" stopOpacity="0.15" />
          <stop offset="0.35" stopColor="#b98a34" stopOpacity="0.9" />
          <stop offset="1" stopColor="#d4aa5a" stopOpacity="1" />
        </linearGradient>
        <linearGradient id="ridge-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#2a0e1a" stopOpacity="0.5" />
          <stop offset="1" stopColor="#2a0e1a" stopOpacity="0.15" />
        </linearGradient>
      </defs>
      <path
        d="M0 205 L70 170 L120 182 L190 118 L240 150 L300 86 L355 132 L410 104 L470 160 L520 138 L585 64 L640 120 L690 98 L760 168 L820 150 L870 176 L1440 176 L1440 220 L0 220 Z"
        fill="url(#ridge-fill)"
      />
      <path
        className="ridge-line"
        d="M0 205 L70 170 L120 182 L190 118 L240 150 L300 86 L355 132 L410 104 L470 160 L520 138 L585 64 L640 120 L690 98 L760 168 L820 150 L870 176 L905 176"
        fill="none"
        stroke="url(#ridge-fade)"
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        className="ridge-wave"
        d="M905 176 L935 176 L950 140 L968 206 L986 104 L1006 214 L1024 150 L1040 190 L1056 166 L1072 182 L1090 176 L1440 176"
        fill="none"
        stroke="#d4aa5a"
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** Le geste le plus utile d'un loueur : vérifier sa date. */
function HeroAvailability({ phone }: { phone: string }) {
  const { packs } = useCatalog()
  const { state, end, datesError, availability, available } = useQuote()
  const ready = !!state.start && !!end && !datesError && !!availability
  return (
    <div id="votre-date" className="rounded-[14px] border border-nuit-3 bg-nuit-2 p-5 shadow-[0_18px_40px_-18px_rgb(0_0_0/0.6)]">
      <p className="display text-[26px] text-creme">Votre date est-elle libre ?</p>
      <p className="mt-1 text-[14px] text-creme/70">Choisissez vos dates : la disponibilité de chaque pack s’affiche aussitôt.</p>
      <div className="mt-4">
        <DatesBar dark />
      </div>
      <ul className="mt-4 divide-y divide-nuit-3">
        {packs.slice(0, 4).map((k) => {
          const stock = ready ? packStock(k, available) : null
          return (
            <li key={k.id} className="flex items-center justify-between gap-3 py-2.5">
              <Link to={`/packs/${k.slug}`} className="min-w-0 hover:text-white">
                <span className="block font-semibold text-creme">{k.name}</span>
                <span className="tabular text-[13px] text-creme/65">
                  {eur(k.price_24h)} les 24 h · {eur(k.price_weekend)} le week-end
                </span>
              </Link>
              {stock === null ? null : stock > 0 ? (
                <Link
                  to={`/packs/${k.slug}`}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-ok/25 px-2.5 py-1 text-[13px] font-semibold text-[#9fd8b5] hover:bg-ok/40"
                  aria-label={`${k.name} disponible : réserver ce pack`}
                >
                  Disponible, réserver <ArrowRight className="size-3.5" />
                </Link>
              ) : (
                <a
                  href={phoneHref(phone)}
                  className="shrink-0 rounded-full bg-bad/30 px-2.5 py-1 text-right text-[13px] font-semibold text-[#f2b4ad] hover:bg-bad/45"
                  aria-label={`${k.name} déjà réservé à ces dates : nous appeler pour trouver une solution`}
                >
                  Déjà réservé · nous appeler
                </a>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Pack conseillé pour chaque type de fête (slug du pack dans le catalogue). */
const EVENT_PACKS: Record<string, { title: string; pack: string; advice: string }> = {
  Mariage: { title: 'Un mariage', pack: 'pack-mariage', advice: 'Nos conseils pour un mariage' },
  Anniversaire: { title: 'Un anniversaire ou une soirée', pack: 'pack-anniversaire', advice: 'Nos conseils pour un anniversaire' },
  Entreprises: { title: 'Une soirée d’entreprise ou une cérémonie', pack: 'pack-entreprise-ceremonie', advice: 'Nos conseils pour un événement d’entreprise' },
}

const HERO_PHOTO = '/photos/scene-fresque-large.jpg'

export default function Home() {
  const { packs, zones, settings } = useCatalog()
  useMeta(PAGES['/'])
  const deposit = settings.booking.deposit_percent
  const phone = settings.company.phone
  const gallery = settings.gallery ?? []
  const events = EVENT_PAGES.map((e) => {
      const match = EVENT_PACKS[e.kicker]
      const pack = match ? packs.find((k) => k.slug === match.pack) : undefined
      return { key: e.path, title: match?.title ?? e.heading, text: e.teaser, pack, advice: e.path, adviceLabel: match?.advice ?? 'Nos conseils' }
  })

  return (
    <>
      <section className="relative overflow-hidden bg-bordeaux text-creme">
        <div className="wrap relative grid gap-10 pt-10 pb-[150px] md:pt-14 md:pb-[170px] lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] lg:items-start lg:gap-14">
          <div className="lg:pt-12">
            <h1 className="display max-w-[14ch] text-[48px] text-white sm:text-[64px] lg:text-[66px] xl:text-[78px]">Le son et l’éclairage de votre événement</h1>
            <p className="mt-6 max-w-xl text-[18px] text-creme/85">
              Mariages, anniversaires, soirées d’entreprise en Savoie, Isère et Haute-Savoie : vérifiez votre date, réservez en ligne, et nous livrons et
              installons si vous le souhaitez.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <DatesButton className="btn btn-gold">
                <CalendarCheck className="size-[18px]" strokeWidth={1.8} />
                Vérifier ma date
              </DatesButton>
              <Link to="/packs" className="btn btn-dark">
                Voir les packs
              </Link>
            </div>
            <a href={phoneHref(phone)} className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold whitespace-nowrap text-or-3 hover:text-white">
              <Phone className="size-[18px]" strokeWidth={1.8} />
              Une question ? {phone}
            </a>
            <ul className="mt-8 hidden flex-wrap gap-x-8 gap-y-3 text-[15px] text-creme/85 sm:flex">
              <li className="flex items-center gap-2.5">
                <Truck className="size-5 shrink-0 text-or-3" strokeWidth={1.6} /> Livraison et installation
              </li>
              <li className="flex items-center gap-2.5">
                <ShieldCheck className="size-5 shrink-0 text-or-3" strokeWidth={1.6} /> Paiement en ligne sécurisé
              </li>
            </ul>
          </div>
          <div>
            <figure className="relative aspect-[4/3] overflow-hidden rounded-[14px] shadow-[0_24px_50px_-20px_rgb(0_0_0/0.55)]">
              <Photo
                src={HERO_PHOTO}
                alt="Une de nos installations : deux enceintes, un caisson et des jeux de lumière allumés sur une scène, devant une fresque alpine"
                sizes="(min-width: 1024px) 520px, 100vw"
                eager
              />
            </figure>
            <div className="relative mx-3 -mt-10 sm:mx-6">
              <HeroAvailability phone={phone} />
            </div>
          </div>
        </div>
        <RidgeWave />
      </section>

      <section className="wrap mt-16 grid gap-10 md:mt-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-16" aria-labelledby="evenements">
        <div>
          <h2 id="evenements" className="display text-[44px] text-bordeaux md:text-[60px]">
            Quel événement préparez-vous ?
          </h2>
          <p className="mt-4 max-w-sm text-[17px] text-muted">
            Pas besoin d’être technicien : à chaque fête son pack, déjà assorti et moins cher qu’à l’unité. Vous pourrez y ajouter des articles.
          </p>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            <Link to="/packs" className="link inline-flex items-center gap-1.5">
              Tous les packs <ArrowRight className="size-4" />
            </Link>
            <Link to="/packs/sur-mesure" className="link inline-flex items-center gap-1.5">
              Composer mon pack <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
        <ul className="border-t border-line">
          {events.map((e) => (
            <li key={e.key} className="border-b border-line py-6">
              <Link to={e.pack ? `/packs/${e.pack.slug}` : e.advice} className="group flex items-center gap-6">
                <span className="flex-1">
                  <span className="display block text-[26px] text-ink transition-colors group-hover:text-bordeaux md:text-[30px]">{e.title}</span>
                  <span className="mt-1 block text-[15px] text-muted">{e.text}</span>
                  {e.pack && (
                    <span className="tabular mt-2 block text-[15px]">
                      <span className="font-semibold text-bordeaux">{e.pack.name}</span>
                      <span className="text-muted">
                        {' '}
                        · {e.pack.audience} · dès <span className="font-semibold text-ink">{eur(e.pack.price_24h)}</span>
                      </span>
                    </span>
                  )}
                </span>
                <ArrowRight className="size-6 shrink-0 text-or-ink transition-transform duration-300 ease-out group-hover:translate-x-1" />
              </Link>
              {e.pack && (
                <Link to={e.advice} className="mt-2 inline-block text-[14px] text-muted underline decoration-line-2 underline-offset-[3px] hover:text-bordeaux">
                  {e.adviceLabel}
                </Link>
              )}
            </li>
          ))}
          <li className="border-b border-line py-6">
            <Link to="/contact?devis=1" className="group flex items-center gap-6">
              <span className="flex-1">
                <span className="display block text-[26px] text-ink transition-colors group-hover:text-bordeaux md:text-[30px]">
                  Une fête de village ou une association
                </span>
                <span className="mt-1 block text-[15px] text-muted">Repas dansant, concert, cérémonie : décrivez-nous votre événement, nous vous envoyons un devis.</span>
              </span>
              <ArrowRight className="size-6 shrink-0 text-or-ink transition-transform duration-300 ease-out group-hover:translate-x-1" />
            </Link>
          </li>
        </ul>
      </section>

      {gallery.length > 0 && (
        <section className="mt-20 bg-nuit text-creme md:mt-28" aria-labelledby="installations">
          <div className="wrap py-14 md:py-20">
            <h2 id="installations" className="display text-[40px] text-creme md:text-[54px]">
              Nos installations
            </h2>
            <p className="mt-2 max-w-xl text-creme/75">Quelques soirées que nous avons équipées, de la terrasse à la salle des fêtes.</p>
            <div className="mt-8">
              <PhotoMosaic photos={gallery} />
            </div>
          </div>
        </section>
      )}

      <section className="wrap mt-20 md:mt-28">
        <h2 className="display text-[34px] text-bordeaux md:text-[44px]">Comment réserver</h2>
        <ol className="mt-8 grid gap-px overflow-hidden rounded-[10px] border border-line bg-line md:grid-cols-3">
          {[
            ['Choisissez dates et matériel', 'Les disponibilités s’affichent en direct. Ajoutez la livraison et l’installation si besoin.'],
            ['Payez en ligne', `L’acompte de ${deposit} % ou la totalité, par carte : la réservation est confirmée aussitôt.`],
            ['Profitez de la fête', 'Retrait ou livraison avec installation. Le solde éventuel se règle le jour J.'],
          ].map(([t, d], i) => (
            <li key={t} className="bg-white p-5 md:p-6">
              <span className="display text-[44px] text-or-ink">{i + 1}</span>
              <p className="mt-2 font-bold">{t}</p>
              <p className="mt-1 text-[15px] text-muted">{d}</p>
            </li>
          ))}
        </ol>
        <div className="mt-6 flex flex-col items-start gap-4 rounded-[10px] border border-line bg-white p-5 md:flex-row md:items-center md:justify-between md:p-6">
          <div>
            <p className="font-bold">Mairie, association, entreprise ou besoin particulier ?</p>
            <p className="mt-1 max-w-2xl text-[15px] text-muted">
              Durée sur mesure, livraison en station, matériel loué sur demande, présence d’un technicien : décrivez votre événement, nous vous envoyons un
              devis {settings.booking.response_delay}.
            </p>
          </div>
          <Link to="/contact?devis=1" className="btn btn-primary shrink-0">
            Devis sur mesure
          </Link>
        </div>
      </section>

      <section className="mt-20 bg-creme md:mt-28">
        <div className="wrap grid gap-10 py-14 md:grid-cols-2 md:py-20">
          <div>
            <h2 className="display text-[40px] text-bordeaux md:text-[54px]">Livré, installé, réglé</h2>
            <p className="mt-4 max-w-lg text-[17px] text-ink/80">
              Nous partons de {settings.company.city}, entre Chambéry et Albertville. Ajoutez l’installation pour trouver le matériel prêt à l’emploi en
              arrivant, ou la présence d’un technicien pendant toute la soirée.
            </p>
            <Link to="/prestations" className="link mt-6 inline-flex items-center gap-1.5">
              Livraison et installation <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="panel overflow-hidden">
            <table className="w-full text-left text-[15px]">
              <caption className="sr-only">Tarifs de livraison et de reprise</caption>
              <thead className="bg-nuit text-[13px] text-creme">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Distance depuis {settings.company.city}</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Livraison et reprise</th>
                </tr>
              </thead>
              <tbody>
                {zones.map((z) => (
                  <tr key={z.id} className="border-t border-line align-top">
                    <td className="px-4 py-3">
                      <p className="font-semibold">{z.name}</p>
                      <p className="text-[13px] text-muted">{z.description}</p>
                    </td>
                    <td className="tabular px-4 py-3 text-right font-bold whitespace-nowrap">{eur(z.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="wrap mt-20 md:mt-28">
        <div className="flex flex-col items-start gap-6 rounded-[20px] bg-bordeaux px-6 py-10 text-creme md:flex-row md:items-center md:justify-between md:px-12">
          <div>
            <h2 className="display text-[36px] text-white md:text-[46px]">Une date en tête ?</h2>
            <p className="mt-2 max-w-lg text-creme/85">
              Réservez en ligne en quelques minutes, ou appelez-nous au{' '}
              <a href={phoneHref(phone)} className="font-semibold whitespace-nowrap text-or-3 underline decoration-or-3/40 underline-offset-[3px] hover:decoration-or-3">
                {phone}
              </a>
              .
            </p>
          </div>
          <DatesButton className="btn btn-gold">
            <CalendarCheck className="size-[18px]" strokeWidth={1.8} />
            Vérifier ma date
          </DatesButton>
        </div>
      </section>
    </>
  )
}
