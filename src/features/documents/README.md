# features/documents

Future home of document upload/list logic.

- A `Document` has exactly one owner FK (`studentId` XOR `guardianId` XOR
  `applicationId` XOR `userId`) — enforced by a DB CHECK constraint and here.
- `fileUrl` is a storage key/path (local volume now, S3-compatible later).
  Never store binary blobs in Postgres.
