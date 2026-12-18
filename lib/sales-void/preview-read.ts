// Pure read adapters. Authorization belongs to the server caller and the RPC.
// This module never invokes an execution RPC or returns raw database errors.
import {parsePreview, validDate, validId} from './contracts.ts';
import {coordinatedSelection, parseCoordinatedPreview} from './coordinated-integration.ts';
import {parseGroupAdvisory} from './group-advisory.ts';

type Operation = 'individual_preview' | 'group_preview';
type Phase = 'input' | 'rpc' | 'transport' | 'contract';
type Kind = 'invalid_input' | 'permission_denied' | 'rpc_unavailable' |
  'dependency_unavailable' | 'source_blocked' | 'timeout' | 'database_error' |
  'transport_error' | 'response_contract';
type Client = {rpc:(name:string, args:Record<string,unknown>) =>
  PromiseLike<{data:unknown;error:unknown}>};
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const messages:Record<Kind,string>={
  invalid_input:'The order selection or advisory date is invalid.',
  permission_denied:'Preview read authorization was denied. The read-security contract needs review.',
  rpc_unavailable:'The expected preview RPC signature is unavailable. Review the installed RPC and schema cache.',
  dependency_unavailable:'A required preview dependency is unavailable. Review the installed read contract.',
  source_blocked:'Source evidence prevents this preview. Review the recorded blocker before proceeding.',
  timeout:'The preview timed out or could not acquire its required lock.',
  database_error:'The preview RPC failed. Review the sanitized server diagnostic.',
  transport_error:'No preview response was verified. Do not interpret this as eligibility.',
  response_contract:'The preview response failed strict contract validation. No eligibility was accepted.',
};
// Only exact reviewed domain codes may leave the database adapter. Never log an
// arbitrary message, details, hint, response, request, UUID, date or auth value.
const domainCodes=new Set([
  'CLEARANCE_POLICY_NOT_UNIQUELY_APPROVED','CLEARANCE_DECISION_NOT_UNIQUELY_APPROVED','CLEARANCE_EXPIRED_DURING_VERIFICATION',
  'VOID_ADMIN_REQUIRED','VOID_DATE_INVALID','VOID_ACCOUNTING_PERIOD_CLOSED',
  'FICTIONAL_SHARED_RECEIPT_ATTRIBUTION_REQUIRED','FICTIONAL_MANAGED_RECEIPT_UNSUPPORTED',
  'HISTORICAL_REVISION_STATE_UNSUPPORTED','HISTORICAL_REVISION_CHAIN_OR_PHYSICAL_CONTRACT_INVALID',
  'HISTORICAL_ITEM_SET_UNSUPPORTED','HISTORICAL_QUANTITY_CHANGE_UNSUPPORTED',
  'HISTORICAL_PHYSICAL_DIMENSION_CHANGE_UNSUPPORTED','HISTORICAL_COMMERCIAL_SOURCE_CARDINALITY',
  'HISTORICAL_EFFECT_JOURNAL_MISMATCH','VOID_GL_SOURCE_LINE_RECONCILIATION_FAILED',
  'VOID_REVENUE_SOURCE_MISSING','RC10_EXECUTION_DISABLED',
  'VOID_HISTORICAL_ORDER_EXCLUDED','COORDINATED_EXACT_TWO_ORDERS_REQUIRED',
  'COORDINATED_OUTSIDE_ALLOCATION_FORBIDDEN','COORDINATED_CONFIRMATION_SOURCE_CHANGED',
  'COORDINATED_ACCOUNTING_VAT_PROVENANCE_UNAPPROVED','COORDINATED_CLEARANCE_CONTRACT_INVALID',
  'FICTIONAL_RECEIPT_ACCOUNTANT_AND_SOURCE_CLEARANCE_REQUIRED',
  'HISTORICAL_VAT_INVOICE_AND_PROVENANCE_CONTRACTS_UNAPPROVED',
  'VOID_ACCOUNTING_PERIOD_NOT_UNIQUELY_OPEN','VOID_UNSUPPORTED_ORDER_STATE',
]);
export class PreviewReadError extends Error {
  readonly diagnostic:Readonly<{version:'void_read_diagnostic_v1';operation:Operation;phase:Phase;
    kind:Kind;sqlstate:string|null;domainCode:string|null}>;
  constructor(operation:Operation, phase:Phase, kind:Kind, sqlstate:string|null=null, domainCode:string|null=null) {
    super(messages[kind]+(domainCode?' Blocker: '+domainCode+'.':'')+' No execution is authorized by this preview.');this.name='PreviewReadError';
    this.diagnostic=Object.freeze({version:'void_read_diagnostic_v1',operation,phase,kind,sqlstate,domainCode});
  }
}
function rpcError(operation:Operation,error:unknown):PreviewReadError {
  const sqlstate=object(error)&&typeof error.code==='string'&&/^(?:[0-9A-Z]{5}|PGRST[0-9]{3})$/.test(error.code)?error.code:null;
  const domain=object(error)&&typeof error.message==='string'&&domainCodes.has(error.message)?error.message:null;
  const kind:Kind=sqlstate==='42501'||domain==='VOID_ADMIN_REQUIRED'?'permission_denied':
    ['PGRST202','42883'].includes(sqlstate??'')?'rpc_unavailable':
    ['42P01','42703','3F000','PGRST205'].includes(sqlstate??'')?'dependency_unavailable':
    ['57014','55P03','40P01'].includes(sqlstate??'')?'timeout':domain?'source_blocked':'database_error';
  return new PreviewReadError(operation,'rpc',kind,sqlstate,domain);
}
async function read(client:unknown, operation:Operation,name:string,args:Record<string,unknown>):Promise<unknown> {
  let response:unknown;
  try {response=await(client as Client).rpc(name,args);} catch {throw new PreviewReadError(operation,'transport','transport_error');}
  if(!object(response)||!('error' in response)||!('data' in response))throw new PreviewReadError(operation,'contract','response_contract');
  if(response.error!=null)throw rpcError(operation,response.error);
  return response.data;
}
export async function readIndividualPreview(client:unknown,orderId:string,date:string) {
  if(!validId(orderId)||!validDate(date))throw new PreviewReadError('individual_preview','input','invalid_input');
  const data=await read(client,'individual_preview','preview_sale_void_module_v2',{p_sales_order_id:orderId,p_void_date:date});
  try{return parsePreview(data,orderId,date);}catch{throw new PreviewReadError('individual_preview','contract','response_contract');}
}
export async function readGroupPreview(client:unknown,orderIds:unknown,date:unknown) {
  let selection:ReturnType<typeof coordinatedSelection>;
  try{selection=coordinatedSelection(orderIds,date);}catch{throw new PreviewReadError('group_preview','input','invalid_input');}
  const data=await read(client,'group_preview','preview_coordinated_sale_void_advisory_v1',{p_order_ids:selection.orderIds,p_void_date:selection.voidDate});
  try{return parseGroupAdvisory(data,selection.orderIds,selection.voidDate);}catch{throw new PreviewReadError('group_preview','contract','response_contract');}
}
