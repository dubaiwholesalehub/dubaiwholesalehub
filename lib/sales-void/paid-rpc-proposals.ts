// Proposed SQL 015 contracts only. Never merge into deployed Database types
// or invoke until the reviewed installation and runtime prerequisites pass.
import type { Json } from '@/lib/database.types';
export const PAID_FUNDS_EXECUTION_ENABLED = false as const;
export type ProposedPaidFundsRpcContracts = {
  execute_paid_sale_void_v1: {
    Args: { p_sales_order_id:string; p_void_date:string; p_reason:string; p_reason_category:string; p_idempotency_key:string;
      p_disposition:'CUSTOMER_CREDIT'|'CUSTOMER_REFUND'; p_expected_payment:Json };
    Returns: Json;
  };
  get_customer_funds_report_v1: {Args:{p_customer:string};Returns:Json};
  manage_customer_credit_v1: {
    Args: { p_receipt: string; p_operation: 'reserve' | 'apply' | 'release' | 'approve_refund';
      p_amount: number; p_target_order: string | null; p_hold: string | null; p_reason: string; p_key: string };
    Returns: Json;
  };
  get_customer_funds_v1: { Args: { p_receipt: string }; Returns: Json };
  execute_customer_refund_v1: {
    Args: { p_reservation: string; p_amount: number; p_refund_date: string; p_method: string; p_reference: string; p_key: string };
    Returns: never; // Always rejects: no authoritative treasury adapter.
  };
};
