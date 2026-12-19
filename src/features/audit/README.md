# features/audit

Future home of the audit-log viewer. The write helper already exists:
`src/lib/audit.ts` (`writeAuditLog`) — call it inside the same transaction
as the mutation it describes. AuditLog rows are append-only.
