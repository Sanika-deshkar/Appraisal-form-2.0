# Faculty Appraisal Portal

A modern React-based faculty appraisal and review portal for managing self-appraisals, multi-level approvals, score validation, supporting documents, and final appraisal reports across university roles.

The application is designed for an academic appraisal workflow where faculty and staff submit structured forms, reviewers evaluate the submissions according to role and hierarchy, and final reports are generated with consistent scoring summaries.

## Highlights

- Role-based dashboards for Faculty, HOD, Director, Dean, VC, CISR, and non-teaching review flows
- Multi-stage appraisal workflow with reviewer-specific score columns and remarks
- Separate appraisal forms for engineering, non-engineering, media/communication, design/arts, CISR, and non-teaching staff
- Section-wise scoring with max-score limits, average-based score handling, and validation
- Draft saving, final submission, approval forwarding, and review status tracking
- Supporting document upload/view support for appraisal entries
- Printable/generated appraisal reports with detailed section summaries
- Protected routes and profile-driven dashboard routing
- Deployment-ready setup for Vite, Netlify, Firebase Hosting, Docker, and Nginx

## Tech Stack

- React 19
- Vite 8
- React Router 7
- Axios
- ESLint
- Firebase Hosting configuration
- Netlify configuration
- Docker + Nginx production image

## Project Structure

```text
frontend-FacultyAppraisal/
|-- public/                  # Static public assets
|-- scripts/                 # Project verification scripts
|-- src/
|   |-- auth/                # Protected routes and session handling
|   |-- components/          # Shared UI components
|   |-- constants/           # Form config, hierarchy, routing rules
|   |-- context/             # Shared React context providers
|   |-- features/            # Appraisal form variants and dynamic-appraisal features
|   |-- hooks/                # Shared React hooks
|   |-- pages/               # Role dashboards and auth/profile pages
|   |-- services/            # API, persistence, and workflow services
|   `-- utils/               # Scoring, reports, validation, hierarchy helpers
|-- Dockerfile
|-- firebase.json
|-- netlify.toml
|-- nginx.conf
|-- package.json
`-- vite.config.js
```

## Main Workflows

### Faculty Appraisal

Faculty users can complete appraisal sections, attach supporting documents, save drafts, validate required fields, submit the form, and generate reports.

### Review Hierarchy

The portal supports appraisal review and forwarding across role-specific dashboards:

- HOD / Center Head review
- Director review
- Dean review
- Vice Chancellor review and finalization, including a pre-VC average score summary
- Registrar / Reporting Officer flows for non-teaching staff

### School and Form Routing

The application maps users to the correct appraisal form and review path using school, department, and role metadata. Supported school groups include:

- Engineering schools
- Non-engineering schools
- Media and Communication Studies
- Design and Applied Arts
- CISR

## Getting Started

> **Full Localhost Demo (Zero-Postgres, Auto-Seeded Dummy Data):**
> Start the backend demo server from `Faculty_appraisal` with `python scripts/local_demo/run_backend.py` (auto-creates a 2-year dummy SQLite DB with 25 synthetic accounts, password `Demo@1234`, 2FA disabled), create `.env.local` here with `VITE_API_BASE_URL=http://localhost:8000/api/v1` and `VITE_KEYCLOAK_URL=`, then run `npm install && npm run dev -- --port 5173`. See `Faculty_appraisal/Docs/LOCAL_DEMO_SETUP.md` for all demo accounts and Admin Panel setup.

### Prerequisites

Install:

- Node.js 20 or newer
- npm

### Installation

```bash
npm install
```

### Environment Variables

Create a local `.env` file from the example:

```bash
cp .env.example .env
```

Configure the backend API endpoint:

```env
VITE_API_BASE_URL=https://your-api-host.example.com/api/v1
```

The app also has a built-in default API base URL in `src/services/api.js`, but using `.env` is recommended for local and deployment-specific configuration.

## Available Scripts

Start the development server:

```bash
npm run dev
```

Create a production build:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

Run ESLint:

```bash
npm run lint
```

Verify hierarchy configuration:

```bash
npm run verify:hierarchy
```

Check appraisal data integrity:

```bash
npm run check:integrity
```

The `scripts/` folder also has several targeted one-off verification scripts (draft-save confirmation, standard-form read compatibility, course-file dropdown integrity, A8 qualification integrity, creative-form reload, etc.) that aren't wired into `package.json` — run them directly with `node scripts/<name>.mjs` when working on the area they cover.

## Deployment

### Netlify

This repository includes `netlify.toml`.

Build command:

```bash
npm run build
```

Publish directory:

```text
dist
```

### Firebase Hosting

This repository includes `firebase.json` configured to serve the Vite build from `dist` with SPA rewrites.

```bash
npm run build
firebase deploy
```

### Docker

Build the image:

```bash
docker build --build-arg VITE_API_BASE_URL=https://your-api-host.example.com/api/v1 -t faculty-appraisal-frontend .
```

Run the container:

```bash
docker run -p 8080:8080 faculty-appraisal-frontend
```

## Configuration Notes

- App-level constants such as default academic year and portal name are defined in `src/constants/formConfig.js`.
- `src/constants/universityHierarchy.js` shapes university schools, dean tracks, department routing, and aliases, while the live school/department catalog is fetched from the backend.
- Form-type routing is defined in `src/constants/formRouting.js` (including Dynamic Form Builder schemas).
- API communication is centralized through `src/services/api.js`.
- Scheduled server maintenance alerts (top marquee banner + OS desktop popup) live in `src/components/common/MaintenanceBanner.jsx`.
- Stale-tab overwrite protection (optimistic concurrency locking, `HTTP 409 Conflict`) is tracked per tab in `src/utils/snapshotVersionStore.js`.
- Full appraisal report generation is handled in `src/utils/fullFormReport.js`.

## Quality Checks

Before opening a pull request or deploying, run:

```bash
npm run build
npm run lint
npm run verify:hierarchy
npm run check:integrity
```

## Repository Notes

- **New Maintainers & AI Agents:** Read [AGENTS.md](AGENTS.md) (and `Faculty_appraisal/Docs/HANDOVER_GUIDE.md`) before making changes or deploying.
- Do not commit local `.env` files or private credentials.
- Keep scoring changes centralized in the shared utility files where possible.
- When adding a new role, school, or appraisal path, update both hierarchy routing and dashboard/report behavior.
- When changing labels or scoring rules, verify the affected dashboard tables and generated reports together.

## License

This project is intended for institutional use. Add the appropriate license file before distributing or open-sourcing the repository.
