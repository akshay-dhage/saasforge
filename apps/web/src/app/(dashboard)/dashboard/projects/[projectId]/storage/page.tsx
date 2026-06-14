'use client';
import { useParams } from 'next/navigation';
import { useStorageBuckets } from '@/hooks/useApi';
import { HardDrive, Plus, Lock, Globe, FolderOpen } from 'lucide-react';

export default function StoragePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { data: buckets = [], isLoading } = useStorageBuckets(projectId);
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-xl font-bold">Storage</h1><p className="text-sm text-muted-foreground mt-0.5">{buckets.length} bucket{buckets.length!==1?'s':''}</p></div>
        <button className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium transition-colors"><Plus className="h-4 w-4"/>New Bucket</button>
      </div>
      <div className="bg-card border border-border rounded-xl p-4 text-xs">
        <div className="font-medium text-sm mb-2">Storage API</div>
        <div className="space-y-1 font-mono text-muted-foreground">
          <div><span className="text-blue-400">POST</span> /v1/storage/{'{projectId}'}/{'{bucket}'}/upload</div>
          <div><span className="text-green-400">GET </span> /v1/storage/{'{projectId}'}/{'{bucket}'}/{'{file}'}</div>
          <div><span className="text-yellow-400">GET </span> /v1/storage/{'{projectId}'}/{'{bucket}'}/{'{file}'}/signed</div>
          <div><span className="text-red-400">DEL </span> /v1/storage/{'{projectId}'}/{'{bucket}'}/{'{file}'}</div>
        </div>
      </div>
      {isLoading ? <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{[1,2].map(i=><div key={i} className="h-28 bg-card border border-border rounded-xl animate-pulse"/>)}</div>
      : buckets.length===0 ? (
        <div className="border border-dashed border-border rounded-xl p-12 text-center">
          <HardDrive className="h-10 w-10 text-muted-foreground mx-auto mb-3"/>
          <h3 className="font-medium mb-1">No storage buckets</h3>
          <p className="text-sm text-muted-foreground mb-6">Create a bucket to store files, images, and documents.</p>
          <button className="inline-flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium"><Plus className="h-4 w-4"/>Create Bucket</button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {buckets.map(b=>(
            <div key={b.id} className="bg-card border border-border rounded-xl p-5 hover:border-primary/40 transition-all cursor-pointer group">
              <div className="flex items-start justify-between mb-3">
                <div className="h-9 w-9 rounded-xl bg-cyan-500/10 flex items-center justify-center"><FolderOpen className="h-4 w-4 text-cyan-400"/></div>
                {b.isPublic?<span className="flex items-center gap-1 text-xs text-green-400 bg-green-500/10 px-2 py-0.5 rounded-full"><Globe className="h-3 w-3"/>Public</span>
                :<span className="flex items-center gap-1 text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full"><Lock className="h-3 w-3"/>Private</span>}
              </div>
              <h3 className="font-semibold text-sm group-hover:text-primary transition-colors">{b.name}</h3>
              <p className="text-xs text-muted-foreground mt-1">{b._count?.objects??0} files · {new Date(b.createdAt).toLocaleDateString()}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
