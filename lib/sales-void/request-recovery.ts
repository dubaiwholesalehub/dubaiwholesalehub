import {fictionalCheckpoint,parseFictionalCheckpoint,recoverFictionalVoid} from './fictional-integration.ts';
// Read-only recovery of an ORIGINAL request. No retry, execution, storage or env imports.
import {canonicalVoidRequest,validId} from './contracts.ts';
import {paidVoidArguments} from './paid-integration.ts';
import {revisionConfirmation} from './revision-integration.ts';
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
function canonical(v:unknown):string {
  if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
  if(object(v))return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
  return JSON.stringify(v)??'undefined';
}
export function requestCheckpoint(form:FormData) {
  if(form.get('receiptTreatment')==='FICTIONAL')return fictionalCheckpoint(form);
  const r=canonicalVoidRequest(form),args=paidVoidArguments(form);
  const amount=(args.p_expected_payment as {paidAmount:string}).paidAmount;
  const paid=/[1-9]/.test(amount);
  return {version:'void_request_checkpoint_v1' as const,kind:paid?'paid' as const:'unpaid' as const,
    request:{...r},expectedPayment:args.p_expected_payment,...(revisionConfirmation(form)?{revisionHash:revisionConfirmation(form)}:{})};
}
export function parseCheckpoint(raw:string,orderId:string) {
  if(raw.length>120000||new TextEncoder().encode(raw).length>120000||!validId(orderId))throw new Error('Invalid recovery request');
  const v:unknown=JSON.parse(raw);
  if(object(v)&&v.version==='fictional_void_checkpoint_v1')return parseFictionalCheckpoint(v,orderId);
  if(!object(v)||!['expectedPayment,kind,request,version','expectedPayment,kind,request,revisionHash,version'].includes(Object.keys(v).sort().join(','))||
    v.version!=='void_request_checkpoint_v1'||!object(v.request)||v.request.salesOrderId!==orderId||
    Object.keys(v.request).sort().join(',')!=='idempotencyKey,reason,reasonCategory,salesOrderId,settlementChoice,voidDate')throw new Error('Recovery identity mismatch');
  const f=new FormData();for(const [k,value] of Object.entries(v.request)) {
    if(typeof value!=='string')throw new Error('Invalid original request');f.set(k,value);
  }
  f.set('confirmed','yes');f.set('expectedPayment',JSON.stringify(v.expectedPayment));
  if(v.revisionHash!==undefined) {if(typeof v.revisionHash!=='string')throw new Error('Invalid revision confirmation');f.set('revisionHash',v.revisionHash);}
  const parsed=requestCheckpoint(f);
  if(canonical(parsed)!==canonical(v))throw new Error('Original checkpoint differs');
  return parsed;
}
type ReadQuery={select:(columns:string)=>ReadQuery;eq:(key:string,value:string)=>ReadQuery;limit:(count:number)=>PromiseLike<{data:unknown;error:unknown}>};
type Reader={from:(name:string)=>ReadQuery};
export type RecoveryResult={status:'unknown'|'observed';message:string};
// Caller must first run requireVoidAdministrator. RLS/grants remain independent checks.
export async function recoverOriginalVoid(client:unknown,raw:string,orderId:string):Promise<RecoveryResult> {
  const c=parseCheckpoint(raw,orderId);if(c.version==='fictional_void_checkpoint_v1')return recoverFictionalVoid(client,c);const r=c.request;
  const db=client as Reader;
  const audits=await db.from('sales_order_voids').select('id,sales_order_id,idempotency_key,request:impact_snapshot->request').eq('idempotency_key',r.idempotencyKey).limit(2);
  if(audits.error||!Array.isArray(audits.data)||audits.data.length>1)throw new Error('Audit unavailable');
  if(audits.data.length===0)return {status:'unknown',message:'No matching audit was observed. This does not prove rollback. Do not submit a replacement request.'};
  const a:unknown=audits.data[0];
  const expected={salesOrderId:r.salesOrderId,voidDate:r.voidDate,reason:r.reason,reasonCategory:r.reasonCategory,idempotencyKey:r.idempotencyKey,
    ...(c.kind==='paid'?{disposition:r.settlementChoice,expectedPayment:c.expectedPayment}:{}),
    ...(c.revisionHash?{engine:'revision_v1',revisionHash:c.revisionHash}:{})};
  if(!object(a)||!validId(a.id)||a.sales_order_id!==orderId||a.idempotency_key!==r.idempotencyKey||canonical(a.request)!==canonical(expected))throw new Error('Audit request mismatch');
  const completions=await db.from('sales_order_void_completions').select('id,void_id,sales_order_id,completed_at,version:reversal_snapshot->>version,request:reversal_snapshot->request,snapshot_void_id:reversal_snapshot->>voidId,snapshot_order_id:reversal_snapshot->>salesOrderId,refund_paid:reversal_snapshot->paymentEvidence->refundPaid,disposition:reversal_snapshot->paymentEvidence->disposition').eq('void_id',a.id).eq('sales_order_id',orderId).limit(2);
  const orders=await db.from('sales_orders').select('id,status').eq('id',orderId).limit(2);
  if(completions.error||orders.error||!Array.isArray(completions.data)||completions.data.length!==1||!Array.isArray(orders.data)||orders.data.length!==1)throw new Error('Completion unavailable');
  const x:unknown=completions.data[0],o:unknown=orders.data[0];
  if(!object(x)||!object(o)||o.id!==orderId||o.status!=='voided'||!validId(x.id)||x.void_id!==a.id||x.sales_order_id!==orderId||
    x.snapshot_void_id!==a.id||x.snapshot_order_id!==orderId||typeof x.completed_at!=='string'||!Number.isFinite(Date.parse(x.completed_at))||
    x.version!==(c.kind==='paid'?'paid_v1':'consolidated_v1')||canonical(x.request)!==canonical(expected)||
    (c.kind==='paid'&&(x.refund_paid!==false||x.disposition!==r.settlementChoice)))throw new Error('Completion identity mismatch');
  return {status:'observed',message:`Original request ${r.idempotencyKey}: completion ${x.id} for void ${a.id} was observed. This is not permission to execute, retry or pay a refund; financial reconciliation remains separately required.`};
}
