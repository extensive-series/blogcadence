// BlogCadence Logo — single source of truth
// Used everywhere: nav, auth pages, emails, invoice, sidebar
import React from 'react'
import { Link } from 'react-router-dom'

export const BlogCadenceIcon = ({ size = 36 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width="40" height="40" rx="10" fill="#2563EB"/>
    <rect x="7"    y="22" width="7" height="12" rx="2" fill="rgba(255,255,255,0.4)"/>
    <rect x="16.5" y="15" width="7" height="19" rx="2" fill="rgba(255,255,255,0.7)"/>
    <rect x="26"   y="8"  width="7" height="26" rx="2" fill="#ffffff"/>
  </svg>
)

// Full logo with icon + wordmark — pass `to` prop for link, or omit for static
export default function Logo({ size = 36, textSize = 'text-xl', to = '/', className = '' }) {
  const content = (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <BlogCadenceIcon size={size} />
      <span className={`font-extrabold ${textSize} text-gray-900 tracking-tight`} style={{ letterSpacing: '-0.02em' }}>
        BlogCadence
      </span>
    </div>
  )

  if (!to) return content
  return <Link to={to}>{content}</Link>
}

// White version for dark backgrounds
export function LogoWhite({ size = 36, textSize = 'text-xl', to = '/', className = '' }) {
  const content = (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <BlogCadenceIcon size={size} />
      <span className={`font-extrabold ${textSize} text-white tracking-tight`} style={{ letterSpacing: '-0.02em' }}>
        BlogCadence
      </span>
    </div>
  )

  if (!to) return content
  return <Link to={to}>{content}</Link>
}
