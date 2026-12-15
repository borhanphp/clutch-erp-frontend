"use client";

import { PageHeader } from "@/components/ui/misc";
import { ProductForm } from "@/components/catalog/product-form";

export default function NewProductPage() {
  return (
    <div>
      <PageHeader title="Add product" breadcrumbs={[{ label: "Products", href: "/catalog/products" }, { label: "New" }]} />
      <ProductForm />
    </div>
  );
}
