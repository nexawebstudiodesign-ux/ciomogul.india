import { NextResponse, type NextRequest } from "next/server";
import { safeEqual } from "@/lib/security";
import { syncToSupabase } from "@/lib/supabase/sync";

// Manual trigger: POST /api/sync with the revalidate secret.
// Useful for the admin panel or a one-time backfill.
export async function POST(req: NextRequest) {
  const secret = process.env.SANITY_REVALIDATE_SECRET;
  if (!secret) {
    return NextResponse.json({ ok: false, error: "Not configured." }, { status: 503 });
  }

  const given =
    req.headers.get("x-sync-secret") ??
    new URL(req.url).searchParams.get("secret") ??
    "";

  if (!given || !safeEqual(given, secret)) {
    return NextResponse.json({ ok: false, error: "Unauthorised." }, { status: 401 });
  }

  const result = await syncToSupabase();
  return NextResponse.json({ ok: result.synced, ...result });
}
