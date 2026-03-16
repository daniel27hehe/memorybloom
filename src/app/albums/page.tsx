"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { formatRelativeTime } from "@/lib/utils";
import EditAlbumModal from "@/components/albums/EditAlbumModal";
import { SessionProvider, useSession } from "next-auth/react";

interface Album {
  id: string;
  name: string;
  description?: string | null;
  createdAt: string;
  updatedAt: string;
  user: { id: string; name: string; avatar?: string | null };
  _count: { photos: number };
  photos: { id: string; url: string }[];
}

function AlbumsContent() {
  const { data: session } = useSession();
  const [albums, setAlbums] = useState<Album[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  
  const [editingAlbum, setEditingAlbum] = useState<Album | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchAlbums = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/albums");
      const data = await res.json();
      if (data.albums) setAlbums(data.albums);
    } catch (err) {
      console.error("Fetch albums error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAlbums();
  }, [fetchAlbums]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    setError("");

    try {
      const res = await fetch("/api/albums", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName, description: newDesc }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create album");
      }

      setNewName("");
      setNewDesc("");
      setShowCreate(false);
      fetchAlbums();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create album");
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    if (!confirm("Are you sure you want to delete this album?")) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/albums/${id}`, { method: "DELETE" });
      if (res.ok) fetchAlbums();
    } catch (err) {
      console.error(err);
    } finally {
      setDeletingId(null);
    }
  };

  // Color palette for album covers without photos
  const coverColors = [
    "from-bloom-300 to-bloom-500",
    "from-petal-300 to-petal-500",
    "from-sage-300 to-sage-500",
    "from-bloom-400 to-petal-400",
    "from-sage-400 to-bloom-400",
    "from-petal-400 to-sage-400",
  ];

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-night-900">
              Albums
            </h1>
            <p className="text-sm text-night-500 mt-1">
              {albums.length} saved albums
            </p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="btn-primary flex items-center gap-2 text-sm"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Create Album
          </button>
        </div>

        {/* Loading */}
        {loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="rounded-2xl bg-white/60 animate-pulse h-64"
                style={{ animationDelay: `${i * 100}ms` }}
              />
            ))}
          </div>
        )}

        {/* Empty state */}
        {!loading && albums.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-20"
          >
            <svg className="w-16 h-16 mx-auto mb-6 text-bloom-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
            <h2 className="font-display text-2xl font-bold text-night-900 mb-3">
              No Albums Yet
            </h2>
            <p className="text-night-500 max-w-md mx-auto mb-8">
              Create albums to group your precious photos.
            </p>
            <button
              onClick={() => setShowCreate(true)}
              className="btn-primary inline-flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Create First Album
            </button>
          </motion.div>
        )}

        {/* Albums Grid */}
        {!loading && albums.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <AnimatePresence>
              {albums.map((album, i) => (
                <motion.div
                  key={album.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="relative"
                >
                  <Link
                    href={`/albums/${album.id}`}
                    className="group block glass-card glass-card-hover overflow-hidden"
                  >
                    {/* Cover */}
                    <div className="aspect-[16/10] relative overflow-hidden">
                      {album.photos.length > 0 ? (
                        <div className="grid grid-cols-2 gap-0.5 w-full h-full">
                          {album.photos.slice(0, 4).map((photo) => (
                            <div key={photo.id} className={`relative overflow-hidden ${album.photos.length === 1 ? "col-span-2 row-span-2" : ""}`}>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={photo.url}
                                alt="Album cover"
                                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                                loading="lazy"
                              />
                            </div>
                          ))}
                          {album.photos.length < 4 &&
                            Array.from({ length: 4 - album.photos.length }).map((_, k) => (
                              <div
                                key={`empty-${k}`}
                                className="bg-gradient-to-br from-bloom-100 to-petal-100"
                              />
                            ))}
                        </div>
                      ) : (
                        <div className={`w-full h-full bg-gradient-to-br ${coverColors[i % coverColors.length]} flex items-center justify-center`}>
                          <svg className="w-10 h-10 opacity-50 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                          </svg>
                        </div>
                      )}

                      {/* Overlay on hover */}
                      <div className="absolute inset-0 bg-night-900/0 group-hover:bg-night-900/20 transition-colors duration-300" />
                    </div>

                    {/* Album info */}
                    <div className="p-4">
                      <h3 className="font-display text-lg font-semibold text-night-800 group-hover:text-bloom-600 transition-colors">
                        {album.name}
                      </h3>
                      {album.description && (
                        <p className="text-sm text-night-500 mt-0.5 line-clamp-2">
                          {album.description}
                        </p>
                      )}
                      <div className="flex items-center justify-between mt-3">
                        <span className="text-xs text-night-400">
                          {album._count.photos} photos
                        </span>
                        <span className="text-xs text-night-400">
                          {formatRelativeTime(album.updatedAt)}
                        </span>
                      </div>
                    </div>
                  </Link>
                  
                  {/* Action buttons */}
                  {session?.user && (session.user as { id?: string }).id === album.user.id && (
                    <div className="absolute top-3 right-3 flex gap-1 z-10 pointer-events-auto">
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          setEditingAlbum(album);
                        }}
                        className="p-1.5 rounded-lg bg-white/80 hover:bg-white text-bloom-600 shadow-sm backdrop-blur-sm transition-all"
                        title="Edit Album"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                        </svg>
                      </button>
                      <button
                        onClick={(e) => handleDelete(e, album.id)}
                        disabled={deletingId === album.id}
                        className="p-1.5 rounded-lg bg-white/80 hover:bg-white text-red-600 shadow-sm backdrop-blur-sm transition-all disabled:opacity-50"
                        title="Delete Album"
                      >
                        {deletingId === album.id ? (
                          <div className="w-4 h-4 border-2 border-red-200 border-t-red-600 rounded-full animate-spin" />
                        ) : (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        )}
                      </button>
                    </div>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Create Album Modal */}
      <AnimatePresence>
        {showCreate && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4"
            onClick={() => !creating && setShowCreate(false)}
          >
            <div className="absolute inset-0 bg-night-900/40 backdrop-blur-sm" />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative glass-card p-6 w-full max-w-md"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-display text-xl font-bold text-night-900">
                  Create New Album
                </h2>
                <button
                  onClick={() => setShowCreate(false)}
                  disabled={creating}
                  className="p-1.5 rounded-lg text-night-400 hover:text-night-600 hover:bg-night-100 transition-all"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm text-center"
                >
                  {error}
                </motion.div>
              )}

              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-night-700 mb-1.5">
                    Album Name
                  </label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="input-field"
                    placeholder="e.g., Bali Vacation 2024"
                    required
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-night-700 mb-1.5">
                    Description (optional)
                  </label>
                  <textarea
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    className="input-field resize-none"
                    placeholder="Tell us about this album..."
                    rows={3}
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreate(false)}
                    disabled={creating}
                    className="btn-secondary flex-1 py-2.5"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creating || !newName.trim()}
                    className="btn-primary flex-1 py-2.5 flex items-center justify-center gap-2"
                  >
                    {creating ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>Create Album</>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {editingAlbum && (
        <EditAlbumModal
          isOpen={true}
          onClose={() => setEditingAlbum(null)}
          album={editingAlbum}
          onSuccess={() => {
            setEditingAlbum(null);
            fetchAlbums();
          }}
        />
      )}
    </DashboardLayout>
  );
}

export default function AlbumsPage() {
  return (
    <SessionProvider>
      <AlbumsContent />
    </SessionProvider>
  );
}
