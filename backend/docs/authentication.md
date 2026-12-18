# React authentication integration

## Cognito setup

1. In the AWS region used by the backend, create an Amazon Cognito User Pool. Enable email sign-in and email verification; set the pool's password policy and account recovery policy in Cognito.
2. Create a public SPA app client with **no client secret**. Enable the sign-up and sign-in flows used by the frontend. If using Cognito managed login, configure exact development and production callback/logout URLs and enable `openid`, `email`, `profile`, and `aws.cognito.signin.user.admin` scopes.
3. Configure the backend with `AWS_REGION`, `COGNITO_USER_POOL_ID`, and `COGNITO_CLIENT_ID`. Configure the React app with the same pool and public-client information. Apply pending database migrations before using event APIs.
4. The frontend performs sign-up, confirmation, sign-in, password reset, and refresh directly with Cognito (or a Cognito SDK). The frontend must never send a password to this backend.

The backend verifies access-token signatures against the pool's JWKS and validates issuer, expiry, client ID, and `token_use=access`. Send the access token—not the ID token or refresh token—on every protected request:

```http
Authorization: Bearer eyJ...<Cognito access token>
```

The backend derives the user identity exclusively from the verified `sub`. It synchronizes email/name claims when present and calls Cognito `GetUser` with the access token if profile data is missing. Profile fields may remain `null` if Cognito does not provide them. A local profile update can change `fullName`; email is never accepted from a profile update request.

## API examples

Synchronize the profile after sign-in:

```http
POST /api/v1/auth/sync
Authorization: Bearer <access_token>
```

```json
{
  "success": true,
  "data": {
    "id": "de305d54-75b4-431b-adb2-eb6b9e546014",
    "fullName": "Avery Shah",
    "email": "avery@example.com",
    "memberships": []
  },
  "message": "User profile synchronized"
}
```

`GET /api/v1/auth/me` returns the same local profile and event memberships. To update the local display name:

```http
PATCH /api/v1/auth/me
Authorization: Bearer <access_token>
Content-Type: application/json

{"fullName":"Avery Shah"}
```

Create an event after onboarding; the creator is made its `ADMIN`. The response contains the one-time plaintext HOST and STAFF join codes. Store/share those codes securely; subsequent listing endpoints expose metadata only.

```http
POST /api/v1/events
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "name": "Avery and Jordan",
  "weddingDate": "2027-06-12T16:00:00.000Z",
  "venueName": "Willow Garden Hall",
  "venueCapacity": 120
}
```

Join an event with a code:

```http
POST /api/v1/events/join
Authorization: Bearer <access_token>
Content-Type: application/json

{"code":"ABCD-EFGH-JKLM-NP23"}
```

An existing member receives `409 ALREADY_EVENT_MEMBER`; submitting another role's code never changes that member's current role. Active HOST/STAFF codes are multi-use until revoked or expired.

## Local signed test tokens

For local development only, set:

```dotenv
NODE_ENV=development
ENABLE_LOCAL_TEST_AUTH=true
LOCAL_TEST_AUTH_SECRET=<at-least-32-random-characters>
```

Tests can create short-lived signed tokens using the exported `createLocalTestToken` helper in `src/auth/auth-provider.ts`. It signs HS256 access-token-shaped JWTs, with a default 15-minute expiry. There is deliberately no HTTP endpoint for issuing these tokens. This adapter does not contact AWS and is not a substitute for Cognito in a deployed environment. The backend refuses to start if the adapter is enabled outside `development`, including production.

For shared test environments and all deployed environments, use Cognito. Never enable the local adapter in production or commit its signing secret.

## Event roles and data boundaries

- `ADMIN` is assigned only by event creation and can manage that event, membership, and HOST/STAFF codes.
- `HOST` and `STAFF` are granted only by event-specific join codes.
- `HOST` can manage guests, RSVPs, family groups, seating constraints, and review/approve draft seating in those business APIs when implemented.
- `STAFF` is intended only for published-seating views and guest-assignment search. Guest notes, conflicts, unpublished plans, and unnecessary personal data must not be added to STAFF-accessible endpoints.
- A user's role is read from the matching event membership. There is no global wedding role.

## OpenAPI

The complete Phase 2 API contract, request bodies, response samples, and security scheme are in [openapi.yaml](./openapi.yaml).
