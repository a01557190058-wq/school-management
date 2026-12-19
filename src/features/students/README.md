# features/students

Future home of student list/detail queries and actions.

- Query students by `classId`, grade, academic year and `StudentStatus`.
- Primary guardian comes from `StudentGuardian` where `isPrimary = true`.
- Pages live in `src/app/[lang]/students/` and stay thin, calling helpers from here.
