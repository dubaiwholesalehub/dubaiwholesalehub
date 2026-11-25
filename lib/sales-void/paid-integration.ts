import { canonicalVoidRequest, validId } from './contracts.ts';
import { reconcileReceiptFunds, type ReceiptFunds } from './fund-reconciliation.ts';
import type { ProposedPaidFundsRpcContracts } from './paid-rpc-proposals.ts';
type Client={rpc:(name:string,args:Record<string,unknown>)=>PromiseLike<{data:unknown;error:unknown}>};
const object=(v:unknown):v is Record<string,unknown>=>v!==null && typeof v==='object' && !Array.isArray(v);
function canonicalJson(v:unknown):string {
  if(Array.isArray(v)) return '['+v.map(canonicalJson).join(',')+']';
  if(object(v)) return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonicalJson(v[k])).join(',')+'}';
  return JSON.stringify(v)??'undefined';
}
export function addFundsAmounts(a:string,b:string):string {
  const parse=(v:string)=>{if(!/^\d+(\.\d{1,2})?$/.test(v)) throw new Error('Invalid funds amount');const [whole,fraction='']=v.split('.');return BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));};
  const total=parse(a)+parse(b);return `${total/100n}.${String(total%100n).padStart(2,'0')}`;
}
export function paidVoidArguments(form:FormData):ProposedPaidFundsRpcContracts['execute_paid_sale_void_v1']['Args'] {
  const r=canonicalVoidRequest(form);
  const raw=form.get('expectedPayment');
  if(typeof raw!=='string'||raw.length>100000) throw new Error('Payment confirmation is missing');
  const expected:unknown=JSON.parse(raw);
  if(!object(expected)||typeof expected.paidAmount!=='string'||!/^\d+(\.\d{1,2})?$/.test(expected.paidAmount)||!Array.isArray(expected.allocations)) throw new Error('Invalid payment confirmation');
  return {p_sales_order_id:r.salesOrderId,p_void_date:r.voidDate,p_reason:r.reason,p_reason_category:r.reasonCategory,
    p_idempotency_key:r.idempotencyKey,p_disposition:r.settlementChoice,p_expected_payment:JSON.parse(raw)};
}
// Only call behind the server action's active-admin and hard-disabled gates.
export async function invokePaidVoid(client:unknown,form:FormData) {
  const args=paidVoidArguments(form);
  const {data,error}=await (client as Client).rpc('execute_paid_sale_void_v1',args);
  if(error) throw new Error('Paid void failed. Reload the order; reuse the same request ID when reconciling the outcome.');
  if(!object(data)||data.version!=='paid_v1'||!validId(data.voidId)||data.salesOrderId!==args.p_sales_order_id||
    !object(data.request)||!object(data.paymentEvidence)||data.paymentEvidence.refundPaid!==false||
    data.paymentEvidence.disposition!==args.p_disposition||data.request.disposition!==args.p_disposition||
    data.request.salesOrderId!==args.p_sales_order_id||data.request.idempotencyKey!==args.p_idempotency_key||data.request.reason!==args.p_reason||
    data.request.voidDate!==args.p_void_date||data.request.reasonCategory!==args.p_reason_category||
    canonicalJson(data.request.expectedPayment)!==canonicalJson(args.p_expected_payment))
    throw new Error('Paid completion evidence mismatch. Do not submit another request ID.');
  return {voidId:data.voidId,refundPaid:false as const};
}
export function parseManagedFundsReport(value:unknown,customerId:string) {
  if(!validId(customerId)||!object(value)||value.scope!=='managed_receipts_only'||value.customerId!==customerId||
    value.executionEnabled!==false||value.refundExecutionEnabled!==false||!Array.isArray(value.receipts)) throw new Error('Invalid funds report');
  const seen=new Set<string>();
  return value.receipts.map(row=>{
    if(!object(row)||row.version!=='customer_funds_v1'||row.customerId!==customerId||row.currency!=='AED'||!validId(row.receiptId)||seen.has(row.receiptId)) throw new Error('Invalid receipt funds');
    seen.add(row.receiptId);
    const state=reconcileReceiptFunds(row as ReceiptFunds);
    if(state.availableCredit!==row.availableCredit||state.remainingCustomerLiability!==row.remainingCustomerLiability) throw new Error('Funds report conservation mismatch');
    return {receiptId:row.receiptId,...state};
  });
}
export async function loadManagedFundsReport(client:unknown,customerId:string) {
  if(!validId(customerId)) throw new Error('Invalid customer');
  const {data,error}=await (client as Client).rpc('get_customer_funds_report_v1',{p_customer:customerId});
  if(error) throw new Error('Managed funds report unavailable');
  return parseManagedFundsReport(data,customerId);
}
export async function managedReceiptBalances(client:unknown,receipts:readonly {id:string;customer_id:string|null;unallocated_amount:unknown}[]) {
  const result=new Map<string,ReturnType<typeof parseManagedFundsReport>[number]>();
  for(const customer of new Set(receipts.map(r=>r.customer_id).filter((id):id is string=>id!==null))) {
    for(const state of await loadManagedFundsReport(client,customer)) {
      const receipt=receipts.find(r=>r.id===state.receiptId);
      if(!receipt) continue;
      if(receipt.customer_id!==customer||reconcileReceiptFunds({received:String(receipt.unallocated_amount),effectiveAllocated:'0',creditReserved:'0',refundReserved:'0',refunded:'0'}).availableCredit!==state.remainingCustomerLiability)
        throw new Error('Receipt/report snapshot changed; reload');
      result.set(state.receiptId,state);
    }
  }
  return result;
}
