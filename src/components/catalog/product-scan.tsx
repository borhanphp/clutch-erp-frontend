"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ExternalLink, Package, Store, Warehouse } from "lucide-react";
import { http } from "@/lib/api";
import { money, qty } from "@/lib/format";
import { usePermissions, useScopedQuery } from "@/lib/hooks";
import { Badge, StockBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/misc";
import { Modal } from "@/components/ui/overlay";
import type { LookupProduct } from "@/components/inventory/product-picker";
import type { ProductDetail } from "./types";

/**
 * Look a product up by its barcode or SKU and show its details: price, and how many are in
 * each branch. `lookup` returns false when nothing matches (an error toast is shown).
 */
export function useProductScan(options: { branchId?: number | null } = {}) {
  const [productId, setProductId] = useState<number | null>(null);

  const lookup = async (code: string, { quiet = false }: { quiet?: boolean } = {}): Promise<boolean> => {
    try {
      const product = await http.get<LookupProduct>("products/scan", { code: code.trim() });
      setProductId(product.id);
      return true;
    } catch (error) {
      if (!quiet) toast.error(error instanceof Error ? error.message : `No product has the barcode ${code}.`);
      return false;
    }
  };

  const modal = <ProductScanModal productId={productId} branchId={options.branchId ?? null} onClose={() => setProductId(null)} />;

  return { lookup, modal };
}

function ProductScanModal({ productId, branchId, onClose }: { productId: number | null; branchId: number | null; onClose: () => void }) {
  const permissions = usePermissions();
  const id = String(productId ?? "");
  const { data, isLoading } = useScopedQuery(["products", "detail", id], () => http.get<ProductDetail>(`products/${id}`), { enabled: productId !== null });

  const product = data && String(data.product.id) === id ? data.product : undefined;
  const stocks = product ? [...data!.stocks].sort((a, b) => Number(b.branch_id === branchId) - Number(a.branch_id === branchId)) : [];
  const unit = product?.unit?.short_name;
  const onHand = stocks.reduce((sum, stock) => sum + Number(stock.quantity), 0);
  const image = product?.images?.[0]?.url;

  return (
    <Modal
      open={productId !== null}
      onClose={onClose}
      title="Product details"
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          {product && (
            <ButtonLink href={`/catalog/products/${product.id}`} icon={<ExternalLink className="h-4 w-4" />}>
              Open product
            </ButtonLink>
          )}
        </>
      }
    >
      {isLoading || !product ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-surface-2 text-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {image ? <img src={image} alt="" className="h-full w-full object-cover" /> : <Package className="h-6 w-6" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-base leading-snug font-semibold">{product.name}</p>
              <p className="mt-1 font-mono text-xs text-muted">
                SKU {product.sku}
                {product.barcode && ` · ${product.barcode}`}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {product.category && <Badge tone="slate">{product.category.name}</Badge>}
                {!product.is_active && <Badge tone="red">Inactive</Badge>}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Figure label="Sell price" value={money(product.sell_price)} strong />
            {permissions.manageInventory && <Figure label="Cost price" value={money(product.cost_price)} />}
            <Figure label="In stock (all branches)" value={qty(onHand, unit)} />
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Stock by branch</p>
            {stocks.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line px-4 py-5 text-center text-sm text-muted">No stock recorded yet.</p>
            ) : (
              <ul className="divide-y divide-line rounded-xl border border-line">
                {stocks.map((stock) => {
                  const Icon = stock.branch?.type === "warehouse" ? Warehouse : Store;
                  return (
                    <li key={stock.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                      <Icon className="h-4 w-4 shrink-0 text-muted" />
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{stock.branch?.name}</span>
                        {stock.branch_id === branchId && <span className="ml-2 text-xs font-medium text-brand">This branch</span>}
                        {stock.bin_location && <span className="block text-xs text-muted">Shelf {stock.bin_location}</span>}
                      </span>
                      <StockBadge onHand={Number(stock.quantity)} reorderLevel={product.reorder_level} />
                      <span className="tabular w-20 text-right font-semibold">{qty(stock.quantity, unit)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

function Figure({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded-xl border border-line bg-surface-2 px-3.5 py-2.5">
      <p className="text-xs text-muted">{label}</p>
      <p className={strong ? "tabular mt-0.5 text-base font-semibold" : "tabular mt-0.5 text-sm font-semibold"}>{value}</p>
    </div>
  );
}
