// Pure contract validation. No database, environment or application imports.
import { isSettlementChoice, type SettlementChoice } from "./settlement.ts";
export const EXECUTION_ENABLED = false as const;
export type PaymentState = "unpaid" | "partially_paid" | "fully_paid" | "inconsistent";
export type Receipt = { receiptId: string; number: string; status: string; currency: string;
  amount: string; allocatedAmount: string; unallocatedAmount: string; hasOtherTargets: boolean };
export type Allocation = { allocationId: string; receiptId: string; originalAmount: string;
  adjustmentAmount: string; effectiveAmount: string };
export type HistoricalPreview = {version:"historical_net_preview_v1";originalRevenueModel:"component_split_v1"|"legacy_net_v1";originalRevenueJournalId:string;sourceJournalIds:string[];netStock:{originalInventoryItemId:string;productId:string;warehouseId:string;quantity:string;centValue:string}[];eligible:false;executionEnabled:false;reconciliationPassed:false};
export type Preview = { version: "void_module_preview_v1"; salesOrderId: string; voidDate: string;
  fictionalReceiptPreview?: {version:"fictional_receipt_preview_v1";status:"CLEARANCE_REQUIRED"|"SHARED_RECEIPT_BLOCKED"|"MANAGED_RECEIPT_BLOCKED"|"COMPLETED_HISTORY";sourceHash:string|null;eligible:false;executionEnabled:false;realCashMovement:false;refundPaid:false};
  revisionHash?: string | null; revisionModel?: "price_only_aed_v1" | "historical_net_aed_v1" | null; historicalPreview?: HistoricalPreview | null;
  documentStatus: string; paymentState: PaymentState; currency: string; grandTotal: string;
  paidAmount: string; balanceDue: string; effectivePaid: string; receipts: Receipt[];
  allocations: Allocation[]; adjustments: unknown[]; journalReferences: unknown[];
  blockers: string[]; eligible: false; executionEnabled: false;
  refundStatus: "not_executed_by_void_module"; creditStatus: "not_executed_by_void_module";
  completionConsistent: boolean; completion: null | { completionId: string; voidId: string;
  completedAt: string; journalPairs: {originalJournalId:string;reversalJournalId:string}[] } };
export type ActionState = { status: "blocked" | "invalid" | "completed" | "unknown"; message: string };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function validId(value: unknown): value is string { return typeof value === "string" && uuid.test(value); }
export function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value + "T00:00:00.000Z");
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}
export function currentUaeAdvisoryDate(now:Date=new Date()):string {
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dubai',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  const get=(type:string)=>parts.find(p=>p.type===type)?.value;
  const date=`${get('year')}-${get('month')}-${get('day')}`;
  if(!validDate(date))throw new Error('Advisory date unavailable');
  return date;
}
function record(v: unknown): v is Record<string, unknown> { return !!v && typeof v === "object" && !Array.isArray(v); }
const money = (v: unknown): v is string => typeof v === "string" && /^-?\d+(\.\d{1,2})?$/.test(v);
export function parsePreview(value: unknown, saleId: string, date: string): Preview {
  const bad = () => { throw new Error("Unexpected void preview. Execution remains blocked."); };
  if (!record(value)) return bad();
  if (value.version !== "void_module_preview_v1" || value.salesOrderId !== saleId || value.voidDate !== date ||
      value.executionEnabled !== false || value.eligible !== false ||
      value.refundStatus !== "not_executed_by_void_module" || value.creditStatus !== "not_executed_by_void_module" ||
      typeof value.documentStatus !== "string" || typeof value.currency !== "string" ||
      !["unpaid", "partially_paid", "fully_paid", "inconsistent"].includes(String(value.paymentState)) ||
      ![value.grandTotal,value.paidAmount,value.balanceDue,value.effectivePaid].every(money) ||
      !Array.isArray(value.blockers) || !value.blockers.every(x => typeof x === "string") ||
      !Array.isArray(value.receipts) || !Array.isArray(value.allocations) || !Array.isArray(value.adjustments) ||
      !Array.isArray(value.journalReferences) || typeof value.completionConsistent !== "boolean") return bad();
  if(value.fictionalReceiptPreview!=null) {const f=value.fictionalReceiptPreview;if(!record(f)||Object.keys(f).sort().join(',')!=="eligible,executionEnabled,realCashMovement,refundPaid,sourceHash,status,version"||f.version!=="fictional_receipt_preview_v1"||!["CLEARANCE_REQUIRED","SHARED_RECEIPT_BLOCKED","MANAGED_RECEIPT_BLOCKED","COMPLETED_HISTORY"].includes(String(f.status))||f.eligible!==false||f.executionEnabled!==false||f.realCashMovement!==false||f.refundPaid!==false||(f.sourceHash!==null&&(typeof f.sourceHash!=="string"||!/^[a-f0-9]{64}$/.test(f.sourceHash)))||(f.status!=="CLEARANCE_REQUIRED"&&f.sourceHash!==null))return bad();}
  if (value.revisionHash != null || value.revisionModel != null) {
    if (typeof value.revisionHash!=="string" || !/^[a-f0-9]{64}$/.test(value.revisionHash) || !["price_only_aed_v1","historical_net_aed_v1"].includes(String(value.revisionModel))) return bad();
  }
  if(value.revisionModel==="historical_net_aed_v1" && value.historicalPreview==null) return bad();
  if(value.historicalPreview!=null) {
    const h=value.historicalPreview;
    if(!record(h)||Object.keys(h).sort().join(',')!=="eligible,executionEnabled,netStock,originalRevenueJournalId,originalRevenueModel,reconciliationPassed,sourceJournalIds,version"||h.version!=="historical_net_preview_v1"||!["component_split_v1","legacy_net_v1"].includes(String(h.originalRevenueModel))||!validId(h.originalRevenueJournalId)||h.eligible!==false||h.executionEnabled!==false||h.reconciliationPassed!==false||!Array.isArray(h.sourceJournalIds)||!h.sourceJournalIds.every(validId)||new Set(h.sourceJournalIds).size!==h.sourceJournalIds.length||!h.sourceJournalIds.includes(h.originalRevenueJournalId)||!Array.isArray(h.netStock)||h.netStock.length===0) return bad();
    const seen=new Set<string>();
    for(const line of h.netStock) {
      if(!record(line)||Object.keys(line).sort().join(',')!=="centValue,originalInventoryItemId,productId,quantity,warehouseId"||!validId(line.originalInventoryItemId)||seen.has(line.originalInventoryItemId)||!validId(line.productId)||!validId(line.warehouseId)||typeof line.quantity!=="string"||!/^\d+(\.\d{1,8})?$/.test(line.quantity)||!/[1-9]/.test(line.quantity)||!money(line.centValue)||line.centValue.startsWith('-')) return bad();
      seen.add(line.originalInventoryItemId);
    }
  }
  for (const r of value.receipts) {
    if (!record(r) || !validId(r.receiptId) || typeof r.number !== "string" || typeof r.status !== "string" ||
        typeof r.currency !== "string" || typeof r.hasOtherTargets !== "boolean" ||
        ![r.amount,r.allocatedAmount,r.unallocatedAmount].every(money)) return bad();
  }
  for (const a of value.allocations) {
    if (!record(a) || !validId(a.allocationId) || !validId(a.receiptId) ||
        ![a.originalAmount,a.adjustmentAmount,a.effectiveAmount].every(money)) return bad();
  }
  const c=value.completion;
  if (c !== null && (!record(c) || !validId(c.completionId) || !validId(c.voidId) ||
      typeof c.completedAt !== "string" || !Number.isFinite(Date.parse(c.completedAt)) ||
      !Array.isArray(c.journalPairs))) return bad();
  if (record(c) && Array.isArray(c.journalPairs)) {
    const ids=new Set<string>();
    if (c.journalPairs.length<2) return bad();
    for (const p of c.journalPairs) {
      if (!record(p) || !validId(p.originalJournalId) || !validId(p.reversalJournalId) ||
          p.originalJournalId===p.reversalJournalId || ids.has(p.originalJournalId) || ids.has(p.reversalJournalId)) return bad();
      ids.add(p.originalJournalId);ids.add(p.reversalJournalId);
    }
  }
  if (value.completionConsistent && ((value.documentStatus==="voided")!==(c!==null))) return bad();
  return value as Preview;
}
export function validateRequest(form: FormData): string | null {
  if (!validId(form.get("salesOrderId")) || !validDate(form.get("voidDate")) || !validId(form.get("idempotencyKey"))) return "Invalid order, date or request ID.";
  const reason=form.get("reason");
  if (typeof reason !== "string" || reason.trim().length < 5 || reason.length > 2000) return "Enter a reason of 5â€“2000 characters.";
  if (!["test_entry","duplicate_invoice","accidental_entry","other"].includes(String(form.get("reasonCategory")))) return "Choose a void reason category.";
  if (form.getAll("settlementChoice").length!==1 || !isSettlementChoice(form.get("settlementChoice"))) return "Choose Customer Credit or Customer Refund.";
  if (["refundCompleted","refundAmount","refundDate","refundReference","creditCreated"].some(key=>form.has(key))) return "Refund recording and credit creation are separate verified operations.";
  if (form.get("confirmed") !== "yes") return "Confirm the accounting and inventory consequences.";
  return null;
}
export function canonicalVoidRequest(form:FormData) {
  const invalid=validateRequest(form);if(invalid) throw new Error(invalid);
  // Amounts/statuses from a browser are not accounting evidence. Future execution
  // must derive them under locks and bind this choice into immutable request data.
  return {salesOrderId:form.get("salesOrderId") as string,voidDate:form.get("voidDate") as string,
    reason:form.get("reason") as string,reasonCategory:form.get("reasonCategory") as string,
    idempotencyKey:form.get("idempotencyKey") as string,settlementChoice:form.get("settlementChoice") as SettlementChoice};
}
export function blockedAction(form: FormData): ActionState {
  const invalid=validateRequest(form);
  return invalid ? {status:"invalid",message:invalid} : {status:"blocked",message:"Void execution is disabled pending accounting verification, isolated tests and human review. No changes were made."};
}
