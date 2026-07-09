'use client';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/lib/auth-store';
import { LogOut, Settings, ChevronDown } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { NotificationBell } from './notification-bell';

function crumbs(p: string) {
  if (p === '/dashboard') return [{ label: 'Dashboard' }];
  if (p.startsWith('/dashboard/projects')) {
    const parts = p.split('/').filter(Boolean);
    if (parts.length === 2) return [{ label: 'Projects' }];
    if (parts.length === 3) return [{ label: 'Projects', href: '/dashboard/projects' }, { label: 'Project' }];
    if (parts.length >= 4) return [
      { label: 'Projects', href: '/dashboard/projects' },
      { label: 'Project', href: `/dashboard/projects/${parts[2]}` },
      { label: parts[3].charAt(0).toUpperCase() + parts[3].slice(1) },
    ];
  }
  if (p === '/dashboard/billing') return [{ label: 'Billing' }];
  if (p === '/dashboard/settings') return [{ label: 'Settings' }];
  return [{ label: 'Dashboard' }];
}

export function Topbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout } = useAuthStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fn = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', fn);
    return () => document.removeEventListener('mousedown', fn);
  }, []);

  const handleLogout = async () => { await logout(); router.push('/auth/login'); };
  const initials = user?.name ? user.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) : 'U';
  const breadcrumbs = crumbs(pathname);

  return (
    <header className="h-16 border-b border-border flex items-center justify-between px-6 shrink-0 bg-background/50 backdrop-blur-sm">
      <nav className="flex items-center gap-1.5 text-sm">
        {breadcrumbs.map((c, i) => (
          <div key={i} className="flex items-center gap-1.5">
            {i > 0 && <span className="text-muted-foreground/40">/</span>}
            {c.href ? <a href={c.href} className="text-muted-foreground hover:text-foreground transition-colors">{c.label}</a>
              : <span className={i === breadcrumbs.length - 1 ? 'font-medium' : 'text-muted-foreground'}>{c.label}</span>}
          </div>
        ))}
      </nav>

      <div className="flex items-center gap-2">
        <NotificationBell />
        <div className="relative" ref={ref}>
        <button onClick={() => setOpen(!open)} className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-muted/50 transition-colors">
          <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary/60 to-accent/60 flex items-center justify-center text-sm font-semibold text-white">{initials}</div>
          <div className="hidden sm:block text-left">
            <p className="text-sm font-medium leading-none">{user?.name}</p>
            <p className="text-xs text-muted-foreground mt-0.5 truncate max-w-[140px]">{user?.email}</p>
          </div>
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </button>

        {open && (
          <div className="absolute right-0 mt-1 w-52 bg-card border border-border rounded-xl shadow-xl z-50 py-1">
            <div className="px-3 py-2.5 border-b border-border">
              <p className="text-sm font-medium">{user?.name}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            </div>
            <button onClick={() => { router.push('/dashboard/settings'); setOpen(false); }} className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors">
              <Settings className="h-4 w-4" /> Settings
            </button>
            <button onClick={handleLogout} className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-destructive hover:bg-destructive/10 transition-colors">
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        )}
        </div>
      </div>
    </header>
  );
}
