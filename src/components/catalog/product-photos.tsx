"use client";

import { useRef, useState, type DragEvent, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, ImagePlus, Images, Loader2, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ApiError, http } from "@/lib/api";
import { useApiMutation } from "@/lib/hooks";
import type { ProductImage } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/overlay";

const MAX_PHOTOS = 8;
const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

/** Photos shown in the online shop. The first photo is the main one. */
export function ProductPhotos({ productId, images, canEdit }: { productId: number; images: ProductImage[]; canEdit: boolean }) {
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<{ done: number; total: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [removing, setRemoving] = useState<ProductImage | null>(null);

  const refresh = () =>
    queryClient.invalidateQueries({
      predicate: (query) => {
        const key = query.queryKey[0] === "scoped" ? query.queryKey.slice(3) : query.queryKey;
        return key[0] === "products" || key[0] === "online-store";
      },
    });

  const reorder = useApiMutation((ids: number[]) => http.put<ProductImage[]>(`products/${productId}/images/order`, { ids }), {
    onSuccess: () => void refresh(),
  });
  const remove = useApiMutation((image: ProductImage) => http.delete(`products/${productId}/images/${image.id}`), {
    success: "Photo removed",
    onSuccess: () => {
      setRemoving(null);
      void refresh();
    },
  });

  const upload = async (files: File[]) => {
    const room = MAX_PHOTOS - images.length;
    const accepted = files.filter((file) => {
      if (!ACCEPTED.includes(file.type)) {
        toast.error(`${file.name}: use a JPG, PNG or WebP photo.`);
        return false;
      }
      if (file.size > MAX_BYTES) {
        toast.error(`${file.name} is larger than 5 MB.`);
        return false;
      }
      return true;
    });
    if (accepted.length > room) toast.error(`Only ${room} more photo${room === 1 ? "" : "s"} can be added (up to ${MAX_PHOTOS}).`);
    const batch = accepted.slice(0, Math.max(0, room));
    if (batch.length === 0) return;

    setUploading({ done: 0, total: batch.length });
    let added = 0;
    for (const file of batch) {
      const form = new FormData();
      form.append("image", file);
      try {
        await http.upload<ProductImage>(`products/${productId}/images`, form);
        added += 1;
      } catch (error) {
        toast.error(`${file.name}: ${error instanceof ApiError ? error.message : "upload failed."}`);
      }
      setUploading({ done: added, total: batch.length });
    }
    setUploading(null);
    if (added > 0) toast.success(added === 1 ? "Photo added" : `${added} photos added`);
    await refresh();
  };

  const move = (index: number, to: number) => {
    const ids = images.map((image) => image.id);
    const [id] = ids.splice(index, 1);
    ids.splice(to, 0, id);
    reorder.mutate(ids);
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (canEdit && !uploading) void upload(Array.from(event.dataTransfer.files));
  };

  const full = images.length >= MAX_PHOTOS;

  return (
    <Card>
      <CardHeader
        icon={<Images className="h-[18px] w-[18px]" />}
        title="Website photos"
        description={`${images.length} of ${MAX_PHOTOS} · the first photo is the main one`}
        action={
          canEdit && (
            <Button size="sm" variant="secondary" icon={<ImagePlus className="h-4 w-4" />} onClick={() => input.current?.click()} disabled={full || !!uploading}>
              Add photos
            </Button>
          )
        }
      />
      <CardBody>
        <input
          ref={input}
          type="file"
          accept={ACCEPTED.join(",")}
          multiple
          className="hidden"
          onChange={(event) => {
            void upload(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />

        {images.length === 0 && !uploading ? (
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => input.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cn(
              "flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-10 text-center transition",
              dragging ? "border-brand bg-brand/5" : "border-line-strong bg-surface-2",
              canEdit && "hover:border-brand/50",
            )}
          >
            <ImagePlus className="h-7 w-7 text-muted" />
            <span className="text-sm font-semibold text-ink">{canEdit ? "Drop photos here or tap to choose" : "No photos yet"}</span>
            <span className="text-xs text-muted">JPG, PNG or WebP, up to 5 MB each. Square photos look best.</span>
          </button>
        ) : (
          <div
            className="grid grid-cols-2 gap-3 sm:grid-cols-4"
            onDragOver={(event) => {
              if (!canEdit) return;
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
          >
            {images.map((image, index) => (
              <figure key={image.id} className="group relative aspect-square overflow-hidden rounded-xl border border-line bg-surface-2">
                {/* Plain img: photos are served from the API's storage, whose host differs per deployment. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.url} alt={image.alt ?? ""} className="h-full w-full object-cover" loading="lazy" />
                {index === 0 && (
                  <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-brand px-1.5 py-0.5 text-[10px] font-bold text-on-brand">
                    <Star className="h-3 w-3" /> Main
                  </span>
                )}
                {canEdit && (
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-black/70 to-transparent p-2 pt-6 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                    <div className="flex gap-1">
                      <PhotoButton label="Move left" disabled={index === 0 || reorder.isPending} onClick={() => move(index, index - 1)}>
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </PhotoButton>
                      <PhotoButton label="Move right" disabled={index === images.length - 1 || reorder.isPending} onClick={() => move(index, index + 1)}>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </PhotoButton>
                      {index > 0 && (
                        <PhotoButton label="Make main photo" disabled={reorder.isPending} onClick={() => move(index, 0)}>
                          <Star className="h-3.5 w-3.5" />
                        </PhotoButton>
                      )}
                    </div>
                    <PhotoButton label="Remove photo" onClick={() => setRemoving(image)} danger>
                      <Trash2 className="h-3.5 w-3.5" />
                    </PhotoButton>
                  </div>
                )}
              </figure>
            ))}
            {uploading &&
              Array.from({ length: uploading.total - uploading.done }).map((_, i) => (
                <div key={`up-${i}`} className="flex aspect-square items-center justify-center rounded-xl border border-dashed border-line-strong bg-surface-2">
                  <Loader2 className="h-5 w-5 animate-spin text-muted" />
                </div>
              ))}
            {canEdit && !full && !uploading && (
              <button
                type="button"
                onClick={() => input.current?.click()}
                className={cn(
                  "flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed text-xs font-semibold text-muted transition hover:border-brand/50 hover:text-brand",
                  dragging ? "border-brand bg-brand/5" : "border-line-strong",
                )}
              >
                <ImagePlus className="h-5 w-5" /> Add
              </button>
            )}
          </div>
        )}
      </CardBody>

      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={() => removing && remove.mutate(removing)}
        title="Remove this photo?"
        message="It will be deleted and disappear from the website."
        confirmLabel="Remove photo"
        loading={remove.isPending}
      />
    </Card>
  );
}

function PhotoButton({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex h-7 w-7 items-center justify-center rounded-lg bg-white/90 text-ink shadow-sm transition hover:bg-white disabled:opacity-40",
        danger && "text-red-600",
      )}
    >
      {children}
    </button>
  );
}
