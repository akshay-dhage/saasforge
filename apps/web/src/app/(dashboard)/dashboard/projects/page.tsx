'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useProjects } from '@/hooks/useApi';
import { FolderOpen, Plus, Search, Database, Key, Users, Settings, ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';

const planStyle: Record<string, string> = {
  FREE: 'bg-muted text-muted-foreground',
  STARTER: 'bg-blue-500/10 text-blue-400',
  PRO: 'bg-purple-500/10 text-purple-400',
  BUSINESS: 'bg-amber-500/10 text-amber-400',
};

export default function ProjectsPage() {
  const { data: projects = [], isLoading } = useProjects();
  const [search, setSearch] = useState('');
  const filtered = projects.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    (p.description ?? '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Projects</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{projects.length} project{projects.length !== 1 ? 's' : ''}</p>
        </div>
        <Link href="/dashboard/projects/new" className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium transition-colors">
          <Plus className="h-4 w-4" /> New Project
        </Link>
      </div>

      {projects.length > 4 && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input type="text" placeholder="Search projects…" value={search} onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm bg-card border border-border rounded-lg outline-none focus:ring-2 focus:ring-ring" />
        </div>
      )}

      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{[1,2,3].map(i=><div key={i} className="h-52 bg-card border border-border rounded-xl animate-pulse"/>)}</div>
      ) : projects.length === 0 ? (
        <div className="border border-dashed border-border rounded-2xl p-16 text-center">
          <FolderOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="font-semibold text-lg mb-2">No projects yet</h3>
          <p className="text-sm text-muted-foreground mb-8 max-w-sm mx-auto">Projects are isolated workspaces with their own database, storage, API keys and team.</p>
          <Link href="/dashboard/projects/new" className="inline-flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-5 py-2.5 rounded-xl text-sm font-medium">
            <Plus className="h-4 w-4" /> Create your first project
          </Link>
        </div>
      ) : filtered.length === 0 ? (
<p className="text-center py-20 text-sm text-muted-foreground">No projects matching {"\""}{search}{"\""}</p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(p => (
            <div key={p.id} className="bg-card border border-border rounded-xl p-5 hover:border-border/80 transition-all group">
              <div className="flex items-start justify-between mb-4">
                <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                  <span className="font-bold text-primary">{p.name.charAt(0).toUpperCase()}</span>
                </div>
                <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', planStyle[p.plan] ?? planStyle.FREE)}>
                  {p.plan.charAt(0)+p.plan.slice(1).toLowerCase()}
                </span>
              </div>
              <Link href={`/dashboard/projects/${p.id}`}>
                <h3 className="font-semibold text-sm hover:text-primary transition-colors mb-1 truncate">{p.name}</h3>
              </Link>
              {p.description && <p className="text-xs text-muted-foreground mb-4 line-clamp-2 leading-relaxed">{p.description}</p>}
              <div className="grid grid-cols-3 gap-2 mb-4">
                {[{icon:Database,v:p._count.tables,l:'Tables'},{icon:Key,v:p._count.apiKeys,l:'Keys'},{icon:Users,v:p._count.members,l:'Members'}].map(s=>(
                  <div key={s.l} className="bg-muted/30 rounded-lg px-2 py-2 text-center">
                    <div className="text-sm font-semibold">{s.v}</div>
                    <div className="text-xs text-muted-foreground">{s.l}</div>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <Link href={`/dashboard/projects/${p.id}`} className="flex-1 flex items-center justify-center gap-1.5 text-xs border border-border hover:border-foreground/30 rounded-lg py-1.5 transition-colors">
                  <ExternalLink className="h-3 w-3" /> Open
                </Link>
                <Link href={`/dashboard/projects/${p.id}/settings`} className="flex items-center justify-center px-3 py-1.5 border border-border hover:border-foreground/30 rounded-lg transition-colors">
                  <Settings className="h-3 w-3" />
                </Link>
              </div>
              <div className="mt-3 text-xs text-muted-foreground">Region: {p.region}</div>
            </div>
          ))}
          <Link href="/dashboard/projects/new" className="border border-dashed border-border rounded-xl p-5 hover:border-primary/40 transition-all flex flex-col items-center justify-center gap-3 group min-h-[200px]">
            <div className="h-10 w-10 rounded-xl bg-muted flex items-center justify-center group-hover:bg-primary/10 transition-colors">
              <Plus className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
            <p className="text-sm text-muted-foreground group-hover:text-foreground transition-colors font-medium">New Project</p>
          </Link>
        </div>
      )}
    </div>
  );
}
