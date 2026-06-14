'use client';
import { useAuthStore } from '@/lib/auth-store';
import { useProjects } from '@/hooks/useApi';
import { FolderOpen, Database, Key, Users, ArrowRight, Plus, TrendingUp } from 'lucide-react';
import Link from 'next/link';

export default function DashboardPage() {
  const { user } = useAuthStore();
  const { data: projects = [], isLoading } = useProjects();
  const totalTables = projects.reduce((s, p) => s + p._count.tables, 0);
  const totalKeys = projects.reduce((s, p) => s + p._count.apiKeys, 0);
  const totalMembers = projects.reduce((s, p) => s + p._count.members, 0);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">{greeting}, {user?.name?.split(' ')[0]} 👋</h1>
        <p className="text-muted-foreground mt-1 text-sm">Here's an overview of your Nexus workspace.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Projects', value: projects.length, icon: FolderOpen, color: 'text-blue-400', bg: 'bg-blue-500/10', href: '/dashboard/projects' },
          { label: 'DB Tables', value: totalTables, icon: Database, color: 'text-purple-400', bg: 'bg-purple-500/10' },
          { label: 'API Keys', value: totalKeys, icon: Key, color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
          { label: 'Team Members', value: totalMembers, icon: Users, color: 'text-green-400', bg: 'bg-green-500/10' },
        ].map((stat) => (
          <div key={stat.label} className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-start justify-between mb-4">
              <div className={`p-2 rounded-lg ${stat.bg}`}><stat.icon className={`h-4 w-4 ${stat.color}`} /></div>
              {stat.href && <Link href={stat.href}><ArrowRight className="h-3.5 w-3.5 text-muted-foreground" /></Link>}
            </div>
            <div className="text-2xl font-bold">{isLoading ? '—' : stat.value}</div>
            <div className="text-xs text-muted-foreground mt-1">{stat.label}</div>
          </div>
        ))}
      </div>

      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold">Recent Projects</h2>
          <Link href="/dashboard/projects" className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">View all <ArrowRight className="h-3 w-3" /></Link>
        </div>

        {isLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{[1,2,3].map(i=><div key={i} className="h-36 bg-card border border-border rounded-xl animate-pulse" />)}</div>
        ) : projects.length === 0 ? (
          <div className="border border-dashed border-border rounded-xl p-12 text-center">
            <FolderOpen className="h-10 w-10 text-muted-foreground mx-auto mb-4" />
            <h3 className="font-medium mb-1">No projects yet</h3>
            <p className="text-sm text-muted-foreground mb-6">Create your first project to start building.</p>
            <Link href="/dashboard/projects/new" className="inline-flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium transition-colors">
              <Plus className="h-4 w-4" /> New Project
            </Link>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.slice(0, 5).map((p) => (
              <Link key={p.id} href={`/dashboard/projects/${p.id}`} className="bg-card border border-border rounded-xl p-5 hover:border-primary/40 transition-all group">
                <div className="flex items-start justify-between mb-4">
                  <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                    <span className="font-bold text-sm text-primary">{p.name.charAt(0).toUpperCase()}</span>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${p.plan==='FREE'?'bg-muted text-muted-foreground':p.plan==='PRO'?'bg-purple-500/10 text-purple-400':'bg-blue-500/10 text-blue-400'}`}>
                    {p.plan.charAt(0)+p.plan.slice(1).toLowerCase()}
                  </span>
                </div>
                <h3 className="font-semibold text-sm group-hover:text-primary transition-colors mb-1 truncate">{p.name}</h3>
                {p.description && <p className="text-xs text-muted-foreground mb-3 line-clamp-1">{p.description}</p>}
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span>{p._count.tables} tables</span><span>{p._count.apiKeys} keys</span><span>{p._count.members} members</span>
                </div>
              </Link>
            ))}
            <Link href="/dashboard/projects/new" className="border border-dashed border-border rounded-xl p-5 hover:border-primary/40 transition-all flex flex-col items-center justify-center gap-3 group min-h-[144px]">
              <div className="h-9 w-9 rounded-lg bg-muted flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                <Plus className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
              </div>
              <span className="text-sm text-muted-foreground group-hover:text-foreground transition-colors">New Project</span>
            </Link>
          </div>
        )}
      </div>

      {projects.length === 0 && (
        <div className="bg-primary/5 border border-primary/20 rounded-xl p-6 flex items-start gap-3">
          <TrendingUp className="h-5 w-5 text-primary mt-0.5 shrink-0" />
          <div>
            <h3 className="font-semibold text-sm mb-1">Getting started</h3>
            <p className="text-sm text-muted-foreground">Create a project → Generate an API key → Start making API calls. Check the <a href="#" className="underline hover:text-foreground">docs</a> to ship in minutes.</p>
          </div>
        </div>
      )}
    </div>
  );
}
