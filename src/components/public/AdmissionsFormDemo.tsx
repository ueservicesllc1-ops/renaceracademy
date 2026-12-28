"use client";

import * as React from "react";
import { useLanguage } from "@/i18n/LanguageContext";
import { getAllLocalizedPrograms } from "@/i18n/programs-content";
import {
  Alert,
  Button,
  Checkbox,
  FormField,
  Input,
  Modal,
  RadioGroup,
  Select,
  Textarea,
  useNotifications,
} from "@/components/ui";

export function AdmissionsFormDemo() {
  const { locale, t } = useLanguage();
  const programs = getAllLocalizedPrograms(locale);
  const { notify } = useNotifications();

  const [fullName, setFullName] = React.useState("");
  const [guardianName, setGuardianName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [ageGroup, setAgeGroup] = React.useState("adult");
  const [program, setProgram] = React.useState("");
  const [modality, setModality] = React.useState("in-person");
  const [instructionLang, setInstructionLang] = React.useState(locale);
  const [experience, setExperience] = React.useState("");
  const [consent, setConsent] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [showPendingModal, setShowPendingModal] = React.useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    const isEs = locale === "es";

    if (!fullName.trim()) {
      nextErrors.fullName = isEs
        ? "El nombre completo del estudiante es obligatorio."
        : "Student full name is required.";
    }
    if (!email.trim() || !email.includes("@")) {
      nextErrors.email = isEs
        ? "Ingresa un correo electrónico válido."
        : "Please enter a valid email address.";
    }
    if (!program) {
      nextErrors.program = isEs
        ? "Selecciona uno de los seis programas académicos."
        : "Please select one of the six academic programs.";
    }
    if (!consent) {
      nextErrors.consent = isEs
        ? "Debes confirmar que este formulario es una demostración."
        : "Please confirm that you understand this form is a demonstration.";
    }

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      notify({
        tone: "warning",
        title: isEs ? "Validación incompleta" : "Form validation check",
        message: t.admissions.validationErrorToast,
      });
      return;
    }

    setShowPendingModal(true);
  };

  return (
    <>
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Alert variant="gold" title={t.admissions.formDemoTitle}>
          {t.admissions.formDemoBody}
        </Alert>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <FormField
            label={t.admissions.fields.applicantName}
            htmlFor="adm-name"
            required
            error={errors.fullName}
          >
            <Input
              id="adm-name"
              placeholder={locale === "es" ? "Ej. Sofía Morales" : "e.g., Jordan Rivera"}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              hasError={Boolean(errors.fullName)}
            />
          </FormField>

          <FormField
            label={t.admissions.fields.guardianName}
            htmlFor="adm-guardian"
          >
            <Input
              id="adm-guardian"
              placeholder={locale === "es" ? "Opcional para adultos" : "Optional for adults"}
              value={guardianName}
              onChange={(e) => setGuardianName(e.target.value)}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <FormField
            label={t.admissions.fields.email}
            htmlFor="adm-email"
            required
            error={errors.email}
          >
            <Input
              id="adm-email"
              type="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              hasError={Boolean(errors.email)}
            />
          </FormField>

          <FormField label={t.admissions.fields.phone} htmlFor="adm-phone">
            <Input
              id="adm-phone"
              type="tel"
              placeholder="(000) 000-0000"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <FormField
            label={t.admissions.fields.program}
            htmlFor="adm-program"
            required
            error={errors.program}
          >
            <Select
              id="adm-program"
              value={program}
              onChange={(e) => setProgram(e.target.value)}
              placeholder={
                locale === "es"
                  ? "Selecciona una especialidad oficial"
                  : "Select one of the six official programs"
              }
              hasError={Boolean(errors.program)}
              options={programs.map((p) => ({
                value: p.slug,
                label: p.name,
              }))}
            />
          </FormField>

          <FormField label={t.admissions.fields.ageGroup} htmlFor="adm-age">
            <Select
              id="adm-age"
              value={ageGroup}
              onChange={(e) => setAgeGroup(e.target.value)}
              options={[
                { value: "child", label: locale === "es" ? "Niño / Niña" : "Child" },
                { value: "teen", label: locale === "es" ? "Adolescente" : "Teenager" },
                { value: "adult", label: locale === "es" ? "Adulto" : "Adult" },
              ]}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <FormField label={t.admissions.fields.modality} required>
            <RadioGroup
              name="modality"
              value={modality}
              onChange={setModality}
              orientation="horizontal"
              options={[
                {
                  value: "in-person",
                  label: t.common.inPerson,
                  description: "New Jersey",
                },
                {
                  value: "online",
                  label: t.common.online,
                  description: "RENACER MUSIC CAMPUS",
                },
              ]}
            />
          </FormField>

          <FormField label={t.admissions.fields.language} htmlFor="adm-lang">
            <Select
              id="adm-lang"
              value={instructionLang}
              onChange={(e) => setInstructionLang(e.target.value as "es" | "en")}
              options={[
                { value: "es", label: "Español" },
                { value: "en", label: "English" },
              ]}
            />
          </FormField>
        </div>

        <FormField label={t.admissions.fields.experience} htmlFor="adm-experience">
          <Textarea
            id="adm-experience"
            rows={4}
            placeholder={
              locale === "es"
                ? "Cuéntanos tu experiencia previa, edad o metas musicales..."
                : "Share your prior musical experience and learning goals..."
            }
            value={experience}
            onChange={(e) => setExperience(e.target.value)}
          />
        </FormField>

        <div>
          <Checkbox
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            label={t.admissions.fields.consent}
          />
          {errors.consent && (
            <p role="alert" className="mt-1.5 text-xs text-error">
              {errors.consent}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button type="submit" variant="primary" size="lg">
            {t.admissions.submitBtn}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={() => {
              setFullName("");
              setGuardianName("");
              setEmail("");
              setPhone("");
              setProgram("");
              setExperience("");
              setConsent(false);
              setErrors({});
            }}
          >
            {t.admissions.resetBtn}
          </Button>
        </div>
      </form>

      <Modal
        open={showPendingModal}
        onClose={() => setShowPendingModal(false)}
        title={t.admissions.modalTitle}
        footer={
          <Button
            variant="primary"
            size="sm"
            onClick={() => setShowPendingModal(false)}
          >
            OK
          </Button>
        }
      >
        <p className="leading-relaxed text-neutral-gray">
          {t.admissions.modalBody}
        </p>
      </Modal>
    </>
  );
}
