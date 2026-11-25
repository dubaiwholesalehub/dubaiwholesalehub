import { canonicalVoidRequest, validId } from './contracts.ts';
import type { VoidRpcContracts } from './rpc-contracts.ts';

type Client = {rpc:(name:string,args:Record<string,unknown>)=>PromiseLike<{data:unknown;error:unknown}>};
const record=(value:unknown):value is Record<string,unknown>=>value!==null && typeof value==='object' && !Array.isArray(value);

// Transport only. The server action must authorize and enforce the disabled
// release gate; the database independently checks eligibility under locks.
export async function invokeUnpaidVoid(client:unknown,form:FormData) {
  const request=canonicalVoidRequest(form);
  const args:VoidRpcContracts['execute_posted_sale_void_consolidated_v1']['Args']={
    p_sales_order_id:request.salesOrderId,p_void_date:request.voidDate,p_reason:request.reason,
    p_reason_category:request.reasonCategory,p_idempotency_key:request.idempotencyKey};
  let response:{data:unknown;error:unknown};
  try {response=await (client as Client).rpc('execute_posted_sale_void_consolidated_v1',args);}
  catch {throw new Error('No unpaid completion was verified. Reconcile the outcome using the same request ID.');}
  const {data,error}=response;
  if(error) throw new Error('Unpaid void failed. Reload the order and retain the same request ID.');
  if(!record(data)||data.version!=='consolidated_v1'||!validId(data.voidId)||data.salesOrderId!==request.salesOrderId||
    !record(data.request)||data.request.salesOrderId!==request.salesOrderId||data.request.voidDate!==request.voidDate||
    data.request.reason!==request.reason||data.request.reasonCategory!==request.reasonCategory||
    data.request.idempotencyKey!==request.idempotencyKey)
    throw new Error('Unpaid completion evidence mismatch. Do not submit another request ID.');
  return {voidId:data.voidId,refundPaid:false as const};
}

export function voidRequestKind(paymentState:string,documentStatus:string,form:FormData):'unpaid'|'paid' {
  if(documentStatus!=='voided') {
    if(paymentState==='unpaid') return 'unpaid';
    if(paymentState==='partially_paid'||paymentState==='fully_paid') return 'paid';
    throw new Error('Payment state is inconsistent.');
  }
  // A paid completion synchronizes derived counters to zero. Replay must retain
  // the ORIGINAL confirmed snapshot, not select a new request from current zero
  // counters. This only selects an RPC; its immutable request check is decisive.
  const raw=form.get('expectedPayment');
  if(typeof raw!=='string'||raw.length>100000) throw new Error('Original confirmation required for replay.');
  const value:unknown=JSON.parse(raw);
  if(!record(value)||typeof value.paidAmount!=='string'||!/^\d+(\.\d{1,2})?$/.test(value.paidAmount))
    throw new Error('Original confirmation required for replay.');
  return /[1-9]/.test(value.paidAmount)?'paid':'unpaid';
}
