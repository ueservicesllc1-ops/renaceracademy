# Private Media Delivery & Backblaze B2 Integration

## Server-Side Signed Access
- Implemented in `/api/student/learning/[courseId]/lessons/[lessonId]` using `createSignedB2DownloadUrl` (`src/lib/storage/b2-storage.ts`).
- Before issuing any signed URL, the server verifies authentication, account status, course publication status, and `canUserAccessCourse`.
- Generates AWS Signature V4 presigned `GET` URLs with a 15-minute (900s) expiration.
- Raw Backblaze B2 keys (`videoStorageKey`, `audioStorageKey`) and credentials are stripped before returning responses to the browser.

## Known Limitations
- The current Backblaze B2 abstraction supports presigned `GET` URLs for progressive HTML5 `<video>` and `<audio>` playback with speed control (`0.75×`–`1.5×`), seek, volume, fullscreen, and persisted playback position.
- Adaptive HLS/DASH streaming transcoding and direct browser-to-B2 binary upload pipelines remain pending future infrastructure phases.
