# ATLASS — Final Development, QA, and Security Review Handover Report

**Date:** 2026-12-22  
**Target Platform:** ATLASS (`http://127.0.0.1:8080`)  
**Scope:** Remediation of all pending 2026-12-16 review defects (`ATLASS-01` through `ATLASS-11`), Professional VAPT Report & Excel upgrades, live controlled lab demonstrations, regression testing, and final handover.

---

## Updated Progress Tracker

| Task ID | Requirement | Original observation | Implementation performed | Files modified | Test performed | Actual result | Evidence | Status | Remaining limitations |
|---|---|---|---|---|---|---|---|---|---|
| ATLASS-01 | Fix assessment stuck at 66% when jobs partially fail | `assessments.status` was `VARCHAR(20)` rejecting `completed_with_errors` (21 chars) | Widened `assessments.status` and `scan_jobs.status` to `String(32)` / `VARCHAR(32)` via Alembic migration `0004` | `backend/app/models.py`, `backend/alembic/versions/0004_widen_assessment_status.py` | Unit/DB test (`test_atlass01_completed_and_completed_with_errors_lifecycle`) + Live API Test A (`d6bb3558...`) & Test B (`2232fae0...`) | Test A: `completed` (100%); Test B (`tls_http` ok + `dependencies` failed): `completed_with_errors` (100%) | Postgres column schema (`32`), live API responses & Celery logs | Completed and verified | None |
| ATLASS-02 | Fix Nuclei scanner exit 1 & empty templates | `/data/nuclei-templates` was empty and root-owned (`root:root`), causing exit 1 (`no templates provided for scan`) | Chowned & populated `atlass_nuclei-templates` volume with v10.5.4 (14,964 templates); mounted read-only into `api` for preflight; added `/opt/nuclei-templates` fallback & stderr error capture + zero-finding distinction in `NucleiScanner`; updated `Dockerfile` & `requirements.bat`; rebuilt `api`, `worker`, `beat` images | `backend/app/scanners/nuclei.py`, `backend/Dockerfile`, `docker-compose.yml`, `requirements.bat` | `TestNucleiScannerFixes` (3 unit tests) + live Celery Nuclei scan against controlled local lab (`http://atlass-lab:8888`) & clean `/clean` endpoint + rebuilt image `/opt/nuclei-templates` check | Detected `git-config` & `apache-detect` (2 findings, `completed`); `/clean` logged `completed successfully with 0 findings` (`completed`); fresh `docker compose build api worker beat` succeeded with `/opt/nuclei-templates` & `/data/nuclei-templates` present | `NucleiScanner().available()`, live Celery job logs, `docker compose build` output | Completed and verified | None |
| ATLASS-03 | Fix public OpenAPI schema 404 | Nginx regex `.json$` rule blocked `GET /api/v1/openapi.json` | Changed Nginx proxy block to `location ^~ /api/` so API routes bypass extension deny regex while static `.json` stays blocked | `frontend/nginx.conf` | `TestDocsAndCsp.test_openapi_schema_accessible` + live HTTP check `http://127.0.0.1:8080/api/v1/openapi.json` | HTTP `200`, 125,296 bytes JSON, single CSP header | Live HTTP response headers & `TestClient` | Completed and verified | None |
| ATLASS-04 | Fix Swagger UI CSP rendering error | Swagger UI at `/api/v1/docs` used external JS/CSS CDNs & inline init script blocked by CSP | Bundled `swagger-ui-bundle.js` & `swagger-ui.css` under `backend/app/static/swagger/`, added `/api/v1/docs/swagger-init.js` & `/api/v1/docs/assets/*`, set `script-src 'self'` in `DOCS_CSP` | `backend/app/main.py`, `backend/app/static/swagger/swagger-ui-bundle.js`, `backend/app/static/swagger/swagger-ui.css` | `TestDocsAndCsp` + real browser inspection on `http://localhost:8080/api/v1/docs` | HTTP `200`, Swagger UI renders (`auth` through `system` tags via virtualized list) with 0 console/CSP errors | Browser DOM inspection & screenshot (`step_2_shot_1.png`) | Completed and verified | None |
| ATLASS-05 | Document & clarify Super Admin bootstrap password rule | Bootstrap failed silently if password contained email username (`admin`) | Improved error logging in `bootstrap_system()` detailing requirements & CLI command; updated `.env.example` & removed hardcoded default password echo from `requirements.bat` | `backend/app/main.py`, `.env.example`, `requirements.bat` | `TestPasswordBootstrapPolicy` (2 unit tests) | Passwords containing email local-part rejected cleanly; compliant passwords accepted | Unit test output & `main.py` log logic | Completed and verified | None |
| ATLASS-06 | Upgrade to 12-section Professional VAPT Report + Editable Metadata | PDF lacked Cover, Document Control, Methodology, Scope, 14-row Findings, Positive Controls, Roadmap, Conclusion, Appendices; Executive capped at 15 | Added `VaptMetaIn`, `PATCH /reports/{id}`, `FindingPatch` VAPT enrichment fields, full 12-section `collect()` & `render_pdf()`, UI metadata controls | `backend/app/reports.py`, `backend/app/routers/reports.py`, `backend/app/routers/findings.py`, `backend/app/findings_service.py`, `frontend/src/pages/Reports.tsx`, `frontend/src/pages/Findings.tsx` | `test_atlass06_atlass07_vapt_report_and_cross_format_consistency` + live 4-format report export (`pdf`, `xlsx`, `csv`, `json`) on 88 findings | 221,289-byte `%PDF-` generated; all 12 sections & 14 finding rows populated; manual vs scanner-only distinguished | Downloaded `vapt_demo_report.{pdf,xlsx,csv,json}` & JSON snapshot | Completed and verified | PDF technical finding detail pages capped cleanly at 500 findings (excess clearly noted as included in XLSX/CSV/JSON) |
| ATLASS-07 | Report Quality, XLSX `Technical Findings`, Deduplication, Severity Normalization, Parity | XLSX lacked full Technical Findings sheet; needed intelligent grouping, dual severity, comparison details, and cross-format count consistency | Added `Technical Findings` (23 cols), `Grouped Findings` (preserving all URLs/params/raw IDs), `Remediation Roadmap`, `Scope & Tools`, `Historical Comparison` sheets; preserved `scanner_severity` vs normalized `severity`; normalized non-list JSONB fields (`_as_str_list`) | `backend/app/reports.py` | Unit parity check + live `openpyxl` inspection of `vapt_demo_report.xlsx` vs CSV/JSON | JSON=88, CSV=88, XLSX `Technical Findings`=88, `Grouped Findings`=79; 0 count discrepancies | `openpyxl` row/header verification output | Completed and verified | None |
| ATLASS-08 | Fix Assessment row click route mismatch | `/assessments/:id` rendered `<Assessments />` list instead of detail view | Imported `AssessmentDetail` in `App.tsx` and mapped `/assessments/:id` to `<AssessmentDetail />`, rebuilt frontend | `frontend/src/App.tsx` | TypeScript check (`tsc --noEmit`), Vite production build (`index-AwUq4mrt.js`), interactive Playwright login -> `/assessments` row click (`Demo ATLASS-01B Partial Scanner Failure`) -> `/assessments/:id` verification | URL navigated to `http://localhost:8080/assessments/2232fae0-1c56-4b5c-a9c1-7c85afeb8a06`; rendered `AssessmentDetail` (`Completed With Errors`, `100%`, `tls_http` & `dependencies` scan jobs, 0 console errors) | Playwright screenshot (`step_10_shot_1.png` / `final_step_16.png`) & `vite build` output | Completed and verified | None |
| ATLASS-09 | Eliminate duplicate CSP headers | Nginx `server`-level `security-headers.conf` added duplicate CSP onto `/api/` responses | Scoped Nginx `security-headers.conf` strictly to static `/` and `/assets/` locations so FastAPI `Gateway` issues single authoritative CSP on `/api/` and `/docs` | `frontend/nginx.conf` | Live Python `urllib` header audit across `/api/v1/openapi.json`, `/api/v1/docs`, `/api/v1/docs/swagger-init.js`, and `/` | `CSP_COUNT: 1` on every tested endpoint | Live HTTP response header inspection output | Completed and verified | None |
| ATLASS-10 | Demonstrate two-approver `http_get` workflow & security boundaries | Dual-approver workflow not previously demonstrated | Executed full Tests A–F via API using two distinct `tenant_admin` accounts (`tenant@example.com`, `lab.approver...`) & standard `user` (`lab.user...`) + added regression tests | `backend/tests/test_review_remediations.py` | `test_atlass10_two_approver_http_get_workflow` + live API Tests A–F (`phase5_http_get_demo`) | User approve `403`; self-approve `403`; 2nd admin approve `200`; bad host/127.0.0.1/169.254.169.254 `422`; execute `200` (`succeeded`); rejected execute `409`; audit chain verified | Live API status codes & `audit` records (`ai.tool.*`) | Completed and verified | None |
| ATLASS-11 | Demonstrate OSV dependency scanner & distinctions | OSV scanner untested due to lack of dependency manifest sample | Added safe demo fixtures (`requirements.txt`, `package-lock.json`), improved unsupported manifest `ScanError` & summary logging in `deps.py`, ran live OSV scan & failure checks | `backend/app/scanners/deps.py`, `backend/tests/fixtures/sample_vulnerable_project/requirements.txt`, `backend/tests/fixtures/sample_vulnerable_project/package-lock.json` | `TestOsvDependencyDistinctions` (2 tests) + live OSV API assessment (`0dcd38d4...`) + invalid `pom.xml` assessment (`2232fae0...`) | Live OSV parsed 2 manifests (7 pinned pkgs -> 6 vulnerable / 48 findings + CVE/CVSS/references, 1 clean `ms 2.1.3`); `pom.xml` rejected cleanly | Live Celery job log & `/findings` JSON + inclusion in 88-finding VAPT report | Completed and verified | None |

---

## 1. All Issues Fixed

- **ATLASS-01:** Widened `assessments.status` and `scan_jobs.status` from `String(20)` to `String(32)` in backend/app/models.py and added Alembic migration backend/alembic/versions/0004_widen_assessment_status.py applied to PostgreSQL.
- **ATLASS-02:** Fixed `root:root` ownership on `atlass_nuclei-templates` volume, populated 14,964 templates (`v10.5.4`), mounted `nuclei-templates` read-only into `api` in docker-compose.yml, added fallback/preflight template resolution and stderr capture in backend/app/scanners/nuclei.py, and updated backend/Dockerfile and requirements.bat.
- **ATLASS-03 & ATLASS-09:** Updated frontend/nginx.conf with `location ^~ /api/` and moved `security-headers.conf` into `/` and `/assets/` static blocks only.
- **ATLASS-04:** Self-hosted Swagger UI bundle/CSS assets in `backend/app/static/swagger/` and added `/api/v1/docs`, `/api/v1/docs/swagger-init.js`, and `/api/v1/docs/assets/{asset_name}` in backend/app/main.py under strict `DOCS_CSP` (`script-src 'self'`).
- **ATLASS-05:** Enhanced `bootstrap_system()` diagnostic logging in backend/app/main.py, documented password rules in .env.example, and removed hardcoded credential display from requirements.bat.
- **ATLASS-08:** Fixed `/assessments/:id` route in frontend/src/App.tsx to render `<AssessmentDetail />`.

## 2. OSV Demonstration Results

- **Sample Manifest Fixture (Clearly Marked Demo Data):** backend/tests/fixtures/sample_vulnerable_project/requirements.txt & backend/tests/fixtures/sample_vulnerable_project/package-lock.json.
- **Live Scan (`0dcd38d4-af49-4504-b340-176b11d86d54`):**
  - Parsed `2` manifests with `7` unique pinned package versions.
  - Queried `https://api.osv.dev` cleanly: identified `6` vulnerable packages generating `48` advisory findings (including `GHSA-6757-jp84-gxfx` / `CVE-2020-1747` on `pyyaml 5.3`, `GHSA-xvch-5gv4-984h` / `CVE-2021-44906` on `minimist 1.2.5`, `GHSA-x84v-xcm2-53pg` / `CVE-2018-18074` on `requests 2.19.1`, plus `urllib3 1.24.1`, `lodash 4.17.15`, `certifi 2024.8.30`) and `1` clean/unmatched dependency (`ms 2.1.3`).
  - Unsupported manifest (`pom.xml`) raised `ScanError("Unsupported manifest format 'pom.xml'...")` cleanly without hanging.

## 3. Nuclei Investigation & Demonstration Results

- **Root Cause:** Worker container ran as `atlass` (UID `10001`), while `/data/nuclei-templates` named volume was initialized empty and owned by `root:root`; simultaneously `api` had no `/data/nuclei-templates` volume mount.
- **Verification:** `NucleiScanner().available()` reports `(True, '/usr/local/bin/nuclei (templates: /data/nuclei-templates)')`.
- **Live Lab Scan (`d6bb3558-c93d-4f41-a052-ca35aa614bc1`):** Against ephemeral local lab HTTP server `http://atlass-lab:8888`, Nuclei (`v3.4.10` with `v10.5.4` templates) executed cleanly (`tags: git,apache,phpinfo`), detecting `git-config` (medium) and `apache-detect` (info) (`2 findings`, `completed`, `100%`).
- **Zero-Finding Distinction:** Scanning `/clean` (`tags: wordpress`) ran 716 templates cleanly and logged `nuclei: scan completed successfully with 0 findings` (`completed`, `0 findings`).

## 4. Second-Approver `http_get` Demonstration

- Executed against `Default Organization` via `/api/v1/ai/tool-executions`:
  - **Test A (Unauthorized standard user approve):** `403`.
  - **Test B (Requester `tenant@example.com` self-approve):** `403`.
  - **Test C (Second `tenant_admin` approve):** `200` (`status: approved`, `decided_by != requested_by`).
  - **Test D (Disallowed hosts/SSRF):** `https://unauthorized.example.com/`, `http://127.0.0.1:8000/healthz`, and `http://169.254.169.254/latest/meta-data/` all rejected with `422`.
  - **Test E (Approved execution):** `200` (`status: succeeded` against allowlisted `https://api.osv.dev/...`).
  - **Test F (Rejected execution prevented):** Rejected request returned `409` on `/execute`.
  - Audit trail verified (`python -m app.cli verify-audit` -> `{'ok': True, 'checked': 1109, 'first_bad_id': None}`).

## 5. Assessment Lifecycle Regression Results

- **Test A (Success):** `tls_http` (`completed`) + `nuclei` (`completed`) -> Assessment status `completed`, progress `100%`.
- **Test B (Partial Failure):** `tls_http` (`completed`, 2 findings) + `dependencies` (`failed`, unsupported `pom.xml`) -> Assessment status `completed_with_errors` (21 chars), progress `100%`, individual job statuses & errors preserved.

## 6 & 7. Professional VAPT Reporting & Excel Improvements

- Upgraded backend/app/reports.py, backend/app/routers/reports.py, backend/app/routers/findings.py, backend/app/findings_service.py, frontend/src/pages/Reports.tsx, and frontend/src/pages/Findings.tsx.
- Supports Cover Page (editable `vapt_meta`), Document Control, Executive Summary without top-15 cutoff, Scope & Authorizations, Methodologies (tool-derived), Tools & Roles (redacted), Overall Results, 14-row Technical Findings with manual vs scanner-only labeling, Positive Observations, Remediation Roadmap & SLA buckets, Conclusion, Appendices A–D.
- XLSX includes `Summary`, `Technical Findings` (23 columns with auto-filter & freeze panes), `Grouped Findings`, `Remediation Roadmap`, `Scope & Tools`, `By asset`, `OWASP Top 10`, and conditional `Trend` / `Historical Comparison` / `Overdue` tabs.
- Cross-format verification confirmed exact parity: JSON (`88`), CSV (`88`), XLSX `Technical Findings` (`88`), `Grouped Findings` (`79`), PDF (`221,289` bytes, `%PDF-`).

## 8. Other Configuration Fixes & Frontend Bundle Audit

- Verified `npm run build` (`tsc --noEmit && vite build`) succeeded cleanly (bundle `index-AwUq4mrt.js`, 0 `.map` files in `frontend/dist/assets/`, regex scan for hardcoded secrets returned all `False`).
- Verified single CSP header (`CSP_COUNT: 1`) across `/api/v1/openapi.json`, `/api/v1/docs`, `/api/v1/docs/swagger-init.js`, and `/`.

## 9. Actual Test Results

- **`python -m unittest discover -s tests -p "test_*.py" -v`** inside rebuilt `atlass-api-1` (with `./frontend/.dockerignore:/frontend/.dockerignore:ro` mounted in docker-compose.yml): **93 ran, 93 passed, 0 failed, 0 errors, 0 skipped** (`149.676s -> OK`).
- **Docker Build & Service Health:** `docker compose build api worker beat` built fresh images cleanly with `/opt/nuclei-templates` baked in; all 8 containers started cleanly (`api`, `postgres`, `redis`, `ollama`, `zap` healthy; `web`, `worker`, `beat` up).
- **`python -m app.cli verify-audit`**: `{'ok': True, 'checked': 1109, 'first_bad_id': None}`.
- **Browser Subagent (`http://localhost:8080`):** Verified unauthenticated Swagger UI (`/api/v1/docs`) and login responsiveness (`1280x800` / `390x844`), AND verified full authenticated flow (`/login` -> `/assessments` row click -> `/assessments/2232fae0-1c56-4b5c-a9c1-7c85afeb8a06` `AssessmentDetail` -> `/reports` VAPT metadata UI) with `0` console/page errors.

## 10. Remaining Limitations

- **None.** All 11 audit items (`ATLASS-01` through `ATLASS-11`), Docker image builds, Groq & offline Ollama fallback tests, Playwright authenticated UI click-throughs, and all 93 automated backend tests passed with zero failures and zero skips. (Note: host/local-network tests require active internet access for live cloud Groq/OSV APIs; offline Ollama automatically acts as fallback for AI summaries.)
