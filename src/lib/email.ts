import nodemailer, { type Transporter } from "nodemailer";
import type { Locale } from "@/i18n/config";
import { SITE_URL } from "@/lib/site";

/**
 * Transactional email via Nodemailer.
 *
 * - If SMTP_HOST is configured, real SMTP delivery is used.
 * - Otherwise a JSON transport renders the message and logs it
 *   ("dev-log" channel) so local development works without credentials.
 *   Messages are NEVER silently dropped in that mode: callers learn the
 *   channel from the return value and can surface/audit it.
 *
 * Env: SMTP_HOST, SMTP_PORT (587), SMTP_SECURE (true/false), SMTP_USER,
 * SMTP_PASS, EMAIL_FROM.
 */

export interface SendApplicationConfirmationInput {
  to: string;
  lang: Locale;
  guardianName: string;
  studentName: string;
  applicationNumber: string;
  gradeName: string;
  academicYearName: string;
}

export interface EmailResult {
  delivered: boolean;
  channel: "smtp" | "dev-log";
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

let transporter: Transporter | undefined;
let transporterChannel: "smtp" | "dev-log" | undefined;

function getTransporter(): { transporter: Transporter; channel: "smtp" | "dev-log" } {
  if (transporter && transporterChannel) return { transporter, channel: transporterChannel };

  const host = process.env.SMTP_HOST?.trim();
  if (host) {
    transporterChannel = "smtp";
    transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT ?? "587"),
      secure: process.env.SMTP_SECURE === "true",
      auth:
        process.env.SMTP_USER && process.env.SMTP_PASS
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          : undefined,
    });
  } else {
    transporterChannel = "dev-log";
    transporter = nodemailer.createTransport({ jsonTransport: true });
  }
  return { transporter, channel: transporterChannel };
}

export async function sendApplicationConfirmation(
  input: SendApplicationConfirmationInput,
): Promise<EmailResult> {
  const { transporter: tx, channel } = getTransporter();
  const from = process.env.EMAIL_FROM ?? "Al-Noor Modern School <noreply@alnoor.edu.eg>";
  const trackingUrl = `${SITE_URL}/${input.lang}/track`;
  const isArabic = input.lang === "ar";

  const subject = isArabic
    ? `تم استلام طلب القبول ${input.applicationNumber} — مدرسة النور الحديثة`
    : `Application ${input.applicationNumber} received — Al-Noor Modern School`;

  const bodyLines = isArabic
    ? [
        `أهلًا ${input.guardianName}،`,
        ``,
        `تم استلام طلب قبول الطالب/الطالبة ${input.studentName} للصف ${input.gradeName} للعام الدراسي ${input.academicYearName}.`,
        `رقم الطلب: ${input.applicationNumber}`,
        ``,
        `يمكنكم متابعة حالة الطلب في أي وقت باستخدام رقم الطلب ورقم هاتف ولي الأمر: ${trackingUrl}`,
        `سيتواصل معكم مكتب القبول خلال يومي عمل لترتيب التقييم وزيارة المدرسة.`,
        ``,
        `مدرسة النور الحديثة — مدينة نصر، القاهرة`,
      ]
    : [
        `Hello ${input.guardianName},`,
        ``,
        `We have received the admission application for ${input.studentName} (${input.gradeName}, academic year ${input.academicYearName}).`,
        `Application number: ${input.applicationNumber}`,
        ``,
        `You can track the application status anytime with your application number and guardian phone: ${trackingUrl}`,
        `Our admissions office will contact you within two working days to arrange assessment and a school visit.`,
        ``,
        `Al-Noor Modern School — Nasr City, Cairo`,
      ];

  const text = bodyLines.join("\n");
  const html = `
    <div dir="${isArabic ? "rtl" : "ltr"}" style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1c1917">
      <h1 style="color:#0f766e;font-size:22px">${escapeHtml(subject)}</h1>
      ${bodyLines
        .map((line) =>
          line === ""
            ? ""
            : line.startsWith("http") || line.includes(trackingUrl)
              ? `<p style="line-height:1.7"><a href="${trackingUrl}" style="color:#0f766e;font-weight:bold">${escapeHtml(line)}</a></p>`
              : `<p style="line-height:1.7">${escapeHtml(line)}</p>`,
        )
        .join("")}
      <p style="line-height:1.7"><a href="${trackingUrl}">Al-Noor Modern School</a></p>
    </div>`;

  const info = await tx.sendMail({ from, to: input.to, subject, text, html });

  if (channel === "dev-log") {
    // No SMTP configured: surface the rendered message in server logs only.
    console.info(`[email:dev-log] to=${input.to} subject="${subject}" application=${input.applicationNumber}`);
    void info;
  }

  return { delivered: true, channel };
}
