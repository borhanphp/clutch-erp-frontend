"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, Barcode as BarcodeIcon, Printer, Settings2, Trash2 } from "lucide-react";
import { http } from "@/lib/api";
import { money } from "@/lib/format";
import { usePrintQueue, useScopedQuery } from "@/lib/hooks";
import { usePrinterSettings } from "@/lib/printer";
import { printsDirect, printStickers } from "@/lib/serial-printer";
import { priceWithTax } from "@/lib/utils";
import { useSession } from "@/providers/session-provider";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input, Select, Switch } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { DocumentSkeleton, n } from "@/components/documents/parts";
import { LabelPrintArea } from "@/components/documents/print-area";
import { ProductPicker, type LookupProduct } from "@/components/inventory/product-picker";
import { DEFAULT_LABEL_SETTINGS, LabelSheet, labelCode, priceSticker, rollLabelWidthMm, type LabelProduct, type LabelSettings } from "@/components/catalog/label-sheet";

const SETTINGS_KEY = "clutch.label-settings";
const MAX_LABELS = 500;

interface LabelLine {
  product: LabelProduct;
  copies: string;
}

function readSettings(): LabelSettings {
  try {
    return { ...DEFAULT_LABEL_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}") };
  } catch {
    return DEFAULT_LABEL_SETTINGS;
  }
}

/** "12:3,15:1" → copies wanted per product id. */
function parseItems(value: string | null): Map<number, number> {
  const items = new Map<number, number>();
  for (const part of (value ?? "").split(",")) {
    const [id, copies] = part.split(":").map(Number);
    if (id > 0) items.set(id, Math.max(1, Math.round(copies) || 1));
  }
  return items;
}

export default function ProductLabelsPage() {
  return (
    <Suspense fallback={<DocumentSkeleton />}>
      <ProductLabels />
    </Suspense>
  );
}

function ProductLabels() {
  const { company } = useSession();
  const itemsParam = useSearchParams().get("items");
  const [lines, setLines] = useState<LabelLine[]>([]);
  const [settings, setSettingsState] = useState<LabelSettings>(readSettings);
  const printer = usePrinterSettings();
  const onStickers = printer.labelPaper === "sticker";
  const paperName = onStickers ? `${printer.stickerWidth} × ${printer.stickerHeight} mm stickers` : `the ${printer.paperWidth} mm roll`;

  const setSettings = (patch: Partial<LabelSettings>) => {
    const next = { ...settings, ...patch };
    setSettingsState(next);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  };

  // Products sent from a product page or a received purchase order (?items=id:copies,…). The page
  // is kept and reused between visits, so each new set of items replaces the list when it loads.
  const requested = parseItems(itemsParam);
  const { data: requestedProducts } = useScopedQuery(
    ["products", "labels", itemsParam ?? ""],
    () => http.get<LabelProduct[]>("products/lookup", { ids: [...requested.keys()].join(",") }),
    { enabled: requested.size > 0, placeholderData: undefined },
  );
  const [loadedParam, setLoadedParam] = useState<string | null>(null);
  if (requestedProducts && itemsParam !== loadedParam) {
    setLoadedParam(itemsParam);
    setLines(requestedProducts.map((product) => ({ product, copies: String(requested.get(product.id) ?? 1) })));
  }

  const add = (product: LookupProduct) =>
    setLines((current) => {
      const existing = current.find((line) => line.product.id === product.id);
      if (existing) return current.map((line) => (line === existing ? { ...line, copies: String(n(line.copies) + 1) } : line));
      return [...current, { product: { ...product, barcode: product.barcode ?? null }, copies: "1" }];
    });

  const labels = lines.flatMap((line) => Array.from({ length: Math.max(0, Math.floor(n(line.copies))) }, () => line.product)).slice(0, MAX_LABELS);
  const total = lines.reduce((sum, line) => sum + Math.max(0, Math.floor(n(line.copies))), 0);
  const withoutBarcode = lines.filter((line) => !line.product.barcode).length;

  const { printing, active, print } = usePrintQueue<"labels">(true, [], () =>
    printsDirect(printer) ? printStickers(labels.map((product) => priceSticker(product, settings, company.name)), printer) : null,
  );

  return (
    <>
      <div className="space-y-6 print:hidden">
        <PageHeader
          title="Print labels"
          description={`Barcode price labels on ${paperName}. Scan a label at the till or into any product search.`}
          breadcrumbs={[{ label: "Catalog" }, { label: "Products", href: "/catalog/products" }, { label: "Labels" }]}
          actions={
            <Button icon={<Printer className="h-4 w-4" />} disabled={labels.length === 0} onClick={() => print("labels")}>
              Print {total > 0 ? `${Math.min(total, MAX_LABELS)} label${total === 1 ? "" : "s"}` : "labels"}
            </Button>
          }
        />

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="space-y-6 xl:col-span-2">
            <Card className="overflow-hidden">
              <CardHeader title="Products" description="Scan a barcode or search to add a product. Set how many labels each needs." />
              <CardBody className="space-y-4 pt-0">
                <ProductPicker onSelect={add} placeholder="Scan or search products by name, SKU or barcode…" />
                {lines.length === 0 ? (
                  <EmptyState icon={<BarcodeIcon className="h-6 w-6" />} title="No products yet" description="Add the products you want labels for." />
                ) : (
                  <ul className="divide-y divide-line rounded-xl border border-line">
                    {lines.map((line) => (
                      <li key={line.product.id} className="flex items-center gap-3 px-4 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-ink">{line.product.name}</p>
                          <p className="font-mono text-[11px] text-muted">
                            {labelCode(line.product)}
                            {!line.product.barcode && <span className="ml-2 font-sans text-amber-600 dark:text-amber-400">no barcode — label uses the SKU</span>}
                          </p>
                        </div>
                        <span className="tabular hidden text-sm text-ink-2 sm:block">{money(priceWithTax(line.product))}</span>
                        <div className="w-20 shrink-0">
                          <Input
                            type="number"
                            min={0}
                            step={1}
                            value={line.copies}
                            aria-label={`Labels for ${line.product.name}`}
                            onChange={(e) => setLines((current) => current.map((other) => (other === line ? { ...other, copies: e.target.value } : other)))}
                            className="text-right"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setLines((current) => current.filter((other) => other !== line))}
                          className="rounded-lg p-2 text-muted hover:bg-red-500/10 hover:text-red-600"
                          aria-label={`Remove ${line.product.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {withoutBarcode > 0 && (
                  <p className="flex items-start gap-2 rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    {withoutBarcode} product{withoutBarcode === 1 ? " has" : "s have"} no barcode, so the label carries the SKU — it scans just the same. To give one a
                    barcode, edit the product and press Generate.
                  </p>
                )}
                {total > MAX_LABELS && <p className="text-xs text-red-600">Only the first {MAX_LABELS} labels are printed at a time.</p>}
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Preview" description={`Actual size on ${paperName}.`} />
              <CardBody className="pt-0">
                <div className="max-h-[520px] overflow-auto rounded-xl bg-surface-3 p-3">
                  {labels.length === 0 ? (
                    <p className="mx-auto max-w-xs rounded-lg bg-white px-4 py-10 text-center text-xs text-stone-500">Labels appear here.</p>
                  ) : onStickers ? (
                    <LabelSheet labels={labels.slice(0, 24)} settings={settings} shopName={company.name} preview />
                  ) : (
                    <div className="mx-auto bg-white shadow-sm" style={{ width: `${printer.paperWidth}mm` }}>
                      <LabelSheet labels={labels.slice(0, 24)} settings={settings} shopName={company.name} />
                    </div>
                  )}
                </div>
                {labels.length > 24 && <p className="mt-2 text-center text-xs text-muted">Showing the first 24 of {labels.length}.</p>}
              </CardBody>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader title="Label layout" description="Saved on this computer." />
              <CardBody className="space-y-4 pt-0">
                <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-3 px-3 py-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="block font-medium text-ink">{onStickers ? `Stickers ${printer.stickerWidth} × ${printer.stickerHeight} mm` : `${printer.paperWidth} mm roll`}</span>
                    <span className="block text-xs text-muted">{onStickers ? `One label per sticker, on a ${printer.paperWidth} mm printer.` : "Labels printed one after another on plain paper."}</span>
                  </span>
                  <Link href="/settings/printer" className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-brand hover:underline">
                    <Settings2 className="h-3.5 w-3.5" />
                    Printer setup
                  </Link>
                </div>
                {!onStickers && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Across the roll">
                    {(id) => (
                      <Select id={id} value={settings.columns} onChange={(e) => setSettings({ columns: Number(e.target.value) as 1 | 2 })}>
                        <option value={1}>1 wide ({rollLabelWidthMm(printer.paperWidth, 1)} mm)</option>
                        <option value={2}>2 across</option>
                      </Select>
                    )}
                  </Field>
                  <Field label="Label height">
                    {(id) => (
                      <Select id={id} value={settings.heightMm} onChange={(e) => setSettings({ heightMm: Number(e.target.value) })}>
                        {[20, 25, 30, 40].map((height) => (
                          <option key={height} value={height}>
                            {height} mm
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                </div>
                )}
                <Switch checked={settings.showPrice} onChange={(showPrice) => setSettings({ showPrice })} label="Show price" description="Selling price including tax." />
                <Switch checked={settings.showShop} onChange={(showShop) => setSettings({ showShop })} label="Show shop name" description={company.name} />
              </CardBody>
            </Card>

          </div>
        </div>
      </div>

      {printing === "labels" && (
        <LabelPrintArea active={active}>
          <LabelSheet labels={labels} settings={settings} shopName={company.name} />
        </LabelPrintArea>
      )}
    </>
  );
}
