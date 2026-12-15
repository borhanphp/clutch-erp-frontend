"use client";

import { useParams } from "next/navigation";
import { http } from "@/lib/api";
import { useScopedQuery } from "@/lib/hooks";
import type { Product } from "@/lib/types";
import { PageHeader, Skeleton } from "@/components/ui/misc";
import { ProductForm } from "@/components/catalog/product-form";
import type { ProductDetail } from "@/components/catalog/types";

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  const { data } = useScopedQuery(["products", "detail", id], () => http.get<ProductDetail>(`products/${id}`));
  const product: Product | undefined = data?.product;

  return (
    <div>
      <PageHeader
        title={product ? `Edit ${product.name}` : "Edit product"}
        breadcrumbs={[{ label: "Products", href: "/catalog/products" }, { label: product?.name ?? "…", href: `/catalog/products/${id}` }, { label: "Edit" }]}
      />
      {product ? <ProductForm key={product.id} product={product} /> : <Skeleton className="h-[480px] w-full rounded-2xl" />}
    </div>
  );
}
