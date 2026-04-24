"use client";

import { useState } from "react";
import { Sidebar } from "@/components/layout/sidebar";
import Navbar from "@/components/Navbar";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";

export function ClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="flex flex-col md:flex-row min-h-screen w-full overflow-hidden">
      <Navbar isSidebarOpen={isSidebarOpen} setIsSidebarOpen={setIsSidebarOpen} />

      {/* Backdrop for mobile - Rendered outside transform container */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/80 z-40 md:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-[280px] md:relative md:w-64 md:translate-x-0 transition-transform duration-300 ease-in-out bg-zinc-950 border-r border-zinc-800 shadow-2xl md:shadow-none",
          isSidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <Sidebar 
          className="w-full h-full bg-zinc-950" 
          onClose={() => setIsSidebarOpen(false)}
        />
      </div>

      <main className="flex-1 w-full overflow-y-auto bg-zinc-950 relative md:min-w-0">
        {children}
      </main>
      <Toaster theme="dark" />
    </div>
  );
}
