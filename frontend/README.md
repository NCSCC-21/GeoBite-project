# GeoBite Frontend

This directory contains the GeoBite React frontend, created with Vite.

## Requirements

- Node.js 20 or newer
- npm

Check that they are installed:

```powershell
node --version
npm --version
```

## Install dependencies

Open PowerShell in this directory and install the packages:

```powershell
cd C:\Users\DINESH\Desktop\geobite\frontend
npm install
```

You usually need to do this once, or again after pulling changes that update `package.json` or `package-lock.json`.

## Start the development server

```powershell
npm run dev
```

Vite will print a local address, usually:

```text
http://localhost:5173/
```

Open that address in a browser. The server automatically reloads the page when source files change.

To stop the server, press `Ctrl+C` in the PowerShell window.

## Make changes

The main application files are:

- `src/App.jsx` - React components and page structure
- `src/App.css` - component-specific styles
- `src/index.css` - global styles
- `src/assets/` - images and static assets
- `public/` - public files such as `favicon.svg` and `icons.svg`

After editing a file, save it and check the browser. Vite will update the running page automatically.

## Sign-in and OTP backend

The app starts with email or mobile-number sign-in. The API server is in the sibling `backend/` directory. Follow the project [README](../README.md) to start it and configure OTP delivery. In local development, the API prints codes to its terminal; actual email/SMS delivery requires provider credentials.

The Vite development server proxies `/api` requests to `http://localhost:3000`. To use a different API server, set this in a local `.env.local` file:

```text
VITE_API_BASE_URL=http://localhost:3000
```

Restart Vite after changing environment variables. Do not put email/SMS provider keys or other secrets in `VITE_` variables; they are exposed to the browser.

The backend should implement these endpoints:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/auth/session` | Return `{ "user": { "id": "...", "name": "...", "email": "..." } }` for a signed-in user; return HTTP `401` if there is no session. |
| `POST` | `/api/auth/otp/request` | Accept `{ "channel": "email" or "phone", "destination": "..." }`; send a short-lived, rate-limited code. Phone numbers use international format, e.g. `+919876543210`. |
| `POST` | `/api/auth/otp/verify` | Accept `{ "channel": "...", "destination": "...", "code": "123456" }`; validate the code and return the user. |
| `POST` | `/api/auth/logout` | Invalidate the session and clear its cookie. |

The backend implementation and its limits are described in the project [README](../README.md).

## Check for code problems

Run the ESLint check:

```powershell
npm run lint
```

No output means that no lint problems were found.

## Create a production build

Build the frontend for production:

```powershell
npm run build
```

The generated files are placed in the `dist/` directory. Do not edit the `dist/` files directly.

## Preview the production build

Build the project first, then start a local preview server:

```powershell
npm run build
npm run preview
```

Open the address printed by Vite. This preview is for checking the production build locally.

Press `Ctrl+C` in the terminal to stop the preview server.

## Common problems

### Port 5173 is already in use

Stop the existing Vite server with `Ctrl+C`, or start on another port:

```powershell
npm run dev -- --port 5174
```

### Dependencies appear broken or outdated

Reinstall dependencies:

```powershell
Remove-Item -Recurse -Force node_modules
Remove-Item -Force package-lock.json
npm install
```

Use this only as a reset step because it recreates the lock file.

### Build or page will not load

1. Stop the server.
2. Run `npm install`.
3. Run `npm run lint`.
4. Run `npm run build`.
5. Start the server again with `npm run dev`.
