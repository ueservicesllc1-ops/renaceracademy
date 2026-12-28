# Notification Preferences & Templates

## User Preferences
Stored in `notificationPreferences/{uid}` and managed via `/api/notifications/preferences`.
Users configure category opt-ins (`academic`, `classes_attendance`, `lms`, `institutional`, `financial`), channel opt-ins (`in_app`, `email`, `sms`), E.164 SMS phone + explicit consent, and preferred language (`es` / `en`).
Mandatory security, account, and critical financial notices (`isMandatory: true`) cannot be disabled on in-app or email channels.

## Communication Templates
Stored in `notificationTemplates/{code}` and managed via `/admin/communications/templates`.
`renderSafeTemplate` validates variables strictly against `allowedVariables` and HTML-escapes all interpolated values to prevent XSS/script injection.
