import React, { useState } from 'react'
import SEO from '../components/SEO'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth, API } from '../context/AuthContext'
import { Eye, EyeOff, Check } from 'lucide-react'
import { BlogCadenceIcon } from '../components/Logo'
import toast from 'react-hot-toast'

function AuthLayout({ children, title, subtitle }) {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-8 px-4 sm:py-12">
      <div className="w-full max-w-md mx-auto">
        <div className="text-center mb-6 sm:mb-8">
          <Link to="/" className="inline-flex items-center gap-2.5 mb-5">
            <BlogCadenceIcon size={32} />
            <span className="font-extrabold text-lg sm:text-xl text-gray-900" style={{letterSpacing:'-0.02em'}}>BlogCadence</span>
          </Link>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900">{title}</h1>
          <p className="text-gray-500 mt-2 text-sm">{subtitle}</p>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-5 sm:p-8">
          {children}
        </div>
        <p className="text-center text-xs text-gray-400 mt-6">
          <Link to="/terms" className="hover:underline">Terms</Link> · <Link to="/privacy" className="hover:underline">Privacy</Link>
        </p>
      </div>
    </div>
  )
}

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await login(form.email, form.password)
      toast.success('Welcome back!')
      navigate('/dashboard')
    } catch (err) {
      const code = err.response?.data?.code
      if (code === 'EMAIL_NOT_VERIFIED') {
        toast.error('Please verify your email first. Check your inbox for the verification link.', { duration: 6000 })
      } else {
        toast.error(err.response?.data?.error || 'Login failed')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <SEO
        title="Log In — BlogCadence"
        description="Log in to your BlogCadence account to manage your websites and SEO content."
        canonical="https://blogcadence.com/login"
        noIndex={true}
      />
      <AuthLayout title="Welcome back" subtitle="Sign in to your BlogCadence account">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
            <input className="input" type="email" placeholder="you@company.com" required
              value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="block text-sm font-medium text-gray-700">Password</label>
              <Link to="/forgot-password" className="text-xs text-blue-600 hover:underline">Forgot password?</Link>
            </div>
            <div className="relative">
              <input className="input pr-10" type={showPass ? 'text' : 'password'} placeholder="••••••••" required
                value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
              <button type="button" className="absolute right-3 top-3.5 text-gray-400" onClick={() => setShowPass(!showPass)}>
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          <button type="submit"
            className="w-full mt-2 py-2.5 px-4 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 disabled:opacity-60 transition-all"
            disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
        <p className="text-center text-sm text-gray-500 mt-6">
          Don't have an account?{' '}
          <Link to="/register" className="text-blue-600 font-semibold hover:underline">Start free trial</Link>
        </p>
      </AuthLayout>
    </>
  )
}

export function RegisterPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ full_name: '', email: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)
  const [registered, setRegistered] = useState(false)
  const [registeredEmail, setRegisteredEmail] = useState('')
  const [registrationClosed, setRegistrationClosed] = useState(false)
  const [checkingStatus, setCheckingStatus] = useState(true)

  // Check registration status on page load — show closed screen immediately
  // without waiting for a submit attempt
  React.useEffect(() => {
    API.get('/auth/registration-status')
      .then(res => {
        if (!res.data.registration_enabled) setRegistrationClosed(true)
      })
      .catch(() => {}) // if endpoint fails, allow registration (fail open)
      .finally(() => setCheckingStatus(false))
  }, [])

  if (checkingStatus) return (
    <AuthLayout title="Start your free trial" subtitle="7 days free. No credit card required.">
      <div className="flex justify-center py-10">
        <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    </AuthLayout>
  )

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (form.password.length < 8) {
      toast.error('Password must be at least 8 characters')
      return
    }
    setLoading(true)
    try {
      const res = await API.post('/auth/register', {
        email: form.email,
        password: form.password,
        full_name: form.full_name
      })
      if (res.data.requiresVerification) {
        setRegisteredEmail(form.email)
        setRegistered(true)
      }
    } catch (err) {
      if (err.response?.data?.code === 'REGISTRATION_DISABLED') {
        setRegistrationClosed(true)
      } else {
        toast.error(err.response?.data?.error || 'Registration failed')
      }
    } finally {
      setLoading(false)
    }
  }

  if (registrationClosed) {
    return (
      <AuthLayout title="Registration Closed" subtitle="New accounts are temporarily unavailable">
        <div className="text-center py-4">
          <div className="w-14 h-14 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-2xl">🔒</span>
          </div>
          <p className="text-gray-600 text-sm leading-relaxed mb-6">
            New registrations are temporarily closed. If you already have an account, you can still log in below.
          </p>
          <Link to="/login" className="block w-full bg-blue-600 text-white py-2.5 px-4 rounded-xl font-semibold text-sm text-center hover:bg-blue-700 transition-all">
            Go to Login
          </Link>
        </div>
      </AuthLayout>
    )
  }

  if (registered) {
    return (
      <>
        <SEO
          title="Start Free Trial — BlogCadence"
          description="Create your BlogCadence account. Get your first SEO blog post within 60 minutes. No credit card required."
          canonical="https://blogcadence.com/register"
        />
        <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-8 px-4">
          <div className="w-full max-w-md mx-auto">
            <div className="text-center mb-8">
              <Link to="/" className="inline-flex items-center gap-2.5">
                <BlogCadenceIcon size={32} />
                <span className="font-extrabold text-xl text-gray-900">BlogCadence</span>
              </Link>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 text-center">
              <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-gray-900 mb-2">Check your inbox</h2>
              <p className="text-gray-500 text-sm mb-1">We sent a verification link to:</p>
              <p className="font-semibold text-gray-900 text-sm mb-4">{registeredEmail}</p>
              <p className="text-gray-400 text-xs mb-6">Click the link in the email to activate your account and start your free trial. Check your spam folder if you don't see it within a few minutes.</p>
              <Link to="/login" className="text-sm text-blue-600 hover:underline">Back to login</Link>
            </div>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <SEO
        title="Start Free Trial — BlogCadence"
        description="Create your BlogCadence account. Get your first SEO blog post within 60 minutes. No credit card required."
        canonical="https://blogcadence.com/register"
      />
      <AuthLayout title="Start your free trial" subtitle="7 days free. No credit card required.">
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
          <p className="text-xs font-bold text-blue-800 mb-2 uppercase tracking-wide">What you get free</p>
          <div className="space-y-1.5">
            {['1 website, fully analyzed by AI','Blog posts delivered to your inbox','No credit card required','Cancel anytime'].map(item => (
              <div key={item} className="flex items-center gap-2 text-sm text-blue-700">
                <Check size={13} className="text-blue-500 shrink-0" />
                {item}
              </div>
            ))}
          </div>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Full Name</label>
            <input className="input" type="text" placeholder="John Doe" required
              value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Work Email</label>
            <input className="input" type="email" placeholder="you@company.com" required
              value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Password</label>
            <div className="relative">
              <input className="input pr-10" type={showPass ? 'text' : 'password'} placeholder="Min. 8 characters" required
                value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
              <button type="button" className="absolute right-3 top-3.5 text-gray-400" onClick={() => setShowPass(!showPass)}>
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          <button type="submit"
            className="w-full mt-2 py-2.5 px-4 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 disabled:opacity-60 transition-all"
            disabled={loading}>
            {loading ? 'Creating account...' : 'Create Free Account'}
          </button>
        </form>
        <p className="text-xs text-gray-400 text-center mt-4">
          By signing up you agree to our{' '}
          <Link to="/terms" className="text-blue-600 hover:underline">Terms of Service</Link>{' '}and{' '}
          <Link to="/privacy" className="text-blue-600 hover:underline">Privacy Policy</Link>.
        </p>
        <p className="text-center text-sm text-gray-500 mt-3">
          Already have an account?{' '}
          <Link to="/login" className="text-blue-600 font-semibold hover:underline">Sign in</Link>
        </p>
      </AuthLayout>
    </>
  )
}

export default LoginPage
