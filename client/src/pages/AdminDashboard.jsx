import { useCallback, useEffect, useState } from 'react'
import { Activity, Check, Package, Plus, Wrench, X } from 'lucide-react'
import { createEquipment, listEquipment } from '../services/equipment.service'
import { getDashboardSummary } from '../services/dashboard.service'
import { getPendingStudents, updateStudentStatus } from '../services/user.service'
import { EmptyState, ErrorMessage, LoadingState } from '../components/PageState'
import { getErrorMessage } from '../utils/pageHelpers'

const emptyForm = {
  equipmentCode: '',
  name: '',
  category: '',
  location: '',
  description: '',
  requireInspectionBeforeCheckout: false,
  checklistTemplate: [],
}

export default function AdminDashboard() {
  const [summary, setSummary] = useState({})
  const [equipment, setEquipment] = useState([])
  const [pendingStudents, setPendingStudents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [checklistText, setChecklistText] = useState('')
  const [saving, setSaving] = useState(false)
  const [busyStudent, setBusyStudent] = useState('')
  const [message, setMessage] = useState('')

  const load = useCallback(async () => {
    try {
      const [dashboardResponse, equipmentResponse, studentsResponse] = await Promise.all([
        getDashboardSummary(),
        listEquipment({ limit: 100 }),
        getPendingStudents(),
      ])
      setSummary(dashboardResponse.data.summary || {})
      setEquipment(equipmentResponse.data.items || [])
      setPendingStudents(studentsResponse.data.users || [])
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load the admin dashboard.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void Promise.resolve().then(load) }, [load])

  async function submitEquipment(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    const checklistTemplate = checklistText.split('\n').map((item) => item.trim()).filter(Boolean).map((item) => ({ item, required: true }))
    try {
      const { data } = await createEquipment({ ...form, checklistTemplate })
      setEquipment((current) => [...current, data.equipment])
      setMessage(`${data.equipment.name} was added to inventory.`)
      setModalOpen(false)
      setForm(emptyForm)
      setChecklistText('')
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not add equipment.'))
    } finally {
      setSaving(false)
    }
  }

  async function decideStudent(studentId, accountStatus) {
    setBusyStudent(studentId)
    setError('')
    setMessage('')
    try {
      await updateStudentStatus(studentId, accountStatus)
      const student = pendingStudents.find((item) => item._id === studentId)
      setPendingStudents((current) => current.filter((item) => item._id !== studentId))
      setMessage(`${student?.name || 'Student'} registration ${accountStatus}.`)
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not update this student account.'))
    } finally {
      setBusyStudent('')
    }
  }

  if (loading) return <LoadingState label="Loading inventory overview…" />

  const availableCount = equipment.filter((item) => item.availabilityStatus === 'available').length
  const maintenanceCount = equipment.filter((item) => item.availabilityStatus === 'maintenance').length
  const inspectionCount = equipment.filter((item) => ['pending', 'issue_confirmed'].includes(item.inspectionStatus) || item.availabilityStatus === 'inspection_required').length

  return (
    <div className="space-y-7">
      <ErrorMessage message={error} onRetry={load} />
      {message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</p>}
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-semibold text-brand-700">Administration</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Inventory overview</h1><p className="mt-1 text-sm text-slate-500">Monitor equipment health and maintain the lab catalog.</p></div><button onClick={() => setModalOpen(true)} className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"><Plus size={17} /> Add equipment</button></div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[['Total equipment', equipment.length, Package, 'bg-blue-50 text-brand-700'], ['Available', availableCount, Activity, 'bg-emerald-50 text-emerald-700'], ['In maintenance', maintenanceCount, Wrench, 'bg-rose-50 text-rose-700'], ['Inspection queue', inspectionCount, Activity, 'bg-amber-50 text-amber-700'], ['Pending bookings', summary.pendingBookings || 0, Activity, 'bg-slate-100 text-slate-700']].map(([label, value, Icon, style]) => <article key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm text-slate-500">{label}</p><span className={`grid size-9 place-items-center rounded-xl ${style}`}><Icon size={17} /></span></div><p className="mt-3 text-3xl font-semibold text-slate-950">{value}</p></article>)}</div>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">Pending Student Approvals</h2><p className="mt-1 text-xs text-slate-500">Review newly registered student accounts before they can sign in.</p></div>{pendingStudents.length === 0 ? <div className="p-5"><EmptyState title="No student registrations awaiting approval" /></div> : <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Student</th><th className="px-5 py-3">Email</th><th className="px-5 py-3">Department</th><th className="px-5 py-3">Roll number</th><th className="px-5 py-3">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{pendingStudents.map((student) => <tr key={student._id}><td className="px-5 py-3 font-medium text-slate-800">{student.name}</td><td className="px-5 py-3 text-slate-600">{student.email}</td><td className="px-5 py-3 text-slate-600">{student.department || '—'}</td><td className="px-5 py-3 text-slate-600">{student.rollNumber || '—'}</td><td className="px-5 py-3"><div className="flex gap-2"><button disabled={busyStudent === student._id} onClick={() => decideStudent(student._id, 'approved')} className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"><Check size={14} /> Approve</button><button disabled={busyStudent === student._id} onClick={() => decideStudent(student._id, 'rejected')} className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"><X size={14} /> Reject</button></div></td></tr>)}</tbody></table></div>}</section>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">Equipment inventory</h2><p className="mt-1 text-xs text-slate-500">Separate availability, student-reported condition, and inspection states</p></div>{equipment.length === 0 ? <div className="p-5"><EmptyState title="No equipment in inventory" description="Add your first lab item to start tracking it." /></div> : <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Code</th><th className="px-5 py-3">Equipment</th><th className="px-5 py-3">Location</th><th className="px-5 py-3">Availability</th><th className="px-5 py-3">Inspection</th></tr></thead><tbody className="divide-y divide-slate-100">{equipment.map((item) => <tr key={item._id}><td className="px-5 py-3 font-mono text-xs text-slate-600">{item.equipmentCode}</td><td className="px-5 py-3"><p className="font-medium text-slate-800">{item.name}</p><p className="text-xs text-slate-500">{item.category}</p></td><td className="px-5 py-3 text-slate-600">{item.location}</td><td className="px-5 py-3"><span className={`status-badge status-${item.availabilityStatus.replaceAll('_', '-')}`}>{item.availabilityStatus.replaceAll('_', ' ')}</span></td><td className="px-5 py-3"><span className={`status-badge status-${item.inspectionStatus.replaceAll('_', '-')}`}>{item.inspectionStatus.replaceAll('_', ' ')}</span></td></tr>)}</tbody></table></div>}</section>
      {modalOpen && <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false) }}><section role="dialog" aria-modal="true" aria-labelledby="add-equipment-title" className="my-auto w-full max-w-xl rounded-2xl bg-white shadow-2xl"><div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 id="add-equipment-title" className="font-semibold text-slate-900">Add equipment</h2><p className="mt-1 text-xs text-slate-500">Create a new item in the lab inventory.</p></div><button onClick={() => setModalOpen(false)} aria-label="Close dialog" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={18} /></button></div><form onSubmit={submitEquipment} className="grid gap-4 p-5 sm:grid-cols-2"><label className="text-xs font-medium text-slate-600">Equipment code<input required maxLength={100} value={form.equipmentCode} onChange={(event) => setForm({ ...form, equipmentCode: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" placeholder="EQ-006" /></label><label className="text-xs font-medium text-slate-600">Name<input required maxLength={200} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" placeholder="Digital Oscilloscope" /></label><label className="text-xs font-medium text-slate-600">Category<input required maxLength={100} value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" placeholder="Electronics" /></label><label className="text-xs font-medium text-slate-600">Location<input required maxLength={200} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" placeholder="Electronics Lab - Bench 1" /></label><label className="text-xs font-medium text-slate-600 sm:col-span-2">Description<textarea rows={2} maxLength={2000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><label className="text-xs font-medium text-slate-600 sm:col-span-2">Checklist template <span className="font-normal text-slate-400">(one item per line)</span><textarea rows={3} value={checklistText} onChange={(event) => setChecklistText(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" placeholder={'Power cable present\nDisplay undamaged\nProbe set included'} /></label><label className="flex items-start gap-2 text-sm text-slate-700 sm:col-span-2"><input type="checkbox" checked={form.requireInspectionBeforeCheckout} onChange={(event) => setForm({ ...form, requireInspectionBeforeCheckout: event.target.checked })} className="mt-0.5 size-4 accent-brand-600" /><span><strong>Require inspection before checkout</strong><span className="mt-0.5 block text-xs text-slate-500">Block checkout when equipment awaits an incharge inspection.</span></span></label><div className="flex justify-end gap-2 border-t border-slate-100 pt-4 sm:col-span-2"><button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancel</button><button disabled={saving} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">{saving ? 'Saving…' : 'Add equipment'}</button></div></form></section></div>}
    </div>
  )
}
