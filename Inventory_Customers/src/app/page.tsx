import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)]">
      {/* Hero Section */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-zinc-100 min-h-[600px]">
        {/* Placeholder for a beautiful editorial image */}
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-900/40 to-transparent z-10" />
        <img 
          src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=80&w=2070&auto=format&fit=crop" 
          alt="Fashion Hero" 
          className="absolute inset-0 w-full h-full object-cover object-top"
        />
        
        <div className="relative z-20 text-center px-6 max-w-3xl mt-32">
          <h1 className="font-serif text-5xl md:text-7xl text-white mb-6 tracking-tight drop-shadow-sm">
            The Spring Collection
          </h1>
          <p className="text-white/90 text-lg md:text-xl font-medium tracking-wide mb-10 max-w-xl mx-auto drop-shadow-sm">
            Discover modern classics designed for everyday elegance.
          </p>
          <Link href="/shop">
            <Button className="bg-white text-zinc-900 hover:bg-zinc-100 rounded-none uppercase tracking-widest px-12 h-14 font-semibold text-sm">
              Shop Now
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
