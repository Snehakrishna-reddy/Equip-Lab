import { useCallback, useEffect, useState } from 'react'
import { ClipboardCheck, UserRound } from 'lucide-react'
import { getPendingInspections, submitInspection } from '../services/inspection.service'
import { EmptyState, ErrorMessage, LoadingState, StatusBadge } from '../components/PageState'
import { formatDateTime, getErrorMessage, readableStatus } from '../utils/pageHelpers'

const outcomes = [
  ['verified', 'Verified — no issue found'],
  ['issue_confirmed', 'Issue confirmed — keep unavailable'],
  ['issue_not_confirmed', 'Issue not confirmed — return to service'],
  ['sent_to_maintenance', 'Send to maintenance'],
]

function StudentReport({ report, heading }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
      <div className="flex items-start justify-between gap-2"><h3 className="text-sm font-semibold text-slate-800">{heading}</h3>{report && <span className={`status-badge ${report.hasIssue ? 'status-issue-reported' : 'status-no-issue'}`}>{report.hasIssue ? 'Issue reported' : 'No issue reported'}</span>}</div>
      {!report ? <p className="mt-3 text-sm text-slate-500">No student report is available.</p> : <>
        <p className="mt-2 flex items-center gap-1 text-xs text-slate-500"><UserRound size={13} /> {report.reportedBy?.name || 'Student'} · {formatDateTime(report.createdAt)}</p>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-5 text-slate-700">{report.description || 'No additional notes.'}</p>
        {report.checklistResults?.length > 0 && <ul className="mt-3 space-y-1 border-t border-slate-200 pt-2">{report.checklistResults.map((item, index) => <li key={`${item.item}-${index}`} className="flex justify-between gap-2 text-xs"><span className="text-slate-600">{item.item}</span><span className="font-medium text-slate-800">{item.result}{item.notes ? ` · ${item.notes}` : ''}</span></li>)}</ul>}
        {report.evidenceImage && <a className="mt-3 inline-block" href={report.evidenceImage} target="_blank" rel="noreferrer"><img src={report.evidenceImage} alt={`${heading} evidence`} className="h-28 w-40 rounded-lg border border-slate-200 object-cover" /><span className="mt-1 block text-xs font-semibold text-brand-700">View uploaded evidence</span></a>}
        {report.evidenceUrl && <a className="mt-3 inline-block text-xs font-semibold text-brand-700 hover:underline" href={report.evidenceUrl} target="_blank" rel="noreferrer">View evidence</a>}
      </>}
    </article>
  )
}

export default function PendingInspections() {
  const [items, setItems] = useState([])
  const [forms, setForms] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [submitting, setSubmitting] = useState('')

  const load = useCallback(async () => {
    try {
      const { data } = await getPendingInspections()
      setItems(data.pending || [])
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load the inspection queue.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void Promise.resolve().then(load) }, [load])

  function updateForm(equipmentId, changes) {
    setForms((current) => ({ ...current, [equipmentId]: { outcome: 'verified', ...(current[equipmentId] || {}), ...changes } }))
  }

  async function submit(item) {
    const equipmentId = item.equipment._id
    const form = forms[equipmentId] || { outcome: 'verified', notes: '', actionTaken: '' }
    setSubmitting(equipmentId)
    setError('')
    setSuccess('')
    try {
      await submitInspection({
        equipment: equipmentId,
        ...(item.previousConditionReport?._id && { previousReport: item.previousConditionReport._id }),
        ...(item.latestConditionReport?._id && { currentReport: item.latestConditionReport._id }),
        outcome: form.outcome,
        ...(form.notes?.trim() && { notes: form.notes.trim() }),
        ...(form.actionTaken?.trim() && { actionTaken: form.actionTaken.trim() }),
      })
      setItems((current) => current.filter((entry) => entry.equipment._id !== equipmentId))
      const hasReports = item.latestConditionReport || item.previousConditionReport
      setSuccess(hasReports
        ? `Inspection recorded for ${item.equipment.name}. Student reports were preserved.`
        : `Inspection recorded for ${item.equipment.name}.`)
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not submit inspection.'))
    } finally {
      setSubmitting('')
    }
  }

  if (loading) return <LoadingState label="Loading pending inspections…" />

  return (
    <div className="space-y-6">
      <div><p className="text-sm font-semibold text-brand-700">Condition verification</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Pending inspections</h1><p className="mt-1 text-sm text-slate-500">Compare student reports side by side. Inspections are separate, append-only records.</p></div>
      <ErrorMessage message={error} onRetry={load} />
      {success && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{success}</p>}
      {items.length === 0 ? <EmptyState title="Inspection queue is clear" description="Returned equipment and reported issues will appear here." /> : <div className="space-y-5">{items.map((item) => {
        const id = item.equipment._id
        const form = forms[id] || { outcome: 'verified', notes: '', actionTaken: '' }
        return <section key={id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4"><div><p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{item.equipment.equipmentCode} · {item.equipment.category}</p><h2 className="mt-1 text-lg font-semibold text-slate-900">{item.equipment.name}</h2><p className="mt-1 text-xs text-slate-500">{item.equipment.location}</p></div><div className="flex flex-wrap gap-2"><StatusBadge label="Availability" status={item.equipment.availabilityStatus} /><StatusBadge label="Inspection" status={item.equipment.inspectionStatus} /></div></div>
          <div className="grid gap-4 p-5 lg:grid-cols-2"><StudentReport heading="Latest student report" report={item.latestConditionReport} /><StudentReport heading="Previous student report" report={item.previousConditionReport} /></div>
          <div className="border-t border-slate-100 bg-slate-50/70 p-5"><div className="mb-4 flex items-center gap-2"><ClipboardCheck size={17} className="text-teal-700" /><h3 className="text-sm font-semibold text-slate-900">Record incharge inspection</h3></div><div className="grid gap-3 md:grid-cols-3"><label className="text-xs font-medium text-slate-600 md:col-span-1">Inspection outcome<select value={form.outcome} onChange={(event) => updateForm(id, { outcome: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand-500 focus:ring-4 focus:ring-blue-100">{outcomes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="text-xs font-medium text-slate-600 md:col-span-1">Notes<textarea rows={2} maxLength={2000} value={form.notes || ''} onChange={(event) => updateForm(id, { notes: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand-500 focus:ring-4 focus:ring-blue-100" placeholder="Inspection observations" /></label><label className="text-xs font-medium text-slate-600 md:col-span-1">Action taken<textarea rows={2} maxLength={2000} value={form.actionTaken || ''} onChange={(event) => updateForm(id, { actionTaken: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand-500 focus:ring-4 focus:ring-blue-100" placeholder="Repair, release, or follow-up" /></label></div><button disabled={submitting === id} onClick={() => submit(item)} className="mt-4 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50">{submitting === id ? 'Saving inspection…' : `Submit ${readableStatus(form.outcome)}`}</button></div>
        </section>
      })}</div>}
    </div>
  )
}
