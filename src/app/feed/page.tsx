"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PhotoCard from "@/components/gallery/PhotoCard";
import PhotoDetailModal from "@/components/gallery/PhotoDetailModal";
import UploadModal from "@/components/upload/UploadModal";

interface Photo {
  id: string;
  url: string;
  caption?: string | null;
  createdAt: string;
  user: { id: string; name: string; avatar?: string | null };
  _count: { comments: number; reactions: number };
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export default function FeedPage() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  const fetchPhotos = useCallback(async (page = 1, append = false) => {
    try {
      if (page === 1) setLoading(true);
      else setLoadingMore(true);

      const res = await fetch(`/api/photos?page=${page}&limit=20`);
      const data = await res.json();

      if (data.photos) {
        setPhotos((prev) => (append ? [...prev, ...data.photos] : data.photos));
        setPagination(data.pagination);
      }
    } catch (err) {
      console.error("Fetch photos error:", err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    fetchPhotos();
  }, [fetchPhotos]);

  const loadMore = () => {
    if (pagination && pagination.page < pagination.totalPages) {
      fetchPhotos(pagination.page + 1, true);
    }
  };

  const handleUploadComplete = () => {
    setUploadOpen(false);
    fetchPhotos(1, false);
  };

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-night-900">
              Memory Feed
            </h1>
            <p className="text-sm text-night-500 mt-1">
              {pagination ? `${pagination.total} saved photos` : "Loading..."}
            </p>
          </div>
          <button
            onClick={() => setUploadOpen(true)}
            className="hidden md:flex btn-primary items-center gap-2 text-sm"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Upload Photo
          </button>
        </div>

        {/* Loading state */}
        {loading && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="aspect-square rounded-2xl bg-white/60 animate-pulse"
                style={{ animationDelay: `${i * 100}ms` }}
              />
            ))}
          </div>
        )}

        {/* Empty state */}
        {!loading && photos.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-20"
          >
            <svg className="w-16 h-16 mx-auto mb-6 text-bloom-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <h2 className="font-display text-2xl font-bold text-night-900 mb-3">
              No Memories Yet
            </h2>
            <p className="text-night-500 max-w-md mx-auto mb-8">
              Upload your first photo to start filling the gallery with beautiful
              memories.
            </p>
            <button
              onClick={() => setUploadOpen(true)}
              className="btn-primary inline-flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Upload First Photo
            </button>
          </motion.div>
        )}

        {/* Photo Grid */}
        {!loading && photos.length > 0 && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              <AnimatePresence>
                {photos.map((photo) => (
                  <PhotoCard
                    key={photo.id}
                    photo={photo}
                    onClick={() => setSelectedPhotoId(photo.id)}
                  />
                ))}
              </AnimatePresence>
            </div>

            {/* Load more */}
            {pagination && pagination.page < pagination.totalPages && (
              <div className="mt-10 text-center">
                <button
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="btn-secondary inline-flex items-center gap-2"
                >
                  {loadingMore ? (
                    <>
                      <div className="w-4 h-4 border-2 border-bloom-300 border-t-bloom-600 rounded-full animate-spin" />
                      Loading...
                    </>
                  ) : (
                    <>
                      Load More
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Photo Detail Modal */}
      <PhotoDetailModal
        photoId={selectedPhotoId}
        isOpen={!!selectedPhotoId}
        onClose={() => setSelectedPhotoId(null)}
        onUpdate={() => fetchPhotos(1, false)}
      />

      {/* Desktop Upload Modal (triggered from header button) */}
      <UploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploadComplete={handleUploadComplete}
        hideAlbumSelector={true}
      />
    </DashboardLayout>
  );
}
