import * as React from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  CalendarHeart,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  MapPin,
  Menu,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  User,
  UserCheck,
  Users,
  UsersRound,
  MailCheck,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { Button } from '@/components/ui/button';
import { cn, getInitials } from '@/lib/utils';
import { useAuthStore } from '@/store/useAuthStore';
import { useBackendSync } from '@/store/useBackendSync';
import { useUiStore } from '@/store/useUiStore';
import { EMPTY_LIST, useWeddingStore } from '@/store/useWeddingStore';
import { formatDistanceToNow } from 'date-fns';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'WORKSPACE',
    items: [
      { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/dashboard/events', label: 'Events', icon: CalendarHeart },
      { to: '/dashboard/guests', label: 'Guests', icon: Users },
      { to: '/dashboard/families', label: 'Family Groups', icon: UsersRound },
    ],
  },
  {
    title: 'SEATING INTELLIGENCE',
    items: [
      { to: '/dashboard/seating', label: 'Seating Planner', icon: LayoutGrid },
      { to: '/dashboard/venue', label: 'Venue Layout', icon: MapPin },
      { to: '/dashboard/constraints', label: 'Constraints', icon: ShieldAlert },
      { to: '/dashboard/optimization', label: 'Optimization', icon: Sparkles },
    ],
  },
  {
    title: 'EVENT OPERATIONS',
    items: [
      { to: '/dashboard/rsvp', label: 'RSVP Management', icon: MailCheck },
      { to: '/dashboard/check-in', label: 'Guest Check-in', icon: UserCheck },
      { to: '/dashboard/reports', label: 'Reports', icon: BarChart3 },
    ],
  },
  {
    title: 'ACCOUNT',
    items: [
      { to: '/dashboard/settings', label: 'Settings', icon: Settings },
      { to: '/dashboard/profile', label: 'Profile', icon: User },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Overview',
  '/dashboard/events': 'Events',
  '/dashboard/guests': 'Guest Management',
  '/dashboard/families': 'Family Groups',
  '/dashboard/seating': 'Interactive Seating Planner',
  '/dashboard/venue': 'Venue Layout Editor',
  '/dashboard/constraints': 'Seating Constraints',
  '/dashboard/optimization': 'Optimization Results',
  '/dashboard/rsvp': 'RSVP Management',
  '/dashboard/check-in': 'Guest Check-in',
  '/dashboard/reports': 'Reports & Analytics',
  '/dashboard/settings': 'Application Settings',
  '/dashboard/profile': 'User Profile',
};

export function DashboardLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const mobileNavOpen = useUiStore((s) => s.mobileNavOpen);
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);
  const globalSearch = useUiStore((s) => s.globalSearch);
  const setGlobalSearch = useUiStore((s) => s.setGlobalSearch);

  const events = useWeddingStore((s) => s.events);
  const activeEventId = useWeddingStore((s) => s.activeEventId);
  const setActiveEvent = useWeddingStore((s) => s.setActiveEvent);
  const activities = useWeddingStore((s) => s.activitiesByEvent[activeEventId] ?? EMPTY_LIST);
  const pendingProposal = useWeddingStore((s) => s.pendingProposal);
  const backendSync = useBackendSync();

  const [notifOpen, setNotifOpen] = React.useState(false);
  const [profileOpen, setProfileOpen] = React.useState(false);

  React.useEffect(() => {
    setMobileNavOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
  }, [pathname, setMobileNavOpen]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (globalSearch.trim()) {
      navigate('/dashboard/guests');
    }
  };

  const currentPageTitle = ROUTE_TITLES[pathname] ?? 'Dashboard';

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-[#242424] text-[#FAF8F3]">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
        <Link to="/" aria-label="ShaadiSync public site">
          <BrandLogo variant="light" collapsed={!isMobile && sidebarCollapsed} />
        </Link>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-[#FAF8F3]/75 hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-lg p-1.5 text-[#FAF8F3]/70 hover:bg-white/10 hover:text-white"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Dashboard navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            {(!sidebarCollapsed || isMobile) && (
              <p className="mb-2 px-2.5 text-[10px] font-semibold tracking-[0.16em] text-[#FAF8F3]/45">
                {group.title}
              </p>
            )}
            <div className="space-y-1">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  title={sidebarCollapsed && !isMobile ? item.label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-[#C5A059] text-[#242424] shadow-sm'
                        : 'text-[#FAF8F3]/75 hover:bg-white/10 hover:text-white',
                      sidebarCollapsed && !isMobile && 'justify-center px-2',
                    )
                  }
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  {(!sidebarCollapsed || isMobile) && <span className="truncate">{item.label}</span>}
                </NavLink>
              ))}
            </div>
          </div>
        ))}

        <div className="border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={handleLogout}
            title={sidebarCollapsed && !isMobile ? 'Logout' : undefined}
            className={cn(
              'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[#FAF8F3]/75 hover:bg-[#DC5555]/20 hover:text-[#FCA5A5] transition-colors',
              sidebarCollapsed && !isMobile && 'justify-center px-2',
            )}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {(!sidebarCollapsed || isMobile) && <span>Logout</span>}
          </button>
        </div>
      </nav>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FAF8F3] text-[#242424]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 border-r border-[#E8DFD0] transition-all duration-200',
          sidebarCollapsed ? 'w-[76px]' : 'w-[250px]',
        )}
      >
        <div className="sticky top-0 h-screen">{renderSidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[260px] max-w-[85vw]">{renderSidebarContent(true)}</div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#E8DFD0] bg-white/95 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E8DFD0] text-[#242424] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
              <Link to="/dashboard" className="hidden text-[#737373] hover:text-[#242424] sm:inline">
                Workspace
              </Link>
              <span className="hidden text-[#737373] sm:inline">/</span>
              <span className="truncate font-heading font-semibold text-[#242424]">
                {currentPageTitle}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Event Selector */}
            <select
              aria-label="Select active wedding event"
              value={activeEventId}
              onChange={(e) => setActiveEvent(e.target.value)}
              className="hidden h-9 max-w-[210px] rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] px-2.5 text-xs font-medium text-[#242424] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] md:block"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>

            {/* Global Search */}
            <form onSubmit={handleGlobalSearchSubmit} className="relative hidden sm:block">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#737373]" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search guests..."
                aria-label="Global guest search"
                className="h-9 w-44 rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] pl-8 pr-3 text-xs text-[#242424] placeholder:text-[#737373] focus:w-56 focus:border-[#C5A059] focus:outline-none transition-all"
              />
            </form>

            {/* Notifications */}
            <div className="relative">
              <Button
                variant="outline"
                size="icon"
                className="h-9 w-9 relative"
                aria-label="Notifications"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
              >
                <Bell className="h-4 w-4" />
                {(activities.length > 0 || pendingProposal) && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#C5A059]" />
                )}
              </Button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-[14px] border border-[#E8DFD0] bg-white p-3 shadow-elevated z-50">
                  <div className="mb-2 flex items-center justify-between border-b border-[#E8DFD0] pb-2">
                    <span className="font-heading text-xs font-semibold">Recent Activity</span>
                    <span className="text-[11px] text-[#737373]">{activities.length} logs</span>
                  </div>
                  <div className="max-h-64 space-y-2 overflow-y-auto">
                    {activities.slice(0, 6).map((act) => (
                      <div key={act.id} className="rounded-lg bg-[#FAF8F3] p-2.5 text-xs">
                        <p className="font-semibold text-[#242424]">{act.title}</p>
                        <p className="mt-0.5 text-[#737373]">{act.description}</p>
                        <p className="mt-1 text-[10px] text-[#8C6B2D]">
                          {formatDistanceToNow(new Date(act.timestamp), { addSuffix: true })}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                aria-label="Account menu"
                className="flex items-center gap-2 rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] px-2 py-1 hover:border-[#C5A059]"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#242424] text-xs font-semibold text-[#C5A059]">
                  {getInitials(user?.fullName ?? 'EP')}
                </span>
                <span className="hidden max-w-[110px] truncate text-xs font-medium lg:inline">
                  {user?.fullName ?? 'Event Planner'}
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-[14px] border border-[#E8DFD0] bg-white p-2 shadow-elevated z-50">
                  <div className="border-b border-[#E8DFD0] px-3 py-2">
                    <p className="text-xs font-semibold text-[#242424]">{user?.fullName}</p>
                    <p className="truncate text-[11px] text-[#737373]">{user?.email}</p>
                  </div>
                  <Link
                    to="/dashboard/profile"
                    className="mt-1 block rounded-lg px-3 py-2 text-xs font-medium hover:bg-[#FAF8F3]"
                  >
                    Profile
                  </Link>
                  <Link
                    to="/dashboard/settings"
                    className="block rounded-lg px-3 py-2 text-xs font-medium hover:bg-[#FAF8F3]"
                  >
                    Settings
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-1 w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-[#DC5555] hover:bg-[#DC5555]/10"
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          {backendSync.isBackend && backendSync.error && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DC5555]/30 bg-[#DC5555]/5 px-4 py-2.5 text-xs text-[#DC5555]">
              <span>Backend sync error: {backendSync.error}</span>
              <button
                type="button"
                onClick={() => void backendSync.refreshActiveEvent()}
                className="font-semibold underline"
              >
                Retry
              </button>
            </div>
          )}
          {backendSync.isBackend && backendSync.isLoading && (
            <div className="mb-4 rounded-xl border border-[#E8DFD0] bg-white px-4 py-2 text-xs text-[#737373]">
              Syncing live event data from server...
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
