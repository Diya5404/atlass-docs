# ATLASS — Project Documentation

Live public documentation portal for **ATLASS** (*Automated Threat Lifecycle, Assessment & Security Services*):

- **Live Documentation Site:** https://diya5404.github.io/atlass-docs/
- **Repository Contents:** Public, sanitized user, operations, architecture, VAPT reporting, and verification documentation (source code repository remains private).

## Included Documentation

| Document | Description | Path |
| :--- | :--- | :--- |
| **User & Administrator Manual** | Step-by-step guide to starting ATLASS, user roles, assessments, AI Summary, Vault/Tokens, and MFA | [docs/USER_MANUAL.md](docs/USER_MANUAL.md) |
| **Comprehensive Operations Manual** | Architecture diagrams, RBAC matrix, scanner execution workflows, AI Security Gateway pipeline, and troubleshooting | [docs/OPERATIONS_MANUAL.md](docs/OPERATIONS_MANUAL.md) |
| **Technical & Deployment Guide** | Deployment modes (`standalone`, `onprem`, `saas`), Compose setup, environment variables, and backup/restore | [docs/TECHNICAL_GUIDE.md](docs/TECHNICAL_GUIDE.md) |
| **Development & Security Verification Report** | Remediation tracker (`ATLASS-01`–`ATLASS-11`), live OSV/Nuclei/AI approval demonstrations, and 93/93 automated test results | [docs/VERIFICATION_REPORT.md](docs/VERIFICATION_REPORT.md) |

## Platform Highlights

1. **Penetration Testing & Vulnerability Management:** Written target authorizations, Nmap, Nuclei (`v3.4.10` + `v10.5.4` templates), OWASP ZAP (`v2.17.1`), TLS/HTTP security header inspection, OSV dependency scanning, scan importers, retesting, and evidence management.
2. **AI Security Gateway & Offline AI:** Multi-provider inference (Cloud LLMs + offline local Ollama `llama3.2:latest`) shielded by prompt-injection detection, secret/PII redaction, versioned policies, fail-closed rate limiting, and dual-approver high-risk tool governance (`http_get`).
3. **Centralized Secure Wrapper & Secret Vault:** AES-Fernet secret encryption at rest, one-time high-entropy API tokens (`atl_tok_...`), IP/rate/quota enforcement, secret scanning, and tamper-evident HMAC-SHA256 hash-chained audit logs.
4. **Professional VAPT Reporting:** 12-section client-ready PDF reports and multi-worksheet Excel (`Technical Findings`, `Grouped Findings`, `Remediation Roadmap`, `Scope & Tools`, `Historical Comparison`), CSV, and JSON exports with strict cross-format consistency.
