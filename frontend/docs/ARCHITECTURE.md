# ShaadiSync Architecture Overview

## Current Frontend Architecture (Demo Mode)

ShaadiSync runs entirely in the browser in `VITE_APP_MODE=demo`:
- **Presentation Layer**: React 18 + Tailwind CSS + Framer Motion + React Konva (`VenueCanvas`) + Recharts.
- **State Layer**: Zustand stores (`useAuthStore`, `useUiStore`, `useWeddingStore`) with versioned LocalStorage persistence (`shaadisync_demo_state_v1`).
- **Optimization Engine**: `src/features/optimization/seatingSolver.ts` executes a deterministic heuristic pass (MRV sorting, family batching, hard constraint validation, bounded local improvement, weighted soft scoring, and minimal-disruption reoptimization).
- **Service Abstraction**: `src/services/index.ts` selects between `mockServices` and `awsServices` based on `VITE_APP_MODE`.

## Planned AWS Cloud Architecture

```text
React Frontend (Vite SPA)
   │
   ▼
AWS Amplify Hosting (CI/CD + SPA 200 Rewrite)
   │
   ├──► Amazon Cognito (Planner Authentication & JWT)
   │
   ▼
Amazon API Gateway (REST Endpoints)
   │
   ├──► AWS Lambda (CRUD Handlers) ──► Amazon DynamoDB (Single-Table Design)
   │
   └──► AWS Step Functions (Validate → Process Constraints → OR-Tools CP-SAT Lambda → Persist → Notify)
           │
           ├──► Amazon Bedrock (Natural-language seating explanations, planned)
           └──► Amazon CloudWatch (Structured logs & solver latency metrics)
```

> **Note:** AWS services listed above represent the planned production integration architecture and are not deployed or active in demo mode.
