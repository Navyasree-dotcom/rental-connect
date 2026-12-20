import { NextRequest, NextResponse } from 'next/server';
import { deleteAdminCookie } from '@/lib/admin-auth';
import { deleteSessionCookie, isSecureRequest } from '@/lib/session-auth';

export async function POST(req: NextRequest) {
  const secure = await isSecureRequest();
  const res = NextResponse.json({ success: true });
  // Clear both the regular user session and the admin session
  res.cookies.set(deleteSessionCookie(secure));
  res.cookies.set(deleteAdminCookie(secure));
  return res;
}
