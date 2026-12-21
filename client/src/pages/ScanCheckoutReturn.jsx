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
  const [evidenceImage, setEvidenceImage] = useState('')
  const [evidenceFileName, setEvidenceFileName] = useState('')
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

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const equipmentCode = params.get('equipmentCode')
    const bookingId = params.get('bookingId')
    if (!equipmentCode || !bookingId) return

    let active = true
    getEquipmentByCode(equipmentCode)
      .then(({ data }) => {
        if (!active) return
        setEquipment(data.equipment)
        setCode(equipmentCode)
        setChecklistResults(createChecklist(data.equipment))
        setSelectedTransaction(bookingId)
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError, 'Could not load the approved booking equipment.'))
      })
    return () => { active = false }
  }, [])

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
      setEvidenceImage('')
      setEvidenceFileName('')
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
    const report = { hasIssue, checklistResults, ...(description.trim() && { description: description.trim() }), ...(evidenceImage && { evidenceImage }) }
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

  async function handleEvidenceFile(event) {
    const file = event.target.files?.[0]
    setError('')
    if (!file) {
      setEvidenceImage('')
      setEvidenceFileName('')
      return
    }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Choose a PNG, JPEG, or WebP image.')
      event.target.value = ''
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Evidence image must be 5 MB or smaller.')
      event.target.value = ''
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEvidenceImage(reader.result)
        setEvidenceFileName(file.name)
      } else {
        setError('Could not read the selected image.')
      }
    }
    reader.onerror = () => setError('Could not read the selected image.')
    reader.readAsDataURL(file)
  }

  const selectedReturnTransaction = action === 'return'
    ? activeTransactions.find((item) => item._id === selectedTransaction)
    : null
  const initialReport = selectedReturnTransaction?.initialReport
  if (loading) return <LoadingState label="Loading your transactions…" />

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div><p className="text-sm font-semibold text-brand-700">QR checkout & return</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Equipment handoff</h1><p className="mt-1 text-sm text-slate-500">Scan the equipment label or enter its code to start a checkout or return report.</p></div>
      <ErrorMessage message={error} />
      {message && <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={18} className="mt-0.5 shrink-0" />{message}</div>}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2"><QrCode size={18} className="text-brand-600" /><h2 className="font-semibold text-slate-900">Find equipment</h2></div>
        <form onSubmit={findEquipment} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <label className="sr-only" htmlFor="equipment-code">Equipment code</label>
          <input id="equipment-code" value={code} onChange={(event) => setCode(event.target.value)} placeholder="Scan QR code or enter code, e.g. EQ-001" className="min-w-0 flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-blue-100" />
          <button disabled={searching || !code.trim()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900 disabled:cursor-not-allowed disabled:opacity-50"><ScanLine size={17} />{searching ? 'Searching…' : 'Find equipment'}</button>
        </form>
        <p className="mt-2 text-xs text-slate-500">Desktop testing: enter an equipment code manually. QR camera scanning is simulated by looking up the QR payload.</p>
      </section>

      {equipment && (
        <section className="grid gap-5 lg:grid-cols-[1fr_300px]">
          <div className="space-y-5">
            <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{equipment.equipmentCode} · {equipment.category}</p><h2 className="mt-1 text-lg font-semibold text-slate-900">{equipment.name}</h2><p className="mt-1 text-sm text-slate-500">{equipment.location}</p></div><QRCodeSVG value={equipment.equipmentCode} size={86} /></div>
              <div className="mt-4 flex flex-wrap gap-2"><StatusBadge label="Availability" status={equipment.availabilityStatus} /><StatusBadge label="Student condition" status={equipment.studentReportedCondition} /><StatusBadge label="Inspection" status={equipment.inspectionStatus} /></div>
            </article>

            {pendingInspection && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5">
                <div className="flex items-start gap-3"><AlertTriangle size={21} className="mt-0.5 shrink-0 text-amber-700" /><div><h2 className="font-semibold text-amber-950">Pending inspection warning</h2><p className="mt-1 text-sm leading-6 text-amber-900">This equipment has been returned by a student but has not yet been officially inspected. A student report of “no issue” is not an incharge verification.</p>{inspectionBlocksCheckout && <p className="mt-2 text-sm font-semibold text-rose-700">Inspection is required before this item may be checked out.</p>}</div></div>
                {!inspectionBlocksCheckout && <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-amber-200 bg-white/70 p-3 text-sm text-amber-950"><input type="checkbox" checked={acknowledgePendingInspection} onChange={(event) => setAcknowledgePendingInspection(event.target.checked)} className="mt-0.5 size-4 accent-amber-600" /><span><strong>Required acknowledgment:</strong> I understand this item is still pending incharge inspection and accept its current recorded condition.</span></label>}
              </div>
            )}

            <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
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
              {action === 'return' && selectedReturnTransaction && <section className="mt-4 rounded-xl border border-blue-200 bg-blue-50/60 p-4" aria-label="Condition recorded at checkout">
                <h3 className="text-sm font-semibold text-slate-900">Condition You Recorded at Checkout</h3>
                {!initialReport ? <p className="mt-2 text-sm text-slate-600">No initial checkout report is available for this transaction.</p> : <>
                  <p className="mt-2 text-xs font-semibold text-slate-700">{initialReport.hasIssue ? 'Issue reported at checkout' : 'No issue reported at checkout'}</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{initialReport.description || 'No additional notes.'}</p>
                  {initialReport.checklistResults?.length > 0 && <ul className="mt-3 space-y-1 border-t border-blue-200 pt-2">{initialReport.checklistResults.map((item, index) => <li key={`${item.item}-${index}`} className="flex justify-between gap-2 text-xs"><span className="text-slate-600">{item.item}</span><span className="text-right font-medium text-slate-800">{item.result}{item.notes ? ` · ${item.notes}` : ''}</span></li>)}</ul>}
                  {initialReport.evidenceImage && <a className="mt-3 inline-block" href={initialReport.evidenceImage} target="_blank" rel="noreferrer"><img src={initialReport.evidenceImage} alt="Condition evidence from checkout" className="h-28 w-40 rounded-lg border border-slate-200 object-cover" /><span className="mt-1 block text-xs font-semibold text-brand-700">View checkout photo</span></a>}
                  {initialReport.evidenceUrl && <a className="mt-2 block text-xs font-semibold text-brand-700 hover:underline" href={initialReport.evidenceUrl} target="_blank" rel="noreferrer">View checkout evidence</a>}
                </>}
              </section>}
              {checklistResults.length > 0 && <fieldset className="mt-5 space-y-3"><legend className="text-sm font-semibold text-slate-800">Equipment checklist</legend>{checklistResults.map((item, index) => <div key={`${item.item}-${index}`} className="grid gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-[1fr_150px]"><label className="text-sm text-slate-700">{item.item}<input value={item.notes} onChange={(event) => setChecklistResults((current) => current.map((entry, entryIndex) => entryIndex === index ? { ...entry, notes: event.target.value } : entry))} placeholder="Optional notes" className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs" /></label><label className="text-xs text-slate-600">Result<select value={item.result} onChange={(event) => setChecklistResults((current) => current.map((entry, entryIndex) => entryIndex === index ? { ...entry, result: event.target.value } : entry))} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm"><option value="ok">OK</option><option value="issue">Issue</option><option value="not_checked">Not checked</option></select></label></div>)}</fieldset>}
              <label className="mt-4 flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={hasIssue} onChange={(event) => setHasIssue(event.target.checked)} className="size-4 accent-rose-600" />I found an issue with this equipment</label>
              <label className="mt-4 block text-sm font-medium text-slate-700">Condition details<textarea rows={3} maxLength={2000} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" placeholder="Describe the current condition or reported issue" /></label>
              <label className="mt-3 block text-sm font-medium text-slate-700">Photo evidence <span className="font-normal text-slate-400">(optional · PNG, JPEG, or WebP · max 5 MB)</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleEvidenceFile} className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-200" /></label>
              {evidenceImage && <div className="mt-3 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3"><img src={evidenceImage} alt="Selected condition evidence preview" className="size-20 rounded-lg border border-slate-200 object-cover" /><div className="min-w-0"><p className="truncate text-sm font-medium text-slate-800">{evidenceFileName}</p><button type="button" onClick={() => { setEvidenceImage(''); setEvidenceFileName('') }} className="mt-1 text-xs font-semibold text-rose-700 hover:underline">Remove photo</button></div></div>}
              <button disabled={submitting || (pendingInspection && action === 'checkout' && !inspectionBlocksCheckout && !acknowledgePendingInspection) || inspectionBlocksCheckout} className="mt-5 w-full rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-50">{submitting ? 'Saving report…' : action === 'checkout' ? 'Confirm checkout' : 'Submit return report'}</button>
            </form>
          </div>

          <aside className="h-fit rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-slate-900">Your active items</h2>
            <p className="mt-1 text-xs text-slate-500">Choose an active transaction when returning equipment.</p>
            {activeTransactions.length === 0 ? <div className="mt-4"><EmptyState title="No active checkouts" /></div> : <ul className="mt-4 space-y-3">{activeTransactions.map((transaction) => <li key={transaction._id} className="rounded-xl bg-slate-50 p-3"><p className="text-sm font-medium text-slate-800">{transaction.equipment?.name}</p><p className="mt-1 text-xs text-slate-500">{transaction.equipment?.equipmentCode}</p><button type="button" onClick={() => { setAction('return'); setSelectedTransaction(transaction._id) }} className="mt-2 text-xs font-semibold text-brand-700 hover:underline">Select for return</button></li>)}</ul>}
          </aside>
        </section>
      )}
    </div>
  )
}
