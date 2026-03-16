import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const albums = await prisma.album.findMany({
      include: {
        user: { select: { id: true, name: true, avatar: true } },
        _count: { select: { photos: true } },
        photos: {
          take: 4,
          orderBy: { createdAt: "desc" },
          select: { id: true, url: true },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({ albums });
  } catch (error) {
    console.error("Get albums error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { name, description } = await request.json();
    const userId = (session.user as { id?: string }).id!;

    if (!name?.trim()) {
      return NextResponse.json({ error: "Nama album harus diisi" }, { status: 400 });
    }

    const album = await prisma.album.create({
      data: {
        name: name.trim(),
        description: description?.trim() || null,
        userId,
      },
      include: {
        user: { select: { id: true, name: true, avatar: true } },
        _count: { select: { photos: true } },
      },
    });

    return NextResponse.json({ album }, { status: 201 });
  } catch (error) {
    console.error("Create album error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
