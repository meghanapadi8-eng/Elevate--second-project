# Google OAuth configuration

Elevate's Google OAuth client secret is used only by the FastAPI backend. Never add it to frontend JavaScript, Netlify variables exposed to the browser, or source control.

Set these backend environment variables:

- `ELEVATE_GOOGLE_CLIENT_ID`: OAuth 2.0 web client ID from Google Cloud Console.
- `ELEVATE_GOOGLE_CLIENT_SECRET`: OAuth 2.0 web client secret.
- `ELEVATE_GOOGLE_REDIRECT_URI`: the exact backend callback URI for the current environment.
- `ELEVATE_BASE_URL`: the exact frontend origin, without a trailing slash.

Google Cloud Console must list these authorized redirect URIs:

- Production: `https://elevate-api-meghanapadi8-eng.onrender.com/auth/google/callback`
- Local development: `http://127.0.0.1:8000/auth/google/callback`

Use `https://melevate.netlify.app` as the production `ELEVATE_BASE_URL`. For local development, use the origin serving the static site, such as `http://localhost:5500`. Each backend environment must use the matching redirect URI and frontend URL.

The callback validates Google issuer, audience, expiry, verified email, and subject. OAuth state and PKCE verifiers are server-side, expire after 10 minutes, and are one-time use. The callback returns only a five-minute, one-time exchange code in the URL fragment; the browser exchanges it for a normal Elevate session.

Google identities are stored separately from users. A new verified Google email may create an OAuth-only Elevate account. If the email already belongs to an Elevate account, Google login is rejected until the user signs in with their existing password and explicitly links Google from Profile. Linking requires the Google email to match the authenticated Elevate email. Existing email/password login and logout behavior is unchanged.
