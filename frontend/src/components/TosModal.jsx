import React, { useState } from 'react'
import { API } from '../context/AuthContext'
import { Shield, ExternalLink, CheckCircle } from 'lucide-react'
import toast from 'react-hot-toast'

export default function TosModal({ onAccepted }) {
  const [checked, setChecked] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleAccept = async () => {
    if (!checked) {
      toast.error('Please read and check the confirmation box to continue')
      return
    }
    setLoading(true)
    try {
      await API.post('/auth/accept-tos')
      toast.success('Welcome to BlogCadence!')
      onAccepted()
    } catch {
      toast.error('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    /* Full screen overlay — overflow-y-auto makes the whole overlay scrollable */
    <div className="fixed inset-0 bg-black/70 z-[100] overflow-y-auto backdrop-blur-sm">
      <div className="min-h-full flex items-start justify-center p-4 py-8">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">

          {/* Header — sticky so always visible */}
          <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-5 text-white rounded-t-2xl sticky top-0 z-10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
                <Shield size={20} />
              </div>
              <div>
                <h2 className="text-lg font-bold">Before you continue</h2>
                <p className="text-blue-200 text-xs">Please review and accept our Terms of Service</p>
              </div>
            </div>
          </div>

          {/* Summary of key points */}
          <div className="px-6 pt-5 pb-3">
            <p className="text-sm text-gray-600 mb-4">
              We've highlighted the most important things you're agreeing to:
            </p>
            <div className="space-y-3">
              {[
                {
                  icon: '🌐',
                  title: 'You must own the websites you add',
                  desc: 'Only add websites you own or have explicit written permission to use. Adding third-party websites without authorisation violates our terms and may be illegal.'
                },
                {
                  icon: '🤖',
                  title: 'AI content requires your review',
                  desc: 'All content is AI-generated. You are responsible for reviewing accuracy and legality before publishing. We do not guarantee specific SEO outcomes.'
                },
                {
                  icon: '🔒',
                  title: 'Your data is protected',
                  desc: 'We do not sell your data or run ads. Your content and website information is used only to provide the service.'
                },
                {
                  icon: '⚖️',
                  title: 'Misuse will result in termination',
                  desc: "Generating content for sites you don't own, spam, or any illegal use will result in immediate account suspension without refund."
                },
              ].map((item, i) => (
                <div key={i} className="flex gap-3 p-3 bg-gray-50 rounded-xl">
                  <span className="text-xl flex-shrink-0">{item.icon}</span>
                  <div>
                    <div className="text-sm font-semibold text-gray-800">{item.title}</div>
                    <div className="text-xs text-gray-500 mt-0.5 leading-relaxed">{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Full ToS link */}
          <div className="px-6 py-3">
            <a
              href="/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700 font-medium"
            >
              <ExternalLink size={14} />
              Read the full Terms of Service
            </a>
          </div>

          {/* Checkbox */}
          <div className="px-6 pb-4">
            <label className={`flex items-start gap-3 cursor-pointer p-4 rounded-xl border-2 transition-colors ${
              checked ? 'border-green-400 bg-green-50' : 'border-gray-200 bg-gray-50 hover:border-blue-300'
            }`}>
              <input
                type="checkbox"
                checked={checked}
                onChange={e => setChecked(e.target.checked)}
                className="mt-0.5 w-5 h-5 accent-green-600 flex-shrink-0"
              />
              <div className="text-sm text-gray-700 leading-relaxed">
                <span className="font-semibold">I have read and agree</span> to BlogCadence's Terms of Service and Privacy Policy.
                I confirm that I will only add websites I own or am authorised to use, and I understand that misuse
                may result in account termination.
              </div>
            </label>
          </div>

          {/* Accept button */}
          <div className="px-6 pb-8">
            <button
              onClick={handleAccept}
              disabled={!checked || loading}
              className={`w-full py-3.5 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
                checked && !loading
                  ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/25'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              }`}
            >
              {loading
                ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Saving...</>
                : <><CheckCircle size={16} /> Accept &amp; Continue to BlogCadence</>
              }
            </button>
            <p className="text-center text-xs text-gray-400 mt-3">
              You cannot use BlogCadence without accepting these terms.
            </p>
          </div>

        </div>
      </div>
    </div>
  )
}
