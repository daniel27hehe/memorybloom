"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useParams, useRouter } from "next/navigation";
// @ts-ignore - NextAuth types are sometimes flaky with TS strict mode in this specific app setup, but it works at runtime
import { useSession } from "next-auth/react";
import Link from "next/link";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PhotoCard from "@/components/gallery/PhotoCard";
import PhotoDetailModal from "@/components/gallery/PhotoDetailModal";
import UploadModal from "@/components/upload/UploadModal";
import EditAlbumModal from "@/components/albums/EditAlbumModal";
import { formatRelativeTime } from "@/lib/utils";
import { SessionProvider } from "next-auth/react";

interface AlbumData {
  id: string;
  name: string;
  description?: string | null;
  createdAt: string;
  userId: string;
  user: { id: string; name: string; avatar?: string | null };
  _count: { photos: number };
}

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

function AlbumDetailContent() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const albumId = params.id as string;

  const [album, setAlbum] = useState<AlbumData | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isOwner = session?.user && album?.userId === (session.user as any).id;

  const fetchAlbum = useCallback(
    async (page = 1, append = false) => {
      try {
        if (page === 1) setLoading(true);
        else setLoadingMore(true);

        const res = await fetch(`/api/albums/${albumId}?page=${page}&limit=20`);
        const data = await res.json();

        if (data.album) setAlbum(data.album);
        if (data.photos) {
          setPhotos((prev) => (append ? [...prev, ...data.photos] : data.photos));
          setPagination(data.pagination);
        }
      } catch (err) {
        console.error("Fetch album error:", err);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [albumId]
  );

  useEffect(() => {
    if (albumId) fetchAlbum();
  }, [albumId, fetchAlbum]);

  const loadMore = () => {
    if (pagination && pagination.page < pagination.totalPages) {
      fetchAlbum(pagination.page + 1, true);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this album and its contents?")) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/albums/${albumId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete album");
      router.push("/albums");
    } catch (err) {
      alert((err as Error).message);
      setDeleting(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10">
        {/* Breadcrumb + Header */}
        <div className="mb-8">
          <Link
            href="/albums"
            className="inline-flex items-center gap-1.5 text-sm text-night-400 hover:text-bloom-500 transition-colors mb-4"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Albums
          </Link>

          {album && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col md:flex-row md:items-start justify-between gap-4"
            >
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-night-900 flex items-center gap-3">
                  {album.name}
                </h1>
                {album.description && (
                  <p className="text-night-500 mt-1 max-w-xl">{album.description}</p>
                )}
                <div className="flex items-center gap-3 mt-2 text-xs text-night-400">
                  <span>{album._count.photos} photos</span>
                  <span>•</span>
                  <span>Created {formatRelativeTime(album.createdAt)}</span>
                  <span>•</span>
                  <span>by {album.user.name}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isOwner && (
                  <>
                    <button
                      onClick={() => setEditOpen(true)}
                      className="px-4 py-2 rounded-xl border border-bloom-200 text-sm font-medium text-night-600 hover:bg-bloom-50 transition-colors flex items-center gap-2"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                      Edit Album
                    </button>
                    <button
                      onClick={handleDelete}
                      disabled={deleting}
                      className="px-4 py-2 rounded-xl border border-red-200 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors flex items-center gap-2 disabled:opacity-50"
                    >
                      {deleting ? (
                        <div className="w-4 h-4 border-2 border-red-200 border-t-red-600 rounded-full animate-spin" />
                      ) : (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      )}
                      Delete
                    </button>
                  </>
                )}
                <button
                  onClick={() => setUploadOpen(true)}
                  className="btn-primary flex items-center gap-2 text-sm flex-shrink-0"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Add Photo
                </button>
              </div>
            </motion.div>
          )}
        </div>

        {/* Loading */}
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
        {!loading && photos.length === 0 && album && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-20"
          >
            <h2 className="font-display text-xl font-bold text-night-900 mb-3">
              Album is Empty
            </h2>
            <p className="text-night-500 max-w-sm mx-auto mb-8">
              Add the first photo to album &ldquo;{album.name}&rdquo;
            </p>
            <button
              onClick={() => setUploadOpen(true)}
              className="btn-primary inline-flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add Photo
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
                    "Load More"
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <PhotoDetailModal
        photoId={selectedPhotoId}
        isOpen={!!selectedPhotoId}
        onClose={() => setSelectedPhotoId(null)}
        onUpdate={() => fetchAlbum(1, false)}
      />

      <UploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploadComplete={() => {
          setUploadOpen(false);
          fetchAlbum(1, false);
        }}
        defaultAlbumId={album?.id}
        hideAlbumSelector={true}
      />

      {album && (
        <EditAlbumModal
          isOpen={editOpen}
          onClose={() => setEditOpen(false)}
          album={album}
          onSuccess={(updatedAlbum) => {
            setAlbum((prev) => prev ? { ...prev, ...updatedAlbum } : null);
          }}
        />
      )}
    </DashboardLayout>
  );
}

export default function AlbumDetailPage() {
  return (
    <SessionProvider>
      <AlbumDetailContent />
    </SessionProvider>
  );
}
