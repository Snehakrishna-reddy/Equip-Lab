import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, QrCode, ScanLine } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { getEquipmentByCode } from '../services/equipment.service'
import { getMyTransactions, checkoutEquipment, returnEquipment } from '../services/transaction.service'
import { listBookings } from '../services/booking.service'
import { EmptyState, ErrorMessage, LoadingState, StatusBadge } from '../components/PageState'
import { getErrorMessage } from '../utils/pageHelpers'

function createChecklist(equipment) {
  return (equipment?.checklistTemplate || []).map(({ item }) => ({
    item,
    result: 'ok',
    notes: '',
  }))
}

export default function ScanCheckoutReturn() {
  const [code, setCode] = useState('')
  const [equipment, setEquipment] = useState(null)
  const [transactions, setTransactions] = useState([])
  const [bookings, setBookings] = useState([])
  const [selectedTransaction, setSelectedTransaction] = useState('')
  const [action, setAction] = useState('checkout')
  const [acknowledgePendingInspection, setAcknowledgePendingInspection] = useState(false)
  const [hasIssue, setHasIssue] = useState(false)
  const [description, setDescription] = useState('')
  const [evidenceUrl, setEvidenceUrl] = useState('')
  const [checklistResults, setChecklistResults] = useState([])
  const [loading, setLoading] = useState(true)
  const [searching, setSearching] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadTransactions = useCallback(async () => {
    try {
      const [transactionResponse, bookingResponse] = await Promise.all([
        getMyTransactions(),
        listBookings(),
      ])
      setTransactions(transactionResponse.data.transactions || [])
      setBookings(bookingResponse.data.bookings || [])
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load your active transactions.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void Promise.resolve().then(loadTransactions) }, [loadTransactions])

  const activeTransactions = useMemo(
    () => transactions.filter((item) => ['active', 'overdue'].includes(item.status)),
    [transactions],
  )
  const approvedBookings = useMemo(
    () => bookings.filter((item) => item.status === 'approved' && item.equipment?._id === equipment?._id),
    [bookings, equipment],
  )

  const pendingInspection = equipment?.availabilityStatus === 'returned_pending_inspection'
  const inspectionBlocksCheckout = pendingInspection && equipment?.requireInspectionBeforeCheckout
  async function findEquipment(event) {
    event.preventDefault()
    const equipmentCode = code.trim()
    if (!equipmentCode) return
    setSearching(true)
    setError('')
    setMessage('')
    setEquipment(null)
    try {
      const { data } = await getEquipmentByCode(equipmentCode)
      setEquipment(data.equipment)
      setChecklistResults(createChecklist(data.equipment))
      setHasIssue(false)
      setDescription('')
      setEvidenceUrl('')
      setAcknowledgePendingInspection(false)
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Equipment was not found. Check the code and try again.'))
    } finally {
      setSearching(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    setSubmitting(true)
    const report = { hasIssue, checklistResults, ...(description.trim() && { description: description.trim() }), ...(evidenceUrl.trim() && { evidenceUrl: evidenceUrl.trim() }) }
    try {
      if (action === 'checkout') {
        await checkoutEquipment({
          bookingId: selectedTransaction,
          acknowledgePendingInspection,
          initialReport: report,
        })
        setMessage('Equipment checked out. Your initial condition report has been saved.')
      } else {
        await returnEquipment({ transactionId: selectedTransaction, returnReport: report })
        setMessage(hasIssue
          ? 'Return recorded. The equipment is flagged for incharge inspection.'
          : 'Return recorded. The equipment is pending inspection; it has not been marked verified.')
      }
      await loadTransactions()
      setEquipment(null)
      setCode('')
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not complete this equipment action.'))
    } finally {
      setSubmitting(false)
    }
  }

  function setEquipmentAction(nextAction) {
    setAction(nextAction)
    setSelectedTransaction('')
  }

  if (loading) return <LoadingState label="Loading your transactions…" />

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div><p className="text-sm font-semibold text-brand-700">QR checkout & return</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Equipment handoff</h1><p className="mt-1 text-sm text-slate-500">Scan the equipment label or enter its code to start a checkout or return report.</p></div>
      <ErrorMessage message={error} />
      {message && <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={18} className="mt-0.5 shrink-0" />{message}</div>}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2"><QrCode size={18} className="text-brand-600" /><h2 className="font-semibold text-slate-900">Find equipment</h2></div>
        <form onSubmit={findEquipment} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <label className="sr-only" htmlFor="equipment-code">Equipment code</label>
          <input id="equipment-code" value={code} onChange={(event) => setCode(event.target.value)} placeholder="Scan QR code or enter code, e.g. EQ-001" className="min-w-0 flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-blue-100" />
          <button disabled={searching || !code.trim()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 py-3 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"><ScanLine size={17} />{searching ? 'Searching…' : 'Find equipment'}</button>
        </form>
        <p className="mt-2 text-xs text-slate-500">Desktop testing: enter an equipment code manually. QR camera scanning is simulated by looking up the QR payload.</p>
      </section>

      {equipment && (
        <section className="grid gap-5 lg:grid-cols-[1fr_300px]">
          <div className="space-y-5">
            <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{equipment.equipmentCode} · {equipment.category}</p><h2 className="mt-1 text-lg font-semibold text-slate-900">{equipment.name}</h2><p className="mt-1 text-sm text-slate-500">{equipment.location}</p></div><QRCodeSVG value={equipment.equipmentCode} size={86} /></div>
              <div className="mt-4 flex flex-wrap gap-2"><StatusBadge label="Availability" status={equipment.availabilityStatus} /><StatusBadge label="Student condition" status={equipment.studentReportedCondition} /><StatusBadge label="Inspection" status={equipment.inspectionStatus} /></div>
            </article>

            {pendingInspection && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5">
                <div className="flex items-start gap-3"><AlertTriangle size={21} className="mt-0.5 shrink-0 text-amber-700" /><div><h2 className="font-semibold text-amber-950">Pending inspection warning</h2><p className="mt-1 text-sm leading-6 text-amber-900">This equipment has been returned by a student but has not yet been officially inspected. A student report of “no issue” is not an incharge verification.</p>{inspectionBlocksCheckout && <p className="mt-2 text-sm font-semibold text-rose-700">Inspection is required before this item may be checked out.</p>}</div></div>
                {!inspectionBlocksCheckout && <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-amber-200 bg-white/70 p-3 text-sm text-amber-950"><input type="checkbox" checked={acknowledgePendingInspection} onChange={(event) => setAcknowledgePendingInspection(event.target.checked)} className="mt-0.5 size-4 accent-amber-600" /><span><strong>Required acknowledgment:</strong> I understand this item is still pending incharge inspection and accept its current recorded condition.</span></label>}
              </div>
            )}

            <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="font-semibold text-slate-900">{action === 'checkout' ? 'Initial condition report' : 'Return condition report'}</h2>
              <p className="mt-1 text-xs text-slate-500">This report is saved as a new immutable student record and never changes inspection records.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => setEquipmentAction('checkout')} className={`rounded-lg px-3 py-2 text-sm font-semibold ${action === 'checkout' ? 'bg-brand-50 text-brand-700 ring-1 ring-brand-200' : 'bg-slate-100 text-slate-600'}`}>Checkout</button>
                <button type="button" onClick={() => setEquipmentAction('return')} className={`rounded-lg px-3 py-2 text-sm font-semibold ${action === 'return' ? 'bg-brand-50 text-brand-700 ring-1 ring-brand-200' : 'bg-slate-100 text-slate-600'}`}>Return</button>
              </div>
              <label className="mt-4 block text-sm font-medium text-slate-700">{action === 'checkout' ? 'Approved booking' : 'Active transaction'}
                <select required value={selectedTransaction} onChange={(event) => setSelectedTransaction(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm">
                  <option value="">Select a {action === 'checkout' ? 'booking' : 'transaction'}</option>
                  {(action === 'checkout' ? approvedBookings : activeTransactions.filter((item) => item.equipment?._id === equipment._id)).map((item) => <option key={item._id} value={action === 'checkout' ? item._id : item._id}>{item.equipment?.name} · due {new Date(action === 'checkout' ? item.endTime : item.expectedReturnAt).toLocaleDateString('en-GB')}</option>)}
                </select>
              </label>
              {checklistResults.length > 0 && <fieldset className="mt-5 space-y-3"><legend className="text-sm font-semibold text-slate-800">Equipment checklist</legend>{checklistResults.map((item, index) => <div key={`${item.item}-${index}`} className="grid gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-[1fr_150px]"><label className="text-sm text-slate-700">{item.item}<input value={item.notes} onChange={(event) => setChecklistResults((current) => current.map((entry, entryIndex) => entryIndex === index ? { ...entry, notes: event.target.value } : entry))} placeholder="Optional notes" className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs" /></label><label className="text-xs text-slate-600">Result<select value={item.result} onChange={(event) => setChecklistResults((current) => current.map((entry, entryIndex) => entryIndex === index ? { ...entry, result: event.target.value } : entry))} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm"><option value="ok">OK</option><option value="issue">Issue</option><option value="not_checked">Not checked</option></select></label></div>)}</fieldset>}
              <label className="mt-4 flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={hasIssue} onChange={(event) => setHasIssue(event.target.checked)} className="size-4 accent-rose-600" />I found an issue with this equipment</label>
              <label className="mt-4 block text-sm font-medium text-slate-700">Condition details<textarea rows={3} maxLength={2000} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" placeholder="Describe the current condition or reported issue" /></label>
              <label className="mt-3 block text-sm font-medium text-slate-700">Evidence URL <span className="font-normal text-slate-400">(optional)</span><input type="url" maxLength={2048} value={evidenceUrl} onChange={(event) => setEvidenceUrl(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" placeholder="https://…" /></label>
              <button disabled={submitting || (pendingInspection && action === 'checkout' && !inspectionBlocksCheckout && !acknowledgePendingInspection) || inspectionBlocksCheckout} className="mt-5 w-full rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50">{submitting ? 'Saving report…' : action === 'checkout' ? 'Confirm checkout' : 'Submit return report'}</button>
            </form>
          </div>

          <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-slate-900">Your active items</h2>
            <p className="mt-1 text-xs text-slate-500">Choose an active transaction when returning equipment.</p>
            {activeTransactions.length === 0 ? <div className="mt-4"><EmptyState title="No active checkouts" /></div> : <ul className="mt-4 space-y-3">{activeTransactions.map((transaction) => <li key={transaction._id} className="rounded-xl bg-slate-50 p-3"><p className="text-sm font-medium text-slate-800">{transaction.equipment?.name}</p><p className="mt-1 text-xs text-slate-500">{transaction.equipment?.equipmentCode}</p><button type="button" onClick={() => { setAction('return'); setSelectedTransaction(transaction._id) }} className="mt-2 text-xs font-semibold text-brand-700 hover:underline">Select for return</button></li>)}</ul>}
          </aside>
        </section>
      )}
    </div>
  )
}
