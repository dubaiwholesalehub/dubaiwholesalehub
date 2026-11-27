'use client';
import {useActionState,useState} from 'react';
import {EXECUTION_ENABLED} from '@/lib/sales-void/contracts';
import {PAID_FUNDS_EXECUTION_ENABLED} from '@/lib/sales-void/paid-rpc-proposals';
import {coordinatedCheckpoint} from '@/lib/sales-void/coordinated-integration';
import {groupPreview,groupExecute,groupRecover} from './actions';

const initial={status:'blocked' as const,message:'Disabled. No voids, refunds or reversals can be submitted.'};
const inputStyle='block w-full min-w-0 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200';
const buttonStyle='inline-flex min-h-10 max-w-full items-center justify-center rounded-md border border-slate-300 px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50';

export function CoordinatedVoidForm({requestId,date}:{requestId:string;date:string}) {
  const [preview,previewAction,loading]=useActionState(groupPreview,initial);
  const [execution,executeAction,pending]=useActionState(groupExecute,initial);
  const [recovery,recoverAction,recovering]=useActionState(groupRecover,initial);
  const [checkpoint,setCheckpoint]=useState('');
  const [problem,setProblem]=useState('');
  const enabled=EXECUTION_ENABLED&&PAID_FUNDS_EXECUTION_ENABLED;
  const p=preview.preview;

  return <div className="min-w-0 space-y-6">
    <section className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950" aria-label="Execution status">
      <p role="status" className="font-semibold">{initial.message}</p>
      <p>Both orders must pass a locked preflight. Every effective receipt allocation must belong to this group. Historical exclusions remain active. Accountant/VAT and source clearance cannot be supplied by this form.</p>
    </section>

    <section className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby="group-selection-title">
      <div><h2 id="group-selection-title" className="text-lg font-semibold text-slate-950">Review the two-order group</h2>
        </div>
      <form action={previewAction} className="space-y-4">
        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
          <label className="block min-w-0 space-y-2 text-sm font-medium text-slate-800">First order UUID
            <input className={inputStyle} required name="orderId" defaultValue="7a546920-7b9c-4fe8-9067-c7563c71d810"/>
          </label>
          <label className="block min-w-0 space-y-2 text-sm font-medium text-slate-800">Second order UUID
            <input className={inputStyle} required name="orderId" defaultValue="fd48b336-79c1-4510-928c-e998d4470b56"/>
          </label>
        </div>
        <label className="block w-full space-y-2 text-sm font-medium text-slate-800 sm:max-w-xs">Reversal date
          <input className={inputStyle} required type="date" name="voidDate" defaultValue={date}/>
        </label>
        <button type="submit" className={buttonStyle} disabled={!enabled||loading}>{loading?'Reviewing…':'Review both orders'}</button>
      </form>
      {preview.message!==initial.message && <p role="status" className="break-words text-sm text-slate-600">{preview.message}</p>}
    </section>

    {p&&<section className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby="group-confirmation-title">
      <h2 id="group-confirmation-title" className="text-lg font-semibold text-slate-950">Review effects and confirmation</h2>
      <form action={executeAction} onSubmit={()=>{if(!checkpoint)throw new Error('Save original checkpoint before submission');}} className="space-y-4">
        {p.orderIds.map(id=><input key={id} type="hidden" name="orderId" value={id}/>)}
        <input type="hidden" name="voidDate" value={String(p.voidDate)}/>
        <input type="hidden" name="sourceHash" value={p.sourceHash}/>
        <input type="hidden" name="idempotencyKey" value={requestId}/>
        <input type="hidden" name="checkpoint" value={checkpoint}/>
        <pre className="max-h-96 max-w-full overflow-auto rounded-md bg-slate-50 p-3 text-xs leading-5 text-slate-800">{JSON.stringify({orders:p.orders,receipts:p.receipts},null,2)}</pre>
        <label className="block min-w-0 space-y-2 text-sm font-medium text-slate-800">Reason
          <textarea className={inputStyle} rows={4} name="reason" required minLength={5} maxLength={2000} onChange={()=>setCheckpoint('')}/>
        </label>
        <label className="flex items-start gap-3 text-sm leading-6 text-slate-800">
          <input className="mt-1 size-4 shrink-0" type="checkbox" name="confirmed" value="yes" required onChange={()=>setCheckpoint('')}/>
          <span>I confirm the complete two-order effects, not an individual order cancellation.</span>
        </label>
        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <button type="button" className={buttonStyle} onClick={e=>{try{const f=new FormData(e.currentTarget.form!);setCheckpoint(JSON.stringify(coordinatedCheckpoint(f,p),null,2));setProblem('');}catch{setProblem('Complete reason and group confirmation first');}}}>Save original request for private recovery</button>
          <button type="submit" className={buttonStyle+' bg-slate-900 text-white'} disabled={!enabled||pending||!checkpoint||execution.status==='unknown'||execution.status==='completed'}>{pending?'Checking…':'Confirm coordinated void'}</button>
        </div>
        {problem&&<p role="alert" className="break-words text-sm text-red-700">{problem}</p>}
      </form>
    </section>}

    {execution.message!==initial.message && <p role="status" className="break-words text-sm text-slate-600">{execution.message}</p>}
    {checkpoint&&<a className="inline-block break-words text-sm font-medium text-slate-900 underline underline-offset-4" href={'data:application/json;charset=utf-8,'+encodeURIComponent(checkpoint)} download="private-coordinated-void-request.json">Export private original request</a>}

    <section className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby="group-recovery-title">
      <div><h2 id="group-recovery-title" className="text-lg font-semibold text-slate-950">Recover an original request</h2>
        <p className="mt-1 text-sm text-slate-600">Read-only completion lookup. Keep the original request private; do not submit a replacement request after an uncertain result.</p></div>
      <form action={recoverAction} className="space-y-4">
        <label className="block min-w-0 space-y-2 text-sm font-medium text-slate-800">Private original request
          <textarea className={inputStyle+' font-mono text-xs'} rows={7} required name="checkpoint" maxLength={120000} defaultValue={checkpoint}/>
        </label>
        <button type="submit" className={buttonStyle} disabled={recovering}>{recovering?'Checking…':'Check original completion (read only)'}</button>
      </form>
      <p role="status" className="break-words text-sm text-slate-600">{recovery.message}</p>
    </section>
  </div>;
}
