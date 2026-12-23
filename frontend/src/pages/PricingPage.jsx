import React, { useState, useEffect } from 'react'
import SEO from '../components/SEO'
import DashboardLayout from '../components/DashboardLayout'
import { API } from '../context/AuthContext'
import toast from 'react-hot-toast'
import { Check, Zap, Globe, FileText, Shield } from 'lucide-react'

const PLAN_ORDER = ['trial', 'starter', 'growth', 'pro', 'agency']

const FEATURES = {
  trial: [
    '1 website',
    '1 post per delivery · every 3 days',
    '⚡ 1st post within 60 min of adding website',
    '📅 2nd post on day 4 · 3rd on day 7',
    'SEO metadata + image prompts',
    'Real Google keyword research',
    'No credit card required',
  ],
  starter: [
    '1 website',
    '1 post per delivery · weekly',
    '⚡ 1st post: immediate',
    '📅 2nd post: day 4 · then every 7 days',
    'SEO metadata + image prompts',
    'Real Google keyword research',
    '✍️ 2 manual generates/week per site',
    'Email support',
  ],
  growth: [
    '3 websites',
    '1 post per site · every 3 days',
    '⚡ 1st post: immediate · per site',
    '📅 2nd post: day 4 · then every 3 days',
    'SEO metadata + image prompts',
    'Real Google keyword research',
    '📊 Site Audit — tech issues + keyword gaps',
    '✍️ 2 manual generates/week per site',
    'Email support',
  ],
  pro: [
    '5 websites',
    '1 post per site · every 2 days',
    '⚡ 1st post: immediate · per site',
    '📅 2nd post: day 4 · then every 2 days',
    'SEO metadata + image prompts',
    'Real Google keyword research',
    '📊 Site Audit — tech issues + E-E-A-T analysis',
    '✍️ 2 manual generates/week per site',
    '🔜 Ranking tracker (coming soon)',
    'Priority email support',
  ],
  agency: [
    '10 websites',
    '1 post per site · every day',
    '⚡ 1st post: immediate · per site',
    '📅 2nd post: day 4 · then daily',
    'SEO metadata + image prompts',
    'Real Google keyword research',
    '📊 Site Audit with Core Web Vitals',
    '✍️ 2 manual generates/week per site',
    '🔜 Ranking tracker (coming soon)',
    'Priority email support',
  ],
}

const HIGHLIGHT = 'growth'

export default function PricingPage() {
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState(null)
  const [currentSub, setCurrentSub] = useState(null)
  const [currency, setCurrency] = useState('INR')
  const [usdEnabled, setUsdEnabled] = useState(false)

  useEffect(() => { loadPlans(); loadCurrentSub(); }, [])

  const loadPlans = async () => {
    setLoading(true)
    try {
      const res = await API.get('/payments/plans')
      // Deduplicate by name (safety net in case DB has INR+USD rows)
      const seen = new Set()
      const unique = (res.data.plans || []).filter(p => {
        const key = p.name.toLowerCase()
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      const sorted = unique.sort((a, b) => {
        const ai = PLAN_ORDER.indexOf(a.name.toLowerCase())
        const bi = PLAN_ORDER.indexOf(b.name.toLowerCase())
        return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi)
      })
      setPlans(sorted)
      if (res.data.usd_enabled) setUsdEnabled(true)
    } catch (err) {
      toast.error('Failed to load plans')
    } finally {
      setLoading(false)
    }
  }

  const loadCurrentSub = async () => {
    try {
      const res = await API.get('/auth/me')
      setCurrentSub(res.data.subscription)
    } catch {}
  }

  const formatAmount = (plan) => {
    if (plan.amount === 0) return 'Free'
    const pct = Number(plan.offer_pct || 0)
    if (currency === 'USD' && usdEnabled && plan.amount_usd) {
      // Round to nearest cent
      const finalCents = pct > 0 ? Math.round(plan.amount_usd * (1 - pct / 100) / 100) * 100 : plan.amount_usd
      return `$${(finalCents / 100).toLocaleString('en-US')}`
    }
    // Round to nearest rupee (round paise, then divide — avoids ₹11,999.2 decimals)
    const finalPaise = pct > 0 ? Math.round(plan.amount * (1 - pct / 100) / 100) * 100 : plan.amount
    return `₹${(finalPaise / 100).toLocaleString('en-IN')}`
  }

  const getOriginalAmount = (plan) => {
    if (!plan.offer_pct || Number(plan.offer_pct) === 0) return null
    if (currency === 'USD' && usdEnabled && plan.amount_usd) {
      return `$${(plan.amount_usd / 100).toLocaleString('en-US')}`
    }
    return `₹${(plan.amount / 100).toLocaleString('en-IN')}`
  }

  const handleSubscribe = async (plan) => {
    if (plan.amount === 0) return
    setProcessing(plan.id)
    try {
      const res = await API.post('/payments/create-order', {
        plan_id: plan.id,
        currency: usdEnabled ? currency : 'INR',
      })
      const { subscription_id, razorpay_key } = res.data

      const options = {
        key: razorpay_key,
        subscription_id,
        name: 'BlogCadence',
        description: `${plan.name} Plan — ${formatAmount(plan)}/month`,
        handler: async (response) => {
          try {
            await API.post('/payments/verify', {
              razorpay_subscription_id: response.razorpay_subscription_id,
              razorpay_payment_id:      response.razorpay_payment_id,
              razorpay_signature:       response.razorpay_signature,
              plan_id: plan.id,
              currency: usdEnabled ? currency : 'INR',
            })
            toast.success(`🎉 Upgraded to ${plan.name}!`)
            loadCurrentSub()
            loadPlans()
          } catch (err) {
            const msg = err.response?.data?.error || 'Payment verification failed. Please contact support.'
            toast.error(msg)
          }
        },
        prefill: {},
        theme: { color: '#2563EB' },
        modal: { confirm_close: true }
      }

      if (!window.Razorpay) {
        toast.error('Razorpay not loaded. Please refresh the page.')
        return
      }
      const rzp = new window.Razorpay(options)
      rzp.on('payment.failed', () => toast.error('Payment failed. Please try again.'))
      rzp.open()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to initiate payment')
    } finally {
      setProcessing(null)
    }
  }

  // A cancelled/expired subscription is NOT a current plan —
  // user must be able to resubscribe to any plan including their previous one
  const isCancelledOrExpired = currentSub?.pending_cancellation ||
    currentSub?.status === 'cancelled' ||
    currentSub?.status === 'expired'

  const isCurrentPlan = (plan) =>
    !isCancelledOrExpired &&
    currentSub &&
    currentSub.status === 'active' &&
    (currentSub.plan_id === plan.id ||
      currentSub.plan?.toLowerCase() === plan.name?.toLowerCase())

  return (
    <DashboardLayout>
      <SEO
        title="Pricing — BlogCadence AI SEO Content Plans"
        description="Simple monthly plans for automated SEO blog content. From 1 website to 10, weekly to daily delivery. Start with a free trial — no credit card required."
        canonical="https://blogcadence.com/pricing"
      />
      <div className="max-w-6xl mx-auto space-y-8">

        {/* Header */}
        <div className="text-center">
          <h1 className="text-3xl font-extrabold text-gray-900 mb-3">Choose Your Plan</h1>
          <p className="text-gray-500 max-w-xl mx-auto">Scale your content production. Add more websites, post more frequently, and dominate your niche.</p>
        </div>

        {/* Payment method / currency toggle */}
        <div className="flex justify-center">
          {usdEnabled ? (
            <div className="inline-flex bg-gray-100 border border-gray-200 rounded-xl p-1 gap-1">
              {[['INR','🇮🇳  INR · Razorpay'],['USD','🌍  USD · Razorpay']].map(([c,l]) => (
                <button
                  key={c}
                  onClick={() => setCurrency(c)}
                  className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all ${
                    currency === c
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 bg-blue-50 border border-blue-200 text-blue-700 px-5 py-2.5 rounded-full text-sm font-medium">
              <Shield size={15} />
              Payments via Razorpay · UPI · Cards · Net Banking · Wallets
            </div>
          )}
        </div>

        {/* Delivery Schedule — clear visual timeline */}
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-6 mb-2">
          <div className="text-center mb-5">
            <span className="text-xs font-bold uppercase tracking-widest text-blue-600">Content Delivery Schedule</span>
            <h3 className="text-lg font-bold text-gray-900 mt-1">When will posts arrive in your inbox?</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
            <div className="bg-white rounded-xl p-4 border border-blue-100 text-center">
              <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-2">
                <span className="text-lg">⚡</span>
              </div>
              <div className="font-bold text-gray-900 text-sm">1st Post</div>
              <div className="text-emerald-600 font-semibold text-sm mt-0.5">Within 60 minutes</div>
              <div className="text-xs text-gray-400 mt-1">Right after you add your website — any plan</div>
            </div>
            <div className="bg-white rounded-xl p-4 border border-blue-100 text-center">
              <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-2">
                <span className="text-lg">📅</span>
              </div>
              <div className="font-bold text-gray-900 text-sm">2nd Post</div>
              <div className="text-blue-600 font-semibold text-sm mt-0.5">3 days later</div>
              <div className="text-xs text-gray-400 mt-1">Always — so you see results fast on any plan</div>
            </div>
            <div className="bg-white rounded-xl p-4 border border-blue-100 text-center">
              <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-2">
                <span className="text-lg">🔄</span>
              </div>
              <div className="font-bold text-gray-900 text-sm">All Future Posts</div>
              <div className="text-purple-600 font-semibold text-sm mt-0.5">Your plan's cadence</div>
              <div className="text-xs text-gray-400 mt-1">Automatic — no action needed from you</div>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { plan:'Starter',  cadence:'Weekly',        icon:'📆', color:'bg-gray-50  border-gray-200  text-gray-700' },
              { plan:'Growth',   cadence:'Every 3 days',  icon:'📬', color:'bg-blue-50  border-blue-200  text-blue-700' },
              { plan:'Pro',      cadence:'Every 2 days',  icon:'🚀', color:'bg-indigo-50 border-indigo-200 text-indigo-700' },
              { plan:'Agency',   cadence:'Daily',         icon:'⚡', color:'bg-purple-50 border-purple-200 text-purple-700' },
            ].map(({ plan, cadence, icon, color }) => (
              <div key={plan} className={`rounded-xl p-3 border text-center ${color}`}>
                <div className="text-lg mb-1">{icon}</div>
                <div className="font-bold text-sm">{plan}</div>
                <div className="text-xs font-medium opacity-80 mt-0.5">{cadence}</div>
              </div>
            ))}
          </div>
        </div>


        {/* Trial notice */}
        {currentSub?.plan?.toLowerCase() === 'trial' && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-5 py-3 flex items-center gap-3">
            <span className="text-emerald-600 text-lg">🎉</span>
            <div>
              <span className="font-semibold text-emerald-800">Your 7-day free trial is active.</span>
              <span className="text-emerald-600 text-sm ml-2">Upgrade anytime to unlock more sites and frequencies.</span>
            </div>
          </div>
        )}
        {/* Plans */}
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-start">
            {plans.filter(p => p.name.toLowerCase() !== 'trial').map((plan) => {
              const planKey = plan.name.toLowerCase()
              const isHot = planKey === HIGHLIGHT
              const isCurrent = isCurrentPlan(plan)
              const features = FEATURES[planKey] || []

              return (
                <div key={plan.id} className={`relative rounded-2xl border-2 p-5 flex flex-col transition-all ${
                  isHot
                    ? 'border-blue-600 bg-blue-600 text-white shadow-2xl shadow-blue-600/30 scale-105'
                    : 'border-gray-200 bg-white hover:border-blue-300'
                }`}>
                  {isHot && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-amber-400 text-amber-900 text-xs font-black px-4 py-1 rounded-full whitespace-nowrap">
                      MOST POPULAR
                    </div>
                  )}
                  {isCurrent && (
                    <div className="absolute -top-3.5 right-4 bg-green-500 text-white text-xs font-black px-3 py-1 rounded-full">
                      CURRENT
                    </div>
                  )}
                  {!isCurrent && plan.offer_label && Number(plan.offer_pct) > 0 && (
                    <div className={`absolute -top-3.5 ${isHot ? 'left-4' : 'right-4'} bg-rose-500 text-white text-xs font-black px-3 py-1 rounded-full whitespace-nowrap`}>
                      {plan.offer_label}
                    </div>
                  )}

                  <div className={`text-xs font-black uppercase tracking-widest mb-3 ${isHot ? 'text-blue-200' : 'text-gray-500'}`}>
                    {plan.name}
                  </div>
                  <div className="mb-4">
                    <span className={`text-3xl font-black ${isHot ? 'text-white' : 'text-gray-900'}`}>
                      {formatAmount(plan)}
                    </span>
                    {plan.amount > 0 && (
                      <span className={`text-sm ml-1 ${isHot ? 'text-blue-200' : 'text-gray-400'}`}>/mo</span>
                    )}
                    {plan.amount === 0 && (
                      <div className={`text-xs mt-1 ${isHot ? 'text-blue-200' : 'text-gray-400'}`}>7 days free</div>
                    )}
                    {getOriginalAmount(plan) && (
                      <div className="flex items-center gap-2 mt-1">
                        <span className={`text-sm line-through ${isHot ? 'text-blue-300' : 'text-gray-400'}`}>
                          {getOriginalAmount(plan)}
                        </span>
                        <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${isHot ? 'bg-white/20 text-white' : 'bg-rose-100 text-rose-600'}`}>
                          {Math.round(Number(plan.offer_pct))}% off
                        </span>
                      </div>
                    )}
                  </div>

                  <div className={`grid grid-cols-2 gap-2 mb-4 p-3 rounded-xl text-xs ${isHot ? 'bg-white/10' : 'bg-gray-50'}`}>
                    <div className="flex items-center gap-1.5">
                      <Globe size={12} className={isHot ? 'text-blue-200' : 'text-blue-600'} />
                      <span className={isHot ? 'text-blue-100' : 'text-gray-600'}>{plan.website_limit} site{plan.website_limit > 1 ? 's' : ''}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <FileText size={12} className={isHot ? 'text-blue-200' : 'text-blue-600'} />
                      <span className={isHot ? 'text-blue-100' : 'text-gray-600'}>
                        {planKey === 'starter' ? 'Weekly' : planKey === 'growth' ? 'Every 3 days' : planKey === 'pro' ? 'Every 2 days' : planKey === 'agency' ? 'Daily' : 'Every 3 days'}
                      </span>
                    </div>
                  </div>

                  <ul className="space-y-2 mb-6 flex-1">
                    {features.map((f, i) => (
                      <li key={i} className={`flex items-start gap-2 text-xs ${isHot ? 'text-blue-100' : 'text-gray-600'}`}>
                        <Check size={13} className={`flex-shrink-0 mt-0.5 ${isHot ? 'text-green-300' : 'text-green-500'}`} />
                        {f}
                      </li>
                    ))}
                  </ul>

                  {isCurrent ? (
                    <div className={`w-full py-2.5 rounded-xl text-sm font-bold text-center ${isHot ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'}`}>
                      {plan.amount === 0 ? 'Trial Active' : 'Current Plan ✓'}
                    </div>
                  ) : plan.amount === 0 ? (
                    <div className={`w-full py-2.5 rounded-xl text-sm font-bold text-center bg-gray-100 text-gray-400`}>
                      Trial Used
                    </div>
                  ) : (
                    <button
                      onClick={() => handleSubscribe(plan)}
                      disabled={processing === plan.id}
                      className={`w-full py-2.5 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
                        isHot ? 'bg-white text-blue-600 hover:bg-blue-50' : 'bg-blue-600 text-white hover:bg-blue-700'
                      } disabled:opacity-60`}
                    >
                      {processing === plan.id ? (
                        <><div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin"/>Processing...</>
                      ) : isCancelledOrExpired ? (
                        <><Zap size={14}/>Resubscribe</>
                      ) : (
                        <><Zap size={14}/>Upgrade</>
                      )}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {/* FAQ */}
        <div className="bg-white border border-gray-200 rounded-2xl p-8">
          <h3 className="font-extrabold text-gray-900 text-lg mb-6">Common Questions</h3>
          <div className="grid md:grid-cols-2 gap-6">
            {[
              ['What payment methods are accepted?', 'UPI, Credit/Debit Cards, Net Banking, and all major wallets via Razorpay. INR and USD both supported.'],
              ['Can I upgrade mid-cycle?', 'Yes. You\'ll be billed pro-rata and immediately get access to the new plan limits.'],
              ['What if I exceed my website limit?', 'You\'ll be prompted to upgrade. Existing sites keep generating — you just can\'t add new ones.'],
              ['Can I cancel anytime?', 'Yes. Cancellation takes effect at end of your billing period. Full access until then.'],
              ['How does posting frequency work?', 'Your plan sets the cadence for all your websites. Every website gets 1 post per delivery — your plan controls how often that happens (daily, every 2 days, every 3 days, or weekly).'],
            ].map(([q, a]) => (
              <div key={q}>
                <div className="font-bold text-gray-900 text-sm mb-1">{q}</div>
                <div className="text-gray-500 text-sm leading-relaxed">{a}</div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </DashboardLayout>
  )
}
