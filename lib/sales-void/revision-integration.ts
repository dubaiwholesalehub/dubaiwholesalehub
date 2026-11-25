// Pure request/response boundary. Execution is only reachable behind unchanged server gates.
import {paidVoidArguments} from './paid-integration.ts';
import {validId} from './contracts.ts';
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
function canonical(v:unknown):string {if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';if(object(v))return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';return JSON.stringify(v)??'undefined';}
export function revisionConfirmation(form:FormData):string|null {
 if(!form.has('revisionHash'))return null;
 const h=form.get('revisionHash');if(form.getAll('revisionHash').length!==1||typeof h!=='string'||!/^[a-f0-9]{64}$/.test(h))throw new Error('Invalid original revision confirmation');return h;
}
export async function invokeRevisionVoid(client:unknown,form:FormData) {
 const h=revisionConfirmation(form);if(!h)throw new Error('Revision confirmation required');
 const a=paidVoidArguments(form);const paid=/[1-9]/.test((a.p_expected_payment as {paidAmount:string}).paidAmount);
 const args={...a,p_expected_revision_hash:h};
 const expected={salesOrderId:a.p_sales_order_id,voidDate:a.p_void_date,reason:a.p_reason,reasonCategory:a.p_reason_category,idempotencyKey:a.p_idempotency_key,...(paid?{disposition:a.p_disposition,expectedPayment:a.p_expected_payment}:{}),engine:'revision_v1',revisionHash:h};
 const {data,error}=await (client as {rpc:(n:string,a:unknown)=>PromiseLike<{data:unknown;error:unknown}>}).rpc('execute_revision_aware_sale_void_v1',args);
 if(error||!object(data)||data.version!==(paid?'paid_v1':'consolidated_v1')||!validId(data.voidId)||data.salesOrderId!==a.p_sales_order_id||canonical(data.request)!==canonical(expected)||!object(data.revisionEvidence)||data.revisionEvidence.hash!==h||(paid&&(!object(data.paymentEvidence)||data.paymentEvidence.refundPaid!==false||data.paymentEvidence.disposition!==a.p_disposition)))throw new Error('Revision completion mismatch. Reconcile only the original request; do not retry.');
 return {voidId:data.voidId,refundPaid:false as const};
}
