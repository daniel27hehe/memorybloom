import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { uploadToCloudinary } from "@/lib/cloudinary";

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const albumId = searchParams.get("albumId");
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (albumId) where.albumId = albumId;

    const [photos, total] = await Promise.all([
      prisma.photo.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, avatar: true } },
          reactions: true,
          _count: { select: { comments: true, reactions: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.photo.count({ where }),
    ]);

    return NextResponse.json({
      photos,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get photos error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File;
    const caption = formData.get("caption") as string;
    const albumId = formData.get("albumId") as string | null;

    if (!file) {
      return NextResponse.json({ error: "File must be included" }, { status: 400 });
    }

    const validTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!validTypes.includes(file.type)) {
      return NextResponse.json(
        { error: "Unsupported format. Use JPG, PNG, WebP, or GIF." },
        { status: 400 }
      );
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "Maximum file size is 10MB" }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const { url, publicId } = await uploadToCloudinary(buffer, "memorybloom/photos");

    const userId = (session.user as { id?: string }).id;

    const photo = await prisma.photo.create({
      data: {
        url,
        publicId,
        caption: caption || null,
        mediaType: "IMAGE",
        userId: userId!,
        albumId: albumId || null,
      },
      include: {
        user: { select: { id: true, name: true, avatar: true } },
        _count: { select: { comments: true, reactions: true } },
      },
    });

    return NextResponse.json({ photo }, { status: 201 });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: "An error occurred during upload" }, { status: 500 });
  }
}
