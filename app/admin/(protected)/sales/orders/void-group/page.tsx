import {randomUUID} from 'node:crypto';
import {requireVoidAdministrator,getVoidOrderIdentity} from '@/lib/sales-void/server';
import {currentUaeAdvisoryDate} from '@/lib/sales-void/contracts';
import {CoordinatedVoidForm} from './group-form';
export const dynamic='force-dynamic';
export default async function CoordinatedVoidPage(){await requireVoidAdministrator();
 const initial=await Promise.all(['7a546920-7b9c-4fe8-9067-c7563c71d810','fd48b336-79c1-4510-928c-e998d4470b56'].map(getVoidOrderIdentity));
 return <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6"><h1 className="text-2xl font-semibold tracking-tight text-slate-950">Coordinated fictional-receipt void</h1>
 <section className="space-y-2 text-sm"><p>Default group; the advisory verifies the actual selection below.</p><ul className="space-y-1">{initial.map((o,i)=><li key={i}>{o?<a className="break-words text-blue-700 underline" href={'/admin/sales/orders/'+o.id}>{o.number}</a>:'Order identity unavailable — do not proceed.'}</li>)}</ul></section>
 <CoordinatedVoidForm requestId={randomUUID()} date={currentUaeAdvisoryDate()}/></main>;}
