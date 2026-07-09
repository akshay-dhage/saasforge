'use client';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useApiKeys, useCreateApiKey, useRevokeApiKey } from '@/hooks/useApi';
import { Key, Plus, Copy, Trash2, Loader2, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

const ALL_SCOPES = ['READ', 'WRITE', 'DELETE', 'ADMIN'];

export default function ApiKeysPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { data: keys = [], isLoading } = useApiKeys(projectId);
  const createKey = useCreateApiKey(projectId);
  const revokeKey = useRevokeApiKey(projectId);
  const [showCreate, setShowCreate] = useState(false);
  const [keyName, setKeyName] = useState('');
  const [scopes, setScopes] = useState<string[]>(['READ']);
  const [createdKey, setCreatedKey] = useState<string | null>(null);

  const active = keys.filter(k => !k.revokedAt);
  const revoked = keys.filter(k => k.revokedAt);

  const activeKeyLabel = active.length === 1 ? 'active key' : 'active keys';

  const handleCreate = async () => {
    if (!keyName.trim() || scopes.length === 0) return;
    try {
      const r = await createKey.mutateAsync({ name: keyName.trim(), scopes });
      setCreatedKey(r.key);
      setKeyName('');
      setScopes(['READ']);
      setShowCreate(false);
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? 'Failed to create key');
    }
  };

  const handleRevoke = async (id: string, name: string) => {
    if (!confirm(`Revoke ${String.fromCharCode(34)}${name}${String.fromCharCode(34)}? This cannot be undone.`)) return;
    try {
      await revokeKey.mutateAsync(id);
      toast.success('Key revoked');
    } catch {
      toast.error('Failed to revoke key');
    }
  };

  const copy = (v: string) => {
    navigator.clipboard.writeText(v);
    toast.success("Copied!");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">API Keys</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {active.length} {activeKeyLabel /* eslint-disable-line react/no-unescaped-entities */}
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          <Plus className="h-4 w-4" />
          New Key
        </button>
      </div>

      {createdKey && (
        <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-4">
          <div className="flex items-start gap-3">
            <CheckCircle className="h-5 w-5 text-green-400 mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-green-400 mb-2">
                Save your key now — it won&#39;t be shown again!
              </p>
              <div className="bg-background/50 rounded-lg px-3 py-2 font-mono text-xs break-all">{createdKey}</div>
              <div className="flex gap-2 mt-2">
                <button
                  onClick={() => copy(createdKey)}
                  className="flex items-center gap-1.5 text-xs bg-green-500/20 hover:bg-green-500/30 text-green-400 px-3 py-1.5 rounded-lg transition-colors"
                >
                  <Copy className="h-3 w-3" />
                  Copy key
                </button>
                <button
                  onClick={() => setCreatedKey(null)}
                  className="text-xs text-muted-foreground hover:text-foreground px-3 py-1.5 rounded-lg transition-colors"
                >
                  I&apos;ve saved it ✓
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showCreate && (
        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <h3 className="font-semibold">Create New API Key</h3>
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Key Name</label>
            <input
              autoFocus
              value={keyName}
              onChange={e => setKeyName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleCreate()}
              placeholder="e.g. production-backend"
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Permissions</label>
            <div className="flex flex-wrap gap-2">
              {ALL_SCOPES.map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setScopes(p => (p.includes(s) ? p.filter(x => x !== s) : [...p, s]))}
                  className={cn(
                    'px-3 py-1 rounded-lg text-xs font-medium border transition-colors',
                    scopes.includes(s)
                      ? 'bg-primary/10 border-primary/40 text-primary'
                      : 'border-border text-muted-foreground hover:border-foreground/30',
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowCreate(false)}
              className="flex-1 border border-border hover:border-foreground/30 rounded-lg py-2 text-sm transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleCreate}
              disabled={createKey.isPending || !keyName.trim() || scopes.length === 0}
              className="flex-1 flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg py-2 text-sm font-medium disabled:opacity-50"
            >
              {createKey.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Create Key
            </button>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">{[1, 2].map(i => <div key={i} className="h-20 bg-card border border-border rounded-xl animate-pulse" />)}</div>
      ) : active.length === 0 && !showCreate ? (
        <div className="border border-dashed border-border rounded-xl p-10 text-center">
          <Key className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
          <h3 className="font-medium mb-1">No API keys</h3>
          <p className="text-sm text-muted-foreground">Create an API key to start making requests.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {active.map(k => (
            <div key={k.id} className="bg-card border border-border rounded-xl p-4 flex items-center gap-4">
              <div className="h-8 w-8 rounded-lg bg-yellow-500/10 flex items-center justify-center shrink-0">
                <Key className="h-4 w-4 text-yellow-400" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-medium text-sm">{k.name}</span>
                  <div className="flex gap-1">
                    {k.scopes.map(s => (
                      <span key={s} className="text-xs bg-muted px-1.5 py-0.5 rounded font-mono">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="font-mono">{k.prefix}•••••••••••••••</span>
                  <span>Created {new Date(k.createdAt).toLocaleDateString()}</span>
                  {k.lastUsedAt && <span>Last used {new Date(k.lastUsedAt).toLocaleDateString()}</span>}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => copy(k.prefix + '...')}
                  className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                  title="Copy prefix"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => handleRevoke(k.id, k.name)}
                  className="p-2 rounded-lg hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive"
                  title="Revoke"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {revoked.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-muted-foreground mb-3">Revoked Keys</h3>
          <div className="space-y-2">
            {revoked.map(k => (
              <div
                key={k.id}
                className="bg-card/50 border border-border/50 rounded-xl p-4 flex items-center gap-4 opacity-40"
              >
                <div className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                  <Key className="h-4 w-4 text-muted-foreground" />
                </div>
                <div>
                  <span className="font-medium text-sm line-through">{k.name}</span>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    Revoked {k.revokedAt ? new Date(k.revokedAt).toLocaleDateString() : '—'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-card border border-border rounded-xl p-4 text-xs text-muted-foreground space-y-1">
        <div className="font-medium text-foreground text-sm mb-2">Using API Keys</div>
        <code className="block bg-muted rounded-lg px-3 py-2 font-mono mt-1">X-API-Key: your-key-here</code>
        <code className="block bg-muted rounded-lg px-3 py-2 font-mono mt-1">Authorization: Bearer your-key-here</code>
      </div>
    </div>
  );
}

