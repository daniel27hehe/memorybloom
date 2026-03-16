"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { formatRelativeTime } from "@/lib/utils";
import { useSession } from "next-auth/react";

interface PhotoDetailModalProps {
  photoId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdate?: () => void; // Added callback to refresh parent lists
}

interface PhotoDetail {
  id: string;
  url: string;
  caption?: string | null;
  tags?: string | null;
  location?: string | null;
  albumId?: string | null;
  createdAt: string;
  user: { id: string; name: string; avatar?: string | null };
  comments: CommentData[];
  reactions: ReactionData[];
  _count: { comments: number; reactions: number };
}

interface CommentData {
  id: string;
  content: string;
  createdAt: string;
  user: { id: string; name: string; avatar?: string | null };
  replies: CommentData[];
}

interface ReactionData {
  emoji: string;
  count: number;
  users: { id: string; name: string }[];
  hasReacted: boolean;
}

interface Album {
  id: string;
  name: string;
}

const EMOJIS = ["❤️", "😍", "😂", "😢", "🔥"];

export default function PhotoDetailModal({ photoId, isOpen, onClose, onUpdate }: PhotoDetailModalProps) {
  const { data: session } = useSession();
  const currentUserId = session?.user?.id;

  const [photo, setPhoto] = useState<PhotoDetail | null>(null);
  const [reactions, setReactions] = useState<ReactionData[]>([]);
  const [comments, setComments] = useState<CommentData[]>([]);
  const [newComment, setNewComment] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  // Edit states
  const [showMenu, setShowMenu] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editCaption, setEditCaption] = useState("");
  const [showAlbumMove, setShowAlbumMove] = useState(false);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [selectedAlbumId, setSelectedAlbumId] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);

  const fetchPhoto = useCallback(async () => {
    if (!photoId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/photos/${photoId}`);
      const data = await res.json();
      if (data.photo) {
        setPhoto(data.photo);
        setComments(data.photo.comments || []);
        setEditCaption(data.photo.caption || "");
        setSelectedAlbumId(data.photo.albumId || "");
      }
    } catch (err) {
      console.error("Fetch photo error:", err);
    } finally {
      setLoading(false);
    }
  }, [photoId]);

  const fetchReactions = useCallback(async () => {
    if (!photoId) return;
    try {
      const res = await fetch(`/api/photos/${photoId}/reactions`);
      const data = await res.json();
      if (data.reactions) setReactions(data.reactions);
    } catch (err) {
      console.error("Fetch reactions error:", err);
    }
  }, [photoId]);

  const fetchAlbums = useCallback(async () => {
    try {
      const res = await fetch("/api/albums");
      const data = await res.json();
      if (data.albums) setAlbums(data.albums);
    } catch (err) {
      console.error("Fetch albums error:", err);
    }
  }, []);

  useEffect(() => {
    if (isOpen && photoId) {
      fetchPhoto();
      fetchReactions();
      fetchAlbums();
    }
  }, [isOpen, photoId, fetchPhoto, fetchReactions, fetchAlbums]);

  // Click outside menu closer
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleReaction = async (emoji: string) => {
    try {
      await fetch(`/api/photos/${photoId}/reactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emoji }),
      });
      fetchReactions();
    } catch (err) {
      console.error("Reaction error:", err);
    }
    setShowEmojiPicker(false);
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/photos/${photoId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newComment }),
      });
      const data = await res.json();
      if (data.comment) {
        setComments((prev) => [data.comment, ...prev]);
        setNewComment("");
      }
    } catch (err) {
      console.error("Comment error:", err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this photo?")) return;
    try {
      const res = await fetch(`/api/photos/${photoId}`, { method: "DELETE" });
      if (res.ok) {
        if (onUpdate) onUpdate();
        handleClose();
      } else {
        alert("Failed to delete photo");
      }
    } catch (err) {
      console.error("Delete error:", err);
      alert("Error deleting photo");
    }
  };

  const handleUpdatePhoto = async (updates: { caption?: string; albumId?: string | null }) => {
    try {
      setLoading(true);
      const res = await fetch(`/api/photos/${photoId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });

      if (res.ok) {
        await fetchPhoto();
        if (onUpdate) onUpdate();
      } else {
        alert("Failed to update photo");
      }
    } catch (err) {
      console.error("Update error:", err);
      alert("Error updating photo");
    } finally {
      setLoading(false);
      setIsEditing(false);
      setShowAlbumMove(false);
      setShowMenu(false);
    }
  };

  const saveCaption = () => {
    if (photo?.caption === editCaption) {
      setIsEditing(false);
      return;
    }
    handleUpdatePhoto({ caption: editCaption });
  };

  const moveAlbum = () => {
    handleUpdatePhoto({ albumId: selectedAlbumId === "" ? null : selectedAlbumId });
  };

  const handleClose = () => {
    setPhoto(null);
    setReactions([]);
    setComments([]);
    setShowEmojiPicker(false);
    setShowMenu(false);
    setIsEditing(false);
    setShowAlbumMove(false);
    onClose();
  };

  const isOwner = currentUserId === photo?.user.id;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-3 md:p-6"
          onClick={handleClose}
        >
          <div className="absolute inset-0 bg-night-900/60 backdrop-blur-md" />

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.3 }}
            className="relative w-full max-w-5xl h-[95vh] sm:h-[90vh] glass-card flex flex-col md:flex-row overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close button */}
            <button
              onClick={handleClose}
              className="absolute top-3 right-3 z-[110] p-2 rounded-full bg-night-900/50 text-white hover:bg-night-900/80 backdrop-blur-md transition-all"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            {/* Photo */}
            <div className="flex-1 bg-night-950 flex items-center justify-center relative min-h-[40%] md:min-h-0">
              {loading && !photo ? (
                <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
              ) : photo ? (
                <>
                  <img
                    src={photo.url}
                    alt={photo.caption || "Photo detail"}
                    className="max-w-full h-full object-contain p-2"
                  />
                  {/* Image overlay with options menu */}
                  {isOwner && (
                    <div className="absolute top-3 left-3 z-[110]" ref={menuRef}>
                      <button
                        onClick={() => setShowMenu(!showMenu)}
                        className="p-2 rounded-full bg-night-900/50 text-white hover:bg-night-900/80 backdrop-blur-md transition-all"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                        </svg>
                      </button>

                      <AnimatePresence>
                        {showMenu && (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: -10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: -10 }}
                            className="absolute top-full left-0 mt-2 w-48 rounded-xl bg-white/90 backdrop-blur-xl shadow-xl border border-white/20 overflow-hidden"
                          >
                            <button
                              onClick={() => { setIsEditing(true); setShowMenu(false); setShowAlbumMove(false); }}
                              className="w-full text-left px-4 py-2.5 text-sm md:text-xs text-night-700 hover:bg-bloom-50 transition-colors flex items-center gap-2"
                            >
                              ✏️ Edit Caption
                            </button>
                            <button
                              onClick={() => { setShowAlbumMove(true); setShowMenu(false); setIsEditing(false); }}
                              className="w-full text-left px-4 py-2.5 text-sm md:text-xs text-night-700 hover:bg-bloom-50 transition-colors flex items-center gap-2"
                            >
                              📁 Move to Album
                            </button>
                            <div className="h-px bg-night-100 mx-2" />
                            <button
                              onClick={() => { setShowMenu(false); handleDelete(); }}
                              className="w-full text-left px-4 py-2.5 text-sm md:text-xs text-red-600 hover:bg-red-50 transition-colors flex items-center gap-2"
                            >
                              🗑️ Delete Photo
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </>
              ) : null}
            </div>

            {/* Details panel */}
            <div className="md:w-80 lg:w-[400px] flex flex-col bg-white/90 backdrop-blur-xl border-t md:border-l md:border-t-0 border-white/20 h-[60%] md:h-full overflow-hidden">
              {photo && (
                <>
                  {/* User info & Caption */}
                  <div className="p-4 md:p-5 border-b border-bloom-100/50">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-bloom-300 to-petal-300 flex items-center justify-center text-white text-sm font-medium shadow-sm">
                        {photo.user.avatar ? (
                          <img src={photo.user.avatar} alt="User avatar" className="w-full h-full rounded-full object-cover" />
                        ) : (
                          photo.user.name?.charAt(0)?.toUpperCase()
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-night-800">{photo.user.name}</p>
                        <p className="text-xs text-night-400">{formatRelativeTime(photo.createdAt)}</p>
                      </div>
                    </div>

                    {/* Editor for Caption */}
                    {isEditing ? (
                      <div className="mt-3">
                        <textarea
                          value={editCaption}
                          onChange={(e) => setEditCaption(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-bloom-200 text-sm text-night-800 focus:outline-none focus:ring-2 focus:ring-bloom-300 resize-none"
                          rows={3}
                          autoFocus
                        />
                        <div className="flex items-center justify-end gap-2 mt-2">
                          <button
                            onClick={() => { setIsEditing(false); setEditCaption(photo.caption || ""); }}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium text-night-500 hover:bg-night-100 transition-colors"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={saveCaption}
                            disabled={loading}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-bloom-500 text-white hover:bg-bloom-600 transition-colors"
                          >
                            {loading ? "Saving..." : "Save"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      photo.caption && (
                        <p className="mt-4 text-sm text-night-700 leading-relaxed whitespace-pre-wrap">{photo.caption}</p>
                      )
                    )}

                    {/* Editor for Album */}
                    {showAlbumMove && (
                      <div className="mt-3 p-3 rounded-xl bg-night-50 border border-night-100">
                        <p className="text-xs font-medium text-night-700 mb-2">Move to Album:</p>
                        <select
                          value={selectedAlbumId}
                          onChange={(e) => setSelectedAlbumId(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-night-200 text-sm text-night-800 focus:outline-none focus:border-bloom-300"
                        >
                          <option value="">No album (Feed only)</option>
                          {albums.map((a) => (
                            <option key={a.id} value={a.id}>
                              📁 {a.name}
                            </option>
                          ))}
                        </select>
                        <div className="flex items-center justify-end gap-2 mt-2">
                          <button
                            onClick={() => { setShowAlbumMove(false); setSelectedAlbumId(photo.albumId || ""); }}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium text-night-500 hover:bg-night-100 transition-colors"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={moveAlbum}
                            disabled={loading}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-bloom-500 text-white hover:bg-bloom-600 transition-colors"
                          >
                            {loading ? "Moving..." : "Move"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Reactions */}
                  <div className="px-4 md:px-5 py-3 border-b border-bloom-100/50 bg-white/40">
                    <div className="flex items-center gap-2 flex-wrap">
                      {reactions.map((r) => (
                        <button
                          key={r.emoji}
                          onClick={() => handleReaction(r.emoji)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm transition-all shadow-sm ${
                            r.hasReacted
                              ? "bg-bloom-100 border border-bloom-300 text-bloom-700 scale-105"
                              : "bg-white border border-night-100 text-night-600 hover:bg-bloom-50"
                          }`}
                        >
                          <span>{r.emoji}</span>
                          <span className="font-medium">{r.count}</span>
                        </button>
                      ))}
                      <div className="relative">
                        <button
                          onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                          className="w-8 h-8 rounded-full bg-white border border-night-100 flex items-center justify-center text-night-500 hover:bg-bloom-50 hover:text-bloom-500 transition-all text-sm shadow-sm"
                        >
                          +
                        </button>
                        <AnimatePresence>
                          {showEmojiPicker && (
                            <motion.div
                              initial={{ opacity: 0, scale: 0.9, y: 10 }}
                              animate={{ opacity: 1, scale: 1, y: 0 }}
                              exit={{ opacity: 0, scale: 0.9, y: 10 }}
                              className="absolute bottom-full left-0 mb-3 flex gap-1 p-2.5 rounded-2xl bg-white shadow-xl border border-bloom-100 z-50"
                            >
                              {EMOJIS.map((emoji) => (
                                <button
                                  key={emoji}
                                  onClick={() => handleReaction(emoji)}
                                  className="w-10 h-10 rounded-xl hover:bg-bloom-50 flex items-center justify-center text-xl transition-all hover:scale-110 active:scale-95"
                                >
                                  {emoji}
                                </button>
                              ))}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  </div>

                  {/* Comments */}
                  <div className="flex-1 overflow-y-auto custom-scroll px-4 md:px-5 py-4 space-y-4">
                    {comments.length === 0 && (
                      <p className="text-center text-sm text-night-400 py-6">
                        No comments yet
                      </p>
                    )}
                    {comments.map((comment) => (
                      <div key={comment.id} className="flex gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-bloom-200 to-petal-200 flex items-center justify-center text-night-600 text-xs font-medium flex-shrink-0 shadow-sm">
                          {comment.user.avatar ? (
                            <img src={comment.user.avatar} alt="Commenter avatar" className="w-full h-full rounded-full object-cover" />
                          ) : (
                            comment.user.name?.charAt(0)?.toUpperCase()
                          )}
                        </div>
                        <div className="flex-1 min-w-0 bg-white/60 rounded-2xl rounded-tl-none px-4 py-2 border border-bloom-100/50 shadow-sm">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="font-semibold text-night-800 text-sm">{comment.user.name}</span>
                            <span className="text-[10px] text-night-400">
                              {formatRelativeTime(comment.createdAt)}
                            </span>
                          </div>
                          <p className="text-sm text-night-600 leading-relaxed">{comment.content}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Comment input */}
                  <form onSubmit={handleComment} className="p-4 md:p-5 border-t border-bloom-100/50 bg-white/60 flex gap-3">
                    <input
                      type="text"
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder="Write a comment..."
                      className="flex-1 px-4 py-2.5 rounded-full bg-white border border-bloom-200 text-sm text-night-800 placeholder:text-night-400 focus:outline-none focus:ring-2 focus:ring-bloom-300 transition-all shadow-sm"
                    />
                    <button
                      type="submit"
                      disabled={!newComment.trim() || submitting}
                      className="w-10 h-10 rounded-full bg-bloom-500 text-white flex items-center justify-center flex-shrink-0 hover:bg-bloom-600 hover:scale-105 transition-all disabled:opacity-50 shadow-md shadow-bloom-500/30"
                    >
                      {submitting ? (
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <svg className="w-4 h-4 rotate-90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                        </svg>
                      )}
                    </button>
                  </form>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
