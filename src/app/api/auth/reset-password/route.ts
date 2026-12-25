import { z } from "zod";
import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { getRequestClientInfo } from "@/lib/auth";
import { resetPasswordWithToken } from "@/services/auth.service";

const schema = z.object({
  token: z.string().min(10),
  newPassword: z.string().min(8).max(128),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.parse(body);
    const { ipAddress } = await getRequestClientInfo();
    await resetPasswordWithToken({
      token: parsed.token,
      newPassword: parsed.newPassword,
      ipAddress,
    });
    return ok({ message: "Password has been reset successfully." });
  } catch (err) {
    return handleApiError(err);
  }
}
