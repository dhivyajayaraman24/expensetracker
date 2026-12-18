# TASK-008 QA Matrix

This release keeps automated audits outside functional Gherkin and validates
the six frontend modules together: shell, domain/orchestration, storage,
downloads, analytics and settings.

## Required Browser Matrix

- Desktop Chrome: two-tab add/edit/delete, reload/refresh, keyboard
  add/edit/dialog recovery, focus visibility, light and dark themes.
- Desktop Firefox: same storage-event and recovery scenarios, CSV safe/exact
  export, no workspace/search/edit data in the URL.
- Desktop Safari: Web Locks support/read-only fallback, downloads, reduced
  motion, no body overflow in both themes.
- Android Chrome: touch chart inspection, add expense flow, budget status
  after edits, no body overflow.
- iOS Safari: read-only or lock-supported behavior as available, touch chart
  inspection, dialog focus return, recovery download/reset guard.

## Manual Functional Coverage

- Verify safe parsing, safe integer overflow rejection, Gregorian date
  rejection and future valid dates.
- Verify inclusive transaction filters, exact value equivalents, signed
  monthly savings, date moves and backdated spending.
- Verify category references through rename, delete blocking when referenced
  by transactions or positive budget history, and safe deletion after history
  purge.
- Verify effective budget limits including equality, exceeded status, stop,
  restart, active or reopened rollover, and history deletion.
- Verify same-entity conflicts fail with review/reload language, unrelated
  concurrent saves merge, tab reload/refresh re-reads committed storage,
  blocked writes and quota-failed writes preserve committed records, and no
  unlocked mutations are allowed.
- Verify unsupported or invalid snapshots preserve the raw value, recognized
  migrations if introduced, stale recovery reset protection, and profile/origin
  separation by LocalStorage key and browser profile.
- Verify CSV safe default handling in approved spreadsheet clients, warned
  exact CSV round trip, CRLF rows, quoted fields and raw recovery file
  verbatim preservation.
- Verify no uploads or telemetry occur on entry, search, edit or export.

## Operations And Usability Gates

- ARD-OPS-001 navigation readiness: measure with 5,000 synthetic saved
  records on managed HTTPS staging, physical mid-range phone, documented
  network, cold asset cache, repeated runs and summary. Readiness means totals,
  recent activity and primary controls are visible/responding within 3 seconds.
- ARD-OPS-002 save responsiveness: same staging fixture and phone/network;
  measure local-only save instrumentation from submit until committed values
  are available in affected views, independent of animations, within 500 ms.
- Moderated usability: use the approved fixture, report period and participant
  count; count only verified unaided expense entry plus correct top-category
  answer toward the 80% target.
- Release gate: run BuildIQ build, lint, coverage and dependency/security
  gates after the builder turn and release all six modules together.
