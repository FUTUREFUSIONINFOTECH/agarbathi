import type { ReactNode } from 'react';

interface MonitorFrameProps {
  url: string;
  children: ReactNode;
}

export function MonitorFrame({ url, children }: MonitorFrameProps) {
  return (
    <div className="max-w-[1380px] mx-auto px-3 sm:px-6 py-5">
      {/* Desktop Monitor Bezel */}
      <div className="bg-zinc-900 rounded-[22px] p-2.5 sm:p-3.5 shadow-2xl border border-zinc-800">
        {/* Inner Display Screen */}
        <div className="bg-[#F8F7F4] rounded-[12px] overflow-hidden border border-zinc-700/50 flex flex-col">
          {/* Browser Chrome Bar */}
          <div className="h-9 bg-white border-b border-zinc-200 px-4 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
            </div>
            <div className="px-4 py-1 bg-zinc-100 rounded-md text-[11px] font-mono text-zinc-600 truncate max-w-xs sm:max-w-md">
              {url}
            </div>
            <span className="text-[11px] text-zinc-400 hidden sm:inline font-mono">1440 × 900</span>
          </div>

          {/* Monitor Screen Viewport */}
          <div className="h-[750px] overflow-y-auto bg-[#F8F7F4]">{children}</div>
        </div>

        {/* Monitor Chin Indicator */}
        <div className="pt-2 pb-0.5 flex justify-center">
          <span className="w-10 h-1 rounded-full bg-zinc-700" />
        </div>
      </div>

      {/* Monitor Neck & Base Stand */}
      <div className="flex flex-col items-center pointer-events-none select-none">
        <div className="w-24 sm:w-32 h-8 bg-gradient-to-b from-zinc-800 to-zinc-700 border-x border-zinc-700" />
        <div className="w-52 sm:w-64 h-2.5 bg-zinc-800 rounded-full shadow-md border border-zinc-700" />
      </div>
    </div>
  );
}
