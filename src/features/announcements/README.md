# features/announcements

Future home of the announcement feed.

- Order by `isPinned desc, publishedAt desc`; hide `expiresAt` in the past.
- Filter by `AnnouncementAudience` for the signed-in role.
- Targeting: `classId` (most specific) → `gradeId` → `academicYearId`.
