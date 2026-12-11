"use client";

import { usePlusStatus } from "./plus-status";

export default function PlusBrandBadge() {
  const { unlocked } = usePlusStatus();

  if (!unlocked) {
    return null;
  }

  return <span className="plus-brand-badge">Plus</span>;
}
