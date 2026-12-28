"use client";

import { useEffect, useState } from "react";
import api from "./api";

export function useRecords<T>(endpoint: string) {
  const [rows,setRows] = useState<T[]>([]);
  const [status,setStatus] = useState("Loading…");
  useEffect(() => {
    const controller = new AbortController();
    api.get(endpoint,{signal:controller.signal}).then(({data})=>{
      setRows(data.data);
      setStatus(data.data.length ? "" : "No entries published yet.");
    }).catch(()=>{ if(!controller.signal.aborted) setStatus("Unable to load. Please refresh to retry."); });
    return ()=>controller.abort();
  },[endpoint]);
  return {rows,status};
}
