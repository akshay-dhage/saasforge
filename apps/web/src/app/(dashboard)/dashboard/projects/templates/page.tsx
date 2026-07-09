'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTemplates, useCreateProjectFromTemplate } from '@/hooks/useApi';
import { ArrowLeft, Loader2, Store, Users, Calendar, MessageCircle, Layers, LayoutTemplate } from 'lucide-react';
import { toast } from 'sonner';

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Store, Users, Calendar, MessageCircle, Layers,
};

export default function TemplatesPage() {
  const router = useRouter();
  const { data: templates = [], isLoading } = useTemplates();
  const createFromTemplate = useCreateProjectFromTemplate();
  const [activeSlug, setActiveSlug] = useState<string | null>(null);
  const [projectName, setProjectName] = useState('');

  const handleCreate = async () => {
    if (!activeSlug) return;
    const name = projectName.trim();
    if (!name) { toast.error('Name your project'); return; }
    try {
      const project = await createFromTemplate.mutateAsync({ slug: activeSlug, projectName: name });
      toast.success('Project created from template!');
      router.push(`/dashboard/projects/${project.id}`);
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? 'Failed to create project');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/dashboard/projects/new" className="text-muted-foreground hover:text-foreground transition-colors p-1"><ArrowLeft className="h-5 w-5" /></Link>
        <div>
          <h1 className="text-xl font-bold">Start from a template</h1>
          <p className="text-sm text-muted-foreground">Get a working schema and sample data instantly — no blank-project setup.</p>
        </div>
      </div>

      {isLoading ? (
        <div className="grid sm:grid-cols-2 gap-3">{[1,2,3,4].map(i => <div key={i} className="h-28 bg-card border border-border rounded-xl animate-pulse" />)}</div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {templates.map((t) => {
            const Icon = ICONS[t.iconName] ?? LayoutTemplate;
            const isActive = activeSlug === t.slug;
            return (
              <button
                key={t.slug}
                onClick={() => { setActiveSlug(t.slug); setProjectName(t.name); }}
                className={`text-left bg-card border rounded-xl p-4 transition-colors ${isActive ? 'border-primary ring-2 ring-primary/30' : 'border-border hover:border-foreground/30'}`}
              >
                <div className="h-9 w-9 rounded-lg bg-purple-500/10 flex items-center justify-center mb-3">
                  <Icon className="h-4.5 w-4.5 text-purple-400" />
                </div>
                <div className="font-medium text-sm">{t.name}</div>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{t.description}</p>
              </button>
            );
          })}
        </div>
      )}

      {activeSlug && (
        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <h3 className="font-semibold text-sm">Project name</h3>
          <input
            autoFocus value={projectName} onChange={(e) => setProjectName(e.target.value)}
            placeholder="My Marketplace"
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          <div className="flex gap-2">
            <button onClick={() => setActiveSlug(null)} className="flex-1 border border-border hover:border-foreground/30 rounded-lg py-2 text-sm transition-colors">Cancel</button>
            <button
              onClick={handleCreate} disabled={createFromTemplate.isPending || !projectName.trim()}
              className="flex-1 flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg py-2 text-sm font-medium disabled:opacity-50"
            >
              {createFromTemplate.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Create Project
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
