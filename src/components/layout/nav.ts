import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  Building,
  Building2,
  ClipboardList,
  CreditCard,
  FolderTree,
  Globe,
  HandCoins,
  History,
  LayoutDashboard,
  Package,
  PackageSearch,
  Printer,
  Settings,
  Receipt,
  Ruler,
  ScanBarcode,
  ShoppingCart,
  SlidersHorizontal,
  Store,
  TrendingUp,
  Truck,
  UserRound,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Extra search terms for the command palette. */
  keywords?: string;
  permission?: "manageOrganization" | "manageCompanies" | "manageInventory";
}

export interface NavSection {
  title: string;
  /** Shown on the section's row in the sidebar. */
  icon: LucideIcon;
  /** Render the items as top-level links instead of a collapsible group. */
  flat?: boolean;
  items: NavItem[];
}

export const NAV: NavSection[] = [
  {
    title: "Overview",
    icon: LayoutDashboard,
    flat: true,
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, keywords: "home kpi overview" },
      { label: "Reports", href: "/reports", icon: BarChart3, keywords: "valuation analytics low stock sales" },
    ],
  },
  {
    title: "Service",
    icon: Wrench,
    items: [{ label: "Service jobs", href: "/service/jobs", icon: Wrench, keywords: "repair mobile phone device imei job receipt servicing" }],
  },
  {
    title: "Inventory",
    icon: Boxes,
    items: [
      { label: "Stock levels", href: "/inventory/stock", icon: Boxes, keywords: "on hand quantity warehouse" },
      { label: "Movements", href: "/inventory/movements", icon: History, keywords: "ledger history audit" },
      { label: "Transfers", href: "/inventory/transfers", icon: ArrowLeftRight, keywords: "move branch dispatch" },
      { label: "Adjustments", href: "/inventory/adjustments", icon: SlidersHorizontal, keywords: "count damage write off" },
    ],
  },
  {
    title: "Catalog",
    icon: Package,
    items: [
      { label: "Products", href: "/catalog/products", icon: Package, keywords: "items sku" },
      { label: "Categories", href: "/catalog/categories", icon: FolderTree },
      { label: "Units", href: "/catalog/units", icon: Ruler, keywords: "uom measure" },
    ],
  },
  {
    title: "Purchasing",
    icon: Truck,
    items: [
      { label: "Reorder planner", href: "/purchasing/planner", icon: PackageSearch, keywords: "forecast demand auto reorder replenish low stock prediction" },
      { label: "Purchase orders", href: "/purchasing/orders", icon: ClipboardList, keywords: "po buy receive" },
      { label: "Suppliers", href: "/purchasing/suppliers", icon: Truck, keywords: "vendors" },
    ],
  },
  {
    title: "Sales",
    icon: ShoppingCart,
    items: [
      { label: "Point of sale", href: "/sales/pos", icon: ScanBarcode, keywords: "pos till checkout cash counter sell barcode scan receipt" },
      { label: "Sales orders", href: "/sales/orders", icon: ShoppingCart, keywords: "so sell invoice fulfil" },
      { label: "Customers", href: "/sales/customers", icon: UserRound, keywords: "clients" },
      { label: "Online store", href: "/sales/online-store", icon: Globe, keywords: "website ecommerce shop web store delivery" },
    ],
  },
  {
    title: "Accounts",
    icon: Wallet,
    items: [
      {
        label: "Cash & bank",
        href: "/accounts/money",
        icon: Wallet,
        permission: "manageInventory",
        keywords: "balance cash drawer bank bkash nagad transfer accounts hisab",
      },
      { label: "Expenses", href: "/accounts/expenses", icon: Receipt, permission: "manageInventory", keywords: "costs rent salary bills khoroch" },
      { label: "Customer dues", href: "/accounts/receivables", icon: HandCoins, permission: "manageInventory", keywords: "receivable owed baki due collect" },
      { label: "Supplier dues", href: "/accounts/payables", icon: CreditCard, permission: "manageInventory", keywords: "payable owe pay supplier vendor" },
      {
        label: "Profit & loss",
        href: "/accounts/profit-loss",
        icon: TrendingUp,
        permission: "manageInventory",
        keywords: "p&l income net profit earnings labh",
      },
    ],
  },
  {
    title: "Administration",
    icon: Settings,
    items: [
      { label: "Organization", href: "/settings/organization", icon: Building, permission: "manageOrganization", keywords: "settings currency" },
      { label: "Companies", href: "/settings/companies", icon: Building2, permission: "manageCompanies" },
      { label: "Branches", href: "/settings/branches", icon: Store, permission: "manageCompanies", keywords: "warehouses stores locations" },
      { label: "Users", href: "/settings/users", icon: Users, permission: "manageCompanies", keywords: "team roles access" },
      { label: "Printer setup", href: "/settings/printer", icon: Printer, keywords: "thermal receipt label sticker 58mm 80mm barcode print" },
    ],
  },
];
