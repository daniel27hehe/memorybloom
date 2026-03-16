"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUploadComplete: () => void;
  defaultAlbumId?: string;
  hideAlbumSelector?: boolean;
}

interface PreviewFile {
  file: File;
  preview: string;
  caption: string;
}

interface Album {
  id: string;
  name: string;
}

export default function UploadModal({ isOpen, onClose, onUploadComplete, defaultAlbumId, hideAlbumSelector }: UploadModalProps) {
  const [files, setFiles] = useState<PreviewFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState("");
  const [albums, setAlbums] = useState<Album[]>([]);
  const [selectedAlbumId, setSelectedAlbumId] = useState(defaultAlbumId || "");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch albums for selector
  useEffect(() => {
    if (!isOpen || hideAlbumSelector) return;
    fetch("/api/albums")
      .then((r) => r.json())
      .then((data) => {
        if (data.albums) setAlbums(data.albums);
      })
      .catch(() => {});
  }, [isOpen, hideAlbumSelector]);

  useEffect(() => {
    setSelectedAlbumId(defaultAlbumId || "");
  }, [isOpen, defaultAlbumId]);

  const handleFiles = useCallback((newFiles: FileList | File[]) => {
    const imageFiles = Array.from(newFiles).filter((f) =>
      f.type.startsWith("image/")
    );
    const previews: PreviewFile[] = imageFiles.map((file) => ({
      file,
      preview: URL.createObjectURL(file),
      caption: "",
    }));
    setFiles((prev) => [...prev, ...previews]);
    setError("");
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles]
  );

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  const removeFile = (index: number) => {
    setFiles((prev) => {
      URL.revokeObjectURL(prev[index].preview);
      return prev.filter((_, i) => i !== index);
    });
  };

  const updateCaption = (index: number, caption: string) => {
    setFiles((prev) =>
      prev.map((f, i) => (i === index ? { ...f, caption } : f))
    );
  };

  const handleUpload = async () => {
    if (files.length === 0) return;
    setUploading(true);
    setError("");
    setUploadProgress(0);

    try {
      for (let i = 0; i < files.length; i++) {
        const formData = new FormData();
        formData.append("file", files[i].file);
        formData.append("caption", files[i].caption);
        // Always use selectedAlbumId (which defaults to defaultAlbumId if hidden)
        if (selectedAlbumId) {
          formData.append("albumId", selectedAlbumId);
        }

        const res = await fetch("/api/photos", {
          method: "POST",
          body: formData,
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Upload gagal");
        }

        setUploadProgress(Math.round(((i + 1) / files.length) * 100));
      }

      files.forEach((f) => URL.revokeObjectURL(f.preview));
      setFiles([]);
      onUploadComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload gagal");
    } finally {
      setUploading(false);
    }
  };

  const handleClose = () => {
    if (uploading) return;
    files.forEach((f) => URL.revokeObjectURL(f.preview));
    setFiles([]);
    setError("");
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          onClick={handleClose}
        >
          <div className="absolute inset-0 bg-night-900/40 backdrop-blur-sm" />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.3 }}
            className="relative glass-card p-6 w-full max-w-lg max-h-[85vh] overflow-y-auto custom-scroll"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-xl font-bold text-night-900">
                Upload Photo
              </h2>
              <button
                onClick={handleClose}
                disabled={uploading}
                className="p-1.5 rounded-lg text-night-400 hover:text-night-600 hover:bg-night-100 transition-all"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Error */}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm text-center"
              >
                {error}
              </motion.div>
            )}

            {/* Album selector */}
            {!hideAlbumSelector && (
              <div className="mb-4">
                <label className="block text-sm font-medium text-night-700">
                  Select Album (Optional)
                </label>
                <select
                  value={selectedAlbumId}
                  onChange={(e) => setSelectedAlbumId(e.target.value)}
                  disabled={uploading}
                  className="w-full px-3 py-2.5 rounded-xl bg-white/60 border border-bloom-100 text-sm text-night-700 focus:outline-none focus:ring-1 focus:ring-bloom-300 transition-all"
                >
                  <option value="">No Album (Keep in Feed only)</option>
                  {albums.map((album) => (
                    <option key={album.id} value={album.id}>
                      {album.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Drop Zone */}
            {files.length === 0 && (
              <div
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all duration-300 ${
                  isDragging
                    ? "border-bloom-400 bg-bloom-50/50 scale-[1.02]"
                    : "border-bloom-200/50 hover:border-bloom-300 hover:bg-bloom-50/30"
                }`}
              >
                <svg className="w-10 h-10 mx-auto mb-3 text-bloom-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <p className="font-medium text-night-700 mt-2">
                  Drag & drop photo here
                </p>
                <p className="text-sm text-night-500 mb-2">
                  or click to select a file
                </p>
                <p className="text-xs text-night-400">
                  JPG, PNG, WebP (max. 10MB per file)
                </p>
              </div>
            )}

            {/* File Previews */}
            {files.length > 0 && (
              <div className="space-y-3">
                {files.map((f, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex gap-3 p-3 rounded-xl bg-white/50 border border-bloom-100"
                  >
                    <div className="w-20 h-20 rounded-lg overflow-hidden flex-shrink-0">
                      <img src={f.preview} alt="Upload preview" className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-night-400 truncate mb-1.5">{f.file.name}</p>
                      <input
                        type="text"
                        value={f.caption}
                        onChange={(e) => updateCaption(i, e.target.value)}
                        placeholder="Write a story about this photo..."
                        className="w-full px-3 py-1.5 rounded-lg bg-white/60 border border-bloom-100 text-sm text-night-700 placeholder:text-night-300 focus:outline-none focus:ring-1 focus:ring-bloom-300 transition-all"
                      />
                    </div>
                    <button
                      onClick={() => removeFile(i)}
                      disabled={uploading}
                      className="self-start p-1 rounded text-night-300 hover:text-red-500 transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </motion.div>
                ))}

                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="w-full py-2.5 rounded-xl border border-dashed border-bloom-200 text-bloom-500 text-sm font-medium hover:bg-bloom-50/30 transition-all"
                >
                  + Add another photo
                </button>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => e.target.files && handleFiles(e.target.files)}
              className="hidden"
            />

            {/* Upload Progress */}
            {uploading && (
              <div className="mt-4">
                <div className="h-2 bg-night-100 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full bg-gradient-to-r from-bloom-400 to-bloom-600 rounded-full"
                    initial={{ width: 0 }}
                    animate={{ width: `${uploadProgress}%` }}
                    transition={{ duration: 0.3 }}
                  />
                </div>
                <p className="text-xs text-night-400 text-center mt-1.5">
                  Mengupload... {uploadProgress}%
                </p>
              </div>
            )}

            {/* Actions */}
            {files.length > 0 && !uploading && (
              <div className="mt-5 flex gap-3">
                <button onClick={handleClose} className="btn-secondary flex-1 py-2.5">
                  Cancel
                </button>
                <button onClick={handleUpload} className="btn-primary flex-1 py-2.5">
                  Upload {files.length} Photo{files.length !== 1 && "s"}
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
