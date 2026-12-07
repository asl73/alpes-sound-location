import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { useTitle } from '../../components/layout'
import { Field, Loading, Notice, PasswordInput, Spinner } from '../../components/ui'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/store'

function AuthShell({ title, intro, children, footer }: { title: string; intro?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  useTitle(title)
  return (
    <div className="wrap flex justify-center py-12 md:py-16">
      <div className="w-full max-w-md">
        <h1 className="display text-center text-[44px]">{title}</h1>
        {intro && <p className="mx-auto mt-2 max-w-sm text-center text-[16px] text-muted">{intro}</p>}
        <div className="panel mt-6 p-6">{children}</div>
        {footer && <div className="mt-5 text-center text-[15px]">{footer}</div>}
      </div>
    </div>
  )
}

function useRedirectTarget() {
  const [params] = useSearchParams()
  const target = params.get('retour')
  // Une page du site uniquement (« //autre-site.fr » ou « /\autre-site.fr » mèneraient ailleurs)
  return target && /^\/(?![/\\])/.test(target) ? target : null
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
type Errors = Partial<Record<string, string>>

/** Met le focus sur le premier champ en erreur, dans l'ordre du formulaire. */
function focusFirst(errors: Errors, order: [string, string][]) {
  const first = order.find(([key]) => errors[key])
  if (first) document.getElementById(first[1])?.focus()
}

function DemoShortcuts() {
  const navigate = useNavigate()
  if (!__DEMO__ || !api.demo) return null
  const demo = api.demo
  return (
    <div className="mt-5 rounded-[6px] bg-creme p-4 text-[14px]">
      <p className="font-semibold">Aperçu de démonstration</p>
      <p className="mt-1 text-muted">Comptes d’essai : client@demo.fr ou admin@demo.fr, mot de passe « demo ».</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-outline btn-sm" onClick={async () => { await demo.loginAs('client'); navigate('/espace-client') }}>
          Entrer comme client
        </button>
        <button type="button" className="btn btn-outline btn-sm" onClick={async () => { await demo.loginAs('admin'); navigate('/admin') }}>
          Entrer comme admin
        </button>
      </div>
    </div>
  )
}

export function LoginPage() {
  const { user, refresh } = useAuth()
  const navigate = useNavigate()
  const target = useRedirectTarget()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [errors, setErrors] = useState<Errors>({})
  const errorRef = useRef<HTMLDivElement>(null)
  if (user) return <Navigate to={target ?? (user.is_admin ? '/admin' : '/espace-client')} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError(null)
    const found: Errors = {}
    if (!email.trim()) found.email = 'Indiquez votre e-mail.'
    else if (!EMAIL.test(email.trim())) found.email = 'Cette adresse e-mail n’est pas complète.'
    if (!password) found.password = 'Indiquez votre mot de passe.'
    setErrors(found)
    if (Object.keys(found).length) return focusFirst(found, [['email', 'l-email'], ['password', 'l-password']])
    setBusy(true)
    try {
      await api.signIn(email.trim(), password)
      await refresh()
      const u = await api.currentUser()
      navigate(target ?? (u?.is_admin ? '/admin' : '/espace-client'), { replace: true })
    } catch (err) {
      setError((err as Error).message)
      setTimeout(() => errorRef.current?.focus(), 0)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title="Connexion"
      intro="Suivez vos réservations, réglez-les en ligne et retrouvez vos devis."
      footer={
        <>
          Pas encore de compte ?{' '}
          <Link to={`/inscription${target ? `?retour=${encodeURIComponent(target)}` : ''}`} className="link">
            Créer un compte
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="E-mail" htmlFor="l-email" error={errors.email}>
          <input id="l-email" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Mot de passe" htmlFor="l-password" error={errors.password}>
          <PasswordInput id="l-password" autoComplete="current-password" value={password} onChange={setPassword} />
        </Field>
        {error && (
          <div ref={errorRef} tabIndex={-1} className="outline-none">
            <Notice tone="bad">
              {error}{' '}
              <Link to={`/mot-de-passe-oublie${email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ''}`} className="font-semibold underline underline-offset-[3px]">
                Mot de passe oublié ?
              </Link>
            </Notice>
          </div>
        )}
        <button type="submit" className="btn btn-primary w-full" aria-disabled={busy || undefined}>
          {busy && <Spinner className="size-4" />} Se connecter
        </button>
        <Link to="/mot-de-passe-oublie" className="link text-center text-[14px] font-normal">
          Mot de passe oublié ?
        </Link>
      </form>
      <DemoShortcuts />
    </AuthShell>
  )
}

export function RegisterPage() {
  const { user, refresh } = useAuth()
  const navigate = useNavigate()
  const target = useRedirectTarget()
  const [form, setForm] = useState({ full_name: '', phone: '', email: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [errors, setErrors] = useState<Errors>({})
  const [confirm, setConfirm] = useState(false)
  if (user && !confirm) return <Navigate to={target ?? '/espace-client'} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError(null)
    const found: Errors = {}
    if (!form.full_name.trim()) found.full_name = 'Indiquez votre nom et votre prénom.'
    if (form.phone.replace(/\D/g, '').length < 10) found.phone = 'Indiquez un numéro à 10 chiffres, pour caler la livraison avec vous.'
    if (!form.email.trim()) found.email = 'Indiquez votre e-mail.'
    else if (!EMAIL.test(form.email.trim())) found.email = 'Cette adresse e-mail n’est pas complète.'
    if (form.password.length < 8) found.password = 'Le mot de passe doit faire au moins 8 caractères.'
    setErrors(found)
    if (Object.keys(found).length)
      return focusFirst(found, [
        ['full_name', 'r-name'],
        ['phone', 'r-phone'],
        ['email', 'r-email'],
        ['password', 'r-password'],
      ])
    setBusy(true)
    try {
      const r = await api.signUp({ ...form, email: form.email.trim() })
      if (r.needsConfirmation) setConfirm(true)
      else {
        await refresh()
        navigate(target ?? '/espace-client', { replace: true })
      }
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (confirm)
    return (
      <AuthShell title="Vérifiez vos e-mails">
        <p role="status">
          Un lien de confirmation vient d’être envoyé à <strong>{form.email}</strong>. Cliquez dessus pour activer votre compte : vous arriverez dans votre espace
          client.
        </p>
        <p className="mt-3 text-[15px] text-muted">Rien reçu d’ici quelques minutes ? Regardez dans les courriers indésirables.</p>
      </AuthShell>
    )

  return (
    <AuthShell
      title="Créer un compte"
      intro="Pour réserver en ligne, suivre vos réservations et les régler depuis chez vous."
      footer={
        <>
          Déjà un compte ?{' '}
          <Link to={`/connexion${target ? `?retour=${encodeURIComponent(target)}` : ''}`} className="link">
            Se connecter
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="Nom et prénom" htmlFor="r-name" error={errors.full_name}>
          <input id="r-name" className="input" autoComplete="name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
        </Field>
        <Field label="Téléphone" htmlFor="r-phone" error={errors.phone} hint="Pour caler l’heure de livraison ou de retrait avec vous.">
          <input id="r-phone" className="input" type="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </Field>
        <Field label="E-mail" htmlFor="r-email" error={errors.email}>
          <input id="r-email" className="input" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Mot de passe" htmlFor="r-password" hint="8 caractères minimum" error={errors.password}>
          <PasswordInput id="r-password" autoComplete="new-password" value={form.password} onChange={(v) => setForm({ ...form, password: v })} />
        </Field>
        {error && <Notice tone="bad">{error}</Notice>}
        <button type="submit" className="btn btn-primary w-full" aria-disabled={busy || undefined}>
          {busy && <Spinner className="size-4" />} Créer mon compte
        </button>
        <p className="text-center text-[13px] text-muted">
          Vos coordonnées servent uniquement à vos réservations.{' '}
          <Link to="/confidentialite" className="underline underline-offset-[3px] hover:text-ink">
            Confidentialité
          </Link>
        </p>
      </form>
    </AuthShell>
  )
}

export function ForgotPage() {
  const [params] = useSearchParams()
  const [email, setEmail] = useState(params.get('email') ?? '')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [emailError, setEmailError] = useState<string | null>(null)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError(null)
    const problem = !email.trim() ? 'Indiquez votre e-mail.' : !EMAIL.test(email.trim()) ? 'Cette adresse e-mail n’est pas complète.' : null
    setEmailError(problem)
    if (problem) return document.getElementById('f-email')?.focus()
    setBusy(true)
    try {
      await api.requestPasswordReset(email.trim())
      setSent(true)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <AuthShell title="Mot de passe oublié" footer={<Link to="/connexion" className="link">Retour à la connexion</Link>}>
      {sent ? (
        <div>
          <p role="status">Si un compte existe pour {email.trim()}, un e-mail vient de vous être envoyé avec un lien pour choisir un nouveau mot de passe.</p>
          <p className="mt-3 text-[15px] text-muted">Rien reçu d’ici quelques minutes ? Regardez dans les courriers indésirables, ou renvoyez le lien.</p>
          <button type="button" className="btn btn-outline mt-4 w-full" onClick={() => setSent(false)}>
            Renvoyer le lien
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <p className="text-[15px] text-muted">Indiquez votre adresse : nous vous envoyons un lien pour choisir un nouveau mot de passe.</p>
          <Field label="E-mail" htmlFor="f-email" error={emailError}>
            <input id="f-email" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          {error && <Notice tone="bad">{error}</Notice>}
          <button type="submit" className="btn btn-primary w-full" aria-disabled={busy || undefined}>
            {busy && <Spinner className="size-4" />} Envoyer le lien
          </button>
        </form>
      )}
    </AuthShell>
  )
}

export function ResetPage() {
  const { user, ready, refresh } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const tokenHash = params.get('token_hash')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [waited, setWaited] = useState(false)
  const [verifying, setVerifying] = useState(!!tokenHash)
  const [linkError, setLinkError] = useState(false)
  const verified = useRef<string | null>(null)
  // Le lien ouvre la session en arrière-plan : on attend jusqu'à 8 secondes avant de le déclarer expiré (réseau lent).
  useEffect(() => {
    if (user) return
    const t = setTimeout(() => setWaited(true), 8000)
    return () => clearTimeout(t)
  }, [user])
  // Lien de l'e-mail : la session s'ouvre ici, même sur un autre appareil que celui de la demande.
  useEffect(() => {
    if (!tokenHash || verified.current === tokenHash) return
    verified.current = tokenHash
    api
      .verifyRecovery(tokenHash)
      .then(async () => {
        await refresh()
        navigate('/nouveau-mot-de-passe', { replace: true })
      })
      .catch(() => setLinkError(true))
      .finally(() => setVerifying(false))
  }, [tokenHash, refresh, navigate])
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError(null)
    const problem = password.length < 8 ? 'Le mot de passe doit faire au moins 8 caractères.' : null
    setPasswordError(problem)
    if (problem) return document.getElementById('n-password')?.focus()
    setBusy(true)
    try {
      await api.updatePassword(password)
      navigate('/espace-client', { replace: true })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  if (verifying || (!linkError && !user && !(ready && waited))) return <Loading label="Vérification du lien…" />
  if (linkError || (ready && !user && waited))
    return (
      <AuthShell title="Lien expiré">
        <p>Ce lien n’est plus valable. Demandez-en un nouveau depuis la page « Mot de passe oublié ».</p>
        <Link to="/mot-de-passe-oublie" className="btn btn-primary mt-5 w-full">
          Recevoir un nouveau lien
        </Link>
      </AuthShell>
    )
  return (
    <AuthShell title="Nouveau mot de passe">
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="Nouveau mot de passe" htmlFor="n-password" hint="8 caractères minimum" error={passwordError}>
          <PasswordInput id="n-password" autoComplete="new-password" value={password} onChange={setPassword} />
        </Field>
        {error && <Notice tone="bad">{error}</Notice>}
        <button type="submit" className="btn btn-primary w-full" aria-disabled={busy || undefined}>
          {busy && <Spinner className="size-4" />} Enregistrer
        </button>
      </form>
    </AuthShell>
  )
}
