'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCreateProject } from '@/hooks/useApi';
import { toast } from 'sonner';
import { ArrowLeft, Loader2, Globe, LayoutTemplate } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

const REGIONS = [
  { value: 'ap-south-1', label: '🇮🇳  Asia Pacific — Mumbai' },
  { value: 'ap-southeast-1', label: '🇸🇬  Asia Pacific — Singapore' },
  { value: 'us-east-1', label: '🇺🇸  US East — N. Virginia' },
  { value: 'us-west-2', label: '🇺🇸  US West — Oregon' },
  { value: 'eu-west-1', label: '🇮🇪  Europe — Ireland' },
];

export default function NewProjectPage() {
  const router = useRouter();
  const createProject = useCreateProject();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [region, setRegion] = useState('ap-south-1');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const slugPreview = name.toLowerCase().replace(/[^a-z0-9 ]/g,'').replace(/\s+/g,'-').slice(0,40);

  const validate = () => {
    const e: Record<string,string> = {};
    if (name.trim().length < 2) e.name = 'Name must be at least 2 characters';
    if (name.trim().length > 50) e.name = 'Name must be under 50 characters';
    if (description.length > 200) e.description = 'Max 200 characters';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    try {
      const project = await createProject.mutateAsync({ name: name.trim(), description: description.trim() || undefined, region });
      toast.success('Project created!');
      router.push(`/dashboard/projects/${project.id}`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Failed to create project');
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/dashboard/projects" className="text-muted-foreground hover:text-foreground transition-colors p-1"><ArrowLeft className="h-5 w-5" /></Link>
        <div>
          <h1 className="text-xl font-bold">New Project</h1>
          <p className="text-sm text-muted-foreground">Set up a new backend workspace</p>
        </div>
      </div>

      <Link href="/dashboard/projects/templates" className="block bg-card border border-border hover:border-foreground/30 rounded-xl p-4 transition-colors">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-purple-500/10 flex items-center justify-center shrink-0"><LayoutTemplate className="h-4.5 w-4.5 text-purple-400" /></div>
          <div>
            <div className="font-medium text-sm">Start from a template instead</div>
            <p className="text-xs text-muted-foreground">Get a working schema and sample data — no blank-project setup</p>
          </div>
        </div>
      </Link>

      <form onSubmit={handleSubmit} className="bg-card border border-border rounded-2xl p-6 space-y-5">
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Project Name *</label>
          <input value={name} onChange={e=>setName(e.target.value)} placeholder="my-awesome-app"
            className={cn('w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring transition-colors', errors.name && 'border-destructive')} />
          {name && <p className="text-xs text-muted-foreground">Slug: <span className="font-mono text-foreground">{slugPreview}</span></p>}
          {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium">Description <span className="text-muted-foreground">(optional)</span></label>
          <textarea value={description} onChange={e=>setDescription(e.target.value)} placeholder="A short description…" rows={3}
            className={cn('w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring resize-none transition-colors', errors.description && 'border-destructive')} />
          <div className="flex justify-between text-xs text-muted-foreground"><span>{errors.description}</span><span>{description.length}/200</span></div>
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium flex items-center gap-1.5"><Globe className="h-3.5 w-3.5" /> Region</label>
          <select value={region} onChange={e=>setRegion(e.target.value)}
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring transition-colors">
            {REGIONS.map(r=><option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          <p className="text-xs text-muted-foreground">Choose the region closest to your users for best performance.</p>
        </div>

        <div className="flex gap-3 pt-2">
          <Link href="/dashboard/projects" className="flex-1 text-center border border-border hover:border-foreground/30 rounded-lg py-2.5 text-sm transition-colors">Cancel</Link>
          <button type="submit" disabled={createProject.isPending || !name.trim()}
            className="flex-1 flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg py-2.5 text-sm font-medium transition-colors disabled:opacity-50">
            {createProject.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Create Project
          </button>
        </div>
      </form>
    </div>
  );
}
