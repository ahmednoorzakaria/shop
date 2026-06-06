import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getWhatsAppStatus, getWhatsAppMessages } from "@/services/whatsapp.service";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [status, messages] = await Promise.all([
    getWhatsAppStatus(),
    getWhatsAppMessages(),
  ]);

  return NextResponse.json({ status, messages });
}
