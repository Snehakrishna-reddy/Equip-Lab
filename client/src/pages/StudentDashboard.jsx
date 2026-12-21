import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, ArrowRight, CalendarClock, ClipboardList, Package, ScanLine } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getDashboardSummary } from '../services/dashboard.service'
import { listBookings } from '../services/booking.service'
import { getMyTransactions } from '../services/transaction.service'
import { EmptyState, ErrorMessage, LoadingState } from '../components/PageState'
import { formatDate, getErrorMessage } from '../utils/pageHelpers'

const initialSummary = { bookings: 0, activeTransactions: 0, overdueTransactions: 0, unreadNotifications: 0 }

export default function StudentDashboard() {
  const [summary, setSummary] = useState(initialSummary)
  const [bookings, setBookings] = useState([])
  const [overdue, setOverdue] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const [dashboardResponse, bookingResponse, transactionResponse] = await Promise.all([
        getDashboardSummary(),
        listBookings(),
        getMyTransactions(),
      ])
      setSummary(dashboardResponse.data.summary || initialSummary)
      setBookings((bookingResponse.data.bookings || []).filter((item) => ['pending', 'approved'].includes(item.status)).slice(0, 5))
      const transactions = transactionResponse.data.transactions || []
      setOverdue(transactions.filter((item) => ['active', 'overdue'].includes(item.status) && new Date(item.expectedReturnAt) < new Date()))
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load your dashboard.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void Promise.resolve().then(load) }, [load])

  if (loading) return <LoadingState label="Loading your dashboard…" />

  const cards = [
    { title: 'Active bookings', value: summary.bookings, icon: CalendarClock, color: 'text-blue-700 bg-blue-50' },
    { title: 'Checked out', value: summary.activeTransactions, icon: Package, color: 'text-teal-700 bg-teal-50' },
    { title: 'Overdue items', value: summary.overdueTransactions, icon: AlertTriangle, color: 'text-rose-700 bg-rose-50' },
  ]

  return (
    <div className="space-y-8">
      <ErrorMessage message={error} onRetry={load} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm font-semibold text-brand-700">Student workspace</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Your laboratory overview</h1><p className="mt-1 text-sm text-slate-500">A clear view of your equipment and reservations.</p></div>
        <div className="flex gap-2">
          <Link to="/equipment" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"><Package size={16} /> Browse equipment</Link>
          <Link to="/checkout" className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"><ScanLine size={16} /> Scan equipment</Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(({ title, value, icon: Icon, color }) => <article key={title} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"><div className="flex items-center justify-between"><span className="text-sm font-medium text-slate-500">{title}</span><span className={`grid size-10 place-items-center rounded-xl ${color}`}><Icon size={19} /></span></div><p className="mt-4 text-3xl font-semibold tracking-tight text-slate-950">{value}</p></article>)}
      </div>

      {overdue.length > 0 && <section className="rounded-2xl border border-rose-200 bg-rose-50 p-5"><div className="flex items-start gap-3"><AlertTriangle size={20} className="mt-0.5 text-rose-600" /><div><h2 className="font-semibold text-rose-900">Overdue equipment needs your attention</h2><p className="mt-1 text-sm text-rose-800">Please return the following items as soon as possible.</p><ul className="mt-3 space-y-1 text-sm text-rose-900">{overdue.map((item) => <li key={item._id}>{item.equipment?.name || 'Equipment'} · due {formatDate(item.expectedReturnAt)}</li>)}</ul></div></div></section>}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="font-semibold text-slate-900">Upcoming bookings</h2><p className="mt-0.5 text-xs text-slate-500">Your pending and approved reservations</p></div><Link to="/bookings" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700">All bookings <ArrowRight size={15} /></Link></div>
        {bookings.length === 0 ? <div className="p-5"><EmptyState title="No upcoming bookings" description="Browse available equipment to reserve a time slot." /></div> : <div className="divide-y divide-slate-100">{bookings.map((item) => <div key={item._id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div><p className="text-sm font-semibold text-slate-800">{item.equipment?.name || 'Equipment booking'}</p><p className="mt-1 text-xs text-slate-500">{formatDate(item.startTime)} · {item.purpose}</p></div><div className="flex items-center gap-3"><span className={`status-badge status-${item.status}`}>{item.status}</span>{item.status === 'approved' && item.equipment?.equipmentCode && <Link to={`/checkout?equipmentCode=${encodeURIComponent(item.equipment.equipmentCode)}&bookingId=${item._id}`} className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-brand-700"><ScanLine size={14} /> Take Equipment (Checkout Checklist)</Link>}</div></div>)}</div>}
      </section>

      <div className="grid gap-4 md:grid-cols-2"><Link to="/transactions" className="group rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"><span className="grid size-10 place-items-center rounded-xl bg-blue-50 text-brand-700"><ClipboardList size={19} /></span><h2 className="mt-4 font-semibold text-slate-900">Condition trail</h2><p className="mt-1 text-sm text-slate-500">Review your equipment reports and activity history.</p></Link><Link to="/checkout" className="group rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md"><span className="grid size-10 place-items-center rounded-xl bg-teal-50 text-teal-700"><ScanLine size={19} /></span><h2 className="mt-4 font-semibold text-slate-900">Quick checkout or return</h2><p className="mt-1 text-sm text-slate-500">Scan a QR code or enter an equipment code manually.</p></Link></div>
    </div>
  )
}
