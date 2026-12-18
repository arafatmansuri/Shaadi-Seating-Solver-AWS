# API contracts (Phase 1)

No business APIs or authentication flows are included in Phase 1.

## `GET /`

Preserves the starter application's status route using the standard success envelope.

## `GET /api/v1/health`

Returns process health without requiring PostgreSQL.

```json
{
  "success": true,
  "data": { "status": "ok" },
  "message": "Application is healthy"
}
```

## `GET /api/v1/health/database`

Runs a lightweight `SELECT 1`. A connection failure returns HTTP 503 with `DATABASE_UNAVAILABLE`; connection details are not returned.

## Error shape

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input"
  }
}
```

Unknown routes return HTTP 404. Malformed JSON returns HTTP 400. Unexpected failures return HTTP 500 without implementation details.
