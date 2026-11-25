import Link from "next/link";
import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { getVoidPreview, requireVoidAdministrator } from "@/lib/sales-void/server";
import { validDate, validId } from "@/lib/sales-void/contracts";
import { VoidForm } from "./void-form";
export const dynamic="force-dynamic";
type Props={params:Promise<{id:string}>;searchParams:Promise<{date?:string}>};
export default async function SalesOrderVoidPage({params,searchParams}:Props) {
  await requireVoidAdministrator();
  const {id}=await params; const {date}=await searchParams;
  if (!validId(id)) notFound();
  let preview: Awaited<ReturnType<typeof getVoidPreview>> | null=null;
  let error="";
  if (validDate(date)) {
    try { preview=await getVoidPreview(id,date); }
    catch { error="Preview unavailable. No void is authorized."; }
  }
  const requestId=preview ? randomUUID() : "";
  return <main className="mx-auto max-w-5xl space-y-6 p-6">
    <Link href={`/admin/sales/orders/${id}`} className="underline">Back to Sales Order</Link>
    <h1 className="text-2xl font-semibold">Void Sales Order</h1>
    <Link href={`/admin/sales/orders/${id}/void/recovery`} className="underline">Inspect an original request after an uncertain response (read only)</Link>
    <p role="status" className="rounded border border-amber-300 p-3">Execution is disabled pending review and isolated validation. Preview results are advisory.</p>
    <form method="get"><label>Reversal date <input type="date" name="date" required defaultValue={validDate(date)?date:""} className="rounded border p-2"/></label> <button type="submit" className="rounded border p-2">Preview eligibility</button></form>
    {error && <p role="alert">{error}</p>}
    {preview && <>
      <dl className="grid gap-2 sm:grid-cols-2">
        <div><dt>Document</dt><dd>{preview.documentStatus}</dd></div>
        <div><dt>Payment status</dt><dd>{preview.paymentState.replaceAll("_"," ")}</dd></div>
        <div><dt>Original total</dt><dd>{preview.currency} {preview.grandTotal}</dd></div>
        <div><dt>Paid / balance due</dt><dd>{preview.paidAmount} / {preview.balanceDue}</dd></div>
      </dl>
      <section><h2 className="text-lg font-semibold">Eligibility blockers</h2><ul className="list-inside list-disc">{preview.blockers.map(b=><li key={b}>{b}</li>)}</ul></section>
      <section className="overflow-auto"><h2 className="text-lg font-semibold">Associated receipts, including cancelled history</h2>
        <table className="w-full text-left"><thead><tr><th>Receipt</th><th>Status</th><th>Amount</th><th>Allocated</th><th>Unallocated</th><th>Other targets</th></tr></thead><tbody>
          {preview.receipts.map(r=><tr key={r.receiptId}><td>{r.number}</td><td>{r.status}</td><td>{r.currency} {r.amount}</td><td>{r.allocatedAmount}</td><td>{r.unallocatedAmount}</td><td>{r.hasOtherTargets?"Yes":"No"}</td></tr>)}
        </tbody></table>{preview.receipts.length===0 && <p>No associated receipt history found.</p>}
      </section>
      <section><h2 className="text-lg font-semibold">Order allocations</h2><ul>{preview.allocations.map(a=><li key={a.allocationId}>{a.allocationId}: original {a.originalAmount}, adjustment {a.adjustmentAmount}, effective {a.effectiveAmount}</li>)}</ul></section>
      <details><summary>Allocation adjustments and original journal references (not an approved reversal plan)</summary><pre className="overflow-auto text-xs">{JSON.stringify({adjustments:preview.adjustments,journals:preview.journalReferences},null,2)}</pre></details>
      <p>Credit and refund choices are proposals. No credit or refund has been posted. A pending refund is distinct from a verified refund payment.</p>
      {!preview.completionConsistent && <p role="alert">Status and completion evidence disagree. Accounting review is required.</p>}
      {preview.completion && preview.completionConsistent && <section><h2 className="text-lg font-semibold">Completed void evidence</h2><p>Void {preview.completion.voidId}, completed {preview.completion.completedAt}</p><pre className="overflow-auto text-xs">{JSON.stringify(preview.completion.journalPairs,null,2)}</pre></section>}
      {/* A new server request/preview must not retain an earlier client confirmation. */}
      <VoidForm key={JSON.stringify([id,preview.voidDate,requestId,preview])} saleId={id} date={preview.voidDate} requestId={requestId} preview={preview}/>
    </>}
  </main>;
}
