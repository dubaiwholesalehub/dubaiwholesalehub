// Additive types derived from offline SQL 002/008/009, not deployed-schema proof.
import type { Json } from "@/lib/database.types";
export type VoidRpcContracts = {
  execute_posted_sale_void_consolidated_v1: {
    Args: { p_sales_order_id: string; p_void_date: string; p_reason: string;
      p_reason_category: string; p_idempotency_key: string };
    Returns: Json;
  };
  preview_sale_void_module_v2: {
    Args: { p_sales_order_id: string; p_void_date: string };
    Returns: Json;
  };
  preview_sale_void_module_v1: {
    Args: { p_sales_order_id: string; p_void_date: string };
    Returns: Json;
  };
  get_sale_void_report_evidence_v1: {
    Args: { p_sales_order_ids: string[] };
    Returns: Json;
  };
};
// Apply only to a reviewed generated Database type. Does not grant execution.
export type WithVoidRpcContracts<T extends { public: { Functions: object } }> =
  Omit<T, "public"> & { public: Omit<T["public"], "Functions"> & {
    Functions: Omit<T["public"]["Functions"], keyof VoidRpcContracts> & VoidRpcContracts
  }};
