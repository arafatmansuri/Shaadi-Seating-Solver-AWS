# AWS Deployment Guide (ShaadiSync)

This project is structured to deploy cleanly to AWS without provisioning paid resources until approved:

1. **Frontend — AWS Amplify Hosting (`frontend/amplify.yml`)**
   - Set environment variables in Amplify Console:
     - `VITE_APP_MODE=aws`
     - `VITE_API_BASE_URL=https://<api-gateway-domain>`
     - `VITE_AWS_REGION=ap-south-1`
     - `VITE_COGNITO_USER_POOL_ID=<user-pool-id>`
     - `VITE_COGNITO_CLIENT_ID=<public-spa-client-id>`
   - Configure the SPA rewrite rule (`200 Rewrite`) to `/index.html`.
   - Never add Cognito client secrets or database credentials to frontend env vars.

2. **Authentication — Amazon Cognito**
   - Create a User Pool with email sign-in and verification.
   - Create a public SPA App Client (**no client secret**).
   - Enable scopes: `openid`, `email`, `profile`, `aws.cognito.signin.user.admin`.
   - Send the **access token** (not ID token) as `Authorization: Bearer <token>`.

3. **Backend — AWS Lambda + API Gateway (`backend/src/lambda.ts`)**
   - Build via `pnpm build` (`dist/lambda.js` exports `handler`).
   - Set production env vars:
     - `NODE_ENV=production`
     - `ENABLE_LOCAL_TEST_AUTH=false` (startup fails if `true` in production)
     - `DATABASE_URL` (RDS Proxy endpoint recommended for Lambda connection pooling)
     - `CORS_ORIGIN=https://<amplify-domain>`
     - `AWS_REGION`, `COGNITO_USER_POOL_ID`, `COGNITO_CLIENT_ID`
   - Configure API Gateway throttling / AWS WAF rate limiting in front of `/api/v1/events/join` and `/api/v1/public/events/*/lookup`.

4. **Database — Amazon RDS for PostgreSQL 16**
   - Keep RDS in private subnets (no public IP in production).
   - Run `pnpm db:migrate:deploy` in CI/CD before promoting new backend traffic.
   - Do **not** run `prisma/seed.ts` in production (guarded by `NODE_ENV === 'production'`).
