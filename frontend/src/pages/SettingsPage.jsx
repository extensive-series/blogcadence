import React, { useState, useEffect } from 'react'
import SEO from '../components/SEO'
import DashboardLayout from '../components/DashboardLayout'
import { useAuth, API } from '../context/AuthContext'
import { Link, useNavigate } from 'react-router-dom'
import { User, CreditCard, Shield, Eye, EyeOff, Check, AlertTriangle, ChevronRight, Zap, Trash2 } from 'lucide-react'
import { BlogCadenceIcon } from '../components/Logo'
import toast from 'react-hot-toast'

// ── Settings Page ─────────────────────────────────────────────
export function SettingsPage() {
  const { user, subscription, logout, refreshUser } = useAuth()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('profile')

  // Profile state
  const [name, setName]         = useState(user?.full_name || '')
  const [savingProfile, setSavingProfile] = useState(false)

  // Password state
  const [currentPass, setCurrentPass]   = useState('')
  const [newPass, setNewPass]           = useState('')
  const [confirmPass, setConfirmPass]   = useState('')
  const [showCurrentPass, setShowCurrentPass] = useState(false)
  const [showNewPass, setShowNewPass]   = useState(false)
  const [savingPass, setSavingPass]     = useState(false)

  // Subscription state
  const [cancelling, setCancelling]     = useState(false)

  // Delete account state
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [deleting, setDeleting] = useState(false)

  // Refresh subscription data on every settings page load to show current plan
  useEffect(() => { if (refreshUser) refreshUser() }, [])
  useEffect(() => { setName(user?.full_name || '') }, [user])

  const planEnd = subscription?.current_period_end
    ? new Date(subscription.current_period_end).toLocaleDateString('en-IN', { day:'numeric', month:'long', year:'numeric' })
    : null

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    if (!name.trim()) return toast.error('Name cannot be empty')
    setSavingProfile(true)
    try {
      await API.put('/auth/profile', { full_name: name.trim() })
      if (refreshUser) await refreshUser()
      toast.success('Profile updated!')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update profile')
    } finally { setSavingProfile(false) }
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    if (newPass !== confirmPass) return toast.error('New passwords do not match')
    if (newPass.length < 8) return toast.error('Password must be at least 8 characters')
    if (!/(?=.*[a-zA-Z])(?=.*[0-9])/.test(newPass)) return toast.error('Password must contain letters and numbers')
    setSavingPass(true)
    try {
      await API.post('/auth/change-password', { current_password: currentPass, new_password: newPass })
      toast.success('Password changed successfully!')
      setCurrentPass(''); setNewPass(''); setConfirmPass('')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to change password')
    } finally { setSavingPass(false) }
  }

  const handleCancel = async () => {
    if (!confirm('Cancel your subscription? You will retain access until the end of the current billing period.')) return
    setCancelling(true)
    try {
      await API.post('/payments/cancel')
      toast.success('Subscription cancelled. Access continues until period end.')
      if (refreshUser) await refreshUser()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to cancel')
    } finally { setCancelling(false) }
  }

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'DELETE') return
    setDeleting(true)
    try {
      await API.delete('/auth/account')
      // Clear session and redirect — account is gone
      logout()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to delete account. Please try again.')
      setDeleting(false)
      setShowDeleteModal(false)
      setDeleteConfirmText('')
    }
  }

  const TABS = [
    { id:'profile',  label:'Profile',  icon: User },
    { id:'security', label:'Password', icon: Shield },
    { id:'billing',  label:'Billing',  icon: CreditCard },
    { id:'danger',   label:'Danger Zone', icon: Trash2 },
  ]

  const planBadge = {
    trial:   'bg-amber-100 text-amber-700',
    starter: 'bg-blue-100 text-blue-700',
    growth:  'bg-purple-100 text-purple-700',
    pro:     'bg-indigo-100 text-indigo-700',
    agency:  'bg-green-100 text-green-700',
  }[subscription?.plan?.toLowerCase()] || 'bg-gray-100 text-gray-600'

  return (
    <>
      <SEO title="Settings — BlogCadence" noIndex={true} />
      <DashboardLayout>
      <div className="max-w-4xl mx-auto">

        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-extrabold text-gray-900">Settings</h1>
          <p className="text-gray-500 text-sm mt-1">Manage your account, password, and billing preferences</p>
        </div>

        <div className="flex gap-6">

          {/* Sidebar tabs */}
          <div className="w-52 shrink-0">
            <nav className="space-y-1">
              {TABS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all text-left ${
                    activeTab === id
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <Icon size={15} />
                  {label}
                </button>
              ))}
            </nav>

            {/* Mini account card */}
            <div className="mt-6 p-4 bg-gray-50 border border-gray-200 rounded-xl">
              <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-sm mb-3">
                {(user?.full_name || 'U')[0].toUpperCase()}
              </div>
              <div className="font-semibold text-gray-900 text-sm truncate">{user?.full_name}</div>
              <div className="text-xs text-gray-400 truncate">{user?.email}</div>
              <div className={`mt-2 inline-block text-xs font-bold px-2 py-0.5 rounded-full capitalize ${
                (subscription?.pending_cancellation || subscription?.status === 'cancelled') ? 'bg-amber-100 text-amber-700' : planBadge
              }`}>
                {subscription?.plan || 'trial'} plan
                {(subscription?.pending_cancellation || subscription?.status === 'cancelled') ? ' · cancelled' : ''}
              </div>
            </div>
          </div>

          {/* Content area */}
          <div className="flex-1 min-w-0">

            {/* ── Profile Tab ── */}
            {activeTab === 'profile' && (
              <div className="bg-white border border-gray-200 rounded-2xl p-7">
                <h2 className="font-bold text-gray-900 text-lg mb-1">Profile Information</h2>
                <p className="text-gray-500 text-sm mb-6">Update your display name. Your email cannot be changed.</p>
                <form onSubmit={handleSaveProfile} className="space-y-5 max-w-md">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Full Name</label>
                    <input
                      className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      value={name}
                      onChange={e => setName(e.target.value)}
                      placeholder="Your full name"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Email Address</label>
                    <input
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-gray-50 text-gray-400 cursor-not-allowed"
                      value={user?.email || ''}
                      disabled
                    />
                    <p className="text-xs text-gray-400 mt-1">Email cannot be changed. Contact support if needed.</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Account ID</label>
                    <input
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-xs bg-gray-50 text-gray-400 font-mono cursor-not-allowed"
                      value={user?.id || ''}
                      disabled
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 transition-all"
                  >
                    {savingProfile ? (
                      <><div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"/>Saving...</>
                    ) : (
                      <><Check size={15}/>Save Changes</>
                    )}
                  </button>
                </form>
              </div>
            )}

            {/* ── Security Tab ── */}
            {activeTab === 'security' && (
              <div className="bg-white border border-gray-200 rounded-2xl p-7">
                <h2 className="font-bold text-gray-900 text-lg mb-1">Change Password</h2>
                <p className="text-gray-500 text-sm mb-6">Choose a strong password with letters and numbers.</p>
                <form onSubmit={handleChangePassword} className="space-y-5 max-w-md">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Current Password</label>
                    <div className="relative">
                      <input
                        type={showCurrentPass ? 'text' : 'password'}
                        className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 pr-10"
                        value={currentPass}
                        onChange={e => setCurrentPass(e.target.value)}
                        placeholder="Enter current password"
                        required
                      />
                      <button type="button" onClick={() => setShowCurrentPass(!showCurrentPass)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                        {showCurrentPass ? <EyeOff size={15}/> : <Eye size={15}/>}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">New Password</label>
                    <div className="relative">
                      <input
                        type={showNewPass ? 'text' : 'password'}
                        className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 pr-10"
                        value={newPass}
                        onChange={e => setNewPass(e.target.value)}
                        placeholder="Min 8 chars with letters & numbers"
                        required
                      />
                      <button type="button" onClick={() => setShowNewPass(!showNewPass)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                        {showNewPass ? <EyeOff size={15}/> : <Eye size={15}/>}
                      </button>
                    </div>
                    {/* Password strength indicator */}
                    {newPass && (
                      <div className="mt-2 flex gap-1">
                        {[
                          newPass.length >= 8,
                          /[A-Z]/.test(newPass),
                          /[0-9]/.test(newPass),
                          /[^A-Za-z0-9]/.test(newPass),
                        ].map((met, i) => (
                          <div key={i} className={`h-1 flex-1 rounded-full ${met ? 'bg-green-400' : 'bg-gray-200'}`}/>
                        ))}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Confirm New Password</label>
                    <input
                      type="password"
                      className={`w-full border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        confirmPass && confirmPass !== newPass ? 'border-red-300 bg-red-50' : 'border-gray-300'
                      }`}
                      value={confirmPass}
                      onChange={e => setConfirmPass(e.target.value)}
                      placeholder="Repeat new password"
                      required
                    />
                    {confirmPass && confirmPass !== newPass && (
                      <p className="text-xs text-red-500 mt-1">Passwords do not match</p>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={savingPass || !currentPass || !newPass || newPass !== confirmPass}
                    className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 transition-all"
                  >
                    {savingPass ? (
                      <><div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"/>Updating...</>
                    ) : (
                      <><Shield size={15}/>Update Password</>
                    )}
                  </button>
                </form>

              </div>
            )}

            {/* ── Billing Tab ── */}
            {activeTab === 'billing' && (
              <div className="space-y-5">
                {/* Current plan */}
                <div className="bg-white border border-gray-200 rounded-2xl p-7">
                  <h2 className="font-bold text-gray-900 text-lg mb-5">Current Plan</h2>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-3 mb-1">
                        <span className={`text-sm font-bold px-3 py-1 rounded-full capitalize ${planBadge}`}>
                          {subscription?.plan || 'Trial'} Plan
                        </span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          subscription?.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                        }`}>
                          {subscription?.status || 'inactive'}
                        </span>
                      </div>
                      <div className="text-sm text-gray-500 space-y-1 mt-3">
                        <div className="flex items-center gap-2">
                          <Check size={13} className="text-green-500"/>
                          <span>{subscription?.website_limit || 1} website{subscription?.website_limit > 1 ? 's' : ''}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check size={13} className="text-green-500"/>
                          <span>
                            {subscription?.plan === 'starter' ? '1 post/week per site' :
                             subscription?.plan === 'growth'  ? '1 post every 3 days per site' :
                             subscription?.plan === 'pro'     ? '1 post every 2 days per site' :
                             subscription?.plan === 'agency'  ? '1 post/day per site' :
                                                                '1 post every 3 days'}
                          </span>
                        </div>
                        {planEnd && (
                          <div className="flex items-center gap-2">
                            <Check size={13} className="text-green-500"/>
                            <span>Renews on {planEnd}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <Link
                      to="/pricing"
                      className="flex items-center gap-1.5 bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-all"
                    >
                      <Zap size={13}/>
                      {subscription?.plan && subscription.plan !== 'trial' ? 'Change Plan' : 'Upgrade'}
                    </Link>
                  </div>
                </div>

                {/* Billing info */}
                <div className="bg-white border border-gray-200 rounded-2xl p-7">
                  <h2 className="font-bold text-gray-900 text-lg mb-4">Payment Method</h2>
                  <div className="flex items-center gap-3 text-sm text-gray-500 bg-gray-50 border border-gray-200 rounded-xl p-4">
                    <CreditCard size={16} className="text-blue-600"/>
                    <span>Payments processed via <strong className="text-gray-700">Razorpay</strong> — UPI, Cards, Net Banking, Wallets</span>
                  </div>
                  {subscription?.currency && (
                    <p className="text-xs text-gray-400 mt-2">Currency: {subscription.currency} · Gateway: Razorpay</p>
                  )}
                </div>

                {/* Cancel plan */}
                {subscription?.status === 'active' && subscription?.plan !== 'trial' && (
                  <div className="bg-white border border-red-100 rounded-2xl p-7">
                    <h2 className="font-bold text-red-800 text-sm mb-2 flex items-center gap-2">
                      <AlertTriangle size={14}/> Cancel Subscription
                    </h2>
                    <p className="text-sm text-gray-500 mb-4">
                      Your subscription will remain active until <strong>{planEnd || 'end of billing period'}</strong> after cancellation. You won't be charged again.
                    </p>
                    <button
                      onClick={handleCancel}
                      disabled={cancelling}
                      className="text-sm text-red-600 hover:text-red-700 font-medium border border-red-200 px-4 py-2 rounded-xl hover:bg-red-50 transition-all disabled:opacity-60"
                    >
                      {cancelling ? 'Cancelling...' : 'Cancel Subscription'}
                    </button>
                  </div>
                )}
              </div>
            )}


            {/* ── Danger Zone Tab ── */}
            {activeTab === 'danger' && (
              <div className="space-y-5">
                <div className="bg-white border border-red-200 rounded-2xl p-7">
                  <div className="flex items-center gap-2 mb-1">
                    <Trash2 size={16} className="text-red-600" />
                    <h2 className="font-bold text-red-800 text-lg">Delete Account</h2>
                  </div>
                  <p className="text-sm text-gray-500 mb-6">
                    Permanently delete your BlogCadence account. This will:
                  </p>
                  <ul className="text-sm text-gray-500 space-y-1.5 mb-6 ml-1">
                    {[
                      'Cancel your active subscription immediately',
                      'Deactivate all your websites and stop content generation',
                      'Anonymise your personal data (name, email)',
                      'Revoke all active sessions',
                    ].map((item, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-red-400 mt-0.5">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6">
                    <p className="text-xs text-amber-800 font-medium">
                      ⚠️ Payment history is retained for accounting compliance but your personal details will be anonymised. This action cannot be undone.
                    </p>
                  </div>
                  <button
                    onClick={() => setShowDeleteModal(true)}
                    className="flex items-center gap-2 text-sm text-red-600 hover:text-red-700 font-semibold border border-red-300 px-4 py-2.5 rounded-xl hover:bg-red-50 transition-all"
                  >
                    <Trash2 size={14} />
                    Delete My Account
                  </button>
                </div>
              </div>
            )}

          </div>
        </div>
      </div>
    </DashboardLayout>

      {/* ── Delete Account Confirmation Modal ── */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center shrink-0">
                <Trash2 size={18} className="text-red-600" />
              </div>
              <div>
                <h3 className="font-bold text-gray-900 text-lg">Delete your account?</h3>
                <p className="text-sm text-gray-500">This action is permanent and cannot be undone.</p>
              </div>
            </div>

            <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-5">
              <p className="text-sm text-red-800">
                Your subscription will be cancelled, all websites deactivated, and your personal data anonymised immediately.
              </p>
            </div>

            <div className="mb-5">
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Type <span className="font-mono font-bold text-red-600">DELETE</span> to confirm
              </label>
              <input
                className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent font-mono"
                placeholder="DELETE"
                value={deleteConfirmText}
                onChange={e => setDeleteConfirmText(e.target.value.toUpperCase())}
                autoFocus
              />
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => { setShowDeleteModal(false); setDeleteConfirmText('') }}
                disabled={deleting}
                className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold border border-gray-200 text-gray-700 hover:bg-gray-50 transition-all disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAccount}
                disabled={deleteConfirmText !== 'DELETE' || deleting}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-red-600 text-white hover:bg-red-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {deleting ? (
                  <><div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"/>Deleting...</>
                ) : (
                  <><Trash2 size={14}/>Delete Account</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export function AdminPage() {
  const [stats, setStats] = useState(null)
  const [users, setUsers] = useState([])
  const [loading, setLoading] = React.useState(true)
  const [registrationEnabled, setRegistrationEnabled] = useState(true)
  const [togglingReg, setTogglingReg] = useState(false)

  React.useEffect(() => {
    Promise.all([
      API.get('/admin/stats'),
      API.get('/admin/users'),
      API.get('/admin/settings/registration'),
    ])
      .then(([s, u, reg]) => {
        setStats(s.data)
        setUsers(u.data.users || [])
        setRegistrationEnabled(reg.data.registration_enabled)
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const handleToggleRegistration = async () => {
    const newVal = !registrationEnabled
    setTogglingReg(true)
    try {
      await API.post('/admin/settings/registration', { enabled: newVal })
      setRegistrationEnabled(newVal)
      toast.success(newVal ? 'Registration enabled' : 'Registration disabled')
    } catch (err) {
      toast.error('Failed to update registration setting')
    } finally { setTogglingReg(false) }
  }

  return (
    <>
      <SEO title="Admin — BlogCadence" noIndex={true} />
      <DashboardLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        <h1 className="text-2xl font-extrabold text-gray-900">Admin Panel</h1>
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label:'Total Users', value:stats.total_users },
              { label:'Active Websites', value:stats.active_websites },
              { label:'Posts Generated', value:stats.total_posts_generated },
              { label:'Active Plans', value:stats.active_subscriptions?.map(s=>`${s.plan}(${s.count})`).join(', ')||'0' },
            ].map(({label,value}) => (
              <div key={label} className="bg-white border border-gray-200 rounded-2xl p-5">
                <div className="text-2xl font-extrabold text-gray-900">{value}</div>
                <div className="text-xs text-gray-500 mt-1">{label}</div>
              </div>
            ))}
          </div>
        )}
        {/* Registration toggle */}
        <div className={`bg-white border rounded-2xl p-6 flex items-center justify-between ${registrationEnabled ? 'border-gray-200' : 'border-amber-300 bg-amber-50'}`}>
          <div>
            <h2 className="font-bold text-gray-900 mb-1">New User Registration</h2>
            <p className="text-sm text-gray-500">
              {registrationEnabled
                ? 'New users can currently sign up for BlogCadence.'
                : 'Registration is disabled — new users cannot sign up.'}
            </p>
          </div>
          <button
            onClick={handleToggleRegistration}
            disabled={togglingReg}
            className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors focus:outline-none disabled:opacity-60 ${registrationEnabled ? 'bg-blue-600' : 'bg-gray-300'}`}
          >
            <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${registrationEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
          </button>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <div className="p-6 border-b border-gray-100">
            <h2 className="font-bold text-gray-900">Users ({users.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>{['Name','Email','Plan','Status','Websites','Posts','Joined'].map(h=>(
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                ))}</tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {users.map(u=>(
                  <tr key={u.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">{u.full_name}</td>
                    <td className="px-4 py-3 text-gray-500">{u.email}</td>
                    <td className="px-4 py-3"><span className="text-xs font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 capitalize">{u.plan||'none'}</span></td>
                    <td className="px-4 py-3"><span className={`text-xs font-bold px-2 py-0.5 rounded-full ${u.sub_status==='active'?'bg-green-100 text-green-700':'bg-gray-100 text-gray-500'}`}>{u.sub_status||'none'}</span></td>
                    <td className="px-4 py-3 text-center">{u.website_count}</td>
                    <td className="px-4 py-3 text-center">{u.post_count}</td>
                    <td className="px-4 py-3 text-gray-500">{new Date(u.created_at).toLocaleDateString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>



          </div>
        </div>
      </div>
    </DashboardLayout>
    </>
  )
}

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  const submit = async (e) => {
    e.preventDefault(); setLoading(true)
    try {
      await API.post('/auth/forgot-password', { email })
      setSent(true)
    } catch (err) {
      const msg = err.response?.data?.error
      if (err.response?.status === 404) {
        toast.error(msg || 'No account found with that email address.')
      } else {
        toast.error('Something went wrong. Please try again.')
      }
    } finally { setLoading(false) }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 px-4">
      <div className="max-w-md w-full mx-auto">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2.5 mb-6">
            <BlogCadenceIcon size={36} />
            <span className="font-extrabold text-xl text-gray-900" style={{letterSpacing:'-0.02em'}}>BlogCadence</span>
          </Link>
          <h1 className="text-2xl font-extrabold text-gray-900">Reset your password</h1>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
          {sent ? (
            <div className="text-center">
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Check size={20} className="text-green-600"/>
              </div>
              <h3 className="font-bold text-gray-900 mb-2">Check your inbox</h3>
              <p className="text-gray-500 text-sm">If that email exists, we've sent a password reset link.</p>
              <Link to="/login" className="block mt-6 bg-blue-600 text-white py-2.5 px-4 rounded-xl font-semibold text-sm text-center hover:bg-blue-700">Back to Login</Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Email address</label>
                <input className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  type="email" required placeholder="you@company.com" value={email} onChange={e=>setEmail(e.target.value)}/>
              </div>
              <button type="submit" disabled={loading} className="w-full bg-blue-600 text-white py-2.5 rounded-xl font-semibold text-sm hover:bg-blue-700 disabled:opacity-60">
                {loading ? 'Sending...' : 'Send Reset Link'}
              </button>
              <Link to="/login" className="block text-center text-sm text-blue-600 hover:underline mt-2">Back to login</Link>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

export default SettingsPage
