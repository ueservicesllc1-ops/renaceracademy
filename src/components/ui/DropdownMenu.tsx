"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";

export interface DropdownItem {
  label: string;
  description?: string;
  href?: string;
  onClick?: () => void;
  icon?: React.ReactNode;
  danger?: boolean;
  dividerBefore?: boolean;
}

export interface DropdownMenuProps {
  trigger: React.ReactNode;
  items: DropdownItem[];
  align?: "left" | "right";
  menuClassName?: string;
  ariaLabel?: string;
}

export function DropdownMenu({
  trigger,
  items,
  align = "left",
  menuClassName,
  ariaLabel = "Menu",
}: DropdownMenuProps) {
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <div
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen((prev) => !prev);
          }
        }}
        role="button"
        tabIndex={0}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={ariaLabel}
        className="cursor-pointer"
      >
        {trigger}
      </div>

      {open && (
        <div
          role="menu"
          className={cn(
            "absolute z-50 mt-2 min-w-56 rounded-[2px] border border-border-gray bg-white py-1.5 shadow-sm",
            align === "right" ? "right-0" : "left-0",
            menuClassName
          )}
        >
          {items.map((item, idx) => {
            const content = (
              <>
                {item.icon && (
                  <span className="mt-0.5 shrink-0 text-neutral-gray">
                    {item.icon}
                  </span>
                )}
                <span className="flex flex-col text-left">
                  <span
                    className={cn(
                      "text-sm font-medium leading-snug",
                      item.danger ? "text-error" : "text-charcoal"
                    )}
                  >
                    {item.label}
                  </span>
                  {item.description && (
                    <span className="text-xs text-neutral-gray">
                      {item.description}
                    </span>
                  )}
                </span>
              </>
            );

            return (
              <React.Fragment key={`${item.label}-${idx}`}>
                {item.dividerBefore && (
                  <div className="my-1 border-t border-border-gray" />
                )}
                {item.href ? (
                  <Link
                    href={item.href}
                    role="menuitem"
                    onClick={() => setOpen(false)}
                    className="flex items-start gap-2.5 px-3.5 py-2 transition-colors hover:bg-ivory"
                  >
                    {content}
                  </Link>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      item.onClick?.();
                    }}
                    className="flex w-full items-start gap-2.5 px-3.5 py-2 transition-colors hover:bg-ivory cursor-pointer"
                  >
                    {content}
                  </button>
                )}
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}
