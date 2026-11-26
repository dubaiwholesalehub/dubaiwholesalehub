import {randomUUID} from 'node:crypto';
import {requireVoidAdministrator} from '@/lib/sales-void/server';
import {CoordinatedVoidForm} from './group-form';
export const dynamic='force-dynamic';
export default async function CoordinatedVoidPage(){await requireVoidAdministrator();return <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6"><h1 className="text-2xl font-semibold tracking-tight text-slate-950">Coordinated fictional-receipt void</h1><CoordinatedVoidForm requestId={randomUUID()} date={new Date().toISOString().slice(0,10)}/></main>;}
