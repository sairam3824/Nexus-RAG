import { cookies } from 'next/headers';

export const SESSION_COOKIE = 'mmrag_session';

export async function getSessionToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}
