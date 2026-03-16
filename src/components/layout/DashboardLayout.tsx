"use client";

import { useSession, SessionProvider } from "next-auth/react";
import { signOut } from "next-auth/react";
import { useState } from "react";
import Sidebar from "./Sidebar";
import BottomNav from "./BottomNav";
import UploadModal from "@/components/upload/UploadModal";

function DashboardContent({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const [uploadOpen, setUploadOpen] = useState(false);

  const handleSignOut = () => {
    signOut({ callbackUrl: "/login" });
  };

  return (
    <div className="min-h-screen bg-bloom-50">
      <div className="flex">
        <Sidebar
          key={session?.user?.image || "no-avatar"}
          userName={session?.user?.name}
          userAvatar={session?.user?.image}
          onSignOut={handleSignOut}
        />

        <main className="flex-1 min-h-screen pb-20 md:pb-0">
          {/* Mobile header */}
          <header className="md:hidden glass border-b border-bloom-100 sticky top-0 z-40 bg-white/70 backdrop-blur-xl">
            <div className="flex items-center justify-between px-4 h-14">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-bloom-400 to-bloom-600 flex items-center justify-center">
                  <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                  </svg>
                </div>
                <span className="font-display text-lg font-semibold text-night-800">
                  Memory<span className="text-bloom-500">Bloom</span>
                </span>
              </div>
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-bloom-300 to-petal-300 flex items-center justify-center text-white text-xs font-medium ring-2 ring-white overflow-hidden">
                {session?.user?.image ? (
                  <img src={session.user.image} alt="" className="w-full h-full object-cover" />
                ) : (
                  session?.user?.name?.charAt(0)?.toUpperCase() || "?"
                )}
              </div>
            </div>
          </header>

          {/* Wrapper for content to give it a distinct slightly off-white feeling against the sidebar */}
          <div className="w-full h-full min-h-screen">
            {children}
          </div>
        </main>
      </div>

      <BottomNav onUploadClick={() => setUploadOpen(true)} />

      <UploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploadComplete={() => {
          setUploadOpen(false);
          window.location.reload();
        }}
        hideAlbumSelector={true}
      />
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <DashboardContent>{children}</DashboardContent>
    </SessionProvider>
  );
}
