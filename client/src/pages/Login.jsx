import { useState } from 'react'
import { ArrowRight, Eye, EyeOff, FlaskConical, ShieldCheck } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { getErrorMessage } from '../utils/pageHelpers'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await login(form)
      navigate(location.state?.from?.pathname || '/dashboard', { replace: true })
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to sign in. Check your credentials.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="grid min-h-screen bg-[#F8FAFC] lg:grid-cols-[1fr_0.9fr]">
      <section className="relative hidden overflow-hidden bg-[#0F172A] px-12 py-14 text-white lg:flex lg:flex-col lg:justify-between xl:px-20">
        <div className="absolute -right-32 -top-32 size-96 rounded-full border border-white/10" />
        <div className="absolute -right-12 -top-12 size-56 rounded-full border border-teal-400/20" />
        <Link to="/login" className="relative flex w-fit items-center gap-3">
          <div className="grid size-11 place-items-center rounded-xl bg-teal-500 text-navy-950"><FlaskConical size={23} /></div>
          <span className="text-sm font-bold tracking-[0.16em]">EQUIP LAB</span>
        </Link>
        <div className="relative max-w-xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-teal-200">
            <ShieldCheck size={15} /> Built for accountable labs
          </div>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight xl:text-5xl">Every instrument has a story. Keep it accountable.</h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-slate-300">A single workspace for laboratory equipment, reservations, inspections, and the condition trail that connects them.</p>
          <div className="mt-10 flex items-center gap-3 text-sm text-slate-300">
            <span className="size-2 rounded-full bg-teal-400" /> Secure access for students and lab teams
          </div>
        </div>
        <p className="relative text-xs text-slate-500">© {new Date().getFullYear()} Equip Lab · Laboratory operations</p>
      </section>

      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-9 lg:hidden">
            <div className="mb-5 grid size-11 place-items-center rounded-xl bg-navy-950 text-teal-400"><FlaskConical size={23} /></div>
            <p className="text-xs font-bold tracking-[0.16em] text-navy-900">EQUIP LAB</p>
          </div>
          <p className="text-sm font-semibold text-brand-700">Welcome back</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Sign in to your account</h2>
          <p className="mt-2 text-sm text-slate-500">Enter your credentials to continue to the workspace.</p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
            <label className="block text-sm font-medium text-slate-700">
              Email address
              <input
                type="email"
                autoComplete="email"
                required
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-blue-100"
                placeholder="you@university.edu"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Password
              <span className="relative mt-2 block">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 pr-12 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-blue-100"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-xl text-slate-500 transition hover:bg-slate-50 hover:text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </label>
            <button disabled={submitting} className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-wait disabled:opacity-60">
              {submitting ? 'Signing in…' : 'Sign in'} {!submitting && <ArrowRight size={17} />}
            </button>
          </form>

          <p className="mt-7 text-center text-sm text-slate-500">
            New to Equip Lab? <Link to="/register" className="font-semibold text-brand-700 hover:text-brand-800">Create an account</Link>
          </p>
        </div>
      </section>
    </main>
  )
}
