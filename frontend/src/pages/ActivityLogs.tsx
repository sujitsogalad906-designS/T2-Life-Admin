
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  RefreshCw,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  History,
  XCircle,
  Bot,
} from 'lucide-react'
import api from '../services/api'

interface ActivityItem {
  id: number
  agent_name: string
  action: string
  details: string | null
  status: string
  error_message: string | null
  created_at: string
}

export default function ActivityLogs() {
  const [activities, setActivities] = useState<ActivityItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<'all' | 'success' | 'failed' | 'other'>('all')

  const loadActivities = useCallback(async () => {
    try {
      setLoading(true)
      setError('')

      const response = await api.get('/api/activities/')
      const data = response.data.activities

      setActivities(Array.isArray(data) ? data : [])
    } catch {
      setError(
        'Unable to load activity logs. Please check that the backend is running.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadActivities()
  }, [loadActivities])

  const getStatusCategory = (status: string) => {
    const value = status?.toLowerCase()

    if (value === 'success' || value === 'completed') return 'success'
    if (value === 'failed' || value === 'error') return 'failed'

    return 'other'
  }

  const successful = useMemo(
    () =>
      activities.filter(
        (item) => getStatusCategory(item.status) === 'success',
      ).length,
    [activities],
  )

  const failed = useMemo(
    () =>
      activities.filter(
        (item) => getStatusCategory(item.status) === 'failed',
      ).length,
    [activities],
  )

  const filteredActivities = useMemo(() => {
    if (filter === 'all') return activities

    return activities.filter(
      (item) => getStatusCategory(item.status) === filter,
    )
  }, [activities, filter])

  const getStatusStyle = (status: string) => {
    const category = getStatusCategory(status)

    if (category === 'success') {
      return 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
    }

    if (category === 'failed') {
      return 'border-red-500/20 bg-red-500/10 text-red-400'
    }

    return 'border-slate-700 bg-slate-800 text-slate-400'
  }

  const getStatusIcon = (status: string) => {
    const category = getStatusCategory(status)

    if (category === 'success') {
      return <CheckCircle2 size={15} />
    }

    if (category === 'failed') {
      return <XCircle size={15} />
    }

    return <Clock size={15} />
  }

  const formatDate = (value: string) => {
    const date = new Date(value)

    if (Number.isNaN(date.getTime())) return 'Unknown date'

    return date.toLocaleString([], {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
  }

  return (
    <main className="min-h-screen min-w-0 overflow-x-clip bg-slate-950 px-3 py-4 text-white sm:p-6 lg:p-8">
      <div className="mx-auto w-full max-w-7xl space-y-5 sm:space-y-7">

        <header className="flex min-w-0 flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="mb-2 flex items-center gap-2 text-xs font-medium text-cyan-400 sm:text-sm">
              <Activity size={17} />
              LIFE ADMIN / SYSTEM
            </div>

            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
              Activity Logs
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
              Track actions performed by your AI assistant and monitor system activity.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadActivities()}
            disabled={loading}
            className="flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm font-semibold transition hover:border-cyan-500/40 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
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
            title="Total Activities"
            value={activities.length}
            icon={<History size={21} />}
          />

          <StatCard
            title="Successful"
            value={successful}
            icon={<CheckCircle2 size={21} />}
          />

          <StatCard
            title="Failed"
            value={failed}
            icon={<AlertCircle size={21} />}
          />
        </section>

        <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
          <div className="flex min-w-0 flex-col justify-between gap-4 border-b border-slate-800 p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Activity size={19} className="shrink-0 text-cyan-400" />

                <h2 className="text-base font-semibold sm:text-lg">
                  Recent Activity
                </h2>
              </div>

              <p className="mt-1 text-xs text-slate-500">
                {activities.length} recorded{' '}
                {activities.length === 1 ? 'activity' : 'activities'}
              </p>
            </div>

            <div
              className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
              aria-label="Filter activities"
            >
              {(['all', 'success', 'failed', 'other'] as const).map((item) => (
                <button
                  type="button"
                  key={item}
                  onClick={() => setFilter(item)}
                  aria-pressed={filter === item}
                  className={`min-h-10 rounded-lg px-3 py-2 text-xs font-medium capitalize transition sm:px-4 ${
                    filter === item
                      ? 'bg-cyan-600 text-white'
                      : 'border border-slate-700 bg-slate-950 text-slate-400 hover:text-white'
                  }`}
                >
                  {item === 'all'
                    ? 'All'
                    : item === 'other'
                      ? 'Other'
                      : item}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div
              className="flex flex-col items-center justify-center gap-3 p-10 text-center text-slate-400 sm:p-12"
              role="status"
            >
              <Loader2 className="animate-spin text-cyan-400" size={28} />
              <p className="text-sm">Loading activities...</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center gap-3 p-6 text-center sm:p-10">
              <AlertCircle size={32} className="text-red-400" />

              <p className="max-w-lg break-words text-sm leading-6 text-red-400">
                {error}
              </p>

              <button
                type="button"
                onClick={() => void loadActivities()}
                className="min-h-11 rounded-xl border border-slate-700 bg-slate-800 px-5 py-2.5 text-sm font-medium transition hover:bg-slate-700"
              >
                Try Again
              </button>
            </div>
          ) : filteredActivities.length === 0 ? (
            <div className="px-4 py-12 text-center sm:px-5 sm:py-14">
              <Activity
                className="mx-auto mb-4 text-slate-500"
                size={38}
              />

              <h3 className="font-semibold text-white">
                {activities.length === 0
                  ? 'No activities yet'
                  : 'No matching activities'}
              </h3>

              <p className="mt-2 text-sm text-slate-400">
                {activities.length === 0
                  ? "Your assistant's actions will appear here."
                  : 'Try selecting a different activity filter.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-800">
              {filteredActivities.map((item) => (
                <article
                  key={item.id}
                  className="flex min-w-0 flex-col gap-4 p-4 transition hover:bg-slate-800/30 sm:p-5 lg:flex-row lg:items-start lg:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <h3 className="break-words text-sm font-semibold text-white sm:text-base">
                        {item.action}
                      </h3>

                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium capitalize ${getStatusStyle(item.status)}`}
                      >
                        {getStatusIcon(item.status)}
                        {item.status || 'Unknown'}
                      </span>
                    </div>

                    <p className="mt-2 break-words whitespace-pre-wrap text-sm leading-6 text-slate-400">
                      {item.details || 'No additional details'}
                    </p>

                    <div className="mt-3 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <Bot size={14} className="shrink-0 text-cyan-400" />
                        <span className="break-words">
                          Agent: {item.agent_name || 'Unknown'}
                        </span>
                      </span>

                      <span className="inline-flex items-center gap-1.5">
                        <Clock size={14} className="shrink-0 text-cyan-400" />
                        {formatDate(item.created_at)}
                      </span>
                    </div>

                    {item.error_message && (
                      <div className="mt-3 flex min-w-0 items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/5 p-3">
                        <AlertCircle
                          size={16}
                          className="mt-0.5 shrink-0 text-red-400"
                        />

                        <p className="min-w-0 break-words text-xs leading-5 text-red-400">
                          {item.error_message}
                        </p>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <footer className="px-2 pb-3 text-center text-xs text-slate-600">
          Life Admin · AI Assistant Activity History
        </footer>
      </div>
    </main>
  )
}

function StatCard({
  title,
  value,
  icon,
}: {
  title: string
  value: number
  icon: React.ReactNode
}) {
  return (
    <div className="flex min-w-0 items-center gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:block sm:p-5">
      <div className="shrink-0 text-cyan-400 sm:mb-4">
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

