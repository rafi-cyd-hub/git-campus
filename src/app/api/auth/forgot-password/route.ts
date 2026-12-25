import { z } from "zod";
import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { getRequestClientInfo } from "@/lib/auth";
import { requestPasswordReset } from "@/services/auth.service";

const schema = z.object({
  email: z.string().email(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email } = schema.parse(body);
    const { ipAddress } = await getRequestClientInfo();
    const result = await requestPasswordReset({ email, ipAddress });
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
