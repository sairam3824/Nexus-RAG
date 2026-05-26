import { NextResponse } from 'next/server';

import { SESSION_COOKIE } from '@/lib/auth';

const BACKEND_URL = process.env.BACKEND_INTERNAL_URL ?? 'http://localhost:8000';

export async function POST(request: Request) {
  const response = await fetch(`${BACKEND_URL}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: await request.text(),
    cache: 'no-store',
  });

  if (!response.ok) {
    return new NextResponse(await response.text(), { status: response.status });
  }

  const data = (await response.json()) as { access_token: string };
  const nextResponse = NextResponse.json({ success: true });
  nextResponse.cookies.set(SESSION_COOKIE, data.access_token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  return nextResponse;
}
