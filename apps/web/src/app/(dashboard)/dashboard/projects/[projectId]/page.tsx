'use client';
import { useParams } from 'next/navigation';
import { useProject, useProjectUsage } from '@/hooks/useApi';
import { Database, HardDrive, Key, Users, BarChart3, Clock, Globe, Shield, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { cn } from '@/lib/utils';

const planStyle: Record<string,string> = {
  FREE:'bg-muted text-muted-foreground', STARTER:'bg-blue-500/10 text-blue-400',
  PRO:'bg-purple-500/10 text-purple-400', BUSINESS:'bg-amber-500/10 text-amber-400',
};

function fmt(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024**2) return `${(b/1024).toFixed(1)} KB`;
  if (b < 1024**3) return `${(b/1024**2).toFixed(1)} MB`;
  return `${(b/1024**3).toFixed(2)} GB`;
}

export default function ProjectPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { data: project, isLoading } = useProject(projectId);
  const { data: usage } = useProjectUsage(projectId);

  if (isLoading) return <div className="space-y-4">{[1,2,3].map(i=><div key={i} className="h-24 bg-card border border-border rounded-xl animate-pulse"/>)}</div>;
  if (!project) return <p className="text-muted-foreground text-sm">Project not found.</p>;

  const chartData = usage?.recentUsage?.map(r => ({
    date: new Date(r.date).toLocaleDateString('en', { month: 'short', day: 'numeric' }),
    calls: r.apiCalls,
  })) ?? [];

  const quickLinks = [
    { href:'database', icon:Database, label:'Database', desc:`${project._count.tables} tables`, color:'text-purple-400', bg:'bg-purple-500/10' },
    { href:'storage', icon:HardDrive, label:'Storage', desc:`${project._count.storageObjects} files`, color:'text-cyan-400', bg:'bg-cyan-500/10' },
    { href:'api-keys', icon:Key, label:'API Keys', desc:`${project._count.apiKeys} keys`, color:'text-yellow-400', bg:'bg-yellow-500/10' },
    { href:'team', icon:Users, label:'Team', desc:`${project._count.members} members`, color:'text-green-400', bg:'bg-green-500/10' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
            <span className="font-bold text-primary text-lg">{project.name.charAt(0).toUpperCase()}</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold">{project.name}</h1>
              <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', planStyle[project.plan] ?? planStyle.FREE)}>
                {project.plan.charAt(0)+project.plan.slice(1).toLowerCase()}
              </span>
            </div>
            {project.description && <p className="text-sm text-muted-foreground">{project.description}</p>}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><Globe className="h-3.5 w-3.5"/>{project.region}</span>
        <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5"/>Created {new Date(project.createdAt).toLocaleDateString()}</span>
        <span className="flex items-center gap-1.5"><Shield className="h-3.5 w-3.5"/>Owner: {project.owner.name}</span>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {quickLinks.map(l => (
          <Link key={l.label} href={l.href} className="bg-card border border-border rounded-xl p-4 hover:border-primary/40 transition-all group">
            <div className={`w-9 h-9 rounded-lg ${l.bg} flex items-center justify-center mb-3`}>
              <l.icon className={`h-4 w-4 ${l.color}`}/>
            </div>
            <div className="font-semibold text-sm group-hover:text-primary transition-colors">{l.label}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{l.desc}</div>
          </Link>
        ))}
      </div>

      {chartData.length > 0 && (
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="flex items-center gap-2 mb-5"><BarChart3 className="h-4 w-4 text-muted-foreground"/><h2 className="font-semibold text-sm">API Calls — Last 7 Days</h2></div>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={chartData} margin={{ top:4, right:4, bottom:0, left:-20 }}>
              <defs>
                <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.15}/>
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false}/>
              <XAxis dataKey="date" tick={{ fontSize:11, fill:'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false}/>
              <YAxis tick={{ fontSize:11, fill:'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false}/>
              <Tooltip contentStyle={{ background:'hsl(var(--card))', border:'1px solid hsl(var(--border))', borderRadius:8, fontSize:12 }}/>
              <Area type="monotone" dataKey="calls" stroke="hsl(var(--primary))" fill="url(#cg)" strokeWidth={2}/>
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {usage && (
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="bg-card border border-border rounded-xl p-4">
            <div className="text-xl font-bold">{fmt(usage.storageBytes)}</div>
            <div className="text-xs font-medium mt-0.5">Storage Used</div>
            <div className="text-xs text-muted-foreground mt-0.5">{usage.storageFiles} files</div>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <div className="text-xl font-bold">{usage.tables}</div>
            <div className="text-xs font-medium mt-0.5">Database Tables</div>
            <div className="text-xs text-muted-foreground mt-0.5">active tables</div>
          </div>
        </div>
      )}

      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="font-semibold text-sm mb-3">API Base URL</h3>
        <div className="bg-muted/40 rounded-lg px-3 py-2 font-mono text-xs text-muted-foreground">
          {process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}/v1
        </div>
        <p className="text-xs text-muted-foreground mt-2">Use <code className="bg-muted px-1 rounded">X-API-Key: your-key</code> or <code className="bg-muted px-1 rounded">Authorization: Bearer token</code></p>
      </div>
    </div>
  );
}
