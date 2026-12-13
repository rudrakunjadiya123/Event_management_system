# REST API

Base path `/api`. Send JSON bodies with `Content-Type: application/json`. For protected routes send `Authorization: Bearer <access-token>`. The client derives the booking owner from the verified token. IDs are UUIDs. Dates use ISO 8601 with an explicit timezone. Money in responses uses decimal strings with two places.

## Authentication

| Method and path | Request | Success |
| --- | --- | --- |
| `POST /auth/register` | `{"name":"Asha Rao","email":"asha@example.test","password":"example-password"}` | `201`, session and refresh cookie |
| `POST /auth/login` | `{"email":"asha@example.test","password":"example-password"}` | `200`, session and refresh cookie |
| `POST /auth/refresh` | Existing refresh cookie and accepted browser origin | `200`, session and rotated refresh cookie |
| `POST /auth/logout` | Refresh cookie when available and accepted browser origin | `204`, revocation and cookie removal |
| `GET /auth/me` | Bearer token | `200`, `{"user":{...}}` |

Session response shape:

```json
{
  "user": {
    "id": "7e10a299-f480-473a-95e9-eedc5d4c5aed",
    "name": "Asha Rao",
    "email": "asha@example.test",
    "role": "USER"
  },
  "accessToken": "<signed JWT>"
}
```

The role can be `USER` or `ADMIN`. Registration accepts only name, email and password. New passwords must be at least 12 characters and at most 72 UTF-8 bytes. Wrong credentials return `401`. Duplicate email returns `409`. The refresh, logout and current-user endpoints extend the assessment API.

Access tokens expire after 15 minutes. The `afterlight_refresh` cookie lasts seven days per rotation and has `HttpOnly`, `SameSite=Lax` and `Path=/api/auth` attributes. Production also sets `Secure`. A browser origin must be present and allowed for cookie-backed refresh and logout requests. Present origins are checked for registration and login.

## Events and inventory

| Method and path | Access | Request | Success |
| --- | --- | --- | --- |
| `GET /events` | Signed in | None | `200`, `{"events":[...]}` for upcoming events |
| `GET /events/search` | Signed in | Optional query fields below | `200`, `{"events":[...]}` |
| `GET /events/admin` | Admin | None | `200`, `{"events":[...]}` including past events |
| `GET /events/:id` | Signed in | Event UUID in path | `200`, `{"event":{...}}` including past events |
| `POST /events` | Admin | Create schema below | `201`, `{"event":{...}}` |
| `PUT /events/:id` | Admin | One or more event detail fields, for example `{"ticketPrice":"1050.00"}` | `200`, `{"event":{...}}` |
| `DELETE /events/:id` | Admin | Event ID in path | `204`, empty body |
| `POST /events/:id/add-seats` | Admin | `{"seats":50}`, a positive integer | `200`, `{"event":{...}}` |

Create body example:

```json
{
  "name": "Printmaking After Hours",
  "description": "Make a small print and take it home. Materials are provided.",
  "venue": "Studio 42, Pune",
  "category": "Workshop",
  "startsAt": "2031-01-18T18:30:00+05:30",
  "ticketPrice": "950.00",
  "availableSeats": 28
}
```

An event response includes `id`, `eventCode` and the nullable `imageUrl`. It serializes `startsAt` in UTC. When a creation request omits `eventCode`, the API assigns a code with the `EVT-` prefix. Explicit codes remain supported and use 2 to 32 ASCII letters, digits or hyphens. PostgreSQL enforces uniqueness after normalization to uppercase. `name` and `venue` accept up to 120 characters each. `category` accepts up to 48 characters. `ticketPrice` accepts a JSON number or a decimal string, with a range of `0` through `9999999999.99` and up to two decimal places. Create requires integer `availableSeats` between 0 and 1,000,000. Availability can be increased with the separate add-seats route. The admin listing is an extension used by the admin screen.

`description` is nullable and accepts up to 2,000 characters of plain text after trimming. Omit it during an edit to keep the saved description. Pass `null` or a blank string to clear it. Event details are available by UUID for active records, including events that have started. An unknown or deleted event returns `404 EVENT_NOT_FOUND`.

To provide artwork with `POST /events` or `PUT /events/:id`, send `multipart/form-data`. The `event` field is a JSON string with the same fields as the JSON API. The `image` part contains one JPEG, PNG or WebP file up to 5 MB. Use `{}` as the event field to replace only the image. An edit without a file keeps the current artwork. The API returns `400 INVALID_IMAGE` for an unsupported or mismatched file, `413 IMAGE_TOO_LARGE` for oversized files and `502 IMAGE_STORAGE_UNAVAILABLE` if storage rejects the upload. The URL serves public artwork separately from event and booking records.

`GET /events/search?name=print&venue=pune&category=workshop&startsFrom=2031-01-01T00:00:00Z&startsTo=2031-01-31T23:59:59Z&minPrice=500&maxPrice=1000` combines all supplied conditions. Text fields match literal substrings case-insensitively. Date and price bounds are inclusive. Results are ordered by start time and then ID. An inverted range returns `400`.

Duplicate event codes and deletion or start-time edits that conflict with existing confirmed bookings return `409`. Missing or deleted event IDs return `404` on event mutations.

## Bookings

| Method and path | Access | Request | Success |
| --- | --- | --- | --- |
| `POST /events/:id/book` | Signed in | `{"tickets":2}`, a positive integer within current inventory | `201`, `{"booking":{...}}` |
| `GET /bookings/me` | Signed in | None | `200`, `{"bookings":[...]}` |
| `POST /bookings/:id/cancel` | Booking owner | Booking ID in path | `200`, `{"booking":{...}}` |

Booking response example:

```json
{
  "booking": {
    "id": "145f9e7f-b869-4e48-a68d-8d62403cc017",
    "eventId": "30c0651c-0551-4cb2-9009-ca1c438951eb",
    "tickets": 2,
    "totalPrice": "1900.00",
    "bookedAt": "2031-01-02T15:45:00.000Z",
    "status": "CONFIRMED",
    "cancelledAt": null,
    "event": {
      "id": "30c0651c-0551-4cb2-9009-ca1c438951eb",
      "eventCode": "EVT-146D6CAC119F94EE01ACF8A83D37",
      "name": "Printmaking After Hours",
      "venue": "Studio 42, Pune",
      "category": "Workshop",
      "startsAt": "2031-01-18T13:00:00.000Z",
      "ticketPrice": "950.00",
      "availableSeats": 26
    }
  }
}
```

A cancellation changes the status to `CANCELLED`, sets `cancelledAt` and restores the quantity. A second attempt, a started event or insufficient inventory returns `409`. A non-owner receives `403`. The user's booking list includes both statuses.

## Health

`GET /health` is a public readiness endpoint. It returns `200` with `{"status":"ok"}` when PostgreSQL is reachable and `503` if the database check fails. Use `/api/health` for Render and proxy checks.

## Errors

```json
{"error":{"code":"INSUFFICIENT_SEATS","message":"There are not enough seats available."}}
```

| Status | Meaning |
| --- | --- |
| `400` | Invalid body, route parameter or filter |
| `401` | Missing, invalid or expired credentials |
| `403` | Role, ownership or trusted origin requirement failed |
| `404` | Missing route or record |
| `409` | Duplicate or conflicting state |
| `413` | Request body exceeds the size limit |
| `415` | Unsupported JSON charset or content encoding (`UNSUPPORTED_BODY_FORMAT`) |
| `429` | Authentication request rate limit exceeded |
| `500` | Unexpected server failure |
| `503` | Database unavailable at the readiness check |

Validation errors can include `error.fields` with a list of messages per field.
