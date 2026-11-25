// Pure fictional-receipt boundary. No credentials, SQL or automatic retry.
import {canonicalVoidRequest,validId} from './contracts.ts';
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const canonical=(v:unknown):string=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':obj(v)?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v)??'undefined';
export function fictionalRequest(form:FormData) {
 const r=canonicalVoidRequest(form),h=form.get('fictionalSourceHash');
 if(form.getAll('receiptTreatment').length!==1||form.get('receiptTreatment')!=='FICTIONAL'||form.getAll('fictionalSourceHash').length!==1||typeof h!=='string'||!/^[a-f0-9]{64}$/.test(h)||r.reasonCategory!=='test_entry'||r.settlementChoice!=='CUSTOMER_CREDIT')throw new Error('Fictional receipt source confirmation required');
 return {salesOrderId:r.salesOrderId,voidDate:r.voidDate,reason:r.reason,reasonCategory:r.reasonCategory,idempotencyKey:r.idempotencyKey,sourceHash:h,engine:'fictional_receipt_v1' as const};
}
function receiptIds(form:FormData):string[] {
 const raw=form.get('expectedPayment');if(form.getAll('expectedPayment').length!==1||typeof raw!=='string'||raw.length>120000)throw new Error('Original receipt identities required');const v:unknown=JSON.parse(raw);if(!obj(v)||!Array.isArray(v.allocations))throw new Error('Original receipt identities required');const ids:string[]=[];for(const a of v.allocations){if(!obj(a)||!validId(a.receiptId))throw new Error('Original receipt identity invalid');ids.push(a.receiptId);}return [...new Set(ids)].sort();
}
export function fictionalCheckpoint(form:FormData) {return {version:'fictional_void_checkpoint_v1' as const,request:fictionalRequest(form),receiptIds:receiptIds(form)};}
export function parseFictionalCheckpoint(v:unknown,orderId:string) {
 if(!obj(v)||Object.keys(v).sort().join(',')!=='receiptIds,request,version'||v.version!=='fictional_void_checkpoint_v1'||!obj(v.request)||Object.keys(v.request).sort().join(',')!=='engine,idempotencyKey,reason,reasonCategory,salesOrderId,sourceHash,voidDate'||v.request.salesOrderId!==orderId)throw new Error('Original fictional request mismatch');
 if(!Array.isArray(v.receiptIds)||!v.receiptIds.every(validId)||canonical(v.receiptIds)!==canonical([...new Set(v.receiptIds)].sort()))throw new Error('Original receipt identities invalid');
 const f=new FormData();f.set('expectedPayment',JSON.stringify({allocations:v.receiptIds.map(receiptId=>({receiptId}))}));for(const k of ['salesOrderId','voidDate','reason','reasonCategory','idempotencyKey']) {if(typeof v.request[k]!=='string')throw new Error('Invalid original request');f.set(k,v.request[k] as string);}f.set('settlementChoice','CUSTOMER_CREDIT');f.set('confirmed','yes');f.set('receiptTreatment','FICTIONAL');f.set('fictionalSourceHash',String(v.request.sourceHash));
 const c=fictionalCheckpoint(f);if(canonical(c)!==canonical(v))throw new Error('Original fictional checkpoint changed');return c;
}
export function validateFictionalCompletion(data:unknown,request:ReturnType<typeof fictionalRequest>,expectedReceiptIds:string[]) {
 if(!obj(data)||data.version!=='consolidated_v1'||!validId(data.voidId)||data.salesOrderId!==request.salesOrderId||canonical(data.fictionalRequest)!==canonical(request)||data.realCashMovement!==false||data.refundPaid!==false||!Array.isArray(data.fictionalReceiptEvidence)||!obj(data.request)||data.request.salesOrderId!==request.salesOrderId||data.request.idempotencyKey!==request.idempotencyKey||data.request.engine!=='revision_v1'||data.request.reason!==request.reason||data.request.voidDate!==request.voidDate)throw new Error('Fictional completion mismatch; reconcile original request without retry');
 const seen=new Set<string>();for(const e of data.fictionalReceiptEvidence) {if(!obj(e)||!validId(e.receiptId)||seen.has(e.receiptId)||typeof e.originalAmount!=='string'||!/^\d+\.\d{2}$/.test(e.originalAmount)||!/[1-9]/.test(e.originalAmount)||e.bookCashCorrection!=='-'+e.originalAmount||e.realCashMovement!==false||e.refundPaid!==false)throw new Error('Fictional receipt correction evidence invalid');seen.add(e.receiptId);}
 if(canonical([...seen].sort())!==canonical(expectedReceiptIds))throw new Error('Receipt completion identity mismatch');
 return {voidId:data.voidId,refundPaid:false as const};
}
type Client={rpc:(name:string,args:unknown)=>PromiseLike<{data:unknown;error:unknown}>};
export async function invokeFictionalVoid(client:unknown,form:FormData) {
 const r=fictionalRequest(form);const {data,error}=await(client as Client).rpc('execute_fictional_sale_void_v1',{p_sales_order_id:r.salesOrderId,p_void_date:r.voidDate,p_reason:r.reason,p_reason_category:r.reasonCategory,p_idempotency_key:r.idempotencyKey,p_expected_source_hash:r.sourceHash});if(error)throw new Error('Completion unverified; no retry');return validateFictionalCompletion(data,r,receiptIds(form));
}
export async function recoverFictionalVoid(client:unknown,checkpoint:ReturnType<typeof fictionalCheckpoint>) {
 const r=checkpoint.request;const {data,error}=await(client as Client).rpc('get_fictional_sale_void_completion_v1',{p_sale:r.salesOrderId,p_key:r.idempotencyKey});if(error)throw new Error('Fictional completion unavailable');if(data===null)return {status:'unknown' as const,message:'No matching completion observed. This does not prove rollback. Do not retry or replace the request.'};const result=validateFictionalCompletion(data,r,checkpoint.receiptIds);return {status:'observed' as const,message:`Original fictional-receipt request completion ${result.voidId} observed. No refund payment; separate reconciliation remains required.`};
}
