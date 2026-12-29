import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sendEmailViaProvider } from "@/lib/communications/providers";

const contactSchema = z.object({
  name: z.string().trim().min(2, "Ingresa tu nombre completo.").max(120),
  email: z.string().trim().email("Ingresa un correo electrónico válido.").max(160),
  phone: z.string().trim().max(40).optional().default(""),
  topic: z.string().trim().min(1).max(80).default("general"),
  message: z.string().trim().min(10, "Escribe un mensaje de al menos 10 caracteres.").max(3000),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Datos inválidos" },
        { status: 400 }
      );
    }

    const { name, email, phone, topic, message } = parsed.data;
    const inbox = process.env.GMAIL_SMTP_USER || "renacermusic.ec@gmail.com";

    const textBody = [
      `Nueva consulta recibida desde Renacer Music Academy:`,
      ``,
      `Nombre: ${name}`,
      `Correo: ${email}`,
      `Teléfono: ${phone || "No especificado"}`,
      `Tema: ${topic}`,
      ``,
      `Mensaje:`,
      message,
    ].join("\n");

    const escapeHtml = (s: string) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

    const htmlBody = `<div style="font-family:sans-serif;line-height:1.6;color:#111">
      <h2 style="margin:0 0 12px">Nueva consulta web — Renacer Music Academy</h2>
      <p><strong>Nombre:</strong> ${escapeHtml(name)}<br/>
      <strong>Correo:</strong> ${escapeHtml(email)}<br/>
      <strong>Teléfono:</strong> ${escapeHtml(phone || "No especificado")}<br/>
      <strong>Tema:</strong> ${escapeHtml(topic)}</p>
      <p style="white-space:pre-wrap;border-left:3px solid #E50914;padding-left:12px">${escapeHtml(message)}</p>
    </div>`;

    const result = await sendEmailViaProvider({
      to: inbox,
      subject: `[Contacto Web] ${topic} — ${name}`,
      textBody,
      htmlBody,
      idempotencyKey: `contact-${Date.now()}-${email}`,
    });

    if (!result.accepted) {
      return NextResponse.json(
        { error: result.error ?? "No se pudo enviar el mensaje en este momento." },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "No se pudo procesar tu consulta. Intenta nuevamente." },
      { status: 500 }
    );
  }
}
