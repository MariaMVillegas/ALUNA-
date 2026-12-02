import nodemailer from "nodemailer";
import { AppError } from "../domain/errors.js";
export function requireMail() {
  if (!process.env.SMTP_HOST)
    throw new AppError(
      503,
      "La recuperación por correo aún no está configurada. Contacta al administrador.",
    );
}
export async function sendReset(email, token) {
  requireMail();
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_PORT === "465",
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
      : undefined,
  });
  await transport.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: "Restablecer acceso a ALUNA",
    text: `Abre ${process.env.FRONTEND_URL}/?reset=${token}\nEl enlace vence en 30 minutos. Si no lo solicitaste, ignóralo.`,
  });
}
