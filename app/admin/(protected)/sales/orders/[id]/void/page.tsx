import Link from "next/link";
import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { getVoidPreview, getVoidOrderIdentity, reportVoidPreviewFailure, requireVoidAdministrator } from "@/lib/sales-void/server";
import { validDate, validId } from "@/lib/sales-void/contracts";
import { EXECUTION_ENABLED } from "@/lib/sales-void/contracts";
import { PAID_FUNDS_EXECUTION_ENABLED } from "@/lib/sales-void/paid-rpc-proposals";
import { executionMessage } from "@/lib/sales-void/execution-controls";
import { VoidForm } from "./void-form";
export const dynamic="force-dynamic";
type Props={params:Promise<{id:string}>;searchParams:Promise<{date?:string}>};
export default async function SalesOrderVoidPage({params,searchParams}:Props) {
  await requireVoidAdministrator();
  const {id}=await params; const {date}=await searchParams;
  if (!validId(id)) notFound();
  const order=await getVoidOrderIdentity(id);
  if(!order)notFound();
  let preview: Awaited<ReturnType<typeof getVoidPreview>> | null=null;
  let error="";
  if (validDate(date)) {
    try { preview=await getVoidPreview(id,date); }
    catch (failure) { error=reportVoidPreviewFailure(failure); }
  } else if(date!==undefined) {
    error='Choose a valid advisory reversal date. No preview was requested; submission is unavailable.';
  }
  const requestId=preview ? randomUUID() : "";
  return <main className="mx-auto w-full max-w-6xl min-w-0 space-y-6 [overflow-wrap:anywhere]">
    <Link href={`/admin/sales/orders/${id}`} className="text-sm font-medium text-blue-700 hover:underline">Back to Sales Order</Link>
    <h1 className="text-2xl font-semibold">Void Sales Order — {order.number}</h1>
    <p className="break-all text-sm text-slate-600">Order ID: {order.id}</p>
    <Link href={`/admin/sales/orders/${id}/void/recovery`} className="text-sm font-medium text-blue-700 hover:underline">Inspect an original request after an uncertain response (read only)</Link>
    <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">{executionMessage(EXECUTION_ENABLED, PAID_FUNDS_EXECUTION_ENABLED)}</p>
    <p className="text-sm text-slate-700">Historical exclusions remain enforced. Run the advisory preview to inspect this order&apos;s blockers; an empty initial page is not evidence of eligibility.</p>
    <Link href="/admin/sales/orders/void-group" className="inline-block text-sm font-medium text-blue-700 hover:underline">Review a coordinated fictional-receipt group (read only)</Link>
    <form method="get" className="grid min-w-0 gap-4 rounded-xl border bg-card p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"><label className="block min-w-0 space-y-2 text-sm font-medium"><span className="block">Reversal date</span><input type="date" name="date" required defaultValue={validDate(date)?date:""} className="block h-10 w-full min-w-0 rounded-lg border bg-background px-3"/></label><button type="submit" className="inline-flex h-10 items-center justify-center rounded-lg bg-slate-900 px-4 text-sm font-medium text-white">Preview eligibility</button></form>
    {error && <p role="alert" className="break-words rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-950">{error}</p>}
    {preview && <>
      <dl className="grid gap-4 rounded-xl border bg-card p-5 sm:grid-cols-2">
        <div><dt>Document</dt><dd>{preview.documentStatus}</dd></div>
        <div><dt>Payment status</dt><dd>{preview.paymentState.replaceAll("_"," ")}</dd></div>
        <div><dt>Original total</dt><dd>{preview.currency} {preview.grandTotal}</dd></div>
        <div><dt>Paid / balance due</dt><dd>{preview.paidAmount} / {preview.balanceDue}</dd></div>
      </dl>
      <section className="space-y-3 rounded-xl border bg-card p-5"><h2 className="text-lg font-semibold">Eligibility blockers</h2><ul className="list-inside list-disc">{preview.blockers.map(b=><li key={b}>{b}</li>)}</ul></section>
      <section className="min-w-0 overflow-x-auto rounded-xl border bg-card p-5"><h2 className="text-lg font-semibold">Associated receipts, including cancelled history</h2>
        <table className="min-w-[620px] w-full text-left text-sm [&_th]:px-3 [&_th]:py-3 [&_td]:border-t [&_td]:px-3 [&_td]:py-3"><thead><tr><th>Receipt</th><th>Status</th><th>Amount</th><th>Allocated</th><th>Unallocated</th><th>Other targets</th></tr></thead><tbody>
          {preview.receipts.map(r=><tr key={r.receiptId}><td>{r.number}</td><td>{r.status}</td><td>{r.currency} {r.amount}</td><td>{r.allocatedAmount}</td><td>{r.unallocatedAmount}</td><td>{r.hasOtherTargets?"Yes":"No"}</td></tr>)}
        </tbody></table>{preview.receipts.length===0 && <p>No associated receipt history found.</p>}
      </section>
      <section className="space-y-3 rounded-xl border bg-card p-5"><h2 className="text-lg font-semibold">Order allocations</h2><ul>{preview.allocations.map(a=><li key={a.allocationId}>{a.allocationId}: original {a.originalAmount}, adjustment {a.adjustmentAmount}, effective {a.effectiveAmount}</li>)}</ul></section>
      <details><summary>Allocation adjustments and original journal references (not an approved reversal plan)</summary><pre className="overflow-auto text-xs">{JSON.stringify({adjustments:preview.adjustments,journals:preview.journalReferences},null,2)}</pre></details>
      <p>Credit and refund choices are proposals. No credit or refund has been posted. A pending refund is distinct from a verified refund payment.</p>
      {!preview.completionConsistent && <p role="alert">Status and completion evidence disagree. Accounting review is required.</p>}
      {preview.completion && preview.completionConsistent && <section className="space-y-3 rounded-xl border bg-card p-5"><h2 className="text-lg font-semibold">Completed void evidence</h2><p>Void {preview.completion.voidId}, completed {preview.completion.completedAt}</p><pre className="overflow-auto text-xs">{JSON.stringify(preview.completion.journalPairs,null,2)}</pre></section>}
      {/* A new server request/preview must not retain an earlier client confirmation. */}
      <VoidForm key={JSON.stringify([id,preview.voidDate,requestId,preview])} saleId={id} date={preview.voidDate} requestId={requestId} preview={preview}/>
    </>}
  </main>;
}
