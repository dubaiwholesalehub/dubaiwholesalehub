import {randomUUID} from 'node:crypto';
import {requireVoidAdministrator} from '@/lib/sales-void/server';
import {CoordinatedVoidForm} from './group-form';
export const dynamic='force-dynamic';
export default async function CoordinatedVoidPage(){await requireVoidAdministrator();return <main className="space-y-4 p-6"><h1>Coordinated fictional-receipt void</h1><CoordinatedVoidForm requestId={randomUUID()} date={new Date().toISOString().slice(0,10)}/></main>;}
