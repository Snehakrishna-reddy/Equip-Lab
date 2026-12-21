import { useCallback, useEffect, useState } from 'react'
import { CalendarDays, X } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { cancelBooking, listBookings } from '../services/booking.service'
import { useAuth } from '../context/useAuth'
import { EmptyState, ErrorMessage, LoadingState } from '../components/PageState'
import { formatDateTime, getErrorMessage } from '../utils/pageHelpers'

export default function Bookings() {
  const { user } = useAuth()
  const location = useLocation()
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    try {
      const { data } = await listBookings()
      setBookings(data.bookings || [])
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load bookings.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void Promise.resolve().then(load) }, [load])

  async function handleCancel(id) {
    setBusy(id)
    setError('')
    try {
      await cancelBooking(id)
      setBookings((current) => current.map((booking) => booking._id === id ? { ...booking, status: 'cancelled' } : booking))
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not cancel this booking.'))
    } finally {
      setBusy('')
    }
  }

  if (loading) return <LoadingState label="Loading bookings…" />

  return (
    <div className="space-y-6">
      <div><p className="text-sm font-semibold text-brand-700">Reservations</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Equipment bookings</h1><p className="mt-1 text-sm text-slate-500">Review booking requests and their current decisions.</p></div>
      <ErrorMessage message={error} onRetry={load} />
      {location.state?.bookingSubmitted && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Booking request submitted. Your bookings have been refreshed.</p>}
      {bookings.length === 0 ? <EmptyState title="No bookings yet" description="Reservation requests will appear here." /> : <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="divide-y divide-slate-100">{bookings.map((booking) => <article key={booking._id} className="flex flex-wrap items-center justify-between gap-4 p-5"><div className="flex min-w-0 items-start gap-3"><span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-brand-700"><CalendarDays size={17} /></span><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900">{booking.equipment?.name || 'Equipment'}</p><p className="mt-1 text-xs text-slate-500">{formatDateTime(booking.startTime)} – {formatDateTime(booking.endTime)}</p><p className="mt-1 text-xs text-slate-600">{booking.purpose}{user?.role !== 'student' && booking.student?.name ? ` · ${booking.student.name}` : ''}</p></div></div><div className="flex flex-wrap items-center gap-3"><span className={`status-badge status-${booking.status}`}>{booking.status}</span>{user?.role === 'student' && booking.status === 'approved' && booking.equipment?.equipmentCode && <Link to={`/checkout?equipmentCode=${encodeURIComponent(booking.equipment.equipmentCode)}&bookingId=${booking._id}`} className="rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-brand-700">Take Equipment (Checkout Checklist)</Link>}{user?.role === 'student' && ['pending', 'approved'].includes(booking.status) && <button disabled={busy === booking._id} onClick={() => handleCancel(booking._id)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"><X size={14} /> Cancel</button>}</div></article>)}</div></div>}
    </div>
  )
}
