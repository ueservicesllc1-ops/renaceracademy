import { NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { listBillingAccounts } from "@/lib/db/repositories/finance.repository";

export async function GET() {
  try {
    await requirePermission("finance:read");
    const accounts = await listBillingAccounts();
    return NextResponse.json({ accounts });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load billing accounts" }, { status: 500 });
  }
}
