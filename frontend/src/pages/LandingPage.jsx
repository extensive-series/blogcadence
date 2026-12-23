import React, { useState, useEffect, useRef } from 'react'
import SEO from '../components/SEO'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, Menu, X, ChevronDown, ChevronUp } from 'lucide-react'

function FAQ({ q, a }) {
  const [open, setOpen] = useState(false)
  return (
    <div style={{borderBottom:'1px solid rgba(255,255,255,.07)'}}>
      <SEO
        title="BlogCadence — Automated AI SEO Blog Content for Your Website"
        description="BlogCadence delivers SEO-optimised 1000+ word blog posts to your inbox every week — automatically. Real keyword research, E-E-A-T content, zero effort. Start free."
        canonical="https://blogcadence.com/"
        schema={{"@context": "https://schema.org", "@type": "SoftwareApplication", "name": "BlogCadence", "applicationCategory": "BusinessApplication", "operatingSystem": "Web", "description": "AI-powered SEO content generation platform that automatically delivers optimised blog posts for your website every week.", "url": "https://blogcadence.com", "offers": {"@type": "Offer", "category": "Subscription"}, "provider": {"@type": "Organization", "name": "BlogCadence", "url": "https://blogcadence.com"}}}
      />
      <button onClick={() => setOpen(!open)} style={{width:'100%',display:'flex',alignItems:'center',justifyContent:'space-between',gap:16,padding:'19px 0',background:'none',border:'none',cursor:'pointer',textAlign:'left',fontFamily:'inherit'}}>
        <span style={{fontSize:'.95rem',fontWeight:500,color:'rgba(255,255,255,.85)'}}>{q}</span>
        {open ? <ChevronUp size={15} color="rgba(255,255,255,.35)" /> : <ChevronDown size={15} color="rgba(255,255,255,.35)" />}
      </button>
      {open && <p style={{fontSize:'.875rem',color:'rgba(255,255,255,.45)',lineHeight:1.75,paddingBottom:18,margin:0}}>{a}</p>}
    </div>
  )
}

const PLANS = [
  { name:'Starter', inr:'₹1,999', usd:'$29',  hot:false, features:[
    '1 website',
    '1 post per delivery · weekly',
    '⚡ 1st post: immediate',
    '📅 2nd post: day 4 · then every 7 days',
    'SEO metadata + image prompts',
    'Real Google keyword research',
    '✍️ 2 manual generates/week per site',
    'Email support',
  ]},
  { name:'Growth',  inr:'₹3,499', usd:'$49',  hot:true,  features:[
    '3 websites',
    '1 post per site · every 3 days',
    '⚡ 1st post: immediate · per site',
    '📅 2nd post: day 4 · then every 3 days',
    'SEO metadata + image prompts',
    'Real Google keyword research',
    '📊 Site Audit — tech issues + keyword gaps',
    '✍️ 2 manual generates/week per site',
    'Email support',
  ]},
  { name:'Pro',     inr:'₹6,999', usd:'$99',  hot:false, features:[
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
  ]},
  { name:'Agency',  inr:'₹14,999',usd:'$199', hot:false, features:[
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
  ]},
]

// Feature flag — fetched from API, mirrors ENABLE_USD in backend .env
// When false: only INR shown. When true: currency toggle appears.
const USD_ENABLED = false // overridden at runtime by API response

const FEATURES = [
  { icon:'🔍', t:'Deep Site Crawl',           d:'Analyzes your pages, extracts brand voice, maps content gaps and existing keyword positions automatically.' },
  { icon:'🎯', t:'Real Search Demand',         d:'Pulls live Google Autocomplete data before writing — content is built around what people are actually searching, not guesses.' },
  { icon:'📊', t:'Intent-Matched Content',     d:'Detects whether a keyword is informational, commercial or transactional and writes accordingly — the way Google expects.' },
  { icon:'📍', t:'Long-Tail Local Targeting',  d:'Generates 10+ low-competition keyword variations for your exact niche and city. The terms small businesses can actually rank for.' },
  { icon:'✍️', t:'1000+ Word Articles',        d:'Full H2/H3 structure, FAQs, meta, internal linking suggestions, and a ready-to-use image prompt. E-E-A-T baked in.' },
  { icon:'📈', t:'Ranking Tracker',            d:'Automatically checks if your posts are appearing on Google. Dashboard shows how many posts are ranking — no tools needed.' },
  { icon:'🌐', t:'Multi-Site Dashboard',       d:'Manage up to 10 websites from one place. Independent keyword strategies, one unified view.' },
  { icon:'📬', t:'Inbox Delivery',             d:'Posts arrive with title, meta, slug, keywords, full article — ready to copy and publish.' },
]

const STEPS = [
  { n:'01', t:'Add Your Website',        d:'Enter URL, location, industry and optional seed keywords. Setup takes 2 minutes — then you never touch it again.' },
  { n:'02', t:'AI Researches Demand',    d:'Crawls your site AND fetches live Google search data for your niche. Finds the exact keywords your competitors are missing.' },
  { n:'03', t:'Content is Generated',    d:'1000+ word articles matched to real search intent — informational, commercial, or local. FAQs, metadata, image prompts included.' },
  { n:'04', t:'Delivered + Tracked',     d:'Posts arrive on schedule. Publish them. BlogCadence then tracks whether they appear on Google — automatically.' },
]

const FAQS = [
  { q:'How often will posts be delivered?',  a:'First post arrives immediately after you add your website — within 60 minutes. Second post is 3 days later. After that: Starter weekly, Growth every 3 days, Pro every 2 days, Agency daily. No setup needed — it all runs automatically.' },
  { q:'How many websites can I manage?',           a:'Starter: 1 · Growth: 3 · Pro: 5 · Agency: 10. Every site gets its own independent keyword strategy and content plan.' },
  { q:'What payment methods do you accept?',       a:'UPI, Credit/Debit Cards, Net Banking, and all major wallets via Razorpay. Payments accepted in INR and USD.' },
  { q:'Can I upgrade or cancel anytime?',          a:'Yes to both. Upgrades take effect immediately. Cancellations apply at end of billing period — no penalties, no questions.' },
  { q:'Is the content truly original?',            a:'Every post is generated fresh from your specific site analysis. No templates, no spinning — written to Google\'s E-E-A-T standards.' },
]


const TESTIMONIALS = [
  { name:'L. Ipsum',   role:'Lorem Ipsum Dolor',    text:'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.', metric:'★★★★★' },
  { name:'A. Dolores', role:'Adipiscing Elit Co.',  text:'Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat duis aute irure.', metric:'★★★★★' },
  { name:'C. Amet',    role:'Consectetur Ltd.',     text:'Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur excepteur sint.', metric:'★★★★★' },
  { name:'T. Incor',   role:'Tempor Incididunt',    text:'Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum perspiciatis.', metric:'★★★★★' },
  { name:'M. Veniam',  role:'Minim Veniam Group',   text:'Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit sed quia consequuntur magni dolores eos ratione.', metric:'★★★★★' },
  { name:'S. Labore',  role:'Sed Ut Perspiciatis',  text:'Neque porro quisquam est qui dolorem ipsum quia dolor sit amet consectetur adipisci velit sed quia non numquam eius modi.', metric:'★★★★★' },
  { name:'Q. Nostrud', role:'Quis Nostrud Exercit', text:'At vero eos et accusamus et iusto odio dignissimos ducimus qui blanditiis praesentium voluptatum deleniti atque corrupti.', metric:'★★★★★' },
  { name:'V. Aliqua',  role:'Magna Aliqua Studio',  text:'Temporibus autem quibusdam et aut officiis debitis aut rerum necessitatibus saepe eveniet ut et voluptates repudiandae.', metric:'★★★★★' },
  { name:'P. Culpa',   role:'Officia Deserunt Inc', text:'Itaque earum rerum hic tenetur a sapiente delectus ut aut reiciendis voluptatibus maiores alias consequatur aut perferendis.', metric:'★★★★★' },
  { name:'E. Dolore',  role:'Eu Fugiat Nulla Ltd.', text:'Quis autem vel eum iure reprehenderit qui in ea voluptate velit esse quam nihil molestiae consequatur vel illum dolorem.', metric:'★★★★★' },
]

const DUPED = [...TESTIMONIALS, ...TESTIMONIALS] // duplicate for seamless loop

function TestimonialCarousel() {
  const trackRef = React.useRef(null)
  const [paused, setPaused] = React.useState(false)

  return (
    <div
      style={{position:'relative',overflow:'hidden'}}
      onMouseEnter={()=>setPaused(true)}
      onMouseLeave={()=>setPaused(false)}
    >
      {/* Fade edges */}
      <div style={{position:'absolute',left:0,top:0,bottom:0,width:120,background:'linear-gradient(90deg,rgb(7,9,15) 0%,transparent 100%)',zIndex:2,pointerEvents:'none'}}/>
      <div style={{position:'absolute',right:0,top:0,bottom:0,width:120,background:'linear-gradient(270deg,rgb(7,9,15) 0%,transparent 100%)',zIndex:2,pointerEvents:'none'}}/>

      <div
        ref={trackRef}
        style={{
          display:'flex',
          gap:16,
          width:'max-content',
          animation: paused ? 'none' : 'scrollX 40s linear infinite',
          animationPlayState: paused ? 'paused' : 'running',
        }}
      >
        {DUPED.map((t, i) => (
          <div key={i} style={{
            width:300,
            flexShrink:0,
            background:'rgba(255,255,255,.025)',
            border:'1px solid rgba(255,255,255,.07)',
            borderRadius:16,
            padding:'22px 22px 20px',
          }}>
            <div style={{display:'flex',gap:2,marginBottom:14}}>
              {[1,2,3,4,5].map(i=><span key={i} style={{color:'#f59e0b',fontSize:'14px'}}>★</span>)}
            </div>
            <p style={{fontSize:'.875rem',color:'rgba(255,255,255,.52)',lineHeight:1.7,margin:'0 0 18px'}}>"{t.text}"</p>
            <div style={{fontWeight:700,fontSize:'.84rem',color:'rgba(255,255,255,.85)'}}>{t.name}</div>
            <div style={{fontSize:'.75rem',color:'rgba(255,255,255,.25)',marginTop:3}}>{t.role}</div>
          </div>
        ))}
      </div>

      <style>{`
        @keyframes scrollX {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
    </div>
  )
}

// BlogCadence logo — clean geometric rising bars, same style as favicon
const BlogCadenceLogo = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width="40" height="40" rx="10" fill="#2563EB"/>
    <rect x="7" y="22" width="7" height="12" rx="2" fill="rgba(255,255,255,0.4)"/>
    <rect x="16.5" y="15" width="7" height="19" rx="2" fill="rgba(255,255,255,0.7)"/>
    <rect x="26" y="8" width="7" height="26" rx="2" fill="#ffffff"/>
  </svg>
)

// ── Animated stats bar ────────────────────────────────────────
const STATS = [
  { to: 24,   suffix: 'hrs', prefix: '<', label: 'First post delivered',        sub: 'after adding website'  },
  { to: 1000, suffix: '+',   prefix: '',  label: 'Words per article',           sub: 'E-E-A-T optimized'     },
  { to: 4,    suffix: '',    prefix: '',  label: 'Plans available',             sub: 'Trial to Agency'       },
  { to: 10,   suffix: '',    prefix: '',  label: 'Websites per account',        sub: 'on Agency plan'        },
]

function StatCounter({ to, suffix, prefix, label, sub, triggered }) {
  const [val, setVal] = useState(0)
  useEffect(() => {
    if (!triggered) return
    let start = 0
    const duration = 1400
    const steps = 60
    const increment = to / steps
    const interval = duration / steps
    const t = setInterval(() => {
      start = Math.min(start + increment, to)
      setVal(Math.floor(start))
      if (start >= to) clearInterval(t)
    }, interval)
    return () => clearInterval(t)
  }, [triggered, to])

  return (
    <div style={{textAlign:'center',padding:'36px 24px',position:'relative'}}>
      <div style={{
        fontWeight:800,
        fontSize:'clamp(2.2rem,4vw,3rem)',
        letterSpacing:'-.04em',
        lineHeight:1,
        marginBottom:10,
        background:'linear-gradient(135deg,#fff 30%,rgba(255,255,255,.6))',
        WebkitBackgroundClip:'text',
        WebkitTextFillColor:'transparent',
        transition:'all .1s',
      }}>
        {prefix}{triggered ? val.toLocaleString() : 0}{suffix}
      </div>
      <div style={{fontWeight:600,fontSize:'.9rem',color:'rgba(255,255,255,.75)',marginBottom:4}}>{label}</div>
      <div style={{fontSize:'.75rem',color:'rgba(255,255,255,.28)',letterSpacing:'.02em'}}>{sub}</div>
    </div>
  )
}

function StatsBar() {
  const [triggered, setTriggered] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setTriggered(true); obs.disconnect() }
    }, { threshold: 0.4 })
    if (ref.current) obs.observe(ref.current)
    return () => obs.disconnect()
  }, [])

  return (
    <div ref={ref} style={{padding:'0 24px 72px'}}>
      <div style={{
        maxWidth:900,
        margin:'0 auto',
        display:'grid',
        gridTemplateColumns:'repeat(4,1fr)',
        borderRadius:20,
        overflow:'hidden',
        border:'1px solid rgba(255,255,255,.08)',
        background:'linear-gradient(135deg,rgba(37,99,235,.07) 0%,rgba(255,255,255,.02) 100%)',
        position:'relative',
      }}>
        {/* subtle top glow line */}
        <div style={{position:'absolute',top:0,left:'10%',right:'10%',height:1,background:'linear-gradient(90deg,transparent,rgba(37,99,235,.6),transparent)'}}/>
        {STATS.map((s, i) => (
          <div key={s.label} style={{borderRight:i<3?'1px solid rgba(255,255,255,.06)':'none'}}>
            <StatCounter {...s} triggered={triggered}/>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function LandingPage() {
  const [nav, setNav] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [ann, setAnn] = useState({ enabled: false, text: '' })   // announcement banner
  const [annDismissed, setAnnDismissed] = useState(false)
  const [currency, setCurrency] = useState('INR')
  const [usdEnabled, setUsdEnabled] = useState(false)
  const [livePlans, setLivePlans] = useState([])
  const [samplePosts, setSamplePosts] = useState([])

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 50)
    window.addEventListener('scroll', fn)
    // Fetch announcement banner — public, no auth needed
    fetch('/api/public/announcement')
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.enabled && d?.text) setAnn({ enabled: true, text: d.text }) })
      .catch(() => {})
    // Fetch sample posts for landing page demo section — public, no auth needed
    fetch('/api/public/sample-posts')
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.posts?.length) setSamplePosts(d.posts) })
      .catch(() => {})
    // Fetch live plans (prices + offers)
    fetch('/api/payments/plans')
      .then(r => r.json())
      .then(d => {
        if (d.usd_enabled) setUsdEnabled(true)
        if (d.plans?.length) setLivePlans(d.plans)
      })
      .catch(() => {})
    return () => window.removeEventListener('scroll', fn)
  }, [])

  // Merge live API prices into PLANS display data
  const getDisplayPrice = (planName) => {
    const live = livePlans.find(p => p.name.toLowerCase() === planName.toLowerCase())
    if (!live) {
      const fallback = PLANS.find(p => p.name.toLowerCase() === planName.toLowerCase())
      return { inr: fallback?.inr, usd: fallback?.usd, offer_pct: 0, offer_label: null }
    }
    const pct = Number(live.offer_pct || 0)
    const inrBase   = live.amount / 100
    // Round to nearest rupee to avoid decimals like ₹11,999.2
    const inrFinalP = pct > 0 ? Math.round(live.amount * (1 - pct / 100) / 100) * 100 : live.amount
    const inrFinal  = inrFinalP / 100
    const usdBase   = (live.amount_usd || 0) / 100
    const usdFinalC = pct > 0 ? Math.round((live.amount_usd || 0) * (1 - pct / 100) / 100) * 100 : (live.amount_usd || 0)
    const usdFinal  = usdFinalC / 100
    return {
      inr:         `₹${inrFinal.toLocaleString('en-IN')}`,
      inr_original: pct > 0 ? `₹${inrBase.toLocaleString('en-IN')}` : null,
      usd:         usdFinal > 0 ? `$${usdFinal.toLocaleString('en-US')}` : null,
      usd_original: pct > 0 && usdBase > 0 ? `$${usdBase.toLocaleString('en-US')}` : null,
      offer_pct:   pct,
      offer_label: live.offer_label || null,
    }
  }

  return (
    <div style={{fontFamily:"'Plus Jakarta Sans',system-ui,sans-serif",background:'#07090f',color:'#fff',minHeight:'100vh',overflowX:'hidden'}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        *{box-sizing:border-box}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:.3}}
        @keyframes shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
        @keyframes floatUp{0%{opacity:0;transform:translateY(12px)}100%{opacity:1;transform:translateY(0)}}

        /* Feature card hover */
        .feat-card{
          background:#0c0f1a;
          border:1px solid rgba(255,255,255,.07);
          border-radius:16px;
          padding:28px 24px;
          transition:all .35s cubic-bezier(.4,0,.2,1);
          cursor:default;
          position:relative;
          overflow:hidden;
        }
        .feat-card::before{
          content:'';
          position:absolute;
          inset:0;
          background:radial-gradient(circle at var(--mx,50%) var(--my,50%), rgba(37,99,235,.12) 0%, transparent 60%);
          opacity:0;
          transition:opacity .4s;
        }
        .feat-card:hover{
          border-color:rgba(37,99,235,.5);
          transform:translateY(-4px);
          box-shadow:0 20px 48px rgba(0,0,0,.5), 0 0 0 1px rgba(37,99,235,.2);
        }
        .feat-card:hover::before{opacity:1}
        .feat-icon{
          width:44px;height:44px;border-radius:12px;
          background:rgba(37,99,235,.1);
          border:1px solid rgba(37,99,235,.2);
          display:flex;align-items:center;justify-content:center;
          font-size:1.2rem;margin-bottom:18px;
          transition:all .3s;
        }
        .feat-card:hover .feat-icon{
          background:rgba(37,99,235,.25);
          border-color:rgba(37,99,235,.5);
          transform:scale(1.1);
        }

        /* Pricing card hover */
        .plan-card{
          border:1px solid rgba(255,255,255,.08);
          border-radius:18px;
          padding:26px;
          padding-top:32px;
          background:rgba(255,255,255,.025);
          position:relative;
          transition:all .35s cubic-bezier(.4,0,.2,1);
          overflow:visible;
        }
        .plan-card::after{
          content:'';
          position:absolute;
          top:0;left:0;right:0;
          height:2px;
          background:linear-gradient(90deg,transparent,rgba(37,99,235,.8),transparent);
          transform:scaleX(0);
          transition:transform .4s;
          border-radius:18px 18px 0 0;
        }
        .plan-card:hover{
          border-color:rgba(37,99,235,.35);
          transform:translateY(-5px);
          box-shadow:0 24px 60px rgba(0,0,0,.5);
        }
        .plan-card:hover::after{transform:scaleX(1)}

        /* Hot plan */
        .plan-card-hot{
          border:1px solid #2563EB;
          border-radius:18px;
          padding:26px;
          padding-top:32px;
          background:rgba(37,99,235,.08);
          position:relative;
          overflow:visible;
          transition:all .35s cubic-bezier(.4,0,.2,1);
        }
        .plan-card-hot::after{
          content:'';
          position:absolute;
          inset:0;
          background:linear-gradient(135deg,rgba(37,99,235,.15) 0%,transparent 60%);
          pointer-events:none;
          border-radius:18px;
        }
        .plan-card-hot:hover{
          transform:translateY(-5px);
          box-shadow:0 24px 60px rgba(37,99,235,.3), 0 0 0 1px rgba(37,99,235,.5);
        }

        /* Step cards */
        .step-card{
          background:#0c0f1a;
          border:1px solid rgba(255,255,255,.06);
          border-radius:16px;
          padding:28px 24px;
          transition:all .3s;
        }
        .step-card:hover{
          border-color:rgba(37,99,235,.4);
          transform:translateY(-3px);
          box-shadow:0 16px 40px rgba(0,0,0,.4);
        }
        .step-num{
          width:48px;height:48px;border-radius:14px;
          background:rgba(37,99,235,.12);
          border:1px solid rgba(37,99,235,.25);
          display:flex;align-items:center;justify-content:center;
          font-weight:800;font-size:1rem;color:#2563EB;margin-bottom:18px;
          transition:all .3s;
        }
        .step-card:hover .step-num{background:rgba(37,99,235,.25);border-color:#2563EB;box-shadow:0 0 20px rgba(37,99,235,.3)}

        /* Payment badge hover */
        .pay-badge{
          display:inline-flex;align-items:center;justify-content:center;
          border-radius:9px;padding:7px 14px;height:36px;min-width:56px;
          border:1px solid rgba(255,255,255,.08);
          transition:all .25s;
        }
        .pay-badge:hover{transform:translateY(-2px);box-shadow:0 8px 20px rgba(0,0,0,.4);border-color:rgba(255,255,255,.2)}

        /* Buttons */
        .btn-p{display:inline-flex;align-items:center;gap:7px;background:#2563EB;color:#fff;border:none;border-radius:10px;font-family:inherit;font-size:.9rem;font-weight:600;padding:12px 24px;cursor:pointer;text-decoration:none;transition:all .25s}
        .btn-p:hover{background:#1d4ed8;transform:translateY(-1px);box-shadow:0 10px 30px rgba(37,99,235,.4)}
        .btn-o{display:inline-flex;align-items:center;gap:7px;background:transparent;color:rgba(255,255,255,.65);border:1px solid rgba(255,255,255,.15);border-radius:10px;font-family:inherit;font-size:.9rem;font-weight:500;padding:12px 24px;cursor:pointer;text-decoration:none;transition:all .25s}
        .btn-o:hover{border-color:rgba(255,255,255,.3);color:#fff}
        .nav-a{font-size:.875rem;font-weight:500;color:rgba(255,255,255,.5);text-decoration:none;transition:color .2s}
        .nav-a:hover{color:#fff}

        /* Nav mobile */
        @media(max-width:480px){
          .nav-links{display:none!important}
          .hamburger{display:block!important}
          .hero-headline{font-size:2rem!important;line-height:1.2!important}
          .hero-sub{font-size:.9rem!important}
          .hero-btns{flex-direction:column!important;align-items:stretch!important;gap:10px!important}
          .hero-btns a,.hero-btns button{text-align:center!important;justify-content:center!important}
          .plans-grid{grid-template-columns:1fr!important}
          .features-grid{grid-template-columns:1fr!important}
          .steps-grid{grid-template-columns:1fr!important}
          .stats-grid{grid-template-columns:repeat(2,1fr)!important}
          .integrity-grid{grid-template-columns:1fr!important}
          .delivery-strip{grid-template-columns:1fr!important;gap:8px!important}
          .plan-cadence-grid{grid-template-columns:1fr 1fr!important}
          .footer-grid{flex-direction:column!important;gap:12px!important;text-align:center!important}
          .hero-badge{font-size:.65rem!important}
          .section-pad{padding:48px 16px!important}
        }
        @media(min-width:481px) and (max-width:768px){
          .nav-links{display:none!important}
          .hamburger{display:block!important}
          .hero-headline{font-size:2.4rem!important}
          .plans-grid{grid-template-columns:1fr 1fr!important}
          .features-grid{grid-template-columns:1fr 1fr!important}
          .steps-grid{grid-template-columns:1fr 1fr!important}
          .delivery-strip{grid-template-columns:1fr!important}
          .plan-cadence-grid{grid-template-columns:1fr 1fr!important}
        }
        @media(min-width:769px) and (max-width:1024px){
          .plans-grid{grid-template-columns:1fr 1fr!important}
          .features-grid{grid-template-columns:1fr 1fr 1fr!important}
          .steps-grid{grid-template-columns:1fr 1fr!important}
        }
      `}</style>

      {/* NAV */}

      {/* ── Announcement Banner ── */}
      {ann.enabled && ann.text && !annDismissed && (
        <div style={{
          background:'#2563EB',
          color:'#fff',
          fontSize:'.82rem',
          fontWeight:500,
          padding:'9px 16px',
          display:'flex',
          alignItems:'center',
          justifyContent:'center',
          gap:10,
          position:'fixed',
          top:0,
          left:0,
          right:0,
          zIndex:200,
          lineHeight:1.5,
          textAlign:'center',
        }}>
          <span>📣 {ann.text}</span>
          <button
            onClick={() => setAnnDismissed(true)}
            aria-label="Dismiss announcement"
            style={{background:'none',border:'none',cursor:'pointer',color:'rgba(255,255,255,.7)',fontSize:'1rem',padding:'0 4px',lineHeight:1,marginLeft:8,flexShrink:0}}
          >✕</button>
        </div>
      )}

      <nav style={{position:'fixed',top: ann.enabled && ann.text && !annDismissed ? 38 : 0,left:0,right:0,zIndex:100,padding:'0 24px',transition:'all .3s',background:scrolled?'rgba(7,9,15,.95)':'transparent',backdropFilter:scrolled?'blur(24px)':'none',borderBottom:scrolled?'1px solid rgba(255,255,255,.06)':'none'}}>
        <div style={{maxWidth:1100,margin:'0 auto',height:64,display:'flex',alignItems:'center',justifyContent:'space-between'}}>
          <Link to="/" style={{display:'flex',alignItems:'center',gap:10,textDecoration:'none'}}>
            <BlogCadenceLogo size={34}/>
            <span style={{fontWeight:800,fontSize:'1.1rem',color:'#fff',letterSpacing:'-.02em'}}>BlogCadence</span>
          </Link>
          <div className="nav-links" style={{display:'flex',alignItems:'center',gap:28}}>
            {[['#features','Features'],['#how','How It Works'],['#pricing','Pricing']].map(([h,l])=>(
              <a key={h} href={h} className="nav-a">{l}</a>
            ))}
            <a href="https://blogcadence.com/blog" target="_blank" rel="noopener noreferrer" className="nav-a">Blog</a>
            <Link to="/login" className="nav-a">Log In</Link>
            <Link to="/register" className="btn-p" style={{padding:'9px 18px',fontSize:'.85rem'}}>Start Free <ArrowRight size={14}/></Link>
          </div>
          <button className="hamburger" style={{display:'none',background:'none',border:'none',cursor:'pointer',color:'#fff',padding:4}} onClick={()=>setNav(!nav)}>
            {nav?<X size={22}/>:<Menu size={22}/>}
          </button>
        </div>
        {nav&&(
          <div style={{background:'rgba(7,9,15,.98)',borderTop:'1px solid rgba(255,255,255,.07)',padding:'20px 24px',display:'flex',flexDirection:'column',gap:18}}>
            {[['#features','Features'],['#how','How It Works'],['#pricing','Pricing']].map(([h,l])=>(
              <a key={h} href={h} style={{color:'rgba(255,255,255,.65)',textDecoration:'none',fontSize:'.95rem',fontWeight:500}} onClick={()=>setNav(false)}>{l}</a>
            ))}
            <a href="https://blogcadence.com/blog" target="_blank" rel="noopener noreferrer" style={{color:'rgba(255,255,255,.65)',textDecoration:'none',fontSize:'.95rem',fontWeight:500}} onClick={()=>setNav(false)}>Blog</a>
            <Link to="/login" style={{color:'rgba(255,255,255,.65)',textDecoration:'none',fontSize:'.95rem',fontWeight:500}}>Log In</Link>
            <Link to="/register" className="btn-p">Start Free Trial</Link>
          </div>
        )}
      </nav>

      {/* HERO */}
      <section style={{paddingTop: ann.enabled && ann.text && !annDismissed ? 174 : 136,paddingRight:'24px',paddingBottom:'88px',paddingLeft:'24px',textAlign:'center',position:'relative',overflow:'hidden'}}>
        <div style={{position:'absolute',top:0,left:'50%',transform:'translateX(-50%)',width:900,height:700,background:'radial-gradient(ellipse at 50% 0%,rgba(37,99,235,.16) 0%,transparent 65%)',pointerEvents:'none'}}/>
        <div style={{position:'relative',zIndex:1}}>
          <div style={{display:'inline-flex',alignItems:'center',gap:8,background:'rgba(255,255,255,.05)',border:'1px solid rgba(255,255,255,.1)',borderRadius:100,padding:'6px 16px',fontSize:'.78rem',fontWeight:600,color:'rgba(255,255,255,.55)',marginBottom:28}}>
            <span style={{width:7,height:7,background:'#10b981',borderRadius:'50%',animation:'pulse 2s infinite',display:'inline-block'}}/>
            Real Google Data · Zero Effort · Rankings Tracked
          </div>
          <h1 style={{fontWeight:800,fontSize:'clamp(2.4rem,5.5vw,3.9rem)',lineHeight:1.08,letterSpacing:'-.04em',margin:'0 auto 22px',maxWidth:740}}>
            SEO content researched,<br/>
            <span style={{color:'#2563EB'}}>written &amp; tracked automatically.</span>
          </h1>
          <p style={{fontSize:'1.08rem',color:'rgba(255,255,255,.45)',lineHeight:1.75,maxWidth:520,margin:'0 auto 36px'}}>
            Add your website once. BlogCadence fetches real Google search demand, writes intent-matched posts for your exact niche and location, and tracks which ones rank — completely hands-free.
          </p>
          <div style={{display:'flex',gap:12,justifyContent:'center',flexWrap:'wrap',marginBottom:16}}>
            <Link to="/register" className="btn-p" style={{padding:'14px 30px',fontSize:'1rem',borderRadius:12}}>Start Free — 7 Days <ArrowRight size={17}/></Link>
            <a href="#how" className="btn-o" style={{padding:'14px 30px',fontSize:'1rem',borderRadius:12}}>How It Works</a>
          </div>
          <p style={{fontSize:'.78rem',color:'rgba(255,255,255,.2)',margin:0}}>No credit card · Real keyword research · Ranking tracker coming soon</p>
        </div>
      </section>

      {/* STATS — animated counters on scroll */}
      <StatsBar />

      {/* FEATURES */}
      <section id="features" style={{padding:'72px 24px'}}>
        <div style={{maxWidth:1080,margin:'0 auto'}}>
          <div style={{textAlign:'center',marginBottom:48}}>
            <span style={{display:'inline-block',fontSize:'.72rem',fontWeight:700,textTransform:'uppercase',letterSpacing:'.1em',color:'#2563EB',background:'rgba(37,99,235,.1)',padding:'4px 12px',borderRadius:6,marginBottom:12}}>Platform</span>
            <h2 style={{fontWeight:800,fontSize:'clamp(1.8rem,3vw,2.5rem)',letterSpacing:'-.03em',margin:'0 0 12px'}}>Real keyword research. Intent-matched content. Rankings tracked.</h2>
            <p style={{fontSize:'1rem',color:'rgba(255,255,255,.4)',maxWidth:480,margin:'0 auto',lineHeight:1.7}}>Most AI tools guess at keywords. BlogCadence fetches live Google data, matches content to real search intent, and tracks your rankings automatically.</p>
          </div>
          <div className="features-grid" style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:16}}>
            {FEATURES.map(({icon,t,d})=>(
              <div key={t} className="feat-card">
                <div className="feat-icon">{icon}</div>
                <h3 style={{fontWeight:700,fontSize:'1rem',marginBottom:8,letterSpacing:'-.01em'}}>{t}</h3>
                <p style={{fontSize:'.875rem',color:'rgba(255,255,255,.4)',lineHeight:1.65,margin:0}}>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" style={{padding:'72px 24px',borderTop:'1px solid rgba(255,255,255,.05)',borderBottom:'1px solid rgba(255,255,255,.05)'}}>
        <div style={{maxWidth:1080,margin:'0 auto'}}>
          <div style={{textAlign:'center',marginBottom:48}}>
            <span style={{display:'inline-block',fontSize:'.72rem',fontWeight:700,textTransform:'uppercase',letterSpacing:'.1em',color:'#2563EB',background:'rgba(37,99,235,.1)',padding:'4px 12px',borderRadius:6,marginBottom:12}}>How It Works</span>
            <h2 style={{fontWeight:800,fontSize:'clamp(1.8rem,3vw,2.5rem)',letterSpacing:'-.03em',margin:0}}>Set up in 2 minutes. Researches, writes and tracks forever.</h2>
          </div>
          <div className="steps-grid" style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:16}}>
            {STEPS.map(({n,t,d})=>(
              <div key={n} className="step-card">
                <div className="step-num">{n}</div>
                <h3 style={{fontWeight:700,fontSize:.95+'rem',marginBottom:8,letterSpacing:'-.01em'}}>{t}</h3>
                <p style={{fontSize:'.855rem',color:'rgba(255,255,255,.4)',lineHeight:1.65,margin:0}}>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" style={{padding:'72px 24px'}}>
        <div style={{maxWidth:1080,margin:'0 auto'}}>
          <div style={{textAlign:'center',marginBottom:36}}>
            <span style={{display:'inline-block',fontSize:'.72rem',fontWeight:700,textTransform:'uppercase',letterSpacing:'.1em',color:'#2563EB',background:'rgba(37,99,235,.1)',padding:'4px 12px',borderRadius:6,marginBottom:12}}>Pricing</span>
            <h2 style={{fontWeight:800,fontSize:'clamp(1.8rem,3vw,2.5rem)',letterSpacing:'-.03em',margin:'0 0 6px'}}>Start free. Scale when ready.</h2>
            <p style={{fontSize:'.9rem',color:'rgba(255,255,255,.35)',margin:0}}>All plans include a 7-day free trial · No credit card required</p>
          </div>

          {/* Delivery timeline strip */}
          <div className="delivery-strip" style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:12,marginBottom:28,background:'rgba(255,255,255,.04)',border:'1px solid rgba(255,255,255,.08)',borderRadius:16,padding:'20px 24px'}}>
            {[
              {emoji:'⚡',title:'1st Post',sub:'Within 60 min',note:'Any plan · right after setup'},
              {emoji:'📅',title:'2nd Post',sub:'3 days later',note:'Any plan · so you see results fast'},
              {emoji:'🔄',title:'All After',sub:'Your plan cadence',note:'Weekly → Every 3d → Every 2d → Daily'},
            ].map(({emoji,title,sub,note})=>(
              <div key={title} style={{textAlign:'center',padding:'4px 8px'}}>
                <div style={{fontSize:'1.4rem',marginBottom:6}}>{emoji}</div>
                <div style={{fontWeight:700,fontSize:'.875rem',color:'rgba(255,255,255,.9)'}}>{title}</div>
                <div style={{fontSize:'.82rem',fontWeight:600,color:'#60a5fa',margin:'2px 0'}}>{sub}</div>
                <div style={{fontSize:'.72rem',color:'rgba(255,255,255,.3)'}}>{note}</div>
              </div>
            ))}
          </div>

          {/* Currency toggle — shown only when Razorpay international is approved */}
          {usdEnabled ? (
            <div style={{display:'flex',justifyContent:'center',marginBottom:32}}>
              <div style={{display:'inline-flex',background:'rgba(255,255,255,.04)',border:'1px solid rgba(255,255,255,.08)',borderRadius:11,padding:4,gap:3}}>
                {[['INR','🇮🇳  INR · Razorpay'],['USD','🌍  USD · Razorpay']].map(([c,l])=>(
                  <button key={c} onClick={()=>setCurrency(c)} style={{padding:'8px 20px',borderRadius:8,border:'none',cursor:'pointer',fontFamily:'inherit',fontSize:'.84rem',fontWeight:600,transition:'all .2s',background:currency===c?'#2563EB':'transparent',color:currency===c?'#fff':'rgba(255,255,255,.4)'}}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div style={{display:'flex',justifyContent:'center',marginBottom:32}}>
              <div style={{display:'inline-flex',alignItems:'center',gap:8,background:'rgba(255,255,255,.04)',border:'1px solid rgba(255,255,255,.08)',borderRadius:100,padding:'8px 20px',fontSize:'.83rem',color:'rgba(255,255,255,.5)'}}>
                <span style={{width:7,height:7,background:'#10b981',borderRadius:'50%',display:'inline-block'}}/>
                🇮🇳 Payments via Razorpay · UPI · Cards · Net Banking · Wallets
              </div>
            </div>
          )}

          <div className="plans-grid" style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:14,alignItems:'start'}}>
            {PLANS.map(p=>{
              const dp = getDisplayPrice(p.name)
              const displayPrice = currency === 'USD' && usdEnabled && dp.usd ? dp.usd : dp.inr
              const originalPrice = currency === 'USD' && usdEnabled && dp.usd_original ? dp.usd_original : dp.inr_original
              return (
              <div key={p.name} style={{position:'relative'}} className={p.hot?'plan-card-hot':'plan-card'}>
                {dp.offer_label && dp.offer_pct > 0 && (
                  <div style={{position:'absolute',top:-12,right:12,background:'#ef4444',color:'#fff',fontSize:'.65rem',fontWeight:800,padding:'3px 10px',borderRadius:20,whiteSpace:'nowrap',letterSpacing:'.05em',zIndex:1}}>
                    {dp.offer_label}
                  </div>
                )}
                {p.hot&&<div style={{display:'inline-block',background:'#2563EB',color:'#fff',fontSize:'.68rem',fontWeight:800,padding:'4px 13px',borderRadius:20,whiteSpace:'nowrap',letterSpacing:'.05em',marginBottom:12}}>MOST POPULAR</div>}
                <div style={{fontSize:'.7rem',fontWeight:700,textTransform:'uppercase',letterSpacing:'.1em',color:'rgba(255,255,255,.35)',marginBottom:12}}>{p.name}</div>
                <div>
                  {originalPrice && (
                    <div style={{fontSize:'1rem',fontWeight:600,color:'rgba(255,255,255,.3)',textDecoration:'line-through',lineHeight:1,marginBottom:2}}>{originalPrice}</div>
                  )}
                  <div style={{fontWeight:800,fontSize:'2.2rem',letterSpacing:'-.04em',lineHeight:1,marginBottom:4,display:'flex',alignItems:'baseline',gap:6}}>
                    {displayPrice}
                    {dp.offer_pct > 0 && (
                      <span style={{fontSize:'.75rem',fontWeight:700,color:'#4ade80',background:'rgba(74,222,128,.15)',padding:'2px 7px',borderRadius:8}}>
                        {Math.round(dp.offer_pct)}% off
                      </span>
                    )}
                  </div>
                </div>
                <div style={{fontSize:'.78rem',color:'rgba(255,255,255,.3)',marginBottom:20}}>per month</div>
                <div style={{height:1,background:p.hot?'rgba(255,255,255,.15)':'rgba(255,255,255,.07)',margin:'0 0 18px'}}/>
                <ul style={{listStyle:'none',padding:0,margin:'0 0 22px',display:'flex',flexDirection:'column',gap:10}}>
                  {p.features.map(f=>(
                    <li key={f} style={{display:'flex',alignItems:'flex-start',gap:8,fontSize:'.84rem',color:'rgba(255,255,255,.6)',lineHeight:1.4}}>
                      <Check size={13} color={p.hot?'#60a5fa':'#2563EB'} style={{flexShrink:0,marginTop:2}}/>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Link to="/register" style={{display:'block',width:'100%',padding:'11px',borderRadius:10,fontFamily:'inherit',fontWeight:700,fontSize:'.875rem',cursor:'pointer',border:'none',textAlign:'center',textDecoration:'none',transition:'all .2s',boxSizing:'border-box',background:p.hot?'#2563EB':'rgba(255,255,255,.08)',color:p.hot?'#fff':'rgba(255,255,255,.75)'}}>
                  Get Started
                </Link>
              </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* CONTENT INTEGRITY */}
      <section style={{padding:'0 24px 72px'}}>
        <div style={{maxWidth:1080,margin:'0 auto'}}>
          <div style={{background:'linear-gradient(135deg,rgba(16,185,129,.06) 0%,rgba(37,99,235,.06) 100%)',border:'1px solid rgba(16,185,129,.2)',borderRadius:20,padding:'48px 40px'}}>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:48,alignItems:'center'}}>

              {/* Left — heading */}
              <div>
                <span style={{display:'inline-block',fontSize:'.72rem',fontWeight:700,textTransform:'uppercase',letterSpacing:'.1em',color:'#10b981',background:'rgba(16,185,129,.1)',padding:'4px 12px',borderRadius:6,marginBottom:16}}>Content Integrity</span>
                <h2 style={{fontWeight:800,fontSize:'clamp(1.6rem,2.8vw,2.2rem)',letterSpacing:'-.03em',margin:'0 0 16px',lineHeight:1.15}}>
                  Original, fresh content.<br/>Every single time.
                </h2>
                <p style={{fontSize:'.95rem',color:'rgba(255,255,255,.45)',lineHeight:1.75,margin:'0 0 24px'}}>
                  Every post is structured around <strong style={{color:'rgba(255,255,255,.8)'}}>Google's E-E-A-T principles</strong> — Experience, Expertise, Authority, and Trust — giving your content the signals Google rewards with rankings.
                </p>
                <div style={{display:'flex',gap:10,flexWrap:'wrap'}}>
                  {['Originality.ai','GPTZero'].map(tool => (
                    <span key={tool} style={{display:'inline-flex',alignItems:'center',gap:6,background:'rgba(255,255,255,.05)',border:'1px solid rgba(255,255,255,.1)',borderRadius:8,padding:'6px 12px',fontSize:'.78rem',color:'rgba(255,255,255,.5)'}}>
                      <span style={{width:6,height:6,background:'#10b981',borderRadius:'50%',display:'inline-block'}}/>
                      Passes {tool}
                    </span>
                  ))}
                </div>
              </div>

              {/* Right — 3 guarantee cards */}
              <div style={{display:'flex',flexDirection:'column',gap:14}}>
                {[
                  {
                    icon: '🔬',
                    title: 'Generated fresh from your site',
                    desc: 'Every post is built from a live crawl of your specific website. Your content, your keywords, your brand voice — not a shared template.'
                  },
                  {
                    icon: '🚫',
                    title: 'No shared templates across customers',
                    desc: 'Each prompt is unique to your URL, strategy, and audience. What we generate for you is never reused or repurposed for another customer.'
                  },
                  {
                    icon: '✅',
                    title: 'Passes AI detection baselines',
                    desc: 'Outputs are structured to pass standard AI detection tools including Originality.ai and GPTZero. Human-readable, naturally flowing prose.'
                  },
                ].map(({ icon, title, desc }) => (
                  <div key={title} style={{display:'flex',gap:14,padding:'16px',background:'rgba(255,255,255,.03)',border:'1px solid rgba(255,255,255,.07)',borderRadius:12}}>
                    <span style={{fontSize:'1.3rem',flexShrink:0,marginTop:2}}>{icon}</span>
                    <div>
                      <div style={{fontWeight:700,fontSize:'.9rem',marginBottom:4,color:'rgba(255,255,255,.9)'}}>{title}</div>
                      <div style={{fontSize:'.82rem',color:'rgba(255,255,255,.4)',lineHeight:1.6}}>{desc}</div>
                    </div>
                  </div>
                ))}
              </div>

            </div>
          </div>
        </div>
      </section>




      {/* SAMPLE OUTPUT */}
      <section style={{padding:'0 24px 72px'}}>
        <div style={{maxWidth:1080,margin:'0 auto'}}>
          <div style={{textAlign:'center',marginBottom:40}}>
            <span style={{display:'inline-block',fontSize:'.72rem',fontWeight:700,textTransform:'uppercase',letterSpacing:'.1em',color:'#2563EB',background:'rgba(37,99,235,.1)',padding:'4px 12px',borderRadius:6,marginBottom:12}}>Real Output</span>
            <h2 style={{fontWeight:800,fontSize:'clamp(1.8rem,3vw,2.5rem)',letterSpacing:'-.03em',margin:'0 0 12px'}}>This is what we actually deliver</h2>
            <p style={{color:'rgba(255,255,255,.45)',fontSize:'1rem',maxWidth:520,margin:'0 auto'}}>Real posts generated by BlogCadence for our own site — the same quality delivered to your inbox every week.</p>
          </div>

          {samplePosts.length > 0 ? (
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(300px,1fr))',gap:20}}>
              {samplePosts.map((post, i) => (
                <a
                  key={i}
                  href={post.blog_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display:'flex',flexDirection:'column',
                    background:'rgba(255,255,255,.03)',
                    border:'1px solid rgba(255,255,255,.08)',
                    borderRadius:16,overflow:'hidden',
                    textDecoration:'none',
                    transition:'border-color .2s,transform .2s',
                    cursor:'pointer'
                  }}
                  onMouseEnter={e=>{e.currentTarget.style.borderColor='rgba(37,99,235,.5)';e.currentTarget.style.transform='translateY(-2px)'}}
                  onMouseLeave={e=>{e.currentTarget.style.borderColor='rgba(255,255,255,.08)';e.currentTarget.style.transform='translateY(0)'}}
                >
                  {/* Card header */}
                  <div style={{padding:'24px 24px 16px'}}>
                    <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:12,flexWrap:'wrap'}}>
                      <span style={{fontSize:'.68rem',fontWeight:700,textTransform:'uppercase',letterSpacing:'.08em',color:'#2563EB',background:'rgba(37,99,235,.12)',padding:'2px 8px',borderRadius:20}}>
                        {post.primary_keyword || 'SEO Post'}
                      </span>
                      <span style={{fontSize:'.72rem',color:'rgba(255,255,255,.3)'}}>
                        {post.word_count ? `~${post.word_count.toLocaleString()} words` : '1000+ words'}
                      </span>
                    </div>
                    <h3 style={{fontWeight:700,fontSize:'clamp(.95rem,1.5vw,1.05rem)',letterSpacing:'-.01em',margin:'0 0 10px',lineHeight:1.4,color:'#fff'}}>
                      {post.title}
                    </h3>
                    <p style={{fontSize:'.82rem',color:'rgba(255,255,255,.45)',margin:0,lineHeight:1.6,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}}>
                      {post.meta_description}
                    </p>
                  </div>

                  {/* Content preview */}
                  <div style={{padding:'0 24px 16px',flex:1}}>
                    <p style={{fontSize:'.8rem',color:'rgba(255,255,255,.3)',lineHeight:1.65,margin:0,display:'-webkit-box',WebkitLineClamp:3,WebkitBoxOrient:'vertical',overflow:'hidden'}}>
                      {post.content_preview}...
                    </p>
                  </div>

                  {/* Card footer */}
                  <div style={{padding:'12px 24px 20px',borderTop:'1px solid rgba(255,255,255,.05)',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
                    <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
                      {(post.secondary_keywords || []).slice(0,2).map((kw,j)=>(
                        <span key={j} style={{fontSize:'.68rem',color:'rgba(255,255,255,.3)',background:'rgba(255,255,255,.04)',padding:'2px 8px',borderRadius:20,border:'1px solid rgba(255,255,255,.06)'}}>
                          {kw}
                        </span>
                      ))}
                    </div>
                    <span style={{fontSize:'.78rem',color:'#2563EB',fontWeight:600,whiteSpace:'nowrap'}}>
                      Read post →
                    </span>
                  </div>
                </a>
              ))}
            </div>
          ) : (
            /* Skeleton — 3 cards */
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(300px,1fr))',gap:20}}>
              {[1,2,3].map(i => (
                <div key={i} style={{background:'rgba(255,255,255,.03)',border:'1px solid rgba(255,255,255,.08)',borderRadius:16,padding:'24px'}}>
                  <div style={{height:10,width:'40%',background:'rgba(255,255,255,.07)',borderRadius:6,marginBottom:16}} />
                  <div style={{height:18,width:'90%',background:'rgba(255,255,255,.07)',borderRadius:6,marginBottom:8}} />
                  <div style={{height:18,width:'70%',background:'rgba(255,255,255,.07)',borderRadius:6,marginBottom:16}} />
                  <div style={{height:12,width:'100%',background:'rgba(255,255,255,.05)',borderRadius:6,marginBottom:6}} />
                  <div style={{height:12,width:'80%',background:'rgba(255,255,255,.05)',borderRadius:6}} />
                </div>
              ))}
            </div>
          )}

        </div>
      </section>

      {/* TESTIMONIALS — carousel */}
      <section style={{padding:'0 24px 72px',overflow:'hidden'}}>
        <div style={{maxWidth:1080,margin:'0 auto',textAlign:'center',marginBottom:40}}>
          <span style={{display:'inline-block',fontSize:'.72rem',fontWeight:700,textTransform:'uppercase',letterSpacing:'.1em',color:'#2563EB',background:'rgba(37,99,235,.1)',padding:'4px 12px',borderRadius:6,marginBottom:12}}>Results</span>
          <h2 style={{fontWeight:800,fontSize:'clamp(1.8rem,3vw,2.5rem)',letterSpacing:'-.03em',margin:0}}>What our users are saying</h2>
        </div>
        <TestimonialCarousel />
      </section>

      {/* FAQ */}
      <section style={{padding:'0 24px 72px'}}>
        <div style={{maxWidth:660,margin:'0 auto'}}>
          <div style={{textAlign:'center',marginBottom:40}}>
            <span style={{display:'inline-block',fontSize:'.72rem',fontWeight:700,textTransform:'uppercase',letterSpacing:'.1em',color:'#2563EB',background:'rgba(37,99,235,.1)',padding:'4px 12px',borderRadius:6,marginBottom:12}}>FAQ</span>
            <h2 style={{fontWeight:800,fontSize:'clamp(1.8rem,3vw,2.5rem)',letterSpacing:'-.03em',margin:0}}>Common questions</h2>
          </div>
          {FAQS.map(f=><FAQ key={f.q} q={f.q} a={f.a}/>)}
        </div>
      </section>

      {/* CTA */}
      <section style={{padding:'0 24px 80px'}}>
        <div style={{maxWidth:900,margin:'0 auto',background:'linear-gradient(135deg,rgba(37,99,235,.18) 0%,rgba(14,165,233,.08) 100%)',border:'1px solid rgba(37,99,235,.22)',borderRadius:24,padding:'64px 32px',textAlign:'center'}}>
          <h2 style={{fontWeight:800,fontSize:'clamp(1.9rem,3.5vw,2.8rem)',letterSpacing:'-.03em',margin:'0 0 14px'}}>Real keyword research. Starting today.</h2>
          <p style={{fontSize:'1rem',color:'rgba(255,255,255,.45)',maxWidth:440,margin:'0 auto 32px',lineHeight:1.7}}>2 minutes to set up. Live Google keyword research on every cycle. Posts delivered, rankings tracked — zero ongoing effort.</p>
          <div style={{display:'flex',gap:12,justifyContent:'center',flexWrap:'wrap'}}>
            <Link to="/register" className="btn-p" style={{padding:'14px 30px',fontSize:'1rem',borderRadius:12}}>Start Free Trial <ArrowRight size={17}/></Link>
            <a href="#pricing" className="btn-o" style={{padding:'14px 30px',fontSize:'1rem',borderRadius:12}}>View Pricing</a>
          </div>
          <p style={{fontSize:'.76rem',color:'rgba(255,255,255,.18)',marginTop:18,marginBottom:0}}>No credit card · Real keyword data · Ranking tracker coming soon · Cancel anytime</p>
        </div>
      </section>


      {/* FOOTER */}
      <footer style={{padding:'24px',borderTop:'1px solid rgba(255,255,255,.05)'}}>
        <div style={{maxWidth:1080,margin:'0 auto',display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:16}}>
          <Link to="/" style={{display:'flex',alignItems:'center',gap:10,textDecoration:'none'}}>
            <BlogCadenceLogo size={30}/>
            <span style={{fontWeight:800,color:'#fff',fontSize:'.95rem',letterSpacing:'-.02em'}}>BlogCadence</span>
          </Link>
          <div style={{display:'flex',gap:22}}>
            {[['#features','Features'],['#pricing','Pricing'],['https://blogcadence.com/blog','Blog'],['/login','Login'],['/register','Sign Up'],['/terms','Terms'],['/privacy','Privacy']].map(([h,l])=>(
              h.startsWith('http')
                ? <a key={h} href={h} target="_blank" rel="noopener noreferrer" style={{fontSize:'.82rem',color:'rgba(255,255,255,.25)',textDecoration:'none'}}>{l}</a>
                : h.startsWith('#')
                  ? <a key={h} href={h} style={{fontSize:'.82rem',color:'rgba(255,255,255,.25)',textDecoration:'none'}}>{l}</a>
                  : <Link key={h} to={h} style={{fontSize:'.82rem',color:'rgba(255,255,255,.25)',textDecoration:'none'}}>{l}</Link>
            ))}
          </div>
          <span style={{fontSize:'.78rem',color:'rgba(255,255,255,.15)'}}>© 2026 BlogCadence</span>
        </div>
      </footer>
    </div>
  )
}
