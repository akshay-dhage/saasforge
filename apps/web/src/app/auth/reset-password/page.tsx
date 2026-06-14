'use client';
import { useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import Link from 'next/link';
import { Loader2, Lock, CheckCircle2, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

function ResetForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get('token');
  const [pw, setPw] = useState(''); const [conf, setConf] = useState('');
  const [loading, setLoading] = useState(false); const [done, setDone] = useState(false);

  if (!token) return (
    <div className="text-center space-y-4">
      <div className="h-12 w-12 rounded-full bg-destructive/10 flex items-center justify-center mx-auto"><AlertCircle className="h-6 w-6 text-destructive"/></div>
      <h2 className="font-semibold">Invalid Link</h2>
      <p className="text-sm text-muted-foreground">This reset link is invalid or has expired.</p>
      <Link href="/auth/forgot-password" className="inline-block text-sm text-primary hover:underline">Request a new link</Link>
    </div>
  );

  if (done) return (
    <div className="text-center space-y-4">
      <div className="h-12 w-12 rounded-full bg-green-500/10 flex items-center justify-center mx-auto"><CheckCircle2 className="h-6 w-6 text-green-400"/></div>
      <h2 className="font-semibold">Password Reset!</h2>
      <p className="text-sm text-muted-foreground">Your password has been updated. Sign in with your new password.</p>
      <Link href="/auth/login" className="block w-full bg-primary hover:bg-primary/90 text-primary-foreground py-2.5 rounded-xl text-sm font-medium text-center transition-colors">Sign in</Link>
    </div>
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) { toast.error('Password must be at least 8 characters'); return; }
    if (pw !== conf) { toast.error('Passwords do not match'); return; }
    setLoading(true);
    try { await api.post('/auth/reset-password', { token, newPassword: pw }); setDone(true); }
    catch(err: any) { toast.error(err?.response?.data?.message ?? 'Invalid or expired token'); }
    finally { setLoading(false); }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <label className="text-sm font-medium">New Password</label>
        <input type="password" value={pw} onChange={e=>setPw(e.target.value)} placeholder="Min. 8 characters" autoFocus autoComplete="new-password"
          className={cn('w-full rounded-xl border bg-background px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-ring transition-colors',pw&&pw.length<8&&'border-destructive')}/>
        {pw && pw.length < 8 && <p className="text-xs text-destructive">At least 8 characters required</p>}
      </div>
      <div className="space-y-1.5">
        <label className="text-sm font-medium">Confirm Password</label>
        <input type="password" value={conf} onChange={e=>setConf(e.target.value)} placeholder="Re-enter password" autoComplete="new-password"
          className={cn('w-full rounded-xl border bg-background px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-ring transition-colors',conf&&pw!==conf&&'border-destructive')}/>
        {conf && pw !== conf && <p className="text-xs text-destructive">Passwords do not match</p>}
      </div>
      <button type="submit" disabled={loading||!pw||!conf||pw!==conf||pw.length<8}
        className="w-full flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground py-3 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50">
        {loading && <Loader2 className="h-4 w-4 animate-spin"/>} Set New Password
      </button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center mx-auto mb-4 shadow-lg shadow-primary/20">
            <Lock className="h-5 w-5 text-white"/>
          </div>
          <h1 className="text-2xl font-bold">Reset Password</h1>
          <p className="text-sm text-muted-foreground mt-2">Enter your new password below</p>
        </div>
        <div className="bg-card border border-border rounded-2xl p-6">
          <Suspense fallback={<div className="h-32 animate-pulse bg-muted rounded-xl"/>}>
            <ResetForm/>
          </Suspense>
        </div>
        <p className="text-center text-xs text-muted-foreground mt-6">
          Remember it? <Link href="/auth/login" className="text-primary hover:underline font-medium">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
