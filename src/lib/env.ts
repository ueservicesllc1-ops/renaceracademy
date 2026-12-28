import { z } from "zod";

const clientFirebaseEnvSchema = z.object({
  apiKey: z.string().min(1, "NEXT_PUBLIC_FIREBASE_API_KEY is required"),
  authDomain: z.string().min(1, "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN is required"),
  projectId: z.string().min(1, "NEXT_PUBLIC_FIREBASE_PROJECT_ID is required"),
  storageBucket: z
    .string()
    .min(1, "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET is required"),
  messagingSenderId: z
    .string()
    .min(1, "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID is required"),
  appId: z.string().min(1, "NEXT_PUBLIC_FIREBASE_APP_ID is required"),
  measurementId: z.string().optional(),
});

const serverFirebaseAdminEnvSchema = z.object({
  projectId: z.string().min(1, "FIREBASE_PROJECT_ID is required"),
  clientEmail: z.string().email("FIREBASE_CLIENT_EMAIL must be a valid email"),
  privateKey: z.string().min(1, "FIREBASE_PRIVATE_KEY is required"),
});

export type ClientFirebaseConfig = z.infer<typeof clientFirebaseEnvSchema>;
export type ServerFirebaseAdminConfig = z.infer<
  typeof serverFirebaseAdminEnvSchema
>;

export function isEmulatorModeEnabled(): boolean {
  if (process.env.NODE_ENV === "production") {
    return false;
  }
  return (
    process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true" ||
    Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST) ||
    Boolean(process.env.FIRESTORE_EMULATOR_HOST)
  );
}

export function getClientFirebaseEnv(): {
  configured: boolean;
  config: ClientFirebaseConfig | null;
  missing: string[];
} {
  const raw = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
    messagingSenderId:
      process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
    measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || undefined,
  };

  if (isEmulatorModeEnabled()) {
    const projectId = raw.projectId || "demo-renacer-academy";
    return {
      configured: true,
      config: {
        apiKey: raw.apiKey || "demo-api-key",
        authDomain: raw.authDomain || `${projectId}.firebaseapp.com`,
        projectId,
        storageBucket: raw.storageBucket || `${projectId}.firebasestorage.app`,
        messagingSenderId: raw.messagingSenderId || "000000000000",
        appId: raw.appId || "1:000000000000:web:demo",
      },
      missing: [],
    };
  }

  const parsed = clientFirebaseEnvSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      configured: false,
      config: null,
      missing: parsed.error.issues.map((i) => i.message),
    };
  }

  return { configured: true, config: parsed.data, missing: [] };
}

export function getServerFirebaseAdminEnv(): {
  configured: boolean;
  config: ServerFirebaseAdminConfig | null;
  missing: string[];
} {
  const rawProjectId =
    process.env.FIREBASE_PROJECT_ID ??
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ??
    "";

  if (isEmulatorModeEnabled()) {
    return {
      configured: true,
      config: {
        projectId: rawProjectId || "demo-renacer-academy",
        clientEmail:
          process.env.FIREBASE_CLIENT_EMAIL ||
          "emulator@demo-renacer-academy.iam.gserviceaccount.com",
        privateKey: process.env.FIREBASE_PRIVATE_KEY || "emulator-key",
      },
      missing: [],
    };
  }

  const raw = {
    projectId: rawProjectId,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL ?? "",
    privateKey: (process.env.FIREBASE_PRIVATE_KEY ?? "").replace(/\\n/g, "\n"),
  };

  const parsed = serverFirebaseAdminEnvSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      configured: false,
      config: null,
      missing: parsed.error.issues.map((i) => i.message),
    };
  }

  return { configured: true, config: parsed.data, missing: [] };
}

export function getSessionCookieConfig() {
  const name = process.env.SESSION_COOKIE_NAME || "__renacer_session";
  const days = Number(process.env.SESSION_MAX_AGE_DAYS || "5");
  const safeDays = Number.isFinite(days) && days > 0 && days <= 14 ? days : 5;
  return {
    name,
    maxAgeSeconds: safeDays * 24 * 60 * 60,
    maxAgeMs: safeDays * 24 * 60 * 60 * 1000,
  };
}

const serverStorageEnvSchema = z.object({
  bucketName: z.string().min(1, "B2_BUCKET_NAME is required"),
  bucketId: z.string().min(1, "B2_BUCKET_ID is required"),
  region: z.string().min(1, "B2_REGION is required"),
  endpoint: z.string().url("B2_ENDPOINT must be a valid URL"),
  keyId: z.string().min(1, "B2_KEY_ID is required"),
  keyName: z.string().optional(),
  applicationKey: z.string().min(1, "B2_APPLICATION_KEY is required"),
  publicBaseUrl: z.string().url().optional(),
});

export type ServerStorageConfig = z.infer<typeof serverStorageEnvSchema>;

export function getServerStorageEnv(): {
  configured: boolean;
  config: ServerStorageConfig | null;
  missing: string[];
} {
  const parsed = serverStorageEnvSchema.safeParse({
    bucketName: process.env.B2_BUCKET_NAME ?? "",
    bucketId: process.env.B2_BUCKET_ID ?? "",
    region: process.env.B2_REGION ?? "",
    endpoint: process.env.B2_ENDPOINT ?? "",
    keyId: process.env.B2_KEY_ID ?? "",
    keyName: process.env.B2_KEY_NAME || undefined,
    applicationKey: process.env.B2_APPLICATION_KEY ?? "",
    publicBaseUrl: process.env.NEXT_PUBLIC_MEDIA_BASE_URL || undefined,
  });

  if (!parsed.success) {
    return {
      configured: false,
      config: null,
      missing: parsed.error.issues.map((i) => i.message),
    };
  }

  return { configured: true, config: parsed.data, missing: [] };
}

export interface ServerStripeConfig {
  mode: "sandbox" | "live";
  secretKey: string;
  webhookSecret: string;
  publishableKey: string | null;
}

export function getServerStripeEnv(): {
  configured: boolean;
  mode: "sandbox" | "live";
  config: ServerStripeConfig | null;
  missing: string[];
} {
  const mode = process.env.STRIPE_MODE === "live" ? "live" : "sandbox";
  const secretKey = process.env.STRIPE_SECRET_KEY ?? "";
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET ?? "";
  const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || null;

  const missing: string[] = [];
  if (!secretKey) missing.push("STRIPE_SECRET_KEY");
  if (!webhookSecret) missing.push("STRIPE_WEBHOOK_SECRET");

  if (missing.length > 0) {
    return { configured: false, mode, config: null, missing };
  }

  return {
    configured: true,
    mode,
    config: { mode, secretKey, webhookSecret, publishableKey },
    missing: [],
  };
}

export interface ServerPayPalConfig {
  mode: "sandbox" | "live";
  clientId: string;
  clientSecret: string;
  webhookId: string;
  apiBaseUrl: string;
}

export function getServerPayPalEnv(): {
  configured: boolean;
  mode: "sandbox" | "live";
  config: ServerPayPalConfig | null;
  missing: string[];
} {
  const mode = process.env.PAYPAL_MODE === "live" ? "live" : "sandbox";
  const clientId = process.env.PAYPAL_CLIENT_ID ?? "";
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET ?? "";
  const webhookId = process.env.PAYPAL_WEBHOOK_ID ?? "";

  const missing: string[] = [];
  if (!clientId) missing.push("PAYPAL_CLIENT_ID");
  if (!clientSecret) missing.push("PAYPAL_CLIENT_SECRET");
  if (!webhookId) missing.push("PAYPAL_WEBHOOK_ID");

  if (missing.length > 0) {
    return { configured: false, mode, config: null, missing };
  }

  const apiBaseUrl =
    mode === "live"
      ? "https://api-m.paypal.com"
      : "https://api-m.sandbox.paypal.com";

  return {
    configured: true,
    mode,
    config: { mode, clientId, clientSecret, webhookId, apiBaseUrl },
    missing: [],
  };
}

export function getServerCronSecret(): {
  configured: boolean;
  secret: string | null;
} {
  const secret = process.env.CRON_SECRET ?? "";
  if (!secret || secret.length < 16) {
    return { configured: false, secret: null };
  }
  return { configured: true, secret };
}

export interface ServerEmailConfig {
  provider: "resend";
  apiKey: string;
  fromAddress: string;
  replyToAddress: string | null;
}

export function getServerEmailEnv(): {
  configured: boolean;
  config: ServerEmailConfig | null;
  missing: string[];
} {
  const apiKey = process.env.EMAIL_PROVIDER_API_KEY ?? "";
  const fromAddress = process.env.EMAIL_FROM_ADDRESS ?? "";
  const replyToAddress = process.env.EMAIL_REPLY_TO_ADDRESS || null;

  const missing: string[] = [];
  if (!apiKey) missing.push("EMAIL_PROVIDER_API_KEY");
  if (!fromAddress) missing.push("EMAIL_FROM_ADDRESS");

  if (missing.length > 0) {
    return { configured: false, config: null, missing };
  }

  return {
    configured: true,
    config: { provider: "resend", apiKey, fromAddress, replyToAddress },
    missing: [],
  };
}

export interface ServerSmsConfig {
  provider: "twilio";
  accountSid: string;
  authToken: string;
  fromNumber: string;
}

export function getServerSmsEnv(): {
  enabled: boolean;
  configured: boolean;
  config: ServerSmsConfig | null;
  missing: string[];
} {
  const enabled = process.env.SMS_NOTIFICATIONS_ENABLED === "true";
  const accountSid = process.env.TWILIO_ACCOUNT_SID ?? "";
  const authToken = process.env.TWILIO_AUTH_TOKEN ?? "";
  const fromNumber = process.env.TWILIO_FROM_NUMBER ?? "";

  const missing: string[] = [];
  if (!accountSid) missing.push("TWILIO_ACCOUNT_SID");
  if (!authToken) missing.push("TWILIO_AUTH_TOKEN");
  if (!fromNumber) missing.push("TWILIO_FROM_NUMBER");

  if (!enabled || missing.length > 0) {
    return { enabled, configured: false, config: null, missing };
  }

  return {
    enabled: true,
    configured: true,
    config: { provider: "twilio", accountSid, authToken, fromNumber },
    missing: [],
  };
}
