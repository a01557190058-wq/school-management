# features/admissions

Future home of the admissions inbox and review flow.

- Filter `Application` rows by `ApplicationStatus` + academic year.
- Review writes `reviewedById`, `reviewedAt`, `decisionNotes` (and an AuditLog row).
- On `ENROLLED`, create the `Student` and set `Student.applicationId` in one transaction.
