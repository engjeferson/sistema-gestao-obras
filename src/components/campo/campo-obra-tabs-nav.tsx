"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { slug: "rdo", label: "RDO" },
  { slug: "checklist", label: "Checklist" },
];

export function CampoObraTabsNav({ workId }: { workId: string }) {
  const pathname = usePathname();

  return (
    <div className="w-fit rounded-full bg-muted p-1">
      <div className="flex gap-1">
        {TABS.map((tab) => {
          const href = `/campo/obras/${workId}/${tab.slug}`;
          const isActive = pathname.startsWith(href);
          return (
            <Link
              key={tab.slug}
              href={href}
              className={cn(
                "rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                isActive
                  ? "bg-card text-foreground shadow-sm ring-1 ring-foreground/10"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
