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
export async function loadHistoricalCorrectionSummaryRows(): Promise<{sales_order_id:string}[]> {
  throw new VoidReadUnavailable('history_read_contract_unavailable');
}
