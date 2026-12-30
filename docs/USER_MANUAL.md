# ATLASS — Simple User & Administrator Manual

Welcome to **ATLASS** (Automated Threat Lifecycle, Assessment & AI Security Platform).  
This guide explains in plain steps how to start the platform, sign in, use every security tool, and manage accounts safely.

---

## 1. Quick Start (Starting & Stopping ATLASS)

### Option A: One-Click Setup & Start (Any Windows PC)
1. Open the `atlass` folder (`<atlass-project-root>`).
2. Double-click **`requirements.bat`** (first-time setup or full check) or **`run_atlass.bat`** (quick start + menu).
3. Wait until all 8 services show healthy and your browser opens **`http://localhost:8080`**.

### Option B: Command Line
```powershell
cd <atlass-project-root>
docker compose up -d     # Start all 8 containers
docker compose ps        # Check container health
docker compose down      # Stop all containers cleanly
```

### Important URLs
- **Web Application:** http://localhost:8080
- **API Documentation (Swagger):** http://localhost:8080/api/v1/docs
- **Health Check:** http://localhost:8080/healthz
- **Offline AI Engine (Ollama):** http://localhost:11434

---

## 2. User Roles & How Access Works

ATLASS separates permissions across **three roles** so users only see and do what they are authorized for:

| Role | Who It Is For | What They Can Do |
| :--- | :--- | :--- |
| **Super Admin** (`super_admin`) | Platform Operator | Manage organizations (Tenants), global Platform Settings, Platform-wide AI Policies, Security & Tokens, Users, Audit Logs. Cannot view tenant scan data unless the Tenant Admin grants temporary **Support Access**. |
| **Tenant Admin** (`tenant_admin`) | Organization Security Lead | Full control inside their organization: create Assets & Authorizations, run all scanners (including `intrusive` scans), manage Findings & Reports, configure AI Providers/Models/Policies, manage API Credentials & Webhooks, manage Vault Secrets & Tokens, create/manage Users. |
| **Security Analyst** (`user`) | Pentester / Analyst | Day-to-day security operations: add/view Assets, run `safe` and `standard` Scans, use Email Breach Check, triage Findings, upload Evidence, track Remediation, generate Reports, use the AI Gateway, AI Tools, and AI Summary. Cannot manage other Users, Webhooks, AI Providers, or decrypt admin-only Vault secrets. |

---

## 3. Feature-by-Feature Guide

### A. Dashboard (`Overview → Dashboard`)
- **What it shows:** Open vulnerabilities by severity (`Critical`, `High`, `Medium`, `Low`, `Info`), overdue remediation count, 30-day discovery vs. fix trend, active scan jobs, and highest-risk assets.
- **Super Admin view:** Shows platform-wide tenant counts, total users, MFA adoption rate, and running jobs.

---

### B. Security Scanning & Assessments (`Assessment`)

Before scanning any target, ATLASS enforces **two mandatory safety rules**:
1. You must register the target as an **Asset**.
2. You must create an **Authorization** (time window + approved assets) proving permission to scan.

#### Step 1: Add Assets (`Assessment → Assets`)
1. Click **New asset**.
2. Choose the type:
   - `url` (e.g., `https://example.com`)
   - `domain` (e.g., `example.com`)
   - `host` (IP or hostname)
   - `cidr` (network range, up to `/22`)
   - `repository` (`https://...` Git repository URL)
3. Set criticality (`low` to `critical`), owner, and tags, then save.

#### Step 2: Create an Authorization (`Assessment → Assets → Authorizations`)
1. Switch to the **Authorizations** tab and click **New authorization**.
2. Select which Assets are in scope, set **Valid from / Valid until** dates, and optionally enable **Allow intrusive** (Tenant Admin only).
3. Save.

#### Step 3: Run an Assessment (`Assessment → Assessments`)
1. Click **New assessment**.
2. Select one or more **Tools** (compatible tools highlight automatically):
   - **Nmap network discovery:** Finds open TCP ports and services.
   - **Nuclei template scanner:** Checks known CVEs, misconfigurations, and exposures.
   - **OWASP ZAP web scanner (v2.17.1):** Spiders web apps, runs passive checks (`safe` profile), and runs active web vulnerability scans (`standard` / `intrusive` profiles).
   - **TLS & HTTP security headers:** Inspects HTTPS certificates and missing security headers.
   - **Dependency vulnerability scan (OSV):** Scans repository lockfiles (`requirements.txt`, `package-lock.json`, etc.) against the OSV database.
3. Select a **Profile** (`safe` recommended for production, `standard` for deeper checks, `intrusive` only when explicitly authorized).
4. Pick your **Authorization** and target **Assets**, then click **Create and start**.
5. Track live progress and logs under **Assessment → Scan progress** (you can cancel a running scan anytime).

#### Importing External Scan Files
- Click **Import results** on **Assessments** to upload Nmap XML, Nuclei JSONL, OWASP ZAP JSON, Trivy JSON, or SARIF files into any Asset.

---

### C. Email Breach Check (`Assessment → Email breach check`)
1. Enter an email address and click **Check breaches** (powered by XposedOrNot).
2. Review any leaked databases and exposed data types (e.g., passwords, emails, usernames).
3. Click **Create finding** to turn the breach result directly into a tracked high/critical vulnerability finding.

---

### D. Findings, Evidence, Remediation & Reports (`Results`)

1. **Findings (`Results → Findings`):**
   - Filter by severity, status (`open`, `in_progress`, `retest_pending`, `resolved`, `accepted`, `false_positive`), asset, or scanner tool.
   - Click any finding to view description, CWE/CVE references, CVSS score, and remediation steps.
   - Assign owners, set SLA due dates, post comments, or click **Retest** to automatically re-verify a fix with the original scanner.
2. **Evidence (`Results → Evidence`):**
   - Upload screenshots, logs, or proof-of-concept files (stored securely with SHA-256 integrity hashes).
3. **Remediation (`Results → Remediation`):**
   - Focused workspace showing your assigned open items and overdue fixes.
4. **Reports (`Results → Reports`):**
   - Generate **Executive**, **Technical**, **Remediation**, or **Comparison** reports in **PDF, CSV, XLSX, or JSON** format, then preview in-app or download safely.

---

### E. AI Security & Offline AI (`AI security` + Top Bar `AI Summary`)

ATLASS includes both **Groq Cloud AI** and **100% Offline Local AI (Ollama `llama3.2:latest`)** protected by a security firewall.

1. **AI Gateway (`AI security → AI gateway`):**
   - Choose a cloud or local Ollama model, enter a system prompt, user message, and optional untrusted retrieved document.
   - Every prompt and response is scanned in real time for **prompt injection**, **jailbreaks**, **data exfiltration**, and **leaked secrets/PII**.
   - High-risk prompts are blocked (`403`) or held for **Admin Approval**.
2. **AI Summary Analyst (`AI Summary` button in top bar):**
   - Click **AI Summary** from any screen to analyze live security posture across **All**, **Findings**, **Assessments**, **Breaches**, **AI Security**, **Remediation**, or **Audit**.
   - Use the **Model selector** in the modal header to switch between **Auto**, **Groq Cloud AI**, or **Local Ollama (`llama3.2:latest`)** for completely offline analysis.
   - Ask follow-up questions in the interactive chat box.
3. **Providers & Models (`AI security → Providers & models`, Tenant Admin):**
   - Add, edit, or click **Test** on AI providers (Groq, OpenAI-compatible, Anthropic, or Local Ollama) and control which roles can use each model.
4. **AI Policies & Settings (`AI security → AI policies` / `AI settings`, Tenant Admin):**
   - Create custom block/redact/require-approval rules and inspect text dry-runs without calling an LLM.
5. **AI Tools (`AI security → AI tools`):**
   - Execute allow-listed helper tools (`dns_lookup`, `http_headers`, `cve_lookup`) under admin approval gates—no arbitrary shell execution.

---

### F. Centralized Secure Wrapper, Token Manager & Secret Vault (`Administration → Security & Tokens`)

Accessible to **Tenant Admins** and **Super Admins**:

1. **Token Manager:**
   - Click **Mint Token** to generate high-entropy scoped API tokens (`atl_tok_...`) with IP allowlists, per-minute rate limits, max usage quotas, and expiration dates.
   - **Important:** The full token secret is shown **once** at creation. Only a SHA-256 hash is stored.
   - Rotate or revoke single tokens, or trigger **Revoke All** during an emergency.
2. **Secret Vault:**
   - Store database connection strings, SSH/Linux credentials, LLM provider keys, and API tokens encrypted at rest (AES-Fernet).
   - Lists show only **masked previews** (e.g., `postgresql://user:••••••••@host:5432/db`).
   - Clicking **Reveal / Access** requires authorization, checks `allowed_roles`, and writes an immutable audit log entry with the operator's reason.
3. **System & Secret Scanner:**
   - Run automated secret-exposure scans against approved Linux scan paths, tenant database configurations, and LLM provider integrations.
   - All discovered secrets are redacted in logs and reports before reaching the browser.

---

### G. Account Security, MFA & Audit Logs (`Account` & `Administration`)

1. **Two-Step Verification (`Account → Two-step verification`):**
   - Click **Set up MFA**, scan the QR code with any authenticator app (Google Authenticator, Authy, 1Password), enter the 6-digit code, and save your **recovery codes** offline.
2. **Profile & Sessions (`Account → Profile`):**
   - Change your password (minimum 12 characters, mixed complexity) or revoke other active browser sessions.
3. **Users & Roles (`Administration → Users` / `Roles`, Admins):**
   - Create users (returns a one-time temporary password requiring password change at first login), reset passwords/MFA, unlock accounts, or suspend users.
4. **Integrations (`Integrations → API credentials` / `Webhooks`, Tenant Admin):**
   - Configure outbound HMAC-signed webhooks (`finding.created`, `assessment.completed`, etc.) and tenant API keys.
5. **Audit Logs (`Administration → Audit logs`):**
   - Tamper-evident HMAC-SHA256 hash-chained log of every login, scan, secret access, and AI gateway event.
   - Super Admins can verify chain integrity anytime under **Platform → Platform settings** or via CLI:
     ```powershell
     docker exec atlass-api-1 python -m app.cli verify-audit
     ```
