"use client";

import { useEffect, useState } from "react";
import { safeReturnPath } from "./authReturn";

export function useReturnPath() {
  const [next, setNext] = useState("/");
  useEffect(() => {
    const sync = () => setNext(safeReturnPath(new URLSearchParams(window.location.search).get("next")));
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  return next;
}
