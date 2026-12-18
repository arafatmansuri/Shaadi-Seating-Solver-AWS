# ShaadiSync Planned Backend API Contracts

All endpoints below are modeled in `src/services/api/awsServices.ts` for future Amazon API Gateway integration (`VITE_APP_MODE=aws`).

## Events
- `GET /events` → `WeddingEvent[]`
- `POST /events` → `WeddingEvent`

## Guests & RSVPs
- `GET /events/:id/guests` → `Guest[]`
- `POST /events/:id/guests` → `Guest`
- `PATCH /guests/:id/rsvp` → `{ rsvpStatus: 'Confirmed' | 'Pending' | 'Declined' }`
- `POST /guests/:id/check-in` → `{ checkedIn: boolean, checkedInAt: string }`

## Venue
- `GET /events/:id/venue` → `VenueLayout`
- `PUT /events/:id/venue` → `VenueLayout`

## Optimization (Asynchronous Step Functions Flow)
- `POST /events/:id/optimize` → `{ jobId: string }`
- `POST /events/:id/reoptimize` → `{ jobId: string }`
- `GET /optimization/:jobId` → `{ jobId, status: 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED', stage, result?, error? }`
