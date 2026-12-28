"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import {
  loginInputSchema,
  passwordResetInputSchema,
  registerInputSchema,
} from "@/lib/db/models";
import {
  loginWithEmailPassword,
  registerWithEmailPassword,
  requestPasswordReset,
} from "@/lib/auth/client-auth";
import { isFirebaseClientConfigured } from "@/lib/firebase/client";
import type { PublicRegistrationRole } from "@/lib/auth/roles";
import {
  Alert,
  Button,
  Checkbox,
  FormField,
  Input,
  Modal,
  Select,
  useNotifications,
} from "@/components/ui";

export function AuthFormDemo({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const { locale, t } = useLanguage();
  const { notify } = useNotifications();
  const isRegister = mode === "register";
  const isEs = locale === "es";

  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [rememberMe, setRememberMe] = React.useState(true);
  const [accountType, setAccountType] =
    React.useState<PublicRegistrationRole>("student");
  const [acceptedTerms, setAcceptedTerms] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  // Password recovery modal state
  const [resetOpen, setResetOpen] = React.useState(false);
  const [resetEmail, setResetEmail] = React.useState("");
  const [resetStatus, setResetStatus] = React.useState<string | null>(null);
  const [resetLoading, setResetLoading] = React.useState(false);

  const firebaseReady = isFirebaseClientConfigured();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    if (isRegister) {
      const parsed = registerInputSchema.safeParse({
        fullName,
        email,
        password,
        confirmPassword,
        phone,
        accountType,
        preferredLanguage: locale,
        acceptedTerms,
      });

      if (!parsed.success) {
        const nextErrors: Record<string, string> = {};
        for (const issue of parsed.error.issues) {
          const key = String(issue.path[0] ?? "form");
          nextErrors[key] = issue.message;
        }
        setErrors(nextErrors);
        return;
      }

      setErrors({});
      setSubmitting(true);
      const result = await registerWithEmailPassword({
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        password: parsed.data.password,
        phone: parsed.data.phone ?? undefined,
        accountType: parsed.data.accountType,
        preferredLanguage: locale,
      });
      setSubmitting(false);

      if (!result.ok) {
        setServerError(result.error ?? "Registration failed.");
        return;
      }

      notify({
        tone: "success",
        title: isEs ? "Cuenta creada correctamente" : "Account created",
        message: isEs
          ? "Enviamos un correo de verificación a tu dirección."
          : "A verification email has been sent to your address.",
      });
      router.push(result.redirectTo ?? "/student");
      router.refresh();
      return;
    }

    const parsed = loginInputSchema.safeParse({
      email,
      password,
      rememberMe,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    const result = await loginWithEmailPassword({
      email: parsed.data.email,
      password: parsed.data.password,
      rememberMe: parsed.data.rememberMe,
      locale,
    });
    setSubmitting(false);

    if (!result.ok) {
      setServerError(result.error ?? "Authentication failed.");
      return;
    }

    notify({
      tone: "success",
      title: isEs ? "Sesión iniciada" : "Signed in",
      message: isEs
        ? "Redirigiendo a tu portal autorizado..."
        : "Redirecting to your authorized portal...",
    });
    router.push(result.redirectTo ?? "/student");
    router.refresh();
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = passwordResetInputSchema.safeParse({ email: resetEmail });
    if (!parsed.success) {
      setResetStatus(
        isEs
          ? "Ingresa un correo electrónico válido."
          : "Please enter a valid email address."
      );
      return;
    }
    setResetLoading(true);
    const res = await requestPasswordReset(parsed.data.email, locale);
    setResetLoading(false);
    setResetStatus(res.message);
  };

  return (
    <div className="space-y-5">
      {!firebaseReady && (
        <Alert
          variant="warning"
          title={
            isEs
              ? "Configuración de Firebase Pendiente"
              : "Firebase Configuration Pending"
          }
        >
          {isEs
            ? "Copia .env.example a .env.local con tus credenciales de Firebase o habilita los emuladores locales para activar la autenticación en vivo."
            : "Copy .env.example to .env.local with your Firebase credentials or enable local emulators to activate live authentication."}
        </Alert>
      )}

      {serverError && (
        <Alert variant="error" title={isEs ? "Error de acceso" : "Authentication Error"}>
          {serverError}
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {isRegister && (
          <FormField
            label={isEs ? "Nombre Completo" : "Full Name"}
            htmlFor="auth-name"
            required
            error={errors.fullName}
          >
            <Input
              id="auth-name"
              autoComplete="name"
              placeholder={isEs ? "Tu nombre completo" : "Your full name"}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              hasError={Boolean(errors.fullName)}
            />
          </FormField>
        )}

        <FormField
          label={isEs ? "Correo Electrónico" : "Email Address"}
          htmlFor="auth-email"
          required
          error={errors.email}
        >
          <Input
            id="auth-email"
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            hasError={Boolean(errors.email)}
          />
        </FormField>

        {isRegister && (
          <FormField
            label={isEs ? "Teléfono (opcional)" : "Phone Number (optional)"}
            htmlFor="auth-phone"
          >
            <Input
              id="auth-phone"
              type="tel"
              autoComplete="tel"
              placeholder="(000) 000-0000"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </FormField>
        )}

        <FormField
          label={isEs ? "Contraseña" : "Password"}
          htmlFor="auth-password"
          required
          error={errors.password}
          hint={
            isRegister
              ? isEs
                ? "Mínimo 8 caracteres"
                : "Minimum 8 characters"
              : undefined
          }
        >
          <div className="relative">
            <Input
              id="auth-password"
              type={showPassword ? "text" : "password"}
              autoComplete={isRegister ? "new-password" : "current-password"}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              hasError={Boolean(errors.password)}
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-gray hover:text-charcoal cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </FormField>

        {isRegister && (
          <FormField
            label={isEs ? "Confirmar Contraseña" : "Confirm Password"}
            htmlFor="auth-confirm-password"
            required
            error={errors.confirmPassword}
          >
            <Input
              id="auth-confirm-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              hasError={Boolean(errors.confirmPassword)}
            />
          </FormField>
        )}

        {isRegister ? (
          <>
            <FormField
              label={isEs ? "Tipo de Cuenta" : "Account Type"}
              htmlFor="auth-role"
              hint={
                isEs
                  ? "Las cuentas de docentes y administración son asignadas únicamente por dirección."
                  : "Teacher and administrative roles are provisioned exclusively by administration."
              }
            >
              <Select
                id="auth-role"
                value={accountType}
                onChange={(e) =>
                  setAccountType(e.target.value as PublicRegistrationRole)
                }
                options={[
                  {
                    value: "student",
                    label: isEs ? "Estudiante" : "Student",
                  },
                  {
                    value: "parent",
                    label: isEs ? "Padre / Tutor" : "Parent / Guardian",
                  },
                ]}
              />
            </FormField>

            <div>
              <Checkbox
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                label={
                  isEs
                    ? "Acepto los Términos y Condiciones y la Política de Privacidad."
                    : "I accept the Terms and Conditions and Privacy Policy."
                }
              />
              {errors.acceptedTerms && (
                <p role="alert" className="mt-1 text-xs text-error">
                  {errors.acceptedTerms}
                </p>
              )}
            </div>
          </>
        ) : (
          <div className="flex items-center justify-between gap-2 pt-1">
            <Checkbox
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              label={isEs ? "Mantener sesión iniciada" : "Remember session"}
            />
            <button
              type="button"
              onClick={() => {
                setResetEmail(email);
                setResetStatus(null);
                setResetOpen(true);
              }}
              className="text-xs font-medium text-charcoal underline underline-offset-4 hover:text-gold cursor-pointer"
            >
              {isEs ? "¿Olvidaste tu contraseña?" : "Forgot password?"}
            </button>
          </div>
        )}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          isLoading={submitting}
        >
          {isRegister
            ? isEs
              ? "Crear Cuenta"
              : "Create Account"
            : isEs
            ? "Iniciar Sesión"
            : "Sign In"}
        </Button>
      </form>

      <p className="text-center text-xs text-neutral-gray pt-2 border-t border-border-gray">
        {isRegister ? (
          <>
            {isEs ? "¿Ya tienes una cuenta?" : "Already have an account?"}{" "}
            <Link
              href="/login"
              className="font-semibold text-charcoal underline underline-offset-4 hover:text-gold"
            >
              {t.common.login}
            </Link>
          </>
        ) : (
          <>
            {isEs
              ? "¿Nuevo en RENACER MUSIC ACADEMY?"
              : "New to RENACER MUSIC ACADEMY?"}{" "}
            <Link
              href="/admissions/apply"
              className="font-semibold text-charcoal underline underline-offset-4 hover:text-gold"
            >
              {isEs ? "Postular Ahora" : "Apply Now"}
            </Link>
          </>
        )}
      </p>

      {/* Password Recovery Modal */}
      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title={isEs ? "Recuperar Contraseña" : "Password Recovery"}
        description={
          isEs
            ? "Ingresa tu correo electrónico para recibir un enlace de restablecimiento."
            : "Enter your email address to receive a password reset link."
        }
        size="sm"
      >
        <form onSubmit={handlePasswordReset} className="space-y-4">
          {resetStatus && <Alert variant="info">{resetStatus}</Alert>}
          <FormField
            label={isEs ? "Correo Electrónico" : "Email Address"}
            htmlFor="reset-email"
            required
          >
            <Input
              id="reset-email"
              type="email"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="name@example.com"
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setResetOpen(false)}
            >
              {isEs ? "Cerrar" : "Close"}
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={resetLoading}
            >
              {isEs ? "Enviar Enlace" : "Send Reset Link"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
