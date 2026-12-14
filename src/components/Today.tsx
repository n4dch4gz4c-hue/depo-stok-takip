"use client";

import { useEffect, useState } from "react";
import { formatLongDate } from "@/lib/format";

export function Today() {
  const [label, setLabel] = useState("");
  useEffect(() => {
    setLabel(formatLongDate());
  }, []);
  return <span>{label}</span>;
}
