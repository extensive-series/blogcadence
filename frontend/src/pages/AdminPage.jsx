import React, { useState, useEffect } from 'react'
import SEO from '../components/SEO'
import DashboardLayout from '../components/DashboardLayout'
import { API } from '../context/AuthContext'
import {
  Users, Globe, FileText, CreditCard, TrendingUp, Zap,
  RefreshCw, Trash2, Shield, Eye, X,
  CheckCircle, Clock, XCircle, BarChart2,
  Download, DollarSign, Tag, Percent, Save, ToggleLeft, ToggleRight, Megaphone, AlertTriangle,
  Bell, Send
} from 'lucide-react'
import toast from 'react-hot-toast'

// ── Helpers ────────────────────────────────────────────
const fmt = (paise) => paise ? `₹${(paise / 100).toLocaleString('en-IN')}` : '₹0'
const fmtUSD = (cents) => cents ? `$${(cents / 100).toLocaleString('en-US')}` : null
const fmtRevenue = (inr, usd) => {
  const parts = [inr > 0 ? fmt(inr) : null, usd > 0 ? fmtUSD(usd) : null].filter(Boolean)
  return parts.length > 0 ? parts.join('  ·  ') : '₹0'
}
const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
const planColor = { trial: 'bg-amber-100 text-amber-700', starter: 'bg-blue-100 text-blue-700', pro: 'bg-purple-100 text-purple-700', agency: 'bg-green-100 text-green-700' }
const statusColor = { active: 'bg-green-100 text-green-700', cancelled: 'bg-red-100 text-red-700', expired: 'bg-gray-100 text-gray-600', pending: 'bg-amber-100 text-amber-700' }
const contentStatusColor = { delivered: 'bg-green-100 text-green-700', generated: 'bg-blue-100 text-blue-700', generating: 'bg-amber-100 text-amber-700', failed: 'bg-red-100 text-red-700' }

function Badge({ label, colorMap, fallback = 'bg-gray-100 text-gray-600' }) {
  const cls = (colorMap && colorMap[label]) || fallback
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${cls}`}>{label || '—'}</span>
}

function StatCard({ icon: Icon, label, value, sub, color = 'blue' }) {
  const colors = { blue: 'bg-blue-50 text-blue-600', green: 'bg-green-50 text-green-600', purple: 'bg-purple-50 text-purple-600', amber: 'bg-amber-50 text-amber-600', red: 'bg-red-50 text-red-600' }
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 flex items-center gap-4">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${colors[color]}`}>
        <Icon size={20} />
      </div>
      <div>
        <div className="text-2xl font-extrabold text-gray-900 leading-tight">{value}</div>
        <div className="text-xs text-gray-500 mt-0.5">{label}</div>
        {sub && <div className="text-xs text-gray-400 mt-0.5">{sub}</div>}
      </div>
    </div>
  )
}

// ── TABS ───────────────────────────────────────────────
const TABS = [
  { id: 'overview',  label: 'Overview',  icon: BarChart2 },
  { id: 'users',     label: 'Users',     icon: Users },
  { id: 'websites',  label: 'Websites',  icon: Globe },
  { id: 'content',   label: 'Content',   icon: FileText },
  { id: 'payments',  label: 'Payments',  icon: CreditCard },
  { id: 'plans',        label: 'Plans',        icon: DollarSign },
  { id: 'announcement',  label: 'Announcement',  icon: Megaphone },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'settings',      label: 'Settings',      icon: Shield },
]

export default function AdminPage() {
  const [tab, setTab] = useState('overview')
  const [stats, setStats] = useState(null)
  const [users, setUsers] = useState([])
  const [websites, setWebsites] = useState([])
  const [content, setContent] = useState([])
  const [contentDays, setContentDays] = useState(0)
  const [contentLimit, setContentLimit] = useState(50)
  const [usersDays, setUsersDays] = useState(0)
  const [usersLimit, setUsersLimit] = useState(50)
  const [websitesDays, setWebsitesDays] = useState(0)
  const [websitesLimit, setWebsitesLimit] = useState(50)
  const [paymentsDays, setPaymentsDays] = useState(0)
  const [paymentsLimit, setPaymentsLimit] = useState(50)
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState({})
  const [selectedPost, setSelectedPost] = useState(null)
  // Plans pricing state
  const [plans, setPlans]         = useState([])
  const [planEdits, setPlanEdits] = useState({}) // { [planId]: { amount, amount_usd, offer_pct, offer_label, billing_interval_days } }
  const [planSaving, setPlanSaving] = useState({})
  const [ann,       setAnn]       = useState({ enabled: false, text: '' })
  const [annSaving, setAnnSaving] = useState(false)
  const [regEnabled, setRegEnabled] = useState(true)
  const [regSaving, setRegSaving] = useState(false)

  // Notifications
  const [notifs, setNotifs]         = useState([])
  const [notifLoading, setNotifLoading] = useState(false)
  const [notifForm, setNotifForm]   = useState({
    title: '', message: '', target_segment: 'all', send_email: false
  })
  const [notifSending, setNotifSending] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const [s, u, w, c, p, pl, an, reg] = await Promise.all([
        API.get('/admin/stats'),
        API.get(`/admin/users?days=${usersDays}&limit=${usersLimit}`),
        API.get(`/admin/websites?days=${websitesDays}&limit=${websitesLimit}`),
        API.get(`/admin/content?days=${contentDays}&limit=${contentLimit}`),
        API.get(`/admin/payments?days=${paymentsDays}&limit=${paymentsLimit}`),
        API.get('/admin/plans'),
        API.get('/admin/announcement'),
        API.get('/admin/settings/registration'),
      ])
      setStats(s.data)
      setUsers(u.data.users || [])
      setWebsites(w.data.websites || [])
      setContent(c.data.content || [])
      setPayments(p.data.payments || [])
      // Fetch notifications
      API.get('/admin/notifications').then(r => setNotifs(r.data.notifications || [])).catch(() => {})
      const rawPlans = pl.data.plans || []
      setPlans(rawPlans)
      if (an?.data) setAnn({ enabled: an.data.enabled || false, text: an.data.text || '' })
      if (reg?.data) setRegEnabled(reg.data.registration_enabled ?? true)
      // Initialise edit state from DB values
      const edits = {}
      rawPlans.forEach(p => {
        edits[p.id] = {
          amount:      p.amount ?? 0,
          amount_usd:  p.amount_usd ?? 0,
          offer_pct:   p.offer_pct ?? '',
          offer_label: p.offer_label ?? '',
          billing_interval_days: p.billing_interval_days ?? 30,
        }
      })
      setPlanEdits(edits)
    } catch (err) {
      toast.error('Failed to load admin data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const handleToggleRegistration = async (newVal) => {
    setRegSaving(true)
    try {
      await API.post('/admin/settings/registration', { enabled: newVal })
      setRegEnabled(newVal)
      toast.success(newVal ? 'Registration enabled — new users can sign up' : 'Registration disabled — new signups blocked')
    } catch (err) {
      toast.error('Failed to update registration setting')
    } finally { setRegSaving(false) }
  }

  const triggerGenerate = async (websiteId, websiteUrl) => {
    setGenerating(g => ({ ...g, [websiteId]: true }))
    try {
      await API.post(`/admin/generate/${websiteId}`)
      toast.success(`Generation started for ${websiteUrl}`)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to trigger generation')
    } finally {
      setGenerating(g => ({ ...g, [websiteId]: false }))
    }
  }

  const extendTrial = async (userId, name) => {
    try {
      await API.post(`/admin/users/${userId}/extend-trial`, { days: 7 })
      toast.success(`Trial extended 7 days for ${name}`)
      load()
    } catch (err) {
      toast.error('Failed to extend trial')
    }
  }

  const reloadContent = async () => {
    try {
      const res = await API.get(`/admin/content?days=${contentDays}&limit=${contentLimit}`)
      setContent(res.data.content || [])
      toast.success(`Loaded ${(res.data.content || []).length} records`)
    } catch { toast.error('Failed to reload content') }
  }

  const reloadUsers = async () => {
    try {
      const res = await API.get(`/admin/users?days=${usersDays}&limit=${usersLimit}`)
      setUsers(res.data.users || [])
      toast.success(`Loaded ${(res.data.users || []).length} users`)
    } catch { toast.error('Failed to reload users') }
  }

  const reloadWebsites = async () => {
    try {
      const res = await API.get(`/admin/websites?days=${websitesDays}&limit=${websitesLimit}`)
      setWebsites(res.data.websites || [])
      toast.success(`Loaded ${(res.data.websites || []).length} websites`)
    } catch { toast.error('Failed to reload websites') }
  }

  const reloadPayments = async () => {
    try {
      const res = await API.get(`/admin/payments?days=${paymentsDays}&limit=${paymentsLimit}`)
      setPayments(res.data.payments || [])
      toast.success(`Loaded ${(res.data.payments || []).length} payments`)
    } catch { toast.error('Failed to reload payments') }
  }

  const savePlan = async (planId) => {
    const edits = planEdits[planId]
    if (!edits) return
    setPlanSaving(s => ({ ...s, [planId]: true }))
    try {
      await API.put(`/admin/plans/${planId}`, {
        amount:      Math.round(Number(edits.amount)),
        amount_usd:  Math.round(Number(edits.amount_usd)),
        offer_pct:   edits.offer_pct === '' ? null : Number(edits.offer_pct),
        offer_label: edits.offer_label || null,
        billing_interval_days: Number(edits.billing_interval_days) || 30,
      })
      toast.success('Plan saved — pricing is now live on the website')
      load() // Reload to confirm saved values
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save plan')
    } finally {
      setPlanSaving(s => ({ ...s, [planId]: false }))
    }
  }

  const updatePlanEdit = (planId, field, value) => {
    setPlanEdits(e => ({ ...e, [planId]: { ...e[planId], [field]: value } }))
  }


  const sendNotification = async () => {
    if (!notifForm.title.trim() || !notifForm.message.trim()) {
      toast.error('Title and message are required')
      return
    }
    setNotifSending(true)
    try {
      const res = await API.post('/admin/notifications', notifForm)
      toast.success(`Notification sent to ${res.data.recipient_count} user(s)`)
      setNotifs(prev => [res.data.notification, ...prev])
      setNotifForm({ title: '', message: '', target_segment: 'all', send_email: false })
    } catch(err) {
      toast.error(err.response?.data?.error || 'Failed to send notification')
    } finally { setNotifSending(false) }
  }

  const deleteNotification = async (id) => {
    try {
      await API.delete(`/admin/notifications/${id}`)
      setNotifs(prev => prev.filter(n => n.id !== id))
      toast.success('Notification deleted')
    } catch(e) {
      toast.error('Failed to delete')
    }
  }

  const saveAnnouncement = async () => {
    setAnnSaving(true)
    try {
      await API.post('/admin/announcement', { enabled: ann.enabled, text: ann.text })
      toast.success('Announcement updated!')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save announcement')
    } finally {
      setAnnSaving(false)
    }
  }

  const toggleRole = async (userId, currentRole, name) => {
    const newRole = currentRole === 'admin' ? 'user' : 'admin'
    if (!confirm(`Make ${name} a ${newRole}?`)) return
    try {
      await API.post(`/admin/users/${userId}/role`, { role: newRole })
      toast.success(`${name} is now ${newRole}`)
      load()
    } catch (err) {
      toast.error('Failed to update role')
    }
  }

  const deleteUser = async (userId, name) => {
    if (!confirm(`Permanently delete ${name}? This cannot be undone.`)) return
    try {
      await API.delete(`/admin/users/${userId}`)
      toast.success(`${name} deleted`)
      load()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to delete user')
    }
  }

  // Plan breakdown for display
  const planBreakdown = stats?.active_subscriptions?.reduce((acc, r) => {
    acc[r.plan] = parseInt(r.count); return acc
  }, {}) || {}

  const totalRevenue = fmtRevenue(stats?.total_revenue_inr || 0, stats?.total_revenue_usd || 0)

  return (
    <>
      <SEO title="Admin — BlogCadence" noIndex={true} />
      <DashboardLayout>
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-gray-900 flex items-center gap-2">
              <Shield size={22} className="text-brand-600" /> Admin Panel
            </h1>
            <p className="text-gray-500 text-sm mt-1">Full platform management</p>
          </div>
          <button onClick={load} className="btn-secondary py-2 px-4 text-sm flex items-center gap-2">
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                tab === id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin w-8 h-8 border-2 border-brand-600 border-t-transparent rounded-full" />
          </div>
        ) : (
          <>
            {/* ── OVERVIEW TAB ── */}
            {tab === 'overview' && stats && (
              <div className="space-y-6">
                {/* Stat cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard icon={Users} label="Total Users" value={stats.total_users} sub={`+${stats.weekly_new_users} this week`} color="blue" />
                  <StatCard icon={Globe} label="Active Websites" value={stats.active_websites} color="green" />
                  <StatCard icon={FileText} label="Posts Generated" value={stats.total_posts_generated} sub={`+${stats.weekly_posts} this week`} color="purple" />
                  <StatCard icon={TrendingUp} label="Total Revenue" value={totalRevenue} color="amber" />
                </div>

                {/* Plan breakdown + content status */}
                <div className="grid lg:grid-cols-2 gap-6">
                  {/* Active plans */}
                  <div className="bg-white border border-gray-200 rounded-xl">
                    <div className="px-6 py-4 border-b border-gray-100">
                      <h3 className="font-bold text-gray-900">Active Subscriptions by Plan</h3>
                    </div>
                    <div className="p-6 space-y-3">
                      {['trial', 'starter', 'pro', 'agency'].map(plan => (
                        <div key={plan} className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <Badge label={plan} colorMap={planColor} />
                            <div className="h-2 bg-gray-100 rounded-full w-32 overflow-hidden">
                              <div
                                className="h-2 bg-brand-600 rounded-full"
                                style={{ width: `${Math.min(100, ((planBreakdown[plan] || 0) / (stats.total_users || 1)) * 100)}%` }}
                              />
                            </div>
                          </div>
                          <span className="font-bold text-gray-900">{planBreakdown[plan] || 0}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Content status */}
                  <div className="bg-white border border-gray-200 rounded-xl">
                    <div className="px-6 py-4 border-b border-gray-100">
                      <h3 className="font-bold text-gray-900">Content Generation Status</h3>
                    </div>
                    <div className="p-6 space-y-3">
                      {(stats.content_by_status || []).map(({ status, count }) => (
                        <div key={status} className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            {status === 'delivered' && <CheckCircle size={16} className="text-green-500" />}
                            {status === 'generating' && <Clock size={16} className="text-amber-500" />}
                            {status === 'generated' && <Zap size={16} className="text-blue-500" />}
                            {status === 'failed' && <XCircle size={16} className="text-red-500" />}
                            <Badge label={status} colorMap={contentStatusColor} />
                          </div>
                          <span className="font-bold text-gray-900">{count}</span>
                        </div>
                      ))}
                      {!stats.content_by_status?.length && (
                        <p className="text-gray-400 text-sm text-center py-4">No content generated yet</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* ── Payment Health ── */}
                {(() => {
                  const ph = stats.payment_health
                  if (!ph) return null
                  const hasPastDue  = ph.past_due_users?.length > 0
                  const hasExpired  = ph.expired_paid_users?.length > 0
                  const hasRecent   = ph.recent_failed?.length > 0
                  if (!hasPastDue && !hasExpired && !hasRecent) return (
                    <div className="bg-green-50 border border-green-200 rounded-xl px-6 py-4 flex items-center gap-3">
                      <CheckCircle size={18} className="text-green-500" />
                      <span className="text-sm font-semibold text-green-700">All subscriptions healthy — no payment issues</span>
                    </div>
                  )
                  return (
                    <div className="space-y-4">
                      <div className="flex items-center gap-2">
                        <AlertTriangle size={16} className="text-red-500" />
                        <h3 className="font-bold text-gray-900">Payment Issues Requiring Attention</h3>
                        <span className="ml-auto text-xs text-gray-400">Check Razorpay dashboard for retry status</span>
                      </div>

                      {/* Past due */}
                      {hasPastDue && (
                        <div className="bg-orange-50 border border-orange-200 rounded-xl overflow-hidden">
                          <div className="px-5 py-3 bg-orange-100 border-b border-orange-200 flex items-center gap-2">
                            <AlertTriangle size={15} className="text-orange-600" />
                            <span className="text-sm font-bold text-orange-800">
                              Payment Failed — {ph.past_due_users.length} user{ph.past_due_users.length > 1 ? 's' : ''} past due
                            </span>
                            <span className="text-xs text-orange-600 ml-1">Razorpay is retrying automatically</span>
                          </div>
                          <div className="divide-y divide-orange-100">
                            {ph.past_due_users.map(u => (
                              <div key={u.id} className="px-5 py-3 flex items-center gap-4">
                                <div className="flex-1 min-w-0">
                                  <div className="text-sm font-semibold text-gray-800">{u.full_name || u.email}</div>
                                  <div className="text-xs text-gray-500">{u.email}</div>
                                </div>
                                <Badge label={u.plan} colorMap={planColor} />
                                <span className="text-xs text-gray-400">Failed {fmtDate(u.failed_at)}</span>
                                <button
                                  onClick={() => extendTrial(u.id, u.full_name || u.email)}
                                  className="text-xs text-blue-600 hover:underline font-medium flex-shrink-0"
                                >Extend trial</button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Expired paid */}
                      {hasExpired && (
                        <div className="bg-red-50 border border-red-200 rounded-xl overflow-hidden">
                          <div className="px-5 py-3 bg-red-100 border-b border-red-200 flex items-center gap-2">
                            <XCircle size={15} className="text-red-600" />
                            <span className="text-sm font-bold text-red-800">
                              Subscription Expired — {ph.expired_paid_users.length} paid user{ph.expired_paid_users.length > 1 ? 's' : ''} lapsed
                            </span>
                            <span className="text-xs text-red-600 ml-1">in the last 30 days</span>
                          </div>
                          <div className="divide-y divide-red-100">
                            {ph.expired_paid_users.map(u => (
                              <div key={u.id} className="px-5 py-3 flex items-center gap-4">
                                <div className="flex-1 min-w-0">
                                  <div className="text-sm font-semibold text-gray-800">{u.full_name || u.email}</div>
                                  <div className="text-xs text-gray-500">{u.email}</div>
                                </div>
                                <Badge label={u.plan} colorMap={planColor} />
                                <span className="text-xs text-gray-400">Expired {fmtDate(u.expired_at)}</span>
                                <button
                                  onClick={() => extendTrial(u.id, u.full_name || u.email)}
                                  className="text-xs text-blue-600 hover:underline font-medium flex-shrink-0"
                                >Extend trial</button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Recent failed payments */}
                      {hasRecent && (
                        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                          <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-2">
                            <XCircle size={15} className="text-red-500" />
                            <span className="text-sm font-bold text-gray-800">
                              Recent Failed Payments (last 7 days)
                            </span>
                            <span className="ml-auto text-xs text-gray-400">
                              {ph.total_failed_payments} total failed all time
                            </span>
                          </div>
                          <div className="divide-y divide-gray-100">
                            {ph.recent_failed.map(p => (
                              <div key={p.id} className="px-5 py-3 flex items-center gap-4">
                                <div className="flex-1 min-w-0">
                                  <div className="text-sm font-semibold text-gray-800">{p.full_name || p.email}</div>
                                  <div className="text-xs text-gray-500">{p.email}</div>
                                </div>
                                <Badge label={p.plan || 'unknown'} colorMap={planColor} />
                                <span className="text-sm font-semibold text-red-600">
                                  {p.currency === 'USD' ? '$' : '₹'}{((p.amount||0)/100).toLocaleString()}
                                </span>
                                <Badge label={p.status} colorMap={{ failed: 'bg-red-100 text-red-700', refunded: 'bg-gray-100 text-gray-600' }} />
                                <span className="text-xs text-gray-400 flex-shrink-0">{fmtDate(p.created_at)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })()}

                {/* Quick actions */}
                <div className="bg-white border border-gray-200 rounded-xl">
                  <div className="px-6 py-4 border-b border-gray-100">
                    <h3 className="font-bold text-gray-900">Quick Actions — Trigger Content Generation</h3>
                    <p className="text-xs text-gray-400 mt-1">Manually generate content for any website outside the weekly schedule</p>
                  </div>
                  <div className="divide-y divide-gray-50">
                    {websites.length === 0 && (
                      <p className="text-gray-400 text-sm text-center py-8">No active websites</p>
                    )}
                    {websites.map(w => (
                      <div key={w.id} className="px-6 py-4 flex items-center gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-gray-900 text-sm truncate">{w.name}</div>
                          <div className="text-xs text-gray-400">{w.url} · {w.user_email}</div>
                        </div>
                        <div className="text-xs text-gray-400 hidden md:block">
                          {w.post_count} posts · Last: {fmtDate(w.last_generated)}
                        </div>
                        <button
                          onClick={() => triggerGenerate(w.id, w.url)}
                          disabled={generating[w.id]}
                          className="btn-primary py-1.5 px-4 text-xs flex items-center gap-1.5 flex-shrink-0"
                        >
                          <Zap size={13} />
                          {generating[w.id] ? 'Starting...' : 'Generate Now'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ── USERS TAB ── */}
            {tab === 'users' && (
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-bold text-gray-900">Users <span className="text-sm font-normal text-gray-400">({users.length})</span></h3>
                    <div className="flex items-center gap-2 flex-wrap">
                      <select value={usersDays} onChange={e => setUsersDays(Number(e.target.value))} className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white">
                        <option value={0}>All time</option>
                        <option value={7}>Last 7 days</option>
                        <option value={15}>Last 15 days</option>
                        <option value={30}>Last 30 days</option>
                        <option value={60}>Last 60 days</option>
                      </select>
                      <select value={usersLimit} onChange={e => setUsersLimit(Number(e.target.value))} className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white">
                        <option value={50}>50 records</option>
                        <option value={100}>100 records</option>
                        <option value={200}>200 records</option>
                        <option value={500}>500 records</option>
                      </select>
                      <button onClick={reloadUsers} className="text-sm bg-blue-600 text-white px-4 py-1.5 rounded-lg hover:bg-blue-700 font-medium">Apply</button>
                    </div>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b border-gray-100">
                      <tr>
                        {['Name / Email', 'Plan', 'Status', 'Websites', 'Posts', 'Trial Ends', 'Joined', 'Actions'].map(h => (
                          <th key={h} className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {users.map(u => (
                        <tr key={u.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-gray-900 flex items-center gap-2">
                              {u.full_name}
                              {u.role === 'admin' && <span className="badge bg-red-100 text-red-700 text-xs px-1.5 py-0.5 rounded-md font-bold">admin</span>}
                            </div>
                            <div className="text-xs text-gray-400">{u.email}</div>
                          </td>
                          <td className="px-4 py-3"><Badge label={u.plan || 'none'} colorMap={planColor} /></td>
                          <td className="px-4 py-3"><Badge label={u.sub_status || 'none'} colorMap={statusColor} /></td>
                          <td className="px-4 py-3 text-center font-semibold">{u.website_count}</td>
                          <td className="px-4 py-3 text-center">
                            <span className="font-semibold">{u.delivered_count}</span>
                            <span className="text-gray-400">/{u.post_count}</span>
                          </td>
                          <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{fmtDate(u.trial_ends_at)}</td>
                          <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{fmtDate(u.created_at)}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1">
                              {u.plan === 'trial' && (
                                <button
                                  onClick={() => extendTrial(u.id, u.full_name)}
                                  title="Extend trial 7 days"
                                  className="p-1.5 rounded-lg text-xs text-amber-600 hover:bg-amber-50 border border-amber-200 font-semibold"
                                >
                                  +7d
                                </button>
                              )}
                              {u.role !== 'admin' && (
                                <button
                                  onClick={() => deleteUser(u.id, u.full_name)}
                                  title="Delete user"
                                  className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-600 transition-colors"
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {users.length === 0 && <p className="text-center text-gray-400 py-12">No users yet</p>}
                </div>
              </div>
            )}

            {/* ── WEBSITES TAB ── */}
            {tab === 'websites' && (
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-bold text-gray-900">Websites <span className="text-sm font-normal text-gray-400">({websites.length})</span></h3>
                    <div className="flex items-center gap-2 flex-wrap">
                      <select value={websitesDays} onChange={e => setWebsitesDays(Number(e.target.value))} className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white">
                        <option value={0}>All time</option>
                        <option value={7}>Last 7 days</option>
                        <option value={15}>Last 15 days</option>
                        <option value={30}>Last 30 days</option>
                        <option value={60}>Last 60 days</option>
                      </select>
                      <select value={websitesLimit} onChange={e => setWebsitesLimit(Number(e.target.value))} className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white">
                        <option value={50}>50 records</option>
                        <option value={100}>100 records</option>
                        <option value={200}>200 records</option>
                        <option value={500}>500 records</option>
                      </select>
                      <button onClick={reloadWebsites} className="text-sm bg-blue-600 text-white px-4 py-1.5 rounded-lg hover:bg-blue-700 font-medium">Apply</button>
                    </div>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b border-gray-100">
                      <tr>
                        {['Website', 'Owner', 'Location / Tone', 'Posts', 'Last Generated', 'Analyzed', 'Action'].map(h => (
                          <th key={h} className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {websites.map(w => (
                        <tr key={w.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-gray-900">{w.name}</div>
                            <a href={w.url} target="_blank" rel="noopener noreferrer" className="text-xs text-brand-600 hover:underline">{w.url}</a>
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-sm font-medium">{w.user_name}</div>
                            <div className="text-xs text-gray-400">{w.user_email}</div>
                          </td>
                          <td className="px-4 py-3 text-xs text-gray-500">
                            <div>{w.business_location || '—'}</div>
                            <div className="text-gray-400 capitalize">{w.brand_tone}</div>
                          </td>
                          <td className="px-4 py-3 text-center font-bold">{w.post_count}</td>
                          <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{fmtDate(w.last_generated)}</td>
                          <td className="px-4 py-3">
                            {w.last_analyzed_at
                              ? <span className="text-green-600 text-xs font-semibold">✓ Yes</span>
                              : <span className="text-amber-500 text-xs">Pending</span>}
                          </td>
                          <td className="px-4 py-3">
                            <button
                              onClick={() => triggerGenerate(w.id, w.url)}
                              disabled={generating[w.id]}
                              className="btn-primary py-1.5 px-3 text-xs flex items-center gap-1"
                            >
                              <Zap size={12} />
                              {generating[w.id] ? 'Starting...' : 'Generate'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {websites.length === 0 && <p className="text-center text-gray-400 py-12">No websites yet</p>}
                </div>
              </div>
            )}

            {/* ── CONTENT TAB ── */}
            {tab === 'content' && (
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                    <h3 className="font-bold text-gray-900">
                      Generated Content
                      <span className="ml-2 text-sm font-normal text-gray-400">({content.length} records)</span>
                    </h3>
                    <div className="flex items-center gap-2 flex-wrap">
                      <select
                        value={contentDays}
                        onChange={e => setContentDays(Number(e.target.value))}
                        className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white"
                      >
                        <option value={0}>All time</option>
                        <option value={7}>Last 7 days</option>
                        <option value={15}>Last 15 days</option>
                        <option value={30}>Last 30 days</option>
                        <option value={60}>Last 60 days</option>
                      </select>
                      <select
                        value={contentLimit}
                        onChange={e => setContentLimit(Number(e.target.value))}
                        className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white"
                      >
                        <option value={50}>50 records</option>
                        <option value={100}>100 records</option>
                        <option value={200}>200 records</option>
                        <option value={500}>500 records</option>
                      </select>
                      <button
                        onClick={reloadContent}
                        className="text-sm bg-blue-600 text-white px-4 py-1.5 rounded-lg hover:bg-blue-700 font-medium"
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b border-gray-100">
                      <tr>
                        {['Week / Post', 'Title', 'Website', 'Owner', 'Keyword', 'Words', 'Status', 'Date', 'Preview'].map(h => (
                          <th key={h} className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {content.map(c => (
                        <tr key={c.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-4 py-3 text-center">
                            <span className="inline-flex flex-col items-center gap-0.5">
                              <span className="text-xs font-bold text-brand-600 bg-brand-50 px-2 py-0.5 rounded-full">W{c.week_number}</span>
                              <span className="text-xs text-gray-400">Post {c.post_number}</span>
                            </span>
                          </td>
                          <td className="px-4 py-3 max-w-[220px]">
                            <div className="font-medium text-gray-900 truncate">{c.title || 'Generating...'}</div>
                          </td>
                          <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{c.website_name}</td>
                          <td className="px-4 py-3 text-xs text-gray-400">{c.user_email}</td>
                          <td className="px-4 py-3 text-xs text-gray-500 max-w-[140px] truncate">{c.primary_keyword || '—'}</td>
                          <td className="px-4 py-3 text-center text-xs">{c.word_count || '—'}</td>
                          <td className="px-4 py-3"><Badge label={c.status} colorMap={contentStatusColor} /></td>
                          <td className="px-4 py-3 text-xs text-gray-400 whitespace-nowrap">{fmtDate(c.created_at)}</td>
                          <td className="px-4 py-3">
                            {c.content && (
                              <button
                                onClick={() => setSelectedPost(c)}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-50 text-brand-600 border border-brand-200 rounded-lg text-xs font-semibold hover:bg-brand-600 hover:text-white transition-all"
                              >
                                <Eye size={12} /> Preview
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {content.length === 0 && <p className="text-center text-gray-400 py-12">No content generated yet</p>}
                </div>
              </div>
            )}

            {/* ── CONTENT PREVIEW MODAL ── */}
            {selectedPost && (
              <div className="fixed inset-0 bg-black/60 z-50 flex items-start justify-center p-6 overflow-y-auto" onClick={() => setSelectedPost(null)}>
                <div className="bg-white rounded-2xl w-full max-w-3xl shadow-2xl my-4" onClick={e => e.stopPropagation()}>
                  {/* Modal Header */}
                  <div className="flex items-start justify-between p-6 border-b border-gray-100 gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs font-bold text-brand-600 bg-brand-50 px-2 py-1 rounded-full">
                          Week {selectedPost.week_number} · Post {selectedPost.post_number}
                        </span>
                        <Badge label={selectedPost.status} colorMap={contentStatusColor} />
                      </div>
                      <h2 className="text-lg font-extrabold text-gray-900 leading-snug">{selectedPost.title}</h2>
                      <p className="text-xs text-gray-400 mt-1">{selectedPost.website_name} · {selectedPost.user_email}</p>
                    </div>
                    <button onClick={() => setSelectedPost(null)} className="p-2 rounded-lg hover:bg-gray-100 text-gray-400 flex-shrink-0">
                      <X size={18} />
                    </button>
                  </div>

                  {/* SEO Metadata */}
                  <div className="p-6 border-b border-gray-100">
                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">SEO Metadata</h3>
                    <table className="w-full text-sm border border-gray-100 rounded-xl overflow-hidden">
                      <tbody>
                        {[
                          ['Meta Title', selectedPost.meta_title],
                          ['Meta Description', selectedPost.meta_description],
                          ['URL Slug', selectedPost.slug],
                          ['Primary Keyword', selectedPost.primary_keyword],
                          ['Secondary Keywords', (selectedPost.secondary_keywords || []).join(' · ')],
                          ['Word Count', selectedPost.word_count + ' words'],
                          ['Delivered', fmtDate(selectedPost.delivered_at)],
                        ].map(([k, v]) => (
                          <tr key={k} className="border-b border-gray-50 last:border-0">
                            <td className="px-4 py-2.5 bg-gray-50 text-xs font-bold text-gray-500 uppercase w-40">{k}</td>
                            <td className="px-4 py-2.5 text-sm text-gray-700">{v || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Article Content */}
                  <div className="p-6 border-b border-gray-100">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide">Full Article</h3>
                      <button
                        onClick={() => { navigator.clipboard.writeText(selectedPost.content); toast.success('Article copied!') }}
                        className="text-xs font-semibold text-brand-600 bg-brand-50 border border-brand-200 px-3 py-1 rounded-lg hover:bg-brand-600 hover:text-white transition-all"
                      >
                        Copy Article
                      </button>
                    </div>
                    <div className="bg-gray-50 border border-gray-100 rounded-xl p-5 max-h-80 overflow-y-auto">
                      <pre className="text-sm text-gray-700 whitespace-pre-wrap font-sans leading-relaxed">{selectedPost.content}</pre>
                    </div>
                  </div>

                  {/* Image Prompt */}
                  {selectedPost.image_prompt && (
                    <div className="p-6">
                      <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">🎨 AI Image Prompt</h3>
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                        <p className="text-sm text-amber-900 italic leading-relaxed">{selectedPost.image_prompt}</p>
                        <button
                          onClick={() => { navigator.clipboard.writeText(selectedPost.image_prompt); toast.success('Image prompt copied!') }}
                          className="mt-3 text-xs font-semibold text-amber-700 bg-amber-100 border border-amber-300 px-3 py-1 rounded-lg hover:bg-amber-700 hover:text-white transition-all"
                        >
                          Copy Prompt
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── PAYMENTS TAB ── */}
            {tab === 'payments' && (
              <div className="space-y-6">
                <div className="grid grid-cols-3 gap-4">
                  <StatCard icon={CreditCard} label="Total Revenue" value={totalRevenue} color="green" />
                  <StatCard icon={TrendingUp} label="Total Transactions" value={payments.length} color="blue" />
                  <StatCard icon={CheckCircle} label="Successful Payments" value={payments.filter(p => p.status === 'captured').length} color="purple" />
                </div>

                <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-gray-100">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="font-bold text-gray-900">Payment Transactions <span className="text-sm font-normal text-gray-400">({payments.length})</span></h3>
                      <div className="flex items-center gap-2 flex-wrap">
                        <select value={paymentsDays} onChange={e => setPaymentsDays(Number(e.target.value))} className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white">
                          <option value={0}>All time</option>
                          <option value={7}>Last 7 days</option>
                          <option value={15}>Last 15 days</option>
                          <option value={30}>Last 30 days</option>
                          <option value={60}>Last 60 days</option>
                        </select>
                        <select value={paymentsLimit} onChange={e => setPaymentsLimit(Number(e.target.value))} className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white">
                          <option value={50}>50 records</option>
                          <option value={100}>100 records</option>
                          <option value={200}>200 records</option>
                          <option value={500}>500 records</option>
                        </select>
                        <button onClick={reloadPayments} className="text-sm bg-blue-600 text-white px-4 py-1.5 rounded-lg hover:bg-blue-700 font-medium">Apply</button>
                      </div>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 border-b border-gray-100">
                        <tr>
                          {['User', 'Plan', 'Amount', 'Status', 'Payment ID', 'Date', 'Invoice'].map(h => (
                            <th key={h} className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {payments.map(p => (
                          <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                            <td className="px-4 py-3">
                              <div className="font-medium">{p.user_name}</div>
                              <div className="text-xs text-gray-400">{p.user_email}</div>
                            </td>
                            <td className="px-4 py-3"><Badge label={p.plan} colorMap={planColor} /></td>
                            <td className="px-4 py-3 font-bold text-gray-900">{p.currency === 'USD' ? fmtUSD(p.amount) : fmt(p.amount)}</td>
                            <td className="px-4 py-3">
                              <Badge label={p.status} colorMap={{ captured: 'bg-green-100 text-green-700', pending: 'bg-amber-100 text-amber-700', failed: 'bg-red-100 text-red-700' }} />
                            </td>
                            <td className="px-4 py-3 text-xs text-gray-400 font-mono">{p.razorpay_payment_id || '—'}</td>
                            <td className="px-4 py-3 text-xs text-gray-400 whitespace-nowrap">{fmtDate(p.created_at)}</td>
                            <td className="px-4 py-3">
                              {p.status === 'captured' && (
                                <button
                                  onClick={async () => {
                                    try {
                                      const res = await API.get(`/admin/invoice/${p.id}`, { responseType: 'text' })
                                      const blob = new Blob([res.data], { type: 'text/html' })
                                      const url  = URL.createObjectURL(blob)
                                      window.open(url, '_blank')
                                      setTimeout(() => URL.revokeObjectURL(url), 10000)
                                    } catch (err) {
                                      toast.error('Failed to load invoice')
                                    }
                                  }}
                                  className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-600 border border-indigo-200 rounded-lg text-xs font-semibold hover:bg-indigo-600 hover:text-white transition-all whitespace-nowrap"
                                >
                                  <Download size={11} /> Invoice
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {payments.length === 0 && <p className="text-center text-gray-400 py-12">No payments yet</p>}
                  </div>
                </div>
              </div>
            )}
            {/* ── PLANS TAB ── */}
            {tab === 'plans' && (
              <div className="space-y-6">
                <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3 flex items-start gap-3">
                  <Tag size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-amber-800">
                    <span className="font-semibold">Live pricing editor.</span> Changes save immediately and reflect on the public pricing page and home page. The original price is stored — the offer price is calculated from it.
                  </div>
                </div>

                {/* Plan cards */}
                <div className="grid gap-5 lg:grid-cols-2">
                  {plans.filter(p => p.name.toLowerCase() !== 'trial' && p.currency === 'INR').map(plan => {
                    const edits   = planEdits[plan.id] || {}
                    const saving  = planSaving[plan.id]
                    const inrBase = Number(edits.amount || 0)
                    const usdBase = Number(edits.amount_usd || 0)
                    const pct     = Number(edits.offer_pct || 0)
                    const inrFinal = pct > 0 ? Math.round(inrBase * (1 - pct / 100) / 100) * 100 : inrBase
                    const usdFinal = pct > 0 ? Math.round(usdBase * (1 - pct / 100) / 100) * 100 : usdBase

                    const OFFER_PRESETS = ['Launching Offer', 'Promotional Offer', 'Xmas Offer', 'New Year Offer', 'Diwali Offer', 'Black Friday']

                    return (
                      <div key={plan.id} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                        {/* Plan header */}
                        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50">
                          <div>
                            <h3 className="font-extrabold text-gray-900 text-lg">{plan.name}</h3>
                            <p className="text-xs text-gray-400 mt-0.5">{plan.description}</p>
                          </div>
                          <Badge label={plan.is_active ? 'active' : 'inactive'} colorMap={{ active: 'bg-green-100 text-green-700', inactive: 'bg-gray-100 text-gray-500' }} />
                        </div>

                        <div className="p-6 space-y-5">
                          {/* Pricing row */}
                          <div className="grid grid-cols-2 gap-4">
                            {/* INR */}
                            <div>
                              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5">
                                <span className="flex items-center gap-1"><DollarSign size={11}/> INR Price (paise)</span>
                              </label>
                              <input
                                type="number"
                                value={edits.amount ?? ''}
                                onChange={e => updatePlanEdit(plan.id, 'amount', e.target.value)}
                                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                                placeholder="e.g. 199900"
                              />
                              <p className="text-xs text-gray-400 mt-1">
                                = ₹{(inrBase / 100).toLocaleString('en-IN')}/mo
                                {pct > 0 && <span className="ml-1 text-green-600 font-semibold">→ ₹{(inrFinal / 100).toLocaleString('en-IN')} after offer</span>}
                              </p>
                            </div>
                            {/* USD */}
                            <div>
                              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5">
                                <span className="flex items-center gap-1"><DollarSign size={11}/> USD Price (cents)</span>
                              </label>
                              <input
                                type="number"
                                value={edits.amount_usd ?? ''}
                                onChange={e => updatePlanEdit(plan.id, 'amount_usd', e.target.value)}
                                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                                placeholder="e.g. 2900"
                              />
                              <p className="text-xs text-gray-400 mt-1">
                                = ${(usdBase / 100).toLocaleString('en-US')}/mo
                                {pct > 0 && <span className="ml-1 text-green-600 font-semibold">→ ${(usdFinal / 100).toLocaleString('en-US')} after offer</span>}
                              </p>
                            </div>
                          </div>

                          {/* Offer section */}
                          <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 space-y-3">
                            <div className="flex items-center gap-2 mb-1">
                              <Percent size={14} className="text-indigo-600" />
                              <span className="text-xs font-bold text-indigo-700 uppercase tracking-wide">Offer / Discount</span>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              {/* Discount % */}
                              <div>
                                <label className="block text-xs text-gray-500 mb-1">Discount %</label>
                                <div className="flex gap-1 flex-wrap">
                                  {[0, 10, 15, 20, 25, 30].map(v => (
                                    <button
                                      key={v}
                                      onClick={() => updatePlanEdit(plan.id, 'offer_pct', v === 0 ? '' : v)}
                                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                                        String(edits.offer_pct) === String(v === 0 ? '' : v)
                                          ? 'bg-indigo-600 text-white border-indigo-600'
                                          : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300'
                                      }`}
                                    >
                                      {v === 0 ? 'None' : `${v}%`}
                                    </button>
                                  ))}
                                  <input
                                    type="number"
                                    min="0"
                                    max="99"
                                    value={edits.offer_pct ?? ''}
                                    onChange={e => updatePlanEdit(plan.id, 'offer_pct', e.target.value)}
                                    className="w-16 border border-gray-200 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400"
                                    placeholder="Custom"
                                  />
                                </div>
                              </div>
                              {/* Offer label */}
                              <div>
                                <label className="block text-xs text-gray-500 mb-1">Offer Label</label>
                                <select
                                  value={OFFER_PRESETS.includes(edits.offer_label) ? edits.offer_label : '__custom'}
                                  onChange={e => {
                                    if (e.target.value !== '__custom') updatePlanEdit(plan.id, 'offer_label', e.target.value)
                                  }}
                                  className="w-full border border-gray-200 rounded-lg px-2 py-1 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400 mb-1"
                                >
                                  <option value="">No label</option>
                                  {OFFER_PRESETS.map(o => <option key={o} value={o}>{o}</option>)}
                                  <option value="__custom">Custom…</option>
                                </select>
                                <input
                                  type="text"
                                  value={edits.offer_label ?? ''}
                                  onChange={e => updatePlanEdit(plan.id, 'offer_label', e.target.value)}
                                  className="w-full border border-gray-200 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400"
                                  placeholder="e.g. Launching Offer"
                                  maxLength={50}
                                />
                              </div>
                            </div>

                            {/* Live preview */}
                            {pct > 0 && (
                              <div className="flex items-center gap-3 mt-2 p-2 bg-white rounded-lg border border-indigo-200">
                                <span className="text-xs text-gray-400 line-through">₹{(inrBase/100).toLocaleString('en-IN')}</span>
                                <span className="text-sm font-extrabold text-indigo-700">₹{(inrFinal/100).toLocaleString('en-IN')}/mo</span>
                                {edits.offer_label && (
                                  <span className="text-xs font-bold text-white bg-amber-500 px-2 py-0.5 rounded-full">{edits.offer_label}</span>
                                )}
                                <span className="text-xs font-bold text-green-600 ml-auto">{pct}% off</span>
                              </div>
                            )}
                          </div>

                          {/* Subscription Period */}
                          <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                            <div className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Subscription Period</div>
                            <div className="grid grid-cols-2 gap-2">
                              {[
                                { days: 7,  label: '7 Days',   sub: 'Weekly' },
                                { days: 15, label: '15 Days',  sub: 'Bi-monthly' },
                                { days: 30, label: '30 Days',  sub: 'Monthly' },
                                { days: 90, label: '90 Days',  sub: 'Quarterly' },
                              ].map(({ days, label, sub }) => (
                                <button
                                  key={days}
                                  onClick={() => updatePlanEdit(plan.id, 'billing_interval_days', days)}
                                  className={`p-2.5 rounded-lg border text-left transition-all ${
                                    Number(edits.billing_interval_days) === days
                                      ? 'border-brand-600 bg-brand-50 text-brand-700'
                                      : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                                  }`}
                                >
                                  <div className="text-sm font-bold">{label}</div>
                                  <div className="text-xs opacity-60">{sub}</div>
                                </button>
                              ))}
                            </div>
                            <p className="text-xs text-gray-400 mt-2">Sets how long a subscription stays active after each payment.</p>
                          </div>

                          {/* Save button */}
                          <button
                            onClick={() => savePlan(plan.id)}
                            disabled={saving}
                            className="w-full flex items-center justify-center gap-2 bg-brand-600 text-white font-semibold py-2.5 rounded-xl hover:bg-brand-700 transition-colors disabled:opacity-60"
                          >
                            <Save size={15} />
                            {saving ? 'Saving…' : 'Save & Publish'}
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>

                {plans.filter(p => p.name.toLowerCase() !== 'trial').length === 0 && (
                  <div className="text-center py-16 text-gray-400">
                    <DollarSign size={40} className="mx-auto mb-3 opacity-30" />
                    <p>No plans found. Run the DB migration first.</p>
                    <p className="text-xs mt-1">Execute: <code className="bg-gray-100 px-2 py-0.5 rounded">backend/migrations/add-plan-offer-columns.sql</code></p>
                  </div>
                )}
              </div>
            )}

            {/* ── Announcement Tab ── */}
            {tab === 'announcement' && (
              <div className="max-w-2xl">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
                    <Megaphone size={18} className="text-amber-600" />
                  </div>
                  <div>
                    <h2 className="font-bold text-gray-900 text-lg leading-tight">Announcement Banner</h2>
                    <p className="text-xs text-gray-500 mt-0.5">Shows a dismissible strip at the very top of the landing page</p>
                  </div>
                </div>

                <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-6">

                  {/* Live preview */}
                  {ann.enabled && ann.text && (
                    <div className="rounded-lg overflow-hidden">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2">Preview</p>
                      <div className="bg-blue-600 text-white text-sm font-medium px-4 py-2.5 flex items-center justify-between gap-3 rounded-lg">
                        <span>📣 {ann.text}</span>
                        <span className="text-white/50 text-xs">✕</span>
                      </div>
                    </div>
                  )}

                  {/* Toggle */}
                  <div className="flex items-center justify-between py-3 border-b border-gray-100">
                    <div>
                      <p className="text-sm font-semibold text-gray-800">Show announcement</p>
                      <p className="text-xs text-gray-400 mt-0.5">Toggle off to hide the banner without deleting your text</p>
                    </div>
                    <button
                      onClick={() => setAnn(a => ({ ...a, enabled: !a.enabled }))}
                      className="flex-shrink-0"
                    >
                      {ann.enabled
                        ? <ToggleRight size={36} className="text-blue-600" />
                        : <ToggleLeft  size={36} className="text-gray-300" />}
                    </button>
                  </div>

                  {/* Text input */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Announcement text
                      <span className="ml-2 text-xs font-normal text-gray-400">({ann.text.length}/300 characters)</span>
                    </label>
                    <textarea
                      rows={3}
                      maxLength={300}
                      value={ann.text}
                      onChange={e => setAnn(a => ({ ...a, text: e.target.value }))}
                      placeholder="e.g. 🚀 Ranking Tracker coming soon — upgrade to Pro to get early access!"
                      className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-800 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                    <p className="text-xs text-gray-400 mt-1.5">
                      Tip: start with an emoji for visual impact — 🚀 🎉 ⚡ 🔥 📣 🎯
                    </p>
                  </div>

                  {/* Save */}
                  <div className="flex items-center gap-3 pt-2">
                    <button
                      onClick={saveAnnouncement}
                      disabled={annSaving}
                      className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-colors"
                    >
                      <Save size={14} />
                      {annSaving ? 'Saving…' : 'Save announcement'}
                    </button>
                    {!ann.enabled && (
                      <span className="text-xs text-gray-400">Banner is currently hidden from users</span>
                    )}
                    {ann.enabled && !ann.text && (
                      <span className="text-xs text-amber-500">⚠ Enable is ON but text is empty — nothing will show</span>
                    )}
                  </div>

                </div>

                {/* Usage examples */}
                <div className="mt-5 bg-gray-50 border border-gray-200 rounded-xl p-4">
                  <p className="text-xs font-semibold text-gray-600 mb-3 uppercase tracking-wide">Example announcements</p>
                  {[
                    '🔜 Ranking Tracker coming soon — upgrade to Pro or Agency to get early access!',
                    '🎉 20% off all plans this week — use code LAUNCH20 at checkout',
                    '⚡ New: Site Audit now available on Growth plan and above',
                    '📣 Scheduled maintenance on Sunday 2–4 AM IST — no content disruptions expected',
                  ].map((ex, i) => (
                    <button
                      key={i}
                      onClick={() => setAnn(a => ({ ...a, text: ex }))}
                      className="block w-full text-left text-xs text-gray-500 hover:text-blue-600 hover:bg-blue-50 px-3 py-2 rounded-lg transition-colors mb-1"
                    >
                      {ex}
                    </button>
                  ))}
                </div>

              </div>
            )}

          </>
        )}
      </div>

      {/* ── Notifications Tab ── */}

            {/* ── Settings Tab ── */}
            {tab === 'settings' && (
              <div className="space-y-6">

                {/* Registration toggle */}
                <div className="bg-white border border-gray-200 rounded-2xl p-6">
                  <h3 className="font-bold text-gray-900 text-base mb-1">New User Registration</h3>
                  <p className="text-sm text-gray-500 mb-5">
                    Control whether new users can sign up for BlogCadence. Disable during maintenance,
                    closed beta, or when you want to pause growth.
                  </p>
                  <div className={`flex items-center justify-between p-4 rounded-xl border ${regEnabled ? 'bg-green-50 border-green-200' : 'bg-amber-50 border-amber-300'}`}>
                    <div>
                      <div className={`font-semibold text-sm ${regEnabled ? 'text-green-800' : 'text-amber-800'}`}>
                        {regEnabled ? '✅ Registration is Open' : '🔒 Registration is Closed'}
                      </div>
                      <div className={`text-xs mt-0.5 ${regEnabled ? 'text-green-600' : 'text-amber-600'}`}>
                        {regEnabled
                          ? 'New users can create accounts and start a free trial.'
                          : 'New users will see a "Registration Closed" message when they try to sign up.'}
                      </div>
                    </div>
                    <button
                      onClick={() => handleToggleRegistration(!regEnabled)}
                      disabled={regSaving}
                      className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors focus:outline-none disabled:opacity-60 ${regEnabled ? 'bg-green-500' : 'bg-gray-300'}`}
                    >
                      <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${regEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                    </button>
                  </div>
                </div>

              </div>
            )}

      {tab === 'notifications' && (
        <div className="space-y-6">
          {/* Compose */}
          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Bell size={16} className="text-blue-600" /> Send Notification
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Target Segment</label>
                <select
                  value={notifForm.target_segment}
                  onChange={e => setNotifForm(f => ({ ...f, target_segment: e.target.value }))}
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="all">All users</option>
                  <option value="trial">Trial users only</option>
                  <option value="starter">Starter plan</option>
                  <option value="growth">Growth plan</option>
                  <option value="pro">Pro plan</option>
                  <option value="agency">Agency plan</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Title</label>
                <input
                  value={notifForm.title}
                  onChange={e => setNotifForm(f => ({ ...f, title: e.target.value }))}
                  placeholder="e.g. New feature: Website Profile editor"
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  maxLength={100}
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Message</label>
                <textarea rows={4}
                  value={notifForm.message}
                  onChange={e => setNotifForm(f => ({ ...f, message: e.target.value }))}
                  placeholder="Write your message here. Keep it clear and actionable."
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox"
                    checked={notifForm.send_email}
                    onChange={e => setNotifForm(f => ({ ...f, send_email: e.target.checked }))}
                    className="rounded"
                  />
                  <span className="text-sm text-gray-700">Also send by email</span>
                </label>
                <span className="text-xs text-gray-400">(in-app notification always shown)</span>
              </div>
              {/* Preview */}
              {(notifForm.title || notifForm.message) && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                  <p className="text-xs text-blue-600 font-semibold mb-1">Preview — how users will see it:</p>
                  <p className="text-sm font-bold text-gray-900">{notifForm.title || 'Notification title'}</p>
                  <p className="text-xs text-gray-600 mt-1 leading-relaxed">{notifForm.message || 'Message text...'}</p>
                </div>
              )}
              <button
                onClick={sendNotification}
                disabled={notifSending || !notifForm.title.trim() || !notifForm.message.trim()}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-2.5 rounded-xl text-sm transition-colors disabled:opacity-50">
                <Send size={14} />
                {notifSending ? 'Sending...' : `Send to ${notifForm.target_segment === 'all' ? 'all users' : notifForm.target_segment + ' users'}`}
              </button>
            </div>
          </div>

          {/* Sent notifications */}
          <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100">
              <h3 className="font-bold text-gray-900">Sent Notifications ({notifs.length})</h3>
            </div>
            {notifs.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-10">No notifications sent yet</p>
            ) : (
              <div className="divide-y divide-gray-50">
                {notifs.map(n => (
                  <div key={n.id} className="px-6 py-4 flex items-start gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="text-sm font-semibold text-gray-900">{n.title}</p>
                        <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">
                          {n.target_segment}
                        </span>
                        {n.send_email && (
                          <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">
                            emailed
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-600 leading-relaxed line-clamp-2">{n.message}</p>
                      <p className="text-xs text-gray-400 mt-1">
                        {new Date(n.created_at).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' })}
                        {' · '}{n.read_count || 0} read
                      </p>
                    </div>
                    <button onClick={() => deleteNotification(n.id)}
                      className="text-gray-300 hover:text-red-400 transition-colors p-1 shrink-0">
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

    </DashboardLayout>
    </>
  )
}
