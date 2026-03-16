import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const reactions = await prisma.reaction.findMany({
      where: { photoId: params.id },
      include: {
        user: { select: { id: true, name: true } },
      },
    });

    // Group reactions by emoji
    const grouped: Record<string, { emoji: string; count: number; users: { id: string; name: string }[]; hasReacted: boolean }> = {};
    const userId = (session.user as { id?: string }).id;

    reactions.forEach((r) => {
      if (!grouped[r.emoji]) {
        grouped[r.emoji] = { emoji: r.emoji, count: 0, users: [], hasReacted: false };
      }
      grouped[r.emoji].count++;
      grouped[r.emoji].users.push({ id: r.user.id, name: r.user.name });
      if (r.userId === userId) {
        grouped[r.emoji].hasReacted = true;
      }
    });

    return NextResponse.json({ reactions: Object.values(grouped) });
  } catch (error) {
    console.error("Get reactions error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { emoji } = await request.json();
    const userId = (session.user as { id?: string }).id!;
    const validEmojis = ["❤️", "😍", "😂", "😢", "🔥"];

    if (!validEmojis.includes(emoji)) {
      return NextResponse.json({ error: "Emoji tidak valid" }, { status: 400 });
    }

    // Toggle reaction
    const existing = await prisma.reaction.findUnique({
      where: {
        userId_photoId_emoji: {
          userId,
          photoId: params.id,
          emoji,
        },
      },
    });

    if (existing) {
      await prisma.reaction.delete({ where: { id: existing.id } });
      return NextResponse.json({ action: "removed", emoji });
    } else {
      await prisma.reaction.create({
        data: {
          emoji,
          userId,
          photoId: params.id,
        },
      });
      return NextResponse.json({ action: "added", emoji });
    }
  } catch (error) {
    console.error("Reaction error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
