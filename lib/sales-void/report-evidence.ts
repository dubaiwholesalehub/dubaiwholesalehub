import { voidReadAuthorization } from './read-authorization.ts';
// Runtime parser shared by actual report repositories. No network or env imports.
import { validId, validDate } from "./contracts.ts";
import { currentSaleAmounts } from "./reporting.ts";
export type VoidCompletion={salesOrderId:string;completionId:string;voidId:string;completedAt:string;voidDate:string};
export type ReportEvidence={salesOrderId:string;status:string;grandTotal:string;paidAmount:string;balanceDue:string;completion:VoidCompletion|null};
type RpcClient={rpc:(name:string,args:Record<string,unknown>)=>PromiseLike<{data:unknown;error:unknown}>};
const object=(v:unknown):v is Record<string,unknown>=>v!==null && typeof v==="object" && !Array.isArray(v);
const amount=(v:unknown):v is string=>typeof v==="string" && /^\d+(\.\d{1,2})?$/.test(v);
export function parseReportEvidence(value:unknown,ids:string[]):Map<string,ReportEvidence> {
  if (!Array.isArray(value) || value.length!==ids.length) throw new Error("Void report source coverage mismatch");
  const expected=new Set(ids), result=new Map<string,ReportEvidence>();
  for(const r of value) {
    if (!object(r) || !validId(r.salesOrderId) || !expected.has(r.salesOrderId) || result.has(r.salesOrderId) ||
        typeof r.status!=="string" || ![r.grandTotal,r.paidAmount,r.balanceDue].every(amount)) throw new Error("Invalid void report evidence");
    const c=r.completion;
    if(c!==null && (!object(c) || c.salesOrderId!==r.salesOrderId || !validId(c.completionId) || !validId(c.voidId) ||
       !validDate(c.voidDate) || typeof c.completedAt!=="string" || !Number.isFinite(Date.parse(c.completedAt)))) throw new Error("Invalid void completion");
    const row=r as ReportEvidence;
    currentSaleAmounts(row,row.completion,false);
    result.set(row.salesOrderId,row);
  }
  return result;
}
// Only a known absent read contract is presentation-unavailable. Strict consumers still throw.
export class VoidEvidenceUnavailable extends Error {
  readonly code = 'EVIDENCE_UNAVAILABLE' as const;
  constructor() { super('Void evidence unavailable'); this.name='VoidEvidenceUnavailable'; }
}
function missingVoidEvidenceContract(error:unknown):boolean {
  if(!object(error)||typeof error.message!=='string')return false;
  if(error.code==='PGRST202')return /^Could not find the function public\.get_sale_void_report_evidence_v1\([^)]*\) in the schema cache\.?$/.test(error.message);
  if(error.code==='42883')return /^function public\.get_sale_void_report_evidence_v1\([^)]*\) does not exist$/.test(error.message);
  if(error.code==='42P01')return /^relation "(?:public\.)?(?:sales_order_void_completions|historical_test_sale_corrections)" does not exist$/.test(error.message);
  return false;
}
export async function loadVoidReportEvidence(client:unknown,ids:string[]):Promise<Map<string,ReportEvidence>> {
  if (await voidReadAuthorization(client) !== 'management') throw new Error('Management Void evidence is unavailable for this role.');
  const unique=[...new Set(ids)];
  if(unique.some(x=>!validId(x))) throw new Error("Invalid report sale ID");
  const result=new Map<string,ReportEvidence>();
  for(let start=0;start<unique.length;start+=200) {
    const batch=unique.slice(start,start+200);
    const response=await (client as RpcClient).rpc("get_sale_void_report_evidence_v1",{p_sales_order_ids:batch});
    if(response.error) {
      if(missingVoidEvidenceContract(response.error))throw new VoidEvidenceUnavailable();
      throw new Error("Unable to verify completed void evidence");
    }
    for(const [id,value] of parseReportEvidence(response.data,batch)) result.set(id,value);
  }
  return result;
}
export function completionFor(evidence:Map<string,ReportEvidence>,id:string,knownStatus?:string):VoidCompletion|null {
  const row=evidence.get(id);
  if(!row || (knownStatus!==undefined && row.status!==knownStatus)) throw new Error("Sale/void report snapshot changed; reload the report");
  return row.completion;
}
export function completedVoidIds(evidence:Map<string,ReportEvidence>,corrected:Set<string>):Set<string> {
  const result=new Set<string>();
  for(const [id,row] of evidence) if(row.completion) {
    if(corrected.has(id)) throw new Error("Historical correction and void overlap");
    result.add(id);
  }
  return result;
}
