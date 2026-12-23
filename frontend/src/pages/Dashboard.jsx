import React, { useState, useEffect } from 'react'
import SEO from '../components/SEO'
import { Link } from 'react-router-dom'
import DashboardLayout from '../components/DashboardLayout'
import { useAuth } from '../context/AuthContext'
import { API } from '../context/AuthContext'
import { Globe, FileText, Plus, Clock, TrendingUp, Zap, AlertCircle, ArrowRight, Target } from 'lucide-react'
import toast from 'react-hot-toast'

function StatCard({ icon: Icon, label, value, color = 'blue' }) {
  const colors = {
    blue:   'bg-blue-50 text-blue-600',
    green:  'bg-green-50 text-green-600',
    purple: 'bg-purple-50 text-purple-600',
    amber:  'bg-amber-50 text-amber-600',
  }
  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-6 flex items-center gap-4">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${colors[color]}`}>
        <Icon size={22} />
      </div>
      <div>
        <div className="text-2xl font-extrabold text-gray-900">{value}</div>
        <div className="text-sm text-gray-500">{label}</div>
      </div>
    </div>
  )
}

const FREQ_LABEL = {
  daily:       'every day',
  '3x_week':   'every 2 days',
  twice_week:  'every 3 days',
  weekly:      'every week',
  biweekly:    'every 2 weeks',
  monthly:     'every month'
}

function scheduleMessage(websites) {
  if (!websites || websites.length === 0) return null
  const sorted = [...websites].filter(w => w.next_run_at).sort((a, b) =>
    new Date(a.next_run_at) - new Date(b.next_run_at)
  )
  if (!sorted.length) return 'Content will be delivered based on your plan schedule'

  const next     = sorted[0]
  const nextDate = new Date(next.next_run_at)
  const now      = new Date()
  const freqStr  = FREQ_LABEL[next.post_frequency] || next.post_frequency || 'weekly'

  // Format the time in user's local timezone
  const timeStr = nextDate.toLocaleTimeString('en-IN', {
    hour: 'numeric', minute: '2-digit', hour12: true,
  })
  const dateStr = nextDate.toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'short',
  })

  const todayStr    = now.toDateString()
  const nextDateStr = nextDate.toDateString()
  const tomorrowStr = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toDateString()

  // next_run_at in the past means scheduler hasn't run yet this cycle or is overdue.
  // Don't say "being prepared" unless there's an active generating row — we don't know that here.
  // Just say content is due — scheduler will pick it up on next hourly run.
  if (nextDate <= now) return `Content for ${next.name || next.url} is due — arriving in your next scheduled delivery`

  if (nextDateStr === todayStr)
    return `Next post for ${next.name || next.url} arrives today at ${timeStr} · Posts ${freqStr}`
  if (nextDateStr === tomorrowStr)
    return `Next post for ${next.name || next.url} arrives tomorrow (${dateStr}) at ${timeStr} · Posts ${freqStr}`
  return `Next post for ${next.name || next.url} arrives ${dateStr} at ${timeStr} · Posts ${freqStr}`
}

export default function Dashboard() {
  const { user, subscription } = useAuth()
  const [websites, setWebsites]       = useState([])
  const [recentContent, setRecentContent] = useState([])
  const [loading, setLoading]         = useState(true)

  useEffect(() => {
    const requests = [
      API.get('/websites'),
      API.get('/content?limit=5'),
    ]
    Promise.all(requests).then(([w, c]) => {
      setWebsites(w.data.websites || [])
      setRecentContent(c.data.content || [])
    }).catch(() => toast.error('Failed to load dashboard'))
      .finally(() => setLoading(false))
  }, [subscription])

  const isTrialExpiringSoon = subscription?.plan === 'trial' && (() => {
    if (!subscription.trial_ends_at) return false
    return Math.ceil((new Date(subscription.trial_ends_at) - Date.now()) / 86400000) <= 2
  })()

  const totalPosts = websites.reduce((sum, w) => sum + parseInt(w.post_count || 0), 0)
  const planName   = subscription?.plan
    ? subscription.plan.charAt(0).toUpperCase() + subscription.plan.slice(1)
    : 'Trial'
  const weekPosts  = recentContent.filter(c => new Date(c.created_at) > new Date(Date.now() - 7 * 86400000)).length
  const ctaMessage = scheduleMessage(websites)

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <>
      <SEO title="Dashboard — BlogCadence" noIndex={true} />
      <DashboardLayout>
      <div className="max-w-6xl mx-auto space-y-6">

        {/* Header — no Add Website button here, it's in the Websites page */}
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900">
            {greeting}, {user?.full_name?.split(' ')[0] || 'there'} 👋
          </h1>
          <p className="text-gray-500 mt-1 text-sm">Here's your content overview</p>
        </div>

        {/* Subscription status alert handled by DashboardLayout */}

        {/* Stats */}
        <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
          <StatCard icon={Globe}      label="Active Websites"  value={websites.length}            color="blue" />
          <StatCard icon={FileText}   label="Posts Generated"  value={totalPosts}                 color="green" />
          <StatCard icon={Clock}      label="Plan"             value={planName}                   color="purple" />
          <StatCard icon={TrendingUp} label="This Week"        value={`${weekPosts} posts`}       color="amber" />

        </div>

        {/* Main grid */}
        <div className="grid lg:grid-cols-3 gap-6">

          {/* Websites list */}
          <div className="lg:col-span-2 bg-white border border-gray-200 rounded-2xl">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
              <h2 className="font-bold text-gray-900">Your Websites</h2>
              <Link to="/websites" className="text-sm text-blue-600 hover:underline font-medium">
                Manage all
              </Link>
            </div>
            <div className="divide-y divide-gray-50">
              {loading ? (
                <div className="p-12 text-center">
                  <div className="animate-spin w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full mx-auto mb-3" />
                </div>
              ) : websites.length === 0 ? (
                <div className="p-12 text-center">
                  <Globe size={40} className="text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500 font-medium mb-2">No websites yet</p>
                  <p className="text-gray-400 text-sm mb-6">Add your first website and the AI starts generating content automatically.</p>
                  <Link to="/websites"
                    className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-all">
                    <Plus size={15} /> Add Your First Website
                  </Link>
                </div>
              ) : websites.map(w => (
                <div key={w.id} className="p-4 flex items-center gap-4 hover:bg-gray-50 transition-colors">
                  <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Globe size={18} className="text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-gray-900 text-sm truncate">{w.name || w.url}</div>
                    <div className="text-xs text-gray-400 truncate">{w.url}</div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="text-sm font-semibold text-gray-900">{w.post_count || 0} posts</div>
                    <div className={`text-xs mt-0.5 ${w.last_analyzed_at ? 'text-green-600' : 'text-amber-600'}`}>
                      {w.last_analyzed_at ? 'Analyzed ✓' : 'Analyzing...'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Content */}
          <div className="bg-white border border-gray-200 rounded-2xl">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
              <h2 className="font-bold text-gray-900">Recent Content</h2>
              <Link to="/content" className="text-sm text-blue-600 hover:underline font-medium">
                View all
              </Link>
            </div>
            <div className="divide-y divide-gray-50">
              {loading ? null : recentContent.length === 0 ? (
                <div className="p-8 text-center">
                  <FileText size={32} className="text-gray-300 mx-auto mb-3" />
                  <p className="text-sm text-gray-500 font-medium">No content yet</p>
                  <p className="text-xs text-gray-400 mt-1">
                    {websites.length > 0
                      ? 'Your first posts are being prepared'
                      : 'Add a website to get started'}
                  </p>
                </div>
              ) : recentContent.map(c => (
                <Link key={c.id} to={`/content/${c.id}`}
                  className="block p-4 hover:bg-gray-50 transition-colors group">
                  <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full mb-1.5 ${
                    c.status === 'delivered' ? 'bg-green-100 text-green-700' :
                    c.status === 'generating' ? 'bg-amber-100 text-amber-700' :
                    'bg-gray-100 text-gray-600'
                  }`}>
                    {c.status}
                  </span>
                  <p className="text-sm font-medium text-gray-800 leading-tight line-clamp-2 group-hover:text-blue-600 transition-colors">
                    {c.title || 'Generating...'}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">{c.website_name}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Smart schedule banner — only show if user has websites */}
        {!loading && websites.length > 0 && ctaMessage && (
          <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-2xl p-5 text-white flex items-center gap-4">
            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
              <Zap size={18} className="text-white" />
            </div>
            <p className="text-sm font-medium text-blue-50 flex-1">{ctaMessage}</p>
            <Link to="/content"
              className="flex-shrink-0 bg-white text-blue-600 font-semibold py-2 px-4 rounded-xl hover:bg-blue-50 transition-colors text-sm flex items-center gap-1">
              View Content <ArrowRight size={13} />
            </Link>
          </div>
        )}

        {/* Empty state CTA — only show if no websites at all */}
        {!loading && websites.length === 0 && (
          <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-2xl p-5 text-white flex items-center gap-4">
            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
              <Zap size={18} className="text-white" />
            </div>
            <div className="flex-1">
              <p className="font-semibold">Ready to start generating content?</p>
              <p className="text-blue-100 text-sm mt-0.5">Add your website and the AI handles the rest — analysis, strategy, and delivery.</p>
            </div>
            <Link to="/websites"
              className="flex-shrink-0 bg-white text-blue-600 font-semibold py-2 px-4 rounded-xl hover:bg-blue-50 transition-colors text-sm flex items-center gap-1">
              Add Website <ArrowRight size={13} />
            </Link>
          </div>
        )}

      </div>
    </DashboardLayout>
    </>
  )
}
