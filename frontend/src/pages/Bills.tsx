
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Plus,
  Search,
  Receipt,
  CalendarDays,
  CheckCircle2,
  Clock,
  AlertCircle,
  Trash2,
  Pencil,
  X,
  Wallet,
  IndianRupee,
  Copy,
} from 'lucide-react'
import {
  getBills,
  createBill,
  updateBill,
  deleteBill,
} from '../services/api'
import type { Bill, BillInput } from '../services/api'

const emptyForm: BillInput = {
  title: '',
  category: 'Utilities',
  amount: 0,
  due_date: '',
  is_recurring: false,
  recurrence_interval: null,
  notes: '',
}

function Bills() {
  const [bills, setBills] = useState<Bill[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<BillInput>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [duplicateWarning, setDuplicateWarning] = useState<Bill[]>([])
  const [actionLoading, setActionLoading] = useState<number | null>(null)

  const loadBills = async () => {
    try {
      setError('')
      const data = await getBills()
      setBills(data)
    } catch {
      setError('Unable to load bills. Check that the backend is running.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadBills()
  }, [])

  useEffect(() => {
    if (!showForm) return

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) {
        setShowForm(false)
      }
    }

    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [showForm, saving])

  const filteredBills = useMemo(
    () =>
      bills.filter(bill =>
        `${bill.title} ${bill.category}`
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [bills, search],
  )

  const totalAmount = bills.reduce(
    (sum, bill) => sum + Number(bill.amount),
    0,
  )

  const paidAmount = bills
    .filter(bill => bill.status === 'paid')
    .reduce((sum, bill) => sum + Number(bill.amount), 0)

  const pendingAmount = bills
    .filter(bill => bill.status !== 'paid')
    .reduce((sum, bill) => sum + Number(bill.amount), 0)

  const openCreateForm = () => {
    setEditingId(null)
    setForm({ ...emptyForm })
    setDuplicateWarning([])
    setError('')
    setShowForm(true)
  }

  const openEditForm = (bill: Bill) => {
    setEditingId(bill.id)
    setForm({
      title: bill.title,
      category: bill.category,
      amount: Number(bill.amount),
      due_date: bill.due_date,
      is_recurring: bill.is_recurring,
      recurrence_interval: bill.recurrence_interval,
      notes: bill.notes || '',
      status: bill.status,
    })
    setDuplicateWarning([])
    setError('')
    setShowForm(true)
  }

  const closeForm = () => {
    if (saving) return
    setShowForm(false)
    setDuplicateWarning([])
    setError('')
  }

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setDuplicateWarning([])

    try {
      const payload: BillInput = {
        ...form,
        amount: Number(form.amount),
        recurrence_interval: form.is_recurring
          ? form.recurrence_interval || 'monthly'
          : null,
      }

      if (editingId !== null) {
        await updateBill(editingId, payload)
      } else {
        await createBill(payload)
      }

      setShowForm(false)
      setEditingId(null)
      setForm({ ...emptyForm })
      await loadBills()
    } catch (err: unknown) {
      const response = (
        err as {
          response?: {
            status?: number
            data?: {
              duplicate_detected?: boolean
              message?: string
              existing_bills?: Bill[]
            }
          }
        }
      ).response

      if (
        response?.status === 409 &&
        response.data?.duplicate_detected
      ) {
        setDuplicateWarning(response.data.existing_bills || [])
        setError(
          response.data.message || 'A similar unpaid bill already exists.',
        )
      } else {
        setError(
          response?.data?.message ||
            'Could not save the bill. Check the details and try again.',
        )
      }
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this bill?')) return

    try {
      setActionLoading(id)
      setError('')
      await deleteBill(id)
      await loadBills()
    } catch {
      setError('Unable to delete this bill.')
    } finally {
      setActionLoading(null)
    }
  }

  const handleStatus = async (bill: Bill) => {
    const nextStatus = bill.status === 'paid' ? 'upcoming' : 'paid'

    if (
      nextStatus === 'paid' &&
      !window.confirm(`Mark "${bill.title}" as paid?`)
    ) return

    try {
      setActionLoading(bill.id)
      setError('')
      await updateBill(bill.id, { status: nextStatus })
      await loadBills()
    } catch {
      setError('Unable to update payment status.')
    } finally {
      setActionLoading(null)
    }
  }

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(amount)

  const formatDate = (value: string) =>
    new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })

  const statusStyle = (status: string) => {
    if (status === 'paid') return 'bg-emerald-500/10 text-emerald-400'
    if (status === 'overdue') return 'bg-red-500/10 text-red-400'
    return 'bg-amber-500/10 text-amber-400'
  }

  return (
    <main className="min-h-screen w-full min-w-0 overflow-x-clip bg-[#090d1b] px-3 py-5 text-white sm:px-6 sm:py-7 lg:px-10 lg:py-9">
      <div className="mx-auto w-full max-w-7xl min-w-0 space-y-6 sm:space-y-8">

        {/* HEADER */}
        <header className="flex min-w-0 flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <p className="mb-2 text-xs font-medium tracking-wide text-violet-400 sm:text-sm">
              LIFE ADMIN / FINANCIAL CONTROL
            </p>
            <h1 className="break-words text-2xl font-bold sm:text-3xl lg:text-4xl">
              Bills & Finance
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400 sm:text-base">
              Track your bills, monitor payments and stay ahead of due dates.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateForm}
            className="flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 font-semibold transition hover:bg-violet-500 sm:w-auto"
          >
            <Plus size={19} />
            Add New Bill
          </button>
        </header>

        {error && !showForm && (
          <div className="break-words rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            {error}
          </div>
        )}

        {/* FINANCIAL SUMMARY */}
        <section className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
          <div className="min-w-0 rounded-2xl border border-white/10 bg-[#11182a] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-slate-400">Total Bills</p>
              <Wallet className="shrink-0 text-violet-400" size={22} />
            </div>
            <p className="mt-4 break-words text-2xl font-bold sm:text-3xl">
              {formatCurrency(totalAmount)}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              {bills.length} recorded bills
            </p>
          </div>

          <div className="min-w-0 rounded-2xl border border-white/10 bg-[#11182a] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-slate-400">Pending Payments</p>
              <Clock className="shrink-0 text-amber-400" size={22} />
            </div>
            <p className="mt-4 break-words text-2xl font-bold sm:text-3xl">
              {formatCurrency(pendingAmount)}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Bills not marked as paid
            </p>
          </div>

          <div className="min-w-0 rounded-2xl border border-white/10 bg-[#11182a] p-4 sm:col-span-2 sm:p-5 xl:col-span-1">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-slate-400">Paid Amount</p>
              <CheckCircle2 className="shrink-0 text-emerald-400" size={22} />
            </div>
            <p className="mt-4 break-words text-2xl font-bold sm:text-3xl">
              {formatCurrency(paidAmount)}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Bills marked as paid
            </p>
          </div>
        </section>

        {/* BILLS LIST */}
        <section className="min-w-0 rounded-2xl border border-white/10 bg-[#11182a] p-3 sm:p-5 lg:p-6">
          <div className="mb-5 flex min-w-0 flex-col justify-between gap-4 sm:mb-6 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold sm:text-2xl">Your Bills</h2>
              <p className="mt-1 text-sm text-slate-400">
                Manage all your bill reminders in one place.
              </p>
            </div>

            <div className="relative w-full min-w-0 sm:max-w-xs">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder="Search bills..."
                aria-label="Search bills"
                className="min-h-12 w-full min-w-0 rounded-xl border border-white/10 bg-[#090d1b] py-3 pl-10 pr-4 text-base outline-none focus:border-violet-500"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-16 text-center text-slate-400">
              Loading bills...
            </div>
          ) : filteredBills.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-center sm:py-16">
              <Receipt size={42} className="mb-4 text-slate-600" />
              <h3 className="text-lg font-semibold">
                {search ? 'No matching bills' : 'No bills added yet'}
              </h3>
              <p className="mt-2 max-w-sm text-sm leading-6 text-slate-400">
                {search
                  ? 'Try another search term.'
                  : 'Add your first bill to start tracking payments and due dates.'}
              </p>
              {!search && (
                <button
                  type="button"
                  onClick={openCreateForm}
                  className="mt-5 min-h-11 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold hover:bg-violet-500"
                >
                  Add Your First Bill
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredBills.map(bill => (
                <div
                  key={bill.id}
                  className="flex min-w-0 flex-col gap-4 rounded-xl border border-white/10 bg-[#0c1222] p-3 transition hover:border-violet-500/40 sm:flex-row sm:items-center sm:justify-between sm:p-4"
                >
                  <div className="flex min-w-0 items-start gap-3 sm:gap-4">
                    <div className="shrink-0 rounded-xl bg-violet-500/10 p-3 text-violet-400">
                      <IndianRupee size={21} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="break-words font-semibold">
                        {bill.title}
                      </h3>
                      <p className="mt-1 break-words text-xs text-slate-400">
                        {bill.category}
                        {bill.is_recurring && ' · Recurring'}
                      </p>
                      <p className="mt-2 flex items-center gap-2 text-xs text-slate-400">
                        <CalendarDays size={14} className="shrink-0" />
                        Due {formatDate(bill.due_date)}
                      </p>
                      <span
                        className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-medium capitalize ${statusStyle(bill.status)}`}
                      >
                        {bill.status}
                      </span>
                    </div>
                  </div>

                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-3 sm:justify-end sm:border-0 sm:pt-0">
                    <p className="mr-auto break-words text-lg font-bold sm:mr-2">
                      {formatCurrency(Number(bill.amount))}
                    </p>

                    <button
                      type="button"
                      disabled={actionLoading === bill.id}
                      onClick={() => void handleStatus(bill)}
                      className="min-h-10 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 transition hover:bg-white/5 disabled:opacity-50"
                    >
                      {actionLoading === bill.id
                        ? 'Updating...'
                        : bill.status === 'paid'
                          ? 'Mark Unpaid'
                          : 'Mark Paid'}
                    </button>

                    <button
                      type="button"
                      disabled={actionLoading === bill.id}
                      onClick={() => openEditForm(bill)}
                      aria-label="Edit bill"
                      title="Edit bill"
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-white/10 p-2 text-slate-300 hover:bg-white/5 disabled:opacity-50"
                    >
                      <Pencil size={16} />
                    </button>

                    <button
                      type="button"
                      disabled={actionLoading === bill.id}
                      onClick={() => void handleDelete(bill.id)}
                      aria-label="Delete bill"
                      title="Delete bill"
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-red-500/20 p-2 text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="flex items-start gap-2 text-xs leading-relaxed text-slate-500">
          <AlertCircle size={15} className="mt-0.5 shrink-0" />
          <span>
            Bill records are stored in your Life Admin database. Payments are
            not processed by this page.
          </span>
        </div>
      </div>

      {/* ADD / EDIT BILL MODAL */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overscroll-contain bg-black/70 p-3 sm:items-center sm:p-5"
          onMouseDown={event => {
            if (event.target === event.currentTarget) closeForm()
          }}
        >
          <form
            onSubmit={handleSave}
            className="my-2 max-h-[calc(100dvh-16px)] w-full max-w-xl min-w-0 space-y-5 overflow-y-auto overscroll-contain rounded-2xl border border-white/10 bg-[#11182a] p-4 shadow-2xl sm:my-5 sm:max-h-[calc(100dvh-40px)] sm:p-6"
          >
            {error && (
              <div className="break-words rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
                {error}
              </div>
            )}

            {duplicateWarning.length > 0 && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
                <div className="flex items-center gap-2 font-semibold text-amber-300">
                  <Copy size={18} className="shrink-0" />
                  Possible duplicate bill detected
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  The following unpaid bill already exists. Check it before
                  adding another one.
                </p>
                <div className="mt-3 space-y-2">
                  {duplicateWarning.map(bill => (
                    <div
                      key={bill.id}
                      className="rounded-lg border border-white/10 bg-[#090d1b] p-3 text-sm"
                    >
                      <div className="flex flex-wrap justify-between gap-2">
                        <span className="break-words font-medium">
                          {bill.title}
                        </span>
                        <span className="font-semibold text-amber-300">
                          {formatCurrency(Number(bill.amount))}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        {bill.category} · Due {formatDate(bill.due_date)} ·{' '}
                        {bill.status}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-xl font-bold">
                  {editingId !== null ? 'Edit Bill' : 'Add New Bill'}
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  Enter your bill details below.
                </p>
              </div>
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                aria-label="Close form"
                className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg p-2 text-slate-400 hover:bg-white/5 disabled:opacity-50"
              >
                <X size={20} />
              </button>
            </div>

            <div className="min-w-0">
              <label className="mb-2 block text-sm text-slate-300">
                Bill Title
              </label>
              <input
                required
                maxLength={200}
                value={form.title}
                onChange={event =>
                  setForm({ ...form, title: event.target.value })
                }
                placeholder="e.g. Electricity Bill"
                className="min-h-12 w-full min-w-0 rounded-xl border border-white/10 bg-[#090d1b] px-4 py-3 text-base outline-none focus:border-violet-500"
              />
            </div>

            <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                <label className="mb-2 block text-sm text-slate-300">
                  Category
                </label>
                <select
                  value={form.category}
                  onChange={event =>
                    setForm({ ...form, category: event.target.value })
                  }
                  className="min-h-12 w-full min-w-0 rounded-xl border border-white/10 bg-[#090d1b] px-4 py-3 text-base outline-none focus:border-violet-500"
                >
                  {[
                    'Utilities',
                    'Rent',
                    'Internet',
                    'Mobile',
                    'Insurance',
                    'Education',
                    'Loan',
                    'Other',
                  ].map(category => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0">
                <label className="mb-2 block text-sm text-slate-300">
                  Amount (₹)
                </label>
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.amount || ''}
                  onChange={event =>
                    setForm({ ...form, amount: Number(event.target.value) })
                  }
                  placeholder="e.g. 1500"
                  className="min-h-12 w-full min-w-0 rounded-xl border border-white/10 bg-[#090d1b] px-4 py-3 text-base outline-none focus:border-violet-500"
                />
              </div>
            </div>

            <div className="min-w-0">
              <label className="mb-2 block text-sm text-slate-300">
                Due Date
              </label>
              <input
                required
                type="date"
                value={form.due_date}
                onChange={event =>
                  setForm({ ...form, due_date: event.target.value })
                }
                className="min-h-12 w-full min-w-0 rounded-xl border border-white/10 bg-[#090d1b] px-4 py-3 text-base text-white outline-none focus:border-violet-500"
              />
            </div>

            <label className="flex min-h-11 items-center gap-3 text-sm text-slate-300">
              <input
                type="checkbox"
                checked={Boolean(form.is_recurring)}
                onChange={event =>
                  setForm({ ...form, is_recurring: event.target.checked })
                }
                className="h-4 w-4 shrink-0 accent-violet-600"
              />
              This is a recurring bill
            </label>

            {form.is_recurring && (
              <div className="min-w-0">
                <label className="mb-2 block text-sm text-slate-300">
                  Recurrence Interval
                </label>
                <select
                  value={form.recurrence_interval || 'monthly'}
                  onChange={event =>
                    setForm({
                      ...form,
                      recurrence_interval: event.target.value,
                    })
                  }
                  className="min-h-12 w-full min-w-0 rounded-xl border border-white/10 bg-[#090d1b] px-4 py-3 text-base outline-none focus:border-violet-500"
                >
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </div>
            )}

            <div className="min-w-0">
              <label className="mb-2 block text-sm text-slate-300">
                Notes (Optional)
              </label>
              <textarea
                rows={3}
                maxLength={2000}
                value={form.notes || ''}
                onChange={event =>
                  setForm({ ...form, notes: event.target.value })
                }
                placeholder="Add any useful details..."
                className="w-full min-w-0 resize-y rounded-xl border border-white/10 bg-[#090d1b] px-4 py-3 text-base outline-none focus:border-violet-500"
              />
            </div>

            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={closeForm}
                className="min-h-12 rounded-xl border border-white/10 px-5 py-3 text-sm text-slate-300 hover:bg-white/5 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-12 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving
                  ? 'Saving...'
                  : editingId !== null
                    ? 'Update Bill'
                    : 'Save Bill'}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  )
}

export default Bills

