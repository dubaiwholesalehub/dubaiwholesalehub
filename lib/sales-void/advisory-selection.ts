import {coordinatedSelection} from './coordinated-integration';
export function sameAdvisorySelection(ids:unknown,date:unknown,response:unknown):boolean {
 try {
  const s=coordinatedSelection(ids,date);
  if(!response||typeof response!=='object')return false;
  const r=response as Record<string,unknown>;
  return (r.version==='coordinated_preview_v1'||r.version==='coordinated_blocked_preview_v1')&&r.voidDate===s.voidDate&&JSON.stringify(r.orderIds)===JSON.stringify(s.orderIds);
 } catch {return false;}
}
