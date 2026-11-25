// Read-only conservation model. Inputs require verified, locked ledger evidence.
// This does not allocate funds, authorize settlement, or turn a preview into credit.
export type ReceiptFunds = { received:string; effectiveAllocated:string;
  creditReserved:string; refundReserved:string; refunded:string };
function cents(v:string):bigint {
  if(typeof v!=="string" || !/^\d+(\.\d{1,2})?$/.test(v)) throw new Error("Invalid ledger amount");
  const [whole,fraction=""]=v.split(".");return BigInt(whole)*100n+BigInt(fraction.padEnd(2,"0"));
}
function amount(v:bigint):string {return `${v/100n}.${String(v%100n).padStart(2,"0")}`;}
export function reconcileReceiptFunds(input:ReceiptFunds) {
  const received=cents(input.received),allocated=cents(input.effectiveAllocated),
    creditReserved=cents(input.creditReserved),refundReserved=cents(input.refundReserved),refunded=cents(input.refunded);
  const available=received-allocated-creditReserved-refundReserved-refunded;
  if(available<0n) throw new Error("Receipt funds are overcommitted");
  return {availableCredit:amount(available),reservedCredit:amount(creditReserved),
    pendingRefund:amount(refundReserved),completedRefund:amount(refunded),
    remainingCustomerLiability:amount(available+creditReserved+refundReserved),
    executionEnabled:false as const};
}
