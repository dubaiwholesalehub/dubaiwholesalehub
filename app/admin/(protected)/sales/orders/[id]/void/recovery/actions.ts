"use server";
import {requireVoidAdministrator} from '@/lib/sales-void/server';
import {recoverOriginalVoid,type RecoveryResult} from '@/lib/sales-void/request-recovery';
export async function inspectOriginalVoid(_previous:RecoveryResult,form:FormData):Promise<RecoveryResult> {
  const {supabase}=await requireVoidAdministrator();
  const id=form.get('salesOrderId'),raw=form.get('checkpoint');
  if(typeof id!=='string'||typeof raw!=='string')return {status:'unknown',message:'The original saved request is required. No operation was performed.'};
  try{return await recoverOriginalVoid(supabase,raw,id);}
  catch{return {status:'unknown',message:'The original completion could not be verified. Do not retry or create a new request. Ask the authorized accounting reviewer to reconcile the original ID.'};}
}
