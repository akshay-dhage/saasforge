'use client';
import Link from 'next/link';
import { usePathname, useParams } from 'next/navigation';
import { LayoutDashboard, FolderOpen, Settings, CreditCard, Database, HardDrive, Key, Users, ChevronLeft, Zap, ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';

const mainNav = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { href: '/dashboard/projects', icon: FolderOpen, label: 'Projects' },
  { href: '/dashboard/billing', icon: CreditCard, label: 'Billing' },
  { href: '/dashboard/settings', icon: Settings, label: 'Settings' },
];

const projectNav = [
  { href: '', icon: LayoutDashboard, label: 'Overview' },
  { href: '/database', icon: Database, label: 'Database' },
  { href: '/storage', icon: HardDrive, label: 'Storage' },
  { href: '/api-keys', icon: Key, label: 'API Keys' },
  { href: '/team', icon: Users, label: 'Team' },
  { href: '/settings', icon: Settings, label: 'Settings' },
];

export function Sidebar() {
  const pathname = usePathname();
  const params = useParams();
  const projectId = params?.projectId as string | undefined;
  const base = projectId ? `/dashboard/projects/${projectId}` : '';

  return (
    <aside className="w-60 shrink-0 border-r border-border flex flex-col bg-card/30">
      <div className="h-16 flex items-center px-5 border-b border-border">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-md">
            <Zap className="h-4 w-4 text-white" />
          </div>
          <span className="font-semibold text-sm">Nexus BaaS</span>
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto py-4 px-3 space-y-0.5">
        {projectId ? (
          <>
            <Link href="/dashboard/projects" className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground px-2 py-1.5 rounded transition-colors mb-2">
              <ChevronLeft className="h-3.5 w-3.5" /> All Projects
            </Link>
            <p className="px-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Project</p>
            {projectNav.map((item) => {
              const href = `${base}${item.href}`;
              const active = item.href === '' ? pathname === base : pathname.startsWith(href);
              return (
                <Link key={item.label} href={href} className={cn('flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all', active ? 'bg-primary/10 text-primary font-medium' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50')}>
                  <item.icon className="h-4 w-4 shrink-0" />{item.label}
                </Link>
              );
            })}
            <div className="h-px bg-border my-3 mx-1" />
            <p className="px-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Account</p>
            {mainNav.slice(2).map((item) => (
              <Link key={item.label} href={item.href} className={cn('flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all', pathname === item.href ? 'bg-primary/10 text-primary font-medium' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50')}>
                <item.icon className="h-4 w-4 shrink-0" />{item.label}
              </Link>
            ))}
          </>
        ) : (
          mainNav.map((item) => {
            const active = item.href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(item.href);
            return (
              <Link key={item.label} href={item.href} className={cn('flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all', active ? 'bg-primary/10 text-primary font-medium' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50')}>
                <item.icon className="h-4 w-4 shrink-0" />{item.label}
              </Link>
            );
          })
        )}
      </div>

      <div className="px-3 py-4 border-t border-border">
        <a href="#" className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-all">
          <ExternalLink className="h-4 w-4 shrink-0" /> Documentation
        </a>
      </div>
    </aside>
  );
}
