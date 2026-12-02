import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/audit/admin-auth";
import { parsePressInput } from "@/lib/press/types";
import { persistRelease, removeRelease, PressSlugTakenError } from "@/lib/press/service";
import { getRelease } from "@/lib/press/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idOf = async (params: Promise<{ id: string }>) => {
  const n = Number((await params).id);
  return Number.isInteger(n) && n > 0 ? n : null;
};

/** Update a press release. */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Not authorised" }, { status: 401 });
  const id = await idOf(params);
  if (!id || !(await getRelease(id))) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { input, errors } = parsePressInput(body);
  if (Object.keys(errors).length) return NextResponse.json({ errors }, { status: 422 });
  try {
    return NextResponse.json({ release: await persistRelease(input, id) });
  } catch (e) {
    if (e instanceof PressSlugTakenError) return NextResponse.json({ errors: { slug: "Another release already uses this URL." } }, { status: 409 });
    console.error("press update failed", e);
    return NextResponse.json({ error: "Couldn’t save the release." }, { status: 500 });
  }
}

/** Delete a press release. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Not authorised" }, { status: 401 });
  const id = await idOf(params);
  if (!id) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!(await removeRelease(id))) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
