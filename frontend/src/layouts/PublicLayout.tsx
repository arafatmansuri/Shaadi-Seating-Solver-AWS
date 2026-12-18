import * as React from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { Button } from '@/components/ui/button';
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { to: '/features', label: 'Features' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/demo', label: 'Live Demo' },
  { to: '/table-finder', label: 'Table Finder' },
];

export function PublicLayout() {
  const [scrolled, setScrolled] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [legalDoc, setLegalDoc] = React.useState<'privacy' | 'terms' | null>(null);
  const { pathname } = useLocation();

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F3] text-[#242424]">
      <header
        className={cn(
          'sticky top-0 z-40 w-full transition-all duration-200',
          scrolled
            ? 'border-b border-[#E8DFD0] bg-[#FAF8F3]/95 backdrop-blur-md shadow-sm'
            : 'bg-[#FAF8F3]/80 backdrop-blur-sm',
        )}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="ShaadiSync Home">
            <BrandLogo />
          </Link>

          <nav className="hidden items-center gap-7 md:flex" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'text-sm font-medium transition-colors',
                    isActive ? 'text-[#8C6B2D]' : 'text-[#242424]/80 hover:text-[#242424]',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link to="/login">
              <Button variant="ghost" size="sm">
                Login
              </Button>
            </Link>
            <Link to="/signup">
              <Button size="sm">Get Started</Button>
            </Link>
          </div>

          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E8DFD0] bg-white text-[#242424] md:hidden"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-[#E8DFD0] bg-white px-4 py-4 md:hidden">
            <nav className="flex flex-col space-y-2" aria-label="Mobile navigation">
              {NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'rounded-xl px-3 py-2.5 text-sm font-medium',
                      isActive ? 'bg-[#F5EEDB] text-[#8C6B2D]' : 'text-[#242424] hover:bg-[#FAF8F3]',
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="flex gap-2 pt-2">
                <Link to="/login" className="flex-1">
                  <Button variant="outline" className="w-full">
                    Login
                  </Button>
                </Link>
                <Link to="/signup" className="flex-1">
                  <Button className="w-full">Get Started</Button>
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-[#E8DFD0] bg-[#242424] text-[#FAF8F3]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-4">
            <div className="space-y-3">
              <BrandLogo variant="light" />
              <p className="text-sm text-[#FAF8F3]/70">
                Where Tradition Meets Intelligence. Precision seating optimization and guest
                operations for modern luxury weddings.
              </p>
              <p className="text-xs text-[#C5A059]">AWS Winter Hackathon Prototype</p>
            </div>

            <div>
              <h4 className="font-heading text-sm font-semibold text-[#FAF8F3]">Product</h4>
              <ul className="mt-3 space-y-2 text-sm text-[#FAF8F3]/75">
                <li>
                  <Link to="/features" className="hover:text-[#C5A059]">
                    Features
                  </Link>
                </li>
                <li>
                  <Link to="/how-it-works" className="hover:text-[#C5A059]">
                    How It Works
                  </Link>
                </li>
                <li>
                  <Link to="/pricing" className="hover:text-[#C5A059]">
                    Pricing
                  </Link>
                </li>
                <li>
                  <Link to="/demo" className="hover:text-[#C5A059]">
                    Live Demo
                  </Link>
                </li>
                <li>
                  <Link to="/table-finder" className="hover:text-[#C5A059]">
                    Guest Table Finder
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-heading text-sm font-semibold text-[#FAF8F3]">Company</h4>
              <ul className="mt-3 space-y-2 text-sm text-[#FAF8F3]/75">
                <li>Built for Wedding Planners &amp; Hospitality</li>
                <li>Planned Cloud Architecture on AWS</li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLegalDoc('privacy')}
                    className="hover:text-[#C5A059]"
                  >
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLegalDoc('terms')}
                    className="hover:text-[#C5A059]"
                  >
                    Terms of Service
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-heading text-sm font-semibold text-[#FAF8F3]">Contact</h4>
              <ul className="mt-3 space-y-2 text-sm text-[#FAF8F3]/75">
                <li>hello@shaadisync.demo</li>
                <li>Mumbai &amp; Bengaluru, India</li>
                <li className="pt-2">
                  <Link to="/login">
                    <Button size="sm" variant="default">
                      Open Planner Console
                    </Button>
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-[#FAF8F3]/60 sm:flex-row">
            <p>© {new Date().getFullYear()} ShaadiSync. All rights reserved.</p>
            <p>Demo mode uses synthetic local data. No external credentials required.</p>
          </div>
        </div>
      </footer>

      <Dialog open={legalDoc !== null} onOpenChange={() => setLegalDoc(null)}>
        <DialogHeader>
          <DialogTitle>
            {legalDoc === 'privacy' ? 'Privacy Policy (Placeholder)' : 'Terms of Service (Placeholder)'}
          </DialogTitle>
          <DialogDescription>
            {legalDoc === 'privacy'
              ? 'ShaadiSync processes synthetic guest data strictly inside your browser LocalStorage during demo mode. Future production deployments isolate tenant data per event with role-based access controls.'
              : 'This interface is a frontend demonstration prototype built for the AWS Winter Hackathon. Proposed pricing tiers and planned AWS integrations are illustrative and non-binding.'}
          </DialogDescription>
        </DialogHeader>
      </Dialog>
    </div>
  );
}
