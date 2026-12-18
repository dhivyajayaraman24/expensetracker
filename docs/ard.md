# Architecture Requirements Document (ARD)

## Document Metadata

- **Product/Application:** ExpenseFlow – Personal Expense Manager
- **Version:** 1.0

---

## 1. Architecture Summary

ExpenseFlow is a browser-local workspace delivered by one managed HTTPS service. FastAPI serves the Vite-built React app and a health endpoint; it does not receive, store, or process financial records. React reads the current browser profile’s workspace from LocalStorage and uses that same workspace to calculate dashboard totals, budget progress, and analytics. Web Locks serialize writes across tabs, and stale edits are rejected rather than silently overwriting saved changes.

**FEAT-001 — Personal Expense Management Workspace** is the single feature and specification covering Dashboard, Transactions, Categories, Budgets, Analytics, and Settings. Build the dashboard and its shared data foundation first, implement the remaining modules incrementally, and release all six together.

## 2. Architecture Drivers

- PRD-FR-001 — Open directly to a zero-state dashboard without authentication and provide responsive navigation to all six modules.
- PRD-FR-002, PRD-FR-003, PRD-FR-005, PRD-FR-006, PRD-FR-007 — Keep totals, transaction records, category references, budgets, and charts consistent after each committed change.
- PRD-FR-004 — Compose search and filters without modifying the underlying records.
- PRD-FR-008, PRD-FR-009 — Persist display preferences without converting amounts, and export transactions locally.
- PRD-FR-010, PRD-NFR-002 — Support responsive, keyboard- and touch-usable flows with reduced-motion behavior and readable chart values.
- PRD-NFR-001 — Preserve records in the current browser profile, never upload them, and report storage failures accurately.
- CON-001 — Use React, Vite, Tailwind CSS, Motion, Recharts, and Lucide React.

## 3. Architecture Principles

1. Keep financial data and its processing in the browser; the server delivers the application, not the workspace.
2. Derive financial views from committed records and shared domain rules rather than storing independently editable totals.
3. Reuse established repository and platform patterns where appropriate.
4. Keep presentation, orchestration, domain, integration, and persistence concerns separated.

## 4. System Context

### 4.1 Actors

- **Personal expense tracker** — Records and corrects transactions, manages categories and budgets, reviews spending, changes preferences, and downloads exports.
- **Project team** — Owns application and service configuration, release verification, and outage response; has no application access to user workspaces.
- **Managed host operator** — Operates the hosting platform and handles HTTPS certificates and platform health monitoring.

### 4.2 External Systems

| ID | System | Purpose | Interface | Owner |
|---|---|---|---|---|
| EXT-001 | Managed application host | HTTPS termination, service execution, health checks, request and error counts, and outage alerts | HTTPS and managed platform controls | Host operator owns the platform; project team owns service configuration |
| EXT-002 | User browser and profile | Executes the app; provides LocalStorage, Web Locks, storage events, and local downloads | Browser platform APIs and file downloads | Browser vendor owns the capabilities; user controls the profile and downloaded files |

No bank, exchange-rate, identity, cloud storage, or browser telemetry integration is in scope.

## 5. Technology Stack

| Layer | Technology | Version/Constraint | Rationale |
|---|---|---|---|
| Frontend | React, Vite, Tailwind CSS, Motion, Recharts, Lucide React | Use the repository-supported React stack and compatible packages | Required stack for the responsive interface, animation, charts, and icons |
| Backend | FastAPI | Use the repository-supported FastAPI stack | Serves the browser build and operational health endpoint; no financial-data API |
| Data | LocalStorage, Web Locks, browser storage events | Origin- and profile-scoped; managed HTTPS deployment; versioned workspace format | Durable browser-local state, serialized mutations, and cross-tab refresh without a server datastore |
| Hosting | Managed application host | One HTTPS service per hosted environment; specific provider TBD in ARC-OQ-001 | Host handles certificates and monitoring; team configures the service |

## 6. Logical Architecture

### 6.1 Components

#### COMP-001 — React workspace shell and module views

- **Responsibility:** Render the six modules, responsive navigation, forms, feedback, charts, and theme and motion behavior. Provide a keyboard-accessible way to read exact chart data alongside pointer and touch interactions.
- **Inputs:** User actions, saved preferences, committed workspace records, derived view data, and storage or validation status.
- **Outputs:** Accessible views, mutation requests, and export requests.
- **Dependencies:** COMP-002, COMP-003, COMP-004; React UI stack from Section 5.
- **Repository Area:** TBD — Architecture/Engineering, ARC-OQ-002.

#### COMP-002 — Workspace domain and orchestration

- **Responsibility:** Enforce transaction and category rules, calculate financial views, resolve effective budgets, and generate user-facing mutation outcomes. Keep presentation formatting separate from calculations.
- **Inputs:** Committed workspace snapshot, user commands, reporting periods, and the local calendar date.
- **Outputs:** Validated candidate changes, totals, filtered records, spending series, budget status, and actionable errors.
- **Dependencies:** COMP-003 for reads and durable writes; browser calendar and formatting primitives.
- **Repository Area:** TBD — Architecture/Engineering, ARC-OQ-002.

#### COMP-003 — Browser persistence and tab coordination

- **Responsibility:** Load, validate, and version workspace state; coordinate writes, detect stale edits, refresh other tabs, and expose recovery and read-only states.
- **Inputs:** Stored workspace, entity version observed when a form opened, mutation request, and storage events.
- **Outputs:** Validated committed snapshot, conflict or persistence error, or preserved raw data for local recovery.
- **Dependencies:** EXT-002; workspace contract in ARD-API-003.
- **Repository Area:** TBD — Architecture/Engineering, ARC-OQ-002.

#### COMP-004 — Local export adapter

- **Responsibility:** Create spreadsheet-safe and exact-data CSV downloads from a committed snapshot, and deliver raw recovery downloads without transforming the saved text.
- **Inputs:** Committed transaction snapshot, category labels, workspace currency, selected export mode, or preserved raw workspace text.
- **Outputs:** Local download or explanatory feedback; no change to the stored workspace.
- **Dependencies:** COMP-003 and browser download APIs.
- **Repository Area:** TBD — Architecture/Engineering, ARC-OQ-002.

#### COMP-005 — FastAPI delivery service

- **Responsibility:** Serve the packaged React app and a health check on the managed HTTPS origin. Keep service health independent of any user’s workspace.
- **Inputs:** HTTP requests for application resources or health status.
- **Outputs:** HTML, bundled assets, health status, or standard HTTP errors.
- **Dependencies:** EXT-001 and Vite build artifacts; no database or financial-data services.
- **Repository Area:** TBD — Architecture/Engineering, ARC-OQ-002.

### 6.2 Data Flow

1. The browser requests the app from COMP-005. COMP-003 reads and validates the local workspace. A missing workspace yields starter categories and no transactions or budgets; an unreadable workspace is not treated as empty.
2. A user submits a change through COMP-001. COMP-002 and COMP-003 validate it against the latest workspace. Under an exclusive Web Lock, COMP-003 re-reads saved state, checks the relevant record version and domain constraints, and writes the resulting snapshot only if valid.
3. After a successful write, the saving tab publishes the committed state. Other tabs respond to the storage event by re-reading the workspace. If a record changed or disappeared while its form was open, the app rejects the stale submission and offers to reload the latest state. A failed write does not publish a success or change committed totals.
4. COMP-002 derives financial views from the committed snapshot and local calendar. Check for month changes on load, while active, and when returning to the app so budget and dashboard periods roll forward without requiring a transaction edit.
5. COMP-004 generates downloads in the browser. Neither the download nor the source records travel through COMP-005.

## 7. Architecture Decisions

### ARD-DEC-001 — One managed HTTPS service, no financial-data backend

- **Status:** Accepted
- **Related Requirements:** PRD-FR-001, PRD-NFR-001

**Decision**

Serve the built React application from FastAPI on one stable production HTTPS origin. Use managed certificates and keep staging on a separate HTTPS origin with synthetic data.

**Rationale**

One service meets the required stack while keeping records in the browser. A stable origin matters because browser-local storage does not follow a hostname, scheme, or port change.

**Consequences**

- The service cannot restore user records. If users clear or lose their profile, the app has no server copy.
- Staging does not share production LocalStorage, even on the same device.

**Alternatives Considered**

- A separately hosted frontend or a reverse proxy serving the frontend was not selected; the team chose one managed service that serves the app directly.

### ARD-DEC-002 — Serialize browser writes and reject stale edits

- **Status:** Accepted
- **Related Requirements:** PRD-FR-003, PRD-FR-005, PRD-FR-006, PRD-NFR-001

**Decision**

Use one workspace-scoped lock and a versioned LocalStorage snapshot. Perform read, conflict checks, domain validation, and write within the lock. Compare the edited or deleted record’s saved version with the version the form started from; integrate unrelated changes from the latest snapshot rather than replacing it with form-time data. Apply the same coordination to settings and destructive operations. Without Web Locks, show a read-only explanation and allow viewing and CSV export of readable data.

**Rationale**

LocalStorage notifications tell tabs that data changed but do not serialize read-modify-write operations.

**Consequences**

- Two tabs editing the same record cannot silently overwrite each other. Independent changes can both persist.
- Browsers without Web Locks cannot create, edit, reset, or otherwise mutate the workspace.

**Alternatives Considered**

- Last-write-wins was rejected because it can silently discard an edit. Blocking all workspace access without Web Locks would unnecessarily prevent reading and export.

### ARD-DEC-003 — Preserve unreadable workspace data

- **Status:** Accepted
- **Related Requirements:** PRD-NFR-001

**Decision**

If stored data cannot be parsed, validated, or safely migrated, preserve the original text and disable normal writes. When the raw value is readable, offer a local raw download before exposing an explicitly confirmed reset. Re-check the affected stored value under the lock before resetting so an intervening repair or save cannot be erased. Do not imply that raw downloads or CSV files can be imported into the app.

**Rationale**

A parse or compatibility failure must not silently replace potentially recoverable financial records.

**Consequences**

- An unrecognized newer schema is a recovery state, not permission to overwrite records with an older schema.
- If browser storage access itself is blocked, the app explains the failure and cannot offer bytes it cannot read.

**Alternatives Considered**

- Automatic reset was rejected because it discards data. A permanent read-only error without a download or confirmed reset was not selected.

### ARD-DEC-004 — Shared calendar and exact money calculations

- **Status:** Accepted
- **Related Requirements:** PRD-FR-002, PRD-FR-003, PRD-FR-006, PRD-FR-007, PRD-FR-008

**Decision**

Accept positive transaction amounts and budget limits with up to two decimal places. Store and calculate amounts as integer hundredths, validating safe arithmetic rather than silently rounding or overflowing (assumption). Default to USD and offer USD, EUR, and GBP. Store date-only transaction values and group them by the local calendar. Derive all-time Balance from all recorded income minus expenses; derive Income, Expenses, and Savings from the current calendar month. Savings is monthly income minus expenses and can be negative.

**Rationale**

One calendar and exact arithmetic keep totals, charts, and budget comparisons consistent. Separating amounts from display currency prevents implicit conversion.

**Consequences**

- Changing currency changes formatting and labels only. It does not rewrite amounts, limits, or calculated numeric values.
- Search, filters, charts, and counters consume committed results. Animations do not determine financial values.

**Alternatives Considered**

- Floating-point amounts and separately persisted totals were not selected because they can introduce rounding or reconciliation errors. Per-transaction currencies and exchange rates are out of scope.

### ARD-DEC-005 — Effective-month budgets with explicit history removal

- **Status:** Accepted
- **Related Requirements:** PRD-FR-005, PRD-FR-006

**Decision**

Represent a category’s recurring limit as effective-month changes. Creation or editing starts in the current month and carries forward without rewriting earlier limits. Stopping a budget ends it for the current and subsequent months while retaining prior limits. Provide a separate, explicitly confirmed action to delete all budget history for that category. Keep stable category IDs, and block category deletion while any transaction or retained budget history references the category.

**Rationale**

Effective-month records support rollover without having to generate new records each month and preserve what was in effect before an edit or stop.

**Consequences**

- Historical spending is derived from current transaction records for that month, so a backdated correction changes historical spending but not the historical limit.
- A stop marker with no remaining effective history is not itself a reason to block deletion. If any history remains, category deletion is blocked until that history is explicitly removed and any transaction references are cleared.

**Alternatives Considered**

- Deleting all history when stopping a budget would destroy historical limits during an ordinary edit. Permanently retaining all history could prevent category removal indefinitely.

### ARD-DEC-006 — Spreadsheet-safe CSV by default, exact data by choice

- **Status:** Accepted
- **Related Requirements:** PRD-FR-009, PRD-NFR-001

**Decision**

Generate downloads locally. Default to quoting and escaping CSV fields and neutralizing formula-like user text for the spreadsheet clients covered by testing. Provide a separately labeled exact-data export with a warning before download; this mode preserves original text while still escaping CSV delimiters and line breaks.

**Rationale**

CSV quoting preserves field structure but does not prevent a spreadsheet from evaluating a cell as a formula. Some users also need a copy that preserves the original text exactly.

**Consequences**

- Spreadsheet-safe mode can alter the exported representation of risky text but never changes saved records.
- Exact-data mode preserves text, including formula-like values; users should import those columns as text rather than opening the file directly in a spreadsheet.

**Alternatives Considered**

- Exact-only export makes spreadsheet safety dependent on user action. Safe-only export would not offer a direct lossless option.

## 8. API and Integration Architecture

### ARD-API-001 — Application delivery

- **Type:** REST
- **Operation/Topic:** `GET /` and `GET` for packaged asset URLs
- **Provider:** COMP-005
- **Consumers:** User browsers
- **Authentication:** None; public app resources
- **Versioning:** Vite build assets use content-hashed URLs (assumption). The workspace format versions independently.

**Request/Input Contract**

Ordinary resource requests with no workspace payload. Financial records and search terms do not appear in routes or query strings.

**Response/Output Contract**

Application HTML at the entry path and packaged static resources at their build URLs, with appropriate content types. Responses contain no user records.

**Error Handling**

Return standard HTTP errors for unknown resources and server failures; asset errors do not modify LocalStorage. Reads are idempotent.

### ARD-API-002 — Service health

- **Type:** REST
- **Operation/Topic:** `GET /healthz` (proposed path; assumption)
- **Provider:** COMP-005
- **Consumers:** Managed-host health checks and project operators
- **Authentication:** No application credentials; response contains only minimal health status
- **Versioning:** Stable unversioned operational contract (assumption)

**Request/Input Contract**

No request body, workspace identifier, or dependency on browser data.

**Response/Output Contract**

HTTP `200` with a minimal JSON status when healthy. No instance secrets or user data are returned.

**Error Handling**

An unsuccessful response or timeout is a failed probe; monitoring policy is configured on the host under ARC-OQ-001. Probes are idempotent.

### ARD-API-003 — Browser workspace persistence and notification

- **Type:** Event
- **Operation/Topic:** Browser `storage` event for the workspace key; direct LocalStorage reads and writes coordinated by a named Web Lock
- **Provider:** EXT-002, wrapped by COMP-003
- **Consumers:** COMP-003 in active tabs; COMP-002 consumes committed snapshots
- **Authentication:** None; browser same-origin and profile isolation
- **Versioning:** Explicit workspace schema version; migration only from recognized, supported versions

**Request/Input Contract**

A mutation contains the intended change and, when editing existing state, the version observed at form open. The persisted envelope contains the schema version, collections in Section 9, and revision metadata. A notification is a signal to re-read, not a command to replay.

**Response/Output Contract**

A validated committed snapshot or an actionable validation, conflict, read-only, recovery, or storage error. The initiating tab updates directly after commit; other tabs refresh from storage. Re-reading notifications does not create duplicate records.

**Error Handling**

Reject stale changes without automatic retry. If a write fails, keep the last confirmed state and explain that the change was not saved. Recovery, migrations that persist, and reset follow the same lock and preservation rules.

### ARD-API-004 — Local file download

- **Type:** File
- **Operation/Topic:** Browser download of transaction CSV or raw workspace recovery data
- **Provider:** COMP-004
- **Consumers:** User and their chosen local file or spreadsheet application
- **Authentication:** None; export is an explicit action in the current browser profile
- **Versioning:** CSV has explicit headers; final column and ordering contract is TBD in ARC-OQ-005. Raw downloads retain the original stored text.

**Request/Input Contract**

User selects default spreadsheet-safe CSV, acknowledges the warning for exact-data CSV, or requests a raw recovery download when available.

**Response/Output Contract**

CSV is parseable and includes transaction date, type, category, and amount. Embedded quotes, commas, and line breaks stay within their fields. Exact-data mode preserves field text. A raw download is not an in-app restore format.

**Error Handling**

If there are no transactions, explain that there is nothing to export (assumption from the approved product requirements). Report generation errors without mutating state. Do not claim the file reached disk if the browser only confirms that a download was initiated.

## 9. Data Architecture

LocalStorage is the sole workspace system of record. Derived totals, progress values, and chart series are not independent records. Classification labels and the lack of a time-based expiry policy are architecture assumptions; no separate retention or compliance policy was identified.

### DATA-001 — Transaction

- **Purpose:** Store stable ID, revision, type, amount in integer hundredths, local transaction date, category reference, and optional description (assumption).
- **System of Record:** Versioned LocalStorage workspace.
- **Classification:** Confidential.
- **Retention:** Until user deletion, confirmed reset, or browser profile storage removal; no automatic expiry (assumption).
- **Key Relationships:** References one compatible DATA-002 category; supplies the inputs for dashboard, budget spend, analytics, search, and CSV.

### DATA-002 — Category

- **Purpose:** Store stable ID, label, type, and revision. Seed Food, Shopping, Travel, and Bills as expenses and Salary as income for a fresh workspace.
- **System of Record:** Versioned LocalStorage workspace after initialization; packaged definitions supply only the fresh-workspace defaults.
- **Classification:** Confidential for user-defined labels (assumption).
- **Retention:** Until allowed deletion, confirmed reset, or browser profile storage removal.
- **Key Relationships:** Referenced by DATA-001 and DATA-003. Renaming preserves links; deletion checks both transaction and retained budget references.

### DATA-003 — Budget timeline

- **Purpose:** Store effective-month limit and stop changes for an expense category. Resolve the latest change at or before the viewed month; a stop means no effective limit until a later start.
- **System of Record:** Versioned LocalStorage workspace.
- **Classification:** Confidential.
- **Retention:** Earlier effective limits survive edits and stops. Retained history is removed only by the explicit history-deletion action, confirmed workspace reset, or profile storage removal.
- **Key Relationships:** References expense DATA-002; sums matching expense DATA-001 records by transaction month. Status compares exact spend with the limit and distinguishes below, reached, and exceeded.

### DATA-004 — Workspace preferences

- **Purpose:** Store selected currency and light/dark theme.
- **System of Record:** Versioned LocalStorage workspace.
- **Classification:** Internal (assumption).
- **Retention:** Until replaced, confirmed reset, or profile storage removal.
- **Key Relationships:** Changes presentation and export context without modifying DATA-001 or DATA-003 amounts.

### Data Migration

- **Required:** No external or legacy import for launch.
- **Approach:** Preserve existing local records on future app updates. Use explicit version-to-version migrations for supported formats; validate the result and replace the snapshot only after a successful locked write. Preserve the original text if migration is unsupported or unsuccessful. CSV import, cross-origin migration, and cloud restore are not in scope.

## 10. Security Architecture

### ARD-SEC-001 — Browser-profile privacy boundary

- **Related Requirements:** PRD-FR-001, PRD-NFR-001

The implementation must:

- Serve the app over managed HTTPS and rely on browser-profile isolation and device protections for local records. Explain that anyone with access to the same profile can read those records.
- Render user text as text, validate saved input before use, and keep executable assets under the app’s delivery control (assumption).

The implementation must not:

- Upload financial records, local preferences, interaction telemetry, or recovery data. Do not put workspace data into request paths, query strings, health responses, server logs, or outbound diagnostics.
- Claim that LocalStorage is encrypted by the app or that opening without sign-in provides an independent access boundary within a shared profile.

### ARD-SEC-002 — Explicit download and destructive-action boundaries

- **Related Requirements:** PRD-FR-005, PRD-FR-006, PRD-FR-009, PRD-NFR-001

The implementation must:

- Default to spreadsheet-safe CSV, warn before exact CSV, and treat raw recovery downloads as sensitive local files.
- Require explicit confirmation for workspace reset and deletion of all budget history, and re-check the relevant stored state before committing destructive changes.

The implementation must not:

- Interpret CSV quoting alone as protection from spreadsheet formulas, transmit downloads through the server, or silently overwrite unreadable storage.

### Security Controls

- **Authentication:** None for app use or the minimal health endpoint. Host administration stays outside the product and uses managed platform access controls (assumption).
- **Authorization:** No app roles or accounts. Access to financial records follows the browser origin and profile boundary; operating the FastAPI service does not grant access to local workspaces.
- **Secrets Management:** No client-side or financial integration secrets. Any managed platform credentials stay in platform controls, not source or browser bundles (assumption).
- **Encryption:** Managed HTTPS in transit. No app-level encryption at rest; device and browser-profile protections apply.
- **Audit Logging:** No financial or user-activity audit log. Host operational logs exclude workspace content.
- **Dependency/CVE Scanning:** Enforced by BuildIQ's build checks.
- **SBOM:** Not in scope for now.
- **Compliance:** No specific legal, privacy, or compliance requirement was identified in the project details.

## 11. Reliability, Performance, and Scalability

### ARD-OPS-001 — Cold dashboard load

- **Target:** With 5,000 saved transactions, a usable dashboard appears within 3 seconds of a cold visit. Usable means saved totals and recent entries are visible and primary dashboard actions respond; decorative animations need not finish.
- **Validation Method:** On a representative physical mid-range phone, test against the managed HTTPS staging deployment with a documented network profile, cold asset cache, and preloaded synthetic LocalStorage records. Record navigation start and dashboard readiness using local test instrumentation, not production telemetry. Test protocol details are in ARC-OQ-006.

### ARD-OPS-002 — Save-to-view responsiveness

- **Target:** With 5,000 saved transactions, affected views reflect a save within 500 milliseconds, measured from accepted submission to the committed results being available in the affected views. Decorative animations may continue without delaying access to the final values.
- **Validation Method:** On the same physical phone and managed HTTPS deployment, time representative transaction changes and verify updated dashboard, analytics, and budget values against the expected committed state. Test protocol details are in ARC-OQ-006.

### ARD-OPS-003 — Persistence and concurrent-edit integrity

- **Target:** In the defined concurrency and failure cases, no stale edit silently replaces a newer edit, unrelated valid changes both survive, and no failed write reports success. Without Web Locks, readable workspaces allow viewing and CSV export but no mutation.
- **Validation Method:** Run two-tab browser tests with same-record edits, unrelated edits, reload, budget rollover, blocked and quota-failing writes, missing Web Locks, and an unreadable snapshot. Verify the committed snapshot and visible feedback in each case.

### ARD-OPS-004 — Responsive and accessible core flows

- **Target:** Core navigation, transaction add/edit, and budget review work on the supported desktop and mobile browsers in both themes without page-wide horizontal scrolling. Exact chart values are reachable without pointer input, and reduced motion does not remove information or controls.
- **Validation Method:** Exercise touch and keyboard flows, visible focus, error correction, modal dismissal, readable budget statuses, chart inspection, and reduced motion on the browser matrix in Section 14.

Hosted scaling concerns are limited to static delivery and health traffic; workspace capacity and calculation time depend on the browser. The 5,000-transaction workload is a verification target, not a product storage cap. Derive summaries once per relevant state change and avoid rendering off-screen transaction rows when needed to meet the measured targets (assumption).

## 12. Observability

- **Logging:** Use managed-host operational logs for request and service errors only. Browser storage failures and conflicts produce user-facing messages; they are not sent to a collector.
- **Metrics:** Managed-host health status and request and error counts. Keep benchmark measurements in the test environment.
- **Tracing:** No browser tracing or user journey correlation; no distributed trace pipeline is needed for the single delivery service.
- **Alerting:** Use managed-host outage alerts. The project team owns response; provider settings, recipients, and alert routing are TBD in ARC-OQ-001.
- **Sensitive Data Restrictions:** No browser telemetry, workspace payloads, financial values, file contents, search text, or interaction events in operational signals.

## 13. Deployment Architecture

- **Environments:** Local development, automated browser tests, separate managed HTTPS staging with synthetic records, and production on a stable HTTPS origin.
- **Deployment Model:** Package the Vite production build with FastAPI. Run one managed HTTPS service per hosted environment; FastAPI serves the app and health endpoint only.
- **Configuration Management:** The project team owns host settings for the origin, app startup, asset location, and health checks. Keep environment-specific settings separate from workspace data. Test a new build and local schema compatibility on staging before publishing the complete six-module release.
- **Rollback:** Not in scope for now.
- **Infrastructure as Code:** Not in scope for now.

## 14. Testing Architecture

Required test levels:

- **Unit tests:** Validate positive amounts and dates, exact arithmetic, monthly grouping, savings signs, combined filters, category references, effective budget periods, and CSV formatting and formula handling.
- **Integration tests:** Exercise save and reload, migration and recovery, read-only fallback, category deletion guards, concurrent saves, and shared totals after add/edit/delete or backdated changes.
- **Contract tests:** Verify app and health responses, workspace schema and error outcomes, and parseable file downloads in both CSV modes. Verify exact-text round trips with commas, quotes, and newlines.
- **End-to-end tests:** Cover fresh-state entry, all six modules, budget history and deletion, CSV, tab refresh, theme and currency persistence, keyboard and touch use, and no page-wide overflow. Test desktop Chrome, Firefox, and Safari, Android Chrome, and iOS Safari. Also simulate unavailable Web Locks.
- **Security tests:** Confirm that entry, edits, local search, and downloads send no workspace data over the network; verify separation between browser profiles and origins, no unintended write in recovery mode, and spreadsheet-safe handling of formula-like text in the agreed clients.
- **Performance tests:** Apply ARD-OPS-001 and ARD-OPS-002 using a physical phone and documented conditions. Keep the moderated test separate: KPI-001 requires at least 80% of participants to log an expense and correctly identify their top spending category without help. Record both outcomes per participant and compare the answer with the resulting spending totals.

Minimum quality expectations:

- **Coverage Threshold:** Enforced by BuildIQ's build checks.
- **Blocking Security Severity:** Enforced by BuildIQ's build checks.
- **Required Build/Lint Checks:** Enforced by BuildIQ's build checks.

## 15. Architecture Constraints

- **ARC-CON-001** — Use React for the frontend and FastAPI for the backend, with Vite, Tailwind CSS, Motion, Recharts, and Lucide React as specified in Section 5.
- **ARC-CON-002** — Keep records in LocalStorage in the current origin and browser profile. No sign-in, cloud sync, server-side financial storage, or cross-device migration.
- **ARC-CON-003** — Deliver one feature under one specification. Build Dashboard first and ship all six modules together.
- **ARC-CON-004** — Run one service on managed HTTPS, stage on a separate origin with synthetic data, and keep the production origin stable.
- **ARC-CON-005** — Small-business project; no fixed launch date, implementation spending cap, or specific compliance requirement has been identified.

## 16. Risks and Trade-offs

| ID | Risk/Trade-off | Impact | Mitigation |
|---|---|---|---|
| ARC-RISK-001 | Profile loss, storage clearing, or origin changes make local records unavailable | No server copy exists for restoration | Keep the production origin stable; explain local storage; provide local downloads without promising a restore workflow |
| ARC-RISK-002 | A shared or compromised profile can expose unencrypted records | Financial data may be visible to anyone with profile access | Explain the browser-profile boundary and rely on device/profile protections; avoid third-party app scripts and telemetry |
| ARC-RISK-003 | Simultaneous edits, quota limits, or incompatible schemas can prevent saving | Silent overwrites or false success would undermine trust | Serialize writes, reject stale edits, report failed saves, preserve unreadable data, and test recovery across browsers |
| ARC-RISK-004 | Spreadsheet clients interpret formula-like text differently | A CSV opened in a spreadsheet can evaluate user text | Default to neutralized text, validate against the agreed clients, and warn before exact-data downloads |
| ARC-RISK-005 | Rollover, backdated edits, or slow rendering cause views to disagree or lag | Users may see incorrect spending or budget status | Centralize calculations, test month boundaries and cross-module reconciliation, and validate timing on a physical phone |
| ARC-RISK-006 | Browser telemetry is deliberately absent | Client failures may not be visible to operators | Provide actionable local messages and reproduce reported issues on staging with synthetic data; keep service health monitoring separate |

## 17. Open Architecture Questions

| ID | Question | Owner | Status | Decision/Due Date |
|---|---|---|---|---|
| ARC-OQ-001 | Which managed host and stable origins will be used, and what service settings, probe policy, and alert recipients apply? | Project team / Operations | Open | TBD — before staging setup |
| ARC-OQ-002 | What repository paths, supported package versions, and client navigation conventions does the implementation use? | Architecture / Engineering | Open | TBD — at implementation setup |
| ARC-OQ-003 | Which additional transaction fields are needed, and are future-dated entries allowed? Assume optional description and combined type, category, and date filtering (assumption). | Product | Open | TBD — before finalizing transaction forms and filters |
| ARC-OQ-004 | Which controls and defaults apply to historical budget viewing, analytics ranges, and dashboard recent-list size? Assume a selectable prior month for budget review, without historical limit editing (assumption). | Product / Design | Open | TBD — before finalizing reporting and budget views |
| ARC-OQ-005 | What are the final CSV scope, columns, ordering, currency representation, and spreadsheet-client test matrix? Assume the export includes all committed transactions unless Product specifies a subset (assumption). | Product / Engineering | Open | TBD — before finalizing the file contract |
| ARC-OQ-006 | Which physical phone, network profile, repetitions, and timing summary will be used? The agreed workload and timing targets remain fixed. | Engineering / QA | Open | TBD — before measuring on staging |
| ARC-OQ-007 | How many participants will take the moderated usability test, and what fixture and reporting period will they use? | Product | Open | TBD — before usability sessions |

## 18. Feature Mapping

| Feature | Relevant Components | Decision IDs | Interface IDs | Security IDs |
|---|---|---|---|---|
| FEAT-001 | COMP-001, COMP-002, COMP-003, COMP-004, COMP-005 | ARD-DEC-001, ARD-DEC-002, ARD-DEC-003, ARD-DEC-004, ARD-DEC-005, ARD-DEC-006 | ARD-API-001, ARD-API-002, ARD-API-003, ARD-API-004 | ARD-SEC-001, ARD-SEC-002 |