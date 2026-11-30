
import { useEffect, useState } from 'react'
import {
  Plus,
  Search,
  CalendarDays,
  RefreshCw,
  Edit,
  Trash2,
  X,
  CheckCircle,
  AlertCircle,
  Clock,
  IndianRupee,
} from 'lucide-react'
import {
  getRenewals,
  createRenewal,
  updateRenewal,
  deleteRenewal,
} from '../services/api'
import type { Renewal, RenewalInput } from '../services/api'

interface RenewalForm {
  title: string
  category: string
  provider: string
  renewal_date: string
  amount: string
  auto_renew: boolean
  reminder_days: number
  notes: string
}

const emptyForm: RenewalForm = {
  title: '',
  category: '',
  provider: '',
  renewal_date: '',
  amount: '',
  auto_renew: false,
  reminder_days: 7,
  notes: '',
}

function Renewals() {
  const [renewals, setRenewals] = useState<Renewal[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [processingId, setProcessingId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<RenewalForm>(emptyForm)

  const loadRenewals = async () => {
    try {
      setError('')
      const data = await getRenewals()
      setRenewals(data)
    } catch {
      setError('Unable to load renewals. Check that the backend is running.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadRenewals()
  }, [])

  useEffect(() => {
    if (!showModal) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) {
        setShowModal(false)
      }
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [showModal, saving])

  const openAddModal = () => {
    setEditingId(null)
    setForm(emptyForm)
    setError('')
    setShowModal(true)
  }

  const openEditModal = (renewal: Renewal) => {
    setEditingId(renewal.id)
    setForm({
      title: renewal.title,
      category: renewal.category,
      provider: renewal.provider || '',
      renewal_date: renewal.renewal_date,
      amount: renewal.amount === null ? '' : String(renewal.amount),
      auto_renew: renewal.auto_renew,
      reminder_days: renewal.reminder_days,
      notes: renewal.notes || '',
    })
    setError('')
    setShowModal(true)
  }

  const closeModal = () => {
    if (saving) return
    setShowModal(false)
    setForm(emptyForm)
    setEditingId(null)
  }

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return

    const parsedAmount = form.amount.trim() ? Number(form.amount) : null

    if (parsedAmount !== null && (!Number.isFinite(parsedAmount) || parsedAmount < 0)) {
      setError('Enter a valid amount.')
      return
    }

    if (!Number.isInteger(Number(form.reminder_days)) || Number(form.reminder_days) < 0 || Number(form.reminder_days) > 365) {
      setError('Reminder days must be between 0 and 365.')
      return
    }

    const data: RenewalInput = {
      title: form.title.trim(),
      category: form.category.trim(),
      provider: form.provider.trim() || null,
      renewal_date: form.renewal_date,
      amount: parsedAmount,
      auto_renew: form.auto_renew,
      reminder_days: Number(form.reminder_days),
      notes: form.notes.trim() || null,
    }

    setSaving(true)
    setError('')

    try {
      if (editingId !== null) {
        await updateRenewal(editingId, data)
      } else {
        await createRenewal(data)
      }

      setShowModal(false)
      setForm(emptyForm)
      setEditingId(null)
      await loadRenewals()
    } catch {
      setError('Could not save the renewal. Please check your details and try again.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    if (processingId !== null) return
    if (!window.confirm('Are you sure you want to delete this renewal?')) return

    setProcessingId(id)
    setError('')

    try {
      await deleteRenewal(id)
      await loadRenewals()
    } catch {
      setError('Could not delete this renewal.')
    } finally {
      setProcessingId(null)
    }
  }

  const changeStatus = async (
    renewal: Renewal,
    status: Renewal['status'],
  ) => {
    if (processingId !== null) return

    setProcessingId(renewal.id)
    setError('')

    try {
      await updateRenewal(renewal.id, { status })
      await loadRenewals()
    } catch {
      setError('Could not update renewal status.')
    } finally {
      setProcessingId(null)
    }
  }

  const filteredRenewals = renewals.filter((renewal) =>
    `${renewal.title} ${renewal.category} ${renewal.provider || ''}`
      .toLowerCase()
      .includes(search.toLowerCase().trim()),
  )

  const activeCount = renewals.filter((r) => r.status === 'active').length
  const autoRenewCount = renewals.filter(
    (r) => r.auto_renew && r.status === 'active',
  ).length
  const renewedCount = renewals.filter((r) => r.status === 'renewed').length

  const statusStyle = (status: Renewal['status']) => {
    if (status === 'renewed') {
      return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
    }
    if (status === 'cancelled') {
      return 'bg-red-500/10 text-red-400 border-red-500/20'
    }
    return 'bg-blue-500/10 text-blue-400 border-blue-500/20'
  }

  const inputClass =
    'w-full min-w-0 rounded-xl border border-white/10 bg-[#080d18] px-3 sm:px-4 py-3 text-base outline-none transition focus:border-blue-500'

  return (
    <main className="min-h-screen min-w-0 overflow-x-clip bg-[#080d18] px-3 py-4 text-white sm:p-6 lg:p-8">
      <div className="mx-auto w-full max-w-7xl space-y-5 sm:space-y-8">

        <header className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="mb-2 text-xs font-medium text-blue-400 sm:text-sm">
              LIFE ADMIN / RENEWALS
            </p>
            <h1 className="text-2xl font-bold sm:text-3xl">
              Renewal Manager
            </h1>
            <p className="mt-2 text-sm text-slate-400 sm:text-base">
              Track subscriptions, memberships, and important renewal dates.
            </p>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold transition hover:bg-blue-500 sm:w-auto"
          >
            <Plus size={19} />
            Add Renewal
          </button>
        </header>

        {error && (
          <div
            role="alert"
            className="flex min-w-0 items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400 sm:p-4"
          >
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <span className="break-words">{error}</span>
          </div>
        )}

        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
          <div className="rounded-2xl border border-white/5 bg-[#111a2b] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm text-slate-400">Active Renewals</p>
              <CalendarDays className="shrink-0 text-blue-400" size={21} />
            </div>
            <p className="mt-3 text-2xl font-bold sm:text-3xl">{activeCount}</p>
          </div>

          <div className="rounded-2xl border border-white/5 bg-[#111a2b] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm text-slate-400">Auto Renewals</p>
              <RefreshCw className="shrink-0 text-purple-400" size={21} />
            </div>
            <p className="mt-3 text-2xl font-bold sm:text-3xl">{autoRenewCount}</p>
          </div>

          <div className="rounded-2xl border border-white/5 bg-[#111a2b] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm text-slate-400">Already Renewed</p>
              <CheckCircle className="shrink-0 text-emerald-400" size={21} />
            </div>
            <p className="mt-3 text-2xl font-bold sm:text-3xl">{renewedCount}</p>
          </div>
        </section>

        <section className="min-w-0 rounded-2xl border border-white/5 bg-[#111a2b] p-3 sm:p-5">
          <div className="mb-5 flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold sm:text-xl">Your Renewals</h2>
              <p className="mt-1 text-xs text-slate-400 sm:text-sm">
                Manage your upcoming renewal records
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                aria-label="Search renewals"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search renewals..."
                className={`${inputClass} pl-10`}
              />
            </div>
          </div>

          {loading ? (
            <div className="py-16 text-center text-slate-400" role="status">
              Loading renewals...
            </div>
          ) : filteredRenewals.length === 0 ? (
            <div className="py-12 text-center sm:py-16">
              <CalendarDays size={42} className="mx-auto mb-4 text-slate-600" />
              <h3 className="text-lg font-semibold">No renewals found</h3>
              <p className="mt-2 px-2 text-sm text-slate-400">
                {search
                  ? 'Try another search term.'
                  : 'Add a renewal to start tracking important dates.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3 sm:space-y-4">
              {filteredRenewals.map((renewal) => {
                const isProcessing = processingId === renewal.id

                return (
                  <article
                    key={renewal.id}
                    className="min-w-0 rounded-xl border border-white/10 p-3 transition hover:border-blue-500/30 sm:p-5"
                  >
                    <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="flex min-w-0 gap-3 sm:gap-4">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 sm:h-12 sm:w-12">
                          <CalendarDays className="text-blue-400" size={21} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <h3 className="break-words text-base font-semibold sm:text-lg">
                              {renewal.title}
                            </h3>
                            <span className={`rounded-full border px-2.5 py-1 text-xs ${statusStyle(renewal.status)}`}>
                              {renewal.status}
                            </span>
                          </div>

                          <p className="mt-1 break-words text-sm text-slate-400">
                            {renewal.category}
                            {renewal.provider ? ` • ${renewal.provider}` : ''}
                          </p>

                          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-300 sm:text-sm">
                            <span className="flex items-center gap-1.5">
                              <Clock size={14} className="shrink-0 text-slate-500" />
                              {renewal.renewal_date}
                            </span>

                            {renewal.amount !== null && (
                              <span className="flex items-center gap-1">
                                <IndianRupee size={14} />
                                {renewal.amount.toLocaleString('en-IN')}
                              </span>
                            )}

                            <span>
                              Reminder: {renewal.reminder_days} days before
                            </span>

                            <span className={renewal.auto_renew ? 'text-purple-400' : 'text-slate-500'}>
                              {renewal.auto_renew ? 'Auto-renew enabled' : 'Manual renewal'}
                            </span>
                          </div>

                          {renewal.notes && (
                            <p className="mt-2 break-words text-sm text-slate-500">
                              {renewal.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex min-w-0 flex-wrap items-center gap-2 border-t border-white/5 pt-3 lg:shrink-0 lg:border-0 lg:pt-0">
                        {renewal.status === 'active' && (
                          <button
                            type="button"
                            disabled={processingId !== null}
                            onClick={() => changeStatus(renewal, 'renewed')}
                            className="min-h-10 flex-1 rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none sm:text-sm"
                          >
                            {isProcessing ? 'Updating...' : 'Mark Renewed'}
                          </button>
                        )}

                        {renewal.status === 'renewed' && (
                          <button
                            type="button"
                            disabled={processingId !== null}
                            onClick={() => changeStatus(renewal, 'active')}
                            className="min-h-10 flex-1 rounded-lg bg-blue-500/10 px-3 py-2 text-xs text-blue-400 transition hover:bg-blue-500/20 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none sm:text-sm"
                          >
                            {isProcessing ? 'Updating...' : 'Reactivate'}
                          </button>
                        )}

                        {renewal.status !== 'cancelled' && (
                          <button
                            type="button"
                            disabled={processingId !== null}
                            onClick={() => openEditModal(renewal)}
                            className="flex min-h-10 min-w-10 items-center justify-center rounded-lg bg-white/5 p-2.5 text-slate-300 transition hover:bg-white/10 disabled:opacity-50"
                            title="Edit renewal"
                            aria-label={`Edit ${renewal.title}`}
                          >
                            <Edit size={17} />
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={processingId !== null}
                          onClick={() => handleDelete(renewal.id)}
                          className="flex min-h-10 min-w-10 items-center justify-center rounded-lg bg-red-500/10 p-2.5 text-red-400 transition hover:bg-red-500/20 disabled:opacity-50"
                          title="Delete renewal"
                          aria-label={`Delete ${renewal.title}`}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        <p className="px-2 text-center text-xs text-slate-500">
          Life Admin currently tracks renewal records and reminders only. It does not automatically renew subscriptions or process payments.
        </p>
      </div>

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overscroll-contain bg-black/70 p-2 sm:items-center sm:p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) closeModal()
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="renewal-modal-title"
            className="my-auto flex max-h-[calc(100dvh-16px)] w-full max-w-xl min-w-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#111a2b] sm:max-h-[calc(100dvh-32px)]"
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 p-4 sm:p-5">
              <h2 id="renewal-modal-title" className="text-lg font-semibold sm:text-xl">
                {editingId !== null ? 'Edit Renewal' : 'Add New Renewal'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-lg p-2 text-slate-400 transition hover:bg-white/5 hover:text-white disabled:opacity-50"
                aria-label="Close modal"
              >
                <X size={22} />
              </button>
            </div>

            <form
              onSubmit={handleSave}
              className="min-h-0 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5"
            >
              <div>
                <label htmlFor="renewal-title" className="mb-2 block text-sm text-slate-300">
                  Renewal Name *
                </label>
                <input
                  id="renewal-title"
                  required
                  maxLength={150}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Domain Renewal"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="min-w-0">
                  <label htmlFor="renewal-category" className="mb-2 block text-sm text-slate-300">
                    Category *
                  </label>
                  <input
                    id="renewal-category"
                    required
                    maxLength={100}
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    placeholder="e.g. Subscription"
                    className={inputClass}
                  />
                </div>

                <div className="min-w-0">
                  <label htmlFor="renewal-provider" className="mb-2 block text-sm text-slate-300">
                    Provider
                  </label>
                  <input
                    id="renewal-provider"
                    maxLength={150}
                    value={form.provider}
                    onChange={(e) => setForm({ ...form, provider: e.target.value })}
                    placeholder="e.g. Google"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="min-w-0">
                  <label htmlFor="renewal-date" className="mb-2 block text-sm text-slate-300">
                    Renewal Date *
                  </label>
                  <input
                    id="renewal-date"
                    required
                    type="date"
                    value={form.renewal_date}
                    onChange={(e) => setForm({ ...form, renewal_date: e.target.value })}
                    className={inputClass}
                  />
                </div>

                <div className="min-w-0">
                  <label htmlFor="renewal-amount" className="mb-2 block text-sm text-slate-300">
                    Amount (₹)
                  </label>
                  <input
                    id="renewal-amount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    placeholder="Optional"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="min-w-0">
                  <label htmlFor="renewal-reminder" className="mb-2 block text-sm text-slate-300">
                    Reminder Days Before
                  </label>
                  <input
                    id="renewal-reminder"
                    type="number"
                    min="0"
                    max="365"
                    value={form.reminder_days}
                    onChange={(e) => setForm({ ...form, reminder_days: Number(e.target.value) })}
                    className={inputClass}
                  />
                </div>

                <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-white/10 px-3">
                  <input
                    type="checkbox"
                    checked={form.auto_renew}
                    onChange={(e) => setForm({ ...form, auto_renew: e.target.checked })}
                    className="h-4 w-4 accent-blue-500"
                  />
                  <span className="text-sm text-slate-300">
                    Auto-renew enabled
                  </span>
                </label>
              </div>

              <div>
                <label htmlFor="renewal-notes" className="mb-2 block text-sm text-slate-300">
                  Notes
                </label>
                <textarea
                  id="renewal-notes"
                  rows={3}
                  maxLength={2000}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Additional details..."
                  className={`${inputClass} resize-y`}
                />
              </div>

              {error && (
                <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
                  <AlertCircle size={18} className="mt-0.5 shrink-0" />
                  <span className="break-words">{error}</span>
                </div>
              )}

              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="min-h-12 flex-1 rounded-xl bg-white/5 py-3 text-slate-300 transition hover:bg-white/10 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-12 flex-1 rounded-xl bg-blue-600 py-3 font-semibold transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingId !== null ? 'Save Changes' : 'Add Renewal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  )
}

export default Renewals
