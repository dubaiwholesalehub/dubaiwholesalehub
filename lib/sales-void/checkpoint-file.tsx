"use client";

import {useRef,useState,useEffect} from "react";

// Browsers cannot reliably report that an anchor download reached durable storage.
// Reopening the exact saved file verifies possession before submission is enabled.
// Contents stay in this browser; this component performs no network/storage writes.
export function CheckpointFile({contents,filename,onVerified}:{contents:string;filename:string;onVerified:(verified:boolean)=>void}) {
  const [status,setStatus]=useState("");
  const current=useRef(contents);
  current.current=contents;
  useEffect(()=>{setStatus("");onVerified(false);},[contents,onVerified]);
  return <section className="min-w-0 space-y-3 rounded-lg border p-3" aria-label="Private request file verification">
    <p>Download the private original request, then reopen that saved file below. Starting a download alone does not confirm that it was saved. Keep the file for read-only recovery; it contains no login credentials.</p>
    <button type="button" className="rounded border p-2" onClick={()=>{
      onVerified(false);
      try {
        const url=URL.createObjectURL(new Blob([contents],{type:"application/json"}));
        const a=document.createElement("a");a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();
        setTimeout(()=>URL.revokeObjectURL(url),60000);
        setStatus("Download requested. Reopen the saved original file to verify it before submission.");
      }catch{setStatus("The original request download could not start. Do not submit.");}
    }}>Download private original request</button>
    <label className="block space-y-2">Verify saved original request
      <input type="file" accept=".json,application/json" data-checkpoint-file className="block max-w-full text-sm" onChange={async e=>{
        onVerified(false);setStatus("");const file=e.currentTarget.files?.[0],expected=contents;
        try {
          if(!file||file.size===0||file.size>120000)throw Error("Invalid file size");
          const raw=await file.text();
          if(current.current!==expected)return;
          if(raw!==expected)throw Error("Original request differs");
          onVerified(true);setStatus("Saved original request verified. Keep this private file for recovery.");
        }catch{if(current.current===expected)setStatus("File verification failed. Reopen the exact current original request; do not submit.");}
      }}/>
    </label>
    <p role="status" className="break-words text-sm">{status}</p>
  </section>;
}
