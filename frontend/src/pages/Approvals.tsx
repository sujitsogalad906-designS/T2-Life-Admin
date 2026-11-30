
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  XCircle,
  Clock,
  ShieldCheck,
  RefreshCw,
  Trash2,
  FileCheck2,
  AlertCircle,
  Loader2,
  MessageSquare,
  CreditCard,
  ShieldAlert,
} from 'lucide-react'
import {
  getApprovals,
  decideApproval,
  deleteApproval,
  executeApproval,
  type Approval,
} from '../services/api'
import api from '../services/api'

type ApprovalFilter = 'all' | 'pending' | 'approved' | 'rejected'

export default function Approvals() {
  const [approvals, setApprovals] = useState<Approval[]>([])
  const [loading, setLoading] = useState(true)
  const [processingId, setProcessingId] = useState<number | null>(null)
  const [cleaning, setCleaning] = useState(false)
  const [selectedCleanupIds, setSelectedCleanupIds] = useState<number[]>([])
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [notes, setNotes] = useState<Record<number, string>>({})
  const [filter, setFilter] = useState<ApprovalFilter>('all')

  const loadApprovals = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const data = await getApprovals()
      setApprovals(data)
      setSelectedCleanupIds([])
    } catch {
      setError('Unable to load approval requests. Please check your backend connection.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadApprovals()
  }, [loadApprovals])

  const getApiError = (err: unknown, fallback: string) => {
    const apiError = err as {
      response?: {
        data?: {
          error?: string
          message?: string
        }
      }
    }

    return (
      apiError.response?.data?.error ||
      apiError.response?.data?.message ||
      fallback
    )
  }

  const handleDecision = async (
    id: number,
    status: 'approved' | 'rejected',
  ) => {
    if (processingId !== null || cleaning) return

    try {
      setProcessingId(id)
      setError('')
      setSuccess('')

      await decideApproval(id, status, notes[id]?.trim() || undefined)

      setApprovals((current) =>
        current.map((item) =>
          item.id === id
            ? {
                ...item,
                status,
                decision_note: notes[id]?.trim() || null,
                decided_at: new Date().toISOString(),
              }
            : item,
        ),
      )

      setSuccess(
        status === 'approved'
          ? 'Approval request approved successfully.'
          : 'Approval request rejected successfully.',
      )
    } catch (err: unknown) {
      setError(getApiError(err, 'Unable to update this approval request. Please try again.'))
    } finally {
      setProcessingId(null)
    }
  }

  const handleSimulatePayment = async (approval: Approval) => {
    const payload = approval.action_payload

    if (
      approval.status !== 'approved' ||
      approval.execution_status !== 'not_executed' ||
      payload?.type !== 'simulated_bill_payment' ||
      payload.currency !== 'INR' ||
      !Number.isFinite(Number(payload.amount)) ||
      Number(payload.amount) <= 0
    ) {
      setError('This approval is not eligible for payment simulation.')
      return
    }

    const confirmed = window.confirm(
      `Simulate payment of ₹${Number(payload.amount).toFixed(2)} for ${payload.title}?\n\nNo real money will be transferred.`,
    )

    if (!confirmed || processingId !== null || cleaning) return

    try {
      setProcessingId(approval.id)
      setError('')
      setSuccess('')

      const result = await executeApproval(approval.id)

      setApprovals((current) =>
        current.map((item) =>
          item.id === approval.id ? result.approval : item,
        ),
      )

      setSuccess(
        'Payment simulation completed successfully. No real money was transferred.',
      )
    } catch (err: unknown) {
      setError(
        getApiError(err, 'Unable to complete payment simulation. Please try again.'),
      )
    } finally {
      setProcessingId(null)
    }
  }

  const handleDelete = async (id: number) => {
    if (processingId !== null || cleaning) return

    if (!window.confirm('Are you sure you want to delete this approval request?')) {
      return
    }

    try {
      setProcessingId(id)
      setError('')
      setSuccess('')

      await deleteApproval(id)

      setApprovals((current) => current.filter((item) => item.id !== id))
      setSelectedCleanupIds((current) => current.filter((item) => item !== id))

      setSuccess('Approval request deleted successfully.')
    } catch (err: unknown) {
      setError(getApiError(err, 'Unable to delete this request.'))
    } finally {
      setProcessingId(null)
    }
  }

  const cleanupCandidates = useMemo(
    () =>
      approvals.filter(
        (item) =>
          item.status === 'rejected' &&
          item.execution_status !== 'completed' &&
          item.action_payload == null,
      ),
    [approvals],
  )

  const toggleCleanupSelection = (id: number) => {
    setSelectedCleanupIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    )
  }

  const toggleAllCleanup = () => {
    const allSelected = cleanupCandidates.every((item) =>
      selectedCleanupIds.includes(item.id),
    )

    setSelectedCleanupIds(
      allSelected ? [] : cleanupCandidates.map((item) => item.id),
    )
  }

  const handleCleanup = async () => {
    if (cleaning || processingId !== null) return

    const validIds = selectedCleanupIds.filter((id) =>
      cleanupCandidates.some((item) => item.id === id),
    )

    if (validIds.length === 0) {
      setError('Select at least one eligible rejected test request.')
      return
    }

    const confirmed = window.confirm(
      `Permanently delete ${validIds.length} selected rejected test request(s)?\n\nApproved requests, completed simulations, and activity history will not be deleted.`,
    )

    if (!confirmed) return

    try {
      setCleaning(true)
      setError('')
      setSuccess('')

      const response = await api.post('/api/approvals/cleanup-rejected-tests', {
        confirm: true,
        approval_ids: validIds,
      })

      const deletedIds: number[] =
        response.data.deleted_approval_ids || validIds

      setApprovals((current) =>
        current.filter((item) => !deletedIds.includes(item.id)),
      )

      setSelectedCleanupIds([])
      setSuccess(
        `${deletedIds.length} rejected test request(s) cleaned up successfully.`,
      )
    } catch (err: unknown) {
      setError(
        getApiError(err, 'Cleanup failed. No records were intentionally removed.'),
      )
    } finally {
      setCleaning(false)
    }
  }

  const filteredApprovals = useMemo(
    () =>
      filter === 'all'
        ? approvals
        : approvals.filter((item) => item.status === filter),
    [approvals, filter],
  )

  const pendingCount = approvals.filter((item) => item.status === 'pending').length
  const approvedCount = approvals.filter((item) => item.status === 'approved').length
  const rejectedCount = approvals.filter((item) => item.status === 'rejected').length

  const formatDate = (value: string) => {
    const date = new Date(value)

    if (Number.isNaN(date.getTime())) return 'Unknown date'

    return date.toLocaleString([], {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
  }

  const statusStyle = (status: string) => {
    if (status === 'approved') {
      return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
    }

    if (status === 'rejected') {
      return 'bg-red-500/10 text-red-400 border-red-500/20'
    }

    return 'bg-amber-500/10 text-amber-400 border-amber-500/20'
  }

  const allCleanupSelected =
    cleanupCandidates.length > 0 &&
    cleanupCandidates.every((item) =>
      selectedCleanupIds.includes(item.id),
    )

  return (
    <main className="min-h-screen min-w-0 overflow-x-clip bg-slate-950 px-3 py-4 text-slate-100 sm:space-y-7 sm:p-6 lg:p-8">
      <div className="mx-auto w-full max-w-7xl space-y-5 sm:space-y-7">

        <header className="flex min-w-0 flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="mb-2 flex items-center gap-2 text-xs font-medium text-violet-400 sm:text-sm">
              <ShieldCheck size={17} />
              LIFE ADMIN SECURITY
            </div>

            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
              Approval Center
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
              Review sensitive actions proposed by your AI agent before proceeding.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadApprovals()}
            disabled={loading || cleaning || processingId !== null}
            className="inline-flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm font-semibold transition hover:border-violet-500 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            <RefreshCw
              size={16}
              className={loading ? 'animate-spin' : ''}
            />
            Refresh
          </button>
        </header>

        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
          <StatCard
            title="Pending Review"
            value={pendingCount}
            icon={<Clock size={21} />}
            color="text-amber-400"
          />

          <StatCard
            title="Approved"
            value={approvedCount}
            icon={<CheckCircle2 size={21} />}
            color="text-emerald-400"
          />

          <StatCard
            title="Rejected"
            value={rejectedCount}
            icon={<XCircle size={21} />}
            color="text-red-400"
          />
        </section>

        <section className="rounded-2xl border border-violet-500/20 bg-violet-500/5 p-4 sm:p-5">
          <div className="flex min-w-0 items-start gap-3">
            <ShieldCheck
              className="mt-0.5 shrink-0 text-violet-400"
              size={22}
            />

            <div className="min-w-0">
              <h3 className="font-semibold text-slate-100">
                Human approval required
              </h3>

              <p className="mt-1 text-sm leading-6 text-slate-400">
                Sensitive actions must be reviewed by you. Approving a request
                records your decision only; it does not automatically execute
                payments, deletions, or other external actions.
              </p>
            </div>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="flex min-w-0 items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300 sm:p-4"
          >
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <span className="min-w-0 break-words">{error}</span>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="flex min-w-0 items-start gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-300 sm:p-4"
          >
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
            <span className="min-w-0 break-words">{success}</span>
          </div>
        )}

        <section className="min-w-0 rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4 sm:p-5">
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <ShieldAlert
                size={22}
                className="mt-0.5 shrink-0 text-amber-400"
              />

              <div className="min-w-0">
                <h3 className="font-semibold text-white">
                  Rejected Test Data Cleanup
                </h3>

                <p className="mt-1 text-sm leading-6 text-slate-400">
                  Select rejected requests without execution payloads to remove
                  test clutter. Approved requests, payment simulations, and
                  activity history are protected.
                </p>

                <p className="mt-2 text-xs text-slate-500">
                  Eligible records: {cleanupCandidates.length}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleCleanup()}
              disabled={
                cleaning ||
                processingId !== null ||
                selectedCleanupIds.length === 0
              }
              className="inline-flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
            >
              {cleaning ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Trash2 size={16} />
              )}
              Clean Selected ({selectedCleanupIds.length})
            </button>
          </div>

          {cleanupCandidates.length > 0 ? (
            <div className="mt-4 space-y-2 border-t border-amber-500/10 pt-4">
              <label className="flex min-h-10 cursor-pointer items-center gap-3 text-sm text-amber-300">
                <input
                  type="checkbox"
                  checked={allCleanupSelected}
                  onChange={toggleAllCleanup}
                  disabled={cleaning}
                  className="h-4 w-4 accent-amber-500"
                />
                Select all eligible requests
              </label>

              {cleanupCandidates.map((item) => (
                <label
                  key={item.id}
                  className="flex min-w-0 cursor-pointer items-start gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 transition hover:border-amber-500/30"
                >
                  <input
                    type="checkbox"
                    checked={selectedCleanupIds.includes(item.id)}
                    onChange={() => toggleCleanupSelection(item.id)}
                    disabled={cleaning}
                    className="mt-1 h-4 w-4 shrink-0 accent-amber-500"
                  />

                  <span className="min-w-0 break-words">
                    <span className="block text-sm font-medium text-slate-200">
                      {item.title}
                    </span>

                    <span className="mt-1 block break-words text-xs leading-5 text-slate-500">
                      Request #{item.id} · {item.action_type.replaceAll('_', ' ')} · {formatDate(item.created_at)}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          ) : (
            <p className="mt-4 border-t border-amber-500/10 pt-4 text-sm text-slate-500">
              No eligible rejected test records are available for cleanup.
            </p>
          )}
        </section>

        <nav
          aria-label="Filter approval requests"
          className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
        >
          {(['all', 'pending', 'approved', 'rejected'] as const).map((item) => (
            <button
              type="button"
              key={item}
              onClick={() => setFilter(item)}
              aria-pressed={filter === item}
              className={`min-h-11 rounded-xl px-3 py-2.5 text-sm font-medium capitalize transition sm:px-4 ${
                filter === item
                  ? 'bg-violet-600 text-white'
                  : 'border border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              {item === 'all' ? 'All Requests' : item}
            </button>
          ))}
        </nav>

        {loading ? (
          <div
            className="flex items-center justify-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center text-sm text-slate-400 sm:p-12"
            role="status"
          >
            <Loader2 className="shrink-0 animate-spin" size={22} />
            Loading approval requests...
          </div>
        ) : filteredApprovals.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 px-4 py-12 text-center sm:px-5 sm:py-14">
            <FileCheck2
              className="mx-auto mb-4 text-slate-500"
              size={38}
            />

            <h3 className="text-lg font-semibold">
              No approval requests found
            </h3>

            <p className="mt-2 text-sm text-slate-400">
              {filter === 'pending'
                ? 'You have no actions waiting for your approval.'
                : 'Requests matching this filter will appear here.'}
            </p>
          </div>
        ) : (
          <section className="min-w-0 space-y-4">
            {filteredApprovals.map((approval) => (
              <article
                key={approval.id}
                className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 transition hover:border-slate-700 sm:p-6"
              >
                <div className="flex min-w-0 flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize ${statusStyle(approval.status)}`}
                      >
                        {approval.status}
                      </span>

                      <span className="rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-xs text-slate-300">
                        {approval.action_type.replaceAll('_', ' ')}
                      </span>
                    </div>

                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <h3 className="min-w-0 break-words text-base font-semibold text-white sm:text-lg">
                        {approval.title}
                      </h3>

                      <span className="shrink-0 rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-1 text-xs font-medium text-violet-300">
                        Request #{approval.id}
                      </span>
                    </div>

                    {approval.description && (
                      <p className="mt-2 break-words whitespace-pre-wrap text-sm leading-6 text-slate-400">
                        {approval.description}
                      </p>
                    )}

                    <div className="mt-4 flex min-w-0 flex-col gap-2 text-xs text-slate-500 sm:flex-row sm:flex-wrap sm:gap-x-5">
                      <span className="break-words">
                        Requested by: {approval.requested_by}
                      </span>

                      <span>
                        Created: {formatDate(approval.created_at)}
                      </span>
                    </div>

                    {approval.decision_note && (
                      <div className="mt-4 flex min-w-0 items-start gap-2 rounded-xl bg-slate-800/70 p-3 text-sm text-slate-300">
                        <MessageSquare
                          size={17}
                          className="mt-0.5 shrink-0 text-violet-400"
                        />

                        <span className="min-w-0 break-words">
                          {approval.decision_note}
                        </span>
                      </div>
                    )}

                    {approval.decided_at && (
                      <p className="mt-3 text-xs text-slate-500">
                        Decision recorded: {formatDate(approval.decided_at)}
                      </p>
                    )}
                  </div>

                  {approval.status === 'pending' && (
                    <div className="grid w-full shrink-0 grid-cols-2 gap-2 sm:w-auto sm:flex">
                      <button
                        type="button"
                        onClick={() =>
                          void handleDecision(approval.id, 'approved')
                        }
                        disabled={processingId !== null || cleaning}
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 sm:px-4"
                      >
                        {processingId === approval.id ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <CheckCircle2 size={16} />
                        )}
                        Approve
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void handleDecision(approval.id, 'rejected')
                        }
                        disabled={processingId !== null || cleaning}
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-3 text-sm font-semibold text-red-300 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50 sm:px-4"
                      >
                        <XCircle size={16} />
                        Reject
                      </button>
                    </div>
                  )}
                </div>

                {approval.action_payload?.type === 'simulated_bill_payment' && (
                  <div className="mt-5 min-w-0 rounded-xl border border-violet-500/20 bg-violet-500/5 p-3 sm:p-4">
                    <div className="flex min-w-0 flex-col justify-between gap-4 sm:flex-row sm:flex-wrap sm:items-center">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-semibold text-white">
                          <CreditCard
                            size={17}
                            className="shrink-0 text-violet-400"
                          />
                          Payment Simulation
                        </div>

                        <p className="mt-1 break-words text-sm text-slate-400">
                          {approval.action_payload.title}
                        </p>

                        <p className="mt-2 text-xl font-bold text-violet-300">
                          ₹{Number(approval.action_payload.amount).toLocaleString(
                            'en-IN',
                            {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            },
                          )}
                        </p>
                      </div>

                      {approval.execution_status === 'completed' ? (
                        <span className="inline-flex w-fit rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-400">
                          Simulation completed
                        </span>
                      ) : approval.status === 'approved' &&
                        approval.execution_status === 'not_executed' ? (
                        <button
                          type="button"
                          onClick={() =>
                            void handleSimulatePayment(approval)
                          }
                          disabled={processingId !== null || cleaning}
                          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                        >
                          {processingId === approval.id ? (
                            <Loader2 size={16} className="animate-spin" />
                          ) : (
                            <CheckCircle2 size={16} />
                          )}
                          Simulate Payment
                        </button>
                      ) : (
                        <span className="inline-flex w-fit rounded-full border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-400">
                          Approval required
                        </span>
                      )}
                    </div>

                    <p className="mt-3 text-xs leading-5 text-slate-500">
                      Simulation only. This does not connect to a bank or transfer real money.
                    </p>

                    {approval.executed_at && (
                      <p className="mt-2 text-xs text-slate-500">
                        Simulated at: {formatDate(approval.executed_at)}
                      </p>
                    )}
                  </div>
                )}

                {approval.status === 'pending' && (
                  <div className="mt-5 border-t border-slate-800 pt-4">
                    <label
                      htmlFor={`approval-note-${approval.id}`}
                      className="mb-2 block text-xs font-medium text-slate-400"
                    >
                      Decision note (optional)
                    </label>

                    <textarea
                      id={`approval-note-${approval.id}`}
                      rows={3}
                      maxLength={2000}
                      value={notes[approval.id] || ''}
                      onChange={(event) =>
                        setNotes((current) => ({
                          ...current,
                          [approval.id]: event.target.value,
                        }))
                      }
                      placeholder="Add a reason or instruction for your decision..."
                      className="w-full min-w-0 resize-y rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-base text-white outline-none transition placeholder:text-slate-600 focus:border-violet-500 sm:px-4 sm:text-sm"
                    />
                  </div>
                )}

                {approval.status !== 'approved' && (
                  <div className="mt-4 flex justify-end border-t border-slate-800 pt-3 sm:border-0 sm:pt-0">
                    <button
                      type="button"
                      onClick={() => void handleDelete(approval.id)}
                      disabled={processingId !== null || cleaning}
                      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-500 transition hover:bg-red-500/10 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {processingId === approval.id ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Trash2 size={14} />
                      )}
                      Delete request
                    </button>
                  </div>
                )}
              </article>
            ))}
          </section>
        )}

        <footer className="px-2 pb-3 text-center text-xs text-slate-600">
          Life Admin Approval Center · Human decisions remain in control.
        </footer>
      </div>
    </main>
  )
}

function StatCard({
  title,
  value,
  icon,
  color,
}: {
  title: string
  value: number
  icon: React.ReactNode
  color: string
}) {
  return (
    <div className="flex min-w-0 items-center gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:block sm:p-5">
      <div className={`shrink-0 sm:mb-4 ${color}`}>
        {icon}
      </div>

      <div className="min-w-0">
        <p className="text-sm text-slate-400">{title}</p>
        <p className="mt-1 text-2xl font-bold text-white sm:text-3xl">
          {value}
        </p>
      </div>
    </div>
  )
}
