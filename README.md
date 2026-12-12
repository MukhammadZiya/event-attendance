# Event Attendance

Mobile-first event registration with personal QR passes and a camera check-in scanner for admins.

- **`/`**: participants register (full name, birth date, phone, coming: Yes/No) and get a personal QR code.
- **`/ticket/<id>`**: the participant's pass: a QR code under their name, with Download and Share buttons.
- **`/admin`**: password-protected attendance list with live stats, search, filters, manual check-in and undo, and CSV export.
- **`/admin/scan`**: opens the phone camera. Scanning a pass checks the person in and shows their name, details and arrival time. A second scan of the same pass shows "Already checked in".

## Environment variables

| Name | Purpose |
| --- | --- |
| `ADMIN_PASSWORD` | Password for `/admin` (required) |
| `SESSION_SECRET` | Random string used to sign the admin session |
| `EVENT_NAME` | Title shown on all pages |
| `BLOB_READ_WRITE_TOKEN` | Set automatically when a Vercel Blob store is connected to the project (Storage → Create → Blob). Data is stored as private blobs. Without it, data goes to `.data/` locally. |

## Run locally

```bash
npm install
ADMIN_PASSWORD=secret npm run dev
```
