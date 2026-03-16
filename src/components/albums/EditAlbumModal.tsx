import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface Album {
  id: string;
  name: string;
  description?: string | null;
}

interface EditAlbumModalProps {
  isOpen: boolean;
  onClose: () => void;
  album: Album;
  onSuccess: (updatedAlbum: Album) => void;
}

export default function EditAlbumModal({
  isOpen,
  onClose,
  album,
  onSuccess,
}: EditAlbumModalProps) {
  const [name, setName] = useState(album.name);
  const [description, setDescription] = useState(album.description || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/albums/${album.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengubah album");

      onSuccess(data.album);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          onClick={onClose}
        >
          <div className="absolute inset-0 bg-night-900/40 backdrop-blur-sm" />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.3 }}
            className="relative w-full max-w-md glass-card p-6 md:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-xl font-bold text-night-900">
                Edit Album
              </h2>
              <button
                onClick={onClose}
                className="p-2 -mr-2 text-night-400 hover:text-night-600 hover:bg-night-50 rounded-full transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-600 text-sm border border-red-100">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-night-700 mb-1.5">
                  Nama Album *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Mis. Liburan Musim Panas 2024"
                  required
                  className="w-full px-4 py-2.5 rounded-xl bg-white/60 border border-bloom-100 text-night-800 placeholder:text-night-300 focus:outline-none focus:ring-2 focus:ring-bloom-300 transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-night-700 mb-1.5">
                  Deskripsi (opsional)
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ceritakan sedikit tentang album ini..."
                  rows={3}
                  className="w-full px-4 py-2.5 rounded-xl bg-white/60 border border-bloom-100 text-night-800 placeholder:text-night-300 focus:outline-none focus:ring-2 focus:ring-bloom-300 transition-all custom-scroll"
                />
              </div>

              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-bloom-200 text-night-600 font-medium hover:bg-bloom-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !name.trim()}
                  className="flex-1 btn-primary"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mx-auto" />
                  ) : (
                    "Save Changes"
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
