import { useCallback, useEffect, useState } from 'react'
import { ArrowUpRight, History } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getMyTransactions } from '../services/transaction.service'
import { EmptyState, ErrorMessage, LoadingState, StatusBadge } from '../components/PageState'
import { formatDateTime, getErrorMessage } from '../utils/pageHelpers'

export default function MyTransactions() {
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const { data } = await getMyTransactions()
      setTransactions(data.transactions || [])
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load your activity.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void Promise.resolve().then(load) }, [load])

  if (loading) return <LoadingState label="Loading your equipment activity…" />

  return (
    <div className="space-y-6">
      <div><p className="text-sm font-semibold text-brand-700">Student activity</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Checkouts & returns</h1><p className="mt-1 text-sm text-slate-500">Your transaction and student-reported condition records.</p></div>
      <ErrorMessage message={error} onRetry={load} />
      {transactions.length === 0 ? <EmptyState title="No equipment activity" description="After your first checkout, transactions will appear here." /> : <div className="space-y-3">{transactions.map((transaction) => <article key={transaction._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-3"><div className="flex items-start gap-3"><span className="grid size-10 place-items-center rounded-xl bg-slate-100 text-slate-600"><History size={18} /></span><div><h2 className="font-semibold text-slate-900">{transaction.equipment?.name || 'Equipment'}</h2><p className="mt-1 text-xs text-slate-500">{transaction.equipment?.equipmentCode} · checked out {formatDateTime(transaction.checkedOutAt)}</p></div></div><StatusBadge label="Transaction" status={transaction.status} /></div><div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3"><div><p className="text-xs text-slate-500">Expected return</p><p className="mt-1 text-sm font-medium text-slate-800">{formatDateTime(transaction.expectedReturnAt)}</p></div><div><p className="text-xs text-slate-500">Initial report</p><p className="mt-1 text-sm font-medium text-slate-800">{transaction.initialReport ? transaction.initialReport.hasIssue ? 'Issue reported' : 'No issue reported' : 'Not available'}</p></div><div><p className="text-xs text-slate-500">Return report</p><p className="mt-1 text-sm font-medium text-slate-800">{transaction.returnReport ? transaction.returnReport.hasIssue ? 'Issue reported' : 'No issue reported' : 'Not returned'}</p></div></div><Link to={`/equipment/${transaction.equipment?._id}`} className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline">View condition trail <ArrowUpRight size={14} /></Link></article>)}</div>}
    </div>
  )
}
