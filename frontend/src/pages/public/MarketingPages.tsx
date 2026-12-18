import { Link, useNavigate } from 'react-router-dom';
import {
  Accessibility,
  CheckCircle2,
  Flame,
  LayoutGrid,
  Play,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuthStore } from '@/store/useAuthStore';

export function FeaturesPage() {
  const navigate = useNavigate();
  const loginAsDemo = useAuthStore((s) => s.loginAsDemo);

  const features = [
    {
      icon: Sparkles,
      title: 'Multi-Constraint Heuristic Solver',
      details:
        'Separates hard constraints (capacity, wheelchair access, conflict separation, locked seats) from configurable soft preferences.',
    },
    {
      icon: Users,
      title: '400+ Guest & Family Operations',
      details:
        'Full CRUD directory, bulk RSVP actions, CSV import with row-by-row validation, and family cohesion grouping.',
    },
    {
      icon: LayoutGrid,
      title: 'Interactive Konva Venue Canvas',
      details:
        'Pan, zoom, click tables, inspect individual seats, drag unassigned guests, swap seats, and lock VIP tables.',
    },
    {
      icon: Flame,
      title: 'Winter Thermal Zone Awareness',
      details:
        'Map patio heaters, warm zones, and cold courtyard draughts so elderly guests receive comfortable seating.',
    },
    {
      icon: Accessibility,
      title: 'Strict Accessibility Enforcement',
      details:
        'Wheelchair-required guests are automatically routed to step-free, pathway-connected tables.',
    },
    {
      icon: RefreshCw,
      title: 'Dynamic Last-Minute Reoptimization',
      details:
        'Accept late family confirmations with a before-and-after diff showing exact relocated guests.',
    },
    {
      icon: ShieldAlert,
      title: 'Mandatory Conflict Protection',
      details:
        'Register confidential separation pairs that are enforced during optimization and manual drag moves.',
    },
    {
      icon: CheckCircle2,
      title: 'Check-In & Guest Table Finder',
      details:
        'Desk check-in workflow for staff plus a privacy-safe mobile Table Finder via invitation code.',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <Badge>Platform Capabilities</Badge>
        <h1 className="mt-3 font-display text-4xl font-bold">
          Purpose-Built for Luxury Indian Weddings
        </h1>
        <p className="mt-3 text-base text-[#737373]">
          Every operational screen shares live state so RSVP changes, venue edits, and seating
          constraints stay synchronized across your planning team.
        </p>
      </div>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {features.map((f) => (
          <Card key={f.title}>
            <CardContent className="p-6">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5EEDB] text-[#8C6B2D]">
                <f.icon className="h-5 w-5" />
              </div>
              <h2 className="font-heading text-base font-semibold">{f.title}</h2>
              <p className="mt-2 text-sm text-[#737373]">{f.details}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-12 flex gap-3">
        <Button
          onClick={() => {
            loginAsDemo();
            navigate('/dashboard/seating');
          }}
        >
          Open Seating Planner
        </Button>
        <Link to="/demo">
          <Button variant="outline">View Demo Guide</Button>
        </Link>
      </div>
    </div>
  );
}

export function HowItWorksPage() {
  const steps = [
    {
      num: '01',
      title: 'Import Guest Directory & Family Groups',
      desc: 'Start with 400 synthetic wedding guests or import your CSV spreadsheet. ShaadiSync groups relatives and tracks elderly, child, VIP, and wheelchair attributes.',
    },
    {
      num: '02',
      title: 'Model the Winter Pavilion & Constraints',
      desc: 'Configure 40 round tables, mark radiant heaters, wheelchair aisles, cold draught doors, and register mandatory guest separation rules.',
    },
    {
      num: '03',
      title: 'Generate & Inspect the Seating Plan',
      desc: 'The local heuristic solver preserves locked seats, satisfies hard rules first, optimizes weighted soft preferences, and explains every guest assignment.',
    },
    {
      num: '04',
      title: 'Adapt Live & Check In Guests',
      desc: 'Simulate last-minute family confirmations with minimal-disruption proposals, export printable PDFs, and check guests in at reception.',
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <Badge>End-to-End Workflow</Badge>
      <h1 className="mt-3 font-display text-4xl font-bold">How ShaadiSync Works</h1>
      <p className="mt-3 text-base text-[#737373]">
        A transparent four-stage workflow designed for both pre-event seating planning and live
        reception coordination.
      </p>

      <div className="mt-10 space-y-5">
        {steps.map((s) => (
          <Card key={s.num}>
            <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#242424] font-display text-xl font-bold text-[#C5A059]">
                {s.num}
              </div>
              <div>
                <h2 className="font-heading text-lg font-semibold">{s.title}</h2>
                <p className="mt-1 text-sm text-[#737373]">{s.desc}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function PricingPage() {
  const navigate = useNavigate();
  const loginAsDemo = useAuthStore((s) => s.loginAsDemo);

  const plans = [
    {
      name: 'Basic',
      price: '₹999',
      unit: 'per event',
      items: ['Up to 150 guests', '15 configurable tables', 'CSV import & PDF summary'],
    },
    {
      name: 'Professional',
      price: '₹2,499',
      unit: 'per event',
      highlight: true,
      items: [
        '400+ guests & 40+ tables',
        'Full constraint & thermal solver',
        'Dynamic RSVP reoptimization',
        'Check-in desk & Table Finder',
      ],
    },
    {
      name: 'Agency',
      price: '₹7,999',
      unit: 'per month',
      items: [
        'Unlimited wedding events',
        'Custom venue templates',
        'Multi-planner collaboration roadmap',
      ],
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="text-center">
        <Badge>Proposed Introductory Pricing</Badge>
        <h1 className="mt-3 font-display text-4xl font-bold">Simple, Event-Ready Pricing</h1>
        <p className="mt-2 text-sm text-[#737373]">
          Proposed commercial SaaS pricing for Indian wedding planners and banquet teams. No
          payment gateway is active in this prototype.
        </p>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-3">
        {plans.map((p) => (
          <Card key={p.name} className={p.highlight ? 'border-[#C5A059] shadow-elevated' : ''}>
            <CardContent className="flex h-full flex-col justify-between p-6">
              <div>
                <h2 className="font-heading text-lg font-semibold">{p.name}</h2>
                <p className="mt-3 font-display text-3xl font-bold tabular-nums">
                  {p.price} <span className="font-sans text-sm font-normal text-[#737373]">/ {p.unit}</span>
                </p>
                <ul className="mt-5 space-y-2.5 text-sm">
                  {p.items.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#16835D]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Button
                className="mt-6 w-full"
                variant={p.highlight ? 'default' : 'outline'}
                onClick={() => {
                  loginAsDemo();
                  navigate('/dashboard');
                }}
              >
                Explore Demo
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function DemoPage() {
  const navigate = useNavigate();
  const loginAsDemo = useAuthStore((s) => s.loginAsDemo);

  const openWorkspace = (path: string) => {
    loginAsDemo();
    navigate(path);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <Badge>AWS Winter Hackathon Walkthrough</Badge>
      <h1 className="mt-3 font-display text-4xl font-bold">Interactive Product Demonstration</h1>
      <p className="mt-3 text-base text-[#737373]">
        Explore the pre-seeded 400-guest Royal Winter Wedding Reception without creating an account.
        All optimization, RSVP reoptimization, and exports run live in your browser.
      </p>

      <div className="mt-8 grid gap-5 md:grid-cols-2">
        <Card>
          <CardContent className="p-6 space-y-3">
            <h2 className="font-heading text-lg font-semibold">1. Planner Command Center</h2>
            <p className="text-sm text-[#737373]">
              View 400 invited guests (394 confirmed, 6 pending Deshmukh family), live charts, and
              interactive 40-table Konva floor plan.
            </p>
            <Button onClick={() => openWorkspace('/dashboard')}>
              <Play className="h-4 w-4" />
              Enter Demo Dashboard
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 space-y-3">
            <h2 className="font-heading text-lg font-semibold">2. Simulate Last-Minute RSVP</h2>
            <p className="text-sm text-[#737373]">
              Jump to RSVP Management to confirm the pending family of 6 and inspect the
              minimal-disruption reoptimization diff.
            </p>
            <Button variant="outline" onClick={() => openWorkspace('/dashboard/rsvp')}>
              Open RSVP Simulator
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 space-y-3">
            <h2 className="font-heading text-lg font-semibold">3. Interactive Seating Planner</h2>
            <p className="text-sm text-[#737373]">
              Inspect table occupancy, test hard conflict rejections, lock VIP seats, and run
              constraint checks.
            </p>
            <Button variant="outline" onClick={() => openWorkspace('/dashboard/seating')}>
              Open Seating Planner
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 space-y-3">
            <h2 className="font-heading text-lg font-semibold">4. Guest-Facing Table Finder</h2>
            <p className="text-sm text-[#737373]">
              Test invitation codes like <code>SS-2026-0001</code> to see the mobile guest lookup
              experience with zero private conflict exposure.
            </p>
            <Link to="/table-finder">
              <Button variant="outline">Open Table Finder</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
