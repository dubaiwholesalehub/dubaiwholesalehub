// Approved choice policy and advisory arithmetic only. No financial writer.
import type { Preview } from "./contracts.ts";
export const DEFAULT_SETTLEMENT_CHOICE = "CUSTOMER_CREDIT" as const;
export type SettlementChoice = "CUSTOMER_CREDIT" | "CUSTOMER_REFUND";
export function isSettlementChoice(value:unknown):value is SettlementChoice {
  return value==="CUSTOMER_CREDIT" || value==="CUSTOMER_REFUND";
}
function cents(value:string,signed=false):bigint {
  if (!(signed?/^-?\d+(\.\d{1,2})?$/:/^\d+(\.\d{1,2})?$/).test(value)) throw new Error("Payment amount is invalid");
  const negative=value.startsWith("-");const [whole,fraction=""]=(negative?value.slice(1):value).split(".");
  return (negative?-1n:1n)*(BigInt(whole)*100n+BigInt(fraction.padEnd(2,"0")));
}
function money(value:bigint):string{return `${value/100n}.${String(value%100n).padStart(2,"0")}`;}
export function settlementPreview(preview:Preview,choice:SettlementChoice) {
  if(!isSettlementChoice(choice)) throw new Error("Select Customer Credit or Customer Refund");
  if(preview.currency!=="AED") throw new Error("Settlement preview requires verified currency treatment");
  const total=cents(preview.grandTotal),paid=cents(preview.paidAmount),balance=cents(preview.balanceDue);
  if(total<=0n || paid>total || balance!==total-paid || cents(preview.effectivePaid)!==paid) throw new Error("Payment totals do not reconcile");
  const state=paid===0n?"unpaid":paid===total?"fully_paid":"partially_paid";
  if(preview.paymentState!==state) throw new Error("Payment status does not reconcile");
  const receipts=new Map<string,typeof preview.receipts[number]>();
  for(const r of preview.receipts) {
    if(receipts.has(r.receiptId) || r.currency!==preview.currency || !["posted","cancelled"].includes(r.status) ||
       cents(r.allocatedAmount)+cents(r.unallocatedAmount)!==cents(r.amount)) throw new Error("Receipt history is incomplete or inconsistent");
    receipts.set(r.receiptId,r);
  }
  const ids=new Set<string>(),byReceipt=new Map<string,bigint>();let effectivePaid=0n;
  for(const a of preview.allocations) {
    const receipt=receipts.get(a.receiptId),raw=cents(a.originalAmount)+cents(a.adjustmentAmount,true),effective=cents(a.effectiveAmount);
    if(!receipt || ids.has(a.allocationId) || raw<0n || raw!==effective) throw new Error("Allocation history does not reconcile");
    ids.add(a.allocationId);
    const sum=(byReceipt.get(a.receiptId)??0n)+effective;byReceipt.set(a.receiptId,sum);
    if(sum>cents(receipt.allocatedAmount)) throw new Error("Order allocations exceed receipt allocation totals");
    if(receipt.status==="posted") effectivePaid+=effective;
  }
  if(effectivePaid!==paid) throw new Error("Posted allocations do not reconcile to the order payment");
  // Journal dimensions, accounting-period policy and the void-specific release/
  // refund writers are not verified by a UI summary. Never mark this executable.
  return {choice,currency:preview.currency,proposedAmount:money(paid),
    proposedCreditAmount:choice==="CUSTOMER_CREDIT"?money(paid):"0.00",
    proposedRefundAmount:choice==="CUSTOMER_REFUND"?money(paid):"0.00",
    cashBankChangeOnVoid:"0.00",actualRefundRecorded:"0.00",
    creditCreated:false,refundRequested:false,refundCompleted:false,executionEnabled:false,
    impact:paid===0n?"No customer funds to credit or refund.":choice==="CUSTOMER_CREDIT"
      ?"Proposed customer credit for future invoices. Original receipts and cash/bank remain unchanged. Credit becomes available only after verified posting."
      :"Proposed pending refund liability. Cash/bank remain unchanged until a separately authorized refund is recorded. No refund has been requested or completed."};
}

// Separate future refund-recording input. This is not accepted by the void
// action, does not verify an accounting transaction and never records a refund.
export type RefundRecordingProposal={refundDate:string;amount:string;paymentMethod:string;reference:string};
export function assessRefundRecordingProposal(input:RefundRecordingProposal,liability:string,alreadySettled:string) {
  const time=Date.parse(input.refundDate+"T00:00:00Z");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(input.refundDate) || !Number.isFinite(time) || new Date(time).toISOString().slice(0,10)!==input.refundDate ||
     !input.paymentMethod.trim() || !input.reference.trim()) throw new Error("Refund date, method and reference are required");
  const due=cents(liability),settled=cents(alreadySettled),amount=cents(input.amount);
  if(settled>due || amount<=0n || amount>due-settled) throw new Error("Refund exceeds the outstanding liability or has no positive amount");
  return {proposedAmount:money(amount),remainingAfterProposedRecording:money(due-settled-amount),
    partialRefund:amount<due-settled,executionEnabled:false,refundCompleted:false,
    blocker:"Verified refund authorization, ledger, treasury and settlement contracts required"};
}
