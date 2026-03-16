"use client";

import { motion } from "framer-motion";

interface PhotoCardProps {
  photo: {
    id: string;
    url: string;
    caption?: string | null;
    createdAt: string;
    user: { id: string; name: string; avatar?: string | null };
    _count: { comments: number; reactions: number };
  };
  onClick: () => void;
}

export default function PhotoCard({ photo, onClick }: PhotoCardProps) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.3 }}
      onClick={onClick}
      className="group relative rounded-2xl overflow-hidden cursor-pointer bg-white shadow-sm hover:shadow-xl transition-shadow duration-300"
    >
      {/* Image */}
      <div className="aspect-square overflow-hidden">
        <img
          src={photo.url}
          alt={photo.caption || "Photo"}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          loading="lazy"
        />
      </div>

      {/* Hover overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-night-900/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
        <div className="absolute bottom-0 left-0 right-0 p-4">
          {photo.caption && (
            <p className="text-white text-sm font-medium line-clamp-2 mb-2">
              {photo.caption}
            </p>
          )}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-bloom-300 to-petal-300 flex items-center justify-center text-white text-[10px] font-medium">
                {photo.user.avatar ? (
                  <img src={photo.user.avatar} alt="User avatar" className="w-full h-full rounded-full object-cover" />
                ) : (
                  photo.user.name?.charAt(0)?.toUpperCase()
                )}
              </div>
              <span className="text-white/80 text-xs">{photo.user.name}</span>
            </div>
            <div className="flex items-center gap-3 text-white/70 text-xs">
              {photo._count.reactions > 0 && (
                <span className="flex items-center gap-1">
                  ❤️ {photo._count.reactions}
                </span>
              )}
              {photo._count.comments > 0 && (
                <span className="flex items-center gap-1">
                  💬 {photo._count.comments}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Pinned indicator */}
    </motion.div>
  );
}
