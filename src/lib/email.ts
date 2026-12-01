/** Transactional email through Resend's HTTP API. Off unless RESEND_API_KEY is set. */
export const emailEnabled = () => Boolean(process.env.RESEND_API_KEY);

export async function sendEmail({ to, subject, html, text }: { to: string; subject: string; html: string; text: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("Email isn't configured (RESEND_API_KEY is not set).");
  const from = process.env.RESEND_FROM || "Herbal Essentials Pro <onboarding@resend.dev>";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, html, text }),
  });
  if (!res.ok) throw new Error(`Resend error ${res.status}: ${await res.text()}`);
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function resetPasswordEmail(name: string, url: string) {
  const text = `Someone has requested a password reset for the following account: ${name}\n\nIf this was a mistake, ignore this email and nothing will happen.\n\nTo reset your password, visit the following address:\n\n${url}\n\nThis link expires in one hour.`;
  const html = `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:14px;color:#1d2327;line-height:1.6">
<p>Someone has requested a password reset for the following account: <b>${escape(name)}</b></p>
<p>If this was a mistake, ignore this email and nothing will happen.</p>
<p>To reset your password, visit the following address:</p>
<p><a href="${escape(url)}" style="display:inline-block;background:#2271b1;color:#fff;padding:8px 16px;border-radius:3px;text-decoration:none">Reset password</a></p>
<p style="color:#646970;font-size:12px">${escape(url)}<br>This link expires in one hour.</p></div>`;
  return { subject: "[Herbal Essentials Pro] Password Reset", html, text };
}
