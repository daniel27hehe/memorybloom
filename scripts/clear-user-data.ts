import { PrismaClient } from "@prisma/client";
import fs from "fs/promises";
import path from "path";

const prisma = new PrismaClient();

async function main() {
  console.log("Starting data deletion...");

  // Delete all database records (respecting foreign keys, Prisma can do this in order or we can just delete from leaf to root)
  console.log("Deleting Reactions...");
  await prisma.reaction.deleteMany({});
  
  console.log("Deleting Comments...");
  await prisma.comment.deleteMany({});
  
  console.log("Deleting Photos...");
  await prisma.photo.deleteMany({});
  
  console.log("Deleting Albums...");
  await prisma.album.deleteMany({});
  
  // Optional: clear user avatars from db
  // console.log("Clearing user avatars...");
  // await prisma.user.updateMany({ data: { avatar: null } });

  console.log("Database cleared of user uploads.");

  // Delete files in public/uploads
  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  try {
    const files = await fs.readdir(uploadsDir);
    for (const file of files) {
      if (file !== ".gitkeep") {
        const filePath = path.join(uploadsDir, file);
        const stat = await fs.stat(filePath);
        if (stat.isDirectory()) {
          await fs.rm(filePath, { recursive: true, force: true });
        } else {
          await fs.unlink(filePath);
        }
        console.log(`Deleted: ${filePath}`);
      }
    }
    console.log("Uploaded files deleted.");
  } catch (error) {
    if ((error as any).code === "ENOENT") {
      console.log("Uploads directory not found or already clean.");
    } else {
      console.error("Error deleting files:", error);
    }
  }

  // Recreate necessary empty directories if we deleted them
  await fs.mkdir(path.join(uploadsDir, "avatars"), { recursive: true });
  await fs.mkdir(path.join(uploadsDir, "dates"), { recursive: true });
  await fs.mkdir(path.join(uploadsDir, "photos"), { recursive: true });

  console.log("Done.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
