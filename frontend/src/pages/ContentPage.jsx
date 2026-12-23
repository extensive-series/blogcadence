import React, { useState, useEffect, useCallback } from 'react'
import SEO from '../components/SEO'
import { Link, useParams, useNavigate } from 'react-router-dom'
import DashboardLayout from '../components/DashboardLayout'
import { API, useAuth } from '../context/AuthContext'
import { FileText, ArrowLeft, Copy, Check, Tag, Hash, TrendingUp, Filter, Globe, Calendar, List, Trash2, AlertCircle, RefreshCw } from 'lucide-react'
import toast from 'react-hot-toast'

// ── Content List Page ──────────────────────────────────────────
export function ContentPage() {
  const { subscription } = useAuth()
  const hasRankingTracker = ['pro', 'agency'].includes(subscription?.plan?.toLowerCase())

  const [websites,   setWebsites]   = useState([])
  const [websiteId,  setWebsiteId]  = useState('')
  const [days,       setDays]       = useState('')
  const [perPage,    setPerPage]    = useState(12)
  const [page,       setPage]       = useState(1)
  const [content,    setContent]    = useState([])
  const [total,      setTotal]      = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loading,    setLoading]    = useState(true)
  const [deletingId, setDeletingId] = useState(null)
  const [retryingId, setRetryingId]   = useState(null)

  const handleDelete = async (e, contentId) => {
    e.preventDefault()   // prevent Link navigation
    e.stopPropagation()
    if (!window.confirm('Delete this content? This cannot be undone.')) return
    setDeletingId(contentId)
    try {
      await API.delete(`/content/${contentId}`)
      toast.success('Content deleted')
      loadContent()
    } catch (err) {
      const msg = err.response?.data?.error
      toast.error(msg || 'Could not delete content. Please try again.')
    } finally {
      setDeletingId(null)
    }
  }

  const retryGenerate = async (e, postId, websiteId, websiteName) => {
    e.preventDefault()
    e.stopPropagation()
    if (!websiteId) return toast.error('Cannot retry — website not found')
    setRetryingId(postId)
    try {
      await API.delete(`/content/${postId}`)
      await API.post('/content/generate', { website_id: websiteId })
      toast.success(`Regeneration started for ${websiteName || 'your website'}! You\'ll get an email when it\'s ready.`, { duration: 5000 })
      setTimeout(() => loadContent(), 1000)
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to start generation. Please try from the Websites page.'
      toast.error(msg, { duration: 5000 })
      setRetryingId(null)
    }
  }

  // Load websites for dropdown
  useEffect(() => {
    API.get('/websites')
      .then(res => setWebsites(res.data.websites || []))
      .catch(() => {})
  }, [])

  const loadContent = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams({ page, limit: perPage })
    if (websiteId) params.set('website_id', websiteId)
    if (days)      params.set('days', days)
    API.get(`/content?${params}`)
      .then(res => {
        setContent(res.data.content || [])
        setTotal(res.data.total || 0)
        setTotalPages(res.data.totalPages || 1)
      })
      .catch(() => toast.error('Failed to load content'))
      .finally(() => setLoading(false))
  }, [page, perPage, websiteId, days])

  useEffect(() => { loadContent() }, [loadContent])

  // Reset page when filters change
  const changeFilter = (setter) => (val) => { setter(val); setPage(1) }

  const statusColors = {
    delivered:  'bg-green-100 text-green-700',
    generated:  'bg-blue-100 text-blue-700',
    generating: 'bg-amber-100 text-amber-700',
    failed:     'bg-red-100 text-red-700',
  }

  const hasFilters = websiteId || days || perPage !== 12

  return (
    <>
      <SEO title="Content — BlogCadence" noIndex={true} />
      <DashboardLayout>
      <div className="max-w-6xl mx-auto space-y-5">

        {/* Header */}
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900">Generated Content</h1>
          <p className="text-gray-500 text-sm mt-1">
            {total} post{total !== 1 ? 's' : ''} {hasFilters ? 'matching filters' : 'total'}
          </p>
        </div>

        {/* Filter bar */}
        <div className="bg-white border border-gray-200 rounded-xl px-5 py-4">
          <div className="flex items-center gap-2 mb-3">
            <Filter size={13} className="text-gray-400" />
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Filters</span>
          </div>
          <div className="flex flex-wrap gap-3 items-center">

            {/* Website */}
            <div className="flex items-center gap-2">
              <Globe size={14} className="text-gray-400 flex-shrink-0" />
              <select
                value={websiteId}
                onChange={e => changeFilter(setWebsiteId)(e.target.value)}
                className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="">All websites</option>
                {websites.map(w => (
                  <option key={w.id} value={w.id}>{w.name || w.url}</option>
                ))}
              </select>
            </div>

            {/* Date range */}
            <div className="flex items-center gap-2">
              <Calendar size={14} className="text-gray-400 flex-shrink-0" />
              <select
                value={days}
                onChange={e => changeFilter(setDays)(e.target.value)}
                className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="">All time</option>
                <option value="7">Last 7 days</option>
                <option value="15">Last 15 days</option>
                <option value="30">Last 30 days</option>
                <option value="60">Last 60 days</option>
                <option value="90">Last 90 days</option>
              </select>
            </div>

            {/* Per page */}
            <div className="flex items-center gap-2">
              <List size={14} className="text-gray-400 flex-shrink-0" />
              <select
                value={perPage}
                onChange={e => changeFilter(setPerPage)(Number(e.target.value))}
                className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value={10}>10 per page</option>
                <option value={20}>20 per page</option>
                <option value={50}>50 per page</option>
              </select>
            </div>

            {/* Clear */}
            {hasFilters && (
              <button
                onClick={() => { setWebsiteId(''); setDays(''); setPerPage(12); setPage(1) }}
                className="text-sm text-gray-500 hover:text-gray-800 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="card p-12 text-center">
            <div className="animate-spin w-8 h-8 border-2 border-brand-600 border-t-transparent rounded-full mx-auto" />
          </div>
        ) : content.length === 0 ? (
          <div className="card p-16 text-center">
            <FileText size={48} className="text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-gray-900 mb-2">No content found</h3>
            <p className="text-gray-500 text-sm mb-6">
              {hasFilters ? 'Try adjusting your filters.' : 'Add a website and your first post will be delivered soon.'}
            </p>
            {!hasFilters && <Link to="/websites" className="btn-primary mx-auto">Add a Website</Link>}
          </div>
        ) : (
          <>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {content.map(c => (
                <div key={c.id} className="relative group">
                  <Link to={c.status === 'failed' ? '#' : `/content/${c.id}`}
                    onClick={c.status === 'failed' ? e => e.preventDefault() : undefined}
                    className={`card p-5 transition-all block ${
                      c.status === 'failed'
                        ? 'border-red-200 bg-red-50 cursor-default'
                        : 'hover:shadow-md hover:border-brand-200 cursor-pointer'
                    }`}>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span className={`badge text-xs ${statusColors[c.status] || 'bg-gray-100 text-gray-600'}`}>
                          {c.status}
                        </span>
                        {hasRankingTracker && c.is_ranking && (
                          <span className="flex items-center gap-1 text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-semibold">
                            <TrendingUp size={10}/> Ranking
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-gray-400">
                        {new Date(c.created_at).toLocaleDateString('en-IN', { day:'numeric', month:'short' })}
                      </span>
                    </div>
                    <h3 className={`font-semibold text-sm leading-tight line-clamp-2 mb-2 transition-colors ${
                      c.status === 'failed' ? 'text-red-700' : 'text-gray-900 group-hover:text-brand-600'
                    }`}>
                      {c.status === 'failed'
                        ? (c.title || 'Generation failed')
                        : (c.title || 'Generating...')}
                    </h3>
                    {c.status === 'failed' ? (
                      <div className="flex flex-col gap-2 mb-2">
                        <div className="flex items-start gap-1.5">
                          <AlertCircle size={12} className="text-red-400 flex-shrink-0 mt-0.5" />
                          <p className="text-xs text-red-600 leading-snug">
                            {c.error_message || 'Generation did not complete. Please try regenerating.'}
                          </p>
                        </div>
                        <button
                          onClick={(e) => retryGenerate(e, c.id, c.website_id, c.website_name)}
                          disabled={retryingId === c.id}
                          className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-3 py-1.5 rounded-lg transition-all disabled:opacity-60 disabled:cursor-wait w-fit"
                        >
                          {retryingId === c.id ? (
                            <><div className="w-3 h-3 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />Retrying...</>
                          ) : (
                            <><RefreshCw size={11} />Regenerate now</>
                          )}
                        </button>
                      </div>
                    ) : c.primary_keyword ? (
                      <div className="flex items-center gap-1 mb-2">
                        <Hash size={11} className="text-gray-400" />
                        <span className="text-xs text-gray-500 truncate">{c.primary_keyword}</span>
                      </div>
                    ) : null}
                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
                      <span className="text-xs text-gray-400 truncate max-w-[60%]">{c.website_name || c.website_url}</span>
                      <span className="text-xs text-gray-400">{c.word_count ? `${c.word_count} words` : ''}</span>
                    </div>
                  </Link>
                  {/* Delete button — appears on hover */}
                  <button
                    onClick={(e) => handleDelete(e, c.id)}
                    disabled={deletingId === c.id}
                    title="Delete this content"
                    className={`absolute top-3 right-3 p-1.5 rounded-lg transition-all ${
                      c.status === 'failed'
                        ? 'text-red-400 hover:text-red-600 hover:bg-red-100 opacity-100'
                        : 'text-gray-300 hover:text-red-500 hover:bg-red-50 opacity-0 group-hover:opacity-100'
                    } ${deletingId === c.id ? 'opacity-100 cursor-wait' : ''}`}
                  >
                    {deletingId === c.id
                      ? <div className="w-3.5 h-3.5 border border-red-400 border-t-transparent rounded-full animate-spin" />
                      : <Trash2 size={14} />
                    }
                  </button>
                </div>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-500">
                  Showing {Math.min((page - 1) * perPage + 1, total)}–{Math.min(page * perPage, total)} of {total}
                </p>
                <div className="flex gap-2">
                  <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                    className="btn-secondary py-2 px-4 disabled:opacity-40">← Prev</button>
                  <span className="flex items-center px-3 text-sm text-gray-500">{page} / {totalPages}</span>
                  <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}
                    className="btn-secondary py-2 px-4 disabled:opacity-40">Next →</button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
    </>
  )
}

// ── Content Detail Page (unchanged) ───────────────────────────
export function ContentDetail() {
  const { id }   = useParams()
  const navigate = useNavigate()
  const [content, setContent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [copied,  setCopied]  = useState(null)

  useEffect(() => {
    API.get(`/content/${id}`)
      .then(res => setContent(res.data.content))
      .catch(() => { toast.error('Content not found'); navigate('/content') })
      .finally(() => setLoading(false))
  }, [id])

  const copy = (text, label) => {
    navigator.clipboard.writeText(text)
    setCopied(label)
    toast.success(`${label} copied!`)
    setTimeout(() => setCopied(null), 2000)
  }

  const CopyBtn = ({ value, label }) => (
    <button onClick={() => copy(value, label)}
      className="flex items-center gap-1 text-xs text-brand-600 hover:text-brand-700 font-medium py-1 px-2 hover:bg-blue-50 rounded transition-colors">
      {copied === label ? <Check size={12} /> : <Copy size={12} />}
      {copied === label ? 'Copied!' : 'Copy'}
    </button>
  )

  if (loading) return (
    <DashboardLayout>
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-2 border-brand-600 border-t-transparent rounded-full" />
      </div>
    </DashboardLayout>
  )

  return (
    <>
      <SEO title="Content Detail — BlogCadence" noIndex={true} />
      <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/content')} className="btn-ghost p-2">
            <ArrowLeft size={18} />
          </button>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className={`badge text-xs ${content?.status === 'delivered' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                {content?.status}
              </span>
              <span className="text-xs text-gray-500">Week {content?.week_number} · Post {content?.post_number}</span>
            </div>
            <h1 className="text-xl font-extrabold text-gray-900 leading-tight">{content?.title}</h1>
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="bg-gray-50 px-6 py-4 border-b border-gray-100">
            <h2 className="font-bold text-gray-900 flex items-center gap-2"><Tag size={16} /> SEO Metadata</h2>
          </div>
          <div className="divide-y divide-gray-100">
            {[
              { label: 'Meta Title',       value: content?.meta_title },
              { label: 'Meta Description', value: content?.meta_description },
              { label: 'URL Slug',         value: `/${content?.slug}`, mono: true },
              { label: 'Primary Keyword',  value: content?.primary_keyword },
            ].map(({ label, value, mono }) => value && (
              <div key={label} className="px-6 py-3 flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-0.5">{label}</div>
                  <div className={`text-sm text-gray-800 ${mono ? 'font-mono bg-gray-100 px-2 py-0.5 rounded' : ''}`}>{value}</div>
                </div>
                <CopyBtn value={value} label={label} />
              </div>
            ))}
            {content?.secondary_keywords?.length > 0 && (
              <div className="px-6 py-3">
                <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Secondary Keywords</div>
                <div className="flex flex-wrap gap-2">
                  {content.secondary_keywords.map(kw => (
                    <span key={kw} className="badge bg-blue-50 text-brand-700">{kw}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="bg-gray-50 px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="font-bold text-gray-900">Full Article ({content?.word_count || 0} words)</h2>
            <CopyBtn value={content?.content || ''} label="Article" />
          </div>
          <div className="p-6 prose prose-sm max-w-none text-gray-700 whitespace-pre-wrap leading-relaxed">
            {content?.content || 'Content still generating...'}
          </div>
        </div>

        {content?.image_prompt && (
          <div className="card overflow-hidden">
            <div className="bg-amber-50 px-6 py-4 border-b border-amber-100 flex items-center justify-between">
              <h2 className="font-bold text-amber-900">🎨 AI Image Generation Prompt</h2>
              <CopyBtn value={content.image_prompt} label="Image Prompt" />
            </div>
            <div className="p-6">
              <p className="text-sm text-amber-800 italic leading-relaxed">{content.image_prompt}</p>
              <p className="text-xs text-amber-600 mt-3">Use with Midjourney, DALL·E, or Stable Diffusion to generate a matching hero image.</p>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
    </>
  )
}

export default ContentPage
