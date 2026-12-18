import * as React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Accessibility,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Flame,
  LayoutGrid,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuthStore } from '@/store/useAuthStore';

const CAPABILITIES = [
  { label: 'Guest Capacity', value: '400+', detail: 'Synthetic winter reception dataset' },
  { label: 'Configurable Tables', value: '40', detail: 'Round tables with zone attributes' },
  { label: 'Constraint Engine', value: 'Multi-Rule', detail: 'Hard limits + weighted preferences' },
  { label: 'RSVP Adaptation', value: 'Dynamic', detail: 'Minimal-disruption reoptimization' },
];

const PROBLEMS = [
  {
    icon: ShieldAlert,
    title: 'Seating Conflicts',
    description:
      'Prevent awkward table pairings automatically with mandatory separation rules across families and social circles.',
  },
  {
    icon: RefreshCw,
    title: 'Last-Minute RSVPs',
    description:
      'Absorb late confirmations and cancellations without scrambling spreadsheets or disrupting locked VIP tables.',
  },
  {
    icon: Accessibility,
    title: 'Accessibility Requirements',
    description:
      'Ensure guests requiring wheelchair access are strictly placed at step-free, aisle-connected tables.',
  },
  {
    icon: Flame,
    title: 'Winter Comfort Management',
    description:
      'Keep elderly relatives near radiant patio heaters and away from chilly courtyard draught zones.',
  },
];

const FEATURES = [
  {
    icon: Sparkles,
    title: 'Intelligent Seating Optimization',
    description:
      'Constraint-aware heuristic solver balances family cohesion, warm zones, VIP bays, and locked seats.',
  },
  {
    icon: Users,
    title: 'Smart Guest Management',
    description:
      'Search, filter, bulk-update, and validate CSV imports with row-level error diagnostics.',
  },
  {
    icon: RefreshCw,
    title: 'Dynamic RSVP Handling',
    description:
      'Preview before-and-after seating proposals when late families confirm, showing exact guest moves.',
  },
  {
    icon: Accessibility,
    title: 'Accessibility-Aware Allocation',
    description:
      'Hard enforcement guarantees wheelchair-dependent guests are never assigned to non-accessible tables.',
  },
  {
    icon: ShieldAlert,
    title: 'Family & Conflict Management',
    description:
      'Keep families seated together or split cleanly across adjacent tables while enforcing conflict separation.',
  },
  {
    icon: LayoutGrid,
    title: 'Interactive Venue Visualization',
    description:
      'Pan, zoom, inspect individual seats, drag guests, and edit heaters, pathways, and table zones on canvas.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Import Your Guest List',
    description: 'Load 400+ guests with family groups, accessibility flags, and dietary/comfort notes.',
  },
  {
    step: '02',
    title: 'Define Venue & Constraints',
    description: 'Mark heated tables, wheelchair pathways, cold draughts, and mandatory conflict pairs.',
  },
  {
    step: '03',
    title: 'Generate Optimized Plan',
    description: 'Run the solver to produce a valid plan with clear reasoning for every single guest seat.',
  },
  {
    step: '04',
    title: 'Manage Live Event Changes',
    description: 'Handle last-minute RSVPs, check-ins, and guest table-finder lookups seamlessly.',
  },
];

const AWS_PIPELINE = [
  { name: 'React Frontend', role: 'Interactive Konva floor plan & planner console' },
  { name: 'AWS Amplify', role: 'Managed static hosting & CI/CD branch previews' },
  { name: 'API Gateway', role: 'Authenticated REST endpoints for event operations' },
  { name: 'Step Functions', role: 'Orchestrated validate → solve → verify pipeline' },
  { name: 'AWS Lambda', role: 'Serverless Python OR-Tools CP-SAT optimization worker' },
  { name: 'Amazon DynamoDB', role: 'Single-table persistence for guests, venues & plans' },
];

const PRICING_TIERS = [
  {
    name: 'Basic',
    price: '₹999',
    cadence: 'per event',
    description: 'For single-event planners managing intimate ceremonies.',
    features: ['Up to 150 guests', 'Interactive floor plan', 'CSV import & PDF export'],
    highlighted: false,
  },
  {
    name: 'Professional',
    price: '₹2,499',
    cadence: 'per event',
    description: 'For full-scale multi-function weddings and winter receptions.',
    features: ['400+ guests & 40+ tables', 'Multi-constraint optimization', 'Dynamic RSVP reoptimization & Check-in'],
    highlighted: true,
  },
  {
    name: 'Agency',
    price: '₹7,999',
    cadence: 'per month',
    description: 'For luxury wedding agencies, hotels, and banquet venues.',
    features: ['Unlimited concurrent events', 'Reusable venue templates', 'Priority team workspace'],
    highlighted: false,
  },
];

const FAQS = [
  {
    q: 'What is the maximum guest capacity supported in the demonstration?',
    a: 'The default hackathon dataset showcases 400 invited guests across 40 round tables (10 seats each), and you can add or import more guests or expand table capacity inside the Venue Editor.',
  },
  {
    q: 'How does ShaadiSync handle last-minute RSVPs?',
    a: 'When a pending family confirms or a guest cancels, ShaadiSync preserves locked seats and existing valid assignments first, computes a minimal-disruption proposal, and lets you review moved guests before applying.',
  },
  {
    q: 'Are accessibility requirements strictly enforced?',
    a: 'Yes. Wheelchair accessibility is treated as a hard constraint—the solver and manual drag-and-drop validator both prevent placing a wheelchair guest at a non-accessible table.',
  },
  {
    q: 'Can planners make manual seating changes after optimization?',
    a: 'Absolutely. You can move guests between tables, swap seats, lock individual guests or whole tables, and undo/redo changes at any time.',
  },
  {
    q: 'How is guest data privacy handled?',
    a: 'In demo mode, all synthetic data stays in your browser LocalStorage. Guest-facing Table Finder and printable seating sheets intentionally exclude private conflict notes.',
  },
  {
    q: 'Is payment processing active for the listed pricing?',
    a: 'No. The listed INR tiers represent proposed introductory SaaS pricing for the commercial roadmap; no payment collection is enabled in this prototype.',
  },
];

export function LandingPage() {
  const navigate = useNavigate();
  const loginAsDemo = useAuthStore((s) => s.loginAsDemo);
  const [openFaq, setOpenFaq] = React.useState<number | null>(0);

  const handleLaunchDemo = () => {
    loginAsDemo();
    navigate('/dashboard');
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[#E8DFD0] bg-[#FAF8F3] py-14 sm:py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="space-y-6 lg:col-span-6"
          >
            <Badge className="px-3 py-1 text-[11px] uppercase tracking-[0.18em]">
              Intelligent Event Management
            </Badge>
            <h1 className="font-display text-4xl font-bold leading-[1.12] tracking-tight text-[#242424] sm:text-5xl lg:text-[3.4rem]">
              Beautiful Weddings.{' '}
              <span className="text-[#C5A059]">Intelligent Seating.</span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[#737373] sm:text-lg">
              Transform wedding seating chaos into perfectly organized celebrations with intelligent
              guest allocation, real-time RSVP management and personalized seating arrangements.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button size="lg" onClick={handleLaunchDemo}>
                Start Planning
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Link to="/demo">
                <Button size="lg" variant="outline">
                  Explore Live Demo
                </Button>
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-4 sm:grid-cols-4">
              {CAPABILITIES.map((cap) => (
                <div
                  key={cap.label}
                  className="rounded-xl border border-[#E8DFD0] bg-white px-3.5 py-3 shadow-card"
                >
                  <p className="font-heading text-xl font-bold text-[#242424] tabular-nums">
                    {cap.value}
                  </p>
                  <p className="text-xs font-medium text-[#8C6B2D]">{cap.label}</p>
                  <p className="mt-0.5 text-[11px] text-[#737373]">{cap.detail}</p>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-6"
          >
            <div className="relative overflow-hidden rounded-[16px] border border-[#E8DFD0] bg-[#1E1A16] shadow-elevated">
              <img
                src="/images/hero-reception.svg"
                alt="Luxury Indian winter wedding reception with warm fairy lights and round banquet tables"
                className="h-[340px] w-full object-cover sm:h-[420px]"
              />
              <div className="border-t border-[#C5A059]/25 bg-[#242424]/95 p-4 text-[#FAF8F3] sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-[#C5A059]">
                      Live Seating Engine Preview
                    </p>
                    <p className="font-heading text-sm font-semibold">
                      Meera &amp; Aarav — Royal Winter Reception
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs tabular-nums">
                    <span>
                      <strong className="text-[#C5A059]">394/400</strong> Confirmed
                    </span>
                    <span>
                      <strong className="text-[#16835D]">0</strong> Hard Violations
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Problem Section */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8C6B2D]">
              The Winter Reception Challenge
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold text-[#242424] sm:text-4xl">
              Planning the Perfect Wedding Shouldn&apos;t Be Complicated.
            </h2>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PROBLEMS.map((item, idx) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.3, delay: idx * 0.06 }}
              >
                <Card className="h-full transition-shadow hover:shadow-elevated">
                  <CardContent className="p-6">
                    <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#F5EEDB] text-[#8C6B2D]">
                      <item.icon className="h-5 w-5" />
                    </div>
                    <h3 className="font-heading text-base font-semibold">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#737373]">
                      {item.description}
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="border-y border-[#E8DFD0] bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8C6B2D]">
                Platform Capabilities
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold text-[#242424]">
                Built for Complex Celebrations
              </h2>
            </div>
            <Link to="/features">
              <Button variant="outline" size="sm">
                View All Features
              </Button>
            </Link>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => (
              <Card
                key={feat.title}
                className="group transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C5A059]/60"
              >
                <CardContent className="p-6">
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#FAF8F3] border border-[#E8DFD0] text-[#8C6B2D] group-hover:bg-[#C5A059] group-hover:text-white transition-colors">
                    <feat.icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-heading text-base font-semibold">{feat.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#737373]">
                    {feat.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8C6B2D]">
              Workflow
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold text-[#242424]">
              From Guest Spreadsheet to Verified Floor Plan
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-4">
            {WORKFLOW_STEPS.map((s) => (
              <div
                key={s.step}
                className="relative rounded-[14px] border border-[#E8DFD0] bg-white p-6 shadow-card"
              >
                <span className="font-display text-3xl font-bold text-[#C5A059]">{s.step}</span>
                <h3 className="mt-3 font-heading text-base font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm text-[#737373]">{s.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Product Preview */}
      <section className="border-y border-[#E8DFD0] bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <Badge>Interactive Workspace</Badge>
              <h2 className="font-display text-3xl font-bold text-[#242424]">
                See Every Table, Heater, and Family at a Glance
              </h2>
              <p className="text-sm leading-relaxed text-[#737373]">
                Inspect guest statistics, drag unassigned guests onto an interactive 40-table
                canvas, review constraint explanations, and handle last-minute RSVP confirmations in
                seconds.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Button onClick={handleLaunchDemo}>Launch Interactive Workspace</Button>
                <Link to="/demo">
                  <Button variant="outline">Guided Demo Guide</Button>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-[16px] border border-[#E8DFD0] bg-[#FAF8F3] p-5 shadow-card">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#E8DFD0] bg-white p-3.5">
                    <p className="text-xs text-[#737373]">Confirmed Guests</p>
                    <p className="mt-1 font-heading text-2xl font-bold tabular-nums">394 / 400</p>
                  </div>
                  <div className="rounded-xl border border-[#E8DFD0] bg-white p-3.5">
                    <p className="text-xs text-[#737373]">Warm Zone Tables</p>
                    <p className="mt-1 font-heading text-2xl font-bold text-[#8C6B2D] tabular-nums">
                      12 Tables
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E8DFD0] bg-white p-3.5">
                    <p className="text-xs text-[#737373]">Pending Family RSVP</p>
                    <p className="mt-1 font-heading text-2xl font-bold text-[#D97706] tabular-nums">
                      6 Guests
                    </p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-8 gap-2 rounded-xl border border-[#E8DFD0] bg-white p-4">
                  {Array.from({ length: 24 }, (_, idx) => {
                    const isWarm = idx < 8;
                    const isAccessible = idx >= 8 && idx < 12;
                    return (
                      <div
                        key={idx}
                        className="flex aspect-square items-center justify-center rounded-full border text-[10px] font-semibold tabular-nums"
                        style={{
                          borderColor: isWarm
                            ? '#C5A059'
                            : isAccessible
                              ? '#3B82F6'
                              : '#16835D',
                          backgroundColor: isWarm
                            ? '#F5EEDB'
                            : isAccessible
                              ? '#EFF6FF'
                              : '#ECFDF5',
                        }}
                      >
                        T{idx + 1}
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#737373]">
                  <span>Gold: Warm Zone • Blue: Accessible Bay • Emerald: Full Valid Table</span>
                  <span className="font-medium text-[#16835D]">Hard Constraints: Valid</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* AWS Architecture Section */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <Badge variant="info">Planned Cloud Integration</Badge>
              <h2 className="mt-2 font-display text-3xl font-bold text-[#242424]">
                Engineered for Serverless AWS Scale
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-[#737373]">
                The current frontend runs on a local TypeScript heuristic solver and LocalStorage
                behind clean service interfaces ready for the planned AWS pipeline below.
              </p>
            </div>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            {AWS_PIPELINE.map((node, idx) => (
              <div
                key={node.name}
                className="relative rounded-xl border border-[#E8DFD0] bg-white p-4 shadow-card"
              >
                <span className="text-[11px] font-semibold text-[#8C6B2D]">
                  Stage {idx + 1}
                </span>
                <h3 className="mt-1 font-heading text-sm font-semibold">{node.name}</h3>
                <p className="mt-1.5 text-xs text-[#737373]">{node.role}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Preview */}
      <section className="border-y border-[#E8DFD0] bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge>Proposed Introductory Pricing</Badge>
            <h2 className="mt-2 font-display text-3xl font-bold text-[#242424]">
              Transparent Plans for Planners &amp; Venues
            </h2>
            <p className="mt-2 text-sm text-[#737373]">
              Illustrative B2B SaaS pricing roadmap. No payment processing is active in this demo.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {PRICING_TIERS.map((tier) => (
              <Card
                key={tier.name}
                className={
                  tier.highlighted
                    ? 'border-[#C5A059] ring-1 ring-[#C5A059]/40 shadow-elevated'
                    : ''
                }
              >
                <CardContent className="flex h-full flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="font-heading text-lg font-semibold">{tier.name}</h3>
                      {tier.highlighted && <Badge>Recommended</Badge>}
                    </div>
                    <div className="mt-4 flex items-baseline gap-1">
                      <span className="font-display text-3xl font-bold tabular-nums">
                        {tier.price}
                      </span>
                      <span className="text-sm text-[#737373]">/ {tier.cadence}</span>
                    </div>
                    <p className="mt-2 text-sm text-[#737373]">{tier.description}</p>
                    <ul className="mt-5 space-y-2.5 text-sm">
                      {tier.features.map((f) => (
                        <li key={f} className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-[#16835D]" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Button
                    className="mt-6 w-full"
                    variant={tier.highlighted ? 'default' : 'outline'}
                    onClick={handleLaunchDemo}
                  >
                    Try in Demo Mode
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center font-display text-3xl font-bold text-[#242424]">
            Frequently Asked Questions
          </h2>
          <div className="mt-8 space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-xl border border-[#E8DFD0] bg-white overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between px-5 py-4 text-left font-heading text-sm font-semibold text-[#242424] hover:bg-[#FAF8F3]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#737373] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-[#E8DFD0] px-5 py-3.5 text-sm leading-relaxed text-[#737373]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-t border-[#E8DFD0] bg-[#242424] py-16 text-center text-[#FAF8F3]">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="font-display text-3xl font-bold text-[#FAF8F3] sm:text-4xl">
            Every Guest Deserves the Perfect Seat.
          </h2>
          <p className="mt-3 text-sm text-[#FAF8F3]/75 sm:text-base">
            Launch the interactive 400-guest winter wedding demonstration and test dynamic seating
            optimization right in your browser.
          </p>
          <Button size="lg" className="mt-7" onClick={handleLaunchDemo}>
            Start Planning Your Event
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </section>
    </div>
  );
}
