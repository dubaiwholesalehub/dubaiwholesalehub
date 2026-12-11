"use client";

import { useActionState, useState, useRef } from "react";

import { requestSaleVoid } from "./actions";

import { EXECUTION_ENABLED, canonicalVoidRequest, type ActionState, type Preview } from "@/lib/sales-void/contracts";

import { DEFAULT_SETTLEMENT_CHOICE, settlementPreview, type SettlementChoice } from "@/lib/sales-void/settlement";

import {PAID_FUNDS_EXECUTION_ENABLED} from "@/lib/sales-void/paid-rpc-proposals";

import {bothExecutionFlags, executionMessage, individualControl} from "@/lib/sales-void/execution-controls";

import {requestCheckpoint} from '@/lib/sales-void/request-recovery';
import {CheckpointFile} from '@/lib/sales-void/checkpoint-file';



export function VoidForm({saleId,date,requestId,preview}:{saleId:string;date:string;requestId:string;preview:Preview}) {

  const initial: ActionState={status:"blocked",message:executionMessage(EXECUTION_ENABLED,PAID_FUNDS_EXECUTION_ENABLED)};

  const [state,action,pending]=useActionState(requestSaleVoid,initial);

  const [fictional,setFictional]=useState(false);

  const [choice,setChoice]=useState<SettlementChoice>(DEFAULT_SETTLEMENT_CHOICE);

  const [review,setReview]=useState<ReturnType<typeof canonicalVoidRequest>|null>(null);

  const [reviewError,setReviewError]=useState("");

  const [saved,setSaved]=useState(false);
  const [checkpoint,setCheckpoint]=useState("");

  const [confirmed,setConfirmed]=useState(false);

  const submitting=useRef(false);

  const enabled=bothExecutionFlags(EXECUTION_ENABLED,PAID_FUNDS_EXECUTION_ENABLED);

  const control=individualControl(preview,saleId,date,fictional);

  const resetReview=()=>{setReview(null);setCheckpoint("");setSaved(false);setConfirmed(false);};

  let impact:ReturnType<typeof settlementPreview>|null=null;let previewError="";

  try {impact=settlementPreview(preview,choice);} catch {previewError="Payment records do not reconcile. The credit/refund amount is unavailable; accounting review is required.";}

  return <form action={action} onSubmit={e=>{if(!enabled||!control.ready||!review||!saved||!confirmed||submitting.current||pending||state.status==="unknown"||state.status==="completed"){e.preventDefault();setReviewError("Submission blocked. Review and save the current original request; use recovery after an uncertain response.");return;}try{if(JSON.stringify(canonicalVoidRequest(new FormData(e.currentTarget)))!==JSON.stringify(review))throw Error('Stale confirmation');submitting.current=true;}catch{e.preventDefault();setReviewError('The reviewed request changed. Refresh the confirmation and save the current original request.');}}} className="min-w-0 space-y-4 rounded border p-4 [overflow-wrap:anywhere] [&_fieldset]:min-w-0">

    <input type="hidden" name="salesOrderId" value={saleId}/>

    <input type="hidden" name="voidDate" value={date}/>

    <input type="hidden" name="idempotencyKey" value={requestId}/>

    <input type="hidden" name="expectedPayment" value={JSON.stringify({paidAmount:preview.paidAmount,allocations:preview.allocations})}/>

    <p role="status">{initial.message}</p>

    <p role="status">{control.message}</p>

    {preview.revisionHash && <input type="hidden" name="revisionHash" value={preview.revisionHash}/>}

    {preview.revisionHash && <p>Original and revision source effects are included in this proposed reversal. Historical, invoice and VAT clearance is still required.</p>}

    {preview.historicalPreview && <section aria-label="Historical net inventory preview" className="space-y-3 rounded-xl border bg-slate-50 p-4 text-sm">

      <p>Original posted revenue model: {preview.historicalPreview.originalRevenueModel}. Actual source journals are preserved and reversed with their original account classification.</p>

      <ul>{preview.historicalPreview.netStock.map(line=><li key={line.originalInventoryItemId}>Net stock restoration: {line.quantity} unit(s), historical cent valuation {preview.currency} {line.centValue}. Prior restorations are already deducted.</li>)}</ul>

      <p>This is a source-based preview, not authorization or proof that unknown corrections are absent. No actual refund is performed by this test-record correction.</p>

    </section>}

    {preview.fictionalReceiptPreview && <section className="space-y-3 rounded-xl border bg-slate-50 p-4 text-sm" aria-label="Fictional receipt treatment">

      <label><input type="checkbox" checked={fictional} onChange={e=>{setFictional(e.target.checked);setChoice("CUSTOMER_CREDIT");resetReview();}}/> Test transaction with no actual payment: source-linked fictional receipt correction</label>

      <p>Status: {preview.fictionalReceiptPreview.status}. Accountant/source and invoice/VAT clearance is required. Shared receipts remain blocked; another order&apos;s allocation must not change.</p>

      <p>Correcting false ERP book cash is not a refund or a real cash movement. Customer Credit/Refund is not the final treatment of fictional money.</p>

      {fictional && <><input type="hidden" name="receiptTreatment" value="FICTIONAL"/><input type="hidden" name="fictionalSourceHash" value={preview.fictionalReceiptPreview.sourceHash??""}/><input type="hidden" name="settlementChoice" value="CUSTOMER_CREDIT"/></>}

    </section>}

    <fieldset disabled={fictional} className="space-y-2"><legend className="font-semibold">Customer payment treatment</legend>

      <label className="block"><input type="radio" name="settlementChoice" value="CUSTOMER_CREDIT" checked={choice==="CUSTOMER_CREDIT"} onChange={()=>{setChoice("CUSTOMER_CREDIT");resetReview();}}/> Customer Credit (default)</label>

      <label className="block"><input type="radio" name="settlementChoice" value="CUSTOMER_REFUND" checked={choice==="CUSTOMER_REFUND"} onChange={()=>{setChoice("CUSTOMER_REFUND");resetReview();}}/> Customer Refund</label>

    </fieldset>

    <p>Original total: {preview.currency} {preview.grandTotal}. Paid: {preview.paidAmount}. Balance due: {preview.balanceDue}.</p>

    {previewError && <p role="alert">{previewError}</p>}

    {impact && !fictional && <section aria-live="polite" className="space-y-3 rounded-xl border bg-slate-50 p-4 text-sm">

      <h2 className="font-semibold">Proposed payment and accounting impact</h2>

      <p>{choice==="CUSTOMER_CREDIT"?"Proposed credit":"Proposed refund liability"}: {impact.currency} {impact.proposedAmount}. Amount is advisory pending full accounting verification.</p>

      <p>{impact.impact}</p><p>The sale&apos;s revenue and COGS would be reversed and stock restored only after a separately authorized, source-verified submission.</p>

      {choice==="CUSTOMER_REFUND" && impact.proposedRefundAmount!=="0.00" && <><p>Refund status: not requested. After an authorized void, the refund must remain pending until its separate payment is verified.</p>

        <fieldset disabled className="space-y-2"><legend>Separate refund record — unavailable until verified integration</legend>

          <label className="block">Actual refund date <input type="date"/></label>

          <label className="block">Actual refund amount <input type="text" inputMode="decimal"/></label>

          <label className="block">Payment method <input type="text"/></label>

          <label className="block">Payment reference <input type="text"/></label>

          <p>The responsible user and separate authorization must be recorded by the verified server workflow. Partial refunds require a verified contract.</p>

        </fieldset></>}

    </section>}

    <label className="block">Reason category<select name="reasonCategory" required onChange={()=>resetReview()} className="mt-2 block h-10 w-full min-w-0 rounded-lg border bg-background px-3">

      <option value="other">Other</option><option value="test_entry">Test entry</option>

      <option value="duplicate_invoice">Duplicate invoice</option><option value="accidental_entry">Accidental entry</option>

    </select></label>

    <label className="block">Mandatory void reason<textarea name="reason" minLength={5} maxLength={2000} required onChange={()=>resetReview()} className="mt-2 block min-h-28 w-full min-w-0 rounded-lg border bg-background p-3"/></label>

    <button type="button" disabled={!impact || !control.ready} className="inline-flex min-h-10 max-w-full items-center justify-center rounded-lg border px-4 py-2 text-sm font-medium disabled:opacity-50" onClick={event=>{

      const form=event.currentTarget.form;if(!form) return;

      const proposed=new FormData(form);proposed.set("confirmed","yes");

      try {setReview(canonicalVoidRequest(proposed));setCheckpoint(JSON.stringify(requestCheckpoint(proposed),null,2));setSaved(false);setReviewError("");} catch {setReviewError("Enter a valid reason and selection before reviewing the request.");}

    }}>Review proposed void</button>

    {reviewError && <p role="alert">{reviewError}</p>}

    {review && impact && <section className="space-y-3 rounded-xl border bg-slate-50 p-4 text-sm" aria-label="Void confirmation">

      <h2 className="font-semibold">Confirm proposed void</h2>

      <p>Order: {review.salesOrderId}. Reversal date: {review.voidDate}.</p>

      <p>Selection: {fictional?"Fictional receipt correction — no credit/refund":review.settlementChoice==="CUSTOMER_CREDIT"?"Customer Credit":"Customer Refund"}. Proposed amount: {impact.currency} {impact.proposedAmount}.</p>

      <p>Reason: {review.reason}</p><p>Original receipts remain as history. Fictional receipt correction requires a verified native cancellation; no actual refund is completed by voiding.</p>

      <p>Save the original request before any future authorized submission. Keep this file private: it contains the reason and payment confirmation, not authentication credentials.</p>

      <CheckpointFile contents={checkpoint} filename={`void-request-${requestId}.json`} onVerified={setSaved}/>

      <label className="block"><input type="checkbox" name="confirmed" value="yes" required checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> I confirm this order, date, reason and payment treatment.</label>

    </section>}

    <button type="submit" disabled={!enabled || !control.ready || !review || !saved || !confirmed || pending || submitting.current || state.status==="unknown" || state.status==="completed"} className="rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-50">{enabled?"Submit source-bound void request":"Void Sales Order (disabled)"}</button>

    {state.message!==initial.message && <p role={state.status==="invalid"?"alert":"status"}>{state.message}</p>}

  </form>;

}

