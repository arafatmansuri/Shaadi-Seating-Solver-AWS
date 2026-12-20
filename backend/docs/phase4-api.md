# Phase 4 & 5 Backend API Reference

All routes are prefixed with `/api/v1` and return the standard envelope:
- Success: `{ "success": true, "data": ..., "message": "..." }`
- Error: `{ "success": false, "error": { "code": "...", "message": "..." } }`

## Dev-Only Authentication
| Method | Path | Auth | Notes |
|---|---|---|---|
| `POST` | `/api/v1/auth/local-token` | Public (rate-limited: 30 / 15m) | Registered **only** when `NODE_ENV=development` and `ENABLE_LOCAL_TEST_AUTH=true`. |

## Family Groups (`ADMIN` / `HOST`)
| Method | Path | Notes |
|---|---|---|
| `GET` | `/api/v1/events/:eventId/families` | List family groups |
| `POST` | `/api/v1/events/:eventId/families` | Create family (`name`, `side`, `prioritizeTogether`, `allowAdjacentSplit`, `description?`) |
| `PATCH` | `/api/v1/events/:eventId/families/:familyId` | Update family |
| `DELETE` | `/api/v1/events/:eventId/families/:familyId` | Unlinks guests and deletes family |

## Guests & Check-In
| Method | Path | Role | Notes |
|---|---|---|---|
| `GET` | `/api/v1/events/:eventId/guests` | `ADMIN`, `HOST`, `STAFF` | Optional query: `search`, `rsvpStatus`, `familyGroupId`, `category`. **`STAFF` omits `email`, `phone`, `notes`.** |
| `POST` | `/api/v1/events/:eventId/guests` | `ADMIN`, `HOST` | Auto-generates cryptographically random `invitationCode` if omitted |
| `POST` | `/api/v1/events/:eventId/guests/import` | `ADMIN`, `HOST` | Bulk CSV import (up to 1000 rows); auto-creates missing family groups |
| `PATCH` | `/api/v1/events/:eventId/guests/bulk-rsvp` | `ADMIN`, `HOST` | Bulk RSVP update |
| `POST` | `/api/v1/events/:eventId/guests/bulk-delete` | `ADMIN`, `HOST` | Blocks deleting guests in a `PUBLISHED` plan |
| `GET/PATCH/DELETE` | `/api/v1/events/:eventId/guests/:guestId` | `ADMIN`, `HOST` | Single guest CRUD |
| `PATCH` | `/api/v1/events/:eventId/guests/:guestId/check-in` | `ADMIN`, `HOST`, `STAFF` | Toggle/set `checkedIn` + `checkedInAt` timestamp |

## Seating Constraints (`ADMIN` / `HOST` only)
| Method | Path | Notes |
|---|---|---|
| `GET` | `/api/v1/events/:eventId/constraints` | List `TOGETHER` / `SEPARATE` rules |
| `POST` | `/api/v1/events/:eventId/constraints` | Create constraint (`guestAId`, `guestBId`, `constraintType`, `reason?`) |
| `DELETE` | `/api/v1/events/:eventId/constraints/:constraintId` | Delete constraint |

## Seating Plans & Optimization
| Method | Path | Role | Notes |
|---|---|---|---|
| `GET` | `/api/v1/events/:eventId/plans` | `ADMIN`, `HOST` | List versions |
| `GET` | `/api/v1/events/:eventId/plans/active` | `ADMIN`, `HOST`, `STAFF` | `STAFF` sees `PUBLISHED` only |
| `GET` | `/api/v1/events/:eventId/plans/:planId` | `ADMIN`, `HOST`, `STAFF` | `STAFF` blocked from unpublished plans |
| `POST` | `/api/v1/events/:eventId/plans/:planId/assignments` | `ADMIN`, `HOST` | Manual assign (validated; blocked on `PUBLISHED`) |
| `POST` | `/api/v1/events/:eventId/plans/:planId/swap` | `ADMIN`, `HOST` | Swap two seats (validated; blocked if locked/`PUBLISHED`) |
| `DELETE` | `/api/v1/events/:eventId/plans/:planId/assignments/:guestId` | `ADMIN`, `HOST` | Remove assignment |
| `POST` | `/api/v1/events/:eventId/plans/:planId/approve` | `ADMIN`, `HOST` | Transition to `APPROVED` |
| `POST` | `/api/v1/events/:eventId/plans/:planId/publish` | `ADMIN` | Hard-blocks (`409 HARD_CONSTRAINT_VIOLATION`) if any hard rule fails |
| `POST` | `/api/v1/events/:eventId/optimize` | `ADMIN`, `HOST` | Runs deterministic Node.js solver with `FOR UPDATE` event lock |
| `GET` | `/api/v1/events/:eventId/optimization-jobs` | `ADMIN`, `HOST` | Recent optimization jobs |
| `GET` | `/api/v1/events/:eventId/optimization-jobs/:jobId` | `ADMIN`, `HOST` | Job status & details |

## Public Privacy-Safe Table Finder
| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/api/v1/public/events/:eventId/lookup?code=...` | Public (30 req/min) | Returns only published seat info; never leaks email, phone, notes, or conflict pairs |
