import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';

import { getSessionToken } from '@/lib/auth';

const BACKEND_URL = process.env.BACKEND_INTERNAL_URL ?? 'http://localhost:8000';

async function proxy(request: Request, path: string[]) {
  const token = await getSessionToken();
  if (!token) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  const url = new URL(request.url);
  const target = `${BACKEND_URL}/api/v1/${path.join('/')}${url.search}`;
  const headers = new Headers(request.headers);
  headers.set('Authorization', `Bearer ${token}`);
  headers.set('x-request-id', headers.get('x-request-id') ?? randomUUID());
  headers.delete('host');
  headers.delete('content-length');

  const init: RequestInit = {
    method: request.method,
    headers,
    cache: 'no-store',
    body: ['GET', 'HEAD'].includes(request.method) ? undefined : await request.arrayBuffer(),
  };

  const response = await fetch(target, init);
  const body = await response.arrayBuffer();

  return new NextResponse(body, {
    status: response.status,
    headers: {
      'Content-Type': response.headers.get('Content-Type') ?? 'application/json',
      'x-request-id': response.headers.get('x-request-id') ?? headers.get('x-request-id') ?? '',
    },
  });
}

export async function GET(request: Request, context: { params: Promise<{ path: string[] }> }) {
  return proxy(request, (await context.params).path);
}

export async function POST(request: Request, context: { params: Promise<{ path: string[] }> }) {
  return proxy(request, (await context.params).path);
}

export async function PATCH(request: Request, context: { params: Promise<{ path: string[] }> }) {
  return proxy(request, (await context.params).path);
}

export async function DELETE(request: Request, context: { params: Promise<{ path: string[] }> }) {
  return proxy(request, (await context.params).path);
}
