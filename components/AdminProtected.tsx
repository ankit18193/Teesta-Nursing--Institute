"use client";

import { useEffect } from "react";

// Revalidate cached admin views when returning via browser history.
export default function AdminProtected({children}:{children:React.ReactNode}) {
  useEffect(()=>{
    function onRestore(event:PageTransitionEvent) {
      if(event.persisted) window.location.reload();
    }
    window.addEventListener("pageshow",onRestore);
    return ()=>window.removeEventListener("pageshow",onRestore);
  },[]);
  return <>{children}</>;
}
