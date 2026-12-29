"use client";

import { useEffect, useState } from "react";

export default function Clock() {
  const [now, setNow] = useState("--:--:--");
  useEffect(() => {
    const fmt = () => new Date().toLocaleTimeString("en-GB", { hour12: false });
    setNow(fmt());
    const id = setInterval(() => setNow(fmt()), 1000);
    return () => clearInterval(id);
  }, []);
  return <span className="chrome__clock">{now}</span>;
}
