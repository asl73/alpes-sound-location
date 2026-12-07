import { ArrowLeft, CreditCard, FileText, Phone, Printer } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { LinesTable, PaymentChoice, Timeline } from '../../components/booking'
import { useTitle } from '../../components/layout'
import { Empty, Field, Loading, Modal, Notice, PasswordInput, Pill, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { dateLong, dateShort, eur, phoneHref, plural, rangeLabel, timeOf, todayParis } from '../../lib/format'
import { FORMULAS, balanceDue, deliveryLabel, handoverLabel, isDirect, isExpired, statusView } from '../../lib/rules'
import { useAuth, useCatalog, useQuote, useToast } from '../../lib/store'
import type { Booking, Settings } from '../../lib/types'

function usePayment() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()
  const go = async (start: () => Promise<{ url: string }>) => {
    setBusy(true)
    setError(null)
    try {
      const { url } = await start()
      if (url.startsWith('/')) navigate(url)
      else window.location.assign(url)
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }
  return {
    pay: (id: string, full = false) => go(() => api.payDeposit(id, full)),
    payBalance: (id: string) => go(() => api.payBalance(id)),
    busy,
    error,
  }
}

const cautionOf = (b: Booking, settings: Settings) => b.caution_amount ?? settings.booking.caution_amount

/** Ce que le client doit faire ensuite, en une phrase, selon l'état de la réservation. */
function nextStep(b: Booking, settings: Settings, today: string): { text: ReactNode; pay?: 'deposit' | 'balance' } | null {
  const expired = isExpired(b, today)
  const direct = isDirect(b)
  switch (b.status) {
    case 'demande':
      return { text: <>Nous préparons votre devis : réponse {settings.booking.response_delay}.</> }
    case 'validee':
      if (expired)
        return direct
          ? { text: 'Délai de paiement dépassé : vous pouvez encore payer si le matériel est libre.', pay: 'deposit' }
          : { text: 'Devis expiré : appelez-nous pour le renouveler.' }
      return {
        text: (
          <>
            À régler {direct ? <>avant {timeOf(b.hold_until!)}</> : b.valid_until ? <>jusqu’au {dateShort(b.valid_until)} inclus</> : null} : acompte{' '}
            <strong>{eur(b.deposit_amount)}</strong> ou totalité <strong>{eur(b.total)}</strong>.
          </>
        ),
        pay: 'deposit',
      }
    case 'confirmee': {
      const due = balanceDue(b)
      if (due === 0) return { text: <>Tout est réglé. Le jour J : caution de {eur(cautionOf(b, settings))}.</> }
      return {
        text: (
          <>
            Reste <strong>{eur(due)}</strong> à régler, en ligne ou {handoverLabel(b.delivery_mode, b.start_date)}.
          </>
        ),
        pay: 'balance',
      }
    }
    case 'terminee':
      return { text: 'Location terminée. Merci !' }
    default:
      return null
  }
}

function ContactLine({ settings, children = 'Une question sur cette réservation ?' }: { settings: Settings; children?: ReactNode }) {
  const c = settings.company
  return (
    <p className="flex flex-wrap items-center gap-x-2 text-[15px]">
      <Phone className="size-4 text-or-ink" aria-hidden="true" />
      {children}{' '}
      <a href={phoneHref(c.phone)} className="link tabular whitespace-nowrap font-semibold">
        {c.phone}
      </a>
    </p>
  )
}

export function MyBookingsPage() {
  const { settings } = useCatalog()
  const { count } = useQuote()
  const [list, setList] = useState<Booking[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const today = todayParis()

  const load = useCallback(() => {
    setError(null)
    api.myBookings().then(setList).catch((e) => setError((e as Error).message))
  }, [])
  useEffect(load, [load])

  if (error)
    return (
      <Notice tone="bad" title="Vos réservations n’ont pas pu s’afficher" action={<button type="button" className="btn btn-outline btn-sm" onClick={load}>Réessayer</button>}>
        {error} Si le problème continue, appelez-nous au {settings.company.phone}.
      </Notice>
    )
  if (!list) return <Loading />
  if (!list.length)
    return (
      <Empty
        title="Aucune réservation pour l’instant"
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Link to="/devis" className="btn btn-primary">
              {count > 0 ? 'Terminer ma réservation' : 'Réserver en ligne'}
            </Link>
            <Link to="/contact?devis=1" className="btn btn-outline">
              Demander un devis
            </Link>
          </div>
        }
      >
        {count > 0
          ? `Votre sélection compte ${plural(count, 'article', 'articles')} : choisissez vos dates pour la réserver.`
          : 'Vos réservations et vos demandes de devis apparaîtront ici.'}
      </Empty>
    )

  return (
    <div className="space-y-4">
      {list.map((b) => {
        const v = statusView(b, today)
        const step = nextStep(b, settings, today)
        const names = b.items.filter((i) => i.kind === 'pack' || i.kind === 'product').map((i) => (i.quantity > 1 ? `${i.quantity} × ${i.name}` : i.name))
        const detail = `/espace-client/reservations/${b.id}`
        return (
          <article key={b.id} className="panel p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="tabular text-[13px] text-muted">{b.reference}</p>
                <h2 className="text-lg font-bold">{rangeLabel(b.start_date, b.end_date)}</h2>
                <p className="mt-1 text-[15px] text-muted">
                  {names.slice(0, 2).join(', ')}
                  {names.length > 2 && ` et ${plural(names.length - 2, 'autre article', 'autres articles')}`}
                  {b.total !== null && <span className="tabular"> · {eur(b.total)}</span>}
                </p>
              </div>
              <Pill tone={v.tone}>{v.client}</Pill>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              {step ? <p className="tabular max-w-[60ch] text-[15px]">{step.text}</p> : <span />}
              <div className="flex flex-wrap gap-2">
                <Link to={detail} className="btn btn-outline btn-sm">
                  Voir le détail<span className="sr-only"> de {b.reference}</span>
                </Link>
                {step?.pay && (
                  <Link to={detail} state={{ pay: true }} className="btn btn-primary btn-sm">
                    <CreditCard className="size-4" /> {step.pay === 'balance' ? 'Payer le solde' : 'Régler ma réservation'}
                  </Link>
                )}
              </div>
            </div>
          </article>
        )
      })}
    </div>
  )
}

export function MyBookingPage() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const { settings } = useCatalog()
  const toast = useToast()
  const [b, setB] = useState<Booking | null | undefined>(undefined)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [slow, setSlow] = useState(false)
  const [payFull, setPayFull] = useState(false)
  const payment = usePayment()
  const payRef = useRef<HTMLDivElement>(null)
  const today = todayParis()
  const paymentReturn = params.get('paiement')
  useTitle(b ? b.reference : 'Ma réservation')

  const load = useCallback(async () => {
    try {
      setB(await api.myBooking(id!))
    } catch {
      setB(null)
    }
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  // Après le retour de Stripe, la confirmation du paiement peut prendre quelques secondes :
  // la page se met à jour toute seule (pendant 3 minutes au plus).
  const waitingDeposit = paymentReturn === 'ok' && b?.status === 'validee'
  const waitingBalance = paymentReturn === 'solde' && !!b && b.status === 'confirmee' && !b.balance_paid_at && balanceDue(b) !== 0
  const confirming = waitingDeposit || waitingBalance
  useEffect(() => {
    if (!confirming) return
    let n = 0
    const t = setInterval(() => {
      n += 1
      if (n === 10) setSlow(true)
      if (n >= 60) clearInterval(t)
      void load()
    }, 3000)
    return () => clearInterval(t)
  }, [confirming, load])

  // Arrivée depuis « Régler ma réservation » ou « Payer le solde » de la liste : le bloc de paiement est montré tout de suite.
  const wantsPay = (location.state as { pay?: boolean } | null)?.pay === true
  const loaded = b !== undefined
  useEffect(() => {
    if (wantsPay && loaded) payRef.current?.scrollIntoView({ block: 'start' })
  }, [wantsPay, loaded])

  if (b === undefined) return <Loading />
  if (b === null)
    return (
      <Empty title="Réservation introuvable" action={<Link to="/espace-client" className="btn btn-outline">Mes réservations</Link>}>
        Ce lien ne correspond à aucune de vos réservations.
      </Empty>
    )

  const v = statusView(b, today)
  const expired = isExpired(b, today)
  const direct = isDirect(b)
  const refunds = (b.payments ?? []).filter((p) => p.status !== 'paid')
  const handover = handoverLabel(b.delivery_mode, b.start_date)
  const due = balanceDue(b)
  const caution = cautionOf(b, settings)
  const cautionLine = (
    <p className="mt-2 text-[15px]">
      Le jour J, prévoyez aussi la caution : <strong className="tabular">{eur(caution)}</strong> par {settings.booking.caution_method}.
    </p>
  )
  const payButton = (
    <div className="mt-4">
      <PaymentChoice
        total={b.total}
        deposit={b.deposit_amount}
        percent={settings.booking.deposit_percent}
        full={payFull}
        onChange={setPayFull}
        balanceWhen={`en ligne ou ${handover}`}
      />
      <button type="button" className="btn btn-primary mt-4" onClick={() => payment.pay(b.id, payFull)} aria-disabled={payment.busy || undefined}>
        {payment.busy ? <Spinner className="size-4" /> : <CreditCard className="size-4" />} Payer {eur(payFull ? b.total : b.deposit_amount)}
      </button>
    </div>
  )
  const payError = payment.error && (
    <div className="mt-3">
      <Notice tone="bad">{payment.error}</Notice>
    </div>
  )
  const canCancel = ['demande', 'validee'].includes(b.status) && !confirming
  const refusing = b.status === 'validee' && !direct
  const cancelWord = b.status === 'demande' ? 'demande' : refusing ? 'devis' : 'réservation'
  const hasDocument = b.total !== null && ['validee', 'confirmee', 'terminee'].includes(b.status)

  return (
    <div className="space-y-6">
      <Link to="/espace-client" className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Mes réservations
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="tabular text-muted">{b.reference}</p>
          <h1 className="display mt-1 text-[34px] md:text-[44px]">{rangeLabel(b.start_date, b.end_date)}</h1>
          <p className="text-muted">
            {FORMULAS[b.formula].label} · {direct ? 'réservation' : 'demande'} du {dateShort(b.created_at.slice(0, 10), true)}
          </p>
        </div>
        <Pill tone={v.tone}>{v.client}</Pill>
      </div>

      {paymentReturn === 'ok' && b.status === 'confirmee' && refunds.length === 0 && (
        <Notice tone="ok" title="Paiement reçu, merci !">
          <p>Votre réservation est confirmée. Un e-mail récapitulatif vous a été envoyé.</p>
          <p className="mt-2 font-semibold">Et maintenant ?</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            <li>Nous vous appelons {settings.booking.response_delay} pour fixer l’heure {b.delivery_mode === 'retrait' ? 'du retrait' : 'de la livraison'}.</li>
            {b.delivery_mode === 'retrait' && (
              <li>
                Retrait au {settings.company.address}, {settings.company.postal_code} {settings.company.city}.
              </li>
            )}
            <li>
              Prévoyez la caution de {eur(caution)} : {settings.booking.caution_method}.
            </li>
          </ul>
        </Notice>
      )}
      {confirming && (
        <Notice tone="info" title="Paiement en cours de confirmation…">
          <span role="status">
            {slow ? (
              <>
                La confirmation prend plus de temps que prévu. Si votre paiement a été accepté, vous recevrez un e-mail de confirmation :{' '}
                <strong>ne payez pas une seconde fois</strong>. En cas de doute, appelez-nous au {settings.company.phone}.
              </>
            ) : (
              'Cette page se met à jour automatiquement dans quelques secondes.'
            )}
          </span>
        </Notice>
      )}
      {refunds.map((p) => (
        <Notice key={p.id} tone="warn" title={p.status === 'rembourse' ? 'Paiement remboursé' : 'Paiement en cours de remboursement'}>
          Votre paiement de {eur(p.amount)} du {dateShort(p.created_at.slice(0, 10), true)} n’a pas pu être pris en compte
          {b.status === 'confirmee' || b.status === 'terminee' ? ' : cette somme avait déjà été réglée' : ''}.{' '}
          {p.status === 'rembourse'
            ? 'Il vous a été remboursé intégralement : le montant réapparaît sur votre compte sous 5 à 10 jours.'
            : 'Il vous sera remboursé intégralement dans les prochains jours.'}{' '}
          Pour trouver une autre solution, appelez-nous au {settings.company.phone}.
        </Notice>
      ))}
      {paymentReturn === 'annule' && (
        <Notice tone="warn" title="Paiement annulé" action={<button type="button" className="link" onClick={() => setParams({})}>Masquer</button>}>
          Aucun montant n’a été débité.{' '}
          {b.status === 'confirmee'
            ? 'Vous pouvez régler le solde quand vous le souhaitez.'
            : direct
              ? expired
                ? 'Vous pouvez réessayer tant que le matériel est disponible.'
                : `Le matériel reste réservé pour vous jusqu’à ${timeOf(b.hold_until!)}.`
              : 'Vous pouvez payer quand vous le souhaitez avant l’expiration du devis.'}
        </Notice>
      )}
      {paymentReturn === 'erreur' && b.status === 'validee' && (
        <Notice tone="warn" title="La page de paiement n’a pas pu s’ouvrir" action={<button type="button" className="link" onClick={() => setParams({})}>Masquer</button>}>
          Votre réservation est bien enregistrée : réglez-la avec le bouton ci-dessous.
        </Notice>
      )}

      <div className="panel p-5">
        <Timeline booking={b} expired={expired} />
      </div>

      {b.status === 'terminee' && /^https:\/\/\S+$/i.test(settings.company.review_url?.trim() ?? '') && (
        <Notice tone="info" title="Votre avis compte">
          Si votre événement s’est bien passé, un avis sur Google nous aide beaucoup à nous faire connaître.{' '}
          <a href={settings.company.review_url!.trim()} target="_blank" rel="noopener noreferrer" className="link font-semibold">
            Laisser un avis sur Google
          </a>
        </Notice>
      )}

      {b.status === 'demande' && (
        <Notice tone="info" title="Nous préparons votre devis">
          Nous vous envoyons le prix {settings.booking.response_delay}, par e-mail et ici. Vous réglerez ensuite en ligne l’acompte ou la totalité.
        </Notice>
      )}
      {b.status === 'validee' && !expired && !confirming && (
        <div ref={payRef} id="paiement" className="scroll-mt-24 rounded-[8px] border border-or/50 bg-warn-bg/60 p-5">
          <h2 className="text-lg font-bold">{direct ? 'Réglez votre réservation pour la confirmer' : 'Votre devis est prêt'}</h2>
          <p className="mt-1 text-[15px]">
            {direct ? (
              <>Le matériel vous est réservé jusqu’à {timeOf(b.hold_until!)}. Payez par carte sur la page sécurisée de Stripe : la réservation est confirmée aussitôt.</>
            ) : (
              <>
                Réglez l’acompte ou la totalité pour confirmer la réservation{b.valid_until ? <>, jusqu’au {dateLong(b.valid_until)} inclus</> : null}. Paiement par
                carte sur la page sécurisée de Stripe.
              </>
            )}
          </p>
          {cautionLine}
          {payError}
          {payButton}
        </div>
      )}
      {expired && direct && !confirming && (
        <div ref={payRef} id="paiement" className="scroll-mt-24 rounded-[8px] border border-line bg-white p-5">
          <h2 className="text-lg font-bold">Paiement non finalisé</h2>
          <p className="mt-1 text-[15px] text-ink/85">
            Le délai de paiement est dépassé : le matériel n’est plus bloqué pour vous. S’il est toujours disponible, vous pouvez payer maintenant.
          </p>
          {payError}
          {payButton}
        </div>
      )}
      {expired && !direct && !confirming && (
        <Notice tone="warn" title="Ce devis a expiré">
          La date n’est plus bloquée. Appelez-nous au {settings.company.phone} ou <Link to="/contact" className="link">écrivez-nous</Link> pour le renouveler.
        </Notice>
      )}
      {b.status === 'confirmee' && !confirming && (
        <div ref={payRef} id="paiement" className={`scroll-mt-24 rounded-[8px] border p-5 ${due === 0 ? 'border-ok/40 bg-ok-bg' : 'border-or/50 bg-warn-bg/60'}`}>
          {due === 0 ? (
            <>
              <h2 className="text-lg font-bold">Location entièrement réglée</h2>
              <p className="mt-1 text-[15px]" role={paymentReturn === 'solde' ? 'status' : undefined}>
                {paymentReturn === 'solde' ? 'Solde reçu, merci ! Rien d’autre à payer.' : 'Rien d’autre à payer.'}
              </p>
            </>
          ) : (
            <>
              <h2 className="text-lg font-bold">
                Reste à régler : <span className="tabular">{eur(due)}</span>
              </h2>
              <p className="mt-1 text-[15px]">
                Acompte de {eur(b.deposit_paid_amount)} reçu, la réservation est confirmée. Le solde se règle par carte ici, quand vous voulez, ou {handover}.
              </p>
              {payError}
              <button type="button" className="btn btn-primary mt-4" onClick={() => payment.payBalance(b.id)} aria-disabled={payment.busy || undefined}>
                {payment.busy ? <Spinner className="size-4" /> : <CreditCard className="size-4" />} Payer le solde, {eur(due)}
              </button>
            </>
          )}
          {cautionLine}
        </div>
      )}
      {b.status === 'refusee' && (
        <Notice tone="bad" title="Nous ne pouvons pas assurer cette demande">
          {b.client_note || 'Le matériel n’est pas disponible à ces dates. Contactez-nous pour trouver une autre solution.'}
        </Notice>
      )}
      {b.client_note && b.status !== 'refusee' && (
        <div className="panel p-5">
          <p className="text-[13px] font-semibold text-or-ink">Message d’Alpes & Sound Location</p>
          <p className="mt-1 whitespace-pre-line">{b.client_note}</p>
        </div>
      )}

      <ContactLine settings={settings} />

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Détail</h2>
          {hasDocument && (
            <Link to={`/espace-client/reservations/${b.id}/document`} className="btn btn-outline btn-sm">
              <FileText className="size-4" /> {b.status === 'validee' ? 'Devis en PDF' : 'Récapitulatif en PDF'}
            </Link>
          )}
        </div>
        <LinesTable items={b.items} total={b.total} deposit={due === 0 ? null : b.deposit_amount} depositPercent={settings.booking.deposit_percent} />
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="panel p-5 text-[15px]">
          <h2 className="font-bold">Logistique</h2>
          <p className="mt-1">{deliveryLabel(b.delivery_mode, settings)}</p>
          {b.address && <p className="text-muted">{b.address}</p>}
          {b.technician_evenings > 0 && <p className="mt-1">Présence technique : {plural(b.technician_evenings, 'soirée', 'soirées')}</p>}
        </div>
        <div className="panel p-5 text-[15px]">
          <h2 className="font-bold">Événement</h2>
          <p className="mt-1">{[b.event_type, b.guests && `${b.guests} invités`, b.venue].filter(Boolean).join(', ') || 'Non précisé'}</p>
          {b.message && <p className="mt-2 whitespace-pre-line text-muted">« {b.message} »</p>}
        </div>
      </section>

      {canCancel && (
        <div className="border-t border-line pt-6">
          <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirmCancel(true)}>
            {refusing ? 'Refuser ce devis' : `Annuler cette ${cancelWord}`}
          </button>
        </div>
      )}

      <Modal
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        title={refusing ? 'Refuser ce devis ?' : `Annuler la ${cancelWord} ?`}
        footer={
          <div className="mb-1 flex flex-wrap justify-end gap-2">
            <button type="button" className="btn btn-outline" onClick={() => setConfirmCancel(false)}>
              Garder {cancelWord === 'devis' ? 'ce devis' : `ma ${cancelWord}`}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              aria-disabled={cancelling || undefined}
              onClick={async () => {
                if (cancelling) return
                setCancelling(true)
                try {
                  await api.cancelBooking(b.id)
                  toast(refusing ? 'Devis refusé' : b.status === 'demande' ? 'Demande annulée' : 'Réservation annulée')
                  setConfirmCancel(false)
                  await load()
                } catch (e) {
                  toast((e as Error).message, 'bad')
                } finally {
                  setCancelling(false)
                }
              }}
            >
              {cancelling && <Spinner className="size-4" />} {refusing ? 'Refuser le devis' : 'Confirmer l’annulation'}
            </button>
          </div>
        }
      >
        <p>
          {refusing ? `Le devis ${b.reference} sera refusé et la date libérée.` : `${b.reference} sera annulée.`} Rien n’ayant été payé, c’est gratuit. Cette action
          est définitive.
        </p>
      </Modal>
    </div>
  )
}

/** Devis ou récapitulatif d'une réservation, à imprimer ou enregistrer en PDF depuis le navigateur. */
export function BookingDocumentPage() {
  const { id } = useParams()
  const { settings } = useCatalog()
  const { user } = useAuth()
  const [b, setB] = useState<Booking | null | undefined>(undefined)
  useEffect(() => {
    api.myBooking(id!).then(setB).catch(() => setB(null))
  }, [id])
  const isQuote = b?.status === 'validee'
  useTitle(b ? `${isQuote ? 'Devis' : 'Récapitulatif'} ${b.reference}` : 'Document')

  if (b === undefined) return <Loading />
  if (b === null || b.total === null || !['validee', 'confirmee', 'terminee'].includes(b.status))
    return (
      <Empty title="Document indisponible" action={<Link to="/espace-client" className="btn btn-outline">Mes réservations</Link>}>
        Le document est disponible une fois le prix fixé.
      </Empty>
    )
  const c = settings.company
  const due = balanceDue(b)
  const paidRows: [string, string][] = isQuote
    ? [
        [`Acompte (${settings.booking.deposit_percent} %) pour confirmer`, eur(b.deposit_amount)],
        ['Solde', `${eur(b.total - (b.deposit_amount ?? 0))}, en ligne ou ${handoverLabel(b.delivery_mode, b.start_date)}`],
      ]
    : [
        ['Déjà réglé', eur(due === 0 ? b.total : b.deposit_paid_amount)],
        ['Reste à régler', due === 0 ? '0 €, tout est réglé' : `${eur(due)}, en ligne ou ${handoverLabel(b.delivery_mode, b.start_date)}`],
      ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to={`/espace-client/reservations/${b.id}`} className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-muted hover:text-ink">
          <ArrowLeft className="size-4" /> Retour à la réservation
        </Link>
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          <Printer className="size-4" /> Imprimer ou enregistrer en PDF
        </button>
      </div>
      <p className="text-[14px] text-muted print:hidden">Dans la fenêtre d’impression, choisissez « Enregistrer au format PDF » comme imprimante.</p>

      <article id="document" className="panel space-y-6 p-6 text-[14px] md:p-10">
        <header className="flex flex-wrap justify-between gap-6">
          <div>
            <p className="display text-[22px]">{c.name}</p>
            <p className="mt-1 text-muted">
              {c.owner} · {c.status}
              <br />
              {c.address}, {c.postal_code} {c.city}
              <br />
              {c.phone} · {c.email}
              <br />
              SIRET {c.siret} · {c.vat_note}
            </p>
          </div>
          <div className="text-right">
            <h1 className="text-2xl font-bold">{isQuote ? 'Devis' : 'Récapitulatif de réservation'}</h1>
            <p className="tabular mt-1">N° {b.reference}</p>
            <p className="text-muted">Édité le {dateLong(todayParis())}</p>
            {isQuote && b.valid_until && <p className="text-muted">Valable jusqu’au {dateLong(b.valid_until)} inclus</p>}
          </div>
        </header>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <h2 className="font-bold">Client</h2>
            <p className="mt-1">
              {b.client_name}
              {user?.company && (
                <>
                  <br />
                  {user.company}
                </>
              )}
              <br />
              {b.client_email}
              {b.client_phone && <> · {b.client_phone}</>}
            </p>
          </div>
          <div>
            <h2 className="font-bold">Location</h2>
            <p className="mt-1">
              {rangeLabel(b.start_date, b.end_date)} ({FORMULAS[b.formula].label.toLowerCase()})
              <br />
              {deliveryLabel(b.delivery_mode, settings)}
              {b.address && (
                <>
                  <br />
                  {b.address}
                </>
              )}
            </p>
          </div>
        </div>

        <LinesTable items={b.items} total={b.total} deposit={null} depositPercent={settings.booking.deposit_percent} />

        <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-[auto_1fr]">
          {paidRows.map(([k, val]) => (
            <div key={k} className="contents">
              <dt className="font-semibold">{k}</dt>
              <dd className="tabular">{val}</dd>
            </div>
          ))}
          <dt className="font-semibold">Caution le jour J</dt>
          <dd className="tabular">
            {eur(cautionOf(b, settings))}, par {settings.booking.caution_method}
          </dd>
        </dl>

        <p className="text-muted">
          Conditions de location : {window.location.host}/cgv
          {b.terms_accepted_at && b.terms_version ? <>, version du {dateLong(b.terms_version)}, acceptées le {dateLong(b.terms_accepted_at.slice(0, 10))}</> : null}.{' '}
          {isQuote ? 'La réservation est confirmée au paiement de l’acompte ou de la totalité.' : ''}
        </p>
      </article>
    </div>
  )
}

export function ProfilePage() {
  useTitle('Mon profil')
  const { user, refresh } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState({ full_name: user?.full_name ?? '', phone: user?.phone ?? '', company: user?.company ?? '', address: user?.address ?? '' })
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState<'profile' | 'password' | null>(null)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setProfileError(null)
    if (!form.full_name.trim()) {
      setProfileError('Indiquez votre nom.')
      return document.getElementById('p-name')?.focus()
    }
    setBusy('profile')
    try {
      await api.updateProfile(form)
      await refresh()
      toast('Profil enregistré')
    } catch (err) {
      setProfileError((err as Error).message)
    } finally {
      setBusy(null)
    }
  }
  const savePassword = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setPasswordError(null)
    if (password.length < 8) {
      setPasswordError('Le mot de passe doit faire au moins 8 caractères.')
      return document.getElementById('p-pass')?.focus()
    }
    setBusy('password')
    try {
      await api.updatePassword(password)
      setPassword('')
      toast('Mot de passe modifié')
    } catch (err) {
      setPasswordError((err as Error).message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <form onSubmit={saveProfile} className="panel grid content-start gap-4 p-5 md:p-6" noValidate>
        <h2 className="text-lg font-bold">Mes coordonnées</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom et prénom" htmlFor="p-name" error={profileError === 'Indiquez votre nom.' ? profileError : null}>
            <input id="p-name" className="input" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} autoComplete="name" />
          </Field>
          <Field label="Téléphone" htmlFor="p-phone">
            <input id="p-phone" className="input" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} autoComplete="tel" />
          </Field>
          <Field label="Société ou association" htmlFor="p-company" optional>
            <input id="p-company" className="input" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} autoComplete="organization" />
          </Field>
          <Field label="E-mail" htmlFor="p-email" hint="Pour le changer, appelez-nous.">
            <input id="p-email" className="input" value={user?.email ?? ''} disabled />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Adresse" htmlFor="p-address" optional>
              <input id="p-address" className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} autoComplete="street-address" />
            </Field>
          </div>
        </div>
        {profileError && profileError !== 'Indiquez votre nom.' && <Notice tone="bad">{profileError}</Notice>}
        <div>
          <button type="submit" className="btn btn-primary" aria-disabled={busy !== null || undefined}>
            {busy === 'profile' && <Spinner className="size-4" />} Enregistrer
          </button>
        </div>
      </form>
      <form onSubmit={savePassword} className="panel grid content-start gap-4 p-5 md:p-6" noValidate>
        <h2 className="text-lg font-bold">Mot de passe</h2>
        <Field label="Nouveau mot de passe" htmlFor="p-pass" hint={passwordError ? undefined : '8 caractères minimum'} error={passwordError}>
          <PasswordInput id="p-pass" value={password} onChange={setPassword} autoComplete="new-password" />
        </Field>
        <div>
          <button type="submit" className="btn btn-outline" aria-disabled={busy !== null || undefined}>
            {busy === 'password' && <Spinner className="size-4" />} Modifier le mot de passe
          </button>
        </div>
      </form>
    </div>
  )
}

/** Remplace la page de paiement Stripe dans l'aperçu de démonstration. */
export function DemoPaymentPage() {
  useTitle('Paiement simulé')
  const { id } = useParams()
  const [params] = useSearchParams()
  const full = params.get('totalite') === '1'
  const balance = params.get('solde') === '1'
  const navigate = useNavigate()
  const [b, setB] = useState<Booking | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    api.myBooking(id!).then(setB).catch(() => setB(null))
  }, [id])
  if (!api.demo) return null
  const demo = api.demo
  return (
    <div className="wrap max-w-lg py-16">
      <div className="panel p-6">
        <p className="kicker">Mode démonstration</p>
        <h1 className="mt-1 text-2xl font-bold">Paiement simulé</h1>
        <p className="mt-2 text-[15px] text-muted">
          Sur le vrai site, le client est redirigé ici vers la page de paiement sécurisée de Stripe pour payer par carte. Dans cet aperçu, aucun paiement
          n’est effectué.
        </p>
        {b && (
          <dl className="mt-5 divide-y divide-line rounded-[6px] border border-line text-[15px]">
            <div className="flex justify-between px-4 py-2.5">
              <dt className="text-muted">Réservation</dt>
              <dd className="tabular font-semibold">{b.reference}</dd>
            </div>
            <div className="flex justify-between px-4 py-2.5">
              <dt className="text-muted">{balance ? 'Solde' : full ? 'Totalité' : 'Acompte'}</dt>
              <dd className="tabular font-bold">{eur(balance ? balanceDue(b) : full ? b.total : b.deposit_amount)}</dd>
            </div>
          </dl>
        )}
        {error && (
          <div className="mt-4">
            <Notice tone="bad">{error}</Notice>
          </div>
        )}
        <div className="mt-6 flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || !b}
            onClick={async () => {
              setBusy(true)
              try {
                if (balance) await demo.completeBalance(id!)
                else await demo.completePayment(id!, full)
                navigate(`/espace-client/reservations/${id}?paiement=${balance ? 'solde' : 'ok'}`, { replace: true })
              } catch (e) {
                setError((e as Error).message)
                setBusy(false)
              }
            }}
          >
            {busy && <Spinner className="size-4" />} Simuler le paiement
          </button>
          <button type="button" className="btn btn-outline" onClick={() => navigate(`/espace-client/reservations/${id}?paiement=annule`, { replace: true })}>
            Annuler
          </button>
        </div>
      </div>
    </div>
  )
}
