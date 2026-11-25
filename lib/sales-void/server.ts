import "server-only";
import { requireRoles } from "@/lib/auth/require-admin";
import { parsePreview, validDate, validId } from "@/lib/sales-void/contracts";
import type { VoidRpcContracts } from "@/lib/sales-void/rpc-contracts";

export async function requireVoidAdministrator() {
  // Existing requireAdmin includes managers; use explicit active roles instead.
  return requireRoles(["super_admin", "admin"]);
}
export async function getVoidPreview(salesOrderId: string, voidDate: string) {
  const { supabase } = await requireVoidAdministrator();
  if (!validId(salesOrderId) || !validDate(voidDate)) throw new Error("Invalid order or reversal date.");
  // Temporary local typing until types are regenerated from a reviewed schema.
  // This adapter exposes one read-only RPC; no arbitrary names or execution RPC.
  const rpc = supabase.rpc as unknown as (name: "preview_sale_void_module_v2",
    args: VoidRpcContracts["preview_sale_void_module_v2"]["Args"]
  ) => Promise<{data: unknown; error: unknown}>;
  const {data,error}=await rpc("preview_sale_void_module_v2",{p_sales_order_id:salesOrderId,p_void_date:voidDate});
  if (error) throw new Error("Void preview is unavailable. Execution remains blocked.");
  return parsePreview(data,salesOrderId,voidDate);
}
