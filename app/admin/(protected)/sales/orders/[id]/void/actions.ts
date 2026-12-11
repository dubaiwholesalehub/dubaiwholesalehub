"use server";
import {bothExecutionFlags} from '@/lib/sales-void/execution-controls';
import {fictionalRequest,invokeFictionalVoid} from '@/lib/sales-void/fictional-integration';
import { requireVoidAdministrator, getVoidPreview } from "@/lib/sales-void/server";
import { blockedAction, canonicalVoidRequest, EXECUTION_ENABLED, type ActionState } from "@/lib/sales-void/contracts";
import { PAID_FUNDS_EXECUTION_ENABLED } from "@/lib/sales-void/paid-rpc-proposals";
import { paidVoidArguments, invokePaidVoid } from "@/lib/sales-void/paid-integration";
import { invokeUnpaidVoid, voidRequestKind } from "@/lib/sales-void/unpaid-integration";

import {revisionConfirmation,invokeRevisionVoid} from '@/lib/sales-void/revision-integration';

export async function requestSaleVoid(_previous: ActionState, form: FormData): Promise<ActionState> {
  const {supabase}=await requireVoidAdministrator();
  // Authorization is repeated on every submission, including forged requests.
  if(!bothExecutionFlags(EXECUTION_ENABLED,PAID_FUNDS_EXECUTION_ENABLED)) return blockedAction(form);
  const invalid=blockedAction(form);if(invalid.status==='invalid') return invalid;
  const request=canonicalVoidRequest(form);
  // Payment state comes from the server. The RPC repeats eligibility under locks.
  try {
    const preview=await getVoidPreview(request.salesOrderId,request.voidDate);
    if(form.get('receiptTreatment')==='FICTIONAL') {
      if(!EXECUTION_ENABLED || !PAID_FUNDS_EXECUTION_ENABLED)return blockedAction(form);
      const r=fictionalRequest(form);if(preview.fictionalReceiptPreview?.sourceHash!==r.sourceHash||preview.fictionalReceiptPreview.status!=="CLEARANCE_REQUIRED")throw new Error('Fictional receipt source changed or blocked');
      const result=await invokeFictionalVoid(supabase,form);return {status:'completed',message:`Void ${result.voidId} completed with source-linked fictional receipt correction. No real payment or refund.`};
    }
    const kind=voidRequestKind(preview.paymentState,preview.documentStatus,form);
    if(kind==='paid' ? !PAID_FUNDS_EXECUTION_ENABLED : !EXECUTION_ENABLED) return blockedAction(form);
    if(kind==='paid') paidVoidArguments(form);
    const revisionHash=revisionConfirmation(form);
    if((preview.revisionHash??null)!==revisionHash) throw new Error('Original revision confirmation changed');
    const result=revisionHash ? await invokeRevisionVoid(supabase,form) : kind==='paid' ? await invokePaidVoid(supabase,form) : await invokeUnpaidVoid(supabase,form);
    return {status:'completed',message:`Void ${result.voidId} completed. No refund payment was made.`};
  } catch {
    // A transport failure is not proof of rollback. Never auto-retry or mint a
    // replacement key, and do not leak database errors through the form.
    return {status:'unknown',message:'No completion was verified. Reload and reconcile using the original request ID and confirmation. Do not submit a new request ID.'};
  }
}
