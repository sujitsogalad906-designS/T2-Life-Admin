import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function Register() {
  const { register, user, loading } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (loading) return <div className="min-h-screen bg-[#090d1b]" />
  if (user) return <Navigate to="/" replace />

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    if (password.length < 8) {
      setError('Password must contain at least 8 characters.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setSubmitting(true)
    try {
      await register(name, email, password)
      navigate('/', { replace: true })
    } catch (err: any) {
      setError(err.response?.data?.message || 'Unable to create your account.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#090d1b] px-4 py-10 text-white">
      <form onSubmit={submit} className="w-full max-w-md rounded-3xl border border-white/10 bg-[#11182b] p-7 shadow-2xl sm:p-9">
        <div className="mb-7 flex items-center gap-3">
          <div className="rounded-xl bg-indigo-500/20 p-3 text-indigo-300"><ShieldCheck size={26} /></div>
          <div><h1 className="text-2xl font-bold">Life Admin</h1><p className="text-sm text-slate-400">Create your personal workspace</p></div>
        </div>
        <h2 className="mb-2 text-xl font-semibold">Create account</h2>
        <p className="mb-6 text-sm text-slate-400">Your tasks, bills and documents in one place.</p>
        {error && <p role="alert" className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        <label className="mb-2 block text-sm text-slate-300">Full name</label>
        <input required maxLength={120} autoComplete="name" value={name} onChange={e => setName(e.target.value)} className="mb-4 w-full rounded-xl border border-white/10 bg-[#080d18] px-4 py-3 outline-none focus:border-indigo-500" />
        <label className="mb-2 block text-sm text-slate-300">Email address</label>
        <input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="mb-4 w-full rounded-xl border border-white/10 bg-[#080d18] px-4 py-3 outline-none focus:border-indigo-500" />
        <label className="mb-2 block text-sm text-slate-300">Password</label>
        <input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} className="mb-4 w-full rounded-xl border border-white/10 bg-[#080d18] px-4 py-3 outline-none focus:border-indigo-500" />
        <label className="mb-2 block text-sm text-slate-300">Confirm password</label>
        <input required type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} className="mb-6 w-full rounded-xl border border-white/10 bg-[#080d18] px-4 py-3 outline-none focus:border-indigo-500" />
        <button disabled={submitting} className="w-full rounded-xl bg-indigo-600 py-3 font-semibold transition hover:bg-indigo-500 disabled:opacity-50">{submitting ? 'Creating account...' : 'Create account'}</button>
        <p className="mt-6 text-center text-sm text-slate-400">Already registered? <Link to="/login" className="font-semibold text-indigo-300 hover:text-indigo-200">Sign in</Link></p>
      </form>
    </main>
  )
}
