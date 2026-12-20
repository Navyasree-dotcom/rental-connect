import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/admin-auth';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const query = await db.contactQuery.findUnique({
      where: { id },
      include: {
        property: { select: { id: true, title: true, city: true, area: true } },
        user: { select: { id: true, name: true, email: true, phone: true } },
      },
    });
    if (!query) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(query);
  } catch (error) {
    console.error('Admin contact query GET error:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();

    const exists = await db.contactQuery.findUnique({ where: { id } });
    if (!exists) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const data: Record<string, unknown> = {};
    if (body.status !== undefined) data.status = body.status;
    if (body.adminNote !== undefined) data.adminNote = body.adminNote;
    if (body.adminReply !== undefined) data.adminReply = body.adminReply;
    if (typeof body.isRead === 'boolean') data.isRead = body.isRead;

    const updated = await db.contactQuery.update({
      where: { id },
      data,
      include: {
        property: { select: { id: true, title: true, city: true } },
        user: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('Admin contact query PATCH error:', error);
    return NextResponse.json({ error: 'Failed to update' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    if (!body.confirm) {
      return NextResponse.json({ error: 'Confirmation required' }, { status: 400 });
    }

    const exists = await db.contactQuery.findUnique({ where: { id } });
    if (!exists) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    await db.contactQuery.delete({ where: { id } });
    return NextResponse.json({ message: 'Deleted' });
  } catch (error) {
    console.error('Admin contact query DELETE error:', error);
    return NextResponse.json({ error: 'Failed to delete' }, { status: 500 });
  }
}
