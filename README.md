# GeoBite

GeoBite is a React frontend with a Node.js API for email and SMS one-time-code sign-in.

## Requirements

- Node.js 20 or newer
- npm

## Start the application locally

### 1. Configure and start the API

In PowerShell:

```powershell
cd C:\Users\DINESH\Desktop\geobite\backend
npm install
Copy-Item .env.example .env
npm run dev
```

In the default development configuration, OTPs are printed to the backend terminal. This is for local development only; codes are never returned by the API or shown in the browser.

### 2. Start the frontend

Open a second PowerShell window:

```powershell
cd C:\Users\DINESH\Desktop\geobite\frontend
npm install
npm run dev
```

Open the address Vite prints, normally `http://localhost:5173/`. Vite proxies `/api` requests to the backend at `http://localhost:3000`.

Request a code on the login page, copy it from the backend terminal, and enter it in the browser. Email addresses and phone numbers are normalized; phone numbers must include their international country code, for example `+919876543210`.

## Enable actual email and SMS delivery

The backend supports SMTP email and Twilio SMS. Set `OTP_DELIVERY_MODE=providers` in `backend/.env` and configure the relevant provider values:

- Email: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `OTP_FROM_EMAIL`
- SMS: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and either `TWILIO_FROM_NUMBER` or `TWILIO_MESSAGING_SERVICE_SID`

Keep all provider credentials in `backend/.env`; never add them to frontend environment variables or source control. Configure at least the provider(s) you intend to use. Restart the backend after editing `.env`.

For production, also set `NODE_ENV=production`, `WEB_ORIGIN` to the exact frontend origin, and independent random values of at least 32 characters for `SESSION_SECRET` and `OTP_HASH_SECRET`. Production refuses console OTP delivery. Serve the app over HTTPS so the session cookie is secure. Keep the frontend and API same-site or configure HTTPS, CORS, and `COOKIE_SAME_SITE` appropriately.

## Authentication API

- `GET /api/auth/session` returns the signed-in user or `401`.
- `POST /api/auth/otp/request` accepts `{ "channel": "email" | "phone", "destination": "..." }`.
- `POST /api/auth/otp/verify` accepts `{ "channel": "...", "destination": "...", "code": "123456" }` and sets a secure HttpOnly session cookie.
- `POST /api/auth/logout` invalidates the session.
- `GET /api/health` checks that the backend is responding.

OTP codes expire after five minutes, resend is limited to once every 30 seconds, code verification allows up to five attempts, and requests are rate limited by destination and IP. This starter stores OTP challenges, users, and sessions in memory, so restarting the backend clears them; use a shared persistent store and distributed rate limiting before scaling or deploying to production.

## Tests and frontend checks

```powershell
cd C:\Users\DINESH\Desktop\geobite\backend
npm test
```

```powershell
cd C:\Users\DINESH\Desktop\geobite\frontend
npm run lint
npm run build
```
