# AGENTS.md — Faculty Appraisal Portal Frontend (`Appraisal-form-2.0`)

This repository is the React 19 + Vite 8 user-facing portal for PBAS (`https://pbas.dypiu.ac.in`), serving Faculty, HOD, Director, Dean, Center Head, Reporting Officer, Registrar, Vice Chancellor, and Non-Teaching Staff.

> For the full 4-repo architecture (`Faculty_appraisal`, `pbas_admin`, `Appraisal-form-2.0`, `Faculty_appraisal_Analytics`), Agile engineering workflow, VM deployment runbook, dynamic form builder & multi-year preservation rules, and backend security invariants, see `Faculty_appraisal/Docs/HANDOVER_GUIDE.md`, `Faculty_appraisal/Docs/DYNAMIC_FORM_BUILDER_GUIDE.md`, and `Faculty_appraisal/Docs/TESTING_AND_DEPLOYMENT_RUNBOOK.md`.

---

## Architecture Quick Map
- `src/services/api.js` — Central Axios client (base URL from `VITE_API_BASE_URL`, automatic Bearer JWT attachment).
- `src/services/schoolsService.js` + `src/constants/universityHierarchy.js` — Live school registry fetched from `GET /api/v2/schools`. **There is deliberately no hardcoded fallback school list.**
- `src/constants/formRouting.js` — Maps school form variants (`FORM_A` Standard, `FORM_B` Media, `FORM_C` Design, `CISR`, plus custom schema previews).
- `src/features/faculty-appraisal/` — Standard, Creative (Media & Design), and dynamic schema appraisal forms.
- `src/pages/dashboards/` — Role-specific dashboards (`HOD`, `Director`, `Dean`, `VC`, `Registrar`, `Reporting Officer`, `NonTeachingStaff`).
- `src/pages/Signup.jsx` & `src/components/dashboard/CreateHodForm.jsx` — Auth registration flows (see Security Note below).
- `src/components/common/MaintenanceBanner.jsx` — Polls `GET /api/v1/maintenance/status` to render a top scrolling maintenance countdown marquee and trigger OS desktop/side notifications warning online faculty to save work before server restarts.
- `src/utils/snapshotVersionStore.js` — Per-tab in-memory optimistic locking version store (`expected_version`) that prevents stale browser tabs from silently overwriting newer saves (handles backend `HTTP 409 Conflict` with a clean reload prompt).
- **Future Analytics Button Hook:** The backend already exposes `GET /api/v1/analytics-access/me` returning `{ allowed, role, scope, school, department }` so leadership dashboards (`VC`, `Dean`, `Director`) can conditionally show an Analytics launch button (`#token=`) later with zero backend changes.

---

## Past Pitfalls & Guardrails (Do Not Repeat)

1. **"Waiting for your school assignment" screen (`MyAppraisalSection.jsx`):**
   - Triggered whenever `GET /api/v2/schools` returns `[]` (empty) or fails — usually because the backend's `public.schools` table wasn't seeded after a DB restore. Never hardcode fake schools in the frontend to hide a missing backend seed; fix `public.schools` on the backend instead.
2. **Registration Role Restrictions (`Signup.jsx` vs `CreateHodForm.jsx`):**
   - The backend strictly blocks unauthenticated `/auth/register` for privileged roles (`super_admin`, `admin`, `vc`, `dean`, `director`, `hod`, etc. return `403`).
   - `CreateHodForm.jsx` works because it sends the logged-in Director's Bearer token when creating an `hod` in their own school.
   - Public self-registered users start with `is_verified=false` and must verify email before logging in.
3. **Never hardcode VM IPs in source code or `public/`:**
   - Pass `VITE_API_BASE_URL` at Docker build time (`--build-arg VITE_API_BASE_URL="/api/v2"` for production behind Nginx, or the testing API URL for the testing container).
4. **Never commit `.env`, `.env.*` (except `.env.example`), `.sql` dumps, or credentials.**
5. **Known minor polish items (non-blocking):**
   - `GET /api/v2/appraisal/window-status` currently returns `404` on dashboard load (safe to ignore or implement backend route cleanly).
   - Center Head sidebar badge currently renders `HOD` (shared `HODDashboard` component) and an in-flight queue request during logout can log a harmless `401`.
   - `Signup.jsx` still lists restricted roles in `BASE_ROLE_OPTIONS` (backend rejects them with `403`; consider trimming the dropdown to `Faculty` and `Non-Teaching Staff`).

---

## Testing & Deployment Workflow

Before pushing or deploying:
```bash
npm ci
npm run build
npm run lint
npm run verify:hierarchy
npm run check:integrity
```

Always deploy to the **Testing** container (`faculty_appraisal_frontend_test`, port `3002`) and test all 4 form families (`SoEMR` Standard, `SoMCS` Media, `SoD` Design, `CISR`) plus Non-Teaching before updating Production (`faculty_appraisal_frontend`, port `3000`). Always use clearly marked `Test QA` accounts (`test.qa.*@dypiu.ac.in`) and delete them after QA.
