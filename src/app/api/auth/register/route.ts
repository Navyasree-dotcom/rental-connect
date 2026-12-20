import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { z } from 'zod';
import { hash } from 'bcryptjs';
import { signSessionToken, createSessionCookie, isSecureRequest } from '@/lib/session-auth';

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional(),
  password: z.string().min(6),
  // Hard whitelist: public registration may ONLY create tenant or owner
  // accounts. 'admin' is never accepted from the client — admin accounts are
  // provisioned directly in the database / by an existing administrator.
  role: z.enum(['tenant', 'owner']),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = registerSchema.parse(body);

    // Normalize the email so "John@Example.com" and "john@example.com" are the
    // same account (login looks emails up lower-cased).
    data.email = data.email.trim().toLowerCase();
    if (data.phone) data.phone = data.phone.trim();

    const existing = await db.user.findUnique({ where: { email: data.email } });
    if (existing) {
      // Duplicate registration: never overwrite or modify the existing record.
      return NextResponse.json(
        { error: 'Email already registered' },
        { status: 409 }
      );
    }

    const hashedPassword = await hash(data.password, 12);

    const user = await db.user.create({
      data: {
        name: data.name,
        email: data.email,
        password: hashedPassword,
        phone: data.phone || null,
        role: data.role,
      },
    });

    // Record the registration in the activity feed for the Admin Dashboard
    await db.activityEvent.create({
      data: {
        type: 'user_registered',
        userId: user.id,
        metadata: JSON.stringify({ role: data.role, email: data.email, name: data.name }),
      },
    });

    const { password: _, ...safeUser } = user;

    // Signed session cookie so the user can immediately post properties etc.
    const sessionToken = await signSessionToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    // Bearer token in the body for embedded contexts where cookie storage
    // is blocked (see session-auth getSessionUser for the server fallback).
    const res = NextResponse.json({ ...safeUser, sessionToken }, { status: 201 });
    res.cookies.set(createSessionCookie(sessionToken, await isSecureRequest()));

    return res;
  } catch (e: any) {
    if (e instanceof z.ZodError) {
      return NextResponse.json({ error: e.issues[0]?.message || 'Invalid input' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Registration failed' }, { status: 500 });
  }
}