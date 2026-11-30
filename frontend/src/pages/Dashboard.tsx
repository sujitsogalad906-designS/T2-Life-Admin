
import { Link } from 'react-router-dom'
import {
  LayoutDashboard,
  ListTodo,
  Wallet,
  RefreshCw,
  FileText,
  ShieldCheck,
  Activity,
  ArrowUpRight,
  Sparkles,
  CalendarDays,
  Clock,
  CheckCircle2,
  Bot,
  Menu,
  X,
  ChevronRight,
  Settings,
  Bell,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'

const navigation = [
  { name: 'Overview', path: '/', icon: LayoutDashboard },
  { name: 'Command Centre', path: '/tasks', icon: ListTodo },
  { name: 'Bills & Finance', path: '/bills', icon: Wallet },
  { name: 'Renewals', path: '/renewals', icon: RefreshCw },
  { name: 'Documents', path: '/documents', icon: FileText },
  { name: 'Approvals', path: '/approvals', icon: ShieldCheck },
  { name: 'Activity Logs', path: '/activity', icon: Activity },
]

const modules = [
  {
    title: 'Command Centre',
    description: 'Organise tasks and manage your everyday responsibilities.',
    path: '/tasks',
    icon: ListTodo,
    color: 'text-indigo-400',
    bg: 'bg-indigo-500/10',
    border: 'hover:border-indigo-500/40',
    label: 'TASK MANAGEMENT',
  },
  {
    title: 'Bills & Finance',
    description: 'Track payments, upcoming bills and your financial records.',
    path: '/bills',
    icon: Wallet,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'hover:border-emerald-500/40',
    label: 'FINANCIAL MANAGEMENT',
  },
  {
    title: 'Renewals',
    description: 'Keep track of subscriptions, policies and important renewals.',
    path: '/renewals',
    icon: RefreshCw,
    color: 'text-purple-400',
    bg: 'bg-purple-500/10',
    border: 'hover:border-purple-500/40',
    label: 'RENEWAL TRACKING',
  },
  {
    title: 'Documents',
    description: 'Store and organise your important personal documents.',
    path: '/documents',
    icon: FileText,
    color: 'text-blue-400',
    bg: 'bg-blue-500/10',
    border: 'hover:border-blue-500/40',
    label: 'DOCUMENT MANAGEMENT',
  },
  {
    title: 'Approvals',
    description: 'Review and manage actions that require your approval.',
    path: '/approvals',
    icon: ShieldCheck,
    color: 'text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'hover:border-amber-500/40',
    label: 'SECURITY & CONTROL',
  },
  {
    title: 'Activity Logs',
    description: 'View your recent activities and system operations.',
    path: '/activity',
    icon: Activity,
    color: 'text-cyan-400',
    bg: 'bg-cyan-500/10',
    border: 'hover:border-cyan-500/40',
    label: 'ACTIVITY MONITORING',
  },
]

function Dashboard() {
  const { user, logout } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const closeMenu = () => setMobileMenuOpen(false)

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setMobileMenuOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeMenu()
      }
    }

    window.addEventListener('resize', handleResize)
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : ''

    return () => {
      document.body.style.overflow = ''
    }
  }, [mobileMenuOpen])

  return (
    <div className="min-h-screen overflow-x-clip bg-[#090d1b] text-white">

      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Close navigation overlay"
          onClick={closeMenu}
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside
        aria-label="Main navigation"
        className={`fixed inset-y-0 left-0 z-50 flex w-[min(288px,85vw)] flex-col border-r border-white/10 bg-[#0d1324] transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-20 shrink-0 items-center justify-between border-b border-white/10 px-5 sm:px-6">
          <Link to="/" onClick={closeMenu} className="flex items-center gap-3">
            <div className="rounded-xl bg-indigo-600 p-2.5">
              <Sparkles size={23} />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-wide">Life Admin</h1>
              <p className="text-[10px] tracking-[3px] text-slate-500">
                PERSONAL ASSISTANT
              </p>
            </div>
          </Link>

          <button
            type="button"
            aria-label="Close menu"
            onClick={closeMenu}
            className="rounded-lg p-2.5 text-slate-400 transition hover:bg-white/10 lg:hidden"
          >
            <X size={21} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pt-8">
          <p className="mb-4 px-3 text-[10px] font-semibold tracking-[2px] text-slate-500">
            WORKSPACE
          </p>

          <nav className="space-y-2">
            {navigation.map(item => {
              const Icon = item.icon
              const active = item.path === '/'

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={closeMenu}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-12 items-center gap-3 rounded-xl px-4 py-3 text-sm transition ${
                    active
                      ? 'border border-indigo-500/20 bg-indigo-600/15 font-semibold text-indigo-300'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon size={19} />
                  {item.name}
                  {active && (
                    <span className="ml-auto h-2 w-2 rounded-full bg-indigo-400" />
                  )}
                </Link>
              )
            })}
          </nav>
        </div>

        <div className="shrink-0 p-5">
          <div className="rounded-2xl border border-indigo-500/20 bg-gradient-to-br from-indigo-500/15 to-purple-500/10 p-4">
            <div className="mb-3 flex items-center gap-2 text-indigo-300">
              <Bot size={19} />
              <span className="text-sm font-semibold">AI Assistant</span>
            </div>
            <p className="text-xs leading-6 text-slate-400">
              Let your personal AI assistant help organise your everyday life.
            </p>
            <Link
              to="/tasks"
              onClick={closeMenu}
              className="mt-4 flex min-h-11 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2.5 text-xs font-semibold transition hover:bg-indigo-500"
            >
              Open Command Centre
              <ArrowUpRight size={15} />
            </Link>
          </div>

          <p className="mt-6 text-center text-[10px] text-slate-600">
            © 2026 Life Admin · Your life, organised.
          </p>
        </div>
      </aside>

      <div className="min-h-screen min-w-0 lg:pl-72">

        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-white/10 bg-[#090d1b]/95 px-4 backdrop-blur-xl sm:h-20 sm:px-7 lg:px-10">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen(true)}
              className="shrink-0 rounded-xl border border-white/10 p-2.5 text-slate-300 transition hover:bg-white/5 lg:hidden"
            >
              <Menu size={21} />
            </button>

            <div className="min-w-0">
              <p className="hidden text-xs text-slate-500 sm:block">PERSONAL WORKSPACE</p>
              <h2 className="truncate text-lg font-bold sm:text-xl">Overview</h2>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="hidden items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 sm:flex">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span className="text-xs text-emerald-300">Workspace Active</span>
            </div>

            <button
              type="button"
              aria-label="Notifications"
              title="Notifications"
              className="rounded-xl border border-white/10 p-2.5 text-slate-400 transition hover:bg-white/5 hover:text-white"
            >
              <Bell size={19} />
            </button>

            <button
              type="button"
              aria-label="Settings"
              title="Settings"
              className="rounded-xl border border-white/10 p-2.5 text-slate-400 transition hover:bg-white/5 hover:text-white"
            >
              <Settings size={19} />
            </button>
          </div>
            <div className="ml-2 flex min-w-0 items-center gap-3 border-l border-white/10 pl-3">
              <div className="hidden min-w-0 text-right sm:block">
                <p className="max-w-36 truncate text-sm font-medium text-white">{user?.full_name}</p>
                <p className="max-w-36 truncate text-xs text-slate-400">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={logout}
                className="rounded-xl border border-white/10 px-3 py-2 text-sm text-slate-300 transition hover:bg-red-500/10 hover:text-red-300"
              >
                Sign out
              </button>
            </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-7 sm:py-9 lg:px-10">

          <section className="relative mb-8 overflow-hidden rounded-3xl border border-indigo-500/20 bg-gradient-to-br from-indigo-600/20 via-[#151b34] to-purple-600/10 p-5 sm:p-9 lg:p-10">
            <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-indigo-500/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 right-1/4 h-64 w-64 rounded-full bg-purple-500/10 blur-3xl" />

            <div className="relative z-10 max-w-3xl">
              <div className="mb-5 flex w-fit max-w-full items-center gap-2 rounded-full border border-indigo-400/20 bg-indigo-400/10 px-3 py-2 text-[10px] text-indigo-300 sm:text-xs">
                <Sparkles size={15} />
                LIFE ADMIN AI COMMAND CENTRE
              </div>

              <h1 className="text-3xl font-bold leading-tight sm:text-4xl lg:text-5xl">
                Your life.
                <span className="block text-indigo-400">
                  Organised intelligently.
                </span>
              </h1>

              <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-400 sm:text-base">
                Manage your tasks, bills, renewals and important documents
                from one intelligent personal workspace.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  to="/tasks"
                  className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold transition hover:bg-indigo-500"
                >
                  <Sparkles size={17} />
                  Open AI Command Centre
                  <ArrowUpRight size={16} />
                </Link>

                <Link
                  to="/bills"
                  className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-medium transition hover:bg-white/10"
                >
                  <Wallet size={17} />
                  Manage Finances
                </Link>
              </div>
            </div>
          </section>

          <section className="mb-9">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-xl font-bold sm:text-2xl">Your Workspace</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Everything you need, in one place.
                </p>
              </div>
              <span className="hidden shrink-0 rounded-full border border-white/10 px-3 py-1.5 text-xs text-slate-400 sm:block">
                6 Management Modules
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {modules.map(module => {
                const Icon = module.icon

                return (
                  <Link
                    key={module.path}
                    to={module.path}
                    className={`group min-w-0 rounded-2xl border border-white/10 bg-white/[0.035] p-5 transition duration-300 hover:-translate-y-1 hover:bg-white/[0.06] ${module.border}`}
                  >
                    <div className="mb-5 flex items-center justify-between">
                      <div className={`rounded-xl p-3 ${module.bg} ${module.color}`}>
                        <Icon size={23} />
                      </div>
                      <ArrowUpRight
                        size={19}
                        className="text-slate-600 transition group-hover:text-white"
                      />
                    </div>

                    <p className={`mb-2 text-[10px] font-semibold tracking-[1.5px] ${module.color}`}>
                      {module.label}
                    </p>

                    <h3 className="text-lg font-bold">{module.title}</h3>

                    <p className="mt-2 min-h-12 text-sm leading-6 text-slate-400">
                      {module.description}
                    </p>

                    <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-xs font-medium text-slate-400 transition group-hover:text-white">
                      Open Module
                      <ChevronRight size={16} />
                    </div>
                  </Link>
                )
              })}
            </div>
          </section>

          <section className="mb-9 grid grid-cols-1 gap-4 lg:grid-cols-2">

            <div className="rounded-2xl border border-indigo-500/20 bg-gradient-to-br from-indigo-500/10 to-transparent p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="mb-3 flex items-center gap-2 text-indigo-300">
                    <Sparkles size={20} />
                    <span className="text-sm font-semibold">AI Daily Assistant</span>
                  </div>
                  <h3 className="text-xl font-bold">Make your day productive.</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-400">
                    Use natural language to create tasks, remember bills and
                    organise your responsibilities.
                  </p>
                </div>
                <div className="hidden shrink-0 rounded-2xl bg-indigo-500/10 p-4 text-indigo-300 sm:block">
                  <Bot size={34} />
                </div>
              </div>

              <Link
                to="/tasks"
                className="mt-6 flex min-h-11 w-fit items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold transition hover:bg-indigo-500"
              >
                Start with AI
                <ArrowUpRight size={16} />
              </Link>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-2 text-emerald-300">
                <CalendarDays size={20} />
                <span className="text-sm font-semibold">Stay Organised</span>
              </div>

              <h3 className="text-xl font-bold">Never miss what matters.</h3>

              <p className="mt-2 text-sm leading-6 text-slate-400">
                Keep your upcoming deadlines, bill payments, subscriptions
                and approvals organised in dedicated sections.
              </p>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <Link
                  to="/renewals"
                  className="min-w-0 rounded-xl border border-white/10 p-3 transition hover:bg-white/5"
                >
                  <RefreshCw size={18} className="mb-2 text-purple-400" />
                  <p className="text-sm font-medium">Renewals</p>
                  <p className="mt-1 text-xs text-slate-500">Track dates</p>
                </Link>

                <Link
                  to="/approvals"
                  className="min-w-0 rounded-xl border border-white/10 p-3 transition hover:bg-white/5"
                >
                  <CheckCircle2 size={18} className="mb-2 text-amber-400" />
                  <p className="text-sm font-medium">Approvals</p>
                  <p className="mt-1 text-xs text-slate-500">Review actions</p>
                </Link>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[0.025] p-5 sm:p-6">
            <div className="mb-5 flex items-center gap-2">
              <Clock size={20} className="text-indigo-400" />
              <h2 className="text-lg font-bold">Quick Access</h2>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Link
                to="/tasks"
                className="flex min-h-12 items-center gap-3 rounded-xl border border-white/10 p-4 transition hover:bg-white/5"
              >
                <ListTodo className="shrink-0 text-indigo-400" size={20} />
                <span className="text-sm font-medium">My Tasks</span>
                <ChevronRight size={16} className="ml-auto text-slate-500" />
              </Link>

              <Link
                to="/bills"
                className="flex min-h-12 items-center gap-3 rounded-xl border border-white/10 p-4 transition hover:bg-white/5"
              >
                <Wallet className="shrink-0 text-emerald-400" size={20} />
                <span className="text-sm font-medium">My Bills</span>
                <ChevronRight size={16} className="ml-auto text-slate-500" />
              </Link>

              <Link
                to="/documents"
                className="flex min-h-12 items-center gap-3 rounded-xl border border-white/10 p-4 transition hover:bg-white/5"
              >
                <FileText className="shrink-0 text-blue-400" size={20} />
                <span className="text-sm font-medium">My Documents</span>
                <ChevronRight size={16} className="ml-auto text-slate-500" />
              </Link>

              <Link
                to="/activity"
                className="flex min-h-12 items-center gap-3 rounded-xl border border-white/10 p-4 transition hover:bg-white/5"
              >
                <Activity className="shrink-0 text-cyan-400" size={20} />
                <span className="text-sm font-medium">Recent Activity</span>
                <ChevronRight size={16} className="ml-auto text-slate-500" />
              </Link>
            </div>
          </section>

          <footer className="mt-10 border-t border-white/10 py-6 text-center">
            <p className="text-xs text-slate-500">
              © 2026 Life Admin · Your life, organised.
            </p>
          </footer>

        </main>
      </div>
    </div>
  )
}

export default Dashboard


