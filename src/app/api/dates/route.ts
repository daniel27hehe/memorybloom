import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { uploadToCloudinary } from "@/lib/cloudinary";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const dates = await prisma.specialDate.findMany({
      orderBy: { date: "asc" },
    });

    return NextResponse.json({ dates });
  } catch (error) {
    console.error("Get special dates error:", error);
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
    const title = formData.get("title") as string;
    const description = formData.get("description") as string | null;
    const date = formData.get("date") as string;
    const recurringStr = formData.get("recurring") as string | null;
    const recurring = recurringStr === "true";
    const file = formData.get("file") as File | null;

    if (!title?.trim() || !date) {
      return NextResponse.json({ error: "Title and date are required" }, { status: 400 });
    }

    let photoUrl = null;
    if (file && file.size > 0) {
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
      const { url } = await uploadToCloudinary(buffer, "memorybloom/dates");
      photoUrl = url;
    }

    const specialDate = await prisma.specialDate.create({
      data: {
        title: title.trim(),
        description: description?.trim() || null,
        date: new Date(date),
        recurring,
        photoUrl,
      },
    });

    return NextResponse.json({ date: specialDate }, { status: 201 });
  } catch (error) {
    console.error("Create special date error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
