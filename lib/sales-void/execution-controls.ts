// Frontend availability is never source clearance or financial authorization.
import {parsePreview, type Preview} from './contracts';
export function bothExecutionFlags(general:unknown, paid:unknown):boolean {
  return general===true && paid===true;
}
export function executionMessage(general:unknown, paid:unknown):string {
  if(typeof general!=='boolean'||typeof paid!=='boolean')return 'Execution unavailable: flag information is unverified. Do not submit.';
  return bothExecutionFlags(general,paid)
    ? 'Submission controls are available. Advisory results are not clearance: the server must verify current approvals, exclusions, period and locked source state before any correction.'
    : 'Execution is disabled. Both execution flags must be enabled; previews and original-request recovery remain read only.';
}
const singles=new Set(['24999b37-47a5-4685-9ac7-1629a35d4857','1ecbf139-5254-4fed-ab60-fa5f65ebb5ca']);
const pair=['7a546920-7b9c-4fe8-9067-c7563c71d810','fd48b336-79c1-4510-928c-e998d4470b56'];
export function individualControl(value:Preview,saleId:string,date:string,fictional:boolean):{ready:boolean;message:string} {
  if(saleId==='5eb7c935-640f-47a5-b43a-bc18d2c42fb7')return {ready:false,message:'SO003 / INV-2026-000001 remains on VAT hold and historically excluded. No submission is available.'};
  if(!singles.has(saleId))return {ready:false,message:pair.includes(saleId)?'This order requires the exact SO004 + SO011 coordinated correction. Individual submission is unavailable.':'This order is outside the reviewed operational scope. No submission is available.'};
  try {
    const p=parsePreview(value,saleId,date);
    if(!p.completionConsistent||p.completion||p.documentStatus!=='fulfilled'||p.paymentState==='inconsistent')throw Error('Unavailable');
    if(!fictional)return {ready:false,message:'Select the source-linked fictional receipt treatment to review this internal test correction. Real refunds and customer credits are not authorized here.'};
    if(p.fictionalReceiptPreview?.status!=='CLEARANCE_REQUIRED'||!p.fictionalReceiptPreview.sourceHash||!/^[a-f0-9]{64}$/.test(p.fictionalReceiptPreview.sourceHash))throw Error('Unverified');
    return {ready:true,message:'A source-bound request can be reviewed. Historical advisory blockers are not cleared by this form; current clearance, exclusions and locked checks remain mandatory on the server.'};
  }catch{return {ready:false,message:'Current source evidence is missing, stale, completed or unverified. Refresh the preview; do not submit or retry an uncertain request.'};}
}
export function coordinatedScope(ids:unknown):boolean {
  return Array.isArray(ids)&&ids.length===2&&ids.every(x=>typeof x==='string')&&JSON.stringify([...ids].sort())===JSON.stringify(pair);
}
