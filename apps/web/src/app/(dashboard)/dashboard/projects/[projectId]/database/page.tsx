'use client';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useTables, useCreateTable, useDeleteTable, ColumnDef } from '@/hooks/useApi';
import { Database, Shield, Table, Clock, Hash, Plus, Trash2, Loader2, Users, GripVertical } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

const COLUMN_TYPES: ColumnDef['type'][] = ['text', 'integer', 'float', 'boolean', 'timestamp', 'uuid', 'json', 'bigint'];

function emptyColumn(): ColumnDef {
  return { name: '', type: 'text', required: false, unique: false };
}

export default function DatabasePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { data: tables = [], isLoading } = useTables(projectId);
  const createTable = useCreateTable(projectId);
  const deleteTable = useDeleteTable(projectId);

  const [showBuilder, setShowBuilder] = useState(false);
  const [tableName, setTableName] = useState('');
  const [tenantScoped, setTenantScoped] = useState(false);
  const [columns, setColumns] = useState<ColumnDef[]>([emptyColumn()]);

  const resetBuilder = () => {
    setTableName('');
    setTenantScoped(false);
    setColumns([emptyColumn()]);
    setShowBuilder(false);
  };

  const updateColumn = (i: number, patch: Partial<ColumnDef>) =>
    setColumns((cols) => cols.map((c, idx) => (idx === i ? { ...c, ...patch } : c)));

  const removeColumn = (i: number) => setColumns((cols) => cols.filter((_, idx) => idx !== i));

  const handleCreate = async () => {
    const name = tableName.trim();
    if (!name) { toast.error('Give your table a name'); return; }
    if (!/^[a-z][a-z0-9_]*$/.test(name)) { toast.error('Use lowercase letters, numbers, and underscores, starting with a letter'); return; }
    const cleanCols = columns.filter((c) => c.name.trim());
    if (cleanCols.length === 0) { toast.error('Add at least one field'); return; }
    const names = cleanCols.map((c) => c.name.trim());
    if (new Set(names).size !== names.length) { toast.error('Field names must be unique'); return; }

    try {
      await createTable.mutateAsync({ name, columns: cleanCols.map((c) => ({ ...c, name: c.name.trim() })), tenantScoped });
      toast.success(`Created table "${name}"`);
      resetBuilder();
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? 'Failed to create table');
    }
  };

  const handleDelete = async (name: string) => {
    if (!confirm(`Delete table "${name}" and all its rows? This can't be undone.`)) return;
    try { await deleteTable.mutateAsync(name); toast.success(`Deleted "${name}"`); }
    catch { toast.error('Failed to delete table'); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Database</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{tables.length} table{tables.length !== 1 ? 's' : ''}</p>
        </div>
        {!showBuilder && (
          <button onClick={() => setShowBuilder(true)} className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium transition-colors">
            <Plus className="h-4 w-4" /> New Table
          </button>
        )}
      </div>

      {showBuilder && (
        <div className="bg-card border border-border rounded-xl p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Build a table</h3>
            <span className="text-xs text-muted-foreground">No code needed — pick fields and types below</span>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Table name</label>
            <input
              autoFocus value={tableName} onChange={(e) => setTableName(e.target.value)}
              placeholder="e.g. orders, products, customers"
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm font-mono outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">Fields</label>
            <div className="space-y-2">
              {columns.map((col, i) => (
                <div key={i} className="flex items-center gap-2 bg-background border border-border rounded-lg p-2">
                  <GripVertical className="h-4 w-4 text-muted-foreground/50 shrink-0" />
                  <input
                    value={col.name} onChange={(e) => updateColumn(i, { name: e.target.value })}
                    placeholder="field_name" className="flex-1 min-w-0 bg-transparent text-sm font-mono outline-none placeholder:text-muted-foreground"
                  />
                  <select
                    value={col.type} onChange={(e) => updateColumn(i, { type: e.target.value as ColumnDef['type'] })}
                    className="rounded-md border border-border bg-card px-2 py-1 text-xs outline-none focus:ring-2 focus:ring-ring"
                  >
                    {COLUMN_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <label className="flex items-center gap-1 text-xs text-muted-foreground cursor-pointer shrink-0">
                    <input type="checkbox" checked={!!col.required} onChange={(e) => updateColumn(i, { required: e.target.checked })} className="accent-primary" />
                    required
                  </label>
                  <label className="flex items-center gap-1 text-xs text-muted-foreground cursor-pointer shrink-0">
                    <input type="checkbox" checked={!!col.unique} onChange={(e) => updateColumn(i, { unique: e.target.checked })} className="accent-primary" />
                    unique
                  </label>
                  <button onClick={() => removeColumn(i)} disabled={columns.length === 1} className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive disabled:opacity-30 transition-colors shrink-0">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <button onClick={() => setColumns((c) => [...c, emptyColumn()])} className="flex items-center gap-1.5 text-xs text-primary hover:underline">
              <Plus className="h-3.5 w-3.5" /> Add field
            </button>
          </div>

          <label className="flex items-start gap-2.5 bg-background border border-border rounded-lg p-3 cursor-pointer">
            <input type="checkbox" checked={tenantScoped} onChange={(e) => setTenantScoped(e.target.checked)} className="accent-primary mt-0.5" />
            <span>
              <span className="flex items-center gap-1.5 text-sm font-medium"><Users className="h-3.5 w-3.5" /> Multi-tenant table</span>
              <span className="block text-xs text-muted-foreground mt-0.5">Adds a tenant_id field automatically. Every API request to this table will need an <code className="font-mono bg-muted px-1 rounded">x-tenant-id</code> header, so each of your end-users only ever sees their own rows.</span>
            </span>
          </label>

          <div className="flex gap-2">
            <button onClick={resetBuilder} className="flex-1 border border-border hover:border-foreground/30 rounded-lg py-2 text-sm transition-colors">Cancel</button>
            <button onClick={handleCreate} disabled={createTable.isPending} className="flex-1 flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg py-2 text-sm font-medium disabled:opacity-50">
              {createTable.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Create Table
            </button>
          </div>
        </div>
      )}

      <div className="bg-card border border-border rounded-xl p-4 text-xs">
        <div className="font-medium text-sm mb-2">Auto-generated REST API</div>
        <div className="space-y-1 font-mono text-muted-foreground">
          <div><span className="text-green-400">GET </span>  /v1/db/{'{projectId}'}/{'{table}'}</div>
          <div><span className="text-blue-400">POST</span>  /v1/db/{'{projectId}'}/{'{table}'}</div>
          <div><span className="text-yellow-400">PATCH</span> /v1/db/{'{projectId}'}/{'{table}'}/{'{id}'}</div>
          <div><span className="text-red-400">DEL </span>  /v1/db/{'{projectId}'}/{'{table}'}/{'{id}'}</div>
        </div>
        <p className="text-muted-foreground mt-2">Authenticate with an API key (Settings → API Keys) using the <code className="font-mono bg-muted px-1 rounded">x-api-key</code> header.</p>
      </div>

      {isLoading ? <div className="space-y-3">{[1,2,3].map(i=><div key={i} className="h-16 bg-card border border-border rounded-xl animate-pulse"/>)}</div>
      : tables.length===0 && !showBuilder ? (
        <div className="border border-dashed border-border rounded-xl p-12 text-center">
          <Database className="h-10 w-10 text-muted-foreground mx-auto mb-3"/>
          <h3 className="font-medium mb-1">No tables yet</h3>
          <p className="text-sm text-muted-foreground max-w-sm mx-auto">Build your first table above — no code required.</p>
        </div>
      ) : tables.length > 0 && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b border-border"><tr>{['Table Name','Rows','RLS','Created',''].map(h=><th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-border">
              {tables.map(t=>(
                <tr key={t.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3"><div className="flex items-center gap-2.5"><div className="h-7 w-7 rounded-lg bg-purple-500/10 flex items-center justify-center"><Table className="h-3.5 w-3.5 text-purple-400"/></div><div><div className="font-medium">{t.displayName}</div><div className="text-xs text-muted-foreground font-mono">{t.name}</div></div></div></td>
                  <td className="px-4 py-3 text-muted-foreground"><div className="flex items-center gap-1.5"><Hash className="h-3.5 w-3.5"/>{t.rowCount?.toLocaleString()??0}</div></td>
                  <td className="px-4 py-3">{t.rlsEnabled?<span className="flex items-center gap-1 text-green-400 text-xs"><Shield className="h-3 w-3"/>Enabled</span>:<span className="text-xs text-muted-foreground">Disabled</span>}</td>
                  <td className="px-4 py-3 text-muted-foreground text-xs"><div className="flex items-center gap-1.5"><Clock className="h-3 w-3"/>{new Date(t.createdAt).toLocaleDateString()}</div></td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => handleDelete(t.name)} className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
