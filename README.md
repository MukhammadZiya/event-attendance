# Event Attendance

Mobile-first event registration with personal QR passes and a camera check-in scanner for admins.

- **Programs**: the admin creates programs (e.g. different seminars or days). Each program has its own registration link, list, stats and scanner. A pass from one program is refused ("Wrong program") by another program's scanner. Registration can be opened or closed per program.
- **`/`**: lists programs that are open for registration (goes straight to the form if only one is open).
- **`/p/<program>`**: participants register for that program (full name, phone, coming: Yes/No) and get a personal QR code.
- **`/ticket/<id>`**: the participant's pass: a QR code under their name, with Download and Share buttons.
- **`/admin`**: password-protected list of programs; **`/admin/p/<program>`**: that program's registration link (copy, share, poster QR) and attendance list with live stats, search, filters, manual check-in and undo, and CSV export.
- **`/admin/p/<program>/scan`**: opens the phone camera. Scanning a pass checks the person in and shows their name, details and arrival time. A second scan of the same pass shows "Already checked in".

## Environment variables

| Name | Purpose |
| --- | --- |
| `ADMIN_PASSWORD` | Password for `/admin` (required) |
| `SESSION_SECRET` | Random string used to sign the admin session |
| `EVENT_NAME` | Title shown on all pages |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Upstash Redis connection, set automatically when the Redis store is connected to the Vercel project. All keys use the `ea:` prefix, so the database can be shared. Without them, data goes to `.data/db.json` locally. |

## Run locally

```bash
npm install
ADMIN_PASSWORD=secret npm run dev
```
