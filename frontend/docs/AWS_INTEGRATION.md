# AWS Amplify & Cloud Integration Guide

## 1. AWS Amplify Hosting Setup (Frontend)
1. Connect the GitHub repository in the **AWS Amplify Hosting** console.
2. Amplify automatically reads `amplify.yml`:
   - Install dependencies: `npm ci`
   - Build command: `npm run build`
   - Output directory: `dist`
3. Configure **Environment Variables** in Amplify Console:
   - `VITE_APP_MODE=demo` (or `aws` once API Gateway is deployed)
   - `VITE_API_BASE_URL=https://<api-id>.execute-api.ap-south-1.amazonaws.com/prod`
   - `VITE_AWS_REGION=ap-south-1`
   - **Never** store AWS IAM access keys or secret keys in `VITE_*` variables.
4. Add **SPA Rewrite Rule** (`Rewrites and redirects`):
   - Source: `</^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json)$)([^.]+$)/>`
   - Target: `/index.html`
   - Type: `200 (Rewrite)`

## 2. Future Amazon Cognito Integration
- Replace `localAuthAdapter` in `src/store/useAuthStore.ts` with AWS Amplify Auth (`signIn`, `signUp`, `resetPassword`, `fetchAuthSession`) and attach Cognito JWT `Authorization` headers inside `src/services/api/awsServices.ts`.

## 3. Future Step Functions & OR-Tools Lambda Integration
- `POST /events/:id/optimize` starts an AWS Step Functions Standard Execution.
- Frontend polls `GET /optimization/:jobId` using `OptimizationJobStatus` in `src/services/contracts.ts`.
- Python Lambda executes Google OR-Tools CP-SAT using the exact same hard/soft constraint schema defined in `src/types/index.ts`.
