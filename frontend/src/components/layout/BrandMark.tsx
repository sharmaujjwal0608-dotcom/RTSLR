import { Hand } from "lucide-react";
import { cn } from "@/lib/cn";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn("grid shrink-0 place-items-center rounded-[0.625rem] bg-[#174c40] text-[#e9f6ef]", className)}>
      <Hand className="size-[55%]" strokeWidth={1.8} />
    </span>
  );
}
