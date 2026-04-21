import type { NextRequest } from 'next/server';

/**
 * Proxy route for Google Drive video assets.
 * Avoids CORS and redirect-chain issues when using Drive URLs as <video src>.
 *
 * Usage: /api/proxy-video?id=GOOGLE_DRIVE_FILE_ID
 */

export const dynamic = 'force-dynamic';

// Rate limit: track requests per minute (simple in-memory, resets on server restart)
const requestCounts = new Map<string, { count: number; resetAt: number }>();
const MAX_PER_MINUTE = 30;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = requestCounts.get(ip);
  if (!entry || now > entry.resetAt) {
    requestCounts.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  entry.count++;
  return entry.count <= MAX_PER_MINUTE;
}

export async function GET(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for') ?? 'unknown';
  if (!checkRateLimit(ip)) {
    return new Response('Rate limit exceeded', { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const fileId = searchParams.get('id');

  if (!fileId || !/^[A-Za-z0-9_-]{10,}$/.test(fileId)) {
    return new Response('Missing or invalid file ID', { status: 400 });
  }

  // Try direct download URL first
  const driveUrl = `https://drive.google.com/uc?export=download&id=${fileId}&confirm=t`;

  try {
    const upstream = await fetch(driveUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; SilentBridge/1.0)',
        'Accept': 'video/*,*/*',
        // Forward range header for video seeking
        'Range': request.headers.get('range') ?? 'bytes=0-',
      },
      redirect: 'follow',
    });

    if (!upstream.ok && upstream.status !== 206) {
      console.error(`Drive proxy error: ${upstream.status} for id=${fileId}`);
      return new Response(`Upstream error: ${upstream.status}`, { status: 502 });
    }

    const contentType = upstream.headers.get('content-type') ?? 'video/mp4';
    const contentLength = upstream.headers.get('content-length');
    const contentRange = upstream.headers.get('content-range');
    const acceptRanges = upstream.headers.get('accept-ranges') ?? 'bytes';

    const headers: Record<string, string> = {
      'Content-Type': contentType,
      'Accept-Ranges': acceptRanges,
      'Cache-Control': 'public, max-age=86400', // cache 1 day
      'Access-Control-Allow-Origin': '*',
    };
    if (contentLength) headers['Content-Length'] = contentLength;
    if (contentRange) headers['Content-Range'] = contentRange;

    const status = upstream.status === 206 ? 206 : 200;

    return new Response(upstream.body, { status, headers });
  } catch (err) {
    console.error('Drive proxy fetch error:', err);
    return new Response('Failed to proxy video', { status: 502 });
  }
}
