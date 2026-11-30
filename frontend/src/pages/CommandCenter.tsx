
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft, CheckCircle2, Circle, Plus, Search, Trash2, Pencil, X,
  ListTodo, Sparkles, Send, Bot, CalendarDays, Wallet, Receipt,
  RefreshCw, Target, Clock, Lightbulb, Brain, ShieldCheck,
  AlertTriangle, Mic, MicOff,
} from 'lucide-react'

import {
  createTask,
  deleteTask,
  getTasks,
  updateTask,
  getBills,
  updateBill,
  deleteBill,
  getDailyPlan,
  createAgentPlan,
  executeAgentPlan,
  type Task,
  type TaskInput,
  type Bill,
  type DailyPlannerResponse,
  type PlannerPriority,
  type AgentPlan,
  type AgentPlanResponse,
} from '../services/api'

type SpeechRecognitionEventLike = {
  results: ArrayLike<ArrayLike<{ transcript: string }>>
}

type SpeechRecognitionLike = {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

type SpeechRecognitionWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike
  webkitSpeechRecognition?: new () => SpeechRecognitionLike
}

function CommandCenter() {
  const navigate = useNavigate()

  const [tasks, setTasks] = useState<Task[]>([])
  const [bills, setBills] = useState<Bill[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [saving, setSaving] = useState(false)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium')
  const [dueDate, setDueDate] = useState('')

  const [aiCommand, setAiCommand] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiExecuting, setAiExecuting] = useState(false)
  const [aiResult, setAiResult] = useState('')
  const [aiError, setAiError] = useState('')
  const [agentPlan, setAgentPlan] = useState<AgentPlan | null>(null)

  const [isListening, setIsListening] = useState(false)
  const [voiceError, setVoiceError] = useState('')
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)

  const [billUpdating, setBillUpdating] = useState<number | null>(null)

  const [dailyPlanner, setDailyPlanner] =
    useState<DailyPlannerResponse | null>(null)
  const [plannerLoading, setPlannerLoading] = useState(true)
  const [plannerError, setPlannerError] = useState('')

  const loadTasks = async () => {
    try {
      setTasks(await getTasks())
    } catch {
      setError('Unable to load tasks. Check whether the backend is running.')
    }
  }

  const loadBills = async () => {
    try {
      setBills(await getBills())
    } catch {
      setError('Unable to load bills. Check whether the backend is running.')
    }
  }

  const loadPlanner = async () => {
    try {
      setPlannerLoading(true)
      setPlannerError('')
      setDailyPlanner(await getDailyPlan())
    } catch {
      setPlannerError('Unable to generate your daily plan. Check the backend and try again.')
    } finally {
      setPlannerLoading(false)
    }
  }

  const loadData = async () => {
    setError('')
    await Promise.all([loadTasks(), loadBills(), loadPlanner()])
    setLoading(false)
  }

  useEffect(() => {
    void loadData()
  }, [])

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop()
      window.speechSynthesis?.cancel()
    }
  }, [])

  const speak = (message: string) => {
    if (!('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(message)
    utterance.lang = 'en-IN'
    utterance.rate = 1
    window.speechSynthesis.speak(utterance)
  }

  const handleShowPendingTasks = () => {
    const pending = tasks.filter(task => task.status !== 'completed')

    if (pending.length === 0) {
      speak('Great! You have no pending tasks.')
      setAiResult('You have no pending tasks.')
      return
    }

    const message = `You have ${pending.length} pending tasks. ` +
      pending.map((task, index) => `${index + 1}. ${task.title}`).join('. ')

    setAiResult(message)
    speak(message)
  }

  const handleVoiceInput = () => {
    if (isListening) {
      recognitionRef.current?.stop()
      return
    }

    const speechWindow = window as SpeechRecognitionWindow
    const SpeechRecognition =
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition

    if (!SpeechRecognition) {
      setVoiceError('Voice input is not supported. Please use Chrome or Edge.')
      return
    }

    const recognition = new SpeechRecognition()
    recognition.lang = 'en-IN'
    recognition.continuous = false
    recognition.interimResults = false

    recognition.onresult = event => {
      const transcript = Array.from(event.results)
        .map(result => result[0].transcript)
        .join(' ')
        .trim()

      if (!transcript) return

      if (/pending|incomplete|remaining tasks/i.test(transcript)) {
        handleShowPendingTasks()
        setAiCommand('')
        return
      }

      setAiCommand(transcript)
      setAiError('')
      setAiResult('')
      setAgentPlan(null)
    }

    recognition.onerror = event => {
      setVoiceError(
        event.error === 'not-allowed'
          ? 'Microphone permission denied. Please allow microphone access.'
          : `Voice input error: ${event.error}`,
      )
      setIsListening(false)
    }

    recognition.onend = () => {
      setIsListening(false)
      recognitionRef.current = null
    }

    try {
      setVoiceError('')
      recognitionRef.current = recognition
      setIsListening(true)
      recognition.start()
    } catch {
      setIsListening(false)
      recognitionRef.current = null
      setVoiceError('Could not start voice input. Please try again.')
    }
  }

  const resetForm = () => {
    setTitle('')
    setDescription('')
    setPriority('medium')
    setDueDate('')
    setEditingTask(null)
    setShowForm(false)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!title.trim()) {
      setError('Please enter a task title.')
      return
    }

    const data: TaskInput = {
      title: title.trim(),
      description: description.trim(),
      priority,
      due_date: dueDate ? `${dueDate}T23:59:00` : null,
    }

    try {
      setSaving(true)
      setError('')

      if (editingTask) {
        await updateTask(editingTask.id, data)
      } else {
        await createTask(data)
      }

      resetForm()
      await Promise.all([loadTasks(), loadPlanner()])
    } catch {
      setError('Could not save the task. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const handleAgentPlan = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!aiCommand.trim()) {
      setAiError('Please enter a command.')
      return
    }

    try {
      setAiLoading(true)
      setAiError('')
      setAiResult('')
      setAgentPlan(null)

      const result: AgentPlanResponse = await createAgentPlan(aiCommand.trim())
      setAgentPlan(result.plan)
      setAiResult(result.message || 'Your plan is ready for review.')
      setAiCommand('')
    } catch (err: unknown) {
      const message =
        typeof err === 'object' && err !== null && 'message' in err
          ? String(err.message)
          : 'Unable to create an execution plan.'

      setAiError(message)
    } finally {
      setAiLoading(false)
    }
  }

  const canExecutePlan =
    agentPlan !== null &&
    agentPlan.status === 'ready' &&
    agentPlan.steps.length > 0 &&
    agentPlan.steps.every(
      step =>
        step.requires_approval !== true &&
        (step.action_type === 'create_task' ||
          step.action_type === 'create_bill'),
    )

  const handleAgentExecute = async () => {
    if (!agentPlan || !canExecutePlan) {
      setAiError('This plan cannot be executed automatically.')
      return
    }

    if (!window.confirm('Execute the reviewed plan?')) return

    try {
      setAiExecuting(true)
      setAiError('')
      setAiResult('')

      const result = await executeAgentPlan(agentPlan)
      setAiResult(result.message || 'Plan executed successfully.')
      setAgentPlan(null)

      await Promise.all([loadTasks(), loadBills(), loadPlanner()])
    } catch (err: unknown) {
      const message =
        typeof err === 'object' && err !== null && 'message' in err
          ? String(err.message)
          : 'Unable to execute the plan.'

      setAiError(message)
    } finally {
      setAiExecuting(false)
    }
  }

  const clearAgentPlan = () => {
    setAgentPlan(null)
    setAiError('')
    setAiResult('')
  }

  const startEdit = (task: Task) => {
    setEditingTask(task)
    setTitle(task.title)
    setDescription(task.description || '')
    setPriority(task.priority as 'low' | 'medium' | 'high')
    setDueDate(task.due_date ? task.due_date.slice(0, 10) : '')
    setShowForm(true)
  }

  const toggleComplete = async (task: Task) => {
    try {
      setError('')
      await updateTask(task.id, {
        status: task.status === 'completed' ? 'pending' : 'completed',
      })
      await Promise.all([loadTasks(), loadPlanner()])
    } catch {
      setError('Could not update the task status.')
    }
  }

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this task permanently?')) return

    try {
      setError('')
      await deleteTask(id)
      await Promise.all([loadTasks(), loadPlanner()])
    } catch {
      setError('Could not delete the task.')
    }
  }

  const handleBillStatus = async (bill: Bill) => {
    const newStatus = bill.status === 'paid' ? 'upcoming' : 'paid'

    if (
      newStatus === 'paid' &&
      !window.confirm(`Mark "${bill.title}" as paid?`)
    ) return

    try {
      setBillUpdating(bill.id)
      setError('')
      await updateBill(bill.id, { status: newStatus })
      await Promise.all([loadBills(), loadPlanner()])
    } catch {
      setError('Could not update the bill status.')
    } finally {
      setBillUpdating(null)
    }
  }

  const handleDeleteBill = async (id: number) => {
    if (!window.confirm('Delete this bill permanently?')) return

    try {
      setError('')
      await deleteBill(id)
      await Promise.all([loadBills(), loadPlanner()])
    } catch {
      setError('Could not delete the bill.')
    }
  }

  const filteredTasks = tasks.filter(task =>
    `${task.title} ${task.description || ''}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  )

  const pendingCount = tasks.filter(task => task.status !== 'completed').length
  const completedCount = tasks.filter(task => task.status === 'completed').length
  const unpaidBills = bills.filter(bill => bill.status !== 'paid')
  const paidBills = bills.filter(bill => bill.status === 'paid')
  const totalUnpaid = unpaidBills.reduce((sum, bill) => sum + bill.amount, 0)

  const priorityStyle = {
    high: 'border-red-500/30 bg-red-500/10 text-red-400',
    medium: 'border-amber-500/30 bg-amber-500/10 text-amber-400',
    low: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
  }

  const billStatusStyle = {
    upcoming: 'border-blue-500/30 bg-blue-500/10 text-blue-400',
    paid: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
    overdue: 'border-red-500/30 bg-red-500/10 text-red-400',
  }

  const formatDate = (value: string | null) => {
    if (!value) return 'No due date'
    return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  const renderPlannerPriority = (item: PlannerPriority, index: number) => (
    <div
      key={`${item.type}-${item.title}-${index}`}
      className="min-w-0 rounded-xl border border-white/10 bg-[#090d1b]/60 p-3 sm:p-4"
    >
      <div className="flex min-w-0 flex-col justify-between gap-3 sm:flex-row">
        <div className="min-w-0">
          <h3 className="break-words font-semibold">
            {index + 1}. {item.title}
          </h3>
          <p className="mt-1 break-words text-sm text-slate-400">{item.reason}</p>
          <p className="mt-2 text-xs text-slate-500 capitalize">
            {item.type} {item.due_date ? `· Due ${formatDate(item.due_date)}` : ''}
          </p>
        </div>
        <span className="h-fit w-fit shrink-0 rounded-full border border-white/10 px-3 py-1 text-xs capitalize">
          {item.urgency}
        </span>
      </div>
    </div>
  )

  return (
    <main className="min-h-screen w-full min-w-0 overflow-x-clip bg-[#090d1b] px-3 py-5 text-white sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto w-full max-w-6xl min-w-0">

        <button
          type="button"
          onClick={() => navigate('/')}
          className="mb-6 flex min-h-11 items-center gap-2 text-sm text-slate-400 transition-colors hover:text-white sm:mb-8"
        >
          <ArrowLeft size={17} />
          Back to Dashboard
        </button>

        <div className="mb-8 flex min-w-0 flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="mb-3 flex items-center gap-2 text-sm text-indigo-400">
              <ListTodo size={17} /> LIFE ADMIN WORKSPACE
            </div>
            <h1 className="text-3xl font-bold sm:text-4xl">Command Center</h1>
            <p className="mt-2 text-sm leading-6 text-slate-400 sm:text-base">
              Manage your tasks, bills, and everyday responsibilities.
            </p>
          </div>
          <button
            type="button"
            onClick={() => { resetForm(); setShowForm(true) }}
            className="flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 font-medium transition hover:bg-indigo-500 sm:w-auto"
          >
            <Plus size={18} /> Add New Task
          </button>
        </div>

        {/* AI COMMAND CENTER */}
        <section className="mb-7 min-w-0 rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-500/10 via-[#11182b] to-purple-500/10 p-4 sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="shrink-0 rounded-xl bg-indigo-500/20 p-3 text-indigo-400">
                <Sparkles size={24} />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg font-bold sm:text-xl">AI Command Center</h2>
                <p className="text-sm text-slate-400">Your intelligent personal assistant.</p>
              </div>
            </div>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">
              Gemini AI Connected
            </span>
          </div>

          <div className="mb-4 flex min-w-0 gap-3 rounded-xl border border-white/10 bg-[#090d1b]/60 p-3 sm:p-4">
            <Bot size={21} className="mt-0.5 shrink-0 text-indigo-400" />
            <div className="min-w-0">
              <p className="text-sm font-medium">What can I help you organize?</p>
              <p className="mt-1 text-xs leading-5 text-slate-400">
                Type or speak a command. Review the plan before executing it.
              </p>
            </div>
          </div>

          <form onSubmit={handleAgentPlan} className="flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap lg:flex-nowrap">
            <input
              value={aiCommand}
              onChange={event => setAiCommand(event.target.value)}
              placeholder="Type or speak your command..."
              maxLength={5000}
              disabled={aiLoading || aiExecuting}
              className="min-h-12 min-w-0 w-full flex-1 rounded-xl border border-white/10 bg-[#090d1b] px-4 py-3 text-base outline-none focus:border-indigo-500"
            />

            <div className="flex w-full gap-2 sm:w-auto">
              <button
                type="button"
                onClick={handleVoiceInput}
                disabled={aiLoading || aiExecuting}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-indigo-500/30 px-4 py-3 text-sm text-indigo-300 disabled:opacity-50 sm:flex-none sm:px-5"
              >
                {isListening ? <MicOff size={18} /> : <Mic size={18} />}
                {isListening ? 'Stop' : 'Speak'}
              </button>

              <button
                type="submit"
                disabled={aiLoading || aiExecuting || !aiCommand.trim()}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-medium transition hover:bg-indigo-500 disabled:opacity-50 sm:flex-none sm:px-6"
              >
                <Send size={17} />
                {aiLoading ? 'Planning...' : 'Generate Plan'}
              </button>
            </div>
          </form>

          {isListening && (
            <p className="mt-3 text-sm text-red-300">Listening... Speak your command.</p>
          )}
          {voiceError && <p className="mt-3 break-words text-sm text-red-300">{voiceError}</p>}
          {aiLoading && <p className="mt-4 text-sm text-indigo-300">Gemini is preparing your plan...</p>}

          {aiResult && (
            <div className="mt-4 break-words rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
              <CheckCircle2 size={17} className="mr-2 inline" /> {aiResult}
            </div>
          )}

          {aiError && (
            <div className="mt-4 break-words rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
              {aiError}
            </div>
          )}

          {agentPlan && (
            <div className="mt-5 min-w-0 rounded-2xl border border-indigo-500/30 bg-[#090d1b]/80 p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h3 className="flex items-center gap-2 text-base font-bold sm:text-lg">
                  <ShieldCheck className="shrink-0 text-indigo-400" />
                  Execution Plan Review
                </h3>
                <span className="rounded-full border border-indigo-500/30 px-3 py-1 text-xs capitalize text-indigo-300">
                  {agentPlan.status}
                </span>
              </div>

              <p className="mb-4 break-words text-sm leading-6 text-slate-300">{agentPlan.summary}</p>

              <div className="space-y-3">
                {agentPlan.steps.map((step, index) => (
                  <div
                    key={`${step.step}-${index}`}
                    className="min-w-0 rounded-xl border border-white/10 bg-white/[0.03] p-3 sm:p-4"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="shrink-0 rounded-lg bg-indigo-500/15 px-3 py-1 text-sm text-indigo-300">
                        {step.step || index + 1}
                      </span>
                      <h4 className="break-words font-semibold">{step.title}</h4>
                    </div>
                    <p className="mt-2 break-words text-sm text-slate-400">
                      {step.description || step.reason}
                    </p>
                    <p className="mt-2 break-words text-xs text-slate-500">
                      {step.action_type.replaceAll('_', ' ')}
                      {step.priority ? ` · ${step.priority} priority` : ''}
                      {step.due_date ? ` · Due ${formatDate(step.due_date)}` : ''}
                      {step.amount != null ? ` · ₹${Number(step.amount).toLocaleString('en-IN')}` : ''}
                    </p>
                    {step.requires_approval && (
                      <p className="mt-2 text-xs text-amber-300">
                        <AlertTriangle size={14} className="mr-1 inline" />
                        This action requires approval.
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {!canExecutePlan && (
                <p className="mt-4 text-sm leading-6 text-amber-300">
                  This plan contains unsupported or approval-required actions and cannot be executed automatically.
                </p>
              )}

              <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => void handleAgentExecute()}
                  disabled={!canExecutePlan || aiExecuting}
                  className="flex min-h-12 items-center justify-center rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold disabled:opacity-40"
                >
                  <CheckCircle2 size={17} className="mr-2 inline" />
                  {aiExecuting ? 'Executing...' : 'Approve & Execute'}
                </button>
                <button
                  type="button"
                  onClick={clearAgentPlan}
                  disabled={aiExecuting}
                  className="min-h-12 rounded-xl border border-white/10 px-5 py-3 text-sm"
                >
                  Cancel Plan
                </button>
              </div>
            </div>
          )}

          <div className="mt-5">
            <p className="mb-2 text-xs uppercase tracking-wider text-slate-500">Try asking</p>
            <div className="flex flex-wrap gap-2">
              {[
                'Remind me to submit my assignment tomorrow',
                'Create a high priority task to prepare my presentation next Monday',
                'Remind me to pay my electricity bill of 1500 rupees on December 5, 2026',
                'Remember my monthly internet bill of 799 rupees due December 10, 2026',
              ].map(example => (
                <button
                  key={example}
                  type="button"
                  onClick={() => {
                    setAiCommand(example)
                    setAiError('')
                    setAiResult('')
                    setAgentPlan(null)
                  }}
                  className="max-w-full rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-left text-xs leading-5 text-slate-300 transition hover:border-indigo-500/40"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* AI DAILY PLANNER */}
        <section className="mb-8 min-w-0 rounded-2xl border border-purple-500/30 bg-gradient-to-br from-purple-500/10 via-[#11182b] to-indigo-500/10 p-4 sm:p-6">
          <div className="mb-6 flex min-w-0 flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-center gap-3">
              <div className="shrink-0 rounded-xl bg-purple-500/20 p-3 text-purple-300">
                <Brain size={24} />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg font-bold sm:text-xl">AI Daily Planner</h2>
                <p className="text-sm text-slate-400">Your AI-generated daily priorities.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadPlanner()}
              disabled={plannerLoading}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm disabled:opacity-50 sm:w-auto"
            >
              <RefreshCw size={15} className={plannerLoading ? 'animate-spin' : ''} />
              Refresh Plan
            </button>
          </div>

          {plannerLoading ? (
            <p className="p-8 text-center text-slate-400">Preparing your daily plan...</p>
          ) : plannerError ? (
            <div className="break-words rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
              {plannerError}
              <button
                type="button"
                onClick={() => void loadPlanner()}
                className="ml-3 underline"
              >
                Try again
              </button>
            </div>
          ) : dailyPlanner?.success && dailyPlanner.plan ? (
            <div className="min-w-0 space-y-5">
              <div className="rounded-xl border border-purple-500/20 bg-[#090d1b]/60 p-4 sm:p-5">
                <p className="mb-2 text-sm font-semibold text-purple-300">YOUR DAILY BRIEFING</p>
                <p className="break-words text-sm leading-7 text-slate-200">{dailyPlanner.plan.summary}</p>
                <p className="mt-3 text-xs text-slate-500">
                  Plan generated for {formatDate(dailyPlanner.date)}
                </p>
              </div>

              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 p-4">
                  <ListTodo className="inline text-indigo-400" size={17} />
                  <span className="ml-2 text-sm text-slate-400">Pending Tasks</span>
                  <p className="mt-2 text-2xl font-bold">{dailyPlanner.pending_tasks}</p>
                </div>
                <div className="rounded-xl border border-white/10 p-4">
                  <Wallet className="inline text-emerald-400" size={17} />
                  <span className="ml-2 text-sm text-slate-400">Unpaid Bills</span>
                  <p className="mt-2 text-2xl font-bold">{dailyPlanner.unpaid_bills}</p>
                </div>
              </div>

              <div>
                <h3 className="mb-3 flex items-center gap-2 font-semibold">
                  <Target className="text-indigo-400" size={19} /> Today's Priorities
                </h3>
                {dailyPlanner.plan.priorities.length
                  ? <div className="space-y-3">{dailyPlanner.plan.priorities.map(renderPlannerPriority)}</div>
                  : <p className="text-sm text-slate-400">No priorities returned.</p>}
              </div>

              <div>
                <h3 className="mb-3 flex items-center gap-2 font-semibold">
                  <Lightbulb className="text-amber-400" size={19} /> AI Recommendations
                </h3>
                {dailyPlanner.plan.recommendations.length
                  ? dailyPlanner.plan.recommendations.map((item, index) => (
                    <p key={index} className="mb-2 break-words rounded-xl border border-white/10 p-4 text-sm text-slate-300">
                      {item}
                    </p>
                  ))
                  : <p className="text-sm text-slate-400">No additional recommendations.</p>}
              </div>

              <div>
                <h3 className="mb-3 flex items-center gap-2 font-semibold">
                  <Clock className="text-blue-400" size={19} /> Upcoming Deadlines
                </h3>
                {dailyPlanner.plan.upcoming_deadlines.length
                  ? dailyPlanner.plan.upcoming_deadlines.map((item, index) => (
                    <div
                      key={`${item.type}-${item.title}-${index}`}
                      className="mb-2 flex min-w-0 flex-col justify-between gap-2 rounded-xl border border-white/10 p-4 sm:flex-row"
                    >
                      <span className="break-words text-sm">{item.title}</span>
                      <span className="shrink-0 text-xs text-blue-300">{formatDate(item.due_date)}</span>
                    </div>
                  ))
                  : <p className="text-sm text-slate-400">No upcoming deadlines.</p>}
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-400">The planner did not return a usable plan.</p>
          )}
        </section>

        {/* TASK STATISTICS */}
        <div className="mb-7 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 sm:p-5">
            <p className="text-sm text-slate-400">Total Tasks</p>
            <p className="mt-2 text-3xl font-bold">{tasks.length}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 sm:p-5">
            <p className="text-sm text-slate-400">Pending Tasks</p>
            <p className="mt-2 text-3xl font-bold text-amber-400">{pendingCount}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 sm:p-5">
            <p className="text-sm text-slate-400">Completed Tasks</p>
            <p className="mt-2 text-3xl font-bold text-emerald-400">{completedCount}</p>
          </div>
        </div>

        {/* FINANCE SUMMARY */}
        <section className="mb-8 min-w-0">
          <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
            <Wallet className="text-emerald-400" size={21} /> Finance Overview
          </h2>
          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 sm:p-5">
              <p className="text-sm text-slate-400">Total Bills</p>
              <p className="mt-2 text-3xl font-bold">{bills.length}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 sm:p-5">
              <p className="text-sm text-slate-400">Unpaid Bills</p>
              <p className="mt-2 text-3xl font-bold text-amber-400">{unpaidBills.length}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 sm:p-5">
              <p className="text-sm text-slate-400">Outstanding Amount</p>
              <p className="mt-2 break-words text-2xl font-bold text-emerald-400 sm:text-3xl">
                ₹{totalUnpaid.toLocaleString('en-IN')}
              </p>
            </div>
          </div>
        </section>

        {error && (
          <div className="mb-5 break-words rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            {error}
          </div>
        )}

        {/* TASK FORM */}
        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="mb-7 min-w-0 rounded-2xl border border-indigo-500/30 bg-[#11182b] p-4 sm:p-6"
          >
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold sm:text-xl">
                {editingTask ? 'Edit Task' : 'Create New Task'}
              </h2>
              <button
                type="button"
                aria-label="Close task form"
                onClick={resetForm}
                className="rounded-lg p-2 hover:bg-white/10"
              >
                <X size={20} />
              </button>
            </div>

            <div className="grid min-w-0 gap-4 sm:grid-cols-2">
              <label className="min-w-0 sm:col-span-2">
                <span className="mb-2 block text-sm text-slate-300">Task title *</span>
                <input
                  required
                  value={title}
                  onChange={event => setTitle(event.target.value)}
                  className="min-h-12 min-w-0 w-full rounded-xl border border-white/10 bg-[#090d1b] px-4 py-3 text-base outline-none focus:border-indigo-500"
                />
              </label>
              <label className="min-w-0 sm:col-span-2">
                <span className="mb-2 block text-sm text-slate-300">Description</span>
                <textarea
                  value={description}
                  onChange={event => setDescription(event.target.value)}
                  rows={3}
                  className="min-h-24 min-w-0 w-full rounded-xl border border-white/10 bg-[#090d1b] px-4 py-3 text-base outline-none focus:border-indigo-500"
                />
              </label>
              <label className="min-w-0">
                <span className="mb-2 block text-sm text-slate-300">Priority</span>
                <select
                  value={priority}
                  onChange={event => setPriority(event.target.value as 'low' | 'medium' | 'high')}
                  className="min-h-12 w-full rounded-xl border border-white/10 bg-[#090d1b] px-4 py-3 text-base"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </label>
              <label className="min-w-0">
                <span className="mb-2 block text-sm text-slate-300">Due date</span>
                <input
                  type="date"
                  value={dueDate}
                  onChange={event => setDueDate(event.target.value)}
                  className="min-h-12 w-full min-w-0 rounded-xl border border-white/10 bg-[#090d1b] px-4 py-3 text-base"
                />
              </label>
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <button
                type="submit"
                disabled={saving}
                className="min-h-12 rounded-xl bg-indigo-600 px-5 py-3 font-medium disabled:opacity-50"
              >
                {saving ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Task'}
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="min-h-12 rounded-xl border border-white/10 px-5 py-3"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* TASK LIST */}
        <section className="mb-10 min-w-0">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold">Your Tasks</h2>
            <span className="shrink-0 text-sm text-slate-400">{filteredTasks.length} tasks</span>
          </div>

          <div className="mb-5 flex min-h-12 min-w-0 items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4">
            <Search size={18} className="shrink-0 text-slate-400" />
            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Search your tasks..."
              className="min-w-0 w-full bg-transparent py-3 text-base outline-none"
            />
          </div>

          {loading ? (
            <p className="rounded-2xl border border-white/10 p-10 text-center text-slate-400">
              Loading workspace...
            </p>
          ) : filteredTasks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center sm:p-12">
              <Circle size={34} className="mx-auto mb-4 text-slate-500" />
              <h3 className="text-lg font-semibold">No tasks found</h3>
              <p className="mt-2 text-sm text-slate-400">Add a task to start organizing your day.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTasks.map(task => (
                <div
                  key={task.id}
                  className="flex min-w-0 flex-col gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4 sm:flex-row sm:items-center sm:p-5"
                >
                  <button
                    type="button"
                    onClick={() => void toggleComplete(task)}
                    title="Toggle task completion"
                    aria-label="Toggle task completion"
                    className="flex min-h-11 w-fit items-center justify-center rounded-lg p-2"
                  >
                    {task.status === 'completed'
                      ? <CheckCircle2 size={23} className="text-emerald-400" />
                      : <Circle size={23} className="text-slate-400" />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <h3 className={`break-words font-semibold ${task.status === 'completed' ? 'text-slate-500 line-through' : 'text-white'}`}>
                      {task.title}
                    </h3>
                    {task.description && (
                      <p className="mt-1 break-words text-sm text-slate-400">{task.description}</p>
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <span className={`rounded-full border px-3 py-1 text-xs capitalize ${priorityStyle[task.priority as keyof typeof priorityStyle] || priorityStyle.medium}`}>
                        {task.priority} priority
                      </span>
                      {task.due_date && (
                        <span className="flex items-center gap-1 text-xs text-slate-400">
                          <CalendarDays size={13} /> Due {formatDate(task.due_date)}
                        </span>
                      )}
                      <span className="text-xs capitalize text-slate-500">{task.status.replace('_', ' ')}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => startEdit(task)}
                      title="Edit task"
                      aria-label="Edit task"
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-white/10 p-2.5 text-slate-400"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(task.id)}
                      title="Delete task"
                      aria-label="Delete task"
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-red-500/20 p-2.5 text-red-400"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* BILL LIST */}
        <section className="min-w-0">
          <div className="mb-5 flex min-w-0 flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <h2 className="flex items-center gap-2 text-xl font-bold">
                <Receipt size={21} className="shrink-0 text-emerald-400" /> Bill Reminders
              </h2>
              <p className="mt-1 text-sm text-slate-400">Bills managed by your Finance Agent.</p>
            </div>
            <button
              type="button"
              onClick={() => void loadBills()}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-2 text-sm sm:w-auto"
            >
              <RefreshCw size={15} /> Refresh Bills
            </button>
          </div>

          {loading ? (
            <p className="rounded-2xl border border-white/10 p-8 text-center text-slate-400">Loading bills...</p>
          ) : bills.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 px-5 py-12 text-center">
              <Wallet size={34} className="mx-auto mb-4 text-slate-500" />
              <h3 className="text-lg font-semibold">No bills yet</h3>
              <p className="mt-2 text-sm text-slate-400">
                Ask Gemini to remember a bill payment and it will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {bills.map(bill => (
                <div
                  key={bill.id}
                  className="flex min-w-0 flex-col gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4 sm:flex-row sm:items-center sm:p-5"
                >
                  <div className="w-fit shrink-0 rounded-xl bg-emerald-500/10 p-3 text-emerald-400">
                    <Receipt size={22} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="break-words font-semibold">{bill.title}</h3>
                      <span className={`rounded-full border px-3 py-1 text-xs capitalize ${billStatusStyle[bill.status] || billStatusStyle.upcoming}`}>
                        {bill.status}
                      </span>
                    </div>
                    <p className="mt-1 break-words text-sm text-slate-400">
                      {bill.category}
                      {bill.is_recurring && <span className="ml-2 text-indigo-400">· Recurring {bill.recurrence_interval || 'bill'}</span>}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-400">
                      <span className="flex items-center gap-1">
                        <CalendarDays size={13} /> Due {formatDate(bill.due_date)}
                      </span>
                      {bill.notes && <span className="break-words">{bill.notes}</span>}
                    </div>
                  </div>
                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 sm:justify-end">
                    <p className="text-xl font-bold">₹{bill.amount.toLocaleString('en-IN')}</p>
                    <button
                      type="button"
                      disabled={billUpdating === bill.id}
                      onClick={() => void handleBillStatus(bill)}
                      className="min-h-11 rounded-lg border border-emerald-500/30 px-3 py-2 text-xs text-emerald-400 disabled:opacity-50"
                    >
                      {billUpdating === bill.id ? 'Updating...' : bill.status === 'paid' ? 'Mark Unpaid' : 'Mark Paid'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteBill(bill.id)}
                      title="Delete bill"
                      aria-label="Delete bill"
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-red-500/20 p-2 text-red-400"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <p className="mt-4 text-xs leading-5 text-slate-500">
            {paidBills.length} paid · {unpaidBills.length} unpaid. Marking a bill paid only updates its record; it does not transfer money.
          </p>
        </section>
      </div>
    </main>
  )
}

export default CommandCenter

