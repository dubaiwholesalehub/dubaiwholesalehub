import Link from 'next/link';
import {notFound} from 'next/navigation';
import {requireVoidAdministrator,getVoidOrderIdentity} from '@/lib/sales-void/server';
import {validId} from '@/lib/sales-void/contracts';
import {RecoveryForm} from './recovery-form';
export const dynamic='force-dynamic';
export default async function RecoveryPage({params}:{params:Promise<{id:string}>}) {
 await requireVoidAdministrator();const {id}=await params;if(!validId(id))notFound();
 const order=await getVoidOrderIdentity(id);if(!order)notFound();
 return <main className="mx-auto max-w-3xl space-y-4 p-6">
   <Link href={`/admin/sales/orders/${id}`}>Back to Sales Order</Link>
   <h1 className="text-2xl font-semibold">Inspect original Void request — {order.number}</h1>
   <p>Use the exact request saved before submission. Never reconstruct the original payment snapshot from current zero balances. Missing evidence does not prove rollback. This recovery interface is read only: it cannot submit, retry, void or refund, regardless of module execution flags.</p>
   <RecoveryForm orderId={id}/>
 </main>;
}
