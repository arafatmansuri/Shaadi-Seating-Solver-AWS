# ShaadiSync — Intelligent Wedding & Guest Management System

**Tagline:** *Where Tradition Meets Intelligence.*

ShaadiSync is a frontend B2B SaaS application built for the **AWS Winter Hackathon** to solve the winter wedding seating optimization problem for 400+ guests across configurable banquet tables, thermal zones, wheelchair-accessible bays, family groups, and mandatory separation constraints.

---

## Problem Statement

Seating 400+ guests at a luxury Indian winter wedding requires balancing strict operational requirements and personal comfort simultaneously:
- Fixed table capacities across 40 round tables (10 seats each).
- Wheelchair-accessible seating near step-free pathways.
- Elderly guests requiring warmer seating near patio heaters and away from cold courtyard draughts.
- Family groups wishing to sit together (or split cleanly across adjacent tables).
- Mandatory separation rules for interpersonal conflicts.
- Last-minute RSVP confirmations and cancellations with minimal disruption to existing assignments.

---

## Implemented Features (Frontend Demo Mode)

- **Public Marketing & Guest Lookup**: Landing page (`/`), Features (`/features`), How It Works (`/how-it-works`), Pricing (`/pricing`), Demo Guide (`/demo`), Privacy-safe Guest Table Finder (`/table-finder`), and 404 page.
- **Simulated Authentication**: Split-screen Login (`/login`), Registration (`/signup`), Password Recovery (`/forgot-password`), one-click Demo Login, and protected dashboard routes backed by a Cognito-ready adapter interface.
- **Dashboard Overview (`/dashboard`)**: Live statistics derived from shared Zustand state, 4 Recharts visualizations, miniature venue preview, upcoming actions, and activity feed.
- **Event Management (`/dashboard/events`)**: Grid/list views, create/edit/duplicate/delete events, active workspace switching.
- **Guest Management (`/dashboard/guests`)**: 400 unique synthetic Indian wedding guests, search, sorting, multi-filter, pagination, CRUD form with Zod validation, bulk RSVP/delete, CSV template download, CSV import with row-level error diagnostics, and CSV export.
- **Family Groups (`/dashboard/families`)**: Manage family cohesion preferences, oversized-family warnings, and move guests between families.
- **Interactive Seating Planner (`/dashboard/seating`)**: 3-panel workspace with React Konva 40-table floor plan, radial seat indicators, pan/zoom, drag-and-drop guest assignment, seat swapping, table/guest locking, undo/redo, accessible table grid view, and constraint rejection explanations.
- **Venue Layout Editor (`/dashboard/venue`)**: Drag tables and heaters, add/delete empty tables, adjust capacities with over-capacity warnings, toggle warm/accessible/cold/VIP zones, reset layout.
- **Constraints (`/dashboard/constraints`)**: Separate mandatory hard rules from soft preference weight sliders; create/delete interpersonal conflict pairs.
- **RSVP Management & Simulation (`/dashboard/rsvp`)**: One-click **Simulate Last-Minute RSVP** confirming 6 pending Deshmukh family guests, generating a before-and-after minimal-disruption proposal with Accept/Reject workflow and Reset Demo.
- **Optimization Results (`/dashboard/optimization`)**: Weighted preference scoring, local execution timing, workflow stages, run history, and 6 isolated edge-case test scenarios.
- **Check-In & Reports (`/dashboard/check-in`, `/dashboard/reports`)**: Tablet-friendly arrival desk, check-in progress, CSV exports, printable table list, and jsPDF Seating Plan & Event Summary exports.
- **Settings & Profile (`/dashboard/settings`, `/dashboard/profile`)**: Preferences, JSON workspace backup, profile editing, and demo reset.

---

## Technology Stack

- **Core**: React 18, TypeScript (strict), Vite 6
- **Styling & Motion**: Tailwind CSS, Framer Motion, Lucide React
- **Canvas & Charts**: React Konva (`konva`), Recharts
- **State & Forms**: Zustand (versioned LocalStorage persistence), React Hook Form, Zod, Sonner
- **Data & Export**: Papa Parse, jsPDF, jspdf-autotable, date-fns
- **Testing**: Vitest, React Testing Library, Playwright

---

## Local Setup & Commands

```bash
cd ShaadiSync
npm install
npm run dev        # Start local Vite dev server
npm run build      # TypeScript check + production Vite build
npm run lint       # Run ESLint
npm test           # Run Vitest unit & UI workflow tests
npm run test:e2e   # Run Playwright end-to-end demo test
```

---

## Folder Structure

```text
ShaadiSync/
├── public/
│   ├── images/
│   └── favicon.svg
├── src/
│   ├── components/     # UI primitives, common components, Konva canvas
│   ├── config/         # Environment & storage configuration
│   ├── data/           # 400-guest deterministic synthetic generator & scenarios
│   ├── features/       # Local heuristic seating optimization engine
│   ├── layouts/        # PublicLayout, AuthLayout, DashboardLayout
│   ├── lib/            # Utility helpers
│   ├── pages/          # Public, Auth, and Dashboard pages
│   ├── routes/         # React Router & ProtectedRoute definitions
│   ├── services/       # Mock & planned AWS API Gateway service adapters
│   ├── store/          # Zustand stores (auth, UI, wedding domain)
│   ├── styles/         # Theme CSS variables & Tailwind base
│   ├── types/          # Strict TypeScript domain contracts
│   └── utils/          # Papa Parse CSV & jsPDF export helpers
├── tests/              # Vitest & Playwright test suites
├── docs/               # Architecture, API contracts & AWS integration plan
├── amplify.yml         # AWS Amplify build configuration
├── .env.example        # Environment variable template
├── DEMO_SCRIPT.md      # 5-minute hackathon pitch script
└── IMPLEMENTATION_PLAN.md
```

---

## Mock Solver Limitations

- The frontend uses a deterministic TypeScript heuristic solver (MRV ordering + family batching + bounded local move passes), **not** an exact integer linear programming solver.
- Leaving a guest unassigned means the heuristic could not find a valid seat without violating hard constraints; it does not constitute a formal mathematical proof of infeasibility.
- Planned production optimization will delegate solving to **Python OR-Tools CP-SAT** inside AWS Lambda orchestrated by AWS Step Functions.

---

## AWS Integration Roadmap (Planned — Not Yet Connected)

- **AWS Amplify Hosting**: Managed CI/CD and SPA routing via `amplify.yml`.
- **Amazon Cognito**: Replace `localAuthAdapter` in `src/store/useAuthStore.ts`.
- **Amazon API Gateway + AWS Lambda + DynamoDB**: Replace `mockServices` with `awsServices` by setting `VITE_APP_MODE=aws` and `VITE_API_BASE_URL`.
- **AWS Step Functions + Amazon Bedrock**: Asynchronous optimization job orchestration and natural-language seating explanation summaries.

---

## Security Considerations

- No AWS access keys, secret keys, or passwords are stored in frontend environment variables or LocalStorage.
- Guest-facing `/table-finder` and printable/PDF seating lists exclude private conflict notes.
