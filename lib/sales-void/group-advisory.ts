import {parsePreview,validDate,validId,type Preview} from './contracts.ts';
import {parseCoordinatedPreview} from './coordinated-integration.ts';
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const text=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=128;
const units=(v:unknown):bigint=>{
 if(typeof v!=='string'||!/^\d+(?:\.\d{1,8})?$/.test(v))throw new Error('Invalid advisory amount');
 const [a,b='']=v.split('.');return BigInt(a)*100000000n+BigInt(b.padEnd(8,'0'));
};
export type BlockedGroupAdvisory={version:'coordinated_blocked_preview_v1';orderIds:string[];voidDate:string;
 orders:{salesOrderId:string;number:string;preview:Preview}[];
 receipts:{receiptId:string;number:string;status:string;amount:string;effectiveAllocated:string;allEffectiveAllocationsInGroup:boolean;
 allocations:{allocationId:string;salesOrderId:string;effectiveAmount:string}[]}[];
 blockers:string[];sourceHash:null;eligible:false;executionEnabled:false;lockedPreflightPassed:false;refundPaid:false;realCashMovement:false};
export function parseGroupAdvisory(v:unknown,requestedIds:string[],date:string):BlockedGroupAdvisory|ReturnType<typeof parseCoordinatedPreview> {
 if(object(v)&&v.version==='coordinated_preview_v1')return parseCoordinatedPreview(v,requestedIds,date);
 const ids=[...requestedIds].sort();
 if(ids.length!==2||new Set(ids).size!==2||!ids.every(validId)||!validDate(date)||!object(v)||v.version!=='coordinated_blocked_preview_v1'||
 JSON.stringify(v.orderIds)!==JSON.stringify(ids)||v.voidDate!==date||v.sourceHash!==null||v.eligible!==false||v.executionEnabled!==false||v.lockedPreflightPassed!==false||v.refundPaid!==false||v.realCashMovement!==false||
 !Array.isArray(v.blockers)||!v.blockers.every(b=>typeof b==='string'&&/^[A-Z][A-Z0-9_]{1,100}$/.test(b))||!["VOID_HISTORICAL_ORDER_EXCLUDED", "RC10_EXECUTION_DISABLED", "CLEARANCE_POLICY_NOT_UNIQUELY_APPROVED", "CLEARANCE_DECISION_NOT_UNIQUELY_APPROVED", "CLEARANCE_EXPIRED_DURING_VERIFICATION"].some(b=>(v.blockers as string[]).includes(b))||!v.blockers.includes('VOID_GROUP_LOCKED_PREFLIGHT_NOT_COMPLETED')||!Array.isArray(v.orders)||v.orders.length!==2||!Array.isArray(v.receipts)||v.receipts.length>100)throw new Error('Invalid blocked group advisory');
 const seen=new Set<string>(),expectedReceipts=new Set<string>();
 for(const o of v.orders){
  if(!object(o)||!validId(o.salesOrderId)||!ids.includes(o.salesOrderId)||seen.has(o.salesOrderId)||!text(o.number))throw new Error('Invalid advisory order identity');
  const p=parsePreview(o.preview,o.salesOrderId,date);seen.add(o.salesOrderId);
  if(p.currency!=='AED'||!p.blockers.every(b=>(v.blockers as string[]).includes(b)))throw new Error('Incomplete advisory blocker coverage');
  for(const r of p.receipts)expectedReceipts.add(r.receiptId);
 }
 const receipts=new Set<string>(),allocations=new Set<string>();
 for(const r of v.receipts){
  if(!object(r)||!validId(r.receiptId)||receipts.has(r.receiptId)||!expectedReceipts.has(r.receiptId)||!text(r.number)||!text(r.status)||typeof r.allEffectiveAllocationsInGroup!=='boolean'||!Array.isArray(r.allocations)||r.allocations.length>1000)throw new Error('Invalid advisory receipt');
  receipts.add(r.receiptId);const amount=units(r.amount),effective=units(r.effectiveAllocated);let sum=0n,outside=false;
  if(amount<=0n)throw new Error('Invalid receipt amount');
  for(const a of r.allocations){if(!object(a)||!validId(a.allocationId)||allocations.has(a.allocationId)||!validId(a.salesOrderId))throw new Error('Invalid allocation ownership');allocations.add(a.allocationId);const value=units(a.effectiveAmount);sum+=value;if(value>0n&&!ids.includes(a.salesOrderId))outside=true;}
  if(sum!==effective||r.allEffectiveAllocationsInGroup===outside||outside&&!v.blockers.includes('VOID_UNEXPECTED_ALLOCATION_TARGET'))throw new Error('Unreconciled advisory ownership');
 }
 if(receipts.size!==expectedReceipts.size)throw new Error('Incomplete receipt coverage');
 return v as BlockedGroupAdvisory;
}
