'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/auth-store';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import { Loader2, Save, Lock, User, AlertTriangle, Bell, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePushSubscription } from '@/hooks/usePushSubscription';

export default function AccountSettingsPage() {
  const { user, updateUser, logout } = useAuthStore();
  const router = useRouter();
  const [name, setName] = useState(user?.name ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confPw, setConfPw] = useState('');
  const [savingPw, setSavingPw] = useState(false);
  const [deleteInput, setDeleteInput] = useState('');
  const [deletingAcc, setDeletingAcc] = useState(false);
  const { permission, subscribed, subscribe } = usePushSubscription();
  const [enablingPush, setEnablingPush] = useState(false);

  const handleEnablePush = async () => {
    setEnablingPush(true);
    try {
      const ok = await subscribe();
      if (ok) toast.success('Notifications enabled');
      else toast.error('Permission was not granted');
    } catch (e: any) {
      toast.error(e?.message ?? 'Failed to enable notifications');
    } finally {
      setEnablingPush(false);
    }
  };

  const handleProfile = async () => {
    if (!name.trim()) return;
    setSavingProfile(true);
    try {
      const { data } = await api.patch('/auth/profile', { name: name.trim() });
      updateUser({ name: data.name });
      toast.success('Profile updated');
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? 'Failed to update');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePassword = async () => {
    if (newPw !== confPw) {
      toast.error('New passwords do not match');
      return;
    }
    if (newPw.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    setSavingPw(true);
    try {
      await api.patch('/auth/password', { currentPassword: curPw, newPassword: newPw });
      toast.success('Password changed — please log in again');
      setCurPw('');
      setNewPw('');
      setConfPw('');
      await logout();
      router.push('/auth/login');
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? 'Failed to change password');
    } finally {
      setSavingPw(false);
    }
  };

  const handleDelete = async () => {
    if (deleteInput !== user?.email) return;
    setDeletingAcc(true);
    try {
      await api.delete('/auth/account');
      toast.success('Account deleted');
      await logout();
      router.push('/');
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? 'Failed to delete account');
    } finally {
      setDeletingAcc(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-bold">Account Settings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Manage your profile and security</p>
      </div>

      {/* Profile */}
      <div className="bg-card border border-border rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-semibold">Profile</h2>
        </div>
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-full bg-gradient-to-br from-primary/40 to-accent/40 flex items-center justify-center text-xl font-bold">
            {user?.name?.charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="font-medium text-sm">{user?.name}</p>
            <p className="text-xs text-muted-foreground">{user?.email}</p>
            {!user?.emailVerified && (
              <span className="text-xs text-yellow-400 bg-yellow-500/10 px-2 py-0.5 rounded-full mt-1 inline-block">
                Email not verified
              </span>
            )}
          </div>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Full Name</label>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-muted-foreground">Email</label>
          <input
            value={user?.email ?? ''}
            disabled
            className="w-full rounded-lg border bg-muted/40 px-3 py-2 text-sm text-muted-foreground cursor-not-allowed"
          />
          <p className="text-xs text-muted-foreground">Email cannot be changed.</p>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-muted-foreground">User ID</label>
          <div className="font-mono text-xs bg-muted/40 rounded-lg px-3 py-2 text-muted-foreground">{user?.id}</div>
        </div>
        <button
          onClick={handleProfile}
          disabled={savingProfile || !name.trim() || name === user?.name}
          className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
        >
          {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save Profile
        </button>
      </div>

      {/* Password */}
      <div className="bg-card border border-border rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-semibold">Change Password</h2>
        </div>
        {[{ v: curPw, s: setCurPw, l: 'Current Password', ac: 'current-password' }, { v: newPw, s: setNewPw, l: 'New Password', ac: 'new-password' }, { v: confPw, s: setConfPw, l: 'Confirm New Password', ac: 'new-password' }].map(
          ({ v, s, l, ac }) => (
            <div key={l} className="space-y-1.5">
              <label className="text-sm font-medium">{l}</label>
              <input
                type="password"
                value={v}
                onChange={e => s(e.target.value)}
                placeholder="••••••••"
                autoComplete={ac}
                className={cn(
                  'w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring',
                  l.includes('Confirm') && confPw && newPw !== confPw && 'border-destructive',
                )}
              />
              {l.includes('Confirm') && confPw && newPw !== confPw && <p className="text-xs text-destructive">Passwords do not match</p>}
            </div>
          ),
        )}
        <button
          onClick={handlePassword}
          disabled={savingPw || !curPw || !newPw || newPw !== confPw}
          className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
        >
          {savingPw ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />} Change Password
        </button>
      </div>

      {/* Notifications */}
      <div className="bg-card border border-border rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-semibold">Push Notifications</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Get notified about payments, team invites, and project activity — even when this tab isn&apos;t open.
        </p>
        {permission === 'unsupported' ? (
          <p className="text-xs text-muted-foreground">Push notifications aren&#39;t supported in this browser.</p>
        ) : permission === 'granted' && subscribed ? (
          <div className="flex items-center gap-2 text-sm text-green-400">
            <Check className="h-4 w-4" /> Notifications are on
          </div>
        ) : permission === 'denied' ? (
          <p className="text-xs text-muted-foreground">
            Notifications are blocked for this site. Enable them in your browser&apos;s site settings to turn this on.
          </p>
        ) : (
          <button
            onClick={handleEnablePush}
            disabled={enablingPush}
            className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
          >
            {enablingPush ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />} Enable Notifications
          </button>
        )}
      </div>

      {/* Danger */}
      <div className="bg-card border border-destructive/40 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-destructive" />
          <h2 className="font-semibold text-destructive">Danger Zone</h2>
        </div>
        <div className="p-4 border border-destructive/20 rounded-lg">
          <h3 className="font-medium text-sm mb-1">Delete Account</h3>
          <p className="text-xs text-muted-foreground mb-4">
            Permanently deletes your account, all owned projects, databases, storage and API keys.
          </p>
          <label className="text-sm font-medium">
            Type <span className="font-mono text-foreground">{user?.email}</span> to confirm
          </label>
          <input
            value={deleteInput}
            onChange={e => setDeleteInput(e.target.value)}
            placeholder={user?.email}
            className="w-full mt-1.5 mb-3 rounded-lg border border-destructive/30 bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-destructive"
          />
          <button
            onClick={handleDelete}
            disabled={deleteInput !== user?.email || deletingAcc}
            className="flex items-center gap-2 bg-destructive hover:bg-destructive/90 text-destructive-foreground px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-40"
          >
            {deletingAcc && <Loader2 className="h-4 w-4 animate-spin" />} Delete My Account
          </button>
        </div>
      </div>
    </div>
  );
}

