"use client";

import { useState, useCallback } from "react";
import { UploadCloud, Image as ImageIcon, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface DropzoneProps {
  onFilesSelected: (files: File[]) => void;
  className?: string;
}

export function Dropzone({ onFilesSelected, className }: DropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      
      const files = Array.from(e.dataTransfer.files).filter(file => file.type.startsWith('image/'));
      if (files.length > 0) {
        onFilesSelected(files);
      }
    },
    [onFilesSelected]
  );

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files) {
        const files = Array.from(e.target.files).filter(file => file.type.startsWith('image/'));
        if (files.length > 0) {
          onFilesSelected(files);
        }
      }
    },
    [onFilesSelected]
  );

  return (
    <div
      className={cn(
        "relative flex flex-col items-center justify-center w-full h-64 border-2 border-dashed rounded-xl transition-colors",
        isDragging
          ? "border-primary bg-primary/5"
          : "border-zinc-800 hover:border-zinc-700 bg-zinc-900/50 hover:bg-zinc-900",
        className
      )}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        type="file"
        multiple
        accept="image/*"
        onChange={handleFileInput}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
      />
      <div className="flex flex-col items-center justify-center space-y-4 text-center">
        <div className="p-4 rounded-full bg-zinc-800">
          <UploadCloud className="w-8 h-8 text-zinc-400" />
        </div>
        <div>
          <p className="text-lg font-medium text-zinc-200">
            Drag & drop images here
          </p>
          <p className="text-sm text-zinc-500">
            or click to select files from your computer
          </p>
        </div>
        <p className="text-xs text-zinc-600">
          Supports JPG, PNG, WEBP
        </p>
      </div>
    </div>
  );
}
