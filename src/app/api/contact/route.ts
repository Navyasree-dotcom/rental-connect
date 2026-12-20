import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';

const contactSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(200),
  email: z.string().email('Please enter a valid email address').max(200),
  phone: z.string().max(30).optional(),
  subject: z.string().min(3, 'Subject must be at least 3 characters').max(300),
  message: z.string().min(10, 'Message must be at least 10 characters').max(5000),
  propertyId: z.string().optional(),
  userId: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = contactSchema.safeParse(body);

    if (!data.success) {
      const firstError = data.error.issues[0];
      return NextResponse.json(
        { error: firstError?.message || 'Validation failed' },
        { status: 400 }
      );
    }

    // Create ContactQuery record (stored in the database, appears in the Admin Dashboard)
    const query = await db.contactQuery.create({
      data: {
        name: data.data.name.trim(),
        email: data.data.email.trim().toLowerCase(),
        phone: data.data.phone?.trim() || null,
        subject: data.data.subject.trim(),
        message: data.data.message.trim(),
        propertyId: data.data.propertyId || null,
        userId: data.data.userId || null,
        isRead: false,
      },
    });

    // Create ActivityEvent
    await db.activityEvent.create({
      data: {
        type: 'contact_query',
        userId: data.data.userId || null,
        propertyId: data.data.propertyId || null,
        metadata: JSON.stringify({ queryId: query.id, subject: data.data.subject.trim() }),
      },
    });

    return NextResponse.json(
      { id: query.id, message: 'Message sent successfully' },
      { status: 201 }
    );
  } catch (error) {
    console.error('Contact form error:', error);
    return NextResponse.json(
      { error: 'Failed to send message. Please try again.' },
      { status: 500 }
    );
  }
}
