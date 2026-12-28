import { NextResponse } from "next/server";
import { AuthorizationError } from "@/lib/auth/server-auth";
import { DomainError } from "@/lib/db/errors";

export function handleApiError(error: unknown, fallbackMessage = "Request failed") {
  if (error instanceof AuthorizationError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.statusCode }
    );
  }
  if (error instanceof DomainError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.statusCode }
    );
  }
  const message = error instanceof Error ? error.message : fallbackMessage;
  return NextResponse.json(
    { error: message, code: "INTERNAL_ERROR" },
    { status: 500 }
  );
}
