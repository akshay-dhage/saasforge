'use client';
import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useProject, useDeleteProject } from '@/hooks/useApi';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import { Loader2, Trash2, Save, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function ProjectSettingsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const router = useRouter();
  const { data: project, isLoading, refetch } = useProject(projectId);
  const deleteProject = useDeleteProject(projectId);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteInput, setDeleteInput] = useState('');

  useEffect(() => { if (project) { setName(project.name); setDescription(project.description??''); } }, [project]);

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try { await api.patch(`/projects/${projectId}`, { name: name.trim(), description: description.trim()||undefined }); toast.success('Project updated'); refetch(); }
    catch(e:any) { toast.error(e?.response?.data?.message??'Failed to update'); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (deleteInput !== project?.name) return;
    try { await deleteProject.mutateAsync(); toast.success('Project deleted'); router.push('/dashboard/projects'); }
    catch { toast.error('Failed to delete project'); }
  };

  if (isLoading) return <div className="space-y-4">{[1,2].map(i=><div key={i} className="h-40 bg-card border border-border rounded-xl animate-pulse"/>)}</div>;

  return (
    <div className="space-y-6 max-w-2xl">
      <div><h1 className="text-xl font-bold">Project Settings</h1><p className="text-sm text-muted-foreground mt-0.5">Manage settings for {project?.name}</p></div>

      <div className="bg-card border border-border rounded-xl p-6 space-y-4">
        <h2 className="font-semibold">General</h2>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Project Name</label>
          <input value={name} onChange={e=>setName(e.target.value)} className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"/>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Description</label>
          <textarea value={description} onChange={e=>setDescription(e.target.value)} rows={3} className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring resize-none"/>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-muted-foreground">Project ID</label>
          <div className="font-mono text-sm bg-muted/40 rounded-lg px-3 py-2 text-muted-foreground">{projectId}</div>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-muted-foreground">Region</label>
          <div className="font-mono text-sm bg-muted/40 rounded-lg px-3 py-2 text-muted-foreground">{project?.region}</div>
        </div>
        <button onClick={handleSave} disabled={saving||!name.trim()||name===project?.name&&description===(project?.description??'')}
          className={cn('flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50')}>
          {saving?<Loader2 className="h-4 w-4 animate-spin"/>:<Save className="h-4 w-4"/>} Save Changes
        </button>
      </div>

      <div className="bg-card border border-destructive/40 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-destructive"/><h2 className="font-semibold text-destructive">Danger Zone</h2></div>
        <div className="p-4 border border-destructive/20 rounded-lg">
          <h3 className="font-medium text-sm mb-1">Delete this project</h3>
          <p className="text-xs text-muted-foreground mb-4">Permanently deletes all tables, storage, API keys, and team memberships. Irreversible.</p>
          <label className="text-sm font-medium">Type <span className="font-mono text-foreground">{project?.name}</span> to confirm</label>
          <input value={deleteInput} onChange={e=>setDeleteInput(e.target.value)} placeholder={project?.name}
            className="w-full mt-1.5 mb-3 rounded-lg border border-destructive/30 bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-destructive"/>
          <button onClick={handleDelete} disabled={deleteInput!==project?.name||deleteProject.isPending}
            className="flex items-center gap-2 bg-destructive hover:bg-destructive/90 text-destructive-foreground px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-40">
            {deleteProject.isPending&&<Loader2 className="h-4 w-4 animate-spin"/>}<Trash2 className="h-4 w-4"/> Delete Project
          </button>
        </div>
      </div>
    </div>
  );
}
