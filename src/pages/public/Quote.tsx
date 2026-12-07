import { ArrowLeft, ArrowRight, CircleCheck, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { PaymentChoice } from '../../components/booking'
import { AddControl, DatesEditor, PackContents } from '../../components/catalog'
import { CommunePrice } from '../../components/commune'
import { useTitle } from '../../components/layout'
import { useMeta } from '../../components/seo'
import { Field, Notice, ProductVisual, QtyStepper, Spinner, Toggle } from '../../components/ui'
import { api } from '../../lib/api'
import { dateLong, eur, phoneHref, plural, rangeLabel, todayParis } from '../../lib/format'
import { PAGES } from '../../lib/seo'
import { DELIVERY_HELP, EVENT_TYPES, FORMULAS, HOLD_MINUTES, customDiscount, deliveryLabel, isDirect, isExpired, packStock, unitPrice } from '../../lib/rules'
import { useAuth, useCatalog, useQuote } from '../../lib/store'
import type { DeliveryMode } from '../../lib/types'

const STEPS = ['Dates', 'Matériel', 'Livraison', 'Événement', 'Réservation'] as const

/** Mémorisé le temps de la visite : une réservation à moitié faite ne se perd pas en changeant de page. */
function useSessionState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = sessionStorage.getItem(key)
      return raw ? (JSON.parse(raw) as T) : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(value))
    } catch {
      // stockage refusé : tant pis
    }
  }, [key, value])
  return [value, setValue] as const
}

/** Total à afficher : tant que la distance n'est pas choisie, on garde le sous-total plutôt qu'un « Sur devis » trompeur. */
function shownTotal(q: ReturnType<typeof useQuote>) {
  const pendingZone = q.state.delivery_mode !== 'retrait' && !q.state.zone_id
  if (!pendingZone || q.quote.total !== null) return { total: q.quote.total, pendingZone: false }
  const rest = q.quote.items.filter((it) => it.kind !== 'livraison')
  const total = rest.some((it) => it.unit_price === null) ? null : rest.reduce((sum, it) => sum + (it.unit_price ?? 0) * it.quantity, 0)
  return { total, pendingZone: true }
}

export default function QuotePage() {
  useMeta(PAGES['/devis'])
  const catalog = useCatalog()
  const q = useQuote()
  const { user, refresh } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const s = q.state
  const b = catalog.settings.booking
  const c = catalog.settings.company

  // Étapes réellement vues : on ne coche pas « Livraison » ni « Événement » sans que le client y soit passé
  const [visited, setVisited] = useSessionState<number[]>('asl-etapes-vues', [1])
  const datesOk = !!s.start && !!q.end && !q.datesError
  const materialOk = s.lines.length > 0 && q.shortages.length === 0
  const addressOk = s.address.trim().length >= 8
  const logisticsOk = (s.delivery_mode === 'retrait' || (!!s.zone_id && addressOk)) && visited.includes(3)
  const done = [datesOk, materialOk, logisticsOk, visited.includes(4)]
  const maxStep = done.findIndex((d) => !d) === -1 ? 5 : done.findIndex((d) => !d) + 1
  const requested = Number(params.get('etape') ?? (s.lines.length && datesOk ? 2 : 1))
  const step = Math.min(Math.max(requested, 1), maxStep)
  // Tous les prix sont connus : le client réserve et paie l'acompte tout de suite. Sinon, demande de devis.
  const direct = q.quote.quoteReasons.length === 0

  useEffect(() => {
    if (!visited.includes(step)) setVisited((v) => [...v, step])
  }, [step, visited, setVisited])

  // Changement d'étape : on remonte, et le lecteur d'écran entend « Étape 3 sur 5 : Livraison »
  const announceRef = useRef<HTMLParagraphElement>(null)
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    announceRef.current?.focus({ preventScroll: true })
  }, [step])

  const [tried, setTried] = useState(0)
  const go = (n: number) => {
    setTried(0)
    setParams({ etape: String(n) })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const next = () => {
    if (step === 5) return send()
    if (!done[step - 1] && !(step === 3 && (s.delivery_mode === 'retrait' || (!!s.zone_id && addressOk)))) {
      setTried(step)
      // Le premier champ à compléter vient à l'écran
      const target = step === 3 ? (!s.zone_id && s.delivery_mode !== 'retrait' ? 'q-zones' : 'q-address') : 'q-bloque'
      setTimeout(() => {
        const el = document.getElementById(target)
        el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
        el?.focus({ preventScroll: true })
      }, 0)
      return
    }
    if (step === 3 && !visited.includes(3)) setVisited((v) => [...v, 3])
    go(step + 1)
  }

  // Envoi
  const [authMode, setAuthMode] = useState<'signup' | 'login'>('signup')
  const [contact, setContact] = useState({ full_name: user?.full_name ?? '', phone: user?.phone ?? '', email: '', password: '' })
  const [accept, setAccept] = useSessionState('asl-conditions', false)
  // Paiement de l'acompte (par défaut) ou de la totalité
  const [payFull, setPayFull] = useSessionState('asl-totalite', false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<{ text: string; field: string } | null>(null)
  const [confirmMail, setConfirmMail] = useState(false)

  // Réservation créée mais pas encore payée (retour arrière depuis la page de paiement) : on la propose
  const [pending, setPending] = useState<{ id: string; reference: string } | null>(null)
  useEffect(() => {
    if (!user || s.lines.length > 0) return
    let alive = true
    api
      .myBookings()
      .then((list) => {
        const p = list.find((x) => x.status === 'validee' && isDirect(x) && !isExpired(x, todayParis()))
        if (alive && p) setPending({ id: p.id, reference: p.reference })
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [user, s.lines.length])

  useEffect(() => {
    if (user) setContact((ct) => ({ ...ct, full_name: ct.full_name || user.full_name, phone: ct.phone || user.phone }))
  }, [user])

  const fail = (text: string, field: string) => {
    setError({ text, field })
    setTimeout(() => {
      const el = document.getElementById(field)
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      el?.focus({ preventScroll: true })
    }, 0)
  }

  const send = async () => {
    setError(null)
    if (!user || authMode === 'signup') {
      if (!contact.full_name.trim()) return fail('Indiquez votre nom et prénom.', 'q-name')
      if (contact.phone.replace(/\D/g, '').length < 9) return fail('Indiquez un numéro de téléphone pour que nous puissions vous joindre.', 'q-phone')
    }
    if (!user) {
      if (!/^\S+@\S+\.\S+$/.test(contact.email)) return fail('Adresse e-mail incomplète : par exemple nom@gmail.com.', 'q-email')
      if (authMode === 'signup' && contact.password.length < 8) return fail('Choisissez un mot de passe d’au moins 8 caractères.', 'q-password')
      if (authMode === 'login' && !contact.password) return fail('Indiquez votre mot de passe.', 'q-password')
    }
    if (!accept) return fail(direct ? 'Cochez la case pour accepter les conditions de location.' : 'Cochez la case pour accepter les conditions de location.', 'q-accept')
    setSending(true)
    try {
      if (!user) {
        if (authMode === 'signup') {
          try {
            const r = await api.signUp({ email: contact.email, password: contact.password, full_name: contact.full_name, phone: contact.phone })
            if (r.needsConfirmation) {
              setConfirmMail(true)
              return
            }
          } catch (e) {
            // Compte déjà existant : on bascule sur la connexion en gardant l'adresse
            if (/existe|already|registered/i.test((e as Error).message)) {
              setAuthMode('login')
              setContact((ct) => ({ ...ct, password: '' }))
              return fail('Un compte existe déjà avec cette adresse : entrez simplement votre mot de passe.', 'q-password')
            }
            throw e
          }
        } else {
          await api.signIn(contact.email, contact.password)
        }
        await refresh()
      }
      const res = await api.createBooking({
        formula: s.formula,
        start_date: s.start!,
        end_date: q.end!,
        lines: s.lines,
        delivery_mode: s.delivery_mode,
        zone_id: s.delivery_mode === 'retrait' ? null : s.zone_id,
        address: s.delivery_mode === 'retrait' ? '' : s.address.trim(),
        technician_evenings: s.technician_evenings,
        event_type: s.event_type,
        guests: s.guests ? Number(s.guests) : null,
        venue: s.venue.trim(),
        message: s.message.trim(),
        contact: { full_name: contact.full_name.trim() || user?.full_name || '', phone: contact.phone.trim() || user?.phone || '' },
      })
      q.clear()
      q.update({ start: null, customEnd: null, message: '', venue: '', guests: '', event_type: '', address: '', technician_evenings: 0 })
      setVisited([1])
      setAccept(false)
      if (res.status === 'validee') {
        // Réservation directe : direction la page de paiement (acompte ou totalité)
        try {
          const { url } = await api.payDeposit(res.id, payFull)
          if (url.startsWith('/')) navigate(url)
          else window.location.assign(url)
        } catch {
          navigate(`/espace-client/reservations/${res.id}?paiement=erreur`)
        }
        return
      }
      navigate(`/devis/envoye/${res.id}?ref=${encodeURIComponent(res.reference)}`)
    } catch (e) {
      fail(`${(e as Error).message} Vous pouvez aussi nous appeler au ${c.phone}.`, 'q-envoi')
    } finally {
      setSending(false)
    }
  }

  const payNow = payFull ? q.quote.total : q.quote.deposit
  const sendLabel = direct ? `Réserver et payer ${eur(payNow)}` : 'Envoyer ma demande'
  const nextLabel = step === 5 ? sendLabel : `Continuer : ${STEPS[step].toLowerCase()}`
  const blocked = tried === step && step < 5 ? blockReason(step, q, s, addressOk) : ''
  const { total: barTotal, pendingZone } = shownTotal(q)
  const handover = s.start ? `${s.delivery_mode === 'retrait' ? 'au retrait' : 'à la livraison'}, ${dateLong(s.start)}` : undefined

  return (
    <div className="pb-32 lg:pb-0">
      <div className="bg-nuit text-creme">
        <div className="wrap pt-8 pb-6">
          <h1 className="display text-[42px] md:text-[56px]">Ma sélection</h1>
          {/* Sur téléphone, un repère simple plutôt que cinq pastilles qui débordent */}
          <div className="mt-4 sm:hidden">
            <p className="text-[15px] font-semibold">
              Étape {step} sur 5 · {STEPS[step - 1]}
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-nuit-3" aria-hidden="true">
              <div className="h-full rounded-full bg-or transition-[width] duration-300" style={{ width: `${(step / 5) * 100}%` }} />
            </div>
          </div>
          <ol className="mt-5 hidden flex-wrap gap-2 sm:flex" aria-label="Étapes">
            {STEPS.map((label, i) => {
              const n = i + 1
              const reachable = n <= maxStep
              const current = n === step
              const finished = n < 5 && done[i] && !current
              return (
                <li key={label} className="shrink-0">
                  <button
                    type="button"
                    disabled={!reachable}
                    onClick={() => go(n)}
                    aria-current={current ? 'step' : undefined}
                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[14px] font-semibold transition-colors ${
                      current ? 'border-or bg-or text-nuit' : reachable ? 'border-nuit-3 text-creme hover:border-or-2' : 'border-nuit-3 text-creme/40'
                    }`}
                  >
                    <span className="tabular">{n}</span>
                    {label}
                    {finished && (
                      <>
                        <CircleCheck className="size-4 text-or-2" aria-hidden="true" />
                        <span className="sr-only"> (terminée)</span>
                      </>
                    )}
                  </button>
                </li>
              )
            })}
          </ol>
        </div>
      </div>

      <div className="wrap mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <p ref={announceRef} tabIndex={-1} className="sr-only" aria-live="polite">
            Étape {step} sur 5 : {STEPS[step - 1]}
          </p>
          {pending && s.lines.length === 0 && (
            <div className="mb-6">
              <Notice tone="warn" title="Une réservation attend votre paiement">
                La réservation <strong className="tabular">{pending.reference}</strong> n’est pas encore réglée.{' '}
                <Link to={`/espace-client/reservations/${pending.id}`} className="link">
                  La régler maintenant
                </Link>
                .
              </Notice>
            </div>
          )}
          {step === 1 && (
            <StepCard title="Quand avez-vous besoin du matériel ?">
              <DatesEditor />
            </StepCard>
          )}
          {step === 2 && <MaterialStep />}
          {step === 3 && <LogisticsStep showErrors={tried === 3} addressOk={addressOk} />}
          {step === 4 && <EventStep />}
          {step === 5 && (
            <StepCard title={direct ? 'Vérifiez et réservez' : 'Vérifiez et envoyez votre demande'}>
              <Recap go={go} />
              <div className="mt-8 border-t border-line pt-6">
                <h3 className="text-lg font-bold">Vos coordonnées</h3>
                {user ? (
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <Field label="Nom et prénom" htmlFor="q-name" error={error?.field === 'q-name' ? error.text : null}>
                      <input id="q-name" className="input" value={contact.full_name} onChange={(e) => setContact({ ...contact, full_name: e.target.value })} autoComplete="name" />
                    </Field>
                    <Field label="Téléphone" htmlFor="q-phone" error={error?.field === 'q-phone' ? error.text : null}>
                      <input id="q-phone" className="input" type="tel" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} autoComplete="tel" />
                    </Field>
                    <p className="text-[14px] text-muted sm:col-span-2">
                      {direct ? 'La confirmation arrivera' : 'Notre réponse arrivera'} sur <strong className="text-ink">{user.email}</strong> et dans votre espace client.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4">
                    <div className="inline-flex rounded-[6px] border border-line-2 bg-paper p-1" role="group" aria-label="Compte">
                      {(['signup', 'login'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          aria-pressed={authMode === m}
                          onClick={() => setAuthMode(m)}
                          className={`min-h-10 rounded-[4px] px-3 text-[14px] font-semibold ${authMode === m ? 'bg-white text-ink shadow-sm' : 'text-muted'}`}
                        >
                          {m === 'signup' ? 'Créer mon compte' : 'J’ai déjà un compte'}
                        </button>
                      ))}
                    </div>
                    <p className="mt-3 text-[14px] text-muted">Votre compte vous permet de payer en ligne et de retrouver votre réservation.</p>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      {authMode === 'signup' && (
                        <>
                          <Field label="Nom et prénom" htmlFor="q-name" error={error?.field === 'q-name' ? error.text : null}>
                            <input id="q-name" className="input" value={contact.full_name} onChange={(e) => setContact({ ...contact, full_name: e.target.value })} autoComplete="name" />
                          </Field>
                          <Field label="Téléphone" htmlFor="q-phone" error={error?.field === 'q-phone' ? error.text : null}>
                            <input id="q-phone" className="input" type="tel" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} autoComplete="tel" />
                          </Field>
                        </>
                      )}
                      <Field label="E-mail" htmlFor="q-email" error={error?.field === 'q-email' ? error.text : null}>
                        <input id="q-email" className="input" type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} autoComplete="email" />
                      </Field>
                      <Field
                        label="Mot de passe"
                        htmlFor="q-password"
                        error={error?.field === 'q-password' ? error.text : null}
                        hint={authMode === 'signup' ? '8 caractères minimum' : undefined}
                      >
                        <input
                          id="q-password"
                          className="input"
                          type="password"
                          value={contact.password}
                          onChange={(e) => setContact({ ...contact, password: e.target.value })}
                          autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                        />
                      </Field>
                    </div>
                    {authMode === 'login' && (
                      <Link to="/mot-de-passe-oublie" className="link mt-2 inline-block text-[14px] font-normal">
                        Mot de passe oublié
                      </Link>
                    )}
                  </div>
                )}

                {direct ? (
                  <div className="mt-8">
                    <PaymentChoice total={q.quote.total} deposit={q.quote.deposit} percent={b.deposit_percent} full={payFull} onChange={setPayFull} balanceWhen={handover} />
                    <p className="mt-3 text-[14px] text-muted">
                      Paiement par carte sur la page sécurisée de Stripe : la réservation est confirmée aussitôt. Le matériel vous est réservé pendant{' '}
                      {HOLD_MINUTES === 60 ? 'une heure' : `${HOLD_MINUTES} minutes`}, le temps du paiement.
                    </p>
                  </div>
                ) : (
                  <div className="mt-6">
                    <Notice tone="info" title="Demande de devis">
                      Votre demande comprend {q.quote.quoteReasons.join(', ')} : nous confirmons la disponibilité et le prix {b.response_delay}. Rien à payer d’ici
                      là : vous réglerez ensuite l’acompte ou la totalité en ligne.
                    </Notice>
                  </div>
                )}

                <div className="mt-6 rounded-[8px] bg-creme p-4 text-[15px]">
                  <p className="font-bold">Bon à savoir {direct ? 'avant de payer' : 'avant d’envoyer'}</p>
                  <ul className="mt-2 space-y-1.5 text-ink/85">
                    <li>{b.cancellation_early}</li>
                    <li>{b.cancellation_late}</li>
                    <li>
                      Caution de {eur(q.quote.caution)} par {b.caution_method}, à remettre {s.delivery_mode === 'retrait' ? 'au retrait' : 'à la livraison'}.
                    </li>
                    {direct && <li>Le solde se règle par carte depuis votre espace client, ou au plus tard le jour de la remise du matériel.</li>}
                  </ul>
                  <p className="mt-3 text-[14px] text-muted">
                    Mairie, association ou entreprise qui règle par virement ou chèque ?{' '}
                    <Link to="/contact?devis=1&depuis=reservation" className="link">
                      Envoyez-nous cette réservation en demande de devis
                    </Link>
                    .
                  </p>
                </div>

                <label className="mt-6 flex items-start gap-3 text-[15px]">
                  <input
                    id="q-accept"
                    type="checkbox"
                    className="mt-1 size-5 shrink-0 accent-bordeaux"
                    checked={accept}
                    onChange={(e) => {
                      setAccept(e.target.checked)
                      if (error?.field === 'q-accept') setError(null)
                    }}
                    aria-invalid={error?.field === 'q-accept' ? true : undefined}
                    aria-describedby={error?.field === 'q-accept' ? 'q-accept-aide' : undefined}
                  />
                  <span>
                    J’accepte les{' '}
                    <Link to="/cgv" className="link" target={__DEMO__ ? undefined : '_blank'}>
                      conditions de location
                    </Link>
                    {direct
                      ? ` : ${payFull ? 'totalité' : `acompte de ${b.deposit_percent} %`} payé maintenant, caution de ${eur(q.quote.caution)}.`
                      : ` : acompte ou totalité à régler une fois le devis accepté, caution de ${eur(q.quote.caution)}.`}
                  </span>
                </label>
                {error?.field === 'q-accept' && (
                  <p id="q-accept-aide" className="mt-1.5 text-[14px] font-medium text-bad" role="alert">
                    {error.text}
                  </p>
                )}
                {confirmMail && (
                  <div className="mt-5">
                    <Notice tone="info" title="Confirmez votre adresse e-mail">
                      Nous venons de vous envoyer un lien. Cliquez dessus, revenez sur cette page et choisissez « J’ai déjà un compte » : votre réservation est gardée en
                      mémoire.
                    </Notice>
                  </div>
                )}
                {error?.field === 'q-envoi' && (
                  <div className="mt-5" id="q-envoi" tabIndex={-1}>
                    <Notice tone="bad">{error.text}</Notice>
                  </div>
                )}
              </div>
            </StepCard>
          )}

          <div className="mt-6 hidden items-center justify-between gap-3 lg:flex">
            {step > 1 ? (
              <button type="button" className="btn btn-outline" onClick={() => go(step - 1)}>
                <ArrowLeft className="size-4" /> Retour
              </button>
            ) : (
              <span />
            )}
            <button type="button" className="btn btn-primary" disabled={sending} onClick={next}>
              {sending && <Spinner className="size-4" />}
              {nextLabel} {step < 5 && <ArrowRight className="size-4" />}
            </button>
          </div>
          {blocked && step !== 3 && (
            <p id="q-bloque" tabIndex={-1} className="mt-3 text-[15px] font-medium text-bad lg:text-right" role="alert">
              {blocked}
            </p>
          )}
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-[92px]">
            <Summary />
          </div>
        </aside>
      </div>

      <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pt-3 shadow-[0_-8px_24px_rgb(42_14_26/0.08)] lg:hidden">
        <div className="wrap">
          <div className="flex items-center gap-2">
            {step > 1 && (
              <button type="button" className="btn btn-outline min-h-11 px-3" onClick={() => go(step - 1)} aria-label="Étape précédente">
                <ArrowLeft className="size-4" />
              </button>
            )}
            <div className="min-w-0 flex-1">
              {step === 5 && direct ? (
                <>
                  <p className="text-[12px] text-muted">À payer maintenant</p>
                  <p className="tabular font-bold">{eur(payNow)}</p>
                </>
              ) : (
                <>
                  <p className="text-[12px] text-muted">
                    {plural(q.count, 'article', 'articles')}
                    {direct && q.quote.deposit !== null && q.count > 0 && !pendingZone && <> · acompte {eur(q.quote.deposit)}</>}
                  </p>
                  <p className="tabular font-bold">
                    {barTotal === null ? 'Sur devis' : eur(barTotal)}
                    {pendingZone && <span className="text-[12px] font-normal text-muted"> + livraison</span>}
                  </p>
                </>
              )}
            </div>
            <button type="button" className="btn btn-primary min-h-11 px-4" disabled={sending} onClick={next}>
              {sending && <Spinner className="size-4" />}
              {step === 5 ? (direct ? `Payer ${eur(payNow)}` : 'Envoyer') : 'Continuer'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function blockReason(step: number, q: ReturnType<typeof useQuote>, s: ReturnType<typeof useQuote>['state'], addressOk: boolean): string {
  if (step === 1) return q.datesError ?? 'Choisissez vos dates pour continuer.'
  if (step === 2)
    return s.lines.length === 0
      ? 'Ajoutez au moins un pack ou un article pour continuer.'
      : `Pas assez de matériel à vos dates : ${q.shortages.map((x) => `${x.product.name} (${x.available} disponible${x.available > 1 ? 's' : ''})`).join(', ')}.`
  if (step === 3) return !s.zone_id ? 'Choisissez la distance de livraison.' : !addressOk ? 'Adresse incomplète : ajoutez la rue, le code postal et la commune.' : ''
  return ''
}

function StepCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel p-5 md:p-7">
      <h2 className="text-[22px] font-bold">{title}</h2>
      <div className="mt-5">{children}</div>
    </section>
  )
}

// ------------------------------------------------------------------ Étape 2

function MaterialStep() {
  const catalog = useCatalog()
  const q = useQuote()
  const s = q.state
  const formula = s.formula
  const lines = s.lines
  const delay = catalog.settings.booking.response_delay
  const onRequest = (ids: string[]) => ids.some((id) => catalog.products.find((p) => p.id === id)?.rental_mode === 'sur_demande')
  const custom = customDiscount(q.quote.items, catalog.settings)

  return (
    <div className="space-y-6">
      <StepCard title="Votre matériel">
        {lines.length === 0 ? (
          <div className="rounded-[6px] bg-creme px-5 py-6">
            <p className="font-semibold">Votre réservation est vide.</p>
            <p className="mt-1 text-[15px] text-muted">Commencez par un pack ci-dessous, ou ajoutez des articles à l’unité.</p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {lines.map((l) => {
              const isPack = l.kind === 'pack'
              const pack = isPack ? catalog.packs.find((p) => p.id === l.ref_id) : undefined
              const product = !isPack ? catalog.products.find((p) => p.id === l.ref_id) : undefined
              const item = pack ?? product
              if (!item) return null
              const icon = product ? (catalog.categories.find((c) => c.id === product.category_id)?.icon ?? 'box') : 'speaker'
              const price = unitPrice(item, formula)
              const ids = pack ? pack.items.map((it) => it.product_id) : [item.id]
              // Ce qui manque à ces dates, que la ligne soit un article ou un pack qui l'utilise
              const missing = q.shortages.filter((x) => ids.includes(x.product.id))
              const stock = q.availability ? (pack ? packStock(pack, q.available) : q.available(item.id)) : null
              const max = stock !== null ? Math.max(stock, 1) : product ? product.quantity : 5
              return (
                <li key={l.kind + l.ref_id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex gap-4">
                    <div className="size-16 shrink-0 overflow-hidden rounded-[6px]">
                      <ProductVisual photo={item.photos[0]} icon={icon} label={item.name} size="sm" />
                    </div>
                    <div className="min-w-0 flex-1 sm:flex sm:items-center sm:justify-between sm:gap-4">
                      <div className="min-w-0">
                        <p className="font-semibold">
                          {isPack && <span className="mr-2 rounded-[3px] bg-nuit px-1.5 py-0.5 align-[2px] text-[11px] font-bold text-or-2">Pack</span>}
                          <Link to={`/${isPack ? 'packs' : 'materiel'}/${item.slug}`} className="hover:text-bordeaux">
                            {item.name}
                          </Link>
                        </p>
                        <p className="tabular text-[14px] text-muted">{price === null ? 'Prix sur devis' : price === 0 ? 'Offert' : `${eur(price)} ${formula === '24h' ? 'les 24 h' : 'le week-end'}`}</p>
                        {onRequest(ids) && <p className="text-[14px] text-ink/80">Sur demande : nous confirmons la disponibilité {delay}.</p>}
                        {missing.length > 0 && (
                          <p className="text-[14px] font-medium text-bad">
                            {isPack
                              ? stock && stock > 0
                                ? `Seulement ${stock} disponible${stock > 1 ? 's' : ''} à vos dates.`
                                : `Indisponible à vos dates (manque : ${missing.map((x) => x.product.name).join(', ')}).`
                              : missing[0].available > 0
                                ? `Seulement ${missing[0].available} disponible${missing[0].available > 1 ? 's' : ''} à vos dates.`
                                : 'Indisponible à vos dates.'}
                          </p>
                        )}
                      </div>
                      <div className="mt-2 flex items-center gap-2 sm:mt-0">
                        <QtyStepper value={l.quantity} onChange={(n) => q.setQty(l.kind, l.ref_id, n)} min={1} max={Math.max(max, l.quantity)} label={item.name} size="sm" />
                        <button type="button" className="grid size-10 place-items-center rounded-[5px] text-muted hover:bg-bad-bg hover:text-bad" onClick={() => q.remove(l.kind, l.ref_id)} aria-label={`Retirer ${item.name}`}>
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                  {pack && (
                    <details className="mt-2 ml-20">
                      <summary className="cursor-pointer text-[14px] font-semibold text-bordeaux">Ce que contient le pack</summary>
                      <div className="mt-2">
                        <PackContents pack={pack} />
                      </div>
                    </details>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        {q.shortages.length > 0 && (
          <div className="mt-5">
            <Notice tone="bad" title="Pas assez de matériel à vos dates">
              Réduisez les quantités signalées en rouge ou changez de dates. Les packs utilisent aussi ce matériel.
            </Notice>
          </div>
        )}
      </StepCard>

      <section className="panel p-5 md:p-7">
        <h2 className="text-lg font-bold">Ajouter un pack</h2>
        <ul className="mt-4 divide-y divide-line">
          {catalog.packs.map((k) => {
            const stock = q.availability ? packStock(k, q.available) : null
            return (
              <li key={k.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{k.name}</p>
                    <p className="text-[14px] text-muted">
                      {k.audience} · <span className="tabular">{eur(unitPrice(k, formula))}</span>
                      {stock === 0 && <span className="text-bad"> · indisponible à vos dates</span>}
                    </p>
                  </div>
                  <AddControl kind="pack" id={k.id} name={k.name} max={stock ?? 5} />
                </div>
                <details className="mt-1">
                  <summary className="cursor-pointer text-[14px] font-semibold text-bordeaux">Ce que contient le pack</summary>
                  <div className="mt-2">
                    <PackContents pack={k} />
                  </div>
                </details>
              </li>
            )
          })}
        </ul>
      </section>

      <details className="panel group p-5 md:p-7">
        <summary className="cursor-pointer list-none text-lg font-bold marker:hidden">
          <span className="flex items-center justify-between">
            Ajouter un article à l’unité
            <Plus className="size-6 text-or-ink transition-transform group-open:rotate-45" aria-hidden="true" />
          </span>
          {custom.percent > 0 && (
            <span className="mt-1 block text-[14px] font-normal text-muted">
              {custom.missing === 0 && custom.distinct > 0
                ? `Remise de ${custom.percent} % appliquée sur vos articles à l’unité.`
                : `Dès ${custom.minItems} articles différents à l’unité : ${custom.percent} % de remise${custom.distinct > 0 ? ` (encore ${custom.missing})` : ''}.`}
            </span>
          )}
        </summary>
        <div className="mt-4 space-y-6">
          {catalog.categories.map((c) => {
            const list = catalog.products.filter((p) => p.category_id === c.id && p.rental_mode !== 'pack_uniquement')
            if (!list.length) return null
            return (
              <div key={c.id}>
                <p className="text-[13px] font-semibold text-or-ink">{c.name}</p>
                <ul className="mt-1 divide-y divide-line">
                  {list.map((p) => {
                    const avail = q.availability ? q.available(p.id) : p.quantity
                    return (
                      <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <p className="font-medium">{p.name}</p>
                          <p className="tabular text-[13px] text-muted">
                            {unitPrice(p, formula) === 0 ? 'Offert' : eur(unitPrice(p, formula))} {p.unit_label}
                            {q.availability && <span className={avail > 0 ? '' : 'text-bad'}> · {avail > 0 ? `${avail} disponible${avail > 1 ? 's' : ''}` : 'indisponible'}</span>}
                            {p.rental_mode === 'sur_demande' && <span> · sur demande</span>}
                          </p>
                        </div>
                        <AddControl kind="product" id={p.id} name={p.name} max={avail} />
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })}
        </div>
      </details>
    </div>
  )
}

// ------------------------------------------------------------------ Étape 3

const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function LogisticsStep({ showErrors, addressOk }: { showErrors: boolean; addressOk: boolean }) {
  const { zones, services, settings } = useCatalog()
  const { state: s, update } = useQuote()
  const install = services.find((x) => x.id === 'installation')
  const tech = services.find((x) => x.id === 'technicien')
  const modes: { m: DeliveryMode; price: string }[] = [
    { m: 'retrait', price: 'Gratuit' },
    { m: 'livraison', price: 'Selon la distance' },
    { m: 'livraison_installation', price: install ? `Distance + ${eur(install.price)}` : 'Selon la distance' },
  ]
  // L'adresse cite une commune d'une autre zone que celle choisie : on le signale
  const addr = norm(s.address)
  const matched = addr.length >= 4 ? zones.find((z) => z.description.split(/,\s*/).some((t) => t.trim().length > 2 && addr.includes(norm(t.trim())))) : undefined
  const mismatch = matched && s.zone_id && matched.id !== s.zone_id ? matched : null
  const town = matched ? matched.description.split(/,\s*/).find((t) => addr.includes(norm(t.trim()))) : undefined
  const zoneError = showErrors && s.delivery_mode !== 'retrait' && !s.zone_id
  const addressError = showErrors && s.delivery_mode !== 'retrait' && !!s.zone_id && !addressOk
  return (
    <div className="space-y-6">
      <StepCard title="Comment récupérez-vous le matériel ?">
        <div className="grid gap-2" role="radiogroup" aria-label="Retrait ou livraison">
          {modes.map(({ m, price }) => {
            const on = s.delivery_mode === m
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => update({ delivery_mode: m })}
                className={`flex items-start justify-between gap-4 rounded-[6px] border px-4 py-3 text-left ${on ? 'border-bordeaux bg-bordeaux/[0.04]' : 'border-line-2 bg-white hover:border-muted'}`}
              >
                <span className="flex items-start gap-3">
                  <span className={`mt-1 grid size-4 shrink-0 place-items-center rounded-full border-2 ${on ? 'border-bordeaux' : 'border-line-2'}`}>{on && <span className="size-2 rounded-full bg-bordeaux" />}</span>
                  <span>
                    <span className="block font-semibold">{deliveryLabel(m, settings)}</span>
                    <span className="block text-[14px] text-muted">{DELIVERY_HELP[m]}</span>
                  </span>
                </span>
                <span className="tabular shrink-0 text-[14px] font-semibold">{price}</span>
              </button>
            )
          })}
        </div>

        {s.delivery_mode === 'retrait' ? (
          <p className="mt-5 rounded-[6px] bg-creme px-4 py-3 text-[15px]">
            Retrait et retour au {settings.company.address}, {settings.company.postal_code} {settings.company.city}. Nous convenons ensemble des horaires.
          </p>
        ) : (
          <div className="mt-6 space-y-5">
            <div className="rounded-[6px] bg-creme p-4">
              <CommunePrice
                label="Où a lieu votre événement ?"
                onZone={(z) => update({ zone_id: z.id })}
              />
              <p className="-mt-1 text-[13px] text-muted">La distance ci-dessous se choisit alors toute seule.</p>
            </div>
            <div>
              <p className="label" id="q-zones-titre">
                Distance depuis {settings.company.city}
              </p>
              <div
                id="q-zones"
                tabIndex={-1}
                className={`grid gap-2 rounded-[6px] outline-none ${zoneError ? 'ring-2 ring-bad/50 ring-offset-2' : ''}`}
                role="radiogroup"
                aria-labelledby="q-zones-titre"
                aria-describedby={zoneError ? 'q-zones-aide' : undefined}
              >
                {zones.map((z) => {
                  const on = s.zone_id === z.id
                  return (
                    <button
                      key={z.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => update({ zone_id: z.id })}
                      className={`flex items-start justify-between gap-4 rounded-[6px] border px-4 py-3 text-left ${on ? 'border-bordeaux bg-bordeaux/[0.04]' : 'border-line-2 bg-white hover:border-muted'}`}
                    >
                      <span>
                        <span className="block font-semibold">{z.name}</span>
                        <span className="block text-[14px] text-muted">{z.description}</span>
                      </span>
                      <span className="tabular shrink-0 font-bold">{eur(z.price)}</span>
                    </button>
                  )
                })}
              </div>
              {zoneError && (
                <p id="q-zones-aide" className="mt-1.5 text-[14px] font-medium text-bad" role="alert">
                  Choisissez la distance de livraison.
                </p>
              )}
            </div>
            <Field
              label="Adresse de livraison"
              htmlFor="q-address"
              error={addressError ? 'Adresse incomplète : ajoutez la rue, le code postal et la commune.' : null}
              hint="Nom de la salle et adresse complète. Précisez les accès dans l’étape suivante si besoin."
            >
              <input id="q-address" className="input" value={s.address} onChange={(e) => update({ address: e.target.value })} placeholder="Salle des fêtes, 12 rue des Écoles, 73800 Montmélian" autoComplete="street-address" />
            </Field>
            {mismatch && (
              <Notice tone="warn">
                {town?.trim()} est dans la zone « {mismatch.name} ».{' '}
                <button type="button" className="link" onClick={() => update({ zone_id: mismatch.id })}>
                  Choisir cette zone
                </button>
              </Notice>
            )}
          </div>
        )}
      </StepCard>

      {tech && (
        <StepCard title="Présence technique">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-md">
              <Toggle checked={s.technician_evenings > 0} onChange={(v) => update({ technician_evenings: v ? 1 : 0 })} label="Un technicien reste pendant l’événement" />
              <p className="mt-2 text-[14px] text-muted">
                {tech.description} <span className="tabular font-semibold text-ink">{eur(tech.price)}</span> {tech.unit_label}.
              </p>
            </div>
            {s.technician_evenings > 0 && (
              <div className="flex items-center gap-3">
                <span className="text-[14px] text-muted">Soirées</span>
                <QtyStepper value={s.technician_evenings} onChange={(n) => update({ technician_evenings: n })} min={1} max={5} label="soirée" size="sm" />
              </div>
            )}
          </div>
        </StepCard>
      )}
    </div>
  )
}

// ------------------------------------------------------------------ Étape 4

function EventStep() {
  const { state: s, update } = useQuote()
  return (
    <StepCard title="Parlez-nous de votre événement">
      <p className="-mt-2 mb-5 text-[15px] text-muted">Tout est facultatif : ces informations nous aident à bien préparer le matériel.</p>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Type d’événement" htmlFor="q-type" optional>
          <select id="q-type" className="input" value={s.event_type} onChange={(e) => update({ event_type: e.target.value })}>
            <option value="">Choisir…</option>
            {EVENT_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="Nombre d’invités" htmlFor="q-guests" optional>
          <input id="q-guests" className="input" type="number" inputMode="numeric" min={1} value={s.guests} onChange={(e) => update({ guests: e.target.value })} />
        </Field>
        {s.delivery_mode === 'retrait' && (
          <div className="sm:col-span-2">
            <Field label="Lieu" htmlFor="q-venue" optional hint="Salle, domaine, jardin, en intérieur ou en extérieur…">
              <input id="q-venue" className="input" value={s.venue} onChange={(e) => update({ venue: e.target.value })} />
            </Field>
          </div>
        )}
        <div className="sm:col-span-2">
          <Field label="Votre message" htmlFor="q-message" optional hint="Horaires, accès, distance entre la prise électrique et le matériel, besoins particuliers…">
            <textarea id="q-message" className="input min-h-32" value={s.message} onChange={(e) => update({ message: e.target.value })} />
          </Field>
        </div>
      </div>
    </StepCard>
  )
}

// ------------------------------------------------------------------ Récapitulatifs

function Recap({ go }: { go: (n: number) => void }) {
  const { settings, zones } = useCatalog()
  const { state: s, end, quote } = useQuote()
  const zone = zones.find((z) => z.id === s.zone_id)
  const material = quote.items.filter((it) => it.kind === 'product' || it.kind === 'pack').map((it) => `${it.quantity > 1 ? `${it.quantity} × ` : ''}${it.name}`)
  const rows: [string, string, number][] = [
    ['Dates', s.start && end ? `${rangeLabel(s.start, end)} (${FORMULAS[s.formula].label.toLowerCase()})` : '—', 1],
    ['Matériel', material.join(', ') || '—', 2],
    ['Logistique', s.delivery_mode === 'retrait' ? deliveryLabel('retrait', settings) : `${deliveryLabel(s.delivery_mode, settings)}${zone ? `, ${zone.name.toLowerCase()}` : ''}`, 3],
  ]
  if (s.delivery_mode !== 'retrait') rows.push(['Adresse', s.address, 3])
  if (s.technician_evenings) rows.push(['Présence technique', plural(s.technician_evenings, 'soirée', 'soirées'), 3])
  if (s.event_type || s.guests) rows.push(['Événement', [s.event_type, s.guests && `${s.guests} invités`].filter(Boolean).join(', '), 4])
  return (
    <div className="space-y-6">
      <dl className="divide-y divide-line rounded-[6px] border border-line">
        {rows.map(([k, v, n]) => (
          <div key={k} className="grid gap-1 px-4 py-3 sm:grid-cols-[10rem_1fr_auto] sm:items-start">
            <dt className="text-[14px] text-muted">{k}</dt>
            <dd className="font-medium">{v}</dd>
            <dd>
              <button type="button" className="link text-[14px]" onClick={() => go(n)} aria-label={`Modifier : ${k.toLowerCase()}`}>
                Modifier
              </button>
            </dd>
          </div>
        ))}
      </dl>
      <div className="lg:hidden">
        <Summary flat />
      </div>
    </div>
  )
}

export function Summary({ flat = false }: { flat?: boolean }) {
  const { settings } = useCatalog()
  const q = useQuote()
  const { quote, state, end, datesError } = q
  const { total, pendingZone } = shownTotal(q)
  const firm = quote.quoteReasons.length === 0 && !pendingZone
  return (
    <div className={flat ? '' : 'panel overflow-hidden'}>
      {!flat && (
        <div className="bg-nuit px-5 py-4 text-creme">
          <p className="font-bold">Récapitulatif</p>
          <p className="text-[14px] text-creme/75">{state.start && end && !datesError ? rangeLabel(state.start, end) : 'Dates à choisir'}</p>
        </div>
      )}
      <div className={flat ? '' : 'p-5'}>
        {quote.items.length === 0 ? (
          <p className="text-[15px] text-muted">Aucun article pour l’instant.</p>
        ) : (
          <ul className="space-y-2.5 text-[15px]">
            {quote.items.map((it, i) =>
              it.kind === 'livraison' && pendingZone ? (
                <li key={i} className="flex justify-between gap-3 text-muted">
                  <span>Livraison et reprise</span>
                  <span className="shrink-0">selon la distance</span>
                </li>
              ) : (
                <li key={i} className="flex justify-between gap-3">
                  <span className="min-w-0">
                    {it.quantity > 1 && <span className="tabular font-semibold">{it.quantity} × </span>}
                    {it.name}
                  </span>
                  <span className="tabular shrink-0 font-semibold">{it.unit_price === null ? 'Sur devis' : it.unit_price === 0 ? 'Offert' : eur(it.unit_price * it.quantity)}</span>
                </li>
              ),
            )}
          </ul>
        )}
        <div className="mt-4 border-t border-line pt-4">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-bold">{firm ? 'Total' : 'Total estimé'}</span>
            <span className="tabular text-[22px] font-bold">
              {quote.items.length === 0 ? eur(0) : eur(total)}
              {pendingZone && <span className="text-[14px] font-normal text-muted"> + livraison</span>}
            </span>
          </div>
          {total !== null && quote.items.length > 0 && !pendingZone ? (
            <p className="mt-1 text-[14px] text-muted">
              Acompte de {settings.booking.deposit_percent} % : <span className="tabular font-semibold text-ink">{eur(quote.deposit)}</span> (ou la totalité),{' '}
              {quote.quoteReasons.length === 0 ? 'à régler en ligne pour réserver.' : 'à régler une fois votre demande acceptée.'}
            </p>
          ) : (
            quote.items.length > 0 &&
            !pendingZone && <p className="mt-1 text-[14px] text-muted">Certains prix seront fixés dans votre devis.</p>
          )}
          <p className="mt-2 text-[13px] text-muted">
            {settings.company.vat_note}. Caution de {eur(quote.items.length ? quote.caution : settings.booking.caution_amount)} à la remise du matériel.
          </p>
          <p className="mt-3 text-[14px]">
            Un doute ? Appelez-nous au{' '}
            <a href={phoneHref(settings.company.phone)} className="link whitespace-nowrap">
              {settings.company.phone}
            </a>
          </p>
        </div>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ Confirmation

export function QuoteSentPage() {
  useTitle('Demande envoyée')
  const { id } = useParams()
  const [params] = useSearchParams()
  const { settings } = useCatalog()
  const c = settings.company
  return (
    <div className="wrap max-w-2xl py-16 text-center">
      <CircleCheck className="mx-auto size-14 text-ok" strokeWidth={1.5} />
      <h1 className="display mt-4 text-[48px]">Demande envoyée</h1>
      <p className="mt-3 text-[17px] text-ink/80">
        Votre demande <strong className="tabular">{params.get('ref')}</strong> est bien arrivée. Nous vous envoyons le prix {settings.booking.response_delay} par e-mail.
      </p>
      <p className="mt-2 text-[15px] text-muted">Votre date n’est pas encore bloquée : nous vérifions la disponibilité en préparant votre devis.</p>
      <ol className="mx-auto mt-8 max-w-md space-y-3 text-left text-[15px]">
        {[
          'Vous recevez le prix par e-mail et dans votre espace client.',
          `Vous réglez en ligne l’acompte de ${settings.booking.deposit_percent} % ou la totalité, depuis votre espace client.`,
          'Votre date est alors réservée : nous préparons votre matériel.',
        ].map((t, i) => (
          <li key={t} className="flex gap-3">
            <span className="display grid size-7 shrink-0 place-items-center rounded-full bg-nuit text-[15px] text-or-2">{i + 1}</span>
            <span className="pt-0.5">{t}</span>
          </li>
        ))}
      </ol>
      <p className="mt-8 text-[15px]">
        Une question en attendant ? Appelez le{' '}
        <a href={phoneHref(c.phone)} className="link whitespace-nowrap">
          {c.phone}
        </a>
        .
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to={`/espace-client/reservations/${id}`} className="btn btn-primary">
          Suivre ma demande
        </Link>
        <Link to="/" className="btn btn-outline">
          Retour à l’accueil
        </Link>
      </div>
    </div>
  )
}
