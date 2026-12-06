# CRM, BABS Live and deployment runbook

## What this change adds

- `/live.html`: public broadcast player supporting YouTube Live (recommended) and Cloudflare Stream, with a clear offline state.
- Homepage BABS Live panel and link to community engagement.
- `/engage.html`: consent-based constituency enquiry and volunteer registration.
- `/admin/crm.html`: restricted administration for enquiries, volunteers, events and broadcast settings.
- Worker API routes for public intake, CRM administration, event management, YouTube broadcast configuration and optional Cloudflare Stream input creation.
- Migrations `0005_constituency_crm_and_broadcast.sql` and `0006_youtube_live_broadcast.sql`.

CRM records are for voluntarily submitted service enquiries, event coordination and volunteer administration. Do not use them to infer political opinions, religion, ethnicity, health, or other sensitive characteristics, or to create political persuasion profiles. Restrict access and retention to the minimum necessary.

## Database status

Cloudflare D1 resources:
- Production: `babs-cms-production` (`ce86e7a4-c7d7-4630-8924-62e7b64aae73`)
- Staging: `babs-cms-staging` (`22ddccb3-9d97-4260-88be-9af55a999e1d`)

Migrations 0005 and 0006 have been applied to both production and staging D1. Migration 0005 adds the CRM and broadcast tables; migration 0006 adds the broadcast provider and YouTube video ID fields. Both are additive schema changes and do not alter or delete existing content or user records.

## Important deployment isolation warning

The Cloudflare Worker Custom Domains API currently reports both `babatundeogunlade.com` and `www.babatundeogunlade.com` attached to Worker `babswebsite-preview` in its production environment. That Worker currently has a D1 binding named `DB` pointing at the production database. The separate `babs07` Worker has no bindings in its settings.

Release status (6 December 2026): production deployment is now version 31 of Worker `babswebsite-preview`, using the production D1 database and the `main` content branch. The deployment preserved the existing GitHub OAuth secret bindings. Both production custom domains remain attached to the Worker in the production environment. The isolated preview remains separate and uses staging D1.

## Isolated Worker preview

A non-production Worker version has been uploaded as version 30 with alias `crm-preview`. It uses the staging D1 database and reads public site assets from branch `feature/crm-live-broadcast-upgrade`. GitHub OAuth secret bindings are inherited without exposing their values. Production traffic was not shifted.

Preview URL: https://crm-preview-babswebsite-preview.liberalreporters.workers.dev

The Worker preview URL is public. It contains only the staging database and should be used for controlled functional checks, not for real constituent information. The production release is version 31 and uses the production D1 database. The existing GitHub OAuth application callback is dynamically derived from the request hostname and is registered for the production hostname; administrator login on the preview hostname will require a separate OAuth app/callback configuration. The Netlify pull-request preview is a static preview and does not route its `/api/*` requests to this Worker.

## YouTube Live (recommended no-additional-streaming-platform-cost option)

The broadcast player supports YouTube Live without a YouTube API key or Cloudflare Stream subscription. An authorised administrator can open `/admin/crm.html`, select YouTube Live, enter the 11-character video ID for a scheduled or active broadcast, and enable public display. In YouTube Studio, verify the channel is eligible to live stream, schedule or start the event, and allow embedding. The player embeds through YouTube's privacy-enhanced `youtube-nocookie.com` host. The public player is enabled/disabled manually; its availability flag does not independently verify whether YouTube is currently transmitting.

## Optional Cloudflare Stream activation

Cloudflare Stream must be enabled on the account before a live input can be created. Current Stream API calls cannot create live inputs until the account has an active Stream entitlement.

After enabling Stream:

1. Create a Cloudflare API token with the minimum Stream edit permissions needed to manage live inputs.
2. Add Worker secret `CF_STREAM_API_TOKEN` (never commit this value).
3. Add Worker variable `CF_STREAM_ACCOUNT_ID` with the Cloudflare account ID.
4. Apply the Worker code to a staging deployment first.
5. Sign in at `/admin/crm.html`, open BABS Live and create the live input.
6. Copy the RTMPS URL and private stream key once into OBS Studio. Do not paste the key into the playback UID field or public source code.
7. The Worker extracts the Stream customer code from the live input response when Cloudflare returns its WebRTC publish URL. Confirm that the customer code is populated in the broadcast settings; if it is absent, obtain it from the Cloudflare Stream dashboard and enter the code only (without the `customer-` prefix).
8. The playback UID is populated from the live input ID. Save the settings with public display disabled until an end-to-end test succeeds.
9. Start a private test broadcast, verify the public player and live status, then enable public display.

The live input is configured for automatic recording and restricts embedding to `babatundeogunlade.com` and `www.babatundeogunlade.com`.

## Security and operational settings

- GitHub OAuth remains the administrator identity provider.
- Mutating CRM and broadcast routes require same-origin validation and the existing CSRF token.
- CRM contact and volunteer records are accessible only to super administrators and administrators.
- Public forms require explicit contact consent and are rate limited.
- Publishing credentials are returned once to an authorised administrator and are not persisted in D1.
- Worker environment secrets must remain server-side.
- Use the least-privilege role for every administrator and review activity logs.
- Define a retention schedule and a documented deletion process for enquiry and volunteer records.

## Verification checklist


- [x] Apply migrations 0005 and 0006 to production and staging D1; verify the CRM and broadcast schema.
- [x] Verify production version 31 and staging preview version 30 use separate D1 databases.
- [ ] Verify GitHub OAuth login, logout, CSRF checks and administrator role restrictions.
- [ ] Submit one test enquiry and one volunteer registration with consent.
- [ ] Confirm missing consent and excessive submissions are rejected.
- [ ] Confirm only administrators can view or update CRM records.
- [ ] Create, publish and display a test event.
- [ ] Confirm public broadcast remains offline when no active live input exists.
- [ ] Configure a scheduled YouTube Live video ID, allow embedding in YouTube Studio, and test the public player before the first event.
- [ ] Optional: enable Stream, create a live input and test OBS RTMPS ingestion.
- [ ] Confirm the private stream key is never present in browser responses, D1, Git history or logs.
- [ ] Confirm the player works on mobile and desktop and returns to offline after disconnect.
- [ ] Verify HTTPS, CSP, accessibility, metadata, sitemap and page performance.
- [x] Review the deployment diff and preserve the previous production Worker version for rollback.
- [ ] Perform browser-based production smoke tests for OAuth admin access, contact/volunteer intake and the YouTube embed.
