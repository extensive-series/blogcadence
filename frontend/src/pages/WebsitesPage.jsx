import React, { useState, useEffect } from 'react'
import SEO from '../components/SEO'
import DashboardLayout from '../components/DashboardLayout'
import { API, useAuth } from '../context/AuthContext'
import { Plus, Globe, Trash2, ExternalLink, X, Check, Edit2, ChevronDown, Lock, AlertCircle, Zap, BarChart2, RefreshCw } from 'lucide-react'
import AuditModal from '../components/AuditModal'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'

const TONES = ['professional','friendly','technical','educational','bold','conversational']

const INDUSTRIES = [
  'General',
  'Accounting & Bookkeeping',
  'Agriculture & Farming',
  'Architecture',
  'Automotive',
  'Beauty & Skincare',
  'Childcare & Parenting',
  'E-commerce & Retail',
  'Education & Training',
  'Events & Hospitality',
  'Fashion & Apparel',
  'Finance & Investment',
  'Fitness & Sports',
  'Food & Restaurant',
  'Health & Wellness',
  'Home Improvement & DIY',
  'HR & Recruitment',
  'Insurance',
  'Interior Design',
  'Legal Services',
  'Manufacturing & Industry',
  'Marketing & Advertising',
  'Non-profit & Charity',
  'Pet Care & Veterinary',
  'Photography & Videography',
  'Real Estate & Property',
  'SaaS & Software',
  'Technology & IT',
  'Travel & Tourism',
]

function getIndustryHint(industry) {
  const hints = {
    'Real Estate & Property':    'AI researches local property market trends, mortgage rates, neighbourhood guides, and buying vs renting analysis — all tailored to your specific location.',
    'Insurance':                 'Posts cover local insurance regulations, claim process guides, coverage comparisons, and life-stage planning content for your market.',
    'Marketing & Advertising':   'Content targets Google algorithm updates, platform ad trends, ROI frameworks, and campaign case studies with real data.',
    'Fashion & Apparel':         'AI tracks seasonal collections, sustainable fashion trends, occasion styling guides, and care content for your audience.',
    'Technology & IT':           'Posts cover product launches, AI developments, how-to guides, and comparisons that rank well in search.',
    'Health & Wellness':         'E-E-A-T focused content citing WHO and local health authorities, seasonal topics, and prevention guides with proper disclaimers.',
    'Finance & Investment':      'Investment guides, tax planning strategies, and market analysis with appropriate financial advice disclaimers for your country.',
    'Education & Training':      'Career explainers, study guides, certification reviews, and skill development content relevant to your region.',
    'Travel & Tourism':          'Destination guides, visa requirement updates, budget travel tips with real costs, and local culture content.',
    'Food & Restaurant':         'Recipe content, cuisine explainers, ingredient guides, and restaurant content optimised for search.',
    'Legal Services':            'Know-your-rights guides and legal process explainers with proper jurisdiction-specific disclaimers.',
    'E-commerce & Retail':       'Buying guides, product comparisons, deal strategies, and trend roundups that drive purchase intent.',
    'SaaS & Software':           'Feature comparisons, onboarding guides, integration tutorials, and ROI frameworks for software buyers.',
    'Automotive':                'Car buying guides, model comparisons, maintenance tips, and EV vs petrol analysis for your local market.',
    'Beauty & Skincare':         'Skincare routines, ingredient explainers, product reviews, and beauty trend content backed by dermatology sources.',
    'Fitness & Sports':          'Workout plans, technique guides, nutrition content, and equipment reviews citing sports science.',
    'Home Improvement & DIY':    'Step-by-step project guides, tool reviews, renovation cost estimates, and seasonal maintenance checklists.',
    'Photography & Videography': 'Gear reviews, shooting technique guides, editing tutorials, and business-of-photography content.',
    'Pet Care & Veterinary':     'Breed guides, health and nutrition advice, training techniques, and product reviews with vet-source citations.',
    'Interior Design':           'Style guides by room, furniture buying guides, colour scheme advice, and trending design analysis.',
    'HR & Recruitment':          'Interview prep guides, CV tips, salary negotiation content, and hiring process explainers for your local market.',
    'Accounting & Bookkeeping':  'Bookkeeping basics, tax filing guides, software comparisons, and compliance checklists with local tax authority references.',
    'Events & Hospitality':      'Event planning checklists, venue guides, vendor comparisons, and event marketing strategies.',
    'Non-profit & Charity':      'Fundraising strategy guides, donor retention tips, grant writing advice, and volunteer management content.',
    'Agriculture & Farming':     'Crop cultivation guides, pest management, modern farming techniques, and agri-business content for your region.',
    'Architecture':              'Design style explainers, sustainable building guides, material comparisons, and planning permission content.',
    'Childcare & Parenting':     'Child development guides, age-appropriate activity ideas, nutrition tips, and safety content backed by paediatric sources.',
    'Manufacturing & Industry':  'Process optimisation guides, equipment comparisons, industry trend analysis, and compliance content.',
  }
  return hints[industry] || `AI researches ${industry} trends, incorporates current news hooks, and avoids topic repetition — all tailored to your location and audience.`
}

// ── Website Form ───────────────────────────────────────────────
// NO frequency selector — determined entirely by plan
function WebsiteForm({ initial, onSubmit, onCancel, loading, submitLabel }) {
  const isEdit = !!initial?.id
  const [form, setForm] = useState(initial || {
    url:'', name:'', industry:'General',
    target_audience:'', business_location:'', owns_website: false,
    brand_tone:'professional', delivery_email:'',
    keyword_seeds: ''
  })
  const set = (k, v) => setForm(f => ({...f, [k]: v}))

  return (
    <form onSubmit={e => { e.preventDefault(); onSubmit(form) }} className="space-y-5">
      {/* URL — add only */}
      {!isEdit && (
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1.5">
            Website URL <span className="text-red-500">*</span>
          </label>
          <input
            className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            type="url" placeholder="https://yoursite.com" required
            value={form.url} onChange={e => set('url', e.target.value)}
          />
          <p className="text-xs text-gray-400 mt-1">We'll crawl and analyze your site automatically in the background</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1.5">Site Name</label>
          <input
            className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="My Business" value={form.name}
            onChange={e => set('name', e.target.value)}
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1.5">Business Location</label>
          <input
            className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Jaipur, India" value={form.business_location}
            onChange={e => set('business_location', e.target.value)}
          />
        </div>
      </div>

      {/* Industry */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">
          Industry <span className="text-red-500">*</span>
          <span className="ml-2 text-xs font-normal text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
            Improves content relevance
          </span>
        </label>
        <div className="relative">
          <select
            className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none bg-white pr-10"
            value={form.industry} onChange={e => set('industry', e.target.value)} required
          >
            {INDUSTRIES.map(i => <option key={i} value={i}>{i}</option>)}
          </select>
          <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"/>
        </div>
      </div>

      {/* Tone */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">Brand Tone</label>
        <select
          className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          value={form.brand_tone} onChange={e => set('brand_tone', e.target.value)}
        >
          {TONES.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase()+t.slice(1)}</option>)}
        </select>
      </div>

      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">Target Audience</label>
        <textarea
          className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          rows={2}
          placeholder="e.g. First-time home buyers in Jaipur looking for flats under ₹50 lakhs"
          value={form.target_audience} onChange={e => set('target_audience', e.target.value)}
        />
      </div>

      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">
          Seed Keywords
          <span className="ml-2 text-xs font-normal text-green-600 bg-green-50 px-2 py-0.5 rounded-full">
            Improves rankings
          </span>
        </label>
        <input
          className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="e.g. plumber pune, pipe repair kothrud, emergency plumber"
          value={form.keyword_seeds} onChange={e => set('keyword_seeds', e.target.value)}
        />
        <p className="text-xs text-gray-400 mt-1">Keywords you want to rank for, separated by commas. Optional but recommended.</p>
      </div>

      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">Content Delivery Email</label>
        <input
          className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          type="email" placeholder="Leave blank to use your account email"
          value={form.delivery_email} onChange={e => set('delivery_email', e.target.value)}
        />
        <p className="text-xs text-gray-400 mt-1">Blog posts will be delivered here automatically on your plan schedule</p>
      </div>

      {/* Industry insight */}
      {form.industry && form.industry !== 'General' && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5">
          <div className="text-xs font-semibold text-blue-700 mb-1 flex items-center gap-1.5">
            <Zap size={11}/> {form.industry} content strategy
          </div>
          <p className="text-xs text-blue-600 leading-relaxed">{getIndustryHint(form.industry)}</p>
        </div>
      )}

      {/* Ownership declaration — full width above buttons */}
      {!isEdit && (
        <div className={`rounded-xl border-2 p-4 transition-colors ${form.owns_website ? 'border-green-300 bg-green-50' : 'border-amber-200 bg-amber-50'}`}>
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={form.owns_website || false}
              onChange={e => set('owns_website', e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-green-600 flex-shrink-0"
            />
            <div>
              <div className="text-sm font-semibold text-gray-800">
                I own or have permission to use this website ✱
              </div>
              <div className="text-xs text-gray-500 mt-1 leading-relaxed">
                By checking this, you confirm you are the owner or authorised representative of this website.
                Generating content for websites you don't own may violate third-party rights and our{' '}
                <a href="/terms" target="_blank" className="text-blue-600 underline">Terms of Service</a>.
                Misuse may result in account suspension.
              </div>
            </div>
          </label>
        </div>
      )}

      {/* Cancel + Submit — full width row below checkbox */}
      <div className="flex gap-3 pt-1">
        <button type="button" onClick={onCancel}
          className="flex-1 border border-gray-300 text-gray-700 py-2.5 rounded-xl text-sm font-semibold hover:bg-gray-50 transition-all">
          Cancel
        </button>
        <button type="submit" disabled={loading || (!isEdit && !form.owns_website)}
          className="flex-1 bg-blue-600 text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 flex items-center justify-center gap-2 transition-all">
          {loading
            ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"/>{submitLabel||'Saving...'}</>
            : <><Check size={15}/>{submitLabel||'Save'}</>
          }
        </button>
      </div>
    </form>
  )
}

// ── Modals ─────────────────────────────────────────────────────
function AddWebsiteModal({ websiteLimit, currentCount, onClose, onAdded }) {
  const [loading, setLoading] = useState(false)
  const atLimit = currentCount >= websiteLimit

  const submit = async (form) => {
    // Frontend validation
    if (!form.owns_website) { toast.error('Please confirm you own or have permission to use this website'); return }
    let url = (form.url || '').trim()
    if (!url) { toast.error('Please enter a website URL'); return }
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url
    try {
      const p = new URL(url)
      if (!p.hostname.includes('.')) throw new Error()
    } catch { toast.error('Please enter a valid URL — e.g. https://yoursite.com'); return }
    form = { ...form, url }

    setLoading(true)
    try {
      const res = await API.post('/websites', form)
      toast.success('Website added! Our AI will start analyzing it shortly.')
      onAdded(res.data.website, res.data.plan_limits)
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to add website')
    } finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[92vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-100 flex items-center justify-between sticky top-0 bg-white z-10">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Add New Website</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {currentCount} of {websiteLimit} website{websiteLimit > 1 ? 's' : ''} used on your plan
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1"><X size={20}/></button>
        </div>
        {atLimit ? (
          <div className="p-10 text-center">
            <div className="w-14 h-14 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Lock size={24} className="text-amber-600"/>
            </div>
            <h3 className="font-bold text-gray-900 mb-2">Website Limit Reached</h3>
            <p className="text-gray-500 text-sm mb-5">
              Your plan allows {websiteLimit} website{websiteLimit > 1 ? 's' : ''}. Upgrade to add more.
            </p>
            <Link to="/pricing" onClick={onClose}
              className="inline-flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-all">
              <Zap size={14}/> Upgrade Plan
            </Link>
          </div>
        ) : (
          <div className="p-6">
            <WebsiteForm onSubmit={submit} onCancel={onClose} loading={loading} submitLabel="Add Website"/>
          </div>
        )}
      </div>
    </div>
  )
}

function EditWebsiteModal({ website, onClose, onUpdated }) {
  const [loading, setLoading]   = useState(false)
  const [lockLoading, setLockLoading] = useState(false)
  const [tab, setTab]           = useState('settings')
  const [profile, setProfile]   = useState({
    // description: manually set field OR fall back to meta_description from crawler
    description:  website.analysis_data?.description
                  || website.analysis_data?.meta_description
                  || '',
    // services: array from crawler
    services:     (website.analysis_data?.services || []).join(', '),
    // keywords: crawler stores as 'existing_keywords', manually edited as 'keywords'
    keywords:     (website.analysis_data?.keywords
                  || website.analysis_data?.existing_keywords
                  || []).join(', '),
  })
  const [locked, setLocked] = useState(website.analysis_locked || false)

  // Profile completeness score
  const completeness = (() => {
    let score = 0
    if (website.name)                                          score++
    if (website.industry && website.industry !== 'General')    score++
    if (website.target_audience)                               score++
    if (website.business_location)                             score++
    if (website.keyword_seeds)                                 score++
    // description resolves from manual edit OR meta_description from crawler
    const resolvedDesc = profile.description
      || website.analysis_data?.meta_description
      || ''
    if (resolvedDesc)                                          score++
    if (profile.services)                                      score++
    return Math.round((score / 7) * 100)
  })()

  const submit = async (form) => {
    setLoading(true)
    try {
      const res = await API.put(`/websites/${website.id}`, form)
      toast.success('Website updated!')
      onUpdated(res.data.website)
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update')
    } finally { setLoading(false) }
  }

  const saveProfile = async () => {
    setLoading(true)
    try {
      const res = await API.put(`/websites/${website.id}`, {
        // keep existing settings unchanged
        name: website.name,
        industry: website.industry,
        target_audience: website.target_audience,
        business_location: website.business_location,
        brand_tone: website.brand_tone,
        delivery_email: website.delivery_email,
        keyword_seeds: website.keyword_seeds,
        // analysis edits
        analysis_description: profile.description,
        analysis_services:    profile.services,
        analysis_keywords:    profile.keywords,
      })
      toast.success('Profile saved and locked — future posts will use your verified data.')
      setLocked(true)
      onUpdated(res.data.website)
    } catch(err) {
      toast.error(err.response?.data?.error || 'Failed to save profile')
    } finally { setLoading(false) }
  }

  const toggleLock = async () => {
    setLockLoading(true)
    try {
      await API.put(`/websites/${website.id}/lock`, { locked: !locked })
      setLocked(!locked)
      toast.success(locked ? 'Analysis unlocked — auto-crawl re-enabled' : 'Analysis locked — your manual profile is protected')
    } catch(err) {
      toast.error('Failed to update lock status')
    } finally { setLockLoading(false) }
  }

  const completenessColor = completeness >= 80 ? 'bg-green-500' : completeness >= 50 ? 'bg-amber-500' : 'bg-red-400'

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="p-5 border-b border-gray-100 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Edit Website</h2>
            <p className="text-xs text-gray-400 truncate max-w-xs mt-0.5">{website.url}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1"><X size={20}/></button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-100 shrink-0">
          {[
            { id: 'settings', label: 'Settings' },
            { id: 'profile',  label: 'Website Profile' },
          ].map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`px-5 py-3 text-sm font-semibold border-b-2 transition-colors ${
                tab === t.id
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}>
              {t.label}
              {t.id === 'profile' && (
                <span className={`ml-1.5 text-xs px-1.5 py-0.5 rounded-full font-bold ${
                  completeness >= 80 ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                }`}>{completeness}%</span>
              )}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="overflow-y-auto flex-1">
          {tab === 'settings' && (
            <div className="p-6">
              <WebsiteForm
                initial={{
                  id: website.id, name: website.name, industry: website.industry||'General',
                  target_audience: website.target_audience||'',
                  business_location: website.business_location||'',
                  brand_tone: website.brand_tone||'professional',
                  delivery_email: website.delivery_email||'',
                  keyword_seeds: website.keyword_seeds||''
                }}
                onSubmit={submit} onCancel={onClose} loading={loading} submitLabel="Save Changes"
              />
            </div>
          )}

          {tab === 'profile' && (
            <div className="p-6 space-y-5">

              {/* Completeness bar */}
              <div className="bg-gray-50 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-semibold text-gray-700">Profile completeness</p>
                  <span className="text-sm font-bold text-gray-900">{completeness}%</span>
                </div>
                <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${completenessColor}`}
                    style={{ width: `${completeness}%` }} />
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  A complete profile means more relevant, specific blog posts.
                  Higher completeness = better content quality.
                </p>
              </div>

              {/* What is this */}
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                <p className="text-sm font-semibold text-blue-800 mb-1">What is Website Profile?</p>
                <p className="text-xs text-blue-700 leading-relaxed">
                  Before writing each post, our AI reads this profile to understand your business.
                  The description and services directly control what topics are written about.
                  If your posts feel generic, edit these fields — one update improves every future post.
                </p>
              </div>

              {/* Lock status */}
              <div className={`flex items-center justify-between p-3 rounded-xl border ${
                locked ? 'bg-green-50 border-green-200' : 'bg-amber-50 border-amber-200'
              }`}>
                <div>
                  <p className={`text-sm font-semibold ${locked ? 'text-green-800' : 'text-amber-800'}`}>
                    {locked ? '🔒 Profile locked — auto-crawl disabled' : '🔓 Profile unlocked — auto-crawl active'}
                  </p>
                  <p className={`text-xs mt-0.5 ${locked ? 'text-green-700' : 'text-amber-700'}`}>
                    {locked
                      ? 'Your manual edits are protected. Crawler will not overwrite this data.'
                      : 'Every 7 days the crawler may update this profile automatically.'}
                  </p>
                </div>
                <button onClick={toggleLock} disabled={lockLoading}
                  className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors ${
                    locked
                      ? 'bg-green-600 text-white hover:bg-green-700'
                      : 'bg-amber-600 text-white hover:bg-amber-700'
                  } disabled:opacity-50`}>
                  {lockLoading ? '...' : locked ? 'Unlock' : 'Lock'}
                </button>
              </div>

              {/* Business Description */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  Business Description
                  <span className="ml-1 text-xs text-gray-400 font-normal">— most important field</span>
                </label>
                <textarea rows={4}
                  value={profile.description}
                  onChange={e => setProfile(p => ({ ...p, description: e.target.value }))}
                  placeholder={
                    website.analysis_data?.meta_description
                      ? `Crawler found: "${website.analysis_data.meta_description}" — edit to make it more specific for better posts.`
                      : "Describe your business, location, services, and ideal customer. Be specific — e.g. 'A Jaipur-based interior design studio specialising in modern residential interiors for homeowners aged 30-50 with budgets above ₹10L.'"
                  }
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
                <p className="text-xs text-gray-400 mt-1">This is read by the AI before every post. The more specific you are, the better the output.</p>
              </div>

              {/* Services */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  Services / Products We Write About
                </label>
                <textarea rows={3}
                  value={profile.services}
                  onChange={e => setProfile(p => ({ ...p, services: e.target.value }))}
                  placeholder={
                    website.analysis_data?.services?.length
                      ? `Crawler found: ${website.analysis_data.services.slice(0,3).join(', ')} — edit or add more specific services`
                      : 'Comma-separated: Technical Support, Digital Marketing, Graphic Design, BlogCadence AI'
                  }
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
                <p className="text-xs text-gray-400 mt-1">These are the topics your blog posts will be written about. Add all services you want traffic for.</p>
              </div>

              {/* Keywords */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  Keywords Already on Your Site
                  <span className="ml-1 text-xs text-gray-400 font-normal">— we avoid repeating these</span>
                </label>
                <textarea rows={2}
                  value={profile.keywords}
                  onChange={e => setProfile(p => ({ ...p, keywords: e.target.value }))}
                  placeholder={
                    (website.analysis_data?.existing_keywords || []).length
                      ? `Crawler found: ${(website.analysis_data.existing_keywords || []).slice(0,4).join(', ')}`
                      : 'Comma-separated keywords already ranking on your site'
                  }
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>

              {/* Last crawled info */}
              {website.last_analyzed_at && (
                <p className="text-xs text-gray-400">
                  Last auto-analysed: {new Date(website.last_analyzed_at).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' })}
                  {website.analysis_data?.manually_edited && ' · ✏️ Manually edited'}
                </p>
              )}

              {/* Save */}
              <div className="flex gap-3 pt-2">
                <button onClick={saveProfile} disabled={loading}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl text-sm transition-colors disabled:opacity-50">
                  {loading ? 'Saving...' : 'Save Profile'}
                </button>
                <button onClick={onClose}
                  className="px-4 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50">
                  Cancel
                </button>
              </div>

            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const FREQ_LABEL = {
  daily:'Daily', '3x_week':'3× / week', 'twice_week':'Every 3 days',
  weekly:'Weekly', biweekly:'Bi-weekly', monthly:'Monthly'
}
const FREQ_COLOR = {
  daily:'bg-purple-100 text-purple-700', '3x_week':'bg-indigo-100 text-indigo-700',
  'twice_week':'bg-blue-100 text-blue-700', weekly:'bg-green-100 text-green-700',
  biweekly:'bg-teal-100 text-teal-700', monthly:'bg-gray-100 text-gray-600'
}

// ── Main Page ──────────────────────────────────────────────────
export default function WebsitesPage() {
  const { subscription } = useAuth()
  const [websites, setWebsites]   = useState([])
  const [planLimits, setPlanLimits] = useState(null)
  const [loading, setLoading]     = useState(true)
  const [showAdd, setShowAdd]     = useState(false)
  const [editSite, setEditSite]   = useState(null)
  const [auditSite, setAuditSite] = useState(null)
  const [weeklyUsage, setWeeklyUsage] = useState({}) // { websiteId: { used, remaining, can_generate, is_trial } }
  const [generating, setGenerating] = useState({})   // { websiteId: true/false }

  useEffect(() => {
    API.get('/websites')
      .then(res => {
        const sites = res.data.websites || []
        setWebsites(sites)
        setPlanLimits(res.data.plan_limits)
        // Always fetch fresh usage — never rely on stale state
        fetchWeeklyUsage(sites)
      })
      .catch(() => toast.error('Failed to load websites'))
      .finally(() => setLoading(false))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const canAudit     = ['growth', 'pro', 'agency'].includes((subscription?.plan || '').toLowerCase())
  const isPaidUser   = ['starter','growth','pro','agency'].includes((subscription?.plan || '').toLowerCase())

  // Fetch weekly usage for all websites on load
  const fetchWeeklyUsage = async (sites) => {
    if (!isPaidUser) return
    const results = {}
    await Promise.all((sites || []).map(async (w) => {
      try {
        const res = await API.get(`/content/generate-status/${w.id}`)
        results[w.id] = res.data
      } catch { results[w.id] = { used: 0, remaining: 2, can_generate: true, is_trial: false } }
    }))
    setWeeklyUsage(results)
  }

  const handleGenerate = async (websiteId, websiteName) => {
    const usage = weeklyUsage[websiteId] || {}
    if (usage.is_trial) {
      toast.error('Manual generation is available on paid plans only.')
      return
    }
    if (usage.used >= 2) {
      toast.error('You have reached your weekly content generation limit. You can generate only two contents per week. Please try again next week.', { duration: 5000 })
      return
    }
    setGenerating(prev => ({ ...prev, [websiteId]: true }))
    try {
      const res = await API.post('/content/generate', { website_id: websiteId })
      const remaining = res.data?.remaining_this_week ?? 0
      toast.success(
        `Generation started for ${websiteName}! You'll get an email when it's ready.${remaining === 0 ? ' (Weekly limit reached)' : ` ${remaining} generation${remaining === 1 ? '' : 's'} left this week.`}`,
        { duration: 5000 }
      )
      // Optimistic local update — server re-fetch happens in finally block
      setWeeklyUsage(prev => ({
        ...prev,
        [websiteId]: {
          ...(prev[websiteId] || {}),
          used: (prev[websiteId]?.used || 0) + 1,
          remaining: Math.max(0, (prev[websiteId]?.remaining || 2) - 1),
          can_generate: (prev[websiteId]?.remaining || 2) - 1 > 0
        }
      }))
    } catch (err) {
      const code = err.response?.data?.code
      const status = err.response?.status
      const msg  = err.response?.data?.error

      if (code === 'WEEKLY_LIMIT_REACHED') {
        const resetsOn = err.response?.data?.resets_on || 'next Monday'
        toast.error(`Weekly limit reached (2/2). Your allowance resets on ${resetsOn}.`, { duration: 6000 })
        setWeeklyUsage(prev => ({ ...prev, [websiteId]: { ...(prev[websiteId]||{}), used: 2, remaining: 0, can_generate: false } }))
      } else if (code === 'TRIAL_NOT_ALLOWED' || code === 'SUBSCRIPTION_REQUIRED') {
        toast.error('Manual generation is a paid feature. Upgrade your plan to use it.', { duration: 5000 })
      } else if (code === 'GENERATION_IN_PROGRESS') {
        toast('Generation already running for this site — check back in a few minutes.', { icon: '⏳', duration: 4000 })
      } else if (status === 404) {
        toast.error('Website not found. Try refreshing the page.')
      } else if (status >= 500 || !err.response) {
        toast.error('Something went wrong on our end. Please try again in a minute.', { duration: 5000 })
      } else {
        toast.error(msg || 'Could not start generation. Please try again.')
      }
    } finally {
      setGenerating(prev => ({ ...prev, [websiteId]: false }))
      // Re-fetch usage so UI reflects real server state
      fetchWeeklyUsage(websites)
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Remove this website? Generated content history will be preserved.')) return
    try {
      await API.delete(`/websites/${id}`)
      setWebsites(prev => prev.filter(w => w.id !== id))
      setPlanLimits(prev => prev ? {...prev, current_count: prev.current_count - 1, can_add_more: true} : prev)
      toast.success('Website removed')
    } catch { toast.error('Failed to remove website') }
  }

  const canAdd = !planLimits || planLimits.can_add_more
  const websiteLimit = planLimits?.website_limit || 1
  const currentCount = planLimits?.current_count ?? websites.length

  return (
    <>
      <SEO title="My Websites — BlogCadence" noIndex={true} />
      <DashboardLayout>
      <div className="max-w-5xl mx-auto space-y-5">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-gray-900">Websites</h1>
            <p className="text-gray-500 text-sm mt-1">
              Blog posts are delivered automatically to your inbox — no action needed
            </p>
          </div>
          <div className="flex items-center gap-3">
            {planLimits && (
              <span className="text-sm text-gray-500 bg-gray-100 px-3 py-1.5 rounded-xl font-medium">
                {currentCount} / {websiteLimit} sites
              </span>
            )}
            <button
              onClick={() => setShowAdd(true)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                canAdd
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              }`}
            >
              {canAdd ? <Plus size={15}/> : <Lock size={14}/>}
              {canAdd ? 'Add Website' : 'Limit Reached'}
            </button>
          </div>
        </div>

        {/* Limit warning */}
        {planLimits && !planLimits.can_add_more && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center gap-3">
            <AlertCircle size={16} className="text-amber-600 shrink-0"/>
            <p className="text-sm text-amber-800">
              <span className="font-semibold">Website limit reached.</span>
              {' '}Your {planLimits.plan} plan allows {websiteLimit} website{websiteLimit > 1 ? 's' : ''}.
            </p>
            <Link to="/pricing"
              className="ml-auto shrink-0 text-xs font-bold bg-amber-600 text-white px-3 py-1.5 rounded-lg hover:bg-amber-700 transition-all">
              Upgrade →
            </Link>
          </div>
        )}

        {/* How it works */}
        <div className="bg-blue-50 border border-blue-200 rounded-xl px-5 py-3.5 flex items-start gap-3">
          <Zap size={14} className="text-blue-600 mt-0.5 shrink-0"/>
          <p className="text-sm text-blue-700">
            <span className="font-semibold">Fully automated:</span> Our AI crawls your site, builds an SEO strategy, and delivers blog posts directly to your inbox on your plan's schedule. Everything runs automatically — just add your website and relax.
          </p>
        </div>

        {loading ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center">
            <div className="animate-spin w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full mx-auto"/>
          </div>
        ) : websites.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-16 text-center">
            <Globe size={48} className="text-gray-200 mx-auto mb-4"/>
            <h3 className="text-lg font-bold text-gray-900 mb-2">No websites yet</h3>
            <p className="text-gray-500 text-sm mb-6 max-w-sm mx-auto">
              Add your first website and our AI will analyze it, build an SEO content strategy, and start delivering posts automatically.
            </p>
            <button onClick={() => setShowAdd(true)}
              className="inline-flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-all">
              <Plus size={15}/> Add Your First Website
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {websites.map(w => (
              <div key={w.id} className="bg-white border border-gray-200 rounded-2xl p-6 hover:border-blue-200 transition-all">
                <div className="flex items-start gap-4">

                  {/* Icon */}
                  <div className="w-11 h-11 bg-blue-50 rounded-xl flex items-center justify-center shrink-0">
                    <Globe size={20} className="text-blue-600"/>
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <h3 className="font-bold text-gray-900">{w.name}</h3>
                      {w.industry && w.industry !== 'General' && (
                        <span className="text-xs bg-orange-50 text-orange-600 font-medium px-2 py-0.5 rounded-full border border-orange-200">
                          {w.industry}
                        </span>
                      )}
                      {w.post_frequency && (
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${FREQ_COLOR[w.post_frequency]||'bg-gray-100 text-gray-500'}`}>
                          {FREQ_LABEL[w.post_frequency]||w.post_frequency}
                        </span>
                      )}
                      {/* Crawl status badge */}
                      {w.crawl_status === 'blocked' ? (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                          🚫 Crawl blocked
                        </span>
                      ) : w.crawl_status === 'failed' ? (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                          ⚠️ Crawl failed
                        </span>
                      ) : w.last_analyzed_at ? (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-green-100 text-green-700">
                          ✓ Analyzed
                        </span>
                      ) : (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                          ⏳ Analyzing
                        </span>
                      )}
                    </div>

                    <a href={w.url} target="_blank" rel="noopener noreferrer"
                      className="text-sm text-blue-600 hover:underline flex items-center gap-1 mt-0.5">
                      {w.url} <ExternalLink size={11}/>
                    </a>

                    {/* Crawl error alert */}
                    {w.crawl_error && (
                      <div className="mt-2 flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                        <AlertCircle size={13} className="text-red-500 flex-shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs font-semibold text-red-700">Content generation paused</p>
                          <p className="text-xs text-red-600 mt-0.5 leading-relaxed">{w.crawl_error}</p>
                          {w.crawl_status === 'blocked' && (
                            <p className="text-xs text-red-500 mt-1">
                              Fix: add <code className="bg-red-100 px-1 rounded">User-agent: BlogCadence-Bot</code> and <code className="bg-red-100 px-1 rounded">Allow: /</code> to your robots.txt, then re-analyze.
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-3 mt-3 text-xs text-gray-500">
                      {w.business_location && <span>📍 {w.business_location}</span>}
                      {w.brand_tone && <span>🎨 {w.brand_tone}</span>}
                      {w.target_audience && (
                        <span className="truncate max-w-xs">👥 {w.target_audience}</span>
                      )}
                      <span className="text-blue-600 font-medium">
                        📝 {w.post_count || 0} posts delivered
                      </span>
                      {w.next_run_at && (
                        <span>⏰ Next delivery: {new Date(w.next_run_at).toLocaleDateString('en-IN', {day:'numeric',month:'short'})}</span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {/* Generate button — paid users only */}
                    {isPaidUser ? (() => {
                      const usage = weeklyUsage[w.id] || {}
                      const used  = usage.used || 0
                      const atLimit = used >= 2
                      const busy    = generating[w.id]
                      return (
                        <button
                          onClick={() => !atLimit && !busy && handleGenerate(w.id, w.name)}
                          disabled={atLimit || busy}
                          title={atLimit ? `Weekly limit reached (2/2) — resets Monday` : busy ? 'Generating your content...' : 'Generate a new blog post now'}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border ${
                            atLimit
                              ? 'bg-gray-50 text-gray-300 border-gray-200 cursor-not-allowed'
                              : busy
                              ? 'bg-blue-50 text-blue-400 border-blue-200 cursor-wait'
                              : 'bg-blue-50 text-blue-600 border-blue-200 hover:bg-blue-600 hover:text-white hover:border-blue-600'
                          }`}
                        >
                          {busy
                            ? <><RefreshCw size={12} className="animate-spin"/> Generating...</>
                            : <><Zap size={12}/> Generate <span className={`ml-0.5 ${atLimit ? 'text-gray-300' : 'text-blue-400'}`}>({used}/2)</span></>
                          }
                        </button>
                      )
                    })() : (
                      <button
                        onClick={() => toast('Manual generation is available on paid plans only', { icon: '🔒' })}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gray-50 text-gray-300 border border-gray-200 cursor-not-allowed"
                        title="Upgrade to a paid plan">
                        <Zap size={12}/> Generate
                      </button>
                    )}
                    {canAudit ? (
                      <button onClick={() => setAuditSite(w)}
                        className="p-2.5 text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded-xl transition-all"
                        title="View site audit">
                        <BarChart2 size={15}/>
                      </button>
                    ) : (
                      <button
                        onClick={() => toast('Site Audit is available on Growth, Pro & Agency plans', { icon: '🔒' })}
                        className="p-2.5 text-gray-200 rounded-xl cursor-not-allowed"
                        title="Upgrade to access Site Audit">
                        <BarChart2 size={15}/>
                      </button>
                    )}
                    <button onClick={() => setEditSite(w)}
                      className="p-2.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                      title="Edit website details">
                      <Edit2 size={15}/>
                    </button>
                    <button onClick={() => handleDelete(w.id)}
                      className="p-2.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                      title="Remove website">
                      <Trash2 size={15}/>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {showAdd && (
          <AddWebsiteModal
            websiteLimit={websiteLimit}
            currentCount={currentCount}
            onClose={() => setShowAdd(false)}
            onAdded={(w, limits) => {
              setWebsites(prev => [w, ...prev])
              if (limits) setPlanLimits(prev => ({...prev, current_count: limits.websites_used, can_add_more: limits.can_add_more}))
            }}
          />
        )}
        {auditSite && (
          <AuditModal
            website={auditSite}
            onClose={() => setAuditSite(null)}
          />
        )}
        {editSite && (
          <EditWebsiteModal
            website={editSite}
            onClose={() => setEditSite(null)}
            onUpdated={updated => setWebsites(prev => prev.map(w => w.id === updated.id ? updated : w))}
          />
        )}
      </div>
    </DashboardLayout>
    </>
  )
}
