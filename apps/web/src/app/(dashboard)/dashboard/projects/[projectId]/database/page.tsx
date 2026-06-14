'use client';
import { useParams } from 'next/navigation';
import { useTables } from '@/hooks/useApi';
import { Database, Shield, Table, Clock, Hash } from 'lucide-react';

export default function DatabasePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { data: tables = [], isLoading } = useTables(projectId);
  return (
    <div className="space-y-6">
      <div><h1 className="text-xl font-bold">Database</h1><p className="text-sm text-muted-foreground mt-0.5">{tables.length} table{tables.length!==1?'s':''}</p></div>
      <div className="bg-card border border-border rounded-xl p-4 text-xs">
        <div className="font-medium text-sm mb-2">Auto-generated REST API</div>
        <div className="space-y-1 font-mono text-muted-foreground">
          <div><span className="text-green-400">GET </span>  /v1/db/{'{projectId}'}/{'{table}'}</div>
          <div><span className="text-blue-400">POST</span>  /v1/db/{'{projectId}'}/{'{table}'}</div>
          <div><span className="text-yellow-400">PATCH</span> /v1/db/{'{projectId}'}/{'{table}'}/{'{id}'}</div>
          <div><span className="text-red-400">DEL </span>  /v1/db/{'{projectId}'}/{'{table}'}/{'{id}'}</div>
        </div>
      </div>
      {isLoading ? <div className="space-y-3">{[1,2,3].map(i=><div key={i} className="h-16 bg-card border border-border rounded-xl animate-pulse"/>)}</div>
      : tables.length===0 ? (
        <div className="border border-dashed border-border rounded-xl p-12 text-center">
          <Database className="h-10 w-10 text-muted-foreground mx-auto mb-3"/>
          <h3 className="font-medium mb-1">No tables yet</h3>
          <p className="text-sm text-muted-foreground max-w-sm mx-auto">Use the API or dashboard to create your first table.</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b border-border"><tr>{['Table Name','Rows','RLS','Created'].map(h=><th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-border">
              {tables.map(t=>(
                <tr key={t.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3"><div className="flex items-center gap-2.5"><div className="h-7 w-7 rounded-lg bg-purple-500/10 flex items-center justify-center"><Table className="h-3.5 w-3.5 text-purple-400"/></div><div><div className="font-medium">{t.displayName}</div><div className="text-xs text-muted-foreground font-mono">{t.name}</div></div></div></td>
                  <td className="px-4 py-3 text-muted-foreground"><div className="flex items-center gap-1.5"><Hash className="h-3.5 w-3.5"/>{t.rowCount?.toLocaleString()??0}</div></td>
                  <td className="px-4 py-3">{t.rlsEnabled?<span className="flex items-center gap-1 text-green-400 text-xs"><Shield className="h-3 w-3"/>Enabled</span>:<span className="text-xs text-muted-foreground">Disabled</span>}</td>
                  <td className="px-4 py-3 text-muted-foreground text-xs"><div className="flex items-center gap-1.5"><Clock className="h-3 w-3"/>{new Date(t.createdAt).toLocaleDateString()}</div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
