import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  createAnnouncementSchema,
  createConversationSchema,
  saveNotificationTemplateSchema,
  type AnnouncementDocument,
} from "../src/lib/db/communications-models";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  canInitiateConversation,
  canUserViewAnnouncement,
  renderSafeTemplate,
  shouldDeliverChannel,
} from "../src/lib/communications/comms-engine";
import {
  isValidE164Phone,
  sendEmailViaProvider,
  sendSmsViaProvider,
} from "../src/lib/communications/providers";
import { inferCategoryFromNotificationType } from "../src/lib/db/repositories/notifications.repository";
import { hasPermission } from "../src/lib/auth/permissions";
import { AUDIT_ACTIONS } from "../src/lib/db/models";

test("Announcement audience targeting enforces publication, expiration, schedule, role, and program boundaries", () => {
  const baseAnn: AnnouncementDocument = {
    id: "ann-1",
    titleEs: "Recital de Otoño",
    titleEn: "Autumn Recital",
    bodyEs: "Detalles del recital",
    bodyEn: "Recital details",
    category: "institutional",
    important: true,
    status: "published",
    targetRoles: ["student", "parent"],
    targetProgramIds: ["piano"],
    targetAcademicPeriodIds: [],
    targetClassGroupIds: [],
    scheduledFor: null,
    publishedAt: "2026-09-01T10:00:00Z",
    expiresAt: "2026-10-01T00:00:00Z",
    createdByUid: "dir-1",
    publishedByUid: "dir-1",
    createdAt: "2026-09-01T10:00:00Z",
    updatedAt: "2026-09-01T10:00:00Z",
  };

  // Piano student sees published announcement before expiration
  assert.equal(
    canUserViewAnnouncement({
      userRole: "student",
      announcement: baseAnn,
      userProgramIds: ["piano"],
      nowIso: "2026-09-15T00:00:00Z",
    }),
    true
  );

  // Guitar student does NOT see piano-only announcement
  assert.equal(
    canUserViewAnnouncement({
      userRole: "student",
      announcement: baseAnn,
      userProgramIds: ["guitar"],
      nowIso: "2026-09-15T00:00:00Z",
    }),
    false
  );

  // Teacher does NOT see announcement unless targeted
  assert.equal(
    canUserViewAnnouncement({
      userRole: "teacher",
      announcement: baseAnn,
      userProgramIds: ["piano"],
      nowIso: "2026-09-15T00:00:00Z",
    }),
    false
  );

  // Expired announcement is hidden
  assert.equal(
    canUserViewAnnouncement({
      userRole: "student",
      announcement: baseAnn,
      userProgramIds: ["piano"],
      nowIso: "2026-10-02T00:00:00Z",
    }),
    false
  );

  // Future scheduled announcement is hidden from students
  assert.equal(
    canUserViewAnnouncement({
      userRole: "student",
      announcement: { ...baseAnn, scheduledFor: "2026-09-20T00:00:00Z" },
      userProgramIds: ["piano"],
      nowIso: "2026-09-15T00:00:00Z",
    }),
    false
  );

  assert.equal(
    createAnnouncementSchema.safeParse({
      titleEs: "Aviso",
      titleEn: "Notice",
      bodyEs: "Contenido de prueba",
      bodyEn: "Test notice body",
      targetRoles: ["student"],
    }).success,
    true
  );
});

test("Internal messaging policy strictly isolates students, parents, teachers, and admins", () => {
  // Student can message assigned teacher or admin, NEVER another student
  assert.equal(
    canInitiateConversation({
      senderRole: "student",
      recipients: [{ uid: "t-1", role: "teacher" }],
      assignedTeacherUids: ["t-1"],
    }).allowed,
    true
  );
  assert.equal(
    canInitiateConversation({
      senderRole: "student",
      recipients: [{ uid: "stu-2", role: "student" }],
      assignedTeacherUids: ["t-1"],
    }).allowed,
    false
  );

  // Parent cannot message another family's parent or unassigned teacher
  assert.equal(
    canInitiateConversation({
      senderRole: "parent",
      recipients: [{ uid: "par-2", role: "parent" }],
      assignedTeacherUids: ["t-1"],
    }).allowed,
    false
  );
  assert.equal(
    canInitiateConversation({
      senderRole: "parent",
      recipients: [{ uid: "t-1", role: "teacher" }],
      assignedTeacherUids: ["t-1"],
    }).allowed,
    true
  );

  // Teacher can message assigned student, NOT unassigned student
  assert.equal(
    canInitiateConversation({
      senderRole: "teacher",
      recipients: [{ uid: "stu-99", role: "student" }],
      assignedStudentUids: ["stu-1"],
    }).allowed,
    false
  );

  assert.equal(
    createConversationSchema.safeParse({
      subject: "Practice Question",
      recipientUids: ["t-1"],
      initialMessage: "Hello professor, quick question on scale fingering.",
    }).success,
    true
  );
});

test("Template rendering enforces variable allowlist and escapes HTML/XSS safely", () => {
  const rendered = renderSafeTemplate({
    templateText: "Hello {{ recipientName }}, welcome to {{ academyName }}! {{ forbidden }}",
    variables: {
      recipientName: "<script>alert(1)</script>Ana",
      academyName: "Renacer Music Academy",
      forbidden: "SHOULD_NOT_APPEAR",
    },
    allowedVariables: ["recipientName", "academyName"],
    escapeForHtml: true,
  });

  assert.equal(rendered.unknownVariables.includes("forbidden"), true);
  assert.equal(rendered.rendered.includes("<script>"), false);
  assert.equal(rendered.rendered.includes("&lt;script&gt;"), true);
  assert.equal(rendered.rendered.includes("SHOULD_NOT_APPEAR"), false);

  assert.equal(
    saveNotificationTemplateSchema.safeParse({
      code: "NEW_INVOICE",
      name: "New Invoice Issued",
      category: "financial",
      subjectEs: "Nueva factura",
      subjectEn: "New invoice",
      bodyEs: "Factura {{ invoiceNumber }} disponible.",
      bodyEn: "Invoice {{ invoiceNumber }} is available.",
      allowedVariables: ["invoiceNumber"],
    }).success,
    true
  );
});

test("Notification preferences respect opt-outs while keeping mandatory notices enabled", () => {
  const prefs = {
    ...DEFAULT_NOTIFICATION_PREFERENCES("u-1"),
    categories: {
      academic: false,
      classes_attendance: true,
      lms: false,
      institutional: true,
      financial: false,
    },
    channels: { in_app: true, email: true, sms: false },
  };

  assert.equal(
    shouldDeliverChannel({
      preferences: prefs,
      category: "lms",
      channel: "email",
      isMandatory: false,
    }),
    false
  );

  // Mandatory financial/security notice still delivers on email & in_app
  assert.equal(
    shouldDeliverChannel({
      preferences: prefs,
      category: "financial",
      channel: "email",
      isMandatory: true,
    }),
    true
  );

  // SMS disabled without consent + phone
  assert.equal(
    shouldDeliverChannel({
      preferences: prefs,
      category: "financial",
      channel: "sms",
      isMandatory: true,
    }),
    false
  );

  assert.equal(inferCategoryFromNotificationType("invoice.issued"), "financial");
  assert.equal(inferCategoryFromNotificationType("course.completed"), "lms");
  assert.equal(inferCategoryFromNotificationType("grade.published"), "academic");
});

test("Email and SMS provider adapters handle acceptance, failures, E.164 validation, and disabled state", async () => {
  const emailOk = await sendEmailViaProvider({
    to: "student@example.com",
    subject: "Welcome",
    htmlBody: "<p>Welcome</p>",
    textBody: "Welcome",
    idempotencyKey: "eml-1",
    apiKeyOverride: "re_test",
    fromAddressOverride: "no-reply@renacer.example",
    fetchImpl: async () =>
      new Response(JSON.stringify({ id: "re_msg_123" }), { status: 200 }),
  });
  assert.equal(emailOk.accepted, true);
  assert.equal(emailOk.providerMessageId, "re_msg_123");

  const emailFail = await sendEmailViaProvider({
    to: "student@example.com",
    subject: "Welcome",
    htmlBody: "<p>Welcome</p>",
    textBody: "Welcome",
    idempotencyKey: "eml-2",
    apiKeyOverride: "re_test",
    fromAddressOverride: "no-reply@renacer.example",
    fetchImpl: async () =>
      new Response(JSON.stringify({ message: "Rate limit exceeded" }), { status: 429 }),
  });
  assert.equal(emailFail.accepted, false);

  assert.equal(isValidE164Phone("+15551234567"), true);
  assert.equal(isValidE164Phone("555-1234"), false);

  // SMS remains disabled by default
  const smsDisabled = await sendSmsViaProvider({
    toPhoneE164: "+15551234567",
    body: "Test",
    enabledOverride: false,
  });
  assert.equal(smsDisabled.configured, false);
  assert.equal(smsDisabled.accepted, false);
});

test("Phase 10 RBAC permissions, audit actions, and server-only Firestore rules are enforced", () => {
  assert.equal(hasPermission("academic_director", "announcements:publish"), true);
  assert.equal(hasPermission("admin_staff", "announcements:publish"), false);
  assert.equal(hasPermission("student", "announcements:manage"), false);
  assert.equal(hasPermission("parent", "notifications:read"), true);

  assert.ok(AUDIT_ACTIONS.includes("announcement.published"));
  assert.ok(AUDIT_ACTIONS.includes("template.saved"));
  assert.ok(AUDIT_ACTIONS.includes("conversation.created"));

  const rules = fs.readFileSync(path.join(process.cwd(), "firestore.rules"), "utf-8");
  assert.ok(rules.includes("match /announcements/{annId}"));
  assert.ok(rules.includes("match /conversations/{convId}"));
  assert.ok(rules.includes("match /messages/{msgId}"));
  assert.ok(rules.includes("match /notificationPreferences/{uid}"));
  assert.ok(rules.includes("match /notificationDeliveryEvents/{evtId}"));
});
