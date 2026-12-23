import React, { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { API } from '../context/AuthContext'
import { BlogCadenceIcon } from '../components/Logo'
import { Check, Eye, EyeOff } from 'lucide-react'
import toast from 'react-hot-toast'

export default function ResetPassword() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const navigate = useNavigate()

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  // No token in URL — invalid link
  if (!token) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 px-4">
        <div className="max-w-md w-full mx-auto text-center">
          <Link to="/" className="inline-flex items-center gap-2.5 mb-8">
            <BlogCadenceIcon size={36} />
            <span className="font-extrabold text-xl text-gray-900" style={{letterSpacing:'-0.02em'}}>BlogCadence</span>
          </Link>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
            <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-red-600 text-xl font-bold">!</span>
            </div>
            <h3 className="font-bold text-gray-900 mb-2">Invalid reset link</h3>
            <p className="text-gray-500 text-sm mb-6">This password reset link is invalid or has expired. Please request a new one.</p>
            <Link to="/forgot-password" className="block bg-blue-600 text-white py-2.5 px-4 rounded-xl font-semibold text-sm text-center hover:bg-blue-700">
              Request New Link
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const submit = async (e) => {
    e.preventDefault()
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters')
      return
    }
    if (password !== confirm) {
      toast.error('Passwords do not match')
      return
    }
    setLoading(true)
    try {
      await API.post('/auth/reset-password', { token, password })
      setDone(true)
    } catch (err) {
      const msg = err.response?.data?.error
      if (err.response?.status === 400) {
        toast.error(msg || 'This reset link has expired. Please request a new one.')
      } else {
        toast.error('Something went wrong. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 px-4">
      <div className="max-w-md w-full mx-auto">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2.5 mb-6">
            <BlogCadenceIcon size={36} />
            <span className="font-extrabold text-xl text-gray-900" style={{letterSpacing:'-0.02em'}}>BlogCadence</span>
          </Link>
          <h1 className="text-2xl font-extrabold text-gray-900">Set new password</h1>
          <p className="text-gray-500 text-sm mt-1">Choose a strong password for your account</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
          {done ? (
            <div className="text-center">
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Check size={20} className="text-green-600" />
              </div>
              <h3 className="font-bold text-gray-900 mb-2">Password updated!</h3>
              <p className="text-gray-500 text-sm mb-6">Your password has been reset successfully. You can now log in with your new password.</p>
              <button
                onClick={() => navigate('/login')}
                className="w-full bg-blue-600 text-white py-2.5 rounded-xl font-semibold text-sm hover:bg-blue-700"
              >
                Go to Login
              </button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">New password</label>
                <div className="relative">
                  <input
                    className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 pr-10"
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={8}
                    placeholder="Min. 8 characters"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Confirm password</label>
                <input
                  className={`w-full border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    confirm && confirm !== password ? 'border-red-400 bg-red-50' : 'border-gray-300'
                  }`}
                  type={showPass ? 'text' : 'password'}
                  required
                  placeholder="Repeat your password"
                  value={confirm}
                  onChange={e => setConfirm(e.target.value)}
                />
                {confirm && confirm !== password && (
                  <p className="text-red-500 text-xs mt-1">Passwords do not match</p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading || !password || !confirm}
                className="w-full bg-blue-600 text-white py-2.5 rounded-xl font-semibold text-sm hover:bg-blue-700 disabled:opacity-60 mt-2"
              >
                {loading ? 'Updating...' : 'Reset Password'}
              </button>

              <Link to="/login" className="block text-center text-sm text-blue-600 hover:underline mt-2">
                Back to login
              </Link>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
