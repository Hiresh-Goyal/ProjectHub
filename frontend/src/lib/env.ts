/**
 * Runtime configuration. The API base URL comes from VITE_API_BASE_URL so it is never
 * hardcoded in components. In development the default `/api/v1` goes through the Vite proxy.
 */
const raw = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();

export const API_BASE_URL = (raw && raw.length > 0 ? raw : '/api/v1').replace(/\/+$/, '');

const isAbsolute = /^https?:\/\//i.test(API_BASE_URL);

/**
 * A production build that was never told where the backend is would silently call the frontend's own host, so it shows a clear
 * configuration error instead. Setting the variable to a relative path (`/api/v1`) is a deliberate choice that works when the host
 * forwards that path to the backend, which keeps the sign-in cookie on the same site (see the README).
 */
export const API_CONFIG_ERROR: string | null =
  import.meta.env.PROD && !(raw && raw.length > 0)
    ? 'The backend URL is not configured. Set VITE_API_BASE_URL to the full API URL (ending in /api/v1) and redeploy.'
    : null;

if (import.meta.env.PROD && isAbsolute && !API_BASE_URL.startsWith('https://')) {
  // Passwords, access tokens and the sign-in cookie would all travel unencrypted, and browsers refuse Secure cookies over HTTP.
  console.warn('VITE_API_BASE_URL is not using HTTPS. Passwords and access tokens would be sent in the clear.');
}

/**
 * The backend sends moments as zone-less `LocalDateTime` text (no `Z`, no offset), written in the
 * time zone of the machine it runs on. Hosts such as Render run in UTC, which is the default here.
 * If your backend runs somewhere else, set VITE_SERVER_TIME_ZONE to its IANA name (for example
 * `Asia/Kolkata`), otherwise "5 minutes ago" would be off by the difference.
 */
export const SERVER_TIME_ZONE = ((import.meta.env.VITE_SERVER_TIME_ZONE as string | undefined)?.trim() || 'UTC');

export const REPO_URL = 'https://github.com/Hiresh-Goyal/ProjectHub';
