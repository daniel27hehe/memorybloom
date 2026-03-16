import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { uploadToCloudinary, deleteFromCloudinary } from "@/lib/cloudinary";

function extractCloudinaryPublicId(url: string): string | null {
  try {
    if (!url || !url.includes("cloudinary.com")) return null;
    const match = url.match(/\/upload\/(?:v\d+\/)?(.+?)(?:\.\w+)?$/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const existingDate = await prisma.specialDate.findUnique({
      where: { id: params.id },
    });

    if (!existingDate) {
      return NextResponse.json({ error: "Date not found" }, { status: 404 });
    }

    const formData = await request.formData();
    const title = formData.get("title") as string;
    const description = formData.get("description") as string | null;
    const date = formData.get("date") as string;
    const recurringStr = formData.get("recurring") as string | null;
    const recurring = recurringStr === "true";
    const file = formData.get("file") as File | null;
    const removePhoto = formData.get("removePhoto") === "true";

    if (!title?.trim() || !date) {
      return NextResponse.json({ error: "Title and date are required" }, { status: 400 });
    }

    let photoUrl = existingDate.photoUrl;

    if (removePhoto && existingDate.photoUrl) {
      const oldPublicId = extractCloudinaryPublicId(existingDate.photoUrl);
      if (oldPublicId) await deleteFromCloudinary(oldPublicId);
      photoUrl = null;
    } else if (file && file.size > 0) {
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
      // Delete old photo first
      if (existingDate.photoUrl) {
        const oldPublicId = extractCloudinaryPublicId(existingDate.photoUrl);
        if (oldPublicId) await deleteFromCloudinary(oldPublicId);
      }
      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);
      const { url } = await uploadToCloudinary(buffer, "memorybloom/dates");
      photoUrl = url;
    }

    const updatedDate = await prisma.specialDate.update({
      where: { id: params.id },
      data: {
        title: title.trim(),
        description: description?.trim() || null,
        date: new Date(date),
        recurring,
        photoUrl,
      },
    });

    return NextResponse.json({ date: updatedDate });
  } catch (error) {
    console.error("Update special date error:", error);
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

    const existingDate = await prisma.specialDate.findUnique({
      where: { id: params.id },
    });

    if (!existingDate) {
      return NextResponse.json({ error: "Date not found" }, { status: 404 });
    }

    if (existingDate.photoUrl) {
      const publicId = extractCloudinaryPublicId(existingDate.photoUrl);
      if (publicId) await deleteFromCloudinary(publicId);
    }

    await prisma.specialDate.delete({ where: { id: params.id } });

    return NextResponse.json({ message: "Special date successfully deleted" });
  } catch (error) {
    console.error("Delete special date error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
