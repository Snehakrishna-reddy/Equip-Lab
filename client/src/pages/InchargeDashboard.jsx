import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, ClipboardCheck, RefreshCw, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getDashboardSummary } from '../services/dashboard.service'
import { listBookings, approveBooking, rejectBooking } from '../services/booking.service'
import { getActiveTransactions } from '../services/transaction.service'
import { getPendingInspections } from '../services/inspection.service'
import { EmptyState, ErrorMessage, LoadingState } from '../components/PageState'
import { formatDate, getErrorMessage } from '../utils/pageHelpers'

export default function InchargeDashboard() {
  const [summary, setSummary] = useState({})
  const [bookings, setBookings] = useState([])
  const [overdue, setOverdue] = useState([])
  const [inspections, setInspections] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyBooking, setBusyBooking] = useState('')

  const load = useCallback(async () => {
    try {
      const [dashboardResponse, bookingsResponse, transactionsResponse, inspectionsResponse] = await Promise.all([
        getDashboardSummary(),
        listBookings(),
        getActiveTransactions(),
        getPendingInspections(),
      ])
      setSummary(dashboardResponse.data.summary || {})
      setBookings((bookingsResponse.data.bookings || []).filter((item) => item.status === 'pending'))
      setOverdue((transactionsResponse.data.transactions || []).filter((item) => item.isOverdue))
      setInspections(inspectionsResponse.data.pending || [])
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load the incharge dashboard.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void Promise.resolve().then(load) }, [load])

  async function decide(id, decision) {
    setBusyBooking(id)
    setError('')
    try {
      if (decision === 'approved') await approveBooking(id)
      else await rejectBooking(id)
      setBookings((items) => items.filter((item) => item._id !== id))
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not update this booking.'))
    } finally {
      setBusyBooking('')
    }
  }

  if (loading) return <LoadingState label="Loading incharge dashboard…" />

  return (
    <div className="space-y-6">
      <ErrorMessage message={error} onRetry={load} />
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-semibold text-brand-700">Incharge workspace</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Lab operations</h1><p className="mt-1 text-sm text-slate-500">Review requests, due returns, and student-reported equipment conditions.</p></div><button onClick={load} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><RefreshCw size={15} /> Refresh</button></div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[['Pending bookings', summary.pendingBookings || 0], ['Active checkouts', summary.activeTransactions || 0], ['Overdue items', summary.overdueTransactions || 0], ['Pending inspections', summary.pendingInspections || 0]].map(([label, value]) => <article key={label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"><p className="text-sm text-slate-500">{label}</p><p className="mt-3 text-3xl font-semibold text-slate-950">{value}</p></article>)}</div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="font-semibold text-slate-900">Booking approvals</h2><p className="mt-0.5 text-xs text-slate-500">Pending student reservation requests</p></div><span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-brand-700">{bookings.length} pending</span></div>
        {bookings.length === 0 ? <div className="p-5"><EmptyState title="No booking requests" description="New reservation requests will appear here." /></div> : <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3 font-semibold">Equipment</th><th className="px-5 py-3 font-semibold">Student</th><th className="px-5 py-3 font-semibold">Time slot</th><th className="px-5 py-3 font-semibold">Purpose</th><th className="px-5 py-3 font-semibold">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{bookings.map((item) => <tr key={item._id} className="transition-colors hover:bg-slate-50"><td className="px-5 py-4 font-medium text-slate-800">{item.equipment?.name || 'Equipment'}</td><td className="px-5 py-4 text-slate-600">{item.student?.name || item.student?.email || 'Student'}</td><td className="px-5 py-4 text-slate-600">{formatDate(item.startTime)} – {formatDate(item.endTime)}</td><td className="max-w-48 truncate px-5 py-4 text-slate-600">{item.purpose}</td><td className="px-5 py-4"><div className="flex gap-2"><button disabled={busyBooking === item._id} onClick={() => decide(item._id, 'approved')} className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-wait disabled:opacity-50"><Check size={14} /> Approve</button><button disabled={busyBooking === item._id} onClick={() => decide(item._id, 'rejected')} className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 disabled:cursor-wait disabled:opacity-50"><X size={14} /> Reject</button></div></td></tr>)}</tbody></table></div>}
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"><div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div className="flex items-center gap-2"><ClipboardCheck size={17} className="text-amber-600" /><h2 className="font-semibold text-slate-900">Inspection queue</h2></div><Link to="/inspections" className="text-sm font-semibold text-brand-700 hover:underline">Review queue</Link></div>{inspections.length === 0 ? <div className="p-5"><EmptyState title="No equipment awaiting inspection" /></div> : <ul className="divide-y divide-slate-100">{inspections.slice(0, 5).map((item) => <li key={item.equipment._id} className="flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-slate-50"><div><p className="text-sm font-medium text-slate-800">{item.equipment.name}</p><p className="mt-1 text-xs text-slate-500">{item.equipment.equipmentCode} · {item.latestConditionReport?.reportedBy?.name || 'Student report pending'}</p></div><span className="status-badge status-inspection-required">Needs review</span></li>)}</ul>}</section>
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"><div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4"><AlertTriangle size={17} className="text-rose-600" /><h2 className="font-semibold text-slate-900">Overdue returns</h2></div>{overdue.length === 0 ? <div className="p-5"><EmptyState title="No overdue equipment" description="Active checkouts past their expected return time appear here." /></div> : <ul className="divide-y divide-slate-100">{overdue.map((item) => <li key={item._id} className="flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-slate-50"><div><p className="text-sm font-medium text-slate-800">{item.equipment?.name}</p><p className="mt-1 text-xs text-slate-500">{item.student?.name} · due {formatDate(item.expectedReturnAt)}</p></div><span className="status-badge status-maintenance">Overdue</span></li>)}</ul>}</section>
      </div>
    </div>
  )
}
