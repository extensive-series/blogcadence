import React, { useState, useEffect } from 'react'
import SEO from '../components/SEO'
import DashboardLayout from '../components/DashboardLayout'
import { API } from '../context/AuthContext'
import { Link } from 'react-router-dom'
import {
  CreditCard, Zap, Check, Download, AlertTriangle,
  TrendingUp, Calendar, Globe, FileText, ChevronRight
} from 'lucide-react'
import toast from 'react-hot-toast'

// ── Helpers ────────────────────────────────────────────────────
const fmt = (paise, currency = 'INR') => {
  if (!paise) return currency === 'INR' ? '₹0' : '$0'
  if (currency === 'INR') return `₹${(paise / 100).toLocaleString('en-IN')}`
  return `$${(paise / 100).toFixed(2)}`
}

const statusBadge = {
  captured: 'bg-green-100 text-green-700',
  paid:     'bg-green-100 text-green-700',
  pending:  'bg-amber-100 text-amber-700',
  failed:   'bg-red-100 text-red-700',
  refunded: 'bg-gray-100 text-gray-600',
}

const planColor = {
  trial:   { bg:'bg-gray-100',   text:'text-gray-600',   border:'border-gray-200' },
  starter: { bg:'bg-blue-50',    text:'text-blue-700',   border:'border-blue-200' },
  growth:  { bg:'bg-purple-50',  text:'text-purple-700', border:'border-purple-200' },
  pro:     { bg:'bg-indigo-50',  text:'text-indigo-700', border:'border-indigo-200' },
  agency:  { bg:'bg-green-50',   text:'text-green-700',  border:'border-green-200' },
}

const planFeatures = {
  trial:   { websites:1, posts:'2/week', freq:'Weekly only',    price:'Free' },
  starter: { websites:1, posts:'2/week', freq:'Weekly+',        price:'₹1,999/mo' },
  growth:  { websites:3, posts:'3/week', freq:'Twice/week+',    price:'₹3,499/mo' },
  pro:     { websites:5, posts:'5/week', freq:'Daily+',         price:'₹6,999/mo' },
  agency:  { websites:10,posts:'7/week', freq:'All frequencies',price:'₹14,999/mo' },
}

export default function BillingPage() {
  const [data, setData]       = useState(null)
  const [plans, setPlans]     = useState([])
  const [loading, setLoading] = useState(true)
  const [cancelling, setCancelling] = useState(false)

  useEffect(() => {
    Promise.all([
      API.get('/payments/history'),
      API.get('/payments/plans'),
    ])
      .then(([histRes, plansRes]) => {
        setData(histRes.data)
        setPlans(plansRes.data.plans || [])
      })
      .catch(() => toast.error('Failed to load billing data'))
      .finally(() => setLoading(false))
  }, [])

  const handleCancel = async () => {
    if (!confirm('Cancel subscription? You keep access until end of billing period.')) return
    setCancelling(true)
    try {
      await API.post('/payments/cancel')
      toast.success('Subscription cancelled. Access continues until period end.')
      setData(prev => prev ? {
        ...prev,
        subscription: { ...prev.subscription, pending_cancellation: true }
      } : prev)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to cancel')
    } finally { setCancelling(false) }
  }

  const sub = data?.subscription
  // Use plan column directly from subscriptions row.
  const plan = sub?.plan?.toLowerCase() || sub?.plan_display_name?.toLowerCase() || 'trial'
  const pc = planColor[plan] || planColor.trial
  const pf = planFeatures[plan] || planFeatures.trial
  const payments = data?.payments || []
  const totalPaidINR = data?.total_paid_inr || 0
  const totalPaidUSD = data?.total_paid_usd || 0
  const totalPaidLabel = [
    totalPaidINR > 0 ? `₹${(totalPaidINR / 100).toLocaleString('en-IN')}` : null,
    totalPaidUSD > 0 ? `$${(totalPaidUSD / 100).toLocaleString('en-US')}` : null,
  ].filter(Boolean).join('  ·  ') || '₹0'

  // Live price from API — apply offer discount if active, respect subscription currency
  const livePlan    = plans.find(p => p.name?.toLowerCase() === plan)
  const offerPct    = Number(livePlan?.offer_pct || 0)
  const subCurrency = sub?.currency || 'INR'
  const baseAmount  = subCurrency === 'USD' ? (livePlan?.amount_usd || 0) : (livePlan?.amount || 0)
  // Round to nearest whole unit (rupee or dollar) — avoids decimals like ₹11,999.2 or $23.2
  const finalAmount = offerPct > 0 ? Math.round(baseAmount * (1 - offerPct / 100) / 100) * 100 : baseAmount
  const livePrice   = baseAmount > 0
    ? (subCurrency === 'USD'
        ? `$${(finalAmount / 100).toLocaleString('en-US')}/mo`
        : `₹${(finalAmount / 100).toLocaleString('en-IN')}/mo`)
    : pf.price  // fallback to hardcoded for trial

  // Strikethrough base price (before offer)
  const baseDisplay = baseAmount > 0
    ? (subCurrency === 'USD'
        ? `$${(baseAmount / 100).toLocaleString('en-US')}/mo`
        : `₹${(baseAmount / 100).toLocaleString('en-IN')}/mo`)
    : null

  // Status logic:
  // pending_cancellation = true  → user cancelled, still has access until period end
  // status === 'cancelled'       → Razorpay confirmed cancellation, still has access until period end
  // status === 'expired'         → period ended, no access
  const isCancelScheduled = !!sub?.pending_cancellation || sub?.status === 'cancelled'
  const hasAccessUntilEnd  = isCancelScheduled && sub?.current_period_end && new Date(sub.current_period_end) > new Date()
  const isActive = sub?.status === 'active' || hasAccessUntilEnd

  const periodEnd = sub?.current_period_end
    ? new Date(sub.current_period_end).toLocaleDateString('en-IN', { day:'numeric', month:'long', year:'numeric' })
    : null
  const periodStart = sub?.current_period_start
    ? new Date(sub.current_period_start).toLocaleDateString('en-IN', { day:'numeric', month:'long', year:'numeric' })
    : null

  if (loading) return (
    <>
      <SEO title="Billing — BlogCadence" noIndex={true} />
      <DashboardLayout>
      <div className="max-w-4xl mx-auto py-20 flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full"/>
      </div>
    </DashboardLayout>
    </>
  )

  return (
    <>
      <SEO title="Billing — BlogCadence" noIndex={true} />
      <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-6">

        {/* Header */}
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900">Billing & Subscription</h1>
          <p className="text-gray-500 text-sm mt-1">Manage your plan, view payment history, and download invoices</p>
        </div>

        {/* ── Current Plan Card ── */}
        <div className={`rounded-2xl border-2 ${pc.border} bg-white p-6`}>
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <div className={`px-3 py-1 rounded-full text-sm font-bold capitalize ${pc.bg} ${pc.text}`}>
                  {plan} Plan
                </div>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                  isCancelScheduled ? 'bg-amber-100 text-amber-700' :
                  isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                }`}>
                  {isCancelScheduled ? 'cancelled' : isActive ? 'active' : (sub?.status || 'inactive')}
                </span>
                {isCancelScheduled && periodEnd && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">
                    Access until {periodEnd}
                  </span>
                )}
              </div>

              {/* Plan features grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-2">
                {[
                  { icon: Globe,     label:'Websites',   value: sub?.website_limit || pf.websites },
                  { icon: FileText,  label:'Cadence', value:
                    plan === 'starter' ? 'Weekly' :
                    plan === 'growth'  ? 'Every 3 days' :
                    plan === 'pro'     ? 'Every 2 days' :
                    plan === 'agency'  ? 'Daily' : 'Every 3 days'
                  },
                  { icon: Calendar,  label:'Billing',    value: periodStart ? `Since ${periodStart}` : 'Trial' },
                  { icon: TrendingUp,label:'Renews',     value: periodEnd || (plan==='trial' ? 'Trial period' : '—') },
                ].map(({ icon: Icon, label, value }) => (
                  <div key={label} className="bg-gray-50 rounded-xl p-3">
                    <div className="flex items-center gap-1.5 text-gray-400 mb-1">
                      <Icon size={12}/><span className="text-xs">{label}</span>
                    </div>
                    <div className="text-sm font-bold text-gray-900">{value}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Price + upgrade */}
            <div className="text-right shrink-0">
              <div>
                {offerPct > 0 && baseAmount > 0 && (
                  <div className="text-sm text-gray-400 line-through text-right">
                    {baseDisplay}
                  </div>
                )}
                <div className="text-3xl font-extrabold text-gray-900">{livePrice}</div>
                {offerPct > 0 && (
                  <div className="text-xs font-bold text-green-600 text-right mt-0.5">{Math.round(offerPct)}% off</div>
                )}
              </div>
              {plan !== 'agency' && (
                <Link to="/pricing"
                  className="mt-3 flex items-center gap-1.5 bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-all">
                  <Zap size={13}/> Upgrade Plan <ChevronRight size={13}/>
                </Link>
              )}
            </div>
          </div>

          {/* Next features (upgrade teaser) */}
          {plan !== 'agency' && (
            <div className="mt-5 pt-5 border-t border-gray-100">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Unlock with next plan</p>
              <div className="flex flex-wrap gap-2">
                {plan === 'trial' && ['More websites','Bi-weekly posts','Priority support','No watermarks'].map(f => (
                  <span key={f} className="text-xs bg-blue-50 text-blue-600 px-2.5 py-1 rounded-full font-medium flex items-center gap-1">
                    <Zap size={10}/>{f}
                  </span>
                ))}
                {plan === 'starter' && ['3 websites','1 post per site every 3 days','SEO metadata + image prompts','Email support'].map(f => (
                  <span key={f} className="text-xs bg-purple-50 text-purple-600 px-2.5 py-1 rounded-full font-medium flex items-center gap-1">
                    <Zap size={10}/>{f}
                  </span>
                ))}
                {plan === 'growth' && ['5 websites','1 post per site every 2 days','Ranking tracker (coming soon)','Priority support'].map(f => (
                  <span key={f} className="text-xs bg-indigo-50 text-indigo-600 px-2.5 py-1 rounded-full font-medium flex items-center gap-1">
                    <Zap size={10}/>{f}
                  </span>
                ))}
                {plan === 'pro' && ['10 websites','1 post per site daily','Ranking tracker (coming soon)','Priority support'].map(f => (
                  <span key={f} className="text-xs bg-green-50 text-green-600 px-2.5 py-1 rounded-full font-medium flex items-center gap-1">
                    <Zap size={10}/>{f}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── Payment Method ── */}
        <div className="bg-white border border-gray-200 rounded-2xl p-6">
          <h2 className="font-bold text-gray-900 mb-4">Payment Method</h2>
          <div className="flex items-center gap-4 p-4 bg-gray-50 border border-gray-200 rounded-xl">
            <div className="w-10 h-7 bg-white border border-gray-200 rounded flex items-center justify-center shadow-sm">
              <CreditCard size={16} className="text-blue-600"/>
            </div>
            <div className="flex-1">
              <div className="text-sm font-semibold text-gray-900">Razorpay Subscription</div>
              <div className="text-xs text-gray-500 mt-0.5">UPI, Cards, Net Banking & Wallets · Auto-renews monthly</div>
            </div>
            <div className="flex gap-2">
              {['UPI','Visa','Mastercard'].map(m => (
                <span key={m} className="text-xs bg-white border border-gray-200 px-2 py-0.5 rounded font-semibold text-gray-500">{m}</span>
              ))}
            </div>
          </div>
          {plan !== 'trial' && !isCancelScheduled && (
            <div className="mt-4 flex items-center justify-between">
              <p className="text-xs text-gray-500">Next charge on <strong>{periodEnd || '—'}</strong></p>
              <button onClick={handleCancel} disabled={cancelling}
                className="text-xs text-red-500 hover:text-red-700 font-semibold flex items-center gap-1 hover:underline disabled:opacity-50">
                <AlertTriangle size={11}/>{cancelling ? 'Cancelling...' : 'Cancel subscription'}
              </button>
            </div>
          )}
          {isCancelScheduled && (
            <div className="mt-3 flex items-center gap-2 text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
              <AlertTriangle size={14}/>
              Subscription cancelled. You have full access until <strong className="ml-1">{periodEnd}</strong>.
            </div>
          )}
        </div>

        {/* ── Billing Summary Stats ── */}
        <div className="grid grid-cols-3 gap-4">
          {[
            { label:'Total Paid', value: totalPaidLabel, icon: CreditCard, color:'blue' },
            { label:'Payments Made', value: payments.filter(p=>p.status==='captured'||p.status==='paid').length, icon: Check, color:'green' },
            { label:'Active Since', value: sub?.current_period_start
                ? new Date(sub.current_period_start).toLocaleDateString('en-IN',{month:'short',year:'numeric'})
                : '—', icon: Calendar, color:'purple' },
          ].map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="bg-white border border-gray-200 rounded-2xl p-5">
              <div className={`w-9 h-9 rounded-xl mb-3 flex items-center justify-center bg-${color}-50`}>
                <Icon size={16} className={`text-${color}-600`}/>
              </div>
              <div className="text-2xl font-extrabold text-gray-900">{value}</div>
              <div className="text-xs text-gray-500 mt-0.5">{label}</div>
            </div>
          ))}
        </div>

        {/* ── Payment History Table ── */}
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="font-bold text-gray-900">Payment History</h2>
            <span className="text-xs text-gray-400">{payments.length} transaction{payments.length !== 1 ? 's' : ''}</span>
          </div>

          {payments.length === 0 ? (
            <div className="p-12 text-center">
              <CreditCard size={36} className="text-gray-200 mx-auto mb-3"/>
              <p className="font-semibold text-gray-500 text-sm">No payments yet</p>
              <p className="text-gray-400 text-xs mt-1">Your payment history will appear here after your first charge</p>
              {plan === 'trial' && (
                <Link to="/pricing"
                  className="mt-4 inline-flex items-center gap-1.5 bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-all">
                  <Zap size={13}/> Upgrade to a paid plan
                </Link>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    {['Date','Description','Amount','Status','Receipt'].map(h => (
                      <th key={h} className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {payments.map(p => (
                    <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-5 py-4 text-gray-600 text-xs whitespace-nowrap">
                        {p.formatted_date || new Date(p.created_at).toLocaleDateString('en-IN', {day:'numeric',month:'short',year:'numeric'})}
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-semibold text-gray-900 capitalize">{p.plan || 'Subscription'} Plan</div>
                        <div className="text-xs text-gray-400 mt-0.5 font-mono">{p.razorpay_payment_id || p.razorpay_order_id || '—'}</div>
                      </td>
                      <td className="px-5 py-4 font-bold text-gray-900 whitespace-nowrap">
                        {fmt(p.amount, p.currency)}
                      </td>
                      <td className="px-5 py-4">
                        <span className={`text-xs font-bold px-2.5 py-1 rounded-full capitalize ${statusBadge[p.status] || 'bg-gray-100 text-gray-500'}`}>
                          {p.status === 'captured' ? 'Paid' : p.status}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        {(p.status === 'captured' || p.status === 'paid') ? (
                          <button
                            onClick={async () => {
                              try {
                                const res = await API.get(`/payments/invoice/${p.id}`, {
                                  responseType: 'blob',
                                  headers: { Accept: 'text/html' }
                                })
                                const blob = new Blob([res.data], { type: 'text/html' })
                                const url  = URL.createObjectURL(blob)
                                const win  = window.open(url, '_blank')
                                // Clean up object URL after window loads
                                if (win) win.addEventListener('load', () => URL.revokeObjectURL(url))
                              } catch {
                                toast.error('Could not load invoice')
                              }
                            }}
                            className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-semibold hover:underline"
                          >
                            <Download size={11}/> PDF
                          </button>
                        ) : (
                          <span className="text-xs text-gray-300">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ── Compare Plans CTA ── */}
        {plan !== 'agency' && (
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl p-6 text-white flex items-center justify-between">
            <div>
              <div className="font-bold text-lg mb-1">Need more power?</div>
              <div className="text-blue-100 text-sm">Upgrade for more websites, higher posting frequency, and more posts per week.</div>
            </div>
            <Link to="/pricing"
              className="shrink-0 bg-white text-blue-600 px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-blue-50 transition-all flex items-center gap-2">
              <Zap size={14}/> Compare Plans
            </Link>
          </div>
        )}
      </div>
    </DashboardLayout>
    </>
  )
}
