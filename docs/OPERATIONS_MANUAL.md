# ATLASS — Comprehensive Platform Operations & User Manual

> **Document Version:** 1.0.0 (Production Release)  
> **Platform Name:** ATLASS (Advanced Threat Logging, Assessment & Security Services)  
> **Target Audience:** Security Engineers, Penetration Testers, Tenant Administrators, and Platform Super-Administrators  
> **Host URL:** [http://localhost:8080](http://localhost:8080) | **API Reference:** [http://localhost:8080/api/v1/docs](http://localhost:8080/api/v1/docs)  
> **Release Date:** 26 October 2026  

---

## Table of Contents
1. [Platform Overview & Architecture](#1-platform-overview--architecture)
2. [Role-Based Access Control (RBAC) Matrix](#2-role-based-access-control-rbac-matrix)
3. [Authentication, Sessions & Two-Step Verification (MFA)](#3-authentication-sessions--two-step-verification-mfa)
4. [Operations & Executive Dashboards](#4-operations--executive-dashboards)
5. [Platform Administration (Super-Admin Only)](#5-platform-administration-super-admin-only)
6. [AI Security Gateway & Shielding Pipeline](#6-ai-security-gateway--shielding-pipeline)
7. [Asset Management, Scoping & Rules of Engagement](#7-asset-management-scoping--rules-of-engagement)
8. [Assessments, Scanners & Job Execution](#8-assessments-scanners--job-execution)
9. [Vulnerability Findings & Evidence Locker](#9-vulnerability-findings--evidence-locker)
10. [Remediation Lifecycle & Multi-Format Reporting](#10-remediation-lifecycle--multi-format-reporting)
11. [Integrations, API Credentials & Webhooks](#11-integrations-api-credentials--webhooks)
12. [Tenant Administration & Cryptographic Audit Logs](#12-tenant-administration--cryptographic-audit-logs)
13. [Operational Runbook, Healthchecks & Troubleshooting](#13-operational-runbook-healthchecks--troubleshooting)

---

## 1. Platform Overview & Architecture

### 1.1 Core Mission
ATLASS integrates two distinct, critical cybersecurity capabilities into a unified, hardened multi-tenant architecture:
1. **Penetration-Testing Operations Platform:** Asset discovery, boundary scoping, asynchronous scan execution (Nmap, Nuclei, OWASP ZAP, TLS/HTTP inspection), automated CVSS v3.1 scoring, vulnerability lifecycle management, and executive/technical report generation.
2. **Defensive AI Security Gateway:** High-throughput reverse proxy shielding Large Language Model (LLM) communications. Enforces real-time prompt-injection defense, credential & secret detection, PII redaction, AI model refusal interception, two-man tool authorization, and fail-closed security policies.

### 1.2 Microservices Stack
```mermaid
flowchart TD
    Browser["Client Browser (React 18 SPA)"] -->|HTTP / WebSockets :8080| Web["atlass-web (Nginx Reverse Proxy)"]
    Web -->|Internal HTTP :8000| API["atlass-api (FastAPI / Gunicorn)"]
    API -->|Session Scope / RLS :5432| DB[("atlass-postgres (PostgreSQL 16)")]
    API -->|Task Dispatch :6379| Redis[("atlass-redis (Redis 7 Message Broker)")]
    Worker["atlass-worker (Celery Execution Worker)"] -->|Pulls Tasks| Redis
    Worker -->|Writes Scans & Findings| DB
    Beat["atlass-beat (Celery Periodic Scheduler)"] -->|Queues Cron / Retries| Redis
    API -->|Groq Cloud LLM / HTTPS| Groq["Groq Cloud AI (api.groq.com)"]
    API -->|Local Inference / HTTP| Ollama["atlass-ollama (Private LLM Container)"]
```

- **`atlass-web` (`:8080`):** Hardened Nginx reverse proxy serving the React 18 TypeScript single-page application. Handles strict Content Security Policy (CSP), CSRF protection, and proxies `/api/v1/` to the API daemon.
- **`atlass-api` (`:8000` internal):** FastAPI application managed by Gunicorn with Uvicorn workers. Executes business logic, auth verification, AI inspection pipeline, and audit logging.
- **`atlass-postgres` (`:5432` internal):** PostgreSQL 16 database utilizing Row-Level Security (RLS). Every query executes inside a `session_scope(tenant_id)` setting `SET LOCAL app.current_tenant_id`, guaranteeing multi-tenant isolation.
- **`atlass-redis` (`:6379` internal):** Redis 7 broker managing Celery background queues, rate limits, and ephemeral caching.
- **`atlass-worker`:** Celery worker with pre-installed binary tools (`nmap`, `nuclei v3.4.10`, `zap` daemon client) executing scans and webhook dispatches.
- **`atlass-beat`:** Celery Beat daemon scheduling background cleanup, retention enforcement, and webhook retries every 30 seconds.
- **`atlass-ollama`:** Dedicated container supporting offline local LLM inference when cloud providers are prohibited.

---

## 2. Role-Based Access Control (RBAC) Matrix

ATLASS enforces strict privilege separation across four operational roles:

| Feature / Action | `super_admin` | `tenant_admin` | `user` (Operator) | `support_session` |
| :--- | :---: | :---: | :---: | :---: |
| **Manage Tenants & System Quotas** | ✅ Full | ❌ None | ❌ None | ❌ Read-Only |
| **Platform AI Baseline Policies** | ✅ Full | ❌ None | ❌ None | ❌ Read-Only |
| **User Onboarding & Role Assignment** | ✅ Global | ✅ Tenant | ❌ None | ❌ Read-Only |
| **Configure Scopes & Target Assets** | ❌ (In Tenant) | ✅ Full | ✅ Full | ❌ Read-Only |
| **Launch & Abort Assessments** | ❌ (In Tenant) | ✅ Full | ✅ Full | ❌ Read-Only |
| **Triage & Resolve Findings** | ❌ (In Tenant) | ✅ Full | ✅ Full | ❌ Read-Only |
| **AI Gateway Playground & Chat** | ❌ (In Tenant) | ✅ Full | ✅ Full | ❌ Read-Only |
| **Authorize High-Risk AI Tools** | ❌ None | ✅ Full | ❌ Request Only | ❌ Read-Only |
| **Manage Webhooks & API Keys** | ❌ None | ✅ Full | ❌ None | ❌ Read-Only |
| **Download PDF / Excel Reports** | ❌ (In Tenant) | ✅ Full | ✅ Full | ❌ Read-Only |
| **View Audit Logs & Verification** | ✅ Platform | ✅ Tenant | ❌ None | ✅ Read-Only |

---

## 3. Authentication, Sessions & Two-Step Verification (MFA)

### 3.1 Login & Password Security
- **Authentication Endpoint:** `POST /api/v1/auth/login`
- **Password Protection:** Passwords are hashed using Argon2id (`id=argon2id,v=19,m=65536,t=3,p=4`).
- **Session Tokens:** Successfully authenticated sessions receive an encrypted HttpOnly JWT cookie (`atlass_session`) and a matching double-submit CSRF token (`atlass_csrf`).
- **CSRF Defense:** All mutating requests (`POST`, `PUT`, `PATCH`, `DELETE`) require the `X-CSRF-Token` header.
- **Force Password Change:** If an administrator creates an account with a temporary password or marks it for reset, the user is intercepted by the `ForcePasswordChange` modal before accessing any protected pages.

### 3.2 Two-Step Verification (TOTP MFA)
1. **Enrollment Workflow (`/mfa`):**
   - Click user avatar in top right -> Select **Two-step verification** (or navigate to `/mfa`).
   - Click **Enable two-step verification**.
   - Scan the rendered QR code with any standard TOTP app (Google Authenticator, Microsoft Authenticator, 1Password, Bitwarden).
   - Enter the 6-digit verification code.
   - **Recovery Codes:** The system provides 10 single-use recovery codes. Store these safely; each can bypass MFA once if your device is lost.
2. **MFA Challenge Gate:**
   - On subsequent logins, users with MFA enabled are prompted for their 6-digit TOTP code.
   - If a tenant administrator sets **Require MFA for all users** in Tenant Settings, un-enrolled users are halted at the `MfaEnrollmentGate` until setup is completed.

---

## 4. Operations & Executive Dashboards

### 4.1 Tenant Operations Dashboard (`/`)
Designed for daily security monitoring and active threat tracking:
- **Top Metric Cards:**
  - `Open findings`: Active vulnerabilities awaiting remediation, paired with total resolved count.
  - `Critical + high open`: Urgent findings demanding immediate mitigation.
  - `Overdue`: Vulnerabilities exceeding their defined remediation SLA due dates.
  - `Assets`: Scoped targets, showing count of actively running and queued scans.
- **30-Day Trend Chart:** Visual bar graph comparing daily discovered vulnerabilities (`#1d1d1f`) vs resolved vulnerabilities (`#7fb98f`).
- **Open by Severity Distribution:** High-level CVSS-weighted breakdown (Critical, High, Medium, Low, Info).
- **Recent Assessments:** Live overview of recently triggered assessment campaigns, including running progress bars (`0–100%`) and status badges (`running`, `completed`, `failed`).
- **Highest-Risk Assets:** Quick-access list displaying targets with the highest concentration of open Critical/High vulnerabilities.
- **Global AI Security Summary:** Prominent one-click button in the header actions and global topbar that opens the AI Security Analyst dialog for instant multi-category intelligence and drill-down Q&A.

### 4.2 Platform Super-Admin Overview (`/`)
When authenticated as a `super_admin`, the root dashboard automatically switches to the Platform Master Console:
- Total Tenants registered & active status.
- Global user count & MFA adoption percentage.
- Active Celery scan jobs across all tenant workers.
- Platform storage consumption and database health.

---

## 5. Platform Administration (Super-Admin Only)

### 5.1 Tenants Management (`/tenants`)
- **Add Tenant:** Click `Add tenant` -> Specify Tenant Name, Slug, Plan (`standard`, `enterprise`), and resource quotas (max users, max scans/day).
- **Tenant Support Sessions (Consent-Delegated Mode):**
  - Super-administrators can temporarily inspect a tenant's environment to assist with technical support.
  - Click **Enter tenant** -> Requires the tenant administrator's temporary consent.
  - While active, a prominent red warning banner is displayed across the top bar:  
    *`Support session: You are viewing a tenant with its administrator's temporary consent. Read-only; all activity is audited.`*
  - The super-admin has strictly read-only visibility; all queries are tagged in the HMAC audit chain. Click **Exit** to terminate the session.

### 5.2 Platform Settings (`/platform-settings`)
- Global deployment mode selector (`standalone` vs `saas`).
- Global storage ceilings, upload limits, and maximum scan execution timeout defaults.

### 5.3 Platform AI Policies (`/ai/platform-policies`)
- Platform-level mandatory AI guardrails that apply globally underneath every individual tenant's policies.
- Baseline rules cannot be relaxed or deleted by individual tenant administrators.

---

## 6. AI Security Gateway & Shielding Pipeline

The ATLASS AI Security Gateway acts as an enterprise reverse proxy shielding LLM inference. All communications pass through a deterministic pipeline:

```mermaid
flowchart LR
    A["User Prompt / Doc"] --> B["Prompt-Injection Detector"]
    B --> C["Secrets & PII Detector"]
    C --> D["Policy Engine Evaluation"]
    D -->|Allow / Redact| E["LLM Provider (Groq / Ollama)"]
    D -->|Block| F["HTTP 403 Response"]
    E --> G["Model Refusal Interceptor"]
    G -->|Clean Output| H["User Browser"]
    G -->|Refusal Detected| F
```

### 6.1 Gateway Playground (`/ai/gateway`)
The Playground allows engineers to test and validate AI security controls:
1. **Model Selection:** Choose from active providers (e.g. `Groq / openai/gpt-oss-120b`, `Groq / openai/gpt-oss-20b`, or local `Ollama / llama3:8b`).
2. **System Prompt (Optional):** Define developer instructions.
3. **User Message:** Enter the prompt to be processed.
4. **Retrieved Document (Optional):** Attach external RAG or context data. ATLASS treats documents as **untrusted third-party inputs**, scanning them for *indirect prompt injections*.
5. **Click "Send through gateway":**
   - **Allowed Request:** Displays model response along with token usage and risk evaluation.
   - **Blocked Request:** Returns HTTP 403 with policy violation explanation (e.g. `Prompt injection attempt detected`).
   - **Approval Required:** Triggers two-man approval rule; provides a Request ID for admin clearance.

### 6.2 Inspection & Safety Detectors
- **Prompt Injection Detector:** Flags override tokens (`ignore previous instructions`), system delimiter spoofing (`---`, `###`), and known jailbreak syntax.
- **Secrets & Credential Scanner:** Detects API tokens, AWS keys, JWT tokens, and private SSH keys.
- **PII Redactor:** Automatically masks US/EU SSNs, credit card numbers, IBANs, and email addresses.
- **Model Refusal Interceptor (`InsecureOutputDetector._REFUSAL`):** Catches upstream model refusal phrases (e.g., *"I cannot fulfill this request"*, *"As an AI, I am unable to..."*) and blocks them with HTTP 403 `response_blocked`, preventing malicious exfiltration feedback loops.

### 6.3 Providers & Models (`/ai/providers`)
- Add AI Providers: Register endpoints (`https://api.groq.com/openai/v1` or local instances).
- API keys are encrypted at rest using AES-256-GCM (`secret_enc`).
- Register Models: Specify model IDs, context windows, and token rate limits.

### 6.4 AI Tools & Two-Man Approval (`/ai/tools`)
- Allows LLMs to execute approved operational tools (e.g., DNS queries, WHOIS lookup).
- Tools classified as High Risk cannot execute autonomously; they create a pending execution record requiring a tenant admin's digital sign-off in the **Approvals** tab.

### 6.5 AI Security Summary & Interactive Category Analyst
ATLASS incorporates a centralized, context-aware AI Security Analyst accessible platform-wide via the **AI Summary** button in the global topbar and the Dashboard header:
- **Unified Multi-Category Selector:**
  - `All Overview`: Platform-wide executive threat evaluation across findings, scans, identity leaks, and audit integrity.
  - `Findings`: Deep-dive into active vulnerability findings, CVSS v3.1 distributions, and priority patch targets.
  - `Assessments`: Detailed operational status of Nmap port scans, Nuclei vulnerability templates, and OWASP ZAP crawls.
  - `Email Breaches`: XposedOrNot compromise records, compromised corporate credentials, and exposed data types.
  - `AI Threats`: Defensive AI Gateway telemetry, intercepted prompt injection attacks, and policy rule triggers.
  - `Remediation`: Overdue SLA tickets, developer remediation velocity, and pending retest cycles.
  - `Audit Trail`: Cryptographic verification of HMAC-SHA256 audit records and administrative actions.
- **Dual Analytical Capabilities:**
  - **Automated Real-Time Category Summary:** Instantaneously aggregates live PostgreSQL database records under tenant Row-Level Security (RLS) and executes structured analysis using Groq Cloud LLM (`qwen/qwen3.8-27b` or `openai/gpt-oss-120b`).
  - **Interactive Deep-Dive Q&A:** Allows operators and executives to ask specific follow-up questions about any result in that category (e.g., *"Which asset has the highest CVSS score?"*, *"What immediate patch action is needed for Adobe leak findings?"*). Maintains continuous multi-turn conversational context.
  - **Prompt Suggestion Chips:** Quick-select chips tailored dynamically for each category to streamline investigations.
  - **Deterministic Metric Fallback:** Guarantees uninterrupted visibility with formatted mathematical tables even if external AI providers or network uplinks are temporarily unavailable.
  - **One-Click Clipboard Export:** Copy executive summaries directly into incident reports or Slack channels.

---

## 7. Asset Management, Scoping & Rules of Engagement

### 7.1 Asset Inventory (`/assets`)
Before any security scanning can occur, target systems must be formally registered in the asset inventory:
- **Add Asset:** Click `Add asset` -> Provide:
  - **Name:** Human-readable label (e.g., `Production API Gateway`).
  - **Target Type:** Domain, IP Address, CIDR Range, or Web Application URL.
  - **Value:** The actual address (e.g., `api.example.com`, `192.168.1.0/24`).
  - **Criticality:** `Critical`, `High`, `Medium`, or `Low`.
  - **Environment:** `Production`, `Staging`, or `Development`.

### 7.2 Rules of Engagement (RoE) & Scope Authorization
- **Strict Scope Boundaries:** ATLASS validates every target before scan initiation via `check_target_allowed()`.
- **Private IP & Loopback Protection:** Internal addresses (e.g., `127.0.0.1`, `169.254.169.254`) are blocked unless private scanning is explicitly permitted in system configuration.
- **Digital Authorization Sign-Off:** High-intrusiveness scans require an active authorization record signed by an authorized stakeholder.

### 7.3 Email Breach Intelligence & XposedOrNot Integration (`/breach-check`)
ATLASS features automated email compromise analysis powered by **XposedOrNot**:
- **API Key Configuration:** Supports the high-throughput **xonPlus Production API** (`https://plus-api.xposedornot.com`) with authentication header `x-api-key`, with graceful fallback to the community tier (`https://api.xposedornot.com`). The key can be set globally in `.env` (`XPOSEDORNOT_API_KEY`), in system settings, or provided dynamically in the lookup interface.
- **Exposure Inspection:**
  - Enter any employee, target, or domain email address -> Click **Check breaches**.
  - Evaluates breach presence across hundreds of known credential leaks and public paste dumps.
  - Returns a detailed exposure dossier: Total Breaches identified, Risk Score (`0–100`), Risk Rating (`Critical`, `High`, `Moderate`, `Low`, `Safe`), Leaked Data Types (`Passwords`, `Phone Numbers`, `Physical Addresses`, etc.), and detailed incident descriptions.
- **Automated Security Finding Creation:**
  - One-click **Create security finding** action.
  - Automatically converts high-risk credential leaks into tracked ATLASS vulnerability findings (CWE-522: Insufficiently Protected Credentials, CVSS 7.5 High or 9.8 Critical), linked to the scoped asset and triggering webhook notifications.
- **Actionable Remediation Roadmap:** Displays prioritized steps (mandatory password rotation, MFA enforcement, session revocation, and phishing awareness).

---

## 8. Assessments, Scanners & Job Execution

### 8.1 Creating an Assessment (`/assessments`)
1. Click **New assessment**.
2. **Name & Target Selection:** Give the assessment a descriptive name and select one or more authorized assets.
3. **Select Scan Profile:**
   - **`Safe`:** Passive discovery, TLS analysis, non-intrusive banner grabs.
   - **`Standard`:** Service enumeration, common port analysis, baseline vulnerability templates.
   - **`Intrusive`:** Comprehensive port scans, dynamic web application fuzzing (OWASP ZAP), deep vulnerability checks (Nuclei).
4. **Tool Selection:** Choose which security engines to deploy:
   - **Nmap:** Network reconnaissance, port scanning, OS fingerprinting.
   - **Nuclei:** Rapid CVE detection and misconfiguration checks using updated YAML templates.
   - **OWASP ZAP:** Web application crawling and automated dynamic analysis.
   - **TLS / SSL Inspector:** Certificate validity, cipher suite security, and weak protocol detection.
5. Click **Launch assessment**.

### 8.2 Monitoring Scan Progress (`/scans` & `/assessments/:id`)
- **Live Job Monitor:** Assessments decompose into individual scan jobs per target asset and tool.
- **Real-Time Logs:** Click any job to open the **Job Log Drawer**. The system polls `/jobs/{jobId}` every 2 seconds, streaming stdout/stderr output directly from the Celery worker container.
- **Job Cancellation:** Running scans can be stopped cleanly using the **Abort** button; the worker terminates child scanner processes and marks the job `cancelled`.
- **Third-Party Import:** Users can import pre-existing scan results from external Nmap XML, Nuclei JSON, or ZAP XML files via the **Import results** button.

---

## 9. Vulnerability Findings & Evidence Locker

### 9.1 Vulnerability Findings Catalog (`/findings`)
Findings generated by scanners or AI policy violations are automatically cataloged:
- **Filtering & Search:** Filter by Severity (`Critical`, `High`, `Medium`, `Low`, `Info`), Status (`New`, `Triaged`, `Remediation`, `Resolved`, `False Positive`), or Asset.
- **CVSS v3.1 Scoring:** Each finding calculates a CVSS v3.1 base score from its vector string.
- **Finding Detail Drawer:**
  - Full vulnerability description and technical background.
  - Step-by-step Proof of Concept (PoC).
  - Captured HTTP request/response headers and parameters.
  - Clear remediation instructions.
  - Linked asset and originating scanner tool.

### 9.2 Evidence Locker (`/evidence`)
- Secure repository for uploaded vulnerability proofs (screenshots, HTTP logs, PCAP traces).
- **Security Hardening:** Files undergo MIME validation and anti-path-traversal sanitization; files are stored with random UUID basenames in non-executable volumes.

---

## 10. Remediation Lifecycle & Multi-Format Reporting

### 10.1 Remediation Management (`/remediation`)
- **Status Lifecycle:**  
  $$\text{New} \longrightarrow \text{Triaged} \longrightarrow \text{In Remediation} \longrightarrow \text{Retesting} \longrightarrow \text{Resolved}$$
- **SLA Tracking:** Findings calculate remediation due dates based on severity (e.g., Critical: 7 days, High: 14 days, Medium: 30 days). Overdue items are flagged with red SLA alert badges.
- **Manual Retesting:** Clicking **Request retest** queues an automated verification scan against the specific asset.

### 10.2 Multi-Format Reports Engine (`/reports`)
ATLASS features a multi-format reporting engine:
1. **Choose Report Kind:**
   - **Executive Summary:** High-level risk score, posture breakdown, compliance readiness.
   - **Technical Findings:** Comprehensive catalog of all vulnerabilities, vectors, and technical PoCs.
   - **Remediation Roadmap:** Prioritized developer action list with due dates.
   - **Comparison Report:** Compares current assessment results against historical baselines.
2. **Choose Output Format:**
   - **PDF:** Branded executive document generated via ReportLab with tables, severity charts, and signed certification.
   - **Excel (`.xlsx`):** Multi-tab spreadsheet compatible with Excel and Google Sheets.
   - **CSV (`.csv`):** Sanitized tabular dump protected against CSV formula injection (`_csv_safe`).
   - **JSON (`.json`):** Structured machine-readable JSON for CI/CD integration.
3. Click **Generate report** -> Report builds in background -> Click **Download**.

---

## 11. Integrations, API Credentials & Webhooks

### 11.1 Ticketing Integrations (`/integrations`)
Synchronize vulnerabilities directly into enterprise issue trackers:
- **Supported Platforms:** Jira Software, GitHub Issues, GitLab Issues, DefectDojo.
- **Two-Way Sync:** Automatically creates tracker tickets when findings are triaged, and updates ATLASS finding status when tickets are resolved.

### 11.2 API Credentials (`/api-credentials`)
- Generate programmatic API tokens for CI/CD pipelines and external automation.
- **Granular Scopes:** Assign least-privilege permissions (e.g. `scans:run`, `findings:read`, `ai:chat`).
- Tokens are hashed using SHA-256 upon generation; the raw secret is displayed only once.

### 11.3 Webhooks (`/webhooks`)
ATLASS delivers real-time notifications for critical security events (`finding.created`, `ai.request.blocked`, `assessment.completed`, etc.):
- **Multi-Platform Payload Adapters:**
  - **Discord:** Formats rich Discord embeds with color-coded severity (Red for High/Critical, Amber for warnings, Green for completions), timestamp, and fields.
  - **Slack:** Generates Slack message attachments with status color badges and formatted fields.
  - **Microsoft Teams:** Produces Office 365 Connector `MessageCard` payloads.
  - **Generic Endpoints:** Emits canonical REST JSON payloads.
- **HMAC Signatures:** Every outgoing delivery carries an `X-Atlass-Signature: t=<unix>,v1=<hex>` header, an HMAC-SHA256 signature of `<timestamp>.<raw body>` keyed with the endpoint secret.
- **Fail-Fast Error Handling:** Non-retryable HTTP 4xx client errors (`400`, `401`, `403`, `404`, `422`) fail immediately, preventing deliveries from getting stuck in `pending`.
- **Delivery Inspection & Redelivery:** Click any delivery to inspect response codes and payload contents. Click **Redeliver** to manually re-dispatch. Click **Send test event** to verify endpoint connectivity.

---

## 12. Tenant Administration & Cryptographic Audit Logs

### 12.1 User & Role Management (`/users` & `/roles`)
- **Invite User:** Specify email, display name, and initial role (`tenant_admin` or `user`).
- **Granular Roles:** Configure custom permission sets across assets, assessments, findings, and gateway settings.

### 12.2 Tenant Settings (`/tenant-settings`)
- Organization display name and branding.
- **MFA Enforcement:** Toggle mandatory Two-Step Verification for all team members.
- Session inactivity timeouts and automated data retention policies.

### 12.3 Cryptographic Audit Trail (`/audit`)
- **HMAC-SHA256 Sequential Hash Chaining:** Every security-significant event (logins, scans, findings modifications, support sessions) is cryptographically chained to its predecessor:
  $$\text{Hash}_n = \text{HMAC-SHA256}(\text{Key}, \text{Hash}_{n-1} \parallel \text{Payload}_n)$$
- **Tamper Detection:** Any alteration or row deletion in the database immediately breaks the hash chain.
- **CLI Verification Command:**
  ```bash
  docker compose exec api python -m app.cli verify-audit
  # Output: {'ok': True, 'checked': 270, 'first_bad_id': None}
  ```
- **CSV Export Sanitization:** Audit exports neutralize formula injection attacks by escaping dangerous leading characters (`=`, `+`, `-`, `@`, `\t`, `\r`).

---

## 13. Operational Runbook, Healthchecks & Troubleshooting

### 13.1 Microservices Healthchecks
Verify the live operational status of all microservices:
```powershell
# Check running containers
docker compose ps

# Verify API liveness
curl http://localhost:8080/healthz
# Expected: {"status":"ok"}

# Verify API and DB readiness
curl http://localhost:8080/readyz
# Expected: {"status":"ready","database":"ok","redis":"ok"}
```

### 13.2 Automated Test Suites
Run platform automated regression suites:
```powershell
cd <atlass-project-root>

# Run Full Platform End-to-End Suite (10 tests)
python backend/tests/test_full_platform_e2e.py

# Run Security Hardening Suite (14 tests)
Get-Content backend/tests/test_security_hardening.py | docker compose exec -T api python -

# Run AI Gateway & Refusal Guardrail Suite (10 tests)
Get-Content backend/tests/test_ai_gateway_groq.py | docker compose exec -T api python -

# Run Webhook Platform Adapters Suite (7 tests)
Get-Content backend/tests/test_webhooks.py | docker compose exec -T api python -
```

### 13.3 Common Troubleshooting Scenarios

| Issue Observed | Root Cause | Recommended Resolution |
| :--- | :--- | :--- |
| **`HTTP 502 Bad Gateway` on web** | API container restarted and IP changed while Nginx cached old IP. | Restart the web container: `docker compose restart web`. |
| **`HTTP 400` on Discord Webhook** | Webhook URL rejected raw payload. | Solved by multi-platform adapter in `tasks.py`; click **Redeliver** or **Send test event** in `/webhooks`. |
| **`AI provider unreachable`** | Local Ollama container stopped or unmapped. | Use configured **Groq Cloud LLM** (`openai/gpt-oss-120b`) in `/ai/gateway` or verify Ollama container health. |
| **Scan job stuck in `running`** | Worker crashed or scanner process stalled. | Celery Beat automatically reaps jobs exceeding max runtime after 1 hour, or click **Abort** in Assessment detail. |
| **MFA lost device / lockout** | User cannot generate 6-digit TOTP. | Use one of the 10 single-use recovery codes, or have a tenant admin reset MFA in `/users`. |

---
*End of ATLASS Operations & User Manual.*
