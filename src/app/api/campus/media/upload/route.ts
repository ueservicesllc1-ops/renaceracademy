import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import { handleApiError } from "@/lib/api/error-response";

/**
 * DEPRECATED LEGACY ENDPOINT — POST /api/campus/media/upload
 *
 * Previously issued direct Backblaze B2 presigned PUT URLs for browser-to-B2 uploads.
 * Disabled to prevent legacy clients from bypassing the centralized Railway B2 Proxy.
 * All campus media uploads must use `POST /api/media/campus/upload`.
 */
export async function POST() {
  try {
    await requirePermission("campus_media:upload");
    return NextResponse.json(
      {
        error:
          "Direct Backblaze B2 uploads are deprecated. Use the centralized authenticated proxy endpoint POST /api/media/campus/upload.",
        code: "LEGACY_DIRECT_B2_DEPRECATED",
        proxyEndpoint: "/api/media/campus/upload",
      },
      {
        status: 410,
        headers: {
          Deprecation: "true",
          Link: '</api/media/campus/upload>; rel="successor-version"',
        },
      }
    );
  } catch (error) {
    return handleApiError(error, "Legacy campus media upload endpoint is deprecated");
  }
}
