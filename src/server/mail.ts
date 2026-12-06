/**
 * Outgoing mail through the hosting's SMTP mailbox. Credentials live only in environment
 * variables (SMTP_*), never in the database or in anything sent to the browser.
 */
import nodemailer from 'nodemailer';
import './db'; // makes sure .env is loaded when the variables are not in the environment

const env = () => ({
  host: process.env.SMTP_HOST ?? '',
  port: Number(process.env.SMTP_PORT) || 465,
  user: process.env.SMTP_USER ?? '',
  pass: process.env.SMTP_PASS ?? '',
  from: process.env.MAIL_FROM || process.env.SMTP_USER || '',
});

/** True when the server knows how to send mail. Without it the booking form stays in demo mode. */
export const mailReady = () => Boolean(env().host && env().from);
export const mailSender = () => env().from;

export async function sendMail(message: { to: string[]; subject: string; text: string; html?: string }) {
  const { host, port, user, pass, from } = env();
  const transport = nodemailer.createTransport({
    host, port,
    secure: port === 465,
    auth: user ? { user, pass } : undefined,
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
  });
  try {
    await transport.sendMail({ from: { name: 'Сайт ХІЛІНГ', address: from }, ...message });
  } finally {
    transport.close();
  }
}

/** Short technical reason for the journal — never includes the message itself. */
export function mailError(e: unknown) {
  const err = e as { code?: string; responseCode?: number; message?: string };
  return ['SMTP', err.code, err.responseCode, (err.message ?? '').split('\n')[0]].filter(Boolean).join(' ').slice(0, 250);
}
