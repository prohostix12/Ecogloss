import { useEffect, useId, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import { useSettings } from '../context/SettingsContext.jsx'
import { ErrorBox } from './ui.jsx'

const box = 'h-11 rounded-lg border border-gray-300 bg-white text-[15px] outline-none transition-colors placeholder:text-gray-500 hover:border-gray-400 focus:border-accent-dark focus:ring-2 focus:ring-accent/30'
const field = `w-full px-4 ${box}`
const link = 'text-black font-medium underline underline-offset-4 hover:text-accent-dark disabled:text-gray-400 disabled:no-underline'

const COPY = {
  login: { title: 'Sign in', side: 'Bring back that showroom glow.', note: 'Sign in to see your orders and check out faster.', button: 'Sign in' },
  register: { title: 'Create your account', side: 'Join EcoGloss.', note: 'Keep all your orders in one place and check out faster.', button: 'Send code' },
  code: { title: 'Verify your number', side: 'One last step.', note: 'We check every mobile number, to keep accounts safe.', button: 'Verify and create account' },
}

// The API's own wording, without the field name in front
const message = (err) => {
  const first = err.data && typeof err.data === 'object' ? Object.values(err.data)[0] : null
  return (Array.isArray(first) ? first[0] : typeof first === 'string' ? first : '') || err.message
}

// Keep the 10 digits of an Indian mobile, however it was typed or pasted
const tidyPhone = (v) => {
  let d = v.replace(/\D/g, '')
  if (d.length > 10) d = d.replace(/^(?:91|0)/, '')
  return d.slice(0, 10)
}

// Brand panel beside the sign-in / sign-up form. Used by the pop-up and by the Account page.
export default function AuthCard({ onDone, heading: Heading = 'h2' }) {
  const { login, sendCode, register } = useAuth()
  // Without SMS codes (the admin hasn't set up a provider yet), the account is made straight from the form
  const { phone_verification: verify } = useSettings()
  const id = useId()
  const [step, setStep] = useState('login') // login | register | code
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', phone: '', password: '' })
  const [code, setCode] = useState('')
  const [wait, setWait] = useState(0) // seconds until another code can be sent
  const [agreed, setAgreed] = useState(false)
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const t = step === 'register' && !verify ? { ...COPY.register, button: 'Create account' } : COPY[step]

  useEffect(() => {
    if (!wait) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  const go = (to) => { setStep(to); setError(''); setCode('') }
  const bind = (name, label) => ({ id: `${id}-${name}`, name, placeholder: label, 'aria-label': label, required: true, value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) })

  const run = async (job) => {
    setBusy(true); setError('')
    try { await job() } catch (err) { setError(message(err)) } finally { setBusy(false) }
  }
  const send = async () => {
    const { resend_after } = await sendCode(form)
    setWait(resend_after); setCode(''); setStep('code')
  }
  const submit = (e) => {
    e.preventDefault()
    run(async () => {
      if (step === 'register' && verify) return send()
      const user = step === 'login' ? await login(form.email, form.password) : await register({ ...form, code })
      onDone?.(user)
    })
  }

  const isLogin = step === 'login'
  return (
    <div className="grid md:grid-cols-[53fr_47fr] md:min-h-[290px] overflow-hidden rounded-2xl bg-white shadow-[0_32px_80px_-24px_rgba(0,0,0,.45)]">
      <div className="flex flex-col justify-center text-white text-center px-8 py-7 md:py-8" style={{ background: 'linear-gradient(180deg,#24400f 0%,#3f6a1a 55%,#6f9f35 120%)' }}>
        <img src="/logo-white.svg" alt="EcoGloss" width="173" height="44" className="h-8 md:h-12 w-auto mx-auto" />
        <p className="mt-4 md:mt-5 text-lg md:text-xl leading-snug font-medium text-balance">{t.side}</p>
        <p className="hidden md:block mt-1.5 text-sm text-white/85 max-w-[16rem] mx-auto text-balance">{t.note}</p>
      </div>

      <form onSubmit={submit} className="flex flex-col justify-center gap-3 px-6 py-7">
        <Heading className="text-xl font-normal tracking-tight">{t.title}</Heading>

        {step === 'code' ? (
          <>
            <p className="text-sm text-gray-600">Enter the 6-digit code we sent to <span className="text-black whitespace-nowrap">+91 {form.phone}</span>. <button type="button" className={link} onClick={() => go('register')}>Change</button></p>
            <input autoFocus className={`w-full px-4 ${box} text-center !text-xl tracking-[0.5em] placeholder:tracking-[0.5em]`} name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" title="6 digits" required
              placeholder="••••••" aria-label="6-digit code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
          </>
        ) : (
          <>
            {!isLogin && (
              <div className="grid grid-cols-2 gap-3">
                <input className={field} autoComplete="given-name" {...bind('first_name', 'First name')} />
                <input className={field} autoComplete="family-name" {...bind('last_name', 'Last name')} />
              </div>
            )}
            <input className={field} type="email" autoComplete="email" {...bind('email', 'Email address')} />
            {!isLogin && (
              <div className="flex gap-2">
                <span aria-hidden className="h-11 px-3 rounded-lg border border-gray-300 flex items-center text-[15px] text-gray-700">+91</span>
                <input className={`flex-1 min-w-0 px-4 ${box}`} type="tel" inputMode="numeric" autoComplete="tel-national" pattern="[6-9][0-9]{9}" title="10-digit mobile number" {...bind('phone', 'Mobile number')}
                  onChange={(e) => setForm({ ...form, phone: tidyPhone(e.target.value) })} />
              </div>
            )}
            <div className="relative">
              <input className={`${field} pr-16`} type={show ? 'text' : 'password'} minLength={isLogin ? undefined : 8} autoComplete={isLogin ? 'current-password' : 'new-password'} {...bind('password', isLogin ? 'Password' : 'Password (8+ characters)')} />
              <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-0 top-0 h-11 px-4 text-xs text-gray-600 hover:text-black">{show ? 'Hide' : 'Show'}</button>
            </div>
            {!isLogin && (
              <label className="flex gap-2.5 text-[13px] leading-snug text-gray-600 cursor-pointer">
                <input type="checkbox" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-px w-4 h-4 flex-shrink-0 accent-accent-dark" />
                <span>I agree to the <a href="/terms" target="_blank" className="text-black underline underline-offset-2">terms</a> and <a href="/privacy" target="_blank" className="text-black underline underline-offset-2">privacy policy</a>.</span>
              </label>
            )}
          </>
        )}

        {error && <ErrorBox>{error}</ErrorBox>}
        <button disabled={busy} className="h-11 rounded-lg bg-accent text-black font-medium transition-colors hover:bg-black hover:text-white disabled:opacity-60">{busy ? 'Please wait…' : t.button}</button>
        <p className="text-sm text-gray-600 text-center">
          {step === 'login' && <>New to EcoGloss? <button type="button" className={link} onClick={() => go('register')}>Create an account</button></>}
          {step === 'register' && <>Already have an account? <button type="button" className={link} onClick={() => go('login')}>Sign in</button></>}
          {step === 'code' && <>Didn't get it? <button type="button" className={link} disabled={busy || wait > 0} onClick={() => run(send)}>{wait > 0 ? `Send again in ${wait}s` : 'Send again'}</button></>}
        </p>
      </form>
    </div>
  )
}
