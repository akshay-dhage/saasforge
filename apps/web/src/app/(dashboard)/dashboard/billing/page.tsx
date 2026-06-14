'use client';
import { useState } from 'react';
import { useAuthStore } from '@/lib/auth-store';
import { useProjects } from '@/hooks/useApi';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import { Check, Zap, Loader2, CreditCard, Receipt } from 'lucide-react';
import { cn } from '@/lib/utils';

const PLANS = [
  { id:'FREE', name:'Free', price:'₹0', period:'forever', desc:'Get started', features:['1 project','10K API calls/mo','1 GB storage','500 DB rows','100 emails/mo'] },
  { id:'STARTER', name:'Starter', price:'₹999', period:'/month', desc:'For growing apps', features:['5 projects','100K API calls/mo','10 GB storage','50K DB rows','5K emails/mo'], highlight:false },
  { id:'PRO', name:'Pro', price:'₹3,499', period:'/month', desc:'For production', features:['Unlimited projects','1M API calls/mo','100 GB storage','Unlimited rows','50K emails/mo'], highlight:true },
  { id:'BUSINESS', name:'Business', price:'₹9,999', period:'/month', desc:'For scale & teams', features:['Everything in Pro','Custom rate limits','SLA guarantee','Dedicated support','Custom domain email'] },
];
const ORDER = ['FREE','STARTER','PRO','BUSINESS'];
const planStyle: Record<string,string> = {FREE:'bg-muted text-muted-foreground',STARTER:'bg-blue-500/10 text-blue-400',PRO:'bg-purple-500/10 text-purple-400',BUSINESS:'bg-amber-500/10 text-amber-400'};

export default function BillingPage() {
  const { user } = useAuthStore();
  const { data: projects = [] } = useProjects();
  const [upgrading, setUpgrading] = useState<string|null>(null);
  const highest = projects.reduce((b,p)=>ORDER.indexOf(p.plan)>ORDER.indexOf(b)?p.plan:b,'FREE');

  const handleUpgrade = async (planId: string) => {
    const target = projects[0]?.id;
    if (!target&&planId!=='FREE') { toast.error('Create a project first to upgrade'); return; }
    setUpgrading(planId);
    try {
      const { data } = await api.post(`/billing/${target}/subscribe`, { plan: planId });
      if (data.devMode) { toast.success(data.message); }
      else if (data.orderId) {
        // Razorpay checkout
        const options = {
          key: data.keyId, amount: data.amount, currency: data.currency,
          order_id: data.orderId, name:'Nexus BaaS', description:`Upgrade to ${planId}`,
          prefill: data.prefill,
          handler: async (resp: any) => {
            const verifyResp = await api.post(`/billing/${target}/verify-payment`, { ...resp, plan: planId });
            if (verifyResp.data.success) { toast.success(`Upgraded to ${planId}!`); window.location.reload(); }
          },
        };
        const Razorpay = (window as any).Razorpay;
        if (Razorpay) { new Razorpay(options).open(); }
        else { toast.error('Razorpay not loaded — add the script tag to your layout'); }
      }
    } catch(e:any) { toast.error(e?.response?.data?.message??'Failed to upgrade'); }
    finally { setUpgrading(null); }
  };

  return (
    <div className="space-y-8 max-w-5xl">
      <div><h1 className="text-xl font-bold">Billing & Plans</h1><p className="text-sm text-muted-foreground mt-0.5">Manage your subscription and usage</p></div>

      <div className="bg-card border border-border rounded-xl p-6 flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-sm text-muted-foreground mb-1">Current plan</p>
          <div className="flex items-center gap-2"><span className="text-2xl font-bold capitalize">{highest.toLowerCase()}</span>{highest!=='FREE'&&<Zap className="h-5 w-5 text-primary"/>}</div>
          <p className="text-sm text-muted-foreground mt-1">{projects.length} active project{projects.length!==1?'s':''}</p>
        </div>
        <div className="flex items-center gap-2"><CreditCard className="h-4 w-4 text-muted-foreground"/><span className="text-sm text-muted-foreground">{highest==='FREE'?'No payment method':'Paid via Razorpay'}</span></div>
      </div>

      <div>
        <h2 className="font-semibold mb-4">Choose a Plan</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PLANS.map(plan=>{
            const isCurrent = plan.id===highest;
            const isDowngrade = ORDER.indexOf(plan.id)<ORDER.indexOf(highest);
            return (
              <div key={plan.id} className={cn('border rounded-2xl p-5 flex flex-col relative',(plan as any).highlight?'border-primary/50 ring-1 ring-primary/20 bg-primary/5':'border-border bg-card/30',isCurrent&&'ring-1 ring-green-500/40 border-green-500/30')}>
                {(plan as any).highlight&&!isCurrent&&<div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-xs font-semibold px-3 py-0.5 rounded-full">Most Popular</div>}
                {isCurrent&&<div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-green-500 text-white text-xs font-semibold px-3 py-0.5 rounded-full">Current Plan</div>}
                <div className="mb-4"><h3 className="font-bold">{plan.name}</h3><p className="text-xs text-muted-foreground">{plan.desc}</p></div>
                <div className="mb-5"><span className="text-2xl font-black">{plan.price}</span><span className="text-xs text-muted-foreground ml-1">{plan.period}</span></div>
                <ul className="space-y-2 mb-6 flex-1">{plan.features.map(f=><li key={f} className="flex items-start gap-2 text-xs text-muted-foreground"><Check className="h-3.5 w-3.5 text-primary mt-0.5 shrink-0"/>{f}</li>)}</ul>
                <button onClick={()=>handleUpgrade(plan.id)} disabled={isCurrent||upgrading===plan.id||isDowngrade}
                  className={cn('w-full py-2 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2',
                    isCurrent?'bg-green-500/10 text-green-400 border border-green-500/30 cursor-default':
                    isDowngrade?'bg-muted text-muted-foreground cursor-not-allowed opacity-50':
                    (plan as any).highlight?'bg-primary hover:bg-primary/90 text-primary-foreground':'border border-border hover:border-foreground/30')}>
                  {upgrading===plan.id&&<Loader2 className="h-3.5 w-3.5 animate-spin"/>}
                  {isCurrent?'Active':isDowngrade?'Downgrade':`Upgrade to ${plan.name}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {projects.length>0&&(
        <div>
          <h2 className="font-semibold mb-4">Project Plans</h2>
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="border-b border-border"><tr>{['Project','Plan','Tables','Keys',''].map(h=><th key={h} className={cn('text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide',h===''&&'text-right')}>{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-border">
                {projects.map(p=>(
                  <tr key={p.id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3"><div className="flex items-center gap-2"><div className="h-7 w-7 rounded-lg bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center text-xs font-bold text-primary">{p.name.charAt(0).toUpperCase()}</div><span className="font-medium">{p.name}</span></div></td>
                    <td className="px-4 py-3"><span className={cn('text-xs px-2 py-0.5 rounded-full font-medium',planStyle[p.plan]??planStyle.FREE)}>{p.plan.charAt(0)+p.plan.slice(1).toLowerCase()}</span></td>
                    <td className="px-4 py-3 text-muted-foreground">{p._count.tables}</td>
                    <td className="px-4 py-3 text-muted-foreground">{p._count.apiKeys}</td>
                    <td className="px-4 py-3 text-right">{p.plan==='FREE'&&<button onClick={()=>handleUpgrade('STARTER')} className="text-xs text-primary hover:underline">Upgrade</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="flex items-start gap-3 bg-card border border-border rounded-xl p-4 text-sm text-muted-foreground">
        <Receipt className="h-4 w-4 mt-0.5 shrink-0"/>
        <p>Payments processed securely via Razorpay. Invoices sent to <span className="text-foreground">{user?.email}</span>. Questions? <a href="mailto:billing@nexusbaas.io" className="text-primary hover:underline">billing@nexusbaas.io</a></p>
      </div>
    </div>
  );
}
