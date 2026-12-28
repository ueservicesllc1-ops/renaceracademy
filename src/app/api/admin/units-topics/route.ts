import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  createTopicSchema,
  createUnitSchema,
  reorderItemsSchema,
} from "@/lib/db/academic-models";
import {
  createTopicAuthorized,
  createUnitAuthorized,
  listTopics,
  listUnits,
  reorderAcademicItemsAuthorized,
} from "@/lib/db/repositories/units-topics.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: Request) {
  try {
    await requirePermission("curriculum:read");
    const { searchParams } = new URL(request.url);
    const [units, topics] = await Promise.all([
      listUnits({
        curriculumId: searchParams.get("curriculumId") || undefined,
        subjectId: searchParams.get("subjectId") || undefined,
      }),
      listTopics({
        unitId: searchParams.get("unitId") || undefined,
        subjectId: searchParams.get("subjectId") || undefined,
      }),
    ]);
    return NextResponse.json({ units, topics });
  } catch (error) {
    return handleApiError(error, "Failed to load units and topics");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("curriculum:write");
    const body = await request.json();
    const entity = body?.entity === "topic" ? "topic" : "unit";

    if (entity === "topic") {
      const parsed = createTopicSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid topic payload", details: parsed.error.flatten().fieldErrors },
          { status: 400 }
        );
      }
      const topic = await createTopicAuthorized({
        actorUid: actor.uid,
        actorRole: actor.role,
        ...parsed.data,
      });
      return NextResponse.json({ topic }, { status: 201 });
    }

    const parsed = createUnitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid unit payload", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }
    const unit = await createUnitAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      ...parsed.data,
    });
    return NextResponse.json({ unit }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create unit or topic");
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requirePermission("curriculum:write");
    const body = await request.json();
    const parsed = reorderItemsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid reorder payload", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }
    await reorderAcademicItemsAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      ...parsed.data,
    });
    return NextResponse.json({ reordered: true });
  } catch (error) {
    return handleApiError(error, "Failed to reorder items");
  }
}
