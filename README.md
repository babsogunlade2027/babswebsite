# BABS Website

Official public information and campaign website for Hon. Babatunde Sunday Ogunlade (BABS), Ibarapa East State Constituency, Oyo State.

## Project structure
- `index.html` — public homepage
- `about.html`, `priorities.html`, `press.html`, `gallery.html`, `contact.html`, `privacy.html` — public information pages
- `assets/css/` and `assets/js/` — styles and browser scripts
- `images/unattached/` — supplied images not yet used by a page or content item
- `admin/` — Decap CMS interface and configuration
- `_posts/news/` and `_posts/gallery/` — editorial content collections
- `config/site-config.json` — central site and brand configuration
- `docs/` — deployment and editorial guidance
- `tests/` — release verification checklist
- `worker.js` — Cloudflare Worker static repository proxy and CMS OAuth endpoints

## Brand
- Primary: deep green `#0b5d34`
- Accent: gold `#f5b301`
- Navy: `#0B1B3D`
- Tagline: Building the Future. Empowering the People. Advancing Ibarapa East

## Content integrity
Proposed priorities must remain clearly distinguished from completed achievements. Do not invent claims, endorsements, figures or quotations. Public content requires editorial verification and approval.

## CMS
Visit `/admin/` and authenticate with an authorised GitHub account. See [Deployment Guide](docs/DEPLOYMENT.md).
