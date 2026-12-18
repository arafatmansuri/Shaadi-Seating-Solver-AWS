# ShaadiSync — 5-Minute Hackathon Presentation Script

## 0:00 – 0:45 | Hook & Problem Framing (Landing Page `/`)
- Open `/` and highlight the Royal Ivory & Champagne Gold SaaS workspace.
- Explain the winter wedding constraint problem: **400 guests, 40 tables, elderly guests needing warmth near patio heaters, wheelchair bays, family cohesion, and mandatory conflict separation.**
- Note that all cloud architecture cards clearly distinguish the **live local frontend heuristic** from the **planned AWS integration**.

## 0:45 – 1:45 | Command Center & Dataset (`/dashboard`)
- Click **Start Planning** (one-click demo authentication).
- Show **Good Afternoon, Event Planner.** with live KPIs: **400 Total Invited**, **394 Confirmed**, **6 Pending**, **40 Tables (400 Seats)**, **0 Hard Violations**.
- Point out the 4 live Recharts visualizations and the miniature venue floor plan showing stage, heaters, accessible center aisles, and courtyard cold draught zones.

## 1:45 – 3:00 | Interactive Seating Planner (`/dashboard/seating`)
- Open **Seating Planner**.
- Show the 40-table React Konva canvas with radial seat occupancy dots and color + badge zone encoding (`W` Warm, `A` Accessible, `C` Cold, `F` Full).
- Click a warm/accessible table to show **per-guest explanations** derived from actual constraints.
- Attempt to assign/move a conflicting or wheelchair guest to an invalid table to trigger the **mandatory constraint rejection toast**.

## 3:00 – 4:00 | Live Last-Minute RSVP Simulation (`/dashboard/rsvp`)
- Open **RSVP Management**.
- Click **Simulate Last-Minute RSVP** to confirm the 6 pending **Deshmukh Family** guests (including an elderly wheelchair-dependent member).
- Review the **Reoptimization Proposal** banner: inspect newly seated guests, exact existing guests moved (minimal disruption), and updated soft score.
- Click **Accept & Apply Plan** and confirm all **400/400** seats are validly assigned.

## 4:00 – 4:40 | Edge Cases, Check-In & Reports (`/dashboard/optimization`, `/dashboard/reports`, `/table-finder`)
- Briefly open **Optimization Results** to show the 5-stage workflow and isolated edge-case scenario toggles (e.g., *Insufficient Capacity 420/400*).
- Open **Reports** and download a **Seating Plan PDF** / **CSV**.
- Open `/table-finder` and enter `SS-2026-0001` to show the privacy-safe guest lookup without exposing private conflict rules.

## 4:40 – 5:00 | AWS Roadmap & Close
- Summarize the service adapter boundary (`VITE_APP_MODE=aws`) ready for Amplify, Cognito, API Gateway, Step Functions, Lambda (OR-Tools CP-SAT), and DynamoDB.
