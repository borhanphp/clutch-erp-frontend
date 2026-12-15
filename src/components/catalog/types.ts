import type { Product, StockMovement } from "@/lib/types";

export interface ProductBranchStock {
  id: number;
  branch_id: number;
  product_id: number;
  quantity: number;
  avg_cost: number;
  bin_location: string | null;
  branch?: { id: number; name: string; code: string; type: "warehouse" | "store" | "office" };
}

/** GET products/{id} */
export interface ProductDetail {
  product: Product;
  stocks: ProductBranchStock[];
  movements: StockMovement[];
  trend: { day: string; qty_in: number | string; qty_out: number | string }[];
}
