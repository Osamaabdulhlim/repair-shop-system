export type UserRole = 'admin' | 'reception' | 'technician';

export type PrinterWidth = '80mm' | '58mm';

export type DeviceType = 'phone' | 'laptop' | 'tablet';

export type PartCategory =
  | 'شاشات'
  | 'بطاريات'
  | 'منافذ شحن'
  | 'لوحات أم'
  | 'هاردات ورامات'
  | 'إكسسوارات';

export type TicketStatus =
  | 'received'
  | 'diagnosing'
  | 'waiting_part'
  | 'ready'
  | 'delivered'
  | 'cancelled';

export type PhysicalCondition =
  | 'خدوش'
  | 'كسر شاشة'
  | 'لا يعمل'
  | 'آثار سوائل'
  | 'بدون شاحن'
  | 'بدون درج شريحة';

export type PrintDocumentType = 'claim' | 'label' | 'invoice';

export interface ShopSettings {
  shop_name: string;
  phone: string;
  address: string;
  base_currency: string; // 'YER'
  secondary_currency: string; // 'USD'
  exchange_rate: number; // YER per 1 USD
  printer_width: PrinterWidth;
  default_warranty_days: number;
  ticket_terms: string;
}

export interface User {
  id: string;
  full_name: string;
  role: UserRole;
  pin: string;
  is_active: boolean;
}

export interface PublicUser {
  id: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
}

export interface SparePart {
  id: string;
  sku: string;
  name: string;
  category: PartCategory;
  compatible_models: string;
  cost_price: number;
  sell_price: number;
  stock_qty: number;
  low_stock_threshold: number;
}

export type SafeSparePart = Omit<SparePart, 'cost_price'> & {
  cost_price?: number;
};

export interface RepairTicket {
  id: string;
  ticket_code: string;
  customer_name: string;
  customer_phone: string;
  device_type: DeviceType;
  brand: string;
  model: string;
  serial_or_imei: string;
  passcode_note: string;
  physical_condition: PhysicalCondition[];
  reported_issue: string;
  diagnosis_notes: string;
  status: TicketStatus;
  assigned_tech_id: string | null;
  labor_cost: number;
  diagnostic_fee: number;
  discount_amount: number;
  deposit_paid: number;
  parts_total: number;
  total_cost: number;
  warranty_days: number;
  warranty_until: string | null;
  created_at: string;
  updated_at: string;
  delivered_at: string | null;
}

export interface TicketPart {
  id: string;
  ticket_id: string;
  part_id: string;
  part_name: string;
  qty: number;
  unit_cost_snapshot: number;
  unit_sell_snapshot: number;
  line_total: number;
}

export type SafeTicketPart = Omit<TicketPart, 'unit_cost_snapshot'> & {
  unit_cost_snapshot?: number;
};

export interface TicketStatusLog {
  id: string;
  ticket_id: string;
  status: TicketStatus;
  note: string;
  is_public: boolean;
  changed_by_name: string;
  created_at: string;
}

export interface PublicTicketView {
  shop_name: string;
  shop_phone: string;
  base_currency: string;
  secondary_currency: string;
  exchange_rate: number;
  ticket_code: string;
  device_type: DeviceType;
  brand: string;
  model: string;
  reported_issue: string;
  status: TicketStatus;
  parts_total: number;
  labor_cost: number;
  diagnostic_fee: number;
  discount_amount: number;
  deposit_paid: number;
  total_cost: number;
  remaining_balance: number;
  warranty_days: number;
  warranty_until: string | null;
  created_at: string;
  updated_at: string;
  delivered_at: string | null;
  public_logs: Array<{
    id: string;
    status: TicketStatus;
    note: string;
    created_at: string;
  }>;
}

export interface RepairDatabase {
  shop_settings: ShopSettings;
  users: User[];
  spare_parts: SparePart[];
  repair_tickets: RepairTicket[];
  ticket_parts: TicketPart[];
  ticket_status_logs: TicketStatusLog[];
}

export interface FinancialSummary {
  total_tickets: number;
  open_tickets: number;
  today_intake: number;
  ready_tickets: number;
  waiting_part_tickets: number;
  delivered_tickets: number;
  cancelled_tickets: number;
  total_revenue: number;
  parts_sell_total: number;
  parts_cost_total: number;
  labor_and_fees_total: number;
  discount_total: number;
  net_profit: number;
  low_stock_parts: SparePart[];
  status_counts: Record<TicketStatus, number>;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'مدير المحل',
  reception: 'موظف الاستقبال',
  technician: 'فني صيانة',
};

export const DEVICE_TYPE_LABELS: Record<DeviceType, string> = {
  phone: 'جوال',
  laptop: 'لابتوب',
  tablet: 'تابلت',
};

export const PART_CATEGORIES: PartCategory[] = [
  'شاشات',
  'بطاريات',
  'منافذ شحن',
  'لوحات أم',
  'هاردات ورامات',
  'إكسسوارات',
];

export const PHYSICAL_CONDITIONS: PhysicalCondition[] = [
  'خدوش',
  'كسر شاشة',
  'لا يعمل',
  'آثار سوائل',
  'بدون شاحن',
  'بدون درج شريحة',
];

export const STATUS_LABELS: Record<TicketStatus, string> = {
  received: 'استلام',
  diagnosing: 'فحص',
  waiting_part: 'انتظار قطعة',
  ready: 'جاهز',
  delivered: 'تم التسليم',
  cancelled: 'تعذر الإصلاح / ملغي',
};

export const STATUS_SHORT_LABELS: Record<TicketStatus, string> = {
  received: 'استلام',
  diagnosing: 'فحص',
  waiting_part: 'انتظار قطعة',
  ready: 'جاهز',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
};

export const STATUS_TEXT_COLORS: Record<TicketStatus, string> = {
  received: 'text-slate-700 dark:text-slate-300',
  diagnosing: 'text-sky-700 dark:text-sky-400',
  waiting_part: 'text-amber-700 dark:text-amber-400',
  ready: 'text-emerald-700 dark:text-emerald-400',
  delivered: 'text-teal-700 dark:text-teal-400',
  cancelled: 'text-rose-700 dark:text-rose-400',
};

export const STATUS_ACCENT_BORDERS: Record<TicketStatus, string> = {
  received: 'border-slate-300 dark:border-slate-700',
  diagnosing: 'border-sky-300 dark:border-sky-700',
  waiting_part: 'border-amber-300 dark:border-amber-700',
  ready: 'border-emerald-300 dark:border-emerald-700',
  delivered: 'border-teal-300 dark:border-teal-700',
  cancelled: 'border-rose-300 dark:border-rose-700',
};

export const STATUS_DOT_CLASSES: Record<TicketStatus, string> = {
  received: 'bg-slate-400',
  diagnosing: 'bg-sky-500',
  waiting_part: 'bg-amber-500',
  ready: 'bg-emerald-500',
  delivered: 'bg-teal-600',
  cancelled: 'bg-rose-500',
};

export const KANBAN_STATUSES: TicketStatus[] = [
  'received',
  'diagnosing',
  'waiting_part',
  'ready',
];

export const ALL_STATUSES: TicketStatus[] = [
  'received',
  'diagnosing',
  'waiting_part',
  'ready',
  'delivered',
  'cancelled',
];

export function formatYER(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toLocaleString('en-US')} ر.ي`;
}

export function formatUSDFromYER(amountYER: number, exchangeRate: number): string {
  if (!exchangeRate || exchangeRate <= 0) return '';
  const usd = amountYER / exchangeRate;
  return `$${usd.toFixed(2)}`;
}

export function formatDateAR(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('ar-YE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTimeAR(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('ar-YE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  let normalized = digits;
  // Normalize Yemeni local 9-digit numbers starting with 7
  if (normalized.length === 9 && normalized.startsWith('7')) {
    normalized = `967${normalized}`;
  } else if (normalized.startsWith('07') && normalized.length === 10) {
    normalized = `967${normalized.slice(1)}`;
  }
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function getTicketTrackingUrl(ticketCode: string): string {
  if (typeof window === 'undefined') return `?track=${encodeURIComponent(ticketCode)}`;
  const url = new URL(window.location.href);
  url.searchParams.set('track', ticketCode);
  url.hash = '';
  return url.toString();
}

export function computeRemainingBalance(ticket: Pick<RepairTicket, 'total_cost' | 'deposit_paid'>): number {
  return Math.max(0, (ticket.total_cost || 0) - (ticket.deposit_paid || 0));
}
