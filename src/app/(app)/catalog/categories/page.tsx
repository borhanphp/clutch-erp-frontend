"use client";

import { useState, type FormEvent } from "react";
import { Check, EyeOff, FolderTree, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { http } from "@/lib/api";
import { useApiMutation, usePermissions, useScopedQuery, useTransientState } from "@/lib/hooks";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FormGrid, Input, Switch, Textarea } from "@/components/ui/form";
import { ConfirmDialog, Modal } from "@/components/ui/overlay";
import { Dropdown, EmptyState, MenuItem, PageHeader, Skeleton } from "@/components/ui/misc";

const SWATCHES = ["#6366f1", "#8b5cf6", "#ec4899", "#f43f5e", "#f97316", "#f59e0b", "#eab308", "#10b981", "#14b8a6", "#0ea5e9", "#3b82f6", "#64748b"];

type Editing = Category | "new" | null;

export default function CategoriesPage() {
  const permissions = usePermissions();
  const [editing, setEditing] = useTransientState<Editing>(null);
  const [deleting, setDeleting] = useTransientState<Category | null>(null);
  const { data, isLoading } = useScopedQuery(["categories"], () => http.get<Category[]>("categories"));

  const remove = useApiMutation((category: Category) => http.delete(`categories/${category.id}`), {
    invalidate: [["categories"], ["products"]],
    success: "Category deleted",
    onSuccess: () => setDeleting(null),
  });

  const totalProducts = data?.reduce((sum, c) => sum + (c.products_count ?? 0), 0) ?? 0;

  return (
    <div>
      <PageHeader
        title="Categories"
        description={data ? `${data.length} categories · ${totalProducts} products` : "Group products for reporting and filtering."}
        actions={
          permissions.manageInventory && (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing("new")}>
              New category
            </Button>
          )
        }
      />

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-36 rounded-2xl" />
          ))}
        </div>
      ) : !data?.length ? (
        <Card>
          <EmptyState
            icon={<FolderTree className="h-6 w-6" />}
            title="No categories yet"
            description="Categories group products for filtering and stock reports."
            action={permissions.manageInventory && <Button onClick={() => setEditing("new")}>Create category</Button>}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {data.map((category) => {
            const share = totalProducts > 0 ? ((category.products_count ?? 0) / totalProducts) * 100 : 0;
            return (
              <Card key={category.id} className="group relative overflow-hidden p-5 transition hover:shadow-pop">
                <div className="relative flex items-start justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-sm" style={{ background: category.color }}>
                    <FolderTree className="h-5 w-5" />
                  </span>
                  {permissions.manageInventory && (
                    <Dropdown
                      trigger={({ toggle }) => (
                        <button onClick={toggle} className="rounded-lg p-1.5 text-muted hover:bg-surface-3 hover:text-ink" aria-label={`Actions for ${category.name}`}>
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                      )}
                    >
                      {(close) => (
                        <>
                          <MenuItem
                            icon={<Pencil />}
                            onClick={() => {
                              close();
                              setEditing(category);
                            }}
                          >
                            Edit
                          </MenuItem>
                          <MenuItem
                            icon={<Trash2 />}
                            danger
                            onClick={() => {
                              close();
                              setDeleting(category);
                            }}
                          >
                            Delete
                          </MenuItem>
                        </>
                      )}
                    </Dropdown>
                  )}
                </div>
                <h3 className="relative mt-4 flex items-center gap-1.5 truncate text-base font-semibold">
                  {category.name}
                  {!category.is_online && (
                    <span title="Hidden from the website" className="text-muted">
                      <EyeOff className="h-3.5 w-3.5" />
                    </span>
                  )}
                </h3>
                <p className="relative mt-0.5 line-clamp-2 min-h-[2.5rem] text-sm text-muted">{category.description || "No description"}</p>
                <div className="relative mt-4 flex items-center justify-between text-xs">
                  <span className="font-semibold text-ink">
                    {category.products_count ?? 0} product{category.products_count === 1 ? "" : "s"}
                  </span>
                  <span className="text-muted">{share.toFixed(0)}% of catalog</span>
                </div>
                <div className="relative mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3">
                  <div className="h-full rounded-full" style={{ width: `${Math.max(share, 2)}%`, background: category.color }} />
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {editing && <CategoryModal category={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          open
          onClose={() => setDeleting(null)}
          onConfirm={() => remove.mutate(deleting)}
          loading={remove.isPending}
          title={`Delete “${deleting.name}”?`}
          message={`${deleting.products_count ?? 0} product(s) in this category will become uncategorised. This cannot be undone.`}
          confirmLabel="Delete category"
        />
      )}
    </div>
  );
}

function CategoryModal({ category, onClose }: { category?: Category; onClose: () => void }) {
  const [name, setName] = useState(category?.name ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const [color, setColor] = useState(category?.color ?? SWATCHES[0]);
  const [isOnline, setIsOnline] = useState(category?.is_online ?? true);
  const [sortOrder, setSortOrder] = useState(category ? String(category.sort_order) : "0");

  const save = useApiMutation(
    (payload: Record<string, unknown>) => (category ? http.put<Category>(`categories/${category.id}`, payload) : http.post<Category>("categories", payload)),
    { invalidate: [["categories"], ["products"]], success: category ? "Category updated" : "Category created", onSuccess: onClose },
  );
  const errors = save.error?.errors ?? {};

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({ name, description: description || null, color, is_online: isOnline, sort_order: Number(sortOrder) || 0 });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={category ? "Edit category" : "New category"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="category-form" loading={save.isPending}>
            {category ? "Save" : "Create"}
          </Button>
        </>
      }
    >
      <form id="category-form" onSubmit={submit} className="space-y-4">
        <Field label="Name" required error={errors.name?.[0]}>
          {(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} invalid={!!errors.name} autoFocus />}
        </Field>
        <Field label="Description" error={errors.description?.[0]}>
          {(id) => <Textarea id={id} value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />}
        </Field>
        <Field label="Colour">
          {() => (
            <div className="flex flex-wrap gap-2">
              {SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  className={cn("flex h-8 w-8 items-center justify-center rounded-lg transition hover:scale-110", color === swatch && "ring-2 ring-ink ring-offset-2 ring-offset-surface")}
                  style={{ background: swatch }}
                  aria-label={`Colour ${swatch}`}
                >
                  {color === swatch && <Check className="h-4 w-4 text-white" />}
                </button>
              ))}
            </div>
          )}
        </Field>
        <div className="space-y-4 rounded-xl border border-line bg-surface-2 p-4">
          <Switch checked={isOnline} onChange={setIsOnline} label="Show on website" description="Hidden categories also hide their products from the online shop." />
          {isOnline && (
            <FormGrid>
              <Field label="Menu position" hint="Lower numbers come first" error={errors.sort_order?.[0]}>
                {(id) => <Input id={id} type="number" inputMode="numeric" min="0" max="9999" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />}
              </Field>
            </FormGrid>
          )}
        </div>
      </form>
    </Modal>
  );
}
