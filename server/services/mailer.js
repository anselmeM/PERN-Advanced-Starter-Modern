/*
    Email delivery for verification and password-reset messages.

    Real mail is sent over SMTP with nodemailer when MAIL_HOST is set
    (any SMTP provider works: Resend, SendGrid, Mailgun, a local
    Mailpit, ...). Required environment:

        MAIL_HOST   SMTP server host. Unset means the log stub below.
        MAIL_PORT   SMTP port, default 587.
        MAIL_SECURE "true" for implicit TLS on port 465, default false.
        MAIL_USER   SMTP username; omit for servers without auth.
        MAIL_PASS   SMTP password.
        MAIL_FROM   From address, default no-reply@localhost.

    Without MAIL_HOST the message is printed to the server log with
    the action link, so the verify/reset flows still work in local
    development with Docker Postgres only. Routes call
    sendEmail({ to, subject, text }) either way and never change.
*/

let transporterPromise = null;

function getAppUrl() {
  return (process.env.APP_URL || process.env.FRONTEND_URL || "http://localhost:3001")
    .replace(/\/$/, "");
}

function loadTransporter() {
  if (!transporterPromise) {
    const nodemailer = require("nodemailer");
    const user = process.env.MAIL_USER || "";
    transporterPromise = Promise.resolve(nodemailer.createTransport({
      host: process.env.MAIL_HOST,
      port: Number.parseInt(process.env.MAIL_PORT || "587", 10),
      secure: process.env.MAIL_SECURE === "true",
      auth: user ? { user, pass: process.env.MAIL_PASS || "" } : undefined
    }));
  }
  return transporterPromise;
}

async function sendEmail({ to, subject, text }) {
  const from = process.env.MAIL_FROM || "no-reply@localhost";

  if (!process.env.MAIL_HOST) {
    console.log(`[mail:stub] from=${from} to=${to} subject="${subject}"`);
    console.log(text);
    return { delivered: false, stub: true };
  }

  const transporter = await loadTransporter();
  const info = await transporter.sendMail({ from, to, subject, text });
  return { delivered: true, stub: false, messageId: info.messageId };
}

module.exports = { sendEmail, getAppUrl };
