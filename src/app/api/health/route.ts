import { NextResponse } from "next/server";
import { getAppMode } from "@/lib/app-mode";

export async function GET() {
  return NextResponse.json({
    ok: true,
    mode: getAppMode(),
    timestamp: new Date().toISOString(),
  });
}
