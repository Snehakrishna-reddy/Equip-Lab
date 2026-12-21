import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowRight, Search, SlidersHorizontal } from 'lucide-react'
import { Link } from 'react-router-dom'
import { listEquipment } from '../services/equipment.service'
import { EmptyState, ErrorMessage, LoadingState, StatusBadge } from '../components/PageState'
import { getErrorMessage } from '../utils/pageHelpers'

export default function EquipmentList() {
  const [items, setItems] = useState([])
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [availabilityStatus, setAvailabilityStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await listEquipment({
        ...(search.trim() && { search: search.trim() }),
        ...(category && { category }),
        ...(availabilityStatus && { availabilityStatus }),
        limit: 100,
      })
      setItems(data.items || [])
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load equipment.'))
    } finally {
      setLoading(false)
    }
  }, [search, category, availabilityStatus])

  useEffect(() => {
    const timer = window.setTimeout(load, 250)
    return () => window.clearTimeout(timer)
  }, [load])

  const categories = useMemo(() => [...new Set(items.map((item) => item.category).filter(Boolean))].sort(), [items])

  return (
    <div className="space-y-6">
      <div><p className="text-sm font-semibold text-brand-700">Equipment catalog</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Find laboratory equipment</h1><p className="mt-1 text-sm text-slate-500">Search by equipment name or code, and review each condition dimension independently.</p></div>
      <ErrorMessage message={error} onRetry={load} />
      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-[1fr_200px_230px]">
        <label className="relative block"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search equipment or code…" className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-blue-100" /></label>
        <label className="relative"><SlidersHorizontal size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><select value={category} onChange={(event) => setCategory(event.target.value)} className="w-full appearance-none rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-brand-500"><option value="">All categories</option>{categories.map((value) => <option key={value}>{value}</option>)}</select></label>
        <select value={availabilityStatus} onChange={(event) => setAvailabilityStatus(event.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-brand-500"><option value="">All availability statuses</option>{['available', 'checked_out', 'returned_pending_inspection', 'inspection_required', 'maintenance', 'unavailable'].map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}</select>
      </div>
      {loading ? <LoadingState label="Loading equipment…" /> : items.length === 0 ? <EmptyState title="No equipment found" description="Try changing your search or filters." /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => <article key={item._id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
            <div className="flex items-start justify-between gap-3"><div><p className="font-semibold text-slate-900">{item.name}</p><p className="mt-1 text-xs text-slate-500">{item.equipmentCode} · {item.category}</p></div><span className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600">{item.location}</span></div>
            <p className="mt-4 line-clamp-2 min-h-10 text-sm text-slate-500">{item.description || 'No description available.'}</p>
            <div className="mt-4 flex flex-wrap gap-2"><StatusBadge label="Availability" status={item.availabilityStatus} /><StatusBadge label="Student condition" status={item.studentReportedCondition} /><StatusBadge label="Inspection" status={item.inspectionStatus} /></div>
            <Link to={`/equipment/${item._id}`} className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 transition hover:text-brand-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">View equipment <ArrowRight size={15} /></Link>
          </article>)}
        </div>
      )}
    </div>
  )
}
