'use client';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useTeam, useInviteTeamMember, useRemoveTeamMember } from '@/hooks/useApi';
import { Users, Plus, Trash2, Loader2, Crown, Shield, User } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/lib/auth-store';

const roleIcon: Record<string,React.ReactNode> = {
  OWNER: <Crown className="h-3.5 w-3.5 text-yellow-400"/>,
  ADMIN: <Shield className="h-3.5 w-3.5 text-blue-400"/>,
  MEMBER: <User className="h-3.5 w-3.5 text-muted-foreground"/>,
};
const roleClass: Record<string,string> = {
  OWNER: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
  ADMIN: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  MEMBER: 'bg-muted text-muted-foreground border-border',
};

export default function TeamPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { user: me } = useAuthStore();
  const { data: members = [], isLoading } = useTeam(projectId);
  const invite = useInviteTeamMember(projectId);
  const remove = useRemoveTeamMember(projectId);
  const [showInvite, setShowInvite] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('MEMBER');

  const myRole = members.find(m=>m.user.id===me?.id)?.role;
  const canManage = myRole==='OWNER'||myRole==='ADMIN';

  const handleInvite = async () => {
    if (!email.trim()) return;
    try { await invite.mutateAsync({ email: email.trim(), role }); toast.success(`Invited ${email}`); setEmail(''); setRole('MEMBER'); setShowInvite(false); }
    catch(e:any) { toast.error(e?.response?.data?.message??'Failed to send invite'); }
  };

  const handleRemove = async (id: string, name: string) => {
    if (!confirm(`Remove ${name}?`)) return;
    try { await remove.mutateAsync(id); toast.success('Member removed'); }
    catch { toast.error('Failed to remove member'); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-xl font-bold">Team</h1><p className="text-sm text-muted-foreground mt-0.5">{members.length} member{members.length!==1?'s':''}</p></div>
        {canManage&&<button onClick={()=>setShowInvite(true)} className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium transition-colors"><Plus className="h-4 w-4"/>Invite Member</button>}
      </div>

      {showInvite&&(
        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <h3 className="font-semibold">Invite Team Member</h3>
          <div className="flex gap-3">
            <input autoFocus type="email" value={email} onChange={e=>setEmail(e.target.value)} onKeyDown={e=>e.key==='Enter'&&handleInvite()}
              placeholder="colleague@example.com" className="flex-1 rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"/>
            <select value={role} onChange={e=>setRole(e.target.value)} className="rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring">
              <option value="MEMBER">Member</option><option value="ADMIN">Admin</option>
            </select>
          </div>
          <div className="flex gap-2">
            <button onClick={()=>setShowInvite(false)} className="flex-1 border border-border hover:border-foreground/30 rounded-lg py-2 text-sm transition-colors">Cancel</button>
            <button onClick={handleInvite} disabled={invite.isPending||!email.trim()}
              className="flex-1 flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg py-2 text-sm font-medium disabled:opacity-50">
              {invite.isPending&&<Loader2 className="h-3.5 w-3.5 animate-spin"/>} Send Invite
            </button>
          </div>
        </div>
      )}

      {isLoading ? <div className="space-y-3">{[1,2,3].map(i=><div key={i} className="h-16 bg-card border border-border rounded-xl animate-pulse"/>)}</div>
      : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="divide-y divide-border">
            {members.map(m=>{
              const isMe = m.user.id===me?.id;
              const isOwner = m.role==='OWNER';
              return (
                <div key={m.id} className="flex items-center gap-4 p-4">
                  <div className="h-9 w-9 rounded-full bg-gradient-to-br from-primary/30 to-accent/30 flex items-center justify-center text-sm font-semibold shrink-0">
                    {m.user.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm truncate">{m.user.name}</span>
                      {isMe&&<span className="text-xs bg-muted px-1.5 py-0.5 rounded text-muted-foreground">you</span>}
                    </div>
                    <span className="text-xs text-muted-foreground">{m.user.email}</span>
                  </div>
                  <div className={cn('flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border', roleClass[m.role]??roleClass.MEMBER)}>
                    {roleIcon[m.role]}{m.role.charAt(0)+m.role.slice(1).toLowerCase()}
                  </div>
                  {canManage&&!isOwner&&!isMe&&(
                    <button onClick={()=>handleRemove(m.id,m.user.name)} className="p-2 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors">
                      <Trash2 className="h-3.5 w-3.5"/>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="bg-card border border-border rounded-xl p-4">
        <h3 className="font-medium text-sm mb-3">Role Permissions</h3>
        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          {[{r:'OWNER',d:'Full access. Can delete project and manage billing.'},
            {r:'ADMIN',d:'Manage members, API keys, database, and storage.'},
            {r:'MEMBER',d:'Read/write access to database and storage.'}].map(({r,d})=>(
            <div key={r} className="space-y-1">
              <div className={cn('inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-xs font-medium',roleClass[r])}>{roleIcon[r]}{r.charAt(0)+r.slice(1).toLowerCase()}</div>
              <p className="text-muted-foreground leading-relaxed">{d}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
