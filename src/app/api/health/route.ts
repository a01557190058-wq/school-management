import { NextResponse, connection } from "next/server";
import { prisma } from "@/lib/prisma";

/** GET /api/health — process up + database reachable? (excluded from locale proxy) */
export async function GET() {
  // Cache Components (Next 16): no `dynamic = "force-dynamic"` — connection()
  // opts this handler into request-time execution instead.
  await connection();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      database: "connected",
      time: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      {
        status: "degraded",
        database: "unreachable",
        hint: "Start PostgreSQL (`docker compose up -d`), run `npm run db:migrate`, and check DATABASE_URL in .env.",
        time: new Date().toISOString(),
      },
      { status: 503 },
    );
  }
}
