"use client";

import * as React from "react";
import { cn } from "@/lib/cn";

export interface TabItem {
  id: string;
  label: string;
  badge?: string | number;
  content: React.ReactNode;
}

export interface TabsProps {
  tabs: TabItem[];
  defaultTabId?: string;
  className?: string;
}

export function Tabs({ tabs, defaultTabId, className }: TabsProps) {
  const [activeId, setActiveId] = React.useState(
    defaultTabId ?? tabs[0]?.id ?? ""
  );

  const activeTab = tabs.find((tab) => tab.id === activeId) ?? tabs[0];

  return (
    <div className={cn("w-full", className)}>
      <div
        role="tablist"
        className="flex overflow-x-auto border-b border-border-gray gap-1"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab?.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveId(tab.id)}
              className={cn(
                "relative inline-flex shrink-0 items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold",
                isActive
                  ? "text-charcoal"
                  : "text-neutral-gray hover:text-charcoal"
              )}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={cn(
                    "px-1.5 py-0.5 text-[11px] font-semibold rounded-[2px]",
                    isActive
                      ? "bg-gold-tint text-deep-black"
                      : "bg-ivory text-neutral-gray"
                  )}
                >
                  {tab.badge}
                </span>
              )}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-px h-0.5 bg-gold"
                />
              )}
            </button>
          );
        })}
      </div>

      {activeTab && (
        <div role="tabpanel" className="pt-5">
          {activeTab.content}
        </div>
      )}
    </div>
  );
}
