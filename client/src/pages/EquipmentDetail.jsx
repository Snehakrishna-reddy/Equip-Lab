import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, CalendarPlus, MapPin, QrCode } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { Link, useParams } from 'react-router-dom'
import { getEquipment, getEquipmentHistory } from '../services/equipment.service'
import { createBooking, checkAvailability } from '../services/booking.service'
import { EmptyState, ErrorMessage, LoadingState, StatusBadge } from '../components/PageState'
import { formatDateTime, getErrorMessage, readableStatus } from '../utils/pageHelpers'

export default function EquipmentDetail() {
  const { id } = useParams()
  const [equipment, setEquipment] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [bookingError, setBookingError] = useState('')
  const [bookingMessage, setBookingMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({ startTime: '', endTime: '', purpose: '' })

  const load = useCallback(async () => {
    try {
      const [equipmentResponse, historyResponse] = await Promise.all([
        getEquipment(id),
        getEquipmentHistory(id),
      ])
      setEquipment(equipmentResponse.data.equipment)
      setHistory(historyResponse.data.history || [])
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load this equipment.'))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { void Promise.resolve().then(load) }, [load])

  async function submitBooking(event) {
    event.preventDefault()
    setBookingError('')
    setBookingMessage('')
    setSubmitting(true)
    try {
      const startTime = new Date(form.startTime).toISOString()
      const endTime = new Date(form.endTime).toISOString()
      const availability = await checkAvailability({ equipmentId: id, startTime, endTime })
      if (!availability.data.available) {
        setBookingError('That time overlaps another reservation. Choose a different slot.')
        return
      }
      await createBooking({ equipment: id, startTime, endTime, purpose: form.purpose })
      setBookingMessage('Booking request submitted for approval.')
      setForm({ startTime: '', endTime: '', purpose: '' })
    } catch (requestError) {
      setBookingError(getErrorMessage(requestError, 'Could not submit booking.'))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <LoadingState label="Loading equipment details…" />
  if (error) return <div className="space-y-4"><ErrorMessage message={error} onRetry={load} /><Link to="/equipment" className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700"><ArrowLeft size={16} /> Back to catalog</Link></div>
  if (!equipment) return <EmptyState title="Equipment not found" />

  return (
    <div className="space-y-6">
      <Link to="/equipment" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-brand-700"><ArrowLeft size={16} /> Equipment catalog</Link>
      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{equipment.equipmentCode} · {equipment.category}</p><h1 className="mt-2 text-2xl font-semibold text-slate-950">{equipment.name}</h1><p className="mt-2 flex items-center gap-1 text-sm text-slate-500"><MapPin size={15} /> {equipment.location}</p></div><div className="rounded-2xl border border-slate-200 bg-white p-3 text-center"><QRCodeSVG value={equipment.equipmentCode} size={112} level="M" includeMargin /><p className="mt-2 flex items-center justify-center gap-1 text-[11px] font-medium text-slate-500"><QrCode size={13} /> {equipment.equipmentCode}</p></div></div>
          <p className="mt-6 text-sm leading-6 text-slate-600">{equipment.description || 'No equipment description has been provided.'}</p>
          <div className="mt-5 flex flex-wrap gap-2"><StatusBadge label="Availability" status={equipment.availabilityStatus} /><StatusBadge label="Student condition" status={equipment.studentReportedCondition} /><StatusBadge label="Inspection" status={equipment.inspectionStatus} /></div>
          <div className="mt-6 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2"><div><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Category</p><p className="mt-1 text-sm text-slate-800">{equipment.category}</p></div><div><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Location</p><p className="mt-1 text-sm text-slate-800">{equipment.location}</p></div><div><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Inspection before checkout</p><p className="mt-1 text-sm text-slate-800">{equipment.requireInspectionBeforeCheckout ? 'Required' : 'Not required'}</p></div></div>
          {equipment.checklistTemplate?.length > 0 && <div className="mt-5 border-t border-slate-100 pt-5"><h2 className="text-sm font-semibold text-slate-800">Condition checklist</h2><ul className="mt-2 list-inside list-disc space-y-1 text-sm text-slate-600">{equipment.checklistTemplate.map((entry) => <li key={entry.item}>{entry.item}{entry.required ? ' · required' : ''}</li>)}</ul></div>}
        </section>

        <section className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2"><CalendarPlus size={18} className="text-brand-600" /><h2 className="font-semibold text-slate-900">Request a booking</h2></div>
          <p className="mt-1 text-xs text-slate-500">Select a start and end time. Overlapping requests are rejected.</p>
          <ErrorMessage message={bookingError} />
          {bookingMessage && <p role="status" className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{bookingMessage}</p>}
          <form onSubmit={submitBooking} className="mt-4 space-y-3">
            <label className="block text-xs font-medium text-slate-600">Start time<input type="datetime-local" required value={form.startTime} onChange={(event) => setForm({ ...form, startTime: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
            <label className="block text-xs font-medium text-slate-600">End time<input type="datetime-local" required value={form.endTime} onChange={(event) => setForm({ ...form, endTime: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
            <label className="block text-xs font-medium text-slate-600">Purpose<textarea required maxLength={1000} rows={3} value={form.purpose} onChange={(event) => setForm({ ...form, purpose: event.target.value })} className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="What will you use it for?" /></label>
            <button disabled={submitting} className="w-full rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">{submitting ? 'Checking availability…' : 'Submit booking request'}</button>
          </form>
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4"><p className="text-xs font-semibold uppercase tracking-wide text-teal-700">Equipment Health Passport</p><h2 className="mt-1 text-lg font-semibold text-slate-900">Condition trail</h2><p className="mt-1 text-xs text-slate-500">Student reports and incharge inspections are preserved as separate records.</p></div>
        {history.length === 0 ? <div className="p-5"><EmptyState title="No history yet" description="Equipment reports and inspections will appear here." /></div> : <ol className="divide-y divide-slate-100">{history.map((entry, index) => <li key={entry._id || `${entry.recordType}-${index}`} className="flex gap-4 px-5 py-4"><div className="mt-1 flex flex-col items-center"><span className={`size-2.5 rounded-full ${entry.recordType === 'inspection' ? 'bg-teal-500' : entry.recordType === 'condition_report' ? 'bg-amber-500' : 'bg-blue-500'}`} /><span className="mt-2 h-full w-px bg-slate-200" /></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold text-slate-800">{entry.action || (entry.recordType === 'inspection' ? `Incharge inspection: ${readableStatus(entry.outcome)}` : entry.recordType === 'condition_report' ? `Student condition report: ${readableStatus(entry.reportType)}` : 'Equipment activity')}</p><time className="text-xs text-slate-500">{formatDateTime(entry.timestamp || entry.createdAt)}</time></div><p className="mt-1 text-sm text-slate-600">{entry.description || entry.notes || entry.actionTaken || entry.details?.description || 'Record added to the equipment trail.'}</p>{entry.recordType === 'condition_report' && <p className="mt-1 text-xs text-slate-500">Student-reported issue: {entry.hasIssue ? 'Yes' : 'No'} · {entry.reportedBy?.name || 'Student'}</p>}{entry.recordType === 'inspection' && <p className="mt-1 text-xs text-teal-700">Inspection outcome: {readableStatus(entry.outcome)}</p>}</div></li>)}</ol>}
      </section>
    </div>
  )
}
