import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { uploadToCloudinary, deleteFromCloudinary } from "@/lib/cloudinary";

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = (session.user as { id?: string }).id;
    if (!userId) {
      return NextResponse.json({ error: "User ID missing" }, { status: 400 });
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "File must be included" }, { status: 400 });
    }

    const validTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!validTypes.includes(file.type)) {
      return NextResponse.json(
        { error: "Unsupported file format. Use JPG, PNG, WebP, or GIF." },
        { status: 400 }
      );
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "Maximum file size is 5MB" }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Delete old avatar from Cloudinary if exists
    const currentUser = await prisma.user.findUnique({ where: { id: userId } });
    if (currentUser?.avatar) {
      // Check if it's a Cloudinary URL (contains cloudinary.com)
      const oldPublicId = extractCloudinaryPublicId(currentUser.avatar);
      if (oldPublicId) await deleteFromCloudinary(oldPublicId);
    }

    const { url } = await uploadToCloudinary(buffer, "memorybloom/avatars", {
      publicId: `avatar_${userId}`,
    });

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { avatar: url },
      select: { id: true, name: true, email: true, avatar: true },
    });

    return NextResponse.json({ user: updatedUser }, { status: 200 });
  } catch (error) {
    console.error("Upload avatar error:", (error as Error)?.message || error);
    return NextResponse.json({ error: "An error occurred while uploading avatar" }, { status: 500 });
  }
}

function extractCloudinaryPublicId(url: string): string | null {
  try {
    if (!url.includes("cloudinary.com")) return null;
    // e.g. https://res.cloudinary.com/cloud/image/upload/v123/memorybloom/avatars/avatar_xxx.jpg
    const match = url.match(/\/upload\/(?:v\d+\/)?(.+?)(?:\.\w+)?$/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}
