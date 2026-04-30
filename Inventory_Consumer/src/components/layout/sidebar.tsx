"use client";

import Link from "next/link";
import { LayoutDashboard, Package, BarChart3, Upload, Users, Settings, Share2, Building2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface SidebarProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
  onClose?: () => void;
}

export function Sidebar({ className, onClose }: SidebarProps) {
  const handleLinkClick = () => {
    if (onClose) onClose();
  };

  return (
    <div className={cn("pb-12 border-r bg-zinc-950 text-zinc-50 min-h-screen", className)}>
      <div className="space-y-4 py-4">
        <div className="px-3 py-2">
          <h2 className="mb-2 px-4 text-lg font-semibold tracking-tight">
            Inventory Pro
          </h2>
          <div className="space-y-1">
            <Link href="/" onClick={handleLinkClick}>
              <Button variant="ghost" className="w-full justify-start hover:bg-zinc-800 hover:text-zinc-50">
                <LayoutDashboard className="mr-2 h-4 w-4" />
                Dashboard
              </Button>
            </Link>
            <Link href="/inventory" onClick={handleLinkClick}>
              <Button variant="ghost" className="w-full justify-start hover:bg-zinc-800 hover:text-zinc-50">
                <Package className="mr-2 h-4 w-4" />
                Inventory
              </Button>
            </Link>
            <Link href="/upload" onClick={handleLinkClick}>
              <Button variant="secondary" className="w-full justify-start bg-zinc-800 text-zinc-50 hover:bg-zinc-700">
                <Upload className="mr-2 h-4 w-4" />
                Bulk Upload
              </Button>
            </Link>
            <Link href="/connections" onClick={handleLinkClick}>
              <Button variant="ghost" className="w-full justify-start hover:bg-zinc-800 hover:text-zinc-50 text-indigo-400">
                <Share2 className="mr-2 h-4 w-4" />
                Network Links
              </Button>
            </Link>
            <Link href="/analytics" onClick={handleLinkClick}>
              <Button variant="ghost" className="w-full justify-start hover:bg-zinc-800 hover:text-zinc-50">
                <BarChart3 className="mr-2 h-4 w-4" />
                Analytics
              </Button>
            </Link>
            <Link href="/customers" onClick={handleLinkClick}>
              <Button variant="ghost" className="w-full justify-start hover:bg-zinc-800 hover:text-zinc-50">
                <Users className="mr-2 h-4 w-4" />
                Customers
              </Button>
            </Link>
          </div>
        </div>
        <div className="px-3 py-2 mt-auto border-t border-zinc-900 pt-4">
          <h2 className="mb-2 px-4 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
            Admin
          </h2>
          <div className="space-y-1">
            <Link href="/settings" onClick={handleLinkClick}>
              <Button variant="ghost" className="w-full justify-start hover:bg-zinc-800 hover:text-zinc-50">
                <Building2 className="mr-2 h-4 w-4" />
                Company Profile
              </Button>
            </Link>
            <Button variant="ghost" className="w-full justify-start hover:bg-zinc-800 hover:text-zinc-50 opacity-50">
              <Settings className="mr-2 h-4 w-4" />
              General Config
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
