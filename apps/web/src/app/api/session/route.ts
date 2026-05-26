import { NextResponse } from 'next/server';

import { getSessionToken } from '@/lib/auth';

const BACKEND_URL = process.env.BACKEND_INTERNAL_URL ?? 'http://localhost:8000';

export async function GET() {
  const token = await getSessionToken();
  if (!token) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  const response = await fetch(`${BACKEND_URL}/api/v1/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });

  return new NextResponse(await response.text(), {
    status: response.status,
    headers: { 'Content-Type': response.headers.get('Content-Type') ?? 'application/json' },
  });
}
