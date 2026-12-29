# Deen Sphere – Cloudflare migration draft

This is a separate copy of the latest uploaded repository. No remote repository, Worker, Firebase account, or Cron trigger was changed. The original index.html, public-config.js, service workers, Vercel API files, widget-sync.js, and Firestore rules are unchanged.

## 1. Use the latest project

The Cloudflare Worker named `deen-sphere1922` was connected to the older GitHub repository `Deen-Sphere1922`. The latest source is `deen-sphere.1922`. Extract this ZIP in a new folder. In the latest repository, add the new `cloudflare/` directory, `wrangler.jsonc`, `CLOUDFLARE-SETUP.md`, and append `/dist/` to the existing .gitignore. The full ZIP is supplied for reference. Do not overwrite the latest repository's other files if they were edited after the upload. Never upload local credentials, .env files, or generated dist. You may use a separate migration branch first.

In Cloudflare > Workers & Pages > deen-sphere1922 > Settings > Builds, connect the latest repository (disconnect the older git integration if necessary, not the Worker itself). Select the branch containing the new files. Use:

- Build command: `node cloudflare/build-assets.mjs`
- Deploy command: `npx wrangler deploy`
- Root directory: `/`

Set these before starting a new deployment. The asset builder copies only the named browser files into dist/; no server source or private environment files are published as assets.

After a successful build, open the public URL followed by /api/health. It should return:
`{"ok":true,"backend":"cloudflare","version":1}`.
This proves the Worker handler is deployed, not that secrets, Firebase or push delivery work.

## 2. Add private runtime secrets

Cloudflare > deen-sphere1922 > Settings > Variables and Secrets > Production. The static-only error should be gone after deploying the new Worker handler.

Required for the core:

- FIREBASE_SERVICE_ACCOUNT: complete private JSON for the existing Firebase project (authorized credential). Activate only the required IAM permissions; avoid sharing admin keys.
- FIREBASE_WEB_API_KEY: existing Firebase web key, for Firebase's native reset email API.
- CRON_SECRET: match the existing Cron Worker; if generating a replacement, change both together during cutover.
- VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY: original matching pair if available. Otherwise generate a matching pair locally and replace only vapidPublicKey in public-config.js; then reconnect devices. Never upload the private key.
- APP_ORIGIN: https://deen-sphere1922.deensphere1922.workers.dev (optional for this Worker; direct news calls do not need it).

Do not add API secrets for disabled integrations. GitHub .env.example is a blank reference and is not loaded by the deployed Worker. Cloudflare runtime secrets are separate from build variables. No need to create a new Firebase project. Add the new domain under Firebase Authentication > Settings > Authorized domains.

## 3. Verify before changing Cron

- /api/health returns the liveness JSON above.
- /api/news-cron without a secret returns 401 (do NOT expose the secret in a URL).
- /api/widget-data without a token returns 401.
- Sign in on the new site and verify existing Firestore data, Routine, Tracker and audio.
- For password reset, set the Firebase Authentication password-reset template to its default Firebase-hosted action handler. This migration sends Firebase's native reset email. The previous custom email provider and custom five-password history confirmation endpoint are not migrated; the native hosted reset page does not enforce the custom history feature.
- Deen Guide AI and external AI/search integrations are disabled in the Cloudflare Worker. Original files remain unchanged in the project, but no request invokes them. The public frontend still shows those routes; API calls return a clear unavailable response.
- The custom test-push endpoint is disabled on this deployment. Do not use it as proof of real delivery.

For the real Cron test, wait until new app authentication works and new device notification subscriptions have been saved. Then change ONLY the scheduler URL in the existing deensphere-cron Worker to:
https://deen-sphere1922.deensphere1922.workers.dev/api/news-cron

Keep the Authorization: Bearer secret header and minute schedule. Use only one active scheduler for the shared Firebase data. If the old Vercel route is still failing, temporarily disable its old trigger while testing. Do not delete your Firebase project, database or old source deployment.

The new app keeps the existing prayer schedule and dedupe logic: prayer time or one-minute-late window, check notifications at +30 minutes. The existing push worker and popup/audio logic are unchanged. Actual mobile notifications and audio are subject to permissions, platform restrictions, network, Cloudflare CPU and push provider delivery.

For Scriptable: after widget endpoint is working, change BASE to the new URL and retain the existing authorized widget access code if still valid. Reconnect when necessary. iOS widget refresh scheduling is still controlled by iOS.

## 4. Free-tier limitations / tests

The local tests used mocked Firestore and push providers, not production credentials. Six test suites passed: routing/auth checks, static asset allowlist, widget authorization and real audio position, all five prayers and +30 checks with duplicate prevention, Web Push encryption/VAPID signature, and Firebase OAuth/Firestore REST encoding. To repeat: `node cloudflare/build-assets.mjs` then `node --test cloudflare/smoke.test.js`.

No live Wrangler deployment, Firebase permission test, RSS network test, real push or iOS browser test was performed. The Worker uses REST with signed service-account OAuth, native Web Crypto Web Push, and the original local prayer algorithm. It does not bundle Firebase Admin's Node gRPC client in the Worker.

The free Workers tier has 10 ms CPU per invocation and 50 subrequests per invocation; 100,000 requests/day. The minute scheduler scans user settings and may exceed Free CPU/subrequest limits or Firebase daily read limits. Start with a small number of accounts; watch Worker and Firebase usage. If the scan is too expensive, the correct long-term solution is a due-time indexed queue and bounded batches, not more frequent retries or an automatic paid upgrade. Scheduled events may be delayed. The previous Vercel configuration and original backend code are preserved and remain independent of Cloudflare.

Cloudflare references:
- https://developers.cloudflare.com/workers/static-assets/binding/
- https://developers.cloudflare.com/workers/ci-cd/builds/configuration/
- https://developers.cloudflare.com/workers/platform/limits/
