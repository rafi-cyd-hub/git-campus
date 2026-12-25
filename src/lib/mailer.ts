import nodemailer from "nodemailer";

export async function sendPasswordResetEmail(params: {
  to: string;
  name: string;
  resetUrl: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const emailServer = process.env.EMAIL_SERVER;
  const emailFrom =
    process.env.EMAIL_FROM || "CAMPUSGIT RGMCET <noreply@rgmcet.edu.in>";

  if (!emailServer || emailServer.includes("smtp.example.com")) {
    return {
      sent: false,
      reason: "EMAIL_SERVER is not configured with a live SMTP server.",
    };
  }

  const transporter = nodemailer.createTransport(emailServer);
  await transporter.sendMail({
    from: emailFrom,
    to: params.to,
    subject: "CAMPUSGIT (RGMCET) – Password Reset Request",
    text: `Hello ${params.name},\n\nYou requested a password reset for your CAMPUSGIT account at Rajeev Gandhi Memorial College of Engineering and Technology (RGMCET).\n\nReset your password using the link below (valid for 30 minutes):\n${params.resetUrl}\n\nIf you did not request this, please ignore this email.\n`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">
        <h2 style="color: #1d4ed8; margin-top: 0;">CAMPUSGIT – RGMCET</h2>
        <p>Hello <strong>${params.name}</strong>,</p>
        <p>You requested a password reset for your CAMPUSGIT account at Rajeev Gandhi Memorial College of Engineering and Technology (RGMCET).</p>
        <p style="margin: 24px 0;">
          <a href="${params.resetUrl}" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: 600;">Reset Password</a>
        </p>
        <p style="font-size: 13px; color: #6b7280;">This link expires in 30 minutes. If you did not request a password reset, you can safely ignore this email.</p>
      </div>
    `,
  });

  return { sent: true };
}
