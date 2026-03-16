"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSession } from "next-auth/react";
import { signOut } from "next-auth/react";
import DashboardLayout from "@/components/layout/DashboardLayout";

interface InviteLink {
  id: string;
  token: string;
  maxUses: number;
  uses: number;
  expiresAt: string | null;
  createdAt: string;
}

export default function SettingsPage() {
  return (
    <DashboardLayout>
      <SettingsContent />
    </DashboardLayout>
  );
}

function SettingsContent() {
  const { data: session, update } = useSession();
  const [invites, setInvites] = useState<InviteLink[]>([]);
  const [loadingInvites, setLoadingInvites] = useState(true);
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [showCreateInvite, setShowCreateInvite] = useState(false);
  const [maxUses, setMaxUses] = useState(5);
  const [expiresInDays, setExpiresInDays] = useState(7);

  const fetchInvites = useCallback(async () => {
    try {
      setLoadingInvites(true);
      const res = await fetch("/api/invites");
      const data = await res.json();
      if (data.invites) setInvites(data.invites);
    } catch (err) {
      console.error("Fetch invites error:", err);
    } finally {
      setLoadingInvites(false);
    }
  }, []);

  useEffect(() => {
    fetchInvites();
  }, [fetchInvites]);

  const handleCreateInvite = async () => {
    setCreating(true);
    try {
      const res = await fetch("/api/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ maxUses, expiresInDays }),
      });
      if (res.ok) {
        setShowCreateInvite(false);
        fetchInvites();
      }
    } catch (err) {
      console.error("Create invite error:", err);
    } finally {
      setCreating(false);
    }
  };

  const copyLink = (token: string) => {
    const url = `${window.location.origin}/register?invite=${token}`;
    navigator.clipboard.writeText(url);
    setCopied(token);
    setTimeout(() => setCopied(null), 2000);
  };

  const isExpired = (invite: InviteLink) => {
    if (!invite.expiresAt) return false;
    return new Date(invite.expiresAt) < new Date();
  };

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [localAvatar, setLocalAvatar] = useState<string | null>(null);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingAvatar(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/user/avatar", {
        method: "POST",
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        const newAvatarUrl = data.user.avatar;
        
        // Update local state instantly and force NextAuth token update
        setLocalAvatar(newAvatarUrl);
        await update({
          ...session,
          user: {
            ...session?.user,
            image: newAvatarUrl,
          },
        });
        
        // Minor delay, then reload to ensure Sidebar gets it too
        setTimeout(() => window.location.reload(), 500);
      } else {
        const errorData = await res.json().catch(() => ({}));
        console.error("Upload failed server response:", errorData);
        alert(errorData.error || "Failed to upload avatar");
      }
    } catch (err) {
      console.error("Upload error caught in frontend:", err);
      alert("Error uploading avatar");
    } finally {
      setUploadingAvatar(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-night-900 mb-8">
        Settings
      </h1>

      {/* Profile Section */}
      <section className="glass-card p-6 mb-6">
        <h2 className="font-display text-lg font-semibold text-night-800 mb-4 flex items-center gap-2">
          <svg className="w-5 h-5 text-bloom-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
          Profile
        </h2>
        <div className="flex items-center gap-5">
          <div className="relative group">
            <label className="cursor-pointer block">
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarUpload}
                disabled={uploadingAvatar}
              />
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-bloom-300 to-petal-300 flex items-center justify-center text-white text-3xl font-bold shadow-md overflow-hidden relative">
                {localAvatar || session?.user?.image ? (
                  <img src={localAvatar || session!.user!.image!} alt="Avatar user" className="w-full h-full object-cover" />
                ) : (
                  session?.user?.name?.charAt(0)?.toUpperCase() || "?"
                )}
                
                {/* Hover overlay */}
                <div className="absolute inset-0 bg-night-900/40 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
                
                {uploadingAvatar && (
                  <div className="absolute inset-0 bg-night-900/60 flex items-center justify-center">
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  </div>
                )}
              </div>
            </label>
          </div>
          <div>
            <h3 className="text-xl font-bold text-night-900">
              {session?.user?.name || "Loading..."}
            </h3>
            <p className="text-sm text-night-500 mt-0.5">{session?.user?.email}</p>
            <p className="text-xs text-night-400 mt-2">Click photo to change avatar</p>
          </div>
        </div>
        <div className="mt-6 pt-4 border-t border-bloom-100/50">
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="text-sm text-red-500 hover:text-red-600 font-medium transition-colors flex items-center gap-1.5"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Sign out
          </button>
        </div>
      </section>

      {/* Invite Links */}
      <section className="glass-card p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-semibold text-night-800 flex items-center gap-2">
            <svg className="w-5 h-5 text-bloom-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
            Invite Links
          </h2>
          <button
            onClick={() => setShowCreateInvite(true)}
            className="btn-primary text-sm flex items-center gap-1.5"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Create Link
          </button>
        </div>

        <p className="text-sm text-night-500 mb-4">
          Share invite links so loved ones can join MemoryBloom.
        </p>

        {loadingInvites ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-16 rounded-xl bg-white/40 animate-pulse" />
            ))}
          </div>
        ) : invites.length === 0 ? (
          <div className="text-center py-8 text-night-400">
            <div className="text-3xl mb-2">🔗</div>
            <p className="text-sm">No invite links yet</p>
          </div>
        ) : (
          <div className="space-y-2">
            {invites.map((invite) => {
              const expired = isExpired(invite);
              const exhausted = invite.uses >= invite.maxUses;
              const inactive = expired || exhausted;

              return (
                <div
                  key={invite.id}
                  className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${
                    inactive
                      ? "bg-night-50/30 border-night-200/30 opacity-60"
                      : "bg-white/40 border-bloom-100 hover:border-bloom-200"
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <code className="text-xs text-night-600 font-mono truncate">
                        {invite.token.slice(0, 16)}...
                      </code>
                      {expired && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-red-100 text-red-600 font-medium">
                          Expired
                        </span>
                      )}
                      {exhausted && !expired && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-night-100 text-night-600 font-medium">
                          Exhausted
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-night-400 mt-0.5">
                      {invite.uses}/{invite.maxUses} used
                      {invite.expiresAt &&
                        ` • Valid until ${new Date(invite.expiresAt).toLocaleDateString("en-US")}`}
                    </p>
                  </div>
                  <button
                    onClick={() => copyLink(invite.token)}
                    disabled={inactive}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      copied === invite.token
                        ? "bg-sage-100 text-sage-700"
                        : "bg-bloom-50 text-bloom-600 hover:bg-bloom-100"
                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    {copied === invite.token ? "✓ Copied!" : "Copy Link"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Create Invite Modal */}
      <AnimatePresence>
        {showCreateInvite && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4"
            onClick={() => setShowCreateInvite(false)}
          >
            <div className="absolute inset-0 bg-night-900/40 backdrop-blur-sm" />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative glass-card p-6 w-full max-w-sm"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="font-display text-xl font-bold text-night-900 mb-5">
                Create Invite Link
              </h2>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-night-700 mb-1.5">
                    Max Uses
                  </label>
                  <div className="flex gap-2">
                    {[1, 3, 5, 10].map((n) => (
                      <button
                        key={n}
                        onClick={() => setMaxUses(n)}
                        className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                          maxUses === n
                            ? "bg-bloom-500 text-white"
                            : "bg-white/60 text-night-600 border border-bloom-100 hover:bg-bloom-50"
                        }`}
                      >
                        {n}x
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-night-700 mb-1.5">
                    Valid For
                  </label>
                  <div className="flex gap-2">
                    {[
                      { label: "1 day", value: 1 },
                      { label: "7 days", value: 7 },
                      { label: "30 days", value: 30 },
                      { label: "∞", value: 0 },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => setExpiresInDays(opt.value)}
                        className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                          expiresInDays === opt.value
                            ? "bg-bloom-500 text-white"
                            : "bg-white/60 text-night-600 border border-bloom-100 hover:bg-bloom-50"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => setShowCreateInvite(false)}
                    className="btn-secondary flex-1 py-2.5"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleCreateInvite}
                    disabled={creating}
                    className="btn-primary flex-1 py-2.5 flex items-center justify-center gap-2"
                  >
                    {creating ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>Create Link 🔗</>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
