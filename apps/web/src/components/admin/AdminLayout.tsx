'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';
import { NAVIGATION_ITEMS } from '@/config/navigation';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Users,
  Ticket,
  Star,
  Image as ImageIcon,
  Video,
  Settings,
  LogOut,
  Menu,
  X,
  Shield,
  FileText,
  UserCog,
  ChevronRight,
  HelpCircle,
  TrendingUp,
  Activity,
  AlertTriangle,
  Upload,
  Radio,
  Zap,
  Split,
  Store,
  Sparkles,
} from 'lucide-react';
import { NotificationCenter } from './NotificationCenter';
import { io } from 'socket.io-client';

const iconMap: Record<string, any> = {
  Dashboard: LayoutDashboard,
  Observability: Activity,
  Webhooks: Radio,
  'A/B Testing': Split,
  'Vendor Approvals': Store,
  'Audit Logs': FileText,
  'Active Sessions': Users,
  'Audit Dashboard': LayoutDashboard,
  Orders: ShoppingBag,
  Products: Package,
  'Bulk CSV Manager': Upload,
  'Users List': Users,
  'User Management': UserCog,
  'Roles Matrix': Shield,
  Analytics: TrendingUp,
  'Live View': Activity,
  'Inventory Alerts': AlertTriangle,
  Coupons: Ticket,
  'Flash Sales': Zap,
  Reviews: Star,
  'UGC Moderation': ImageIcon,
  'Support Tickets': HelpCircle,
  'Live Shopping': Video,
  Settings: Settings,
};

function getNavIcon(label: string) {
  return iconMap[label] || FileText;
}

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const locale = pathname?.split('/')[1] || 'en';
  const { user, logout, hydrate } = useAuthStore();
  const isSuperAdmin = user?.role === 'super_admin';

  useEffect(() => {
    hydrate();
  }, []);

  useEffect(() => {
    const socketUrl =
      process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const socket = io(socketUrl, {
      path: '/socket.io',
      transports: ['websocket'],
    });

    socket.on('new_ticket', (data) => {
      console.log('🔔 New ticket notification:', data);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  useEffect(() => {
    if (user && user.role !== 'admin' && user.role !== 'super_admin') {
      router.push(`/${locale}`);
    }
  }, [user, router, locale]);

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-muted-foreground">Loading Admin Console...</p>
        </div>
      </div>
    );
  }

  if (user.role !== 'admin' && user.role !== 'super_admin') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-red-500 font-medium">Access denied. Admin privileges required.</p>
      </div>
    );
  }

  const handleLogout = async () => {
    await logout();
    router.push(`/${locale}`);
  };

  const navSections = isSuperAdmin
    ? NAVIGATION_ITEMS.super_admin
    : NAVIGATION_ITEMS.admin;

  const renderNavContent = () => (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-6 py-5 border-b border-border/40 shrink-0">
        <Link
          href={`/${locale}/admin/dashboard`}
          onClick={() => setIsSidebarOpen(false)}
          className="flex items-center gap-3 group"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-primary to-amber-500 flex items-center justify-center text-white shadow-md shadow-primary/20">
            <Sparkles size={20} />
          </div>
          <div className="flex flex-col">
            <span className="font-bold text-base text-foreground tracking-tight group-hover:text-primary transition-colors">
              Beauty Parlé
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
              {isSuperAdmin ? 'Super Admin' : 'Admin Portal'}
            </span>
          </div>
        </Link>
        <button
          onClick={() => setIsSidebarOpen(false)}
          className="md:hidden p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent/50"
        >
          <X size={20} />
        </button>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
        {navSections.map((section, idx) => (
          <div key={idx} className="space-y-1.5">
            <h3 className="px-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              {section.section}
            </h3>
            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = getNavIcon(item.label);
                const hrefWithLocale = `/${locale}${item.href}`;
                const isActive =
                  pathname === hrefWithLocale ||
                  (item.href !== '/admin/dashboard' &&
                    pathname?.startsWith(hrefWithLocale));

                return (
                  <Link
                    key={item.href}
                    href={hrefWithLocale}
                    onClick={() => setIsSidebarOpen(false)}
                    className={`
                      flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-all duration-200 group
                      ${
                        isActive
                          ? 'bg-primary text-primary-foreground shadow-md shadow-primary/25 font-medium'
                          : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
                      }
                    `}
                  >
                    <Icon
                      size={18}
                      className={
                        isActive ? 'text-primary-foreground' : 'group-hover:text-foreground'
                      }
                    />
                    <span className="flex-1 truncate">{item.label}</span>
                    {isActive && (
                      <ChevronRight
                        size={14}
                        className="text-primary-foreground/70"
                      />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User Footer & Sign Out */}
      <div className="p-4 border-t border-border/40 shrink-0 bg-card/40">
        <div className="flex items-center gap-3 px-2 py-2 mb-2">
          <div className="w-8 h-8 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs uppercase border border-primary/30">
            {user.name ? user.name.charAt(0) : 'A'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-foreground truncate">
              {user.name}
            </p>
            <p className="text-[10px] text-muted-foreground truncate">
              {user.email}
            </p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-red-500 hover:bg-red-500/10 transition-colors"
        >
          <LogOut size={16} />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden md:flex flex-col w-64 border-r border-border/40 bg-card/60 backdrop-blur-xl shrink-0 z-30">
        {renderNavContent()}
      </aside>

      {/* Mobile Sliding Drawer & Backdrop */}
      {isSidebarOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden animate-in fade-in duration-200"
            onClick={() => setIsSidebarOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-72 bg-card border-r border-border flex flex-col md:hidden animate-in slide-in-from-left duration-200 shadow-2xl">
            {renderNavContent()}
          </aside>
        </>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <header className="h-16 flex items-center justify-between px-4 md:px-8 bg-card/65 backdrop-blur-md border-b border-border/40 shrink-0 gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="md:hidden p-2 rounded-xl hover:bg-accent text-foreground transition-colors"
              aria-label="Open Navigation Menu"
            >
              <Menu size={22} />
            </button>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-foreground">
                Admin Console
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <NotificationCenter />
          </div>
        </header>

        {/* Scrollable Page Body */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 bg-background/50">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}
