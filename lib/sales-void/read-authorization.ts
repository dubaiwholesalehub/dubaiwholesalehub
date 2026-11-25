type ReadClient = {
  auth: { getClaims: () => PromiseLike<{data: {claims?: {sub?: unknown}} | null; error: unknown}> };
  from: (name: 'profiles') => {select: (columns: string) => {eq: (key: string, value: string) => {single: () => PromiseLike<{data: unknown; error: unknown}>}}};
};
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
export async function voidReadAuthorization(client:unknown):Promise<'management'|'sales'> {
  const db=client as ReadClient;
  const {data,error}=await db.auth.getClaims();
  const id=data?.claims?.sub;
  if(error||typeof id!=='string'||!id)throw new Error('Authenticated order reader required');
  const profile=await db.from('profiles').select('id,role,is_active').eq('id',id).single();
  if(profile.error||!object(profile.data)||profile.data.id!==id||profile.data.is_active!==true)throw new Error('Active order reader required');
  if(['super_admin','admin','manager'].includes(String(profile.data.role)))return 'management';
  if(profile.data.role==='sales')return 'sales';
  throw new Error('Order read access required');
}
