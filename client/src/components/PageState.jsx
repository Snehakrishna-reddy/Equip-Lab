import { AlertCircle, LoaderCircle, PackageOpen } from 'lucide-react'

export function LoadingState({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
      <LoaderCircle className="animate-spin" size={18} /> {label}
    </div>
  )
}

export function EmptyState({ title, description }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <PackageOpen className="mx-auto text-slate-400" size={28} />
      <h3 className="mt-3 text-sm font-semibold text-slate-800">{title}</h3>
      {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
    </div>
  )
}

export function ErrorMessage({ message, onRetry }) {
  if (!message) return null
  return (
    <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
      <AlertCircle size={18} className="mt-0.5 shrink-0" />
      <div className="flex-1">{message}</div>
      {onRetry && <button className="font-semibold underline" onClick={onRetry}>Retry</button>}
    </div>
  )
}

export function StatusBadge({ label, status }) {
  const dimension = label === 'Availability'
    ? 'availability'
    : label === 'Student condition'
      ? 'condition'
      : label === 'Inspection'
        ? 'inspection'
        : ''
  return <span className={`status-badge ${dimension ? `status-dimension-${dimension}` : ''} status-${status.replaceAll('_', '-')}`}>{label}: {status.replaceAll('_', ' ')}</span>
}
