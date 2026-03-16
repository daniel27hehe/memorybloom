"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";

interface Photo {
  id: string;
  url: string;
  caption?: string | null;
  createdAt: string;
  user: { id: string; name: string; avatar?: string | null };
}

const AMBIENT_TRACKS = [
  { name: "Silence", icon: "🔇", url: null },
  { name: "Romantic Piano", icon: "🎹", url: "https://cdn.pixabay.com/audio/2024/11/26/audio_d60987c7b8.mp3" },
  { name: "Love Guitar", icon: "🎸", url: "https://cdn.pixabay.com/audio/2023/09/27/audio_1033ee5061.mp3" },
  { name: "Romantic Waltz", icon: "🎵", url: "https://cdn.pixabay.com/audio/2022/02/23/audio_ea70ad08e3.mp3" },
];

const INTERVALS = [
  { label: "3 seconds", value: 3000 },
  { label: "5 seconds", value: 5000 },
  { label: "8 seconds", value: 8000 },
  { label: "Manual", value: 0 },
];

export default function SlideshowPage() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [interval, setIntervalMs] = useState(5000);
  const [showControls, setShowControls] = useState(true);
  const [selectedTrack, setSelectedTrack] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const controlsTimeout = useRef<NodeJS.Timeout | null>(null);

  const fetchPhotos = useCallback(async () => {
    try {
      const res = await fetch("/api/photos?limit=100");
      const data = await res.json();
      if (data.photos) setPhotos(data.photos);
    } catch (err) {
      console.error("Fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPhotos();
  }, [fetchPhotos]);

  // Auto-play
  useEffect(() => {
    if (!playing || interval === 0 || photos.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % photos.length);
    }, interval);
    return () => clearInterval(timer);
  }, [playing, interval, photos.length]);

  // Music
  useEffect(() => {
    if (!audioRef.current) return;
    const track = AMBIENT_TRACKS[selectedTrack];
    if (track.url) {
      audioRef.current.src = track.url;
      audioRef.current.loop = true;
      audioRef.current.volume = 0.3;
      audioRef.current.play().catch(() => {});
    } else {
      audioRef.current.pause();
      audioRef.current.src = "";
    }
  }, [selectedTrack]);

  // Auto-hide controls
  const resetControlsTimer = useCallback(() => {
    setShowControls(true);
    if (controlsTimeout.current) clearTimeout(controlsTimeout.current);
    controlsTimeout.current = setTimeout(() => setShowControls(false), 4000);
  }, []);

  useEffect(() => {
    resetControlsTimer();
    return () => {
      if (controlsTimeout.current) clearTimeout(controlsTimeout.current);
    };
  }, [resetControlsTimer]);

  const goNext = useCallback(() => setCurrentIndex((prev) => (prev + 1) % photos.length), [photos.length]);
  const goPrev = useCallback(() => setCurrentIndex((prev) => (prev - 1 + photos.length) % photos.length), [photos.length]);

  // Keyboard navigation
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      resetControlsTimer();
      if (e.key === "ArrowRight" || e.key === " ") goNext();
      else if (e.key === "ArrowLeft") goPrev();
      else if (e.key === "Escape") setShowSettings(false);
      else if (e.key === "p") setPlaying((p) => !p);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [photos.length, resetControlsTimer, goNext, goPrev]);

  const currentPhoto = photos[currentIndex];

  if (loading) {
    return (
      <div className="fixed inset-0 bg-night-950 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-3 border-bloom-300/30 border-t-bloom-400 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-white/60 text-sm">Loading slideshow...</p>
        </div>
      </div>
    );
  }

  if (photos.length === 0) {
    return (
      <div className="fixed inset-0 bg-night-950 flex items-center justify-center">
        <div className="text-center">
          <svg className="w-14 h-14 mx-auto mb-4 text-bloom-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h2 className="text-white text-xl font-display font-semibold mb-2">No Photos Yet</h2>
          <p className="text-white/50 text-sm mb-6">Upload photos first to start the slideshow</p>
          <Link href="/feed" className="btn-primary text-sm">
            Back to Feed
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 bg-night-950 cursor-none"
      onMouseMove={resetControlsTimer}
      onClick={resetControlsTimer}
    >
      <audio ref={audioRef} />

      {/* Photo display */}
      <AnimatePresence mode="wait">
        {currentPhoto && (
          <motion.div
            key={currentPhoto.id}
            initial={{ opacity: 0, scale: 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 1, ease: "easeInOut" }}
            className="absolute inset-0 flex items-center justify-center p-8"
          >
            <img
              src={currentPhoto.url}
              alt={currentPhoto.caption || "Slideshow photo"}
              className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Caption overlay */}
      <AnimatePresence>
        {currentPhoto?.caption && showControls && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute bottom-28 left-1/2 -translate-x-1/2 max-w-lg text-center"
          >
            <p className="text-white/90 text-lg font-display leading-relaxed px-6 py-3 rounded-2xl bg-night-900/40 backdrop-blur-md">
              &ldquo;{currentPhoto.caption}&rdquo;
            </p>
            <p className="text-white/40 text-xs mt-2">
              by {currentPhoto.user.name}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Controls overlay */}
      <AnimatePresence>
        {showControls && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            {/* Top bar */}
            <div className="absolute top-0 left-0 right-0 p-4 flex items-center justify-between bg-gradient-to-b from-night-900/60 to-transparent cursor-auto">
              <Link
                href="/feed"
                className="flex items-center gap-2 text-white/70 hover:text-white transition-colors text-sm"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Back
              </Link>

              <div className="flex items-center gap-2">
                <span className="text-white/50 text-sm">
                  {currentIndex + 1} / {photos.length}
                </span>
                <button
                  onClick={() => setShowSettings(!showSettings)}
                  className="p-2 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-all"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Navigation arrows */}
            <button
              onClick={goPrev}
              className="absolute left-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-night-900/30 text-white/60 hover:text-white hover:bg-night-900/50 backdrop-blur-sm transition-all cursor-pointer"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <button
              onClick={goNext}
              className="absolute right-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-night-900/30 text-white/60 hover:text-white hover:bg-night-900/50 backdrop-blur-sm transition-all cursor-pointer"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>

            {/* Bottom controls */}
            <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-night-900/60 to-transparent cursor-auto">
              {/* Progress dots */}
              <div className="flex items-center justify-center gap-1.5 mb-4">
                {photos.slice(0, 20).map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setCurrentIndex(i)}
                    className={`rounded-full transition-all duration-300 ${
                      i === currentIndex
                        ? "w-8 h-2 bg-bloom-400"
                        : "w-2 h-2 bg-white/30 hover:bg-white/50"
                    }`}
                  />
                ))}
                {photos.length > 20 && (
                  <span className="text-white/30 text-xs ml-1">+{photos.length - 20}</span>
                )}
              </div>

              {/* Play controls */}
              <div className="flex items-center justify-center gap-4">
                <button
                  onClick={() => setPlaying(!playing)}
                  className="p-2 rounded-full bg-white/10 text-white hover:bg-white/20 transition-all"
                >
                  {playing ? (
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  )}
                </button>

                {/* Music indicator */}
                <button
                  onClick={() => setSelectedTrack((prev) => (prev + 1) % AMBIENT_TRACKS.length)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 text-white/70 hover:text-white hover:bg-white/20 transition-all text-xs"
                >
                  <span>{AMBIENT_TRACKS[selectedTrack].icon}</span>
                  <span>{AMBIENT_TRACKS[selectedTrack].name}</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Settings panel */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="absolute top-16 right-4 w-64 rounded-2xl bg-night-900/80 backdrop-blur-xl border border-white/10 p-4 space-y-4 cursor-auto"
          >
            <h3 className="text-white font-semibold text-sm">Slideshow Settings</h3>

            {/* Interval */}
            <div>
              <p className="text-white/50 text-xs mb-2">Speed</p>
              <div className="grid grid-cols-2 gap-1.5">
                {INTERVALS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => {
                      setIntervalMs(opt.value);
                      if (opt.value === 0) setPlaying(false);
                      else setPlaying(true);
                    }}
                    className={`px-2 py-1.5 rounded-lg text-xs transition-all ${
                      interval === opt.value
                        ? "bg-bloom-500 text-white"
                        : "bg-white/10 text-white/60 hover:bg-white/20"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Music */}
            <div>
              <p className="text-white/50 text-xs mb-2">Background Music</p>
              <div className="space-y-1">
                {AMBIENT_TRACKS.map((track, i) => (
                  <button
                    key={i}
                    onClick={() => setSelectedTrack(i)}
                    className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs transition-all ${
                      selectedTrack === i
                        ? "bg-bloom-500/30 text-bloom-300"
                        : "text-white/60 hover:bg-white/10"
                    }`}
                  >
                    <span>{track.icon}</span>
                    <span>{track.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-white/10">
              <p className="text-white/30 text-[10px]">
                Shortcut: Space=next, ←→=nav, P=play/pause, Esc=close
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
