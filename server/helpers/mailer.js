const nodemailer = require("nodemailer");

// দোকানের Gmail দিয়ে email পাঠানো (SMTP_USER আর SMTP_PASS: Gmail-এর App Password, .env / Vercel-এ)
const SMTP_USER = String(process.env.SMTP_USER || "").trim();
// App Password Google ৪ অক্ষর করে ফাঁকা দিয়ে দেখায়; ফাঁকা থাকলেও চলে
const SMTP_PASS = String(process.env.SMTP_PASS || "").replace(/\s/g, "");

let transporter = null;
const getTransporter = () => {
  if (!SMTP_USER || !SMTP_PASS) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
  }
  return transporter;
};

const isMailConfigured = () => Boolean(SMTP_USER && SMTP_PASS);

// ক্রেতার inbox-এ প্রেরকের নাম "UltraGadgets"
const sendMail = async ({ to, subject, html, text }) => {
  const mailer = getTransporter();
  if (!mailer) throw new Error("Email is not configured (SMTP_USER/SMTP_PASS)");
  return mailer.sendMail({
    from: { name: "UltraGadgets", address: SMTP_USER },
    to,
    subject,
    html,
    text,
  });
};

const escapeHtml = (value) =>
  String(value || "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

// সব email-এর একই চেহারা: উপরে সবুজ "UltraGadgets", নিচে লেখা আর একটা বোতাম
// (email app-এ যেন ঠিক দেখায় তাই সব style inline)
const emailLayout = ({ greetingName, paragraphs, button, notes, footer }) => {
  const p = (text, style) =>
    `<p style="margin:0 0 14px;${style || "font-size:15px;line-height:1.5;"}">${text}</p>`;
  return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f4f6;padding:32px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;background:#ffffff;border-radius:12px;overflow:hidden;">
          <tr><td style="background:#00684a;padding:20px 28px;color:#ffffff;font-size:20px;font-weight:bold;">UltraGadgets</td></tr>
          <tr><td style="padding:28px;">
            ${p(`Hi ${escapeHtml(greetingName || "there")},`, "font-size:16px;")}
            ${paragraphs.map((text) => p(text)).join("\n            ")}
            <p style="margin:8px 0 22px;"><a href="${escapeHtml(button.link)}" style="display:inline-block;background:#00684a;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:12px 22px;border-radius:8px;">${button.label}</a></p>
            ${notes.map((text) => p(text, "font-size:13px;color:#4b5563;line-height:1.5;")).join("\n            ")}
            <p style="margin:0;font-size:12px;color:#6b7280;line-height:1.5;word-break:break-all;">${footer}</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
};

// "Forgot password" থেকে: নতুন password বেছে নেওয়ার link
const passwordResetEmail = ({ name, link, minutes }) => {
  const html = emailLayout({
    greetingName: name,
    paragraphs: [
      "We received a request to reset your UltraGadgets password. Click the button below to choose a new one.",
    ],
    button: { label: "Reset password", link },
    notes: [
      `This link expires in ${minutes} minutes and can be used only once.`,
      "If you didn't ask to reset your password, you can ignore this email. Your password won't change.",
    ],
    footer: `If the button doesn't work, copy this link into your browser:<br>${escapeHtml(link)}`,
  });
  const text = `Hi ${name || "there"},

We received a request to reset your UltraGadgets password. Open this link to choose a new one:
${link}

This link expires in ${minutes} minutes and can be used only once.
If you didn't ask to reset your password, you can ignore this email.

UltraGadgets`;
  return { subject: "Reset your UltraGadgets password", html, text };
};

// password বদলানোর পরে জানানো: অন্য কেউ বদলে থাকলে মালিক সাথে সাথে টের পান
const passwordChangedEmail = ({ name, email, when, resetLink }) => {
  const time = new Date(when || Date.now()).toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  const html = emailLayout({
    greetingName: name,
    paragraphs: [
      `The password for your UltraGadgets account (<strong>${escapeHtml(email)}</strong>) was changed on <strong>${escapeHtml(time)}</strong> (Bangladesh time).`,
      "For your security, you've been logged out on your other devices.",
      "<strong>If you didn't make this change</strong>, reset your password right away:",
    ],
    button: { label: "Reset your password", link: resetLink },
    notes: ["If you made this change, you don't need to do anything."],
    footer: `Need help? Reply to this email and we'll get back to you.`,
  });
  const text = `Hi ${name || "there"},

The password for your UltraGadgets account (${email}) was changed on ${time} (Bangladesh time).
For your security, you've been logged out on your other devices.

If you didn't make this change, reset your password right away:
${resetLink}

If you made this change, you don't need to do anything.

UltraGadgets`;
  return { subject: "Your UltraGadgets password was changed", html, text };
};

module.exports = {
  sendMail,
  isMailConfigured,
  passwordResetEmail,
  passwordChangedEmail,
};
