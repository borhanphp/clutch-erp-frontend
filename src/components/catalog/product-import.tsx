"use client";

import { useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { AlertTriangle, Download, FileSpreadsheet, Upload } from "lucide-react";
import { ApiError, http } from "@/lib/api";
import { downloadCsvFile, parseCsv, readTextFile } from "@/lib/csv";
import { useApiMutation } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { useSession } from "@/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";

interface ImportRow {
  line: number;
  action: "create" | "update" | "skip" | "error";
  sku: string | null;
  name: string | null;
  errors: string[];
  notes: string[];
}

interface ImportReport {
  imported: boolean;
  can_import: boolean;
  created: number;
  updated: number;
  skipped: number;
  errors: number;
  messages: string[];
  new_categories: string[];
  new_units: string[];
  ignored_columns: string[];
  rows: ImportRow[];
}

interface Options {
  rows: Record<string, string>[];
  updateExisting: boolean;
  branchId: string;
}

const MAX_ROWS = 2000;
const SHOWN_ROWS = 200;

const TEMPLATE_HEADINGS = [
  "sku",
  "name",
  "barcode",
  "category",
  "unit",
  "cost_price",
  "sell_price",
  "tax_rate",
  "reorder_level",
  "reorder_quantity",
  "opening_stock",
  "description",
];
const TEMPLATE_ROWS = [
  ["SCR-IP13", "iPhone 13 screen", "", "Screens", "pcs", 2500, 3500, 0, 2, 5, 3, "Original quality"],
  ["", "USB-C charging cable", "", "Accessories", "pcs", 120, 250, 0, 10, 20, 25, ""],
];

const actionBadge: Record<ImportRow["action"], { tone: "green" | "blue" | "slate" | "red"; label: string }> = {
  create: { tone: "green", label: "New" },
  update: { tone: "blue", label: "Update" },
  skip: { tone: "slate", label: "Skipped" },
  error: { tone: "red", label: "Error" },
};

/** Add many products at once from a CSV file, with a preview that shows every problem before anything is saved. */
export function ProductImport({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { company, branch } = useSession();
  const input = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [options, setOptions] = useState<Options>({
    rows: [],
    updateExisting: false,
    branchId: branch ? String(branch.id) : "",
  });
  const [report, setReport] = useState<ImportReport | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const body = (next: Options, dryRun: boolean) => ({
    rows: next.rows,
    update_existing: next.updateExisting,
    branch_id: next.branchId ? Number(next.branchId) : null,
    dry_run: dryRun,
  });

  const preview = async (next: Options) => {
    setOptions(next);
    if (next.rows.length === 0) return;
    setChecking(true);
    setProblem(null);
    try {
      setReport(await http.post<ImportReport>("products/import", body(next, true)));
    } catch (error) {
      setReport(null);
      setProblem(error instanceof ApiError ? error.message : "The file could not be checked.");
    } finally {
      setChecking(false);
    }
  };

  const reset = () => {
    setFileName(null);
    setReport(null);
    setProblem(null);
    setOptions((current) => ({ ...current, rows: [] }));
  };

  const close = () => {
    reset();
    onClose();
  };

  const importer = useApiMutation(() => http.post<ImportReport>("products/import", body(options, false)), {
    invalidate: [["products"], ["categories"], ["units"], ["stock"], ["dashboard"]],
    success: (result) =>
      [result.created && `${result.created} product${result.created === 1 ? "" : "s"} added`, result.updated && `${result.updated} updated`]
        .filter(Boolean)
        .join(", ") + ".",
    onSuccess: () => close(),
  });

  const chooseFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // So choosing the same file again, after fixing it, is read again.
    if (!file) return;
    setFileName(file.name);
    setReport(null);

    if (/\.(xlsx|xls|ods)$/i.test(file.name)) {
      setProblem('This is an Excel workbook. In Excel choose File → Save As → "CSV UTF-8 (Comma delimited)", then upload that file.');
      return;
    }

    const { rows } = parseCsv(await readTextFile(file));
    if (rows.length === 0) {
      setProblem("The file has no product rows under its headings.");
      return;
    }
    if (rows.length > MAX_ROWS) {
      setProblem(`The file has ${rows.length.toLocaleString()} products. Import at most ${MAX_ROWS.toLocaleString()} at a time: split it into smaller files.`);
      return;
    }
    await preview({ ...options, rows });
  };

  const rows = report ? [...report.rows].sort((a, b) => Number(b.action === "error") - Number(a.action === "error") || a.line - b.line) : [];
  const toImport = (report?.created ?? 0) + (report?.updated ?? 0);

  return (
    <Modal
      open={open}
      onClose={close}
      size="xl"
      title="Import products"
      description="Add or update many products at once from a spreadsheet saved as CSV."
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          {fileName && (
            <Button variant="secondary" onClick={() => input.current?.click()} icon={<Upload className="h-4 w-4" />}>
              Choose another file
            </Button>
          )}
          <Button onClick={() => importer.mutate(undefined)} loading={importer.isPending} disabled={!report?.can_import || checking}>
            {toImport > 0 ? `Import ${toImport} product${toImport === 1 ? "" : "s"}` : "Import"}
          </Button>
        </>
      }
    >
      <input ref={input} type="file" accept=".csv,text/csv" className="hidden" onChange={chooseFile} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Opening stock goes to" hint="Only used for new products that have an opening_stock.">
          {(id) => (
            <Select id={id} value={options.branchId} onChange={(e) => preview({ ...options, branchId: e.target.value })} disabled={checking}>
              <option value="">No opening stock</option>
              {company.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <label className="flex items-start gap-2.5 pt-7 text-sm">
          <Checkbox
            checked={options.updateExisting}
            onChange={(e) => preview({ ...options, updateExisting: e.target.checked })}
            disabled={checking}
            className="mt-0.5"
          />
          <span>
            <span className="block font-medium text-ink">Update existing products</span>
            <span className="block text-xs text-muted">Rows whose SKU is already in the catalog change that product. Blank cells keep the current value.</span>
          </span>
        </label>
      </div>

      {!fileName ? (
        <div className="mt-5 space-y-4">
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-line-strong bg-surface-2 px-6 py-10 text-center transition hover:border-brand/50 hover:bg-brand/5"
          >
            <FileSpreadsheet className="h-8 w-8 text-brand" />
            <span className="text-sm font-semibold text-ink">Choose a CSV file</span>
            <span className="text-xs text-muted">Nothing is saved until you check the preview and press Import.</span>
          </button>

          <div className="rounded-xl border border-line bg-surface-2 px-4 py-3.5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-ink">How to fill the file</p>
              <Button
                variant="secondary"
                size="sm"
                icon={<Download className="h-4 w-4" />}
                onClick={() => downloadCsvFile("product-import-template.csv", TEMPLATE_HEADINGS, TEMPLATE_ROWS)}
              >
                Download template
              </Button>
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] text-ink-2">
              <li>
                <b>name</b> and <b>sell_price</b> are required for a new product. Everything else is optional.
              </li>
              <li>
                Leave <b>sku</b> blank to have one generated. A row whose SKU already exists is skipped, unless you tick Update existing products.
              </li>
              <li>Categories and units that don&apos;t exist yet are created for you.</li>
              <li>
                Before typing barcodes in Excel, format the <b>barcode</b> column as <b>Text</b>. Otherwise Excel turns long numbers into 8.90123E+12.
              </li>
              <li>
                In Excel, save with File → Save As → <b>CSV UTF-8 (Comma delimited)</b>.
              </li>
            </ul>
          </div>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          <p className="flex items-center gap-2 text-sm text-ink-2">
            <FileSpreadsheet className="h-4 w-4 text-brand" />
            <span className="font-medium text-ink">{fileName}</span>
            {checking && <span className="text-muted">Checking…</span>}
          </p>

          {problem && <Alert>{problem}</Alert>}
          {report?.messages.map((message) => (
            <Alert key={message}>{message}</Alert>
          ))}

          {report && (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Count label="New" value={report.created} tone="text-emerald-600 dark:text-emerald-400" />
                <Count label="Update" value={report.updated} tone="text-sky-600 dark:text-sky-400" />
                <Count label="Skipped" value={report.skipped} tone="text-ink-2" />
                <Count label="Errors" value={report.errors} tone={report.errors ? "text-red-600 dark:text-red-400" : "text-ink-2"} />
              </div>

              {report.errors > 0 && (
                <Alert>Fix the rows marked Error in your file, save it, and choose it again. Nothing is imported while any row has an error.</Alert>
              )}

              {(report.new_categories.length > 0 || report.new_units.length > 0 || report.ignored_columns.length > 0) && (
                <div className="space-y-1 text-[13px] text-ink-2">
                  {report.new_categories.length > 0 && <p>New categories: {report.new_categories.join(", ")}</p>}
                  {report.new_units.length > 0 && <p>New units: {report.new_units.join(", ")}</p>}
                  {report.ignored_columns.length > 0 && <p className="text-muted">Columns not used: {report.ignored_columns.join(", ")}</p>}
                </div>
              )}

              <div className="overflow-hidden rounded-xl border border-line">
                <table className="w-full text-left text-sm">
                  <thead className="bg-surface-2 text-[11px] font-semibold tracking-wider text-muted uppercase">
                    <tr>
                      <th className="px-3 py-2">Line</th>
                      <th className="px-3 py-2">SKU</th>
                      <th className="px-3 py-2">Name</th>
                      <th className="px-3 py-2">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.slice(0, SHOWN_ROWS).map((row) => (
                      <tr key={row.line} className={cn(row.action === "error" && "bg-red-500/5")}>
                        <td className="px-3 py-2 align-top text-muted tabular">{row.line}</td>
                        <td className="px-3 py-2 align-top font-mono text-xs whitespace-nowrap">{row.sku ?? "—"}</td>
                        <td className="px-3 py-2 align-top">{row.name ?? "—"}</td>
                        <td className="px-3 py-2 align-top">
                          <Badge tone={actionBadge[row.action].tone}>{actionBadge[row.action].label}</Badge>
                          {[...row.errors, ...row.notes].map((text) => (
                            <p key={text} className={cn("mt-1 text-xs", row.errors.includes(text) ? "text-red-600 dark:text-red-400" : "text-muted")}>
                              {text}
                            </p>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {rows.length > SHOWN_ROWS && (
                  <p className="border-t border-line bg-surface-2 px-3 py-2 text-xs text-muted">…and {rows.length - SHOWN_ROWS} more rows.</p>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

function Alert({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-sm text-amber-800 dark:text-amber-300"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

function Count({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface-2 px-3 py-2.5">
      <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">{label}</p>
      <p className={cn("text-xl font-bold tabular", tone)}>{value}</p>
    </div>
  );
}
