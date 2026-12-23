import React, { useState, useEffect } from 'react'
import { API } from '../context/AuthContext'
import { X, AlertTriangle, AlertCircle, Info, TrendingUp, Search, Zap, RefreshCw, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react'
import toast from 'react-hot-toast'

function SeverityBadge({ severity }) {
  const map = {
    critical: 'bg-red-100 text-red-700 border-red-200',
    warning:  'bg-amber-100 text-amber-700 border-amber-200',
    info:     'bg-blue-100 text-blue-700 border-blue-200',
  }
  const icons = {
    critical: <AlertCircle size={11} className="shrink-0" />,
    warning:  <AlertTriangle size={11} className="shrink-0" />,
    info:     <Info size={11} className="shrink-0" />,
  }
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full border ${map[severity] || map.info}`}>
      {icons[severity] || icons.info}
      {severity}
    </span>
  )
}

function ScoreRing({ score, label, color = 'blue' }) {
  const colors = {
    blue:   { stroke: '#2563EB', bg: '#eff6ff', text: '#1d4ed8' },
    green:  { stroke: '#16a34a', bg: '#f0fdf4', text: '#15803d' },
    amber:  { stroke: '#d97706', bg: '#fffbeb', text: '#b45309' },
    red:    { stroke: '#dc2626', bg: '#fef2f2', text: '#b91c1c' },
  }
  const col     = colors[color] || colors.blue
  const radius  = 28
  const circ    = 2 * Math.PI * radius
  const filled  = circ * (score / 100)
  const scoreColor = score >= 75 ? 'green' : score >= 50 ? 'amber' : 'red'
  const c2 = colors[scoreColor]

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative w-16 h-16">
        <svg width="64" height="64" viewBox="0 0 64 64" className="-rotate-90">
          <circle cx="32" cy="32" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="6" />
          <circle cx="32" cy="32" r={radius} fill="none"
            stroke={c2.stroke} strokeWidth="6"
            strokeDasharray={`${filled} ${circ}`}
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-sm font-extrabold" style={{ color: c2.text }}>{score}</span>
        </div>
      </div>
      <span className="text-xs text-gray-500 font-medium text-center leading-tight">{label}</span>
    </div>
  )
}

function Section({ title, icon: Icon, iconColor = 'text-blue-600', iconBg = 'bg-blue-50', children, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between p-5 hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${iconBg}`}>
            <Icon size={16} className={iconColor} />
          </div>
          <h3 className="font-bold text-gray-900 text-sm">{title}</h3>
        </div>
        {open ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
      </button>
      {open && <div className="px-5 pb-5">{children}</div>}
    </div>
  )
}

export default function AuditModal({ website, onClose }) {
  const [audit, setAudit] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState(null)

  const loadAudit = async (refresh = false) => {
    if (refresh) setRefreshing(true)
    else setLoading(true)
    setError(null)
    try {
      const res = await API.get(`/websites/${website.id}/audit${refresh ? '?refresh=true' : ''}`)
      setAudit(res.data.audit)
      if (refresh) toast.success('Audit refreshed')
    } catch (err) {
      const code = err.response?.data?.code
      if (code === 'PLAN_REQUIRED') {
        setError('plan_required')
      } else {
        setError(err.response?.data?.error || 'Failed to load audit')
        toast.error('Failed to load audit')
      }
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => { loadAudit() }, [website.id])

  // Prevent background scroll
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])

  const summary = audit?.summary || {}
  const cwv = audit?.core_web_vitals || {}

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-4 overflow-y-auto">
      <div className="bg-gray-50 rounded-2xl w-full max-w-3xl my-4 shadow-2xl">

        {/* Header */}
        <div className="bg-white rounded-t-2xl border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
          <div>
            <h2 className="font-extrabold text-gray-900 text-lg">Site Audit</h2>
            <p className="text-xs text-gray-500 mt-0.5 truncate max-w-xs">{website.url}</p>
          </div>
          <div className="flex items-center gap-2">
            {audit && (
              <button
                onClick={() => loadAudit(true)}
                disabled={refreshing}
                className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-700 font-semibold px-3 py-1.5 rounded-lg hover:bg-blue-50 transition-colors"
              >
                <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
                {refreshing ? 'Refreshing...' : 'Refresh'}
              </button>
            )}
            <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">

          {/* Loading */}
          {loading && (
            <div className="bg-white rounded-2xl border border-gray-200 p-16 text-center">
              <div className="w-10 h-10 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-gray-600 font-medium">Analysing your website...</p>
              <p className="text-gray-400 text-sm mt-1">Checking technical issues, keywords, E-E-A-T signals</p>
            </div>
          )}

          {/* Plan required error */}
          {!loading && error === 'plan_required' && (
            <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
              <div className="w-14 h-14 bg-blue-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <TrendingUp size={26} className="text-blue-600" />
              </div>
              <h3 className="font-bold text-gray-900 mb-2">Upgrade to access Site Audit</h3>
              <p className="text-gray-500 text-sm mb-6 max-w-xs mx-auto">Site Audit is available on Growth, Pro, and Agency plans — with technical issues, keyword gaps, E-E-A-T analysis and Core Web Vitals.</p>
              <a href="/billing" className="inline-flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-xl font-semibold text-sm hover:bg-blue-700 transition-colors">
                Upgrade Plan <ExternalLink size={13} />
              </a>
            </div>
          )}

          {/* Generic error */}
          {!loading && error && error !== 'plan_required' && (
            <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
              <AlertCircle size={32} className="text-red-400 mx-auto mb-3" />
              <p className="text-gray-600 font-medium">{error}</p>
              <button onClick={() => loadAudit()} className="mt-4 text-sm text-blue-600 hover:underline font-medium">Try again</button>
            </div>
          )}

          {/* Audit data */}
          {!loading && audit && (
            <>
              {/* Summary bar */}
              <div className="bg-white rounded-2xl border border-gray-200 p-5">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <div className="text-xs text-gray-400 font-medium mb-1">Overall Site Health</div>
                    <div className="text-3xl font-extrabold text-gray-900">{summary.overall_health}<span className="text-lg text-gray-400">/100</span></div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-gray-400 mb-1">Last updated</div>
                    <div className="text-xs font-semibold text-gray-600">
                      {audit.generated_at ? new Date(audit.generated_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Just now'}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className={`rounded-xl p-3 text-center ${summary.critical_issues > 0 ? 'bg-red-50' : 'bg-green-50'}`}>
                    <div className={`text-2xl font-extrabold ${summary.critical_issues > 0 ? 'text-red-600' : 'text-green-600'}`}>{summary.critical_issues}</div>
                    <div className="text-xs text-gray-500 mt-0.5">Critical Issues</div>
                  </div>
                  <div className={`rounded-xl p-3 text-center ${summary.warning_issues > 0 ? 'bg-amber-50' : 'bg-green-50'}`}>
                    <div className={`text-2xl font-extrabold ${summary.warning_issues > 0 ? 'text-amber-600' : 'text-green-600'}`}>{summary.warning_issues}</div>
                    <div className="text-xs text-gray-500 mt-0.5">Warnings</div>
                  </div>
                  <div className="bg-blue-50 rounded-xl p-3 text-center">
                    <div className="text-2xl font-extrabold text-blue-600">{summary.keyword_opportunities}</div>
                    <div className="text-xs text-gray-500 mt-0.5">Keyword Gaps</div>
                  </div>
                </div>
              </div>

              {/* Core Web Vitals */}
              {cwv.has_data && (
                <Section title="Core Web Vitals" icon={Zap} iconColor="text-amber-600" iconBg="bg-amber-50">
                  <div className="flex items-center justify-around py-2">
                    <ScoreRing score={cwv.performance} label="Performance" />
                    <ScoreRing score={cwv.seo} label="SEO Score" />
                    <ScoreRing score={cwv.accessibility} label="Accessibility" />
                    <ScoreRing score={cwv.best_practices} label="Best Practices" />
                  </div>
                  {(cwv.lcp || cwv.fcp || cwv.cls) && (
                    <div className="grid grid-cols-3 gap-3 mt-4">
                      {cwv.lcp && <div className="bg-gray-50 rounded-xl p-3 text-center">
                        <div className="text-base font-bold text-gray-900">{cwv.lcp}</div>
                        <div className="text-xs text-gray-400 mt-0.5">LCP</div>
                      </div>}
                      {cwv.fcp && <div className="bg-gray-50 rounded-xl p-3 text-center">
                        <div className="text-base font-bold text-gray-900">{cwv.fcp}</div>
                        <div className="text-xs text-gray-400 mt-0.5">FCP</div>
                      </div>}
                      {cwv.cls && <div className="bg-gray-50 rounded-xl p-3 text-center">
                        <div className="text-base font-bold text-gray-900">{cwv.cls}</div>
                        <div className="text-xs text-gray-400 mt-0.5">CLS</div>
                      </div>}
                    </div>
                  )}
                </Section>
              )}
              {!cwv.has_data && (
                <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-4 text-center">
                  <p className="text-xs text-gray-400">Core Web Vitals unavailable — add <code className="bg-gray-100 px-1 rounded">PAGESPEED_API_KEY</code> to .env for performance scores</p>
                </div>
              )}

              {/* Technical Issues */}
              <Section title={`Technical Issues (${(audit.technical_issues || []).length})`} icon={AlertTriangle} iconColor="text-red-600" iconBg="bg-red-50">
                {(audit.technical_issues || []).length === 0 ? (
                  <p className="text-sm text-green-600 font-medium py-2">✓ No technical issues detected</p>
                ) : (
                  <div className="space-y-3">
                    {(audit.technical_issues || []).map((issue, i) => (
                      <div key={i} className="border border-gray-100 rounded-xl p-4">
                        <div className="flex items-start justify-between gap-3 mb-2">
                          <p className="text-sm font-semibold text-gray-900 leading-tight">{issue.issue}</p>
                          <SeverityBadge severity={issue.severity} />
                        </div>
                        <p className="text-xs text-gray-500 leading-relaxed">{issue.impact}</p>
                      </div>
                    ))}
                  </div>
                )}
              </Section>

              {/* Keyword Opportunities */}
              <Section title={`Keyword Opportunities (${(audit.keyword_opportunities || []).length})`} icon={Search} iconColor="text-blue-600" iconBg="bg-blue-50">
                {(audit.keyword_opportunities || []).length === 0 ? (
                  <p className="text-sm text-gray-500 py-2">No additional opportunities identified — your content strategy is comprehensive!</p>
                ) : (
                  <div className="space-y-2">
                    {(audit.keyword_opportunities || []).map((kw, i) => (
                      <div key={i} className="flex items-center justify-between py-2.5 border-b border-gray-50 last:border-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-400 font-mono w-5">{i + 1}.</span>
                          <span className="text-sm text-gray-800 font-medium">{kw.keyword}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                            kw.intent === 'transactional' ? 'bg-green-100 text-green-700' :
                            kw.intent === 'commercial'    ? 'bg-blue-100 text-blue-700'   :
                            kw.intent === 'local'         ? 'bg-purple-100 text-purple-700' :
                            'bg-gray-100 text-gray-600'
                          }`}>{kw.intent}</span>
                          {kw.covered && <span className="text-xs text-green-600 font-semibold">✓ Covered</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Section>

              {/* Content Gaps */}
              <Section title="Content Gap Analysis" icon={TrendingUp} iconColor="text-purple-600" iconBg="bg-purple-50" defaultOpen={false}>
                <div className="space-y-4">
                  <div className="bg-gray-50 rounded-xl p-4">
                    <p className="text-sm text-gray-700 leading-relaxed">{audit.content_gaps?.gap_summary}</p>
                  </div>
                  {(audit.content_gaps?.topics_covered || []).length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Topics Already Covered</p>
                      <div className="flex flex-wrap gap-2">
                        {(audit.content_gaps.topics_covered || []).map((topic, i) => (
                          <span key={i} className="text-xs bg-green-50 text-green-700 border border-green-200 px-2.5 py-1 rounded-full font-medium">
                            ✓ {topic?.length > 40 ? topic.slice(0, 40) + '…' : topic}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </Section>

              {/* E-E-A-T */}
              <Section title="E-E-A-T Signals" icon={TrendingUp} iconColor="text-green-600" iconBg="bg-green-50" defaultOpen={false}>
                {audit.eeat && (
                  <div className="space-y-4">
                    {/* Scores */}
                    <div className="grid grid-cols-4 gap-3">
                      {[
                        { label: 'Experience',  score: audit.eeat.experience_score  },
                        { label: 'Expertise',   score: audit.eeat.expertise_score   },
                        { label: 'Authority',   score: audit.eeat.authority_score   },
                        { label: 'Trust',       score: audit.eeat.trust_score       },
                      ].map(({ label, score }) => (
                        <div key={label} className="bg-gray-50 rounded-xl p-3 text-center">
                          <div className={`text-xl font-extrabold ${score >= 7 ? 'text-green-600' : score >= 5 ? 'text-amber-600' : 'text-red-500'}`}>
                            {score}<span className="text-sm text-gray-400">/10</span>
                          </div>
                          <div className="text-xs text-gray-500 mt-0.5">{label}</div>
                        </div>
                      ))}
                    </div>

                    {/* Strengths */}
                    {(audit.eeat.strengths || []).length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Strengths</p>
                        <div className="space-y-1.5">
                          {audit.eeat.strengths.map((s, i) => (
                            <div key={i} className="flex items-start gap-2 text-sm text-gray-700">
                              <span className="text-green-500 mt-0.5 shrink-0">✓</span> {s}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Gaps */}
                    {(audit.eeat.gaps || []).length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Gaps to Address</p>
                        <div className="space-y-1.5">
                          {audit.eeat.gaps.map((g, i) => (
                            <div key={i} className="flex items-start gap-2 text-sm text-gray-700">
                              <span className="text-amber-500 mt-0.5 shrink-0">→</span> {g}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Recommendations */}
                    {(audit.eeat.recommendations || []).length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Recommendations</p>
                        <div className="space-y-1.5">
                          {audit.eeat.recommendations.map((r, i) => (
                            <div key={i} className="flex items-start gap-2 text-sm text-gray-700">
                              <span className="text-blue-500 mt-0.5 shrink-0">•</span> {r}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </Section>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
