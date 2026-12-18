# Database schema

The schema uses PostgreSQL UUID primary keys and Prisma-managed `createdAt` / `updatedAt` values. Event-owned records carry `eventId`; assignments and guest/table references include that key in their foreign keys so that records cannot be linked across events.

```mermaid
erDiagram
  USER ||--o{ EVENT : creates
  USER ||--o{ EVENT_MEMBER : joins
  EVENT ||--o{ EVENT_MEMBER : has
  EVENT ||--o{ JOIN_CODE : issues
  EVENT ||--o{ FAMILY_GROUP : organizes
  EVENT ||--o{ GUEST : invites
  FAMILY_GROUP o|--o{ GUEST : groups
  EVENT ||--o{ VENUE_TABLE : contains
  EVENT ||--o{ SEATING_CONSTRAINT : defines
  GUEST ||--o{ SEATING_CONSTRAINT : guest_a
  GUEST ||--o{ SEATING_CONSTRAINT : guest_b
  EVENT ||--o{ SEATING_PLAN : owns
  USER ||--o{ SEATING_PLAN : creates
  SEATING_PLAN o|--o{ SEATING_PLAN : precedes
  SEATING_PLAN ||--o{ SEATING_ASSIGNMENT : contains
  GUEST ||--o{ SEATING_ASSIGNMENT : receives
  VENUE_TABLE ||--o{ SEATING_ASSIGNMENT : seats
  EVENT ||--o{ OPTIMIZATION_JOB : queues
  USER ||--o{ OPTIMIZATION_JOB : requests
  SEATING_PLAN o|--o{ OPTIMIZATION_JOB : results_in

  USER {
    uuid id PK
    string cognito_sub UK
    string full_name "nullable local profile"
    string email "nullable Cognito profile"
  }
  EVENT {
    uuid id PK
    uuid created_by FK
    int venue_capacity
    int seating_input_version
  }
  EVENT_MEMBER {
    uuid id PK
    uuid event_id FK
    uuid user_id FK
    string role
  }
  JOIN_CODE {
    uuid id PK
    uuid event_id FK
    string code_hash
    string role
    datetime expires_at
  }
  FAMILY_GROUP {
    uuid id PK
    uuid event_id FK
    string name
  }
  GUEST {
    uuid id PK
    uuid event_id FK
    uuid family_group_id FK
    string full_name
    string rsvp_status
  }
  VENUE_TABLE {
    uuid id PK
    uuid event_id FK
    int table_number
    int capacity
    string zone
  }
  SEATING_CONSTRAINT {
    uuid id PK
    uuid event_id FK
    uuid guest_a_id FK
    uuid guest_b_id FK
    string constraint_type
  }
  SEATING_PLAN {
    uuid id PK
    uuid event_id FK
    int version
    string status
    int input_version
  }
  SEATING_ASSIGNMENT {
    uuid id PK
    uuid event_id FK
    uuid plan_id FK
    uuid guest_id FK
    uuid table_id FK
  }
  OPTIMIZATION_JOB {
    uuid id PK
    uuid event_id FK
    uuid requested_by FK
    string status
    json input_snapshot
    uuid result_plan_id FK
  }
```

## Integrity and deletion policy

- Event membership is unique per `(eventId, userId)`. Table numbers and plan versions are unique per event.
- Roles belong to `EVENT_MEMBER`; there is no global wedding role on `USER`. Join codes are restricted to HOST/STAFF by a database check and have a globally unique hash, while ADMIN is assigned at event creation.
- Cognito profile fields may be null because access tokens do not always contain email or a name. The backend derives identity from the verified Cognito subject, and join-code values are stored only as SHA-256 hashes.
- Guest names and phone values intentionally have no uniqueness constraint.
- Table and event capacities must be positive, accessible seats cannot exceed table capacity, event/plan/job input versions are positive, and constraint endpoints must be distinct.
- A custom unique expression index canonicalizes constraint guest pairs so `(A, B)` and `(B, A)` cannot both be inserted, regardless of constraint type.
- Composite foreign keys on family groups, constraints, assignments, and optimization results prevent cross-event references.
- Event-owned setup data is removed with its event, while seating plans restrict event deletion. Plan assignments, lineage, and optimization job results restrict referenced-row deletion. A PostgreSQL trigger also blocks deletion of any non-draft plan.
- User records used as event/plan/job creators are restricted from deletion; membership rows cascade with a deleted user. Use account deactivation rather than deleting historical actors.
- Prisma's `@updatedAt` sets update timestamps. Database defaults initialize all creation and update timestamps.

`prisma/migrations/` contains the initial schema, custom SQL integrity rules, and the Phase 2 nullable-profile/code-index migration. Apply it using `pnpm db:migrate:dev` locally or `pnpm db:migrate:deploy` in a deployment pipeline.
