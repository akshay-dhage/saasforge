import Link from 'next/link';
import { Database, Shield, Zap, Cloud, Mail, BarChart3, ArrowRight, Check, Globe, Lock, Layers } from 'lucide-react';

const features = [
  { icon: Shield, title: 'Authentication', desc: 'JWT auth with refresh tokens, email verification, password reset, and role-based access control.', color: 'text-blue-400', bg: 'bg-blue-500/10' },
  { icon: Database, title: 'Dynamic Database', desc: 'Create PostgreSQL tables via REST API. Full CRUD, filtering, sorting, pagination. No SQL needed.', color: 'text-purple-400', bg: 'bg-purple-500/10' },
  { icon: Cloud, title: 'File Storage', desc: 'Upload and manage files on Cloudflare R2. Public and private buckets with signed URLs.', color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
  { icon: Lock, title: 'API Keys', desc: 'Generate scoped API keys for your apps. Granular READ/WRITE/DELETE/ADMIN permissions.', color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
  { icon: Mail, title: 'Transactional Email', desc: 'Send emails via Resend with template support and full delivery logs.', color: 'text-green-400', bg: 'bg-green-500/10' },
  { icon: BarChart3, title: 'Usage Analytics', desc: 'Track API calls, storage, database rows, and emails. 7-day and 30-day trend charts.', color: 'text-orange-400', bg: 'bg-orange-500/10' },
];

const plans = [
  { name:'Free', price:'₹0', period:'forever', features:['1 project','10K API calls/mo','1 GB storage','500 DB rows','100 emails/mo'], cta:'Start for free', highlight:false },
  { name:'Starter', price:'₹999', period:'/month', features:['5 projects','100K API calls/mo','10 GB storage','50K DB rows','5K emails/mo'], cta:'Get started', highlight:false },
  { name:'Pro', price:'₹3,499', period:'/month', features:['Unlimited projects','1M API calls/mo','100 GB storage','Unlimited rows','50K emails/mo'], cta:'Go Pro', highlight:true },
  { name:'Business', price:'₹9,999', period:'/month', features:['Everything in Pro','Custom rate limits','SLA guarantee','Custom email domain','Dedicated support'], cta:'Contact us', highlight:false },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Nav */}
      <nav className="border-b border-border/50 sticky top-0 z-50 bg-background/80 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center">
              <Zap className="h-4 w-4 text-white" />
            </div>
            <span className="font-semibold text-lg">Nexus BaaS</span>
          </div>
          <div className="hidden md:flex items-center gap-8 text-sm text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">Features</a>
            <a href="#pricing" className="hover:text-foreground transition-colors">Pricing</a>
            <a href="#" className="hover:text-foreground transition-colors">Docs</a>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/auth/login" className="text-sm text-muted-foreground hover:text-foreground transition-colors px-3 py-2">Sign in</Link>
            <Link href="/auth/register" className="text-sm bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-lg transition-colors font-medium">Get started free</Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-6 pt-24 pb-20 text-center">
        <div className="inline-flex items-center gap-2 border border-primary/30 bg-primary/5 rounded-full px-4 py-1.5 text-sm text-primary mb-8">
          <Zap className="h-3.5 w-3.5" /> Ship backends 10x faster
        </div>
        <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6 bg-gradient-to-br from-foreground via-foreground/90 to-foreground/60 bg-clip-text text-transparent leading-tight">
          Your backend,<br />ready in minutes.
        </h1>
        <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
          Nexus gives you auth, database, storage, email, and API keys as a service. Build production backends without managing infrastructure.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link href="/auth/register" className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-6 py-3 rounded-xl text-sm font-semibold transition-all shadow-lg shadow-primary/20">
            Start building for free <ArrowRight className="h-4 w-4" />
          </Link>
          <a href="#" className="flex items-center gap-2 border border-border hover:border-foreground/30 text-sm px-6 py-3 rounded-xl transition-colors">
            <Layers className="h-4 w-4" /> View documentation
          </a>
        </div>
        <div className="flex flex-wrap justify-center gap-10 mt-16 text-sm text-muted-foreground">
          {[{v:'2B+',l:'API requests served'},{v:'12K+',l:'Active projects'},{v:'8K+',l:'Developers'},{v:'99.9%',l:'Uptime SLA'}].map(s=>(
            <div key={s.l} className="text-center"><div className="text-2xl font-bold text-foreground">{s.v}</div><div>{s.l}</div></div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="max-w-7xl mx-auto px-6 py-20">
        <div className="text-center mb-14">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Everything you need</h2>
          <p className="text-muted-foreground max-w-xl mx-auto">Six battle-tested services. One unified dashboard. Zero DevOps.</p>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map(f => (
            <div key={f.title} className="border border-border/60 rounded-2xl p-6 hover:border-border transition-colors bg-card/30">
              <div className={`w-10 h-10 rounded-xl ${f.bg} flex items-center justify-center mb-4`}><f.icon className={`h-5 w-5 ${f.color}`}/></div>
              <h3 className="font-semibold mb-2">{f.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-border/50 bg-card/20">
        <div className="max-w-7xl mx-auto px-6 py-20">
          <div className="text-center mb-14"><h2 className="text-3xl md:text-4xl font-bold mb-4">From zero to production in 3 steps</h2></div>
          <div className="grid md:grid-cols-3 gap-8">
            {[{n:'01',t:'Create a project',d:'Sign up, create a project, choose your region. Under 30 seconds.'},
              {n:'02',t:'Generate an API key',d:'Create scoped API keys and start calling the auto-generated REST endpoints.'},
              {n:'03',t:'Ship to production',d:'Your backend scales automatically. No servers to manage, no ops headaches.'}].map(s=>(
              <div key={s.n}>
                <div className="text-5xl font-black text-primary/10 mb-4 select-none">{s.n}</div>
                <h3 className="font-semibold text-lg mb-2">{s.t}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="max-w-7xl mx-auto px-6 py-20">
        <div className="text-center mb-14">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Simple, transparent pricing</h2>
          <p className="text-muted-foreground max-w-xl mx-auto">Start free. Scale as you grow. No surprise bills.</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {plans.map(p => (
            <div key={p.name} className={`rounded-2xl border p-6 flex flex-col ${p.highlight?'border-primary bg-primary/5 ring-1 ring-primary/20':'border-border bg-card/30'}`}>
              {p.highlight && <div className="text-xs font-semibold text-primary uppercase tracking-wider mb-3">Most popular</div>}
              <div className="mb-4"><h3 className="font-bold text-lg">{p.name}</h3></div>
              <div className="mb-6"><span className="text-3xl font-black">{p.price}</span><span className="text-sm text-muted-foreground">{p.period}</span></div>
              <ul className="space-y-2.5 mb-8 flex-1">
                {p.features.map(f=><li key={f} className="flex items-start gap-2 text-sm text-muted-foreground"><Check className="h-4 w-4 text-primary mt-0.5 shrink-0"/>{f}</li>)}
              </ul>
              <Link href="/auth/register" className={`text-sm text-center py-2.5 rounded-xl font-medium transition-colors ${p.highlight?'bg-primary hover:bg-primary/90 text-primary-foreground':'border border-border hover:border-foreground/40'}`}>{p.cta}</Link>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-7xl mx-auto px-6 py-20">
        <div className="bg-gradient-to-br from-primary/10 via-primary/5 to-accent/10 border border-primary/20 rounded-3xl p-12 text-center">
          <Globe className="h-10 w-10 text-primary mx-auto mb-6"/>
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Ready to build?</h2>
          <p className="text-muted-foreground mb-8 max-w-md mx-auto">Join thousands of developers shipping faster with Nexus. Free to start, no credit card needed.</p>
          <Link href="/auth/register" className="inline-flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-8 py-3.5 rounded-xl text-sm font-semibold transition-all shadow-lg shadow-primary/20">
            Create free account <ArrowRight className="h-4 w-4"/>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/50 py-10">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded bg-gradient-to-br from-primary to-accent flex items-center justify-center"><span className="text-white font-bold text-xs">N</span></div>
            <span>Nexus BaaS</span>
          </div>
          <div className="flex items-center gap-6">
            <Link href="/terms" className="hover:text-foreground transition-colors">Terms</Link>
            <Link href="/privacy" className="hover:text-foreground transition-colors">Privacy</Link>
            <a href="#" className="hover:text-foreground transition-colors">Docs</a>
            <a href="#" className="hover:text-foreground transition-colors">Status</a>
          </div>
          <div>© 2025 Nexus BaaS. All rights reserved.</div>
        </div>
      </footer>
    </div>
  );
}
