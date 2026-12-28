# Optional SMS Notification Integration (Phase 10.1)

## Server-Side Twilio Adapter & Worker Execution
- Executed via `sendSmsViaProvider` with E.164 validation (`isValidE164Phone`) and explicit user consent (`smsConsentGranted`).
- Strictly disabled unless `SMS_NOTIFICATIONS_ENABLED=true` and `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_FROM_NUMBER` are configured server-side.
- When disabled/unconfigured, queued SMS jobs remain `queued` awaiting configuration and never claim delivery.
