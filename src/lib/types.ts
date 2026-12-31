export type Role = "super_admin" | "company_admin" | "branch_manager" | "staff";

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  job_title: string | null;
  avatar_url: string | null;
  role: Role;
  role_label: string;
  is_active: boolean;
  last_login_at: string | null;
  permissions: {
    manage_organization: boolean;
    manage_companies: boolean;
    manage_inventory: boolean;
  };
}

export interface Organization {
  id: number;
  name: string;
  /** Short line under the name at the top of the sidebar. */
  tagline: string | null;
  logo_url: string | null;
  legal_name: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  address: string | null;
  currency: string;
  timezone: string;
  date_format: string;
}

export interface BranchRef {
  id: number;
  name: string;
  code: string;
}

export interface Branch extends BranchRef {
  company_id: number;
  type: "warehouse" | "store" | "office";
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  manager_id: number | null;
  is_active: boolean;
  company?: CompanyRef;
  manager?: { id: number; name: string } | null;
  users_count?: number;
  stock_value?: number;
  sku_count?: number;
}

export interface CompanyRef {
  id: number;
  name: string;
  code: string;
  color: string;
  /** Only present where the API selects the logo column. */
  logo_url?: string | null;
}

export interface Company extends CompanyRef {
  organization_id: number;
  legal_name: string | null;
  tax_number: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  currency: string | null;
  is_active: boolean;
  branches_count?: number;
  products_count?: number;
  users_count?: number;
  stock_value?: number;
}

export interface ContextCompany extends CompanyRef {
  currency: string | null;
  is_active: boolean;
  branches: Branch[];
}

export interface AppContextPayload {
  organization: Organization;
  companies: ContextCompany[];
}

export interface Category {
  id: number;
  company_id: number;
  name: string;
  description: string | null;
  color: string;
  slug: string;
  is_online: boolean;
  sort_order: number;
  products_count?: number;
}

export interface Unit {
  id: number;
  company_id: number;
  name: string;
  short_name: string;
  allow_decimal: boolean;
  products_count?: number;
}

export interface Product {
  id: number;
  company_id: number;
  category_id: number | null;
  unit_id: number | null;
  sku: string;
  barcode: string | null;
  name: string;
  slug: string;
  description: string | null;
  online_description: string | null;
  cost_price: number;
  sell_price: number;
  compare_at_price: number | null;
  tax_rate: number;
  reorder_level: number;
  reorder_quantity: number;
  preferred_supplier_id: number | null;
  lead_time_days: number | null;
  auto_reorder: boolean;
  allow_negative_stock: boolean;
  is_active: boolean;
  is_online: boolean;
  is_featured: boolean;
  created_at: string;
  images?: ProductImage[];
  preferred_supplier?: { id: number; name: string; lead_time_days: number } | null;
  on_hand?: number;
  stock_value?: number;
  category?: Pick<Category, "id" | "name" | "color"> | null;
  unit?: Pick<Unit, "id" | "name" | "short_name"> | null;
  branches?: { branch_id: number; product_id: number; quantity: number; avg_cost: number }[];
}

export interface ProductImage {
  id: number;
  product_id: number;
  url: string;
  alt: string | null;
  sort_order: number;
}

/** GET/PUT online-store: the company's web shop. */
export interface OnlineStoreSettings {
  id: number;
  is_enabled: boolean;
  slug: string;
  domain: string | null;
  name: string;
  tagline: string | null;
  fulfilment_branch_id: number | null;
  contact_phone: string | null;
  contact_email: string | null;
  address: string | null;
  delivery_charge_inside: number;
  delivery_charge_outside: number;
  free_delivery_over: number | null;
  cash_on_delivery: boolean;
  low_stock_threshold: number;
  stats: { published_products: number; published_without_photos: number };
}

export interface Partner {
  id: number;
  company_id: number;
  code: string | null;
  name: string;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  tax_number: string | null;
  payment_terms: number;
  /** Suppliers only. */
  lead_time_days?: number;
  notes: string | null;
  is_active: boolean;
  purchase_orders_count?: number;
  purchase_orders_sum_total?: number | string | null;
  sales_orders_count?: number;
  sales_orders_sum_total?: number | string | null;
}

export type MovementType = "opening" | "purchase" | "sale" | "transfer_in" | "transfer_out" | "adjustment" | "service" | "return";

export interface StockMovement {
  id: number;
  company_id: number;
  branch_id: number;
  product_id: number;
  type: MovementType;
  quantity: number;
  unit_cost: number;
  balance_after: number;
  reference_type: string | null;
  reference_id: number | null;
  reference_number: string | null;
  note: string | null;
  user_id: number | null;
  created_at: string;
  product?: { id: number; name: string; sku: string };
  branch?: BranchRef;
  user?: { id: number; name: string } | null;
}

export interface UserRef {
  id: number;
  name: string;
}

export interface ProductRef {
  id: number;
  name: string;
  sku: string;
  unit_id: number | null;
  unit?: { id: number; short_name: string } | null;
}

export type PurchaseOrderStatus = "draft" | "ordered" | "partial" | "received" | "cancelled";

/** manual: raised by a person · auto: raised by auto-reorder · planner: raised from the reorder planner. */
export type PurchaseOrderSource = "manual" | "auto" | "planner";

export interface PurchaseOrderItem {
  id: number;
  purchase_order_id: number;
  product_id: number;
  quantity: number;
  received_quantity: number;
  unit_cost: number;
  tax_rate: number;
  line_total: number;
  product?: ProductRef;
}

export interface PurchaseOrder {
  id: number;
  company_id: number;
  branch_id: number;
  supplier_id: number;
  number: string;
  status: PurchaseOrderStatus;
  source: PurchaseOrderSource;
  order_date: string;
  expected_date: string | null;
  supplier_reference: string | null;
  subtotal: number;
  tax_total: number;
  shipping: number;
  total: number;
  notes: string | null;
  created_by: number | null;
  ordered_at: string | null;
  received_at: string | null;
  created_at: string;
  items_count?: number;
  items?: PurchaseOrderItem[];
  supplier?: Partial<Partner> & { id: number; name: string };
  branch?: Partial<Branch> & BranchRef;
  creator?: UserRef | null;
  receipts?: StockMovement[];
}

export type SalesOrderStatus = "draft" | "confirmed" | "fulfilled" | "cancelled";

export type PaymentMethod = "cash" | "card" | "mobile_banking" | "bank_transfer" | "cheque" | "other";

export interface Payment {
  id: number;
  /** "sale": taken at the sale or on delivery; "due": a balance collected later; "refund": given back (a negative amount). */
  kind?: "sale" | "due" | "refund";
  method: PaymentMethod;
  amount: number;
  reference: string | null;
  paid_at: string;
}

export interface SalesOrderItem {
  id: number;
  sales_order_id: number;
  product_id: number;
  quantity: number;
  returned_quantity: number;
  unit_price: number;
  discount: number;
  tax_rate: number;
  unit_cost: number;
  line_total: number;
  product?: ProductRef;
}

/** Goods brought back on a completed sale. */
export interface SalesReturn {
  id: number;
  number: string;
  reason: string | null;
  /** Before tax. */
  subtotal: number;
  tax_total: number;
  total: number;
  /** Cost of what went back into stock. */
  cost_total: number;
  /** Given back; the rest came off what the customer owed. */
  refunded: number;
  returned_at: string;
  creator?: UserRef | null;
  items: { id: number; sales_order_item_id: number; quantity: number; line_total: number; restocked: boolean; product?: { id: number; name: string } }[];
}

export interface SalesOrder {
  id: number;
  company_id: number;
  branch_id: number;
  customer_id: number | null;
  number: string;
  status: SalesOrderStatus;
  /** "pos" for sales rung up at the till, "online" for web shop orders, "order" for back-office sales orders. */
  channel: "order" | "pos" | "online";
  order_date: string;
  customer_reference: string | null;
  subtotal: number;
  discount_total: number;
  tax_total: number;
  /** Delivery charged to the customer, included in the total (web shop orders). */
  delivery_charge: number;
  total: number;
  /** Value of goods returned since, tax included. */
  returned_total: number;
  cost_total: number;
  /** Paid by the customer, less refunds. */
  paid_total: number;
  /** Web shop orders: where and how the shopper wants it delivered and paid. */
  delivery_zone: "inside_dhaka" | "outside_dhaka" | null;
  payment_method: string | null;
  shipping_name: string | null;
  shipping_phone: string | null;
  shipping_email: string | null;
  shipping_address: string | null;
  shipping_area: string | null;
  notes: string | null;
  confirmed_at: string | null;
  fulfilled_at: string | null;
  created_at: string;
  items_count?: number;
  items?: SalesOrderItem[];
  customer?: (Partial<Partner> & { id: number; name: string }) | null;
  branch?: Partial<Branch> & BranchRef;
  company?: Pick<Company, "id" | "name" | "legal_name" | "phone" | "email" | "address" | "tax_number" | "logo_url">;
  creator?: UserRef | null;
  payments?: Payment[];
  returns?: SalesReturn[];
}

export type ServiceJobStatus = "received" | "in_progress" | "ready" | "delivered" | "cancelled";

export type Accessory = "phone" | "sim" | "memory_card" | "charger" | "box" | "other";

export interface ServiceJobItem {
  id: number;
  service_job_id: number;
  product_id: number;
  quantity: number;
  /** Includes the tax. */
  unit_price: number;
  tax_rate: number;
  unit_cost: number;
  line_total: number;
  product?: ProductRef;
}

export interface ServiceJob {
  id: number;
  company_id: number;
  branch_id: number;
  customer_id: number | null;
  number: string;
  status: ServiceJobStatus;
  received_date: string;
  customer_name: string;
  customer_phone: string;
  device_brand: string;
  device_model: string | null;
  imei_1: string | null;
  imei_2: string | null;
  accessories: Accessory[] | null;
  accessories_note: string | null;
  problem: string;
  condition_notes: string | null;
  estimated_delivery_date: string | null;
  estimated_cost: number | null;
  advance_paid: number;
  advance_method: PaymentMethod;
  advance_reference: string | null;
  work_done: string | null;
  service_charge: number;
  /** Deliberately charged nothing, as opposed to not billed yet. */
  free_repair: boolean;
  parts_total: number;
  discount: number;
  /** Included in the total. */
  tax_total: number;
  total: number;
  cost_total: number;
  paid_on_delivery: number;
  /** Dues collected after delivery, from Accounts → Customer dues. */
  paid_later?: number;
  /** Given back to the customer so far. */
  refunded: number;
  balance_due: number;
  /** What the shop still owes the customer: an advance above the bill, or one kept on a cancelled job. */
  credit_due: number;
  warranty_days: number | null;
  notes: string | null;
  started_at: string | null;
  completed_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  items?: ServiceJobItem[];
  customer?: { id: number; name: string; phone: string | null } | null;
  branch?: Partial<Branch> & BranchRef;
  company?: Pick<Company, "id" | "name" | "legal_name" | "phone" | "email" | "address" | "logo_url">;
  creator?: UserRef | null;
  payments?: Payment[];
}

export interface ServiceJobSummary {
  overdue: number;
  delivered_this_month: number;
  revenue_this_month: number;
  balance_outstanding: number;
  credit_outstanding: number;
}

export type TransferStatus = "draft" | "in_transit" | "received" | "cancelled";

export interface StockTransferItem {
  id: number;
  stock_transfer_id: number;
  product_id: number;
  quantity: number;
  unit_cost: number;
  product?: ProductRef;
}

export interface StockTransfer {
  id: number;
  company_id: number;
  from_branch_id: number;
  to_branch_id: number;
  number: string;
  status: TransferStatus;
  transfer_date: string;
  notes: string | null;
  dispatched_at: string | null;
  received_at: string | null;
  created_at: string;
  items_count?: number;
  items_sum_quantity?: number | string | null;
  items?: StockTransferItem[];
  from_branch?: Partial<Branch> & BranchRef;
  to_branch?: Partial<Branch> & BranchRef;
  creator?: UserRef | null;
  receiver?: UserRef | null;
}

export type AdjustmentReason = "count" | "damage" | "loss" | "found" | "expired" | "other";

export interface StockAdjustmentItem {
  id: number;
  stock_adjustment_id: number;
  product_id: number;
  quantity: number;
  unit_cost: number;
  product?: ProductRef;
}

export interface StockAdjustment {
  id: number;
  company_id: number;
  branch_id: number;
  number: string;
  reason: AdjustmentReason;
  adjustment_date: string;
  notes: string | null;
  value_change: number;
  created_at: string;
  items_count?: number;
  items?: StockAdjustmentItem[];
  branch?: BranchRef;
  creator?: UserRef | null;
}

export interface ManagedUser {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  job_title: string | null;
  avatar_url: string | null;
  role: Role;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  companies?: CompanyRef[];
  branches?: (BranchRef & { company_id: number })[];
}

export interface Paginated<T> {
  current_page: number;
  data: T[];
  from: number | null;
  last_page: number;
  per_page: number;
  to: number | null;
  total: number;
}

export interface StatusCounts {
  counts: Record<string, number>;
}

export interface StockSummary {
  products: number;
  total_value: number;
  total_units: number;
  low_stock: number;
  out_of_stock: number;
}

export interface DashboardPayload {
  kpis: {
    stock_value: number;
    total_units: number;
    products: number;
    low_stock: number;
    out_of_stock: number;
    /** Sales and repairs, before tax and less returns. */
    revenue_month: number;
    repairs_revenue_month: number;
    revenue_previous: number;
    gross_margin_month: number | null;
    orders_month: number;
    repairs_month: number;
    purchases_month: number;
    purchases_previous: number;
  };
  pending: {
    purchase_orders: number;
    sales_orders: number;
    incoming_transfers: number;
  };
  trend: { date: string; sales: number; purchases: number }[];
  top_products: { id: number; name: string; sku: string; quantity: number; revenue: number }[];
  categories: { id: number | null; name: string; color: string; value: number }[];
  branches: { id: number; name: string; code: string; type: string; value: number; units: number }[];
  low_stock_items: (Product & { on_hand: number })[];
  recent_movements: StockMovement[];
}

/* ---------- Forecasting & auto-reorder ---------- */

export type ReorderStatus = "out" | "urgent" | "reorder" | "soon" | "ok";

export type ForecastMethod =
  | "long_run_average"
  | "moving_average"
  | "exponential_smoothing"
  | "damped_trend"
  | "intermittent"
  | "weekday_seasonal"
  | "insufficient_data";

export interface ReorderLine {
  product_id: number;
  name: string;
  sku: string;
  unit: string | null;
  allow_decimal: boolean;
  branch_id: number;
  branch_name: string;
  branch_code: string;
  auto_reorder: boolean;
  stocked: boolean;
  supplier: { id: number; name: string; is_active: boolean } | null;
  on_hand: number;
  on_order: number;
  /** Held for confirmed sales orders. */
  reserved: number;
  position: number;
  daily_demand: number;
  forecast_30: number;
  lead_time_days: number;
  lead_time_source: "product" | "measured" | "supplier" | "default";
  lead_time_demand: number;
  safety_stock: number;
  reorder_level: number;
  reorder_quantity: number;
  forecast_reorder_point: number | null;
  reorder_point: number;
  reorder_point_basis: "forecast" | "reorder_level" | "early_estimate";
  target_level: number;
  needs_order: boolean;
  suggested_quantity: number;
  unit_cost: number;
  estimated_cost: number;
  days_of_cover: number | null;
  stockout_date: string | null;
  reorder_date: string | null;
  status: ReorderStatus;
  method: ForecastMethod;
  accuracy: number | null;
  observations: number;
  stockout_days: number;
}

export interface ReorderSettings {
  auto_reorder_enabled: boolean;
  reorder_service_level: number;
  reorder_cover_days: number;
  auto_po_status: "draft" | "ordered";
}

export interface ReorderPlan {
  lines: ReorderLine[];
  summary: {
    lines: number;
    out: number;
    urgent: number;
    reorder: number;
    soon: number;
    needs_order: number;
    order_value: number;
    auto_products: number;
    auto_drafts: number;
    accuracy: number | null;
    forecasted: number;
  };
  settings: ReorderSettings;
}

export interface ProductForecast extends ReorderLine {
  lead_time_deviation: number;
  service_z: number;
  model: {
    method: ForecastMethod;
    parameters: Record<string, number>;
    candidates: Partial<Record<ForecastMethod, number>>;
    mean_absolute_error: number | null;
    error_deviation: number;
    bias: number | null;
    zero_demand_share: number;
  };
  past: { date: string; demand: number | null; stocked_out: boolean }[];
  future: { date: string; forecast: number; low: number; high: number }[];
}

export interface RaisedOrder {
  id: number;
  number: string;
  status: PurchaseOrderStatus;
  source: PurchaseOrderSource;
  supplier: string | null;
  branch: string | null;
  lines: number;
  total: number;
}
