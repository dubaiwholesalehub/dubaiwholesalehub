'use client';

import {useActionState,useState,useEffect,useRef} from 'react';

import {EXECUTION_ENABLED} from '@/lib/sales-void/contracts';

import {PAID_FUNDS_EXECUTION_ENABLED} from '@/lib/sales-void/paid-rpc-proposals';

import {bothExecutionFlags,executionMessage,coordinatedScope} from '@/lib/sales-void/execution-controls';

import {sameAdvisorySelection} from '@/lib/sales-void/advisory-selection';

import {CheckpointFile} from '@/lib/sales-void/checkpoint-file';

import {coordinatedCheckpoint} from '@/lib/sales-void/coordinated-integration';

import {groupPreview,groupExecute,groupRecover} from './actions';



const initial={status:'blocked' as const,message:executionMessage(EXECUTION_ENABLED,PAID_FUNDS_EXECUTION_ENABLED)};

const inputStyle='block w-full min-w-0 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200';

const buttonStyle='inline-flex min-h-10 max-w-full items-center justify-center rounded-md border border-slate-300 px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50';



export function CoordinatedVoidForm({requestId,date}:{requestId:string;date:string}) {

  const [preview,previewAction,loading]=useActionState(groupPreview,initial);

  const [execution,executeAction,pending]=useActionState(groupExecute,initial);

  const [recovery,recoverAction,recovering]=useActionState(groupRecover,initial);

  const [checkpoint,setCheckpoint]=useState('');

  const [checkpointVerified,setCheckpointVerified]=useState(false);

  useEffect(()=>setCheckpointVerified(false),[checkpoint]);

  const [problem,setProblem]=useState('');

  const [selectionDirty,setSelectionDirty]=useState(false);

  // Controlled inputs retain edits while a prior action resolves; React's
  // successful-action form reset must not restore an earlier selection.
  const [selection,setSelection]=useState({orderIds:['7a546920-7b9c-4fe8-9067-c7563c71d810','fd48b336-79c1-4510-928c-e998d4470b56'],date});

  const selectionForm=useRef<HTMLFormElement>(null);
  const matchesCurrent=(response:unknown)=>{
    if(!selectionForm.current)return false;
    const f=new FormData(selectionForm.current);
    return sameAdvisorySelection(f.getAll('orderId'),f.get('voidDate'),response);
  };
  const invalidateSelection=()=>{setSelectionDirty(true);setCheckpoint('');setCheckpointVerified(false);setProblem('');};
  useEffect(()=>{setCheckpoint('');setCheckpointVerified(false);setProblem('');const result=preview.preview??preview.blockedPreview;if(result)setSelectionDirty(!matchesCurrent(result));},[preview]);

  const enabled=bothExecutionFlags(EXECUTION_ENABLED,PAID_FUNDS_EXECUTION_ENABLED);

  const submitting=useRef(false);

  const current=!selectionDirty&&!loading&&matchesCurrent(preview.preview??preview.blockedPreview);
  const p=current?preview.preview:undefined;
  const blocked=current?preview.blockedPreview:undefined;



  return <div className="min-w-0 space-y-6">

    <section className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950" aria-label="Execution status">

      <p role="status" className="font-semibold">{initial.message}</p>

      <p>Both orders must pass a locked preflight. Every effective receipt allocation must belong to this group. Historical exclusions remain active. Accountant/VAT and source clearance cannot be supplied by this form.</p>

    </section>



    <section className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby="group-selection-title">

      <div><h2 id="group-selection-title" className="text-lg font-semibold text-slate-950">Review the two-order group</h2>

        </div>

      <form ref={selectionForm} action={previewAction} className="space-y-4" onInput={invalidateSelection} onChange={invalidateSelection} onSubmit={invalidateSelection}>

        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">

          <label className="block min-w-0 space-y-2 text-sm font-medium text-slate-800">First order UUID

            <input className={inputStyle} required name="orderId" value={selection.orderIds[0]} onChange={e=>setSelection(s=>({...s,orderIds:[e.target.value,s.orderIds[1]]}))}/>

          </label>

          <label className="block min-w-0 space-y-2 text-sm font-medium text-slate-800">Second order UUID

            <input className={inputStyle} required name="orderId" value={selection.orderIds[1]} onChange={e=>setSelection(s=>({...s,orderIds:[s.orderIds[0],e.target.value]}))}/>

          </label>

        </div>

        <label className="block w-full space-y-2 text-sm font-medium text-slate-800 sm:max-w-xs">Reversal date

          <input className={inputStyle} required type="date" name="voidDate" value={selection.date} onChange={e=>setSelection(s=>({...s,date:e.target.value}))}/>

        </label>

        <button type="submit" className={buttonStyle} disabled={loading}>{loading?'Reviewing…':'Preview both orders (read only)'}</button>

      </form>

      {!loading&&preview.message!==initial.message&&(!(preview.preview??preview.blockedPreview)||current) && <p role="status" className="break-words text-sm text-slate-600">Last preview attempt: {preview.message}</p>}

    </section>



    {selectionDirty&&<p role="status" className="text-sm text-amber-900">Selection changed or current preview not verified. Refresh the advisory before reviewing any effects.</p>}

    {blocked&&<section aria-label="Blocked coordinated advisory" className="min-w-0 space-y-4 rounded-xl border border-amber-300 bg-white p-4 sm:p-6">

      <h2 className="text-lg font-semibold">Coordinated advisory — execution blocked</h2>

      <ul className="list-inside list-disc break-words text-sm">{blocked.blockers.map(b=><li key={b}>{b}</li>)}</ul>

      <div className="grid min-w-0 gap-4 sm:grid-cols-2">{blocked.orders.map(o=><article key={o.salesOrderId} className="min-w-0 space-y-2 rounded-lg border p-4 text-sm">

        <h3 className="font-semibold">{o.number}</h3><p className="break-all">{o.salesOrderId}</p>

        <p>Recorded total: {o.preview.currency} {o.preview.grandTotal}. Paid: {o.preview.paidAmount}. Balance: {o.preview.balanceDue}.</p>

        {o.preview.historicalPreview?.netStock.map(n=><p key={n.originalInventoryItemId}>Advisory net stock: +{n.quantity} units / AED {n.centValue}.</p>)}

        <a className="inline-block text-blue-700 underline" href={'/admin/sales/orders/'+o.salesOrderId+'/void?date='+blocked.voidDate}>Individual advisory</a>

      </article>)}</div>

      <div className="max-w-full overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm [&_th]:p-3 [&_td]:border-t [&_td]:p-3"><thead><tr><th>Receipt</th><th>Amount</th><th>Effective allocations</th><th>All allocation recipients in group</th></tr></thead><tbody>{blocked.receipts.map(r=><tr key={r.receiptId}><td>{r.number}</td><td>AED {r.amount}</td><td>AED {r.effectiveAllocated}</td><td>{r.allEffectiveAllocationsInGroup?'Yes':'No — blocked'}</td></tr>)}</tbody></table></div>

      <p className="text-sm">These records are preserved. No receipt cancellation, refund, customer credit, stock restoration or journal reversal has occurred. This blocked advisory has no execution source hash and cannot produce an executable confirmation.</p>

    </section>}



    {p&&<section className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby="group-confirmation-title">

      <h2 id="group-confirmation-title" className="text-lg font-semibold text-slate-950">Review effects and confirmation</h2>

      <form action={executeAction} onSubmit={e=>{if(!enabled||!checkpoint||!checkpointVerified||!p||!coordinatedScope(p.orderIds)||selectionDirty||submitting.current||pending||execution.status==='unknown'||execution.status==='completed'){e.preventDefault();setProblem('Submission blocked. Save and confirm the current exact group request; use recovery after an uncertain response.');return;}try{const f=new FormData(e.currentTarget);if(JSON.stringify(coordinatedCheckpoint(f,p))!==JSON.stringify(JSON.parse(checkpoint)))throw Error('Stale checkpoint');submitting.current=true;}catch{e.preventDefault();setProblem('The original group checkpoint is stale or invalid. Refresh and review again.');}}} className="space-y-4">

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

          <button type="submit" className={buttonStyle+' bg-slate-900 text-white'} disabled={!enabled||!coordinatedScope(p.orderIds)||selectionDirty||pending||submitting.current||!checkpoint||!checkpointVerified||execution.status==='unknown'||execution.status==='completed'}>{pending?'Checking…':'Confirm coordinated void'}</button>

        </div>

        {checkpoint&&<CheckpointFile contents={checkpoint} filename={`private-coordinated-void-request-${requestId}.json`} onVerified={setCheckpointVerified}/>}

        {problem&&<p role="alert" className="break-words text-sm text-red-700">{problem}</p>}

      </form>

    </section>}



    {execution.message!==initial.message && <p role="status" className="break-words text-sm text-slate-600">{execution.message}</p>}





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

