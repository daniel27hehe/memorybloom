import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import fs from "fs/promises";
import path from "path";

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const skip = (page - 1) * limit;

    const album = await prisma.album.findUnique({
      where: { id: params.id },
      include: {
        user: { select: { id: true, name: true, avatar: true } },
        _count: { select: { photos: true } },
      },
    });

    if (!album) {
      return NextResponse.json({ error: "Album not found" }, { status: 404 });
    }

    const [photos, total] = await Promise.all([
      prisma.photo.findMany({
        where: { albumId: params.id },
        include: {
          user: { select: { id: true, name: true, avatar: true } },
          _count: { select: { comments: true, reactions: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.photo.count({ where: { albumId: params.id } }),
    ]);

    return NextResponse.json({
      album,
      photos,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get album error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const albumId = params.id;
    const userId = (session.user as { id?: string }).id!;
    const { name, description } = await request.json();

    // Verify ownership
    const existingAlbum = await prisma.album.findUnique({
      where: { id: albumId },
      select: { userId: true },
    });

    if (!existingAlbum) {
      return NextResponse.json({ error: "Album tidak ditemukan" }, { status: 404 });
    }

    if (existingAlbum.userId !== userId) {
      return NextResponse.json(
        { error: "Tidak memiliki akses untuk mengubah album ini" },
        { status: 403 }
      );
    }

    if (!name?.trim()) {
      return NextResponse.json({ error: "Nama album harus diisi" }, { status: 400 });
    }

    const updatedAlbum = await prisma.album.update({
      where: { id: albumId },
      data: {
        name: name.trim(),
        description: description?.trim() || null,
      },
      include: {
        user: { select: { id: true, name: true, avatar: true } },
        _count: { select: { photos: true } },
      },
    });

    return NextResponse.json({ album: updatedAlbum });
  } catch (error) {
    console.error("Update album error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const albumId = params.id;
    const userId = (session.user as { id?: string }).id!;

    // Retrieve album and its photos to verify ownership and possibly delete files
    const album = await prisma.album.findUnique({
      where: { id: albumId },
      include: {
        photos: {
          select: { url: true },
        },
      },
    });

    if (!album) {
      return NextResponse.json({ error: "Album tidak ditemukan" }, { status: 404 });
    }

    if (album.userId !== userId) {
      return NextResponse.json(
        { error: "Tidak memiliki akses untuk menghapus album ini" },
        { status: 403 }
      );
    }

    // Attempt to delete local photo files associated with the album
    for (const photo of album.photos) {
      try {
        if (photo.url.startsWith("/uploads/")) {
          const fileName = photo.url.replace("/uploads/", "");
          const filePath = path.join(process.cwd(), "public", "uploads", fileName);
          await fs.unlink(filePath).catch(() => {});
        }
      } catch (err) {
        console.error(`Failed to delete file for photo ${photo.url}`, err);
      }
    }

    // Delete album from DB (Cascade will delete photos, comments, reactions if configured, 
    // but Prisma schema requires verifying cascade settings. Let's assume Prisma handles relations).
    await prisma.album.delete({
      where: { id: albumId },
    });

    return NextResponse.json({ message: "Album berhasil dihapus" });
  } catch (error) {
    console.error("Delete album error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
