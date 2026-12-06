# CRM, BABS Live and deployment runbook

## What this change adds

- `/live.html`: public Cloudflare Stream player page with a clear offline state.
- Homepage BABS Live panel and link to community engagement.
- `/engage.html`: consent-based constituency enquiry and volunteer registration.
- `/admin/crm.html`: restricted administration for enquiries, volunteers, events and broadcast settings.
- Worker API routes for public intake, CRM administration, event management and Cloudflare Stream input creation.
- Migration `0005_constituency_crm_and_broadcast.sql`.

CRM records are for voluntarily submitted service enquiries, event coordination and volunteer administration. Do not use them to infer political opinions, religion, ethnicity, health, or other sensitive characteristics, or to create political persuasion profiles. Restrict access and retention to the minimum necessary.

## Database status

Cloudflare D1 resources:
- Production: `babs-cms-production` (`ce86e7a4-c7d7-4630-8924-62e7b64aae73`)
- Staging: `babs-cms-staging` (`22ddccb3-9d97-4260-88be-9af55a999e1d`)

Migrations 0001–0005 have been applied to the staging database. Migration 0005 is also applied to production as an additive schema-only migration: it creates the CRM and broadcast tables and seeds an offline BABS Live settings row. It does not alter or delete existing content or user records.

## Important deployment isolation warning

The Cloudflare Worker Custom Domains API currently reports both `babatundeogunlade.com` and `www.babatundeogunlade.com` attached to Worker `babswebsite-preview` in its production environment. That Worker currently has a D1 binding named `DB` pointing at the production database. The separate `babs07` Worker has no bindings in its settings.

Do not deploy this branch to the attached production Worker until its binding and release configuration has been reviewed. The preview Worker must be moved to the staging D1 database while preserving its existing GitHub OAuth secret binding. The OAuth secret is write-only and was not copied or overwritten. Configure the staging binding through the Cloudflare dashboard or a reviewed Worker version update that inherits/preserves the existing secret binding. Verify that the production domains remain attached to the intended production deployment.

## Isolated Worker preview

A non-production Worker version has been uploaded as version 29 with alias `crm-preview`. It uses the staging D1 database and reads public site assets from branch `feature/crm-live-broadcast-upgrade`. GitHub OAuth secret bindings are inherited without exposing their values. Production traffic was not shifted.

Preview URL: https://crm-preview-babswebsite-preview.liberalreporters.workers.dev

The Worker preview URL is public. It contains only the staging database and should be used for controlled functional checks, not for real constituent information. The existing GitHub OAuth application callback is dynamically derived from the request hostname and is registered for the production hostname; administrator login on the preview hostname will require a separate OAuth app/callback configuration. The Netlify pull-request preview is a static preview and does not route its `/api/*` requests to this Worker.

## Cloudflare Stream activation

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

## Verification checklist before production release

- [ ] Apply migration 0005 to the intended D1 database and verify all five CRM/broadcast tables.
- [ ] Verify production and staging Workers use separate D1 databases.
- [ ] Verify GitHub OAuth login, logout, CSRF checks and administrator role restrictions.
- [ ] Submit one test enquiry and one volunteer registration with consent.
- [ ] Confirm missing consent and excessive submissions are rejected.
- [ ] Confirm only administrators can view or update CRM records.
- [ ] Create, publish and display a test event.
- [ ] Confirm public broadcast remains offline when no active live input exists.
- [ ] Enable Stream, create a live input and test OBS RTMPS ingestion.
- [ ] Confirm the private stream key is never present in browser responses, D1, Git history or logs.
- [ ] Confirm the player works on mobile and desktop and returns to offline after disconnect.
- [ ] Verify HTTPS, CSP, accessibility, metadata, sitemap and page performance.
- [ ] Review the deployment diff and retain a rollback plan before production release.
