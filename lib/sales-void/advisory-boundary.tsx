"use client";
import {useState,type ReactNode} from 'react';
// A changed selection invalidates the entire prior review, including checkpoint
// and confirmation state. Returning to the old date does not restore proof.
export function AdvisoryPreviewBoundary({initialDate,children}:{initialDate:string;children:ReactNode}) {
 const [dirty,setDirty]=useState(false);
 return <section className="min-w-0 space-y-6">
  <form method="get" onSubmit={()=>setDirty(true)} className="grid min-w-0 gap-4 rounded-xl border bg-card p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
   <label className="block min-w-0 space-y-2 text-sm font-medium"><span className="block">Reversal date</span><input type="date" name="date" required defaultValue={initialDate} onInput={()=>setDirty(true)} onChange={()=>setDirty(true)} className="block h-10 w-full min-w-0 rounded-lg border bg-background px-3"/></label>
   <button type="submit" className="inline-flex h-10 items-center justify-center rounded-lg bg-slate-900 px-4 text-sm font-medium text-white">Preview eligibility</button>
  </form>
  {dirty?<p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">Selection changed. Refresh the advisory before reviewing any effects. Previous confirmation and checkpoint verification have been cleared.</p>:children}
 </section>;
}
