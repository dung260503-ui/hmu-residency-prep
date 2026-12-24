import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// Unique per Vercel deployment so iOS/Android PWAs detect new updates cleanly on focus
const DEPLOY_VERSION =
  process.env.VERCEL_DEPLOYMENT_ID ||
  process.env.VERCEL_GIT_COMMIT_SHA ||
  'hmu-prep-v5-2026-12-17';

export async function GET() {
  return NextResponse.json(
    { version: DEPLOY_VERSION },
    {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    }
  );
}
