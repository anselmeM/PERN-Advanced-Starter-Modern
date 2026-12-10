/*
    Email stub for the starter kit.

    There is intentionally no SMTP dependency. In development and test
    the message is printed to the server log with the action link, so
    the verify/reset flows work end to end with Docker Postgres only.

    To send real mail later, replace the body of sendEmail with your
    provider (for example nodemailer + SMTP, or Resend/SendGrid HTTP
    APIs). Routes already call sendEmail({ to, subject, text }), so
    nothing else needs to change.
*/

function getAppUrl() {
  return (process.env.APP_URL || process.env.FRONTEND_URL || "http://localhost:3001")
    .replace(/\/$/, "");
}

async function sendEmail({ to, subject, text }) {
  const from = process.env.MAIL_FROM || "no-reply@localhost";
  console.log(`[mail:stub] from=${from} to=${to} subject="${subject}"`);
  console.log(text);
  return { delivered: false, stub: true };
}

module.exports = { sendEmail, getAppUrl };
