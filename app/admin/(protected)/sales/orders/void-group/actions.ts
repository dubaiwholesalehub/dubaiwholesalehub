'use server';
import {bothExecutionFlags} from '@/lib/sales-void/execution-controls';
import {requireVoidAdministrator,reportVoidPreviewFailure} from '@/lib/sales-void/server';
import {readGroupPreview} from '@/lib/sales-void/preview-read';
import type {BlockedGroupAdvisory} from '@/lib/sales-void/group-advisory';
import {EXECUTION_ENABLED} from '@/lib/sales-void/contracts';
import {PAID_FUNDS_EXECUTION_ENABLED} from '@/lib/sales-void/paid-rpc-proposals';
import {coordinatedSelection,coordinatedCheckpoint,invokeCoordinatedVoid,parseCoordinatedCheckpoint,parseCoordinatedPreview,recoverCoordinatedVoid} from '@/lib/sales-void/coordinated-integration';
type State={status:'blocked'|'preview'|'completed'|'observed'|'unknown';message:string;preview?:ReturnType<typeof parseCoordinatedPreview>;blockedPreview?:BlockedGroupAdvisory};
export async function groupPreview(_s:State,f:FormData):Promise<State>{const {supabase}=await requireVoidAdministrator();
 // Advisory reads are independent of execution flags; the RPC still authorizes
 // and enforces source/historical guards. Execution below retains BOTH gates.
 try {const p=await readGroupPreview(supabase,f.getAll('orderId'),f.get('voidDate'));if(p.version==='coordinated_blocked_preview_v1')return {status:'blocked',message:'Advisory evidence only. The displayed clearance or exclusion blockers remain enforced; the locked execution preflight has not passed.',blockedPreview:p};return {status:'preview',message:'Both orders require complete, source-bound confirmation. No execution has occurred.',preview:p};}
 catch(error){return {status:'blocked',message:reportVoidPreviewFailure(error)};}}
export async function groupExecute(_s:State,f:FormData):Promise<State>{const {supabase}=await requireVoidAdministrator();if(!bothExecutionFlags(EXECUTION_ENABLED,PAID_FUNDS_EXECUTION_ENABLED))return {status:'blocked',message:'Execution is disabled. No records changed.'};
 let c:ReturnType<typeof parseCoordinatedCheckpoint>;try{const raw=f.get('checkpoint');if(typeof raw!=='string'||raw.length>120000)throw new Error('Original group checkpoint required');c=parseCoordinatedCheckpoint(JSON.parse(raw));const submitted=coordinatedCheckpoint(f,c.preview);if(JSON.stringify(submitted)!==JSON.stringify(c))throw new Error('Original group confirmation changed');}catch{return {status:'blocked',message:'The original group confirmation is missing, stale or invalid. No execution request was sent. Refresh and review the complete request.'};}try{const r=await invokeCoordinatedVoid(supabase,c);return {status:'completed',message:`Coordinated group ${r.groupId} completed; no real payment or refund.`};}catch{return {status:'unknown',message:'Completion unverified. Do not retry; recover the original group request.'};}}
export async function groupRecover(_s:State,f:FormData):Promise<State>{const {supabase}=await requireVoidAdministrator();
 try{const raw=f.get('checkpoint');if(typeof raw!=='string'||raw.length>120000)throw new Error('Private original checkpoint required');return await recoverCoordinatedVoid(supabase,parseCoordinatedCheckpoint(JSON.parse(raw)));}
 catch{return {status:'unknown',message:'The original coordinated completion could not be verified. Check the private original request. Do not retry or create a replacement request; missing evidence does not prove rollback.'};}}
