// Report adapters retain original amounts and require completion evidence.
// Monetary arithmetic uses decimal strings/BigInt, never binary floating point.
type Sale = { status: string; grandTotal: string; balanceDue: string; paidAmount: string };
type Completion = { salesOrderId: string; completedAt: string; voidDate: string };
function cents(value:string):bigint {
  if (!/^\d+(\.\d{1,2})?$/.test(value)) throw new Error("Invalid report amount");
  const [whole,fraction=""]=value.split(".");
  return BigInt(whole)*100n+BigInt(fraction.padEnd(2,"0"));
}
export function currentSaleAmounts(sale:Sale, completion:Completion|null, historicalCorrection:boolean) {
  const completed=completion!==null;
  if (completion && (!/^\d{4}-\d{2}-\d{2}$/.test(completion.voidDate) ||
      !Number.isFinite(Date.parse(completion.voidDate+'T00:00:00Z')) ||
      new Date(completion.voidDate+'T00:00:00Z').toISOString().slice(0,10)!==completion.voidDate ||
      !Number.isFinite(Date.parse(completion.completedAt)))) throw new Error("Invalid completion date");
  if ((sale.status==="voided")!==completed || (completed && historicalCorrection)) throw new Error("Void/report evidence mismatch");
  // Both completion versions require zero effective allocations after release.
  // The report RPC validates paid completion evidence before this adapter runs.
  if (completed && cents(sale.paidAmount)!==0n) throw new Error("Paid void reporting contract unverified");
  const sales=cents(sale.grandTotal),ar=cents(sale.balanceDue);
  return {historicalSalesCents:sales,historicalArCents:ar,activeSalesCents:completed?0n:sales,activeArCents:completed?0n:ar};
}
export function unpaidVoidStatementEvent(sale:Sale, completion:Completion, historicalCorrection:boolean) {
  currentSaleAmounts(sale,completion,historicalCorrection);
  if (cents(sale.balanceDue)!==cents(sale.grandTotal)) throw new Error("Unpaid void AR mismatch");
  // Add an explicit reversal event on voidDate. Never remove the original sale
  // from historical/as-of statements, and never manufacture a receipt/refund.
  return {type:"sale_void" as const,date:completion.voidDate,creditCents:cents(sale.grandTotal),
    debitCents:0n,salesOrderId:completion.salesOrderId,refundCompleted:false as const};
}
// A combined customer statement retains receipt credits and the original sale.
// Reclassification AR -> Advances has zero combined-position effect. The sale
// reversal is shown once; a pending refund is never fabricated as a cash payment.
export const completedVoidStatementEvent=unpaidVoidStatementEvent;
