"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/badge";
import type { LeafletMapProps } from "@/components/shared/LeafletMapInner";

const LeafletMapDynamic = dynamic(() => import("@/components/shared/LeafletMapInner"), {
  ssr: false,
  loading: () => <Skeleton className="h-72 w-full rounded-xl" />,
});

export function LeafletMap(props: LeafletMapProps) {
  return <LeafletMapDynamic {...props} />;
}
