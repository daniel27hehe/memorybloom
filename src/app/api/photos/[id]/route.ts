import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteFromCloudinary } from "@/lib/cloudinary";

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const photo = await prisma.photo.findUnique({
      where: { id: params.id },
      include: {
        user: { select: { id: true, name: true, avatar: true } },
        comments: {
          include: {
            user: { select: { id: true, name: true, avatar: true } },
            replies: {
              include: {
                user: { select: { id: true, name: true, avatar: true } },
              },
              orderBy: { createdAt: "asc" },
            },
          },
          where: { parentId: null },
          orderBy: { createdAt: "desc" },
        },
        reactions: {
          include: {
            user: { select: { id: true, name: true } },
          },
        },
        _count: { select: { comments: true, reactions: true } },
      },
    });

    if (!photo) {
      return NextResponse.json({ error: "Photo not found" }, { status: 404 });
    }

    return NextResponse.json({ photo });
  } catch (error) {
    console.error("Get photo error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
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

    const userId = (session.user as { id?: string }).id;
    const photo = await prisma.photo.findUnique({ where: { id: params.id } });

    if (!photo) {
      return NextResponse.json({ error: "Photo not found" }, { status: 404 });
    }

    if (photo.userId !== userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { caption, tags, albumId, pinned } = body;

    const updated = await prisma.photo.update({
      where: { id: params.id },
      data: {
        ...(caption !== undefined && { caption }),
        ...(tags !== undefined && { tags }),
        ...(albumId !== undefined && { albumId }),
        ...(pinned !== undefined && { pinned }),
      },
    });

    return NextResponse.json({ photo: updated });
  } catch (error) {
    console.error("Update photo error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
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

    const userId = (session.user as { id?: string }).id;
    const photo = await prisma.photo.findUnique({ where: { id: params.id } });

    if (!photo) {
      return NextResponse.json({ error: "Photo not found" }, { status: 404 });
    }

    if (photo.userId !== userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Delete from Cloudinary if we have a publicId
    if (photo.publicId) {
      await deleteFromCloudinary(photo.publicId);
    }

    await prisma.photo.delete({ where: { id: params.id } });

    return NextResponse.json({ message: "Photo successfully deleted" });
  } catch (error) {
    console.error("Delete photo error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
