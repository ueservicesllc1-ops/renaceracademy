"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  className,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <nav
      aria-label="Pagination"
      className={cn("flex items-center justify-between gap-4", className)}
    >
      <p className="text-xs text-neutral-gray">
        Page <span className="font-semibold text-charcoal">{currentPage}</span> of{" "}
        <span className="font-semibold text-charcoal">{totalPages}</span>
      </p>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage <= 1}
          aria-label="Previous page"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-border-gray bg-white text-charcoal transition-colors hover:border-charcoal/40 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {pages.map((page) => {
          const isCurrent = page === currentPage;
          return (
            <button
              key={page}
              type="button"
              aria-current={isCurrent ? "page" : undefined}
              onClick={() => onPageChange(page)}
              className={cn(
                "inline-flex h-8 min-w-8 items-center justify-center rounded-[2px] border px-2 text-xs font-medium transition-colors cursor-pointer",
                isCurrent
                  ? "border-charcoal bg-charcoal text-white"
                  : "border-border-gray bg-white text-charcoal hover:border-charcoal/40"
              )}
            >
              {page}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage >= totalPages}
          aria-label="Next page"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-border-gray bg-white text-charcoal transition-colors hover:border-charcoal/40 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </nav>
  );
}
