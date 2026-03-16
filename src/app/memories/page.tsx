"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PhotoCard from "@/components/gallery/PhotoCard";
import PhotoDetailModal from "@/components/gallery/PhotoDetailModal";
import { formatDate } from "@/lib/utils";

interface Photo {
  id: string;
  url: string;
  caption?: string | null;
  createdAt: string;
  user: { id: string; name: string; avatar?: string | null };
  _count: { comments: number; reactions: number };
}

interface SpecialDate {
  id: string;
  title: string;
  description?: string | null;
  date: string;
  recurring: boolean;
  photoUrl?: string | null;
}

function getDaysUntil(dateStr: string, recurring: boolean): number {
  const now = new Date();
  const target = new Date(dateStr);
  
  if (recurring) {
    const thisYear = new Date(now.getFullYear(), target.getMonth(), target.getDate());
    if (thisYear < now) {
      thisYear.setFullYear(now.getFullYear() + 1);
    }
    return Math.ceil((thisYear.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  }
  
  return Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export default function MemoriesPage() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [dates, setDates] = useState<SpecialDate[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [showAddDate, setShowAddDate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newDate, setNewDate] = useState("");
  const [newRecurring, setNewRecurring] = useState(true);
  const [newPhoto, setNewPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  
  const [editingDateId, setEditingDateId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setNewPhoto(file);
      setPhotoPreview(URL.createObjectURL(file));
    }
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [photosRes, datesRes] = await Promise.all([
        fetch("/api/photos?limit=50"),
        fetch("/api/dates"),
      ]);
      const photosData = await photosRes.json();
      const datesData = await datesRes.json();

      if (photosData.photos) setPhotos(photosData.photos);
      if (datesData.dates) setDates(datesData.dates);
    } catch (err) {
      console.error("Fetch memories error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Group photos by full date (day-month-year)
  const groupedPhotos = useMemo(() => {
    const groups: Record<string, Photo[]> = {};
    photos.forEach((p) => {
      const d = new Date(p.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(p);
    });
    // Sort keys descending
    return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a));
  }, [photos]);

  const formatDateKey = (key: string) => {
    const [yearStr, monthStr, dayStr] = key.split("-");
    return new Intl.DateTimeFormat("en-US", { day: "numeric", month: "long", year: "numeric" }).format(
      new Date(parseInt(yearStr), parseInt(monthStr) - 1, parseInt(dayStr))
    );
  };

  const formatDayAbbr = (key: string) => {
    const [, , day] = key.split("-");
    return String(parseInt(day));
  };

  const handleAddDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDate) return;
    setCreating(true);

    try {
      const formData = new FormData();
      formData.append("title", newTitle);
      formData.append("description", newDesc);
      formData.append("date", newDate);
      formData.append("recurring", newRecurring ? "true" : "false");
      if (newPhoto) {
        formData.append("file", newPhoto);
      }

      const res = await fetch("/api/dates", {
        method: "POST",
        body: formData,
      });

      if (res.ok) {
        setNewTitle("");
        setNewDesc("");
        setNewDate("");
        setNewRecurring(true);
        setNewPhoto(null);
        if (photoPreview) URL.revokeObjectURL(photoPreview);
        setPhotoPreview(null);
        setShowAddDate(false);
        fetchData();
      }
    } catch (err) {
      console.error("Add date error:", err);
    } finally {
      setCreating(false);
    }
  };

  const handleEditClick = (date: SpecialDate) => {
    setEditingDateId(date.id);
    setNewTitle(date.title);
    setNewDesc(date.description || "");
    setNewDate(new Date(date.date).toISOString().split('T')[0]);
    setNewRecurring(date.recurring);
    setNewPhoto(null);
    setPhotoPreview(date.photoUrl || null);
    setShowAddDate(true);
  };

  const handleDeleteDate = async (id: string) => {
    if (!confirm("Are you sure you want to delete this special date?")) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/dates/${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchData();
      }
    } catch (err) {
      console.error("Delete date error:", err);
    } finally {
      setDeletingId(null);
    }
  };

  const handleUpdateDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDateId || !newTitle.trim() || !newDate) return;
    setCreating(true);

    try {
      const formData = new FormData();
      formData.append("title", newTitle);
      formData.append("description", newDesc);
      formData.append("date", newDate);
      formData.append("recurring", newRecurring ? "true" : "false");
      if (newPhoto) {
        formData.append("file", newPhoto);
      } else if (photoPreview === null) {
        // If they cleared the preview and didn't select a new file, remove it
        formData.append("removePhoto", "true");
      }

      const res = await fetch(`/api/dates/${editingDateId}`, {
        method: "PUT",
        body: formData,
      });

      if (res.ok) {
        setNewTitle("");
        setNewDesc("");
        setNewDate("");
        setNewRecurring(true);
        setNewPhoto(null);
        if (photoPreview && photoPreview.startsWith("blob:")) {
          URL.revokeObjectURL(photoPreview);
        }
        setPhotoPreview(null);
        setEditingDateId(null);
        setShowAddDate(false);
        fetchData();
      }
    } catch (err) {
      console.error("Update date error:", err);
    } finally {
      setCreating(false);
    }
  };

  // Upcoming special dates
  const upcomingDates = useMemo(() => {
    return dates
      .map((d) => ({ ...d, daysLeft: getDaysUntil(d.date, d.recurring) }))
      .filter((d) => d.daysLeft >= 0)
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 5);
  }, [dates]);

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-night-900">
              Memories
            </h1>
            <p className="text-sm text-night-500 mt-1">
              Timeline of precious moments
            </p>
          </div>
        </div>

        {/* Special Dates / Upcoming */}
        {upcomingDates.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-10"
          >
            <h2 className="font-display text-lg font-semibold text-night-800 mb-4 flex items-center gap-2">
              Upcoming Special Dates
            </h2>
            <div className="flex gap-3 overflow-x-auto pb-2 custom-scroll">
              {upcomingDates.map((d) => (
                <div
                  key={d.id}
                  className="relative glass-card p-4 min-w-[200px] flex-shrink-0 group"
                >
                  <div className="flex items-start justify-between mb-2 pr-16">
                    <span className="text-2xl">
                      {d.daysLeft === 0 ? "🎂" : d.daysLeft <= 7 ? "🔔" : "⏳"}
                    </span>
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                        d.daysLeft === 0
                          ? "bg-bloom-100 text-bloom-700"
                          : d.daysLeft <= 7
                          ? "bg-petal-100 text-petal-700"
                          : "bg-night-100 text-night-600"
                      }`}
                    >
                      {d.daysLeft === 0 ? "Today!" : `${d.daysLeft} days left`}
                    </span>
                  </div>
                  <h3 className="font-semibold text-night-800 text-sm">{d.title}</h3>
                  {d.description && (
                    <p className="text-xs text-night-500 mt-0.5">{d.description}</p>
                  )}
                  {d.photoUrl && (
                    <div className="mt-3 w-full h-28 rounded-lg overflow-hidden shrink-0">
                      <img src={d.photoUrl} alt={d.title || "Special date photo"} className="w-full h-full object-cover" />
                    </div>
                  )}
                  <p className="text-xs text-night-400 mt-2">
                    {formatDate(d.date)}
                    {d.recurring && " • Recurring"}
                  </p>

                  {/* Action buttons — always visible */}
                  <div className="absolute top-3 right-3 flex gap-1">
                    <button
                      onClick={() => handleEditClick(d)}
                      className="p-1.5 rounded-lg bg-white/80 hover:bg-white text-bloom-600 shadow-sm backdrop-blur-sm transition-all"
                      title="Edit"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                    </button>
                    <button
                      onClick={() => handleDeleteDate(d.id)}
                      disabled={deletingId === d.id}
                      className="p-1.5 rounded-lg bg-white/80 hover:bg-white text-red-600 shadow-sm backdrop-blur-sm transition-all disabled:opacity-50"
                      title="Delete"
                    >
                      {deletingId === d.id ? (
                        <div className="w-3.5 h-3.5 border-2 border-red-200 border-t-red-600 rounded-full animate-spin" />
                      ) : (
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>
              ))}

              {/* Add date card */}
              <button
                onClick={() => {
                  setEditingDateId(null);
                  setNewTitle("");
                  setNewDesc("");
                  setNewDate("");
                  setNewRecurring(true);
                  setNewPhoto(null);
                  setPhotoPreview(null);
                  setShowAddDate(true);
                }}
                className="glass-card p-4 min-w-[200px] flex-shrink-0 flex flex-col items-center justify-center gap-2 border-2 border-dashed border-bloom-200/50 hover:border-bloom-300 hover:bg-bloom-50/30 transition-all cursor-pointer"
              >
                <svg className="w-6 h-6 text-bloom-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                <span className="text-xs text-bloom-500 font-medium">Add Date</span>
              </button>
            </div>
          </motion.div>
        )}

        {/* Show add date card if no dates yet */}
        {upcomingDates.length === 0 && !loading && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-10"
          >
            <div className="glass-card p-6 text-center">
              <svg className="w-10 h-10 mx-auto mb-3 text-bloom-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <h3 className="font-display font-semibold text-night-800 mb-1">
                Mark Special Date
              </h3>
              <p className="text-sm text-night-500 mb-4">
                Add anniversaries, birthdays, or other important moments
              </p>
              <button
                onClick={() => {
                  setEditingDateId(null);
                  setNewTitle("");
                  setNewDesc("");
                  setNewDate("");
                  setNewRecurring(true);
                  setNewPhoto(null);
                  setPhotoPreview(null);
                  setShowAddDate(true);
                }}
                className="btn-primary text-sm"
              >
                Add Special Date
              </button>
            </div>
          </motion.div>
        )}

        {/* Loading */}
        {loading && (
          <div className="space-y-8">
            {[1, 2].map((i) => (
              <div key={i}>
                <div className="h-6 w-40 bg-white/60 rounded animate-pulse mb-4" />
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {Array.from({ length: 4 }).map((_, j) => (
                    <div key={j} className="aspect-square rounded-2xl bg-white/60 animate-pulse" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty state */}
        {!loading && photos.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-16"
          >
            <svg className="w-16 h-16 mx-auto mb-6 text-bloom-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
            <h2 className="font-display text-2xl font-bold text-night-900 mb-3">
              No Memories Yet
            </h2>
            <p className="text-night-500 max-w-md mx-auto">
              Upload photos to the Feed to start building your timeline of memories.
            </p>
          </motion.div>
        )}

        {/* Timeline – grouped by month */}
        {!loading && groupedPhotos.length > 0 && (
          <div className="space-y-10">
            {groupedPhotos.map(([monthKey, monthPhotos]) => (
              <motion.div
                key={monthKey}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
              >
                {/* Date header */}
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-bloom-400 to-petal-400 flex items-center justify-center text-white text-base font-bold shadow-sm">
                    {formatDayAbbr(monthKey)}
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-night-800 capitalize">
                      {formatDateKey(monthKey)}
                    </h3>
                    <p className="text-xs text-night-400">{monthPhotos.length} photos</p>
                  </div>
                </div>

                {/* Photos grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                  {monthPhotos.map((photo) => (
                    <PhotoCard
                      key={photo.id}
                      photo={photo}
                      onClick={() => setSelectedPhotoId(photo.id)}
                    />
                  ))}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      <PhotoDetailModal
        photoId={selectedPhotoId}
        isOpen={!!selectedPhotoId}
        onClose={() => setSelectedPhotoId(null)}
        onUpdate={() => fetchData()}
      />

      {/* Add Special Date Modal */}
      <AnimatePresence>
        {showAddDate && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4"
            onClick={() => !creating && setShowAddDate(false)}
          >
            <div className="absolute inset-0 bg-night-900/40 backdrop-blur-sm" />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative glass-card p-6 w-full max-w-md max-h-[90vh] overflow-y-auto custom-scroll"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-display text-xl font-bold text-night-900">
                  {editingDateId ? "Edit Special Date" : "New Special Date"}
                </h2>
                <button
                  onClick={() => setShowAddDate(false)}
                  className="p-1.5 rounded-lg text-night-400 hover:text-night-600 hover:bg-night-100 transition-all"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <form onSubmit={editingDateId ? handleUpdateDate : handleAddDate} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-night-700 mb-1.5">
                    Title
                  </label>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="input-field"
                    placeholder="e.g., 2nd Anniversary"
                    required
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-night-700 mb-1.5">
                    Description (optional)
                  </label>
                  <input
                    type="text"
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    className="input-field"
                    placeholder="Short note..."
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-night-700 mb-1.5">
                    Date
                  </label>
                  <input
                    type="date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="input-field"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-night-700 mb-1.5">
                    Photo (optional)
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  {photoPreview ? (
                    <div className="relative w-full h-32 rounded-xl overflow-hidden border border-bloom-100 group">
                      <img src={photoPreview} alt="Preview photo" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 backdrop-blur-sm">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-3 py-1.5 bg-white/20 hover:bg-white/40 text-white rounded-lg text-xs font-medium backdrop-blur-md transition-all"
                        >
                          Change
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setNewPhoto(null);
                            if (photoPreview && photoPreview.startsWith("blob:")) {
                              URL.revokeObjectURL(photoPreview);
                            }
                            setPhotoPreview(null);
                          }}
                          className="px-3 py-1.5 bg-red-500/80 hover:bg-red-500 text-white rounded-lg text-xs font-medium backdrop-blur-md transition-all"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full py-4 rounded-xl border-2 border-dashed border-bloom-200 text-bloom-500 hover:border-bloom-300 hover:bg-bloom-50/50 transition-all flex flex-col items-center gap-2"
                    >
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                      </svg>
                      <span className="text-sm font-medium">Upload photo for this moment</span>
                    </button>
                  )}
                </div>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newRecurring}
                    onChange={(e) => setNewRecurring(e.target.checked)}
                    className="w-4 h-4 rounded border-bloom-300 text-bloom-500 focus:ring-bloom-400"
                  />
                  <span className="text-sm text-night-600">Repeats every year</span>
                </label>
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddDate(false)}
                    disabled={creating}
                    className="btn-secondary flex-1 py-2.5"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creating || !newTitle.trim() || !newDate}
                    className="btn-primary flex-1 py-2.5 flex items-center justify-center gap-2"
                  >
                    {creating ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>Save</>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </DashboardLayout>
  );
}
