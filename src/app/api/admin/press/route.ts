import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/audit/admin-auth";
import { parsePressInput } from "@/lib/press/types";
import { persistRelease, PressSlugTakenError } from "@/lib/press/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Create a press release. */
export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Not authorised" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { input, errors } = parsePressInput(body);
  if (Object.keys(errors).length) return NextResponse.json({ errors }, { status: 422 });
  try {
    return NextResponse.json({ release: await persistRelease(input) }, { status: 201 });
  } catch (e) {
    if (e instanceof PressSlugTakenError) return NextResponse.json({ errors: { slug: "Another release already uses this URL." } }, { status: 409 });
    console.error("press create failed", e);
    return NextResponse.json({ error: "Couldn’t save the release." }, { status: 500 });
  }
}
