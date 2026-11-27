import { validDate } from "./contracts.ts";
// Read authorization and explicit availability states; never a financial fallback.
import { loadVoidReportEvidence, VoidEvidenceUnavailable } from './report-evidence.ts';
import { voidReadAuthorization } from './read-authorization.ts';
export { voidReadAuthorization } from './read-authorization.ts';
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
export class VoidReadUnavailable extends Error {
  constructor(public readonly reason:'not_authorized'|'history_not_configured'|'history_read_contract_unavailable') {
    super(reason==='not_authorized' ? 'Financial summary is unavailable for this role.' : reason==='history_read_contract_unavailable' ? 'Historical correction annotations have no approved application read contract. Corrected financial summaries are unavailable.' : 'Correction history is not configured. Financial summary is unavailable.');
    this.name='VoidReadUnavailable';
  }
}
export function correctionHistoryUnavailable(error:unknown):boolean {
  return object(error) && ['42P01','PGRST205'].includes(String(error.code)) &&
    typeof error.message==='string' && /\b(?:public\.)?historical_test_sale_corrections\b/.test(error.message);
}
export async function loadOrderVoidPresentation(client:unknown,ids:string[]) {
  if(await voidReadAuthorization(client)==='sales')return {status:'not_authorized' as const};
  try {
    return {status:'available' as const,evidence:await loadVoidReportEvidence(client,ids)};
  } catch(error) {
    if(error instanceof VoidEvidenceUnavailable)return {status:'EVIDENCE_UNAVAILABLE' as const};
    throw error;
  }
}

// The installed historical foundation is intentionally restricted. No application
// SELECT/RPC contract for these annotations is installed. Declare that boundary
// before querying; never reinterpret a permission denial or fabricate empty rows.
export type HistoricalCorrectionRow = {sales_order_id:string; correction_key:string; correction_date:string; correction_status:'completed'; original_sales_total:number; original_balance_due:number; inventory_units_restored:number; inventory_value_restored:number; recorded_at:string};
type ReadClient={rpc:(name:string,args:Record<string,unknown>)=>PromiseLike<{data:unknown;error:unknown}>};
export async function loadHistoricalCorrections(client:unknown,ids?:string[]):Promise<HistoricalCorrectionRow[]> {
  if(await voidReadAuthorization(client)!=='management') throw new VoidReadUnavailable('not_authorized');
  if(ids && (ids.length>200 || new Set(ids).size!==ids.length || ids.some(id=>!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(id)))) throw new Error('Invalid correction read scope');
  const response=await(client as ReadClient).rpc('get_historical_correction_read_v1',{p_sales_order_ids:ids??null});
  if(response.error) {
    if(object(response.error)&&response.error.code==='PGRST202'&&typeof response.error.message==='string'&&response.error.message.includes('get_historical_correction_read_v1')) throw new VoidReadUnavailable('history_read_contract_unavailable');
    throw new Error('Unable to verify historical correction evidence');
  }
  const value=response.data;
  if(!object(value)||value.version!=='correction_read_v1'||!Array.isArray(value.rows)||!Number.isInteger(value.count)||value.count!==value.rows.length||value.rows.length>1000) throw new Error('Incomplete historical correction coverage');
  const seen=new Set<string>();
  return value.rows.map((raw:unknown)=>{
    if(!object(raw)||typeof raw.sales_order_id!=='string'||!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(raw.sales_order_id)||seen.has(raw.sales_order_id)||(ids&&!ids.includes(raw.sales_order_id))||raw.correction_status!=='completed'||typeof raw.correction_key!=='string'||!raw.correction_key.trim()||typeof raw.correction_date!=='string'||!validDate(raw.correction_date)||typeof raw.recorded_at!=='string'||!Number.isFinite(Date.parse(raw.recorded_at))) throw new Error('Invalid historical correction evidence');
    const number=(key:string,places:number)=>{const v=raw[key];if(typeof v!=='string'||!(new RegExp('^\\d+(\\.\\d{1,'+places+'})?$')).test(v)||!Number.isSafeInteger(Math.round(Number(v)*10**places)))throw new Error('Invalid correction amount');return Number(v);};
    const row={sales_order_id:raw.sales_order_id,correction_key:raw.correction_key,correction_date:raw.correction_date,correction_status:'completed' as const,original_sales_total:number('original_sales_total',2),original_balance_due:number('original_balance_due',2),inventory_units_restored:number('inventory_units_restored',6),inventory_value_restored:number('inventory_value_restored',2),recorded_at:raw.recorded_at};
    if(row.original_balance_due>row.original_sales_total)throw new Error('Correction amount inconsistency');seen.add(row.sales_order_id);return row;
  });
}
export async function loadHistoricalCorrectionSummaryRows(client:unknown):Promise<HistoricalCorrectionRow[]> {return loadHistoricalCorrections(client);}
