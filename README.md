# QueueLess

A bilingual outpatient queue management project for first-year CSE, Sri Eshwar College of Engineering, Design Thinking & Innovation. Patients join a doctor's queue, get a token, and see their position. Reception and clinical staff update the same server-side queue.

For a quick directory preview, open **Directory-preview.html** after extracting the ZIP. To use reception, bookings and the live tracker, run the full project below.

## Run on a Windows laptop

Install Node.js 24 LTS with npm. Extract the ZIP, open the **QueueLess** folder in VS Code, and open **Terminal → New Terminal**. Run these commands in PowerShell.

```powershell
npm ci
Copy-Item .env.example .env
npm run seed
npm run dev
```

Open **http://localhost:5173** (or the Local address Vite prints). Keep the terminal open. Press Ctrl+C to stop. On macOS/Linux use `cp .env.example .env` for the second command. The dev launcher starts Vite and the Express API together. Port 3000 must be free.

**Two-device class demo.** Connect a phone and laptop to the same Wi-Fi. Open the Network address printed by Vite on the phone. Use the laptop for the staff portal. Both devices must reach the same laptop. A campus Wi-Fi network with client isolation may prevent this, in which case use two browser tabs for the demonstration. The API database survives application restarts.

### Demo accounts

| Username | Local demo password | Permissions |
| --- | --- | --- |
| admin | QueueLessDemo26! | All workflows, doctor management and charts |
| reception | QueueLessDemo26! | All queues, walk-ins, cancellation, reordering and priority flags |
| doctor | QueueLessDemo26! | Dr. Meera Krishnan's queue, consultation controls and priority flags |

The first seed creates four fictional doctors and ten waiting patients. Phone numbers beginning with zeros are synthetic demo data. Re-running the seed preserves records and existing password hashes. For a classroom presentation the seeded waiting patients belong to the day you first run the seed.

## Tamil Nadu directory and clinic setup

The homepage includes six linked doctor profiles across Chennai, Coimbatore, Madurai and Tiruchirappalli. Search in English or try நீரிழிவு or சர்க்கரை நோய். Compare up to three doctors, filter by published access features and open profiles for source links, maps, fees and hospital booking contacts. The directory is curated in `common/providers.js`. Accessibility is branch-specific. Tamil-language listings indicate a doctor who speaks Tamil. Ratings and fees are published snapshots.

The original four seeded doctors belong to the QueueLess demonstration clinic. Set `CLINIC_NAME` and `CLINIC_ADDRESS` for an actual participating facility operating its own queue. Each installation manages one participant’s roster. Public directory entries use the provider’s own booking channel.

A family can use one contact number for separate patients. Use a consistent patient name and age when rebooking. Select **Track my token** and open the QR pass. In the staff portal, select the matching doctor's queue. Reception can scan using a supported browser camera, use a USB scanner, or enter today's token code. A second scan confirms the existing arrival. Enter a delay in minutes to update patient estimates, or enter zero to clear it.

Use HTTPS or localhost for browser location and camera permission. Maps and hospital links require internet access. An optional server-side `GOOGLE_ROUTES_API_KEY` enables Google Routes traffic estimates after the Routes API and billing are enabled. Live traffic for the participating clinic also requires its address. Manual travel time works without a key. Departure time is the estimated turn time minus travel time and the arrival buffer. Patient tracking refreshes on staff changes and every 30 seconds. Public hospitals require the user to enter a wait estimate supplied by the hospital.

## Project structure

| Path | Purpose |
| --- | --- |
| src/main.jsx | React entry point, navigation, live directory and language toggle |
| src/patient.jsx | Join, book, appointment receipt, lookup, tracking, alerts and cancellation |
| src/staff.jsx | Staff login, role-specific controls, doctor forms and charts |
| src/shared.jsx | Fetch helper, SSE refresh subscription, labels and shared UI |
| src/style.css | Tailwind entry point, responsive layout, focus and status styles |
| public/ | Clinic illustration and four original doctor portraits |
| server/index.js | Express routes, validation, authorization, live event stream and scheduler |
| server/store.js | SQLite access, time zone, ordering, capacity, token issue and check-in |
| server/schema.sql | Relational tables, foreign keys and uniqueness constraints |
| server/notifications.js | Mock outbound notification adapter and alert deduplication |
| server/seed.js | Idempotent data and account setup |
| scripts/dev.js | Cross-platform development launcher |
| tests/journey.test.js | HTTP integration tests using a temporary database |
| render.yaml, vercel.json | Render application and optional Vercel frontend configuration |
| .env.example | Configuration template |
| PRESENTATION.md | Slide-by-slide analysis of the supplied Review II deck |
| CHECKLIST.md | Short patient and staff demonstration checklist |

Vite, Tailwind and PostCSS configuration, the HTML entry point and the npm lockfile are included. Files in dist/ are generated by the build.

## Queue behavior

1. Each doctor has a unique prefix. A transaction allocates the next sequence for that doctor and clinic date. CARD-001 may appear again tomorrow. A random tracking link continues to identify the original token.
2. A called or in-consultation patient keeps their place. Among waiting patients the order is emergency, booked appointment time, then arrival. Reception can swap adjacent patients within the same priority group. An emergency flag needs a written note and staff identity.
3. For a waiting patient, **position = patients ahead + 1** and **estimated wait = patients ahead × average consultation minutes**. A patient currently with the doctor counts as one ahead. The estimate is a planning aid. Terminal tokens have no active position.
4. The same phone can hold one active token per doctor. Reception walk-ins use the same validation and numbering as online joins. A daily limit counts issued tokens and reserved appointments. Cancelling releases the queue position and preserves the issued sequence.
5. A clinic day uses Asia/Kolkata by default. Appointments use 30-minute slots from 09:00 through 16:30 for the next 90 days. The server checks due bookings every 15 seconds, on startup and on API access. Check-in occurs at the booked time on the booked day. Unavailable doctors defer check-in until they reopen that day. Earlier-day bookings expire and earlier-day active tokens close at rollover.
6. A booking confirmation links to a private receipt. It switches to a token at check-in. A token receipt has a random read identifier and a separate cancellation key. Save the private link to manage that token from another device. Token-number and phone lookups show today's status and counts. They omit patient names, phone numbers, visit reasons and cancellation keys.
7. Staff status changes commit before Express broadcasts a generic SSE event. Open pages refetch their authorized views, including on reconnect. One connected client never receives another patient's details in the event payload.
8. The tracking page displays an alert at three ahead and when called. Enable sound once on that page to allow browser audio. Keep the tracker open for in-app alerts. The mock provider records deduplication in the alerts table. Set MOCK_ALERT_LOG=1 to log the event type. To add SMS or WhatsApp, implement the provider.send interface in server/notifications.js with the recipient, event kind and token code. For production delivery, add a retryable outbox and record delivery receipts.

## Environment

| Variable | Meaning |
| --- | --- |
| PORT | Production Express port. Defaults to 3000. The development launcher uses 3000 for the API. |
| DATABASE_PATH | SQLite file, default ./data/queue.sqlite |
| CLINIC_TZ | IANA clinic time zone, default Asia/Kolkata |
| JWT_SECRET | Server-only signing secret, at least 32 random characters in production. Development generates a temporary secret if unset. |
| CORS_ORIGINS | Comma-separated exact frontend origins for cross-origin access |
| VITE_API_ORIGIN | Optional HTTPS backend origin when frontend and API are hosted separately. Included at build time. |
| DEMO_PASSWORD | Optional local password shared by seeded demo roles |
| ADMIN_PASSWORD, RECEPTION_PASSWORD, DOCTOR_PASSWORD | Distinct private passwords required for initial production seed, 12–72 bytes |
| TRUST_PROXY | Set to 1 only behind one trusted reverse proxy |
| MOCK_ALERT_LOG | Set to 1 for mock notification event logs |

Staff JWT sessions expire after four hours and are held in React memory. Reloading the portal signs the operator out. Patient records and queue state live in SQLite. The schema uses parameterized queries, foreign keys and partial unique indexes. A future PostgreSQL port would replace the database driver, SQLite PRAGMAs, integer primary-key allocation, INSERT OR IGNORE and synchronous transaction handling.

## Build, test and serve

```sh
npm test
npm run build
npm start
```

Stop the dev server before using npm start. Open **http://localhost:3000**. This serves both the compiled frontend and API. The tests start their own server and seed an isolated, temporary SQLite file.

## Deploy

### Render with persistent SQLite

1. Push the contents of this project to a Git repository and create a Render Blueprint from it. Select the folder containing render.yaml if the project is in a subdirectory.
2. Review the web-service and disk costs before deploying. The blueprint uses **one paid Node web service and one persistent disk**. The disk is mounted at /var/data/queueless, and DATABASE_PATH points inside it.
3. Supply three distinct private passwords for the seeded roles. Render generates the JWT signing secret. The build runs npm ci --include=dev and npm run build. Startup runs the idempotent seed and starts Express.
4. Open the assigned HTTPS URL. Join from one browser and use the staff portal from another. Restart the service and verify the token still appears. Configure backups for the database before keeping any important records.

Keep one Express instance with this configuration. The SQLite disk and in-process SSE broadcaster belong to that instance. The included seed is designed for a college demonstration with synthetic records. A hospital rollout needs clinic-approved privacy and retention rules, verified patient access and assigned individual staff accounts.

### Optional Vercel frontend

First deploy the backend on Render with its persistent disk. Import the same repository into Vercel, choose Vite, use npm run build and publish dist. Add VITE_API_ORIGIN with the exact Render origin, then build. In Render, set CORS_ORIGINS to the exact Vercel origin and restart the service. Requests and the EventSource stream go directly to Render. Vercel serves frontend assets.

Official references: [Render persistent disks](https://render.com/docs/disks) · [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite).

## REST API

All paths below begin with /api. JSON errors contain an error message. Staff routes accept Authorization: Bearer followed by the JWT. The server applies general and operation-specific rate limits.

| Method and path | Input or outcome |
| --- | --- |
| GET /doctors | Clinic date, doctors, availability, length and estimated wait |
| GET /events | SSE stream of queue change signals |
| POST /tokens | name, phone, age, doctor, reason → token and private cancellation key |
| POST /lookup | query containing today's public token code or phone → read-only tracking results |
| GET /tokens/:secret | Read-only token progress |
| POST /tokens/:secret/cancel | key → cancel a waiting or called token |
| GET /slots?doctor=1&day=YYYY-MM-DD | Available appointment times |
| POST /appointments | Patient details plus day and slot → booking reference and private receipt key |
| GET /appointments/:key | Private booking status and issued token after check-in |
| POST /login | username, password → JWT, role and assigned doctor |
| GET /staff/queues?doctor=1 | Authorized queue, including current patient and visit reason |
| POST /staff/walkins | Same body as joining online |
| POST /staff/doctors/:id/call | Empty JSON object → call next waiting patient |
| PATCH /staff/tokens/:id | action is start, complete, skip, cancel, emergency, up or down. Emergency requires note. |
| POST /staff/doctors | name, department, prefix, avg, daily_limit, available (0 or 1) |
| PATCH /staff/doctors/:id | name, department, avg, daily_limit, available |
| GET /staff/analytics | Last seven clinic dates, served counts, average wait of completed patients, arrival counts by hour |

## What was verified

The production frontend built successfully. In a browser, a new General Medicine patient received GEN-004 with three patients ahead and a 24-minute estimate. A second tab located the token by its public code. Cancelling through the private link changed both displays without a refresh. Automated tests cover appointment check-in, protected routes, priority and audit logging, mock alerts, consultation states, daily rollover and capacity. Formal WCAG certification, hospital field validation, paid messaging delivery and a public cloud deployment were outside the verification performed.
