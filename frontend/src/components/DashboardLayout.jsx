import React, { useState, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth, API } from '../context/AuthContext'
import { BlogCadenceIcon } from './Logo'
import {
  LayoutDashboard, Globe, FileText, Settings, LogOut,
  ChevronLeft, ChevronRight, Zap, Shield, Menu, X, CreditCard,
  AlertTriangle, AlertCircle, CheckCircle, RefreshCw, BookOpen, Bell
} from 'lucide-react'

const navItems = [
  { path: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { path: '/websites',  icon: Globe,           label: 'Websites' },
  { path: '/content',   icon: FileText,        label: 'Content' },
  { path: '/billing',   icon: CreditCard,      label: 'Billing' },
  { path: '/settings',  icon: Settings,        label: 'Settings' },
  { path: '/help',      icon: BookOpen,        label: 'Help & Tips' },
]

function TrialBanner({ subscription }) {
  if (!subscription || subscription.plan !== 'trial') return null
  const end = new Date(subscription.trial_ends_at)
  const days = Math.max(0, Math.ceil((end - Date.now()) / 86400000))
  return (
    <div className="mx-3 mb-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
      <div className="flex items-center gap-2 mb-1">
        <Zap size={14} className="text-amber-600" />
        <span className="text-xs font-semibold text-amber-800">Free Trial</span>
      </div>
      <p className="text-xs text-amber-700">{days} day{days !== 1 ? 's' : ''} remaining</p>
      <Link to="/pricing" className="text-xs text-blue-600 font-semibold hover:underline mt-1 block">
        Upgrade now →
      </Link>
    </div>
  )
}

// ── Subscription Status Alert Banner ──────────────────────────
// Shows prominently at top of every dashboard page for any
// unhealthy subscription state so user is never confused.
function SubscriptionAlert({ subscription }) {
  if (!subscription) return null

  const { status, plan, trial_ends_at, current_period_end, pending_cancellation } = subscription

  // Trial expired
  if (plan === 'trial' && status === 'expired') {
    return (
      <div className="bg-red-50 border-l-4 border-red-500 rounded-r-xl px-5 py-4 mb-6 flex items-start gap-3">
        <AlertTriangle size={20} className="text-red-500 flex-shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="font-bold text-red-800 text-sm">Your free trial has ended</p>
          <p className="text-red-700 text-sm mt-0.5">Content generation has stopped. Upgrade to a paid plan to resume your automated blog posts.</p>
        </div>
        <Link to="/pricing" className="flex-shrink-0 bg-red-600 hover:bg-red-700 text-white text-sm font-bold px-4 py-2 rounded-lg transition-colors">
          Choose a Plan →
        </Link>
      </div>
    )
  }

  // Payment failed — past due
  if (status === 'past_due') {
    return (
      <div className="bg-orange-50 border-l-4 border-orange-500 rounded-r-xl px-5 py-4 mb-6 flex items-start gap-3">
        <AlertTriangle size={20} className="text-orange-500 flex-shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="font-bold text-orange-800 text-sm">Payment failed — action required</p>
          <p className="text-orange-700 text-sm mt-0.5">
            We couldn't charge your card for your <strong>{plan}</strong> plan renewal.
            Razorpay will retry automatically, but if it fails again your content schedule will pause.
            Please check your payment method or complete the payment manually.
          </p>
        </div>
        <Link to="/billing" className="flex-shrink-0 bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold px-4 py-2 rounded-lg transition-colors whitespace-nowrap">
          Fix Payment →
        </Link>
      </div>
    )
  }

  // Subscription expired (paid plan, period ended)
  if (status === 'expired' && plan !== 'trial') {
    return (
      <div className="bg-red-50 border-l-4 border-red-500 rounded-r-xl px-5 py-4 mb-6 flex items-start gap-3">
        <AlertCircle size={20} className="text-red-500 flex-shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="font-bold text-red-800 text-sm">Your subscription has expired</p>
          <p className="text-red-700 text-sm mt-0.5">
            Your <strong>{plan}</strong> plan ended and content generation has paused.
            Resubscribe to resume your automated blog posts — all your website analysis and history is saved.
          </p>
        </div>
        <Link to="/pricing" className="flex-shrink-0 bg-red-600 hover:bg-red-700 text-white text-sm font-bold px-4 py-2 rounded-lg transition-colors">
          Resubscribe →
        </Link>
      </div>
    )
  }

  // Pending cancellation — user cancelled but still has access
  if (pending_cancellation || status === 'cancelled') {
    const endDate = current_period_end
      ? new Date(current_period_end).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
      : null
    return (
      <div className="bg-amber-50 border-l-4 border-amber-400 rounded-r-xl px-5 py-4 mb-6 flex items-start gap-3">
        <AlertCircle size={20} className="text-amber-500 flex-shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="font-bold text-amber-800 text-sm">Subscription cancelled — access continues until {endDate || 'end of period'}</p>
          <p className="text-amber-700 text-sm mt-0.5">
            You cancelled your <strong>{plan}</strong> plan. Blog post generation will stop after {endDate || 'your billing period ends'}.
            You can resubscribe at any time to keep the posts flowing.
          </p>
        </div>
        <Link to="/pricing" className="flex-shrink-0 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold px-4 py-2 rounded-lg transition-colors whitespace-nowrap">
          Resubscribe →
        </Link>
      </div>
    )
  }

  // Trial expiring very soon (≤1 day) — more urgent than sidebar banner
  if (plan === 'trial' && status !== 'expired' && trial_ends_at) {
    const days = Math.ceil((new Date(trial_ends_at) - Date.now()) / 86400000)
    if (days <= 1) {
      return (
        <div className="bg-blue-50 border-l-4 border-blue-500 rounded-r-xl px-5 py-4 mb-6 flex items-start gap-3">
          <Zap size={20} className="text-blue-500 flex-shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="font-bold text-blue-800 text-sm">Your trial ends {days === 0 ? 'today' : 'tomorrow'}</p>
            <p className="text-blue-700 text-sm mt-0.5">Upgrade now to keep your content schedule running without any gap. Plans start at ₹1,999/month.</p>
          </div>
          <Link to="/pricing" className="flex-shrink-0 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold px-4 py-2 rounded-lg transition-colors">
            Upgrade Now →
          </Link>
        </div>
      )
    }
  }

  return null
}

export default function DashboardLayout({ children }) {
  const [unreadCount, setUnreadCount]   = useState(0)
  const [notifications, setNotifs]      = useState([])
  const [showNotifs, setShowNotifs]     = useState(false)
  const [notifLoading, setNotifLoading] = useState(false)

  useEffect(() => {
    // Fetch unread count on mount
    API.get('/notifications')
      .then(res => {
        setNotifs(res.data.notifications || [])
        setUnreadCount(res.data.unread_count || 0)
      })
      .catch(() => {}) // non-critical
  }, [])

  const markAllRead = async () => {
    try {
      await API.post('/notifications/read-all')
      setUnreadCount(0)
      setNotifs(prev => prev.map(n => ({ ...n, is_read: true })))
    } catch(e) {}
  }

  const markRead = async (id) => {
    try {
      await API.post(`/notifications/${id}/read`)
      setNotifs(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n))
      setUnreadCount(prev => Math.max(0, prev - 1))
    } catch(e) {}
  }
  const { user, subscription, logout } = useAuth()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  const Sidebar = ({ mobile = false }) => (
    <div className={`flex flex-col h-full bg-gray-900 text-white ${mobile ? 'w-72' : collapsed ? 'w-16' : 'w-64'} transition-all duration-300`}>

      {/* ── Logo ── */}
      <div className={`flex items-center gap-3 px-4 py-5 border-b border-gray-800 ${collapsed && !mobile ? 'justify-center px-0' : ''}`}>
        <div className="flex-shrink-0">
          <BlogCadenceIcon size={34} />
        </div>
        {(!collapsed || mobile) && (
          <span className="font-extrabold text-lg text-white tracking-tight" style={{ letterSpacing: '-0.02em' }}>
            BlogCadence
          </span>
        )}
      </div>

      {/* ── Nav ── */}
      <nav className="flex-1 py-4 space-y-1 px-2">
        {navItems.map(({ path, icon: Icon, label }) => {
          const active = location.pathname === path
          return (
            <Link key={path} to={path}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                active ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white hover:bg-gray-800'
              } ${collapsed && !mobile ? 'justify-center px-0' : ''}`}
              title={collapsed && !mobile ? label : undefined}
            >
              <Icon size={18} className="flex-shrink-0" />
              {(!collapsed || mobile) && <span>{label}</span>}
            </Link>
          )
        })}
        {user?.role === 'admin' && (
          <Link to="/admin"
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all text-gray-400 hover:text-white hover:bg-gray-800 ${collapsed && !mobile ? 'justify-center px-0' : ''}`}>
            <Shield size={18} className="flex-shrink-0" />
            {(!collapsed || mobile) && <span>Admin</span>}
          </Link>
        )}
      </nav>

      {/* ── Trial banner ── */}
      {(!collapsed || mobile) && <TrialBanner subscription={subscription} />}

      {/* ── User + logout ── */}
      <div className={`border-t border-gray-800 p-3 ${collapsed && !mobile ? 'flex justify-center' : ''}`}>
        {(!collapsed || mobile) ? (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">
              {user?.full_name?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{user?.full_name || 'User'}</p>
              <p className="text-xs text-gray-400 truncate">{user?.email}</p>
            </div>
            <button onClick={() => setShowNotifs(!showNotifs)}
              className="relative text-gray-400 hover:text-white transition-colors p-1">
              <Bell size={16} />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold" style={{fontSize:'9px'}}>
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
            <button onClick={logout} className="text-gray-400 hover:text-white transition-colors p-1">
              <LogOut size={16} />
            </button>
          </div>
        ) : (
          <button onClick={logout} className="text-gray-400 hover:text-white transition-colors">
            <LogOut size={18} />
          </button>
        )}
      </div>
    </div>
  )

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Desktop sidebar */}
      <div className="hidden lg:flex flex-col relative flex-shrink-0">
        <Sidebar />
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="absolute -right-3 top-20 w-6 h-6 bg-white border border-gray-200 rounded-full flex items-center justify-center shadow-sm hover:shadow-md transition-all z-10"
        >
          {collapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
        </button>
      </div>

      {/* Mobile sidebar overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="absolute left-0 top-0 bottom-0 flex">
            <Sidebar mobile />
          </div>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile top bar */}
        <div className="lg:hidden flex items-center gap-4 px-4 py-3 border-b border-gray-200 bg-white">
          <button onClick={() => setMobileOpen(true)} className="p-1 text-gray-600">
            <Menu size={22} />
          </button>
          <Link to="/dashboard" className="flex items-center gap-2 flex-1">
            <BlogCadenceIcon size={28} />
            <span className="font-extrabold text-gray-900" style={{ letterSpacing: '-0.02em' }}>BlogCadence</span>
          </Link>
          {/* Bell icon */}
          <button onClick={() => setShowNotifs(!showNotifs)} className="relative p-1 text-gray-600">
            <Bell size={20} />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
        </div>

        {/* Notification panel */}
        {showNotifs && (
          <div className="absolute right-4 top-14 z-50 w-80 bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
              <span className="font-bold text-gray-900 text-sm">Notifications</span>
              {unreadCount > 0 && (
                <button onClick={markAllRead} className="text-xs text-blue-600 hover:underline">
                  Mark all read
                </button>
              )}
            </div>
            <div className="max-h-80 overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-8">No notifications yet</p>
              ) : notifications.map(n => (
                <div key={n.id}
                  onClick={() => !n.is_read && markRead(n.id)}
                  className={`px-4 py-3 border-b border-gray-50 cursor-pointer hover:bg-gray-50 transition-colors ${!n.is_read ? 'bg-blue-50' : ''}`}>
                  <div className="flex items-start gap-2">
                    {!n.is_read && <div className="w-2 h-2 bg-blue-500 rounded-full mt-1.5 shrink-0" />}
                    <div className={!n.is_read ? '' : 'pl-4'}>
                      <p className="text-sm font-semibold text-gray-900">{n.title}</p>
                      <p className="text-xs text-gray-600 mt-0.5 leading-relaxed line-clamp-2">{n.message}</p>
                      <p className="text-xs text-gray-400 mt-1">{new Date(n.created_at).toLocaleDateString('en-IN', { day:'numeric', month:'short' })}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <main className="flex-1 overflow-y-auto p-6">
          <SubscriptionAlert subscription={subscription} />
          {children}
        </main>
      </div>
    </div>
  )
}
