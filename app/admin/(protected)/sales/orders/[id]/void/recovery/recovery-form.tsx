"use client";
import {useActionState} from 'react';
import {inspectOriginalVoid} from './actions';
import type {RecoveryResult} from '@/lib/sales-void/request-recovery';
export function RecoveryForm({orderId}:{orderId:string}) {
 const initial:RecoveryResult={status:'unknown',message:'Read-only inspection. No retry, void or refund can be executed here.'};
 const [state,action,pending]=useActionState(inspectOriginalVoid,initial);
 return <form action={action} className="space-y-4">
   <input type="hidden" name="salesOrderId" value={orderId}/>
   <label className="block">Original saved request JSON<textarea name="checkpoint" required maxLength={120000} className="block w-full rounded border p-2"/></label>
   <button type="submit" disabled={pending} className="rounded border p-2">Inspect original request (read only)</button>
   <p role="status">{state.message}</p>
 </form>;
}
