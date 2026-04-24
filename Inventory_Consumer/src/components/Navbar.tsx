"use client";

import React from 'react';
import { Menu, X, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface NavbarProps {
  isSidebarOpen: boolean;
  setIsSidebarOpen: (open: boolean) => void;
}

export default function Navbar({ isSidebarOpen, setIsSidebarOpen }: NavbarProps) {
  return (
    <header className="md:hidden flex items-center justify-between p-4 border-b border-zinc-800 bg-zinc-950 sticky top-0 z-50">
      <div className="flex items-center gap-2">
        <div className="size-8 bg-zinc-800 rounded-lg flex items-center justify-center">
          <Package className="size-5 text-zinc-50" />
        </div>
        <h1 className="text-lg font-bold tracking-tight text-zinc-50">Inventory Pro</h1>
      </div>
      
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
        className="text-zinc-400 hover:text-zinc-50 hover:bg-zinc-800"
      >
        {isSidebarOpen ? <X className="size-6" /> : <Menu className="size-6" />}
      </Button>
    </header>
  );
}
