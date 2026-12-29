"use client";

import Link from "next/link";
import { useLanguage } from "@/i18n/LanguageContext";
import { BRAND } from "@/config/brand";
import { Card, PageHeader } from "@/components/ui";

export type LegalDocKey = "privacy" | "terms" | "accessibility";

interface LegalSection {
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

interface LegalContent {
  eyebrow: string;
  title: string;
  subtitle: string;
  updated: string;
  sections: LegalSection[];
}

const LEGAL_CONTENT: Record<LegalDocKey, { es: LegalContent; en: LegalContent }> = {
  privacy: {
    es: {
      eyebrow: "Documento Legal",
      title: "Política de Privacidad",
      subtitle:
        "Cómo RENACER MUSIC ACADEMY protege los datos personales, académicos y financieros de estudiantes, familias y docentes.",
      updated: "Última actualización: Diciembre 2026",
      sections: [
        {
          title: "1. Responsable del Tratamiento",
          paragraphs: [
            "RENACER MUSIC ACADEMY es una academia privada independiente de educación musical con sede presencial en Iglesia Nuevo Nacimiento 'New Birth', 316 Totowa Ave, Paterson, NJ 07502-2138, Estados Unidos, y modalidad online mediante Renacer Music Campus.",
            `Para consultas relacionadas con privacidad o ejercicio de derechos, puedes escribir a ${BRAND.placeholders.email}.`,
          ],
        },
        {
          title: "2. Información que Recopilamos",
          paragraphs: [
            "Recopilamos únicamente la información necesaria para evaluar solicitudes de admisión, administrar la inscripción, impartir clases presenciales u online y gestionar la facturación académica:",
          ],
          bullets: [
            "Datos de identificación y contacto: nombre legal completo, fecha de nacimiento, correo electrónico, teléfono y país/dirección.",
            "Datos de padres o tutores legales cuando el postulante es menor de edad (incluyendo consentimiento verificable del tutor).",
            "Información académica: programa seleccionado, nivel, asistencia, evaluaciones, calificaciones, certificados y grabaciones de práctica subidas a Renacer Music Campus.",
            "Información de facturación: estado de pagos, facturas y comprobantes. Los datos de tarjetas de crédito o débito son procesados exclusivamente por Stripe; Renacer Music Academy nunca almacena números completos de tarjeta ni códigos CVV.",
          ],
        },
        {
          title: "3. Protección de Menores (Cumplimiento COPPA)",
          paragraphs: [
            "Atendemos estudiantes niños y adolescentes en Music Kids y programas juveniles. Para cualquier estudiante menor de 13 años (y menores de 18 años en general), exigimos los datos y consentimiento explícito del padre, madre o tutor legal durante la postulación.",
            "Los padres o tutores pueden solicitar en cualquier momento la revisión, actualización o eliminación de la información personal de sus hijos escribiendo a nuestra oficina académica.",
          ],
        },
        {
          title: "4. Grabaciones de Audio, Video y Recursos Educativos",
          paragraphs: [
            "Las grabaciones prácticas de instrumento, canto o producción musical que el estudiante sube al portal se almacenan de forma privada y cifrada, y solo son accesibles para el propio estudiante, sus docentes asignados, su tutor autorizado y la dirección académica.",
            "No publicamos fotografías, videos ni grabaciones de estudiantes en redes sociales o material promocional sin autorización expresa por escrito del estudiante o su tutor legal.",
          ],
        },
        {
          title: "5. Uso y No Venta de Datos",
          paragraphs: [
            "Utilizamos tu información exclusivamente para operar las clases, enviar notificaciones académicas y de pago, emitir certificados verificables y brindar soporte estudiantil. Nunca vendemos, alquilamos ni comercializamos datos personales a terceros.",
          ],
        },
        {
          title: "6. Seguridad y Conservación",
          paragraphs: [
            "Protegemos las cuentas mediante autenticación segura, control de acceso por roles (RBAC), sesiones cifradas HTTP-only y almacenamiento privado restringido. Conservamos los registros académicos mientras el estudiante permanezca activo y por el plazo necesario para respaldar historiales y verificación de certificados emitidos.",
          ],
        },
      ],
    },
    en: {
      eyebrow: "Legal Document",
      title: "Privacy Policy",
      subtitle:
        "How RENACER MUSIC ACADEMY protects personal, academic, and billing information for students, families, and faculty.",
      updated: "Last updated: December 2026",
      sections: [
        {
          title: "1. Data Controller",
          paragraphs: [
            "RENACER MUSIC ACADEMY is an independent private music academy operating in-person at Iglesia Nuevo Nacimiento 'New Birth', 316 Totowa Ave, Paterson, NJ 07502-2138, United States, and online via Renacer Music Campus.",
            `For privacy questions or data requests, contact ${BRAND.placeholders.email}.`,
          ],
        },
        {
          title: "2. Information We Collect",
          paragraphs: [
            "We collect only the information needed to process admissions, deliver in-person and online music instruction, track academic progress, and manage tuition billing:",
          ],
          bullets: [
            "Identity and contact details: full legal name, date of birth, email address, phone number, and mailing address.",
            "Parent or legal guardian details and verifiable consent for minor applicants.",
            "Academic records: selected program, level, attendance, assessments, grades, certificates, and practice recordings submitted in Renacer Music Campus.",
            "Billing metadata: invoice status and payment receipts. Credit/debit card details are processed exclusively by Stripe; Renacer Music Academy never stores card numbers or CVV codes.",
          ],
        },
        {
          title: "3. Children's Privacy (COPPA Compliance)",
          paragraphs: [
            "We serve children and youth in Music Kids and instrumental/vocal tracks. For students under 13 (and all minor applicants), verifiable parent or legal guardian consent is required during admissions.",
            "Parents or legal guardians may review, update, or request deletion of their child's personal data at any time by contacting our academic office.",
          ],
        },
        {
          title: "4. Student Practice Recordings & Media Privacy",
          paragraphs: [
            "Audio and video practice submissions uploaded to Renacer Music Campus are stored privately and restricted strictly to the student, assigned faculty, authorized guardians, and academic leadership.",
            "We never publish student photos, videos, or recordings on social media or marketing channels without prior written consent from the student or legal guardian.",
          ],
        },
        {
          title: "5. No Sale of Personal Information",
          paragraphs: [
            "We use personal information strictly to provide music education, send institutional notifications, verify credentials, and process tuition. We never sell or rent personal data to third parties.",
          ],
        },
        {
          title: "6. Security & Retention",
          paragraphs: [
            "Platform accounts are protected with role-based access control (RBAC), encrypted HTTP-only sessions, and private server-authorized storage. Academic records are retained while enrolled and as required to support transcripts and certificate verification.",
          ],
        },
      ],
    },
  },
  terms: {
    es: {
      eyebrow: "Documento Legal",
      title: "Términos y Condiciones",
      subtitle:
        "Normas académicas, matrícula, asistencia, uso de instalaciones y condiciones del servicio de RENACER MUSIC ACADEMY.",
      updated: "Última actualización: Diciembre 2026",
      sections: [
        {
          title: "1. Admisión e Inscripción",
          paragraphs: [
            "El envío de una solicitud de admisión no constituye matrícula automática. Una vez revisada y aprobada la solicitud por nuestra dirección, el estudiante (o su padre/tutor en el caso de menores) recibe el enlace oficial de pago para completar la matrícula anual ($50) y la primera mensualidad correspondiente al programa elegido ($75 Music Kids; $100 Canto y Formación Vocal, Instrumento o Producción Musical).",
            "La cuenta personal de acceso al portal estudiantil se activa automáticamente una vez confirmado el pago.",
          ],
        },
        {
          title: "2. Mensualidades, Pagos y Retiros",
          paragraphs: [
            "Las mensualidades se facturan de manera periódica según el programa matriculado mediante Stripe o transferencia verificada por Zelle.",
          ],
          bullets: [
            "La matrícula anual ($50) cubre el registro administrativo y apertura de expediente y no es reembolsable una vez iniciadas las clases.",
            "Para cancelar o pausar la inscripción antes del siguiente ciclo mensual, el estudiante o tutor debe notificar por escrito con al menos 15 días de anticipación antes de la siguiente fecha de cobro.",
            "Los saldos vencidos no alteran ni borran calificaciones académicas ya publicadas, aunque la administración podrá suspender temporalmente nuevas reservas de clase hasta regularizar el pago.",
          ],
        },
        {
          title: "3. Asistencia, Cancelaciones y Clases de Recuperación",
          paragraphs: [
            "La constancia es esencial en la formación musical:",
          ],
          bullets: [
            "Para solicitar reprogramación o clase de recuperación, el estudiante o tutor debe avisar con al menos 24 horas de anticipación.",
            "Las ausencias sin aviso previo no generan reembolso ni garantía automática de reposición.",
            "Si una clase es cancelada por el docente o por la academia, se garantizará su reprogramación sin costo adicional.",
          ],
        },
        {
          title: "4. Convivencia y Uso de Instalaciones (Paterson, NJ)",
          paragraphs: [
            "Las clases presenciales se imparten en la sede de Iglesia Nuevo Nacimiento 'New Birth' (316 Totowa Ave, Paterson, NJ 07502-2138). Todos los estudiantes, padres y visitantes deben mantener una conducta respetuosa, puntualidad y cuidado responsable de instrumentos, consolas digitales, micrófonos y mobiliario.",
            "Los padres o tutores son responsables de la entrega y recogida puntual de estudiantes menores de edad.",
          ],
        },
        {
          title: "5. Propiedad Intelectual de Renacer Music Campus",
          paragraphs: [
            "Las partituras, pistas de acompañamiento (backing tracks), guías PDF, grabaciones de clase y materiales digitales publicados en Renacer Music Campus son exclusivamente para el estudio personal del estudiante inscrito. Queda prohibida su redistribución comercial o publicación sin autorización escrita de la academia.",
          ],
        },
        {
          title: "6. Naturaleza de los Certificados Institucionales",
          paragraphs: [
            "RENACER MUSIC ACADEMY es una academia privada independiente de educación musical. Los certificados de nivel, diplomas de graduación de programa y constancias de cursos digitales son credenciales institucionales propias emitidas por nuestra academia y no representan títulos universitarios ni acreditación estatal superior.",
          ],
        },
        {
          title: "7. Ley Aplicable y Contacto",
          paragraphs: [
            "Estos términos se rigen por las leyes del Estado de New Jersey, Estados Unidos. Para cualquier aclaración o notificación oficial, escribe a " +
              BRAND.placeholders.email +
              ".",
          ],
        },
      ],
    },
    en: {
      eyebrow: "Legal Document",
      title: "Terms & Conditions",
      subtitle:
        "Academic policies, tuition, attendance, facility conduct, and service terms for RENACER MUSIC ACADEMY.",
      updated: "Last updated: December 2026",
      sections: [
        {
          title: "1. Admissions & Enrollment",
          paragraphs: [
            "Submitting an admissions application does not constitute automatic enrollment. Upon administrative approval, the applicant (or legal guardian for minors) receives an official payment link for the annual enrollment fee ($50) and first month's tuition ($75 Music Kids; $100 Singing & Vocal Training, Instrument, or Music Production).",
            "Student portal credentials are activated automatically once payment is confirmed.",
          ],
        },
        {
          title: "2. Tuition, Billing & Withdrawals",
          paragraphs: [
            "Monthly tuition is billed per the enrolled program via Stripe or verified Zelle transfer.",
          ],
          bullets: [
            "The annual enrollment fee ($50) covers academic registration and onboarding and is non-refundable once instruction begins.",
            "To withdraw or pause enrollment before the next billing cycle, written notice must be submitted at least 15 days prior to the next billing date.",
            "Outstanding balances never alter published academic grades, though administration may temporarily pause new class bookings until accounts are brought current.",
          ],
        },
        {
          title: "3. Attendance, Cancellations & Make-Up Classes",
          paragraphs: [
            "Consistent weekly practice and attendance are central to musical growth:",
          ],
          bullets: [
            "Excused absence notice must be provided at least 24 hours in advance to qualify for a make-up session.",
            "No-shows or late cancellations are not refundable and do not guarantee automatic rescheduling.",
            "Any session cancelled by faculty or the academy will be rescheduled at no additional charge.",
          ],
        },
        {
          title: "4. Code of Conduct & Campus Facilities (Paterson, NJ)",
          paragraphs: [
            "In-person instruction takes place at Iglesia Nuevo Nacimiento 'New Birth' (316 Totowa Ave, Paterson, NJ 07502-2138). Students, families, and guests must uphold respectful conduct, punctuality, and proper care of instruments, digital consoles, microphones, and studio equipment.",
            "Parents or guardians are responsible for timely drop-off and pick-up of minor students.",
          ],
        },
        {
          title: "5. Intellectual Property (Renacer Music Campus)",
          paragraphs: [
            "Sheet music, backing tracks, study guides, recorded lessons, and digital materials in Renacer Music Campus are provided solely for personal educational use by enrolled students and may not be redistributed or resold without written permission.",
          ],
        },
        {
          title: "6. Institutional Certificates Notice",
          paragraphs: [
            "RENACER MUSIC ACADEMY is an independent private music academy. Level certificates, program graduation diplomas, and digital course certificates are institutional credentials issued by Renacer Music Academy and do not represent accredited university degrees.",
          ],
        },
        {
          title: "7. Governing Law & Contact",
          paragraphs: [
            `These terms are governed by the laws of the State of New Jersey, United States. Official notices and inquiries may be sent to ${BRAND.placeholders.email}.`,
          ],
        },
      ],
    },
  },
  accessibility: {
    es: {
      eyebrow: "Compromiso Institucional",
      title: "Declaración de Accesibilidad",
      subtitle:
        "Nuestro compromiso para que la educación musical presencial y digital de RENACER MUSIC ACADEMY sea accesible para todas las personas.",
      updated: "Última actualización: Diciembre 2026",
      sections: [
        {
          title: "1. Compromiso con la Accesibilidad",
          paragraphs: [
            "En RENACER MUSIC ACADEMY creemos que la formación musical debe ser acogedora e inclusiva para niños, adolescentes y adultos. Trabajamos continuamente para que nuestro sitio web y Renacer Music Campus sigan las Pautas de Accesibilidad para el Contenido Web (WCAG) 2.1 Nivel AA.",
          ],
        },
        {
          title: "2. Medidas de Accesibilidad Digital",
          paragraphs: [
            "Nuestra plataforma incorpora prácticas diseñadas para facilitar el aprendizaje musical a estudiantes con distintas necesidades:",
          ],
          bullets: [
            "Alto contraste tipográfico y jerarquía visual clara en fondos oscuros y claros.",
            "Navegación completa por teclado y etiquetas semánticas compatibles con lectores de pantalla.",
            "Reproductor musical especializado con control de velocidad (0.5x a 2.0x), repetición de secciones A-B y control independiente de volumen para facilitar el estudio paso a paso.",
            "Soporte completo en español e inglés en toda la experiencia pública y académica.",
          ],
        },
        {
          title: "3. Adaptaciones Académicas y Presenciales",
          paragraphs: [
            "Si un estudiante requiere adaptaciones pedagógicas, ritmo personalizado, material ampliado o asistencia de acceso en nuestra sede presencial en 316 Totowa Ave, Paterson, NJ 07502-2138, nuestro equipo docente trabajará junto a la familia para brindar el apoyo adecuado.",
          ],
        },
        {
          title: "4. Reportar una Barrera o Solicitar Asistencia",
          paragraphs: [
            `Si encuentras alguna dificultad técnica o deseas solicitar una adaptación específica, contáctanos directamente en ${BRAND.placeholders.email} indicando el detalle de tu solicitud. Responderemos con prioridad.`,
          ],
        },
      ],
    },
    en: {
      eyebrow: "Institutional Commitment",
      title: "Accessibility Statement",
      subtitle:
        "Our commitment to making both in-person and digital music education at RENACER MUSIC ACADEMY accessible to everyone.",
      updated: "Last updated: December 2026",
      sections: [
        {
          title: "1. Our Commitment",
          paragraphs: [
            "At RENACER MUSIC ACADEMY, we believe music education should be welcoming and inclusive for children, teenagers, and adults. We strive to align our public website and Renacer Music Campus with the Web Content Accessibility Guidelines (WCAG) 2.1 Level AA.",
          ],
        },
        {
          title: "2. Digital Accessibility Measures",
          paragraphs: [
            "Our learning platform incorporates features that support diverse learners:",
          ],
          bullets: [
            "High-contrast typography and clear visual hierarchy across light and dark layouts.",
            "Keyboard-accessible navigation and semantic landmarks for screen readers.",
            "Specialized music player with adjustable playback speed (0.5x–2.0x), A-B section looping, and independent volume controls for self-paced study.",
            "Full Spanish and English language support across public and student portals.",
          ],
        },
        {
          title: "3. Academic & In-Person Accommodations",
          paragraphs: [
            "If a student needs instructional accommodations, enlarged notation, customized pacing, or physical access assistance at our Paterson, NJ campus (316 Totowa Ave, Paterson, NJ 07502-2138), our faculty will partner with the student or family to provide appropriate support.",
          ],
        },
        {
          title: "4. Feedback & Assistance",
          paragraphs: [
            `If you encounter an accessibility barrier or would like to request an accommodation, please contact us at ${BRAND.placeholders.email}. We prioritize accessibility requests promptly.`,
          ],
        },
      ],
    },
  },
};

export function LegalPageView({ docKey }: { docKey: LegalDocKey }) {
  const { locale, t } = useLanguage();
  const doc = LEGAL_CONTENT[docKey][locale];

  return (
    <div>
      <PageHeader
        eyebrow={doc.eyebrow}
        title={doc.title}
        description={doc.subtitle}
        breadcrumbs={[
          { label: t.common.home, href: "/" },
          { label: doc.title },
        ]}
      />

      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border-gray pb-4 text-xs text-neutral-gray">
          <span>{doc.updated}</span>
          <span>RENACER MUSIC ACADEMY · Paterson, NJ</span>
        </div>

        <Card padding="lg" className="space-y-8">
          {doc.sections.map((sec) => (
            <div key={sec.title} className="space-y-3">
              <h2 className="font-sans text-lg font-bold tracking-tight text-charcoal">
                {sec.title}
              </h2>
              {sec.paragraphs.map((p, idx) => (
                <p key={idx} className="text-sm leading-relaxed text-charcoal/85">
                  {p}
                </p>
              ))}
              {sec.bullets && (
                <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-charcoal/85">
                  {sec.bullets.map((b, idx) => (
                    <li key={idx}>{b}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}

          <div className="border-t border-border-gray pt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-gray">
            <span>{BRAND.placeholders.address}</span>
            <Link
              href="/contact"
              className="font-semibold uppercase tracking-[0.14em] text-[#E50914] hover:underline"
            >
              {t.common.contact}
            </Link>
          </div>
        </Card>
      </section>
    </div>
  );
}
