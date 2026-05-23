import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const SENSOR_API_URL =
  process.env.SMART_CANE_API_URL ??
  process.env.NEXT_PUBLIC_SMART_CANE_API_URL ??
  "http://192.168.22.129:5050/status";

export async function GET() {
  try {
    const response = await fetch(SENSOR_API_URL, {
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Smart cane API returned HTTP ${response.status}`);
    }

    const data = await response.json();
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown smart cane API error",
      },
      { status: 502 },
    );
  }
}
