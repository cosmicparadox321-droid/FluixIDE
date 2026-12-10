import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 512 512"
      aria-hidden
      className={cn("h-8 w-8", className)}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="512" height="512" rx="118" fill="url(#fluixide-mark-bg)" />
      <path d="M168 128H368V192H240V252H336V312H240V416H168V128Z" fill="#EDF1F7" />
      <path
        d="M384 262C388.4 290.2 405.8 307.6 434 312C405.8 316.4 388.4 333.8 384 362C379.6 333.8 362.2 316.4 334 312C362.2 307.6 379.6 290.2 384 262Z"
        fill="#7C96FF"
      />
      <defs>
        <linearGradient id="fluixide-mark-bg" x1="86" y1="26" x2="430" y2="490" gradientUnits="userSpaceOnUse">
          <stop stopColor="#1A2330" />
          <stop offset="1" stopColor="#090C10" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <BrandMark className="h-7 w-7 rounded-[8px]" />
      <span className="text-[15px] font-semibold tracking-tight text-ink">
        Fluixide
      </span>
    </span>
  );
}
