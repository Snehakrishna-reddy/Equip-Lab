import { useState } from 'react'
import { ArrowRight, Eye, EyeOff, FlaskConical } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { getErrorMessage } from '../utils/pageHelpers'

export default function Register() {
  const { register } = useAuth()
  const [form, setForm] = useState({ name: '', email: '', password: '', department: '', rollNumber: '' })
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const result = await register(form)
      setConfirmation(result.message)
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to create your account.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="grid min-h-screen bg-[#F8FAFC] lg:grid-cols-[0.85fr_1fr]">
      <section className="hidden flex-col justify-between bg-[#0F172A] p-14 text-white lg:flex xl:p-20">
        <Link to="/login" className="flex w-fit items-center gap-3">
          <div className="grid size-11 place-items-center rounded-xl bg-teal-500 text-navy-950"><FlaskConical size={23} /></div>
          <span className="text-sm font-bold tracking-[0.16em]">EQUIP LAB</span>
        </Link>
        <div>
          <p className="text-sm font-semibold text-teal-300">Student access</p>
          <h1 className="mt-3 text-4xl font-semibold leading-tight tracking-tight">Keep your lab work moving.</h1>
          <p className="mt-5 max-w-md text-sm leading-7 text-slate-300">Request equipment, reserve time slots, and keep a clear record of every condition report.</p>
        </div>
        <p className="text-xs text-slate-500">Student accounts are created with student permissions.</p>
      </section>
      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-8 grid size-11 place-items-center rounded-xl bg-navy-950 text-teal-400 lg:hidden"><FlaskConical size={23} /></div>
          <p className="text-sm font-semibold text-brand-700">Create your account</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Join Equip Lab</h2>
          <p className="mt-2 text-sm text-slate-500">Register as a student to start managing lab equipment.</p>
          {confirmation ? <div role="status" className="mt-8 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm leading-6 text-emerald-800">{confirmation}<p className="mt-3"><Link to="/login" className="font-semibold underline">Go to sign in</Link></p></div> : <form onSubmit={handleSubmit} className="mt-8 grid gap-5 sm:grid-cols-2">
            {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:col-span-2">{error}</div>}
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">
              Full name
              <input required maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-blue-100" placeholder="Your name" />
            </label>
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">
              University email
              <input type="email" autoComplete="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-blue-100" placeholder="you@university.edu" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Department
              <input maxLength={100} value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-blue-100" placeholder="e.g. Physics" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Roll number
              <input maxLength={50} value={form.rollNumber} onChange={(event) => setForm({ ...form, rollNumber: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-blue-100" placeholder="Your ID" />
            </label>
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">
              Password
              <span className="relative mt-2 block">
                <input type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={8} maxLength={128} required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-3 pr-12 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-blue-100" placeholder="At least 8 characters" />
                <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)} className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-xl text-slate-500 transition hover:bg-slate-50 hover:text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600">
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </label>
            <button disabled={submitting} className="flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-wait disabled:opacity-60 sm:col-span-2">
              {submitting ? 'Creating account…' : 'Create student account'} {!submitting && <ArrowRight size={17} />}
            </button>
          </form>}
          {!confirmation && <p className="mt-7 text-center text-sm text-slate-500">
            Already registered? <Link to="/login" className="font-semibold text-brand-700 hover:text-brand-800">Sign in</Link>
          </p>}
        </div>
      </section>
    </main>
  )
}
