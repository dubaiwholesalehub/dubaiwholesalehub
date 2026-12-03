import "server-only";
import { requireRoles } from "@/lib/auth/require-admin";
import { validId } from "@/lib/sales-void/contracts";
import {readIndividualPreview, PreviewReadError} from './preview-read';
import {randomUUID} from 'node:crypto';

export async function requireVoidAdministrator() {
  // Existing requireAdmin includes managers; use explicit active roles instead.
  return requireRoles(["super_admin", "admin"]);
}
export async function getVoidPreview(salesOrderId: string, voidDate: string) {
  const { supabase } = await requireVoidAdministrator();
  return readIndividualPreview(supabase,salesOrderId,voidDate);
}

export function reportVoidPreviewFailure(error:unknown):string {
  const reference=randomUUID();
  // No raw Error/cause/message, database hint/details, payload or auth context.
  const diagnostic=error instanceof PreviewReadError?error.diagnostic:
    {version:'void_read_diagnostic_v1',phase:'unexpected',kind:'unclassified_failure'};
  console.error(JSON.stringify({event:'void_preview_failed',reference,...diagnostic}));
  const message=error instanceof PreviewReadError?error.message:'Preview could not be verified. Execution remains disabled.';
  return message+' Diagnostic reference: '+reference;
}

export async function getVoidOrderIdentity(salesOrderId:string) {
  const {supabase}=await requireVoidAdministrator();
  if(!validId(salesOrderId))throw new Error('Invalid order identity');
  // The ordinary authenticated app connection and existing sales_orders RLS.
  // No service role, private correction table access or permission fallback.
  const {data,error}=await supabase.from('sales_orders').select('id,order_number').eq('id',salesOrderId).maybeSingle();
  if(error)throw new Error('Order identity read unavailable');
  if(!data)return null;
  if(data.id!==salesOrderId||typeof data.order_number!=='string'||!data.order_number.trim()||data.order_number.length>128)throw new Error('Invalid order identity response');
  return {id:data.id,number:data.order_number};
}
