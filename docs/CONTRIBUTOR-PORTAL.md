# Contributor Submission Portal

## Purpose

The dedicated contributor workspace is available at `/contribute/`. It is separate from the administrator dashboard and is intended for approved contributors who submit press releases and announcements.

## Access

1. A Super Administrator opens **Team & contributors** in `/admin/`.
2. Invite the contributor's email address and select the **Author** role (shown as **Contributor** in the interface).
3. The invitee must sign in with GitHub using the same verified email address.
4. Author accounts are redirected to `/contribute/` after authentication.

The existing GitHub OAuth and invitation flow is retained. No shared passwords are created.

## Contributor permissions

Contributors can:
- Submit press releases.
- Submit announcements.
- View and edit their own unpublished submissions.
- See whether each submission is in review, published, or archived.

Contributors cannot:
- Publish, schedule, archive, or approve content.
- Edit another contributor's work.
- Manage website pages, navigation, policy content, team accounts, or enquiries.
- Use the general administrator dashboard.

The server enforces these restrictions; hiding controls in the browser is not the security boundary.

## Editorial workflow

Every new submission is saved with status `in_review`. Press releases are assigned to the existing **Press Releases** category and announcements to **News and Updates**. Press release media-contact details are saved in the existing `press_releases` table.

An editor or administrator reviews the submission in **News & articles**, edits it where necessary, and publishes it only after approval. Published and archived submissions become read-only to the contributor.

## Media uploads

This first contributor portal release accepts text content and media-contact details. Image/document attachments are not included in this release. The Cloudflare R2 buckets exist, but the active production Worker currently has no R2 binding; attachment uploads require a separately reviewed R2 binding and upload/delivery implementation.

## Deployment note

The changes are isolated on `feature/contributor-submission-portal`. Do not deploy this branch to the live Worker until the production OAuth callback, D1 binding, and Worker secret bindings have been preserved and the role-based workflow has been verified.
