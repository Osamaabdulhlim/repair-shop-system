import {
  ALL_STATUSES,
  DeviceType,
  FinancialSummary,
  PartCategory,
  PhysicalCondition,
  PublicTicketView,
  PublicUser,
  RepairDatabase,
  RepairTicket,
  SafeSparePart,
  SafeTicketPart,
  ShopSettings,
  SparePart,
  TicketPart,
  TicketStatus,
  TicketStatusLog,
  User,
  UserRole,
  computeRemainingBalance,
} from '../types/repair';

const INITIALIZED_KEY = 'repair_shop_initialized_v1';
const DB_KEY = 'repair_shop_db_v1';
const SESSION_KEY = 'repair_shop_session_user_id_v1';
const THEME_KEY = 'repair_shop_theme_v1';

const ADMIN_ONLY_MSG = 'ليس لديك صلاحية تنفيذ هذا الإجراء (يتطلب صلاحية مدير المحل).';
const TECH_ALLOWED_STATUSES: TicketStatus[] = [
  'received',
  'diagnosing',
  'waiting_part',
  'ready',
];

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function nowISO(): string {
  return new Date().toISOString();
}

function createSeedDatabase(): RepairDatabase {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();
  const daysAgo = (d: number) => new Date(now - d * 24 * 3600 * 1000).toISOString();

  const shop_settings: ShopSettings = {
    shop_name: 'مركز الصيانة — RepairFlow',
    phone: '777001122',
    address: 'صنعاء — شارع حدة، جولة الرويشان، بجانب مركز النور',
    base_currency: 'YER',
    secondary_currency: 'USD',
    exchange_rate: 535,
    printer_width: '80mm',
    default_warranty_days: 30,
    ticket_terms:
      'الضمان يشمل القطعة المستبدلة والعطل المصلّح فقط ولا يشمل الكسر أو آثار السوائل. يرجى إحضار تذكرة الاستلام عند استلام الجهاز. المركز غير مسؤول عن الأجهزة التي يتأخر أصحابها عن استلامها أكثر من 45 يوماً.',
  };

  const users: User[] = [
    {
      id: 'usr_admin',
      full_name: 'أحمد المنصوري (المدير)',
      role: 'admin',
      pin: '1234',
      is_active: true,
    },
    {
      id: 'usr_reception',
      full_name: 'سالم العولقي (استقبال)',
      role: 'reception',
      pin: '2222',
      is_active: true,
    },
    {
      id: 'usr_tech',
      full_name: 'محمد الحداد (فني صيانة)',
      role: 'technician',
      pin: '3333',
      is_active: true,
    },
  ];

  const spare_parts: SparePart[] = [
    {
      id: 'part_ip13_scr',
      sku: 'SCR-IP13-OLED',
      name: 'شاشة iPhone 13 الأصلية',
      category: 'شاشات',
      compatible_models: 'iPhone 13 / A2633',
      cost_price: 48000,
      sell_price: 68000,
      stock_qty: 4,
      low_stock_threshold: 2,
    },
    {
      id: 'part_ip12_bat',
      sku: 'BAT-IP12-OEM',
      name: 'بطارية iPhone 12',
      category: 'بطاريات',
      compatible_models: 'iPhone 12 / 12 Pro',
      cost_price: 11000,
      sell_price: 18500,
      stock_qty: 7,
      low_stock_threshold: 3,
    },
    {
      id: 'part_a54_scr',
      sku: 'SCR-SMA54-AM',
      name: 'شاشة Samsung A54',
      category: 'شاشات',
      compatible_models: 'Galaxy A54 5G (SM-A546)',
      cost_price: 26000,
      sell_price: 39000,
      stock_qty: 2,
      low_stock_threshold: 2,
    },
    {
      id: 'part_usbc_port',
      sku: 'CHG-USBC-UNI',
      name: 'منفذ شحن Type-C',
      category: 'منافذ شحن',
      compatible_models: 'Samsung / Xiaomi / Huawei',
      cost_price: 1800,
      sell_price: 5500,
      stock_qty: 18,
      low_stock_threshold: 5,
    },
    {
      id: 'part_ssd_512',
      sku: 'STR-NVME-512',
      name: 'هارد SSD 512GB NVMe',
      category: 'هاردات ورامات',
      compatible_models: 'M.2 2280 Laptops',
      cost_price: 21500,
      sell_price: 31000,
      stock_qty: 5,
      low_stock_threshold: 2,
    },
    {
      id: 'part_ram_16',
      sku: 'RAM-DDR4-16G',
      name: 'رام DDR4 16GB لابتوب',
      category: 'هاردات ورامات',
      compatible_models: 'SO-DIMM 3200MHz',
      cost_price: 17000,
      sell_price: 25000,
      stock_qty: 1,
      low_stock_threshold: 2,
    },
    {
      id: 'part_dell_bat',
      sku: 'BAT-DELL-5420',
      name: 'بطارية Dell Latitude',
      category: 'بطاريات',
      compatible_models: 'Latitude 5420 / 5520',
      cost_price: 22000,
      sell_price: 33000,
      stock_qty: 0,
      low_stock_threshold: 2,
    },
    {
      id: 'part_thermal',
      sku: 'ACC-THM-PRO',
      name: 'معجون حراري احترافي',
      category: 'إكسسوارات',
      compatible_models: 'CPU / GPU Laptops',
      cost_price: 2200,
      sell_price: 5000,
      stock_qty: 12,
      low_stock_threshold: 3,
    },
  ];

  const ticket_parts: TicketPart[] = [
    {
      id: 'tp_seed_1',
      ticket_id: 'tkt_seed_4',
      part_id: 'part_ip13_scr',
      part_name: 'شاشة iPhone 13 الأصلية',
      qty: 1,
      unit_cost_snapshot: 48000,
      unit_sell_snapshot: 68000,
      line_total: 68000,
    },
  ];

  const repair_tickets: RepairTicket[] = [
    {
      id: 'tkt_seed_1',
      ticket_code: 'RP-2026-0001',
      customer_name: 'عبدالرحمن السقاف',
      customer_phone: '771234510',
      device_type: 'phone',
      brand: 'Samsung',
      model: 'Galaxy A54 5G',
      serial_or_imei: '358412098745612',
      passcode_note: '112233',
      physical_condition: ['خدوش', 'بدون شاحن'],
      reported_issue: 'منفذ الشحن غير مستقر ولا يشحن إلا بزاوية معينة',
      diagnosis_notes: '',
      status: 'received',
      assigned_tech_id: 'usr_tech',
      labor_cost: 0,
      diagnostic_fee: 0,
      discount_amount: 0,
      deposit_paid: 2000,
      parts_total: 0,
      total_cost: 0,
      warranty_days: 30,
      warranty_until: null,
      created_at: hoursAgo(2),
      updated_at: hoursAgo(2),
      delivered_at: null,
    },
    {
      id: 'tkt_seed_2',
      ticket_code: 'RP-2026-0002',
      customer_name: 'ماجد الحميري',
      customer_phone: '774561288',
      device_type: 'laptop',
      brand: 'Dell',
      model: 'Latitude 5420',
      serial_or_imei: 'DL5420X98K2',
      passcode_note: 'Dell@2026',
      physical_condition: ['خدوش', 'بدون شاحن'],
      reported_issue: 'ارتفاع حرارة شديد مع صوت مروحة مرتفع وبطء عند التشغيل',
      diagnosis_notes: 'يحتاج تنظيف مجرى التهوية وتبديل المعجون الحراري وفحص البطارية',
      status: 'diagnosing',
      assigned_tech_id: 'usr_tech',
      labor_cost: 8000,
      diagnostic_fee: 0,
      discount_amount: 0,
      deposit_paid: 5000,
      parts_total: 0,
      total_cost: 8000,
      warranty_days: 30,
      warranty_until: null,
      created_at: hoursAgo(10),
      updated_at: hoursAgo(4),
      delivered_at: null,
    },
    {
      id: 'tkt_seed_3',
      ticket_code: 'RP-2026-0003',
      customer_name: 'خالد البعداني',
      customer_phone: '779882341',
      device_type: 'phone',
      brand: 'Apple',
      model: 'iPhone 12 Pro',
      serial_or_imei: '354901223344551',
      passcode_note: '4829',
      physical_condition: ['بدون درج شريحة'],
      reported_issue: 'ينطفئ الجهاز فجأة عند وصول البطارية إلى 30٪',
      diagnosis_notes: 'نسبة صحة البطارية 68٪ وتم طلب قطعة أصلية من المورد',
      status: 'waiting_part',
      assigned_tech_id: 'usr_tech',
      labor_cost: 5000,
      diagnostic_fee: 0,
      discount_amount: 0,
      deposit_paid: 10000,
      parts_total: 0,
      total_cost: 5000,
      warranty_days: 30,
      warranty_until: null,
      created_at: daysAgo(1),
      updated_at: hoursAgo(8),
      delivered_at: null,
    },
    {
      id: 'tkt_seed_4',
      ticket_code: 'RP-2026-0004',
      customer_name: 'ياسر الشرجبي',
      customer_phone: '773015520',
      device_type: 'phone',
      brand: 'Apple',
      model: 'iPhone 13',
      serial_or_imei: '359011887766542',
      passcode_note: '9050',
      physical_condition: ['كسر شاشة', 'خدوش'],
      reported_issue: 'كسر في الشاشة الأمامية وتوقف اللمس في الجزء السفلي',
      diagnosis_notes: 'تم استبدال الشاشة الأصلية وفحص اللمس والإضاءة وTrue Tone بنجاح',
      status: 'ready',
      assigned_tech_id: 'usr_tech',
      labor_cost: 12000,
      diagnostic_fee: 0,
      discount_amount: 2000,
      deposit_paid: 20000,
      parts_total: 68000,
      total_cost: 78000,
      warranty_days: 30,
      warranty_until: null,
      created_at: daysAgo(2),
      updated_at: hoursAgo(1),
      delivered_at: null,
    },
  ];

  const ticket_status_logs: TicketStatusLog[] = [
    {
      id: 'log_1',
      ticket_id: 'tkt_seed_1',
      status: 'received',
      note: 'تم استلام الجهاز بحالة خدوش بسيطة وبدون شاحن',
      is_public: true,
      changed_by_name: 'سالم العولقي (استقبال)',
      created_at: hoursAgo(2),
    },
    {
      id: 'log_2',
      ticket_id: 'tkt_seed_2',
      status: 'received',
      note: 'تم استلام جهاز اللابتوب وإحالته للفحص',
      is_public: true,
      changed_by_name: 'سالم العولقي (استقبال)',
      created_at: hoursAgo(10),
    },
    {
      id: 'log_3',
      ticket_id: 'tkt_seed_2',
      status: 'diagnosing',
      note: 'جاري فحص نظام التبريد واختبار الأداء الحراري',
      is_public: true,
      changed_by_name: 'محمد الحداد (فني صيانة)',
      created_at: hoursAgo(4),
    },
    {
      id: 'log_4',
      ticket_id: 'tkt_seed_3',
      status: 'received',
      note: 'تم استلام الجهاز لفحص البطارية والطاقة',
      is_public: true,
      changed_by_name: 'سالم العولقي (استقبال)',
      created_at: daysAgo(1),
    },
    {
      id: 'log_5',
      ticket_id: 'tkt_seed_3',
      status: 'waiting_part',
      note: 'بانتظار وصول البطارية المعتمدة لإتمام التركيب والاختبار',
      is_public: true,
      changed_by_name: 'محمد الحداد (فني صيانة)',
      created_at: hoursAgo(8),
    },
    {
      id: 'log_6',
      ticket_id: 'tkt_seed_3',
      status: 'waiting_part',
      note: 'ملاحظة داخلية: تم التواصل مع مورد شارع صخر والتأكيد غداً صباحاً',
      is_public: false,
      changed_by_name: 'محمد الحداد (فني صيانة)',
      created_at: hoursAgo(7),
    },
    {
      id: 'log_7',
      ticket_id: 'tkt_seed_4',
      status: 'received',
      note: 'تم استلام الجهاز بكسر في الشاشة الأمامية',
      is_public: true,
      changed_by_name: 'سالم العولقي (استقبال)',
      created_at: daysAgo(2),
    },
    {
      id: 'log_8',
      ticket_id: 'tkt_seed_4',
      status: 'diagnosing',
      note: 'تم فحص اللوحة الأم وتأكدت سلامتها، العطل في الشاشة فقط',
      is_public: true,
      changed_by_name: 'محمد الحداد (فني صيانة)',
      created_at: hoursAgo(20),
    },
    {
      id: 'log_9',
      ticket_id: 'tkt_seed_4',
      status: 'ready',
      note: 'تم تركيب الشاشة الجديدة واختبار الجهاز بالكامل وهو جاهز للاستلام',
      is_public: true,
      changed_by_name: 'محمد الحداد (فني صيانة)',
      created_at: hoursAgo(1),
    },
    {
      id: 'log_10',
      ticket_id: 'tkt_seed_4',
      status: 'ready',
      note: 'ملاحظة داخلية: تم نقل بيانات True Tone بنجاح باستخدام المبرمجة',
      is_public: false,
      changed_by_name: 'محمد الحداد (فني صيانة)',
      created_at: hoursAgo(1),
    },
  ];

  return {
    shop_settings,
    users,
    spare_parts,
    repair_tickets,
    ticket_parts,
    ticket_status_logs,
  };
}

class RepairRepository {
  private db: RepairDatabase | null = null;
  private isHydrated = false;

  private ensureHydrated(): RepairDatabase {
    if (this.isHydrated && this.db) {
      return this.db;
    }

    try {
      const initialized = window.localStorage.getItem(INITIALIZED_KEY);
      const rawDb = window.localStorage.getItem(DB_KEY);

      if (!initialized || !rawDb) {
        const seed = createSeedDatabase();
        this.db = seed;
        this.isHydrated = true;
        this.persist();
        window.localStorage.setItem(INITIALIZED_KEY, 'true');
        return seed;
      }

      const parsed = JSON.parse(rawDb) as Partial<RepairDatabase>;
      const fallback = createSeedDatabase();

      // Safely fill missing top-level tables without overwriting existing user data
      this.db = {
        shop_settings: parsed.shop_settings ?? fallback.shop_settings,
        users:
          Array.isArray(parsed.users) && parsed.users.length > 0
            ? parsed.users
            : fallback.users,
        spare_parts: Array.isArray(parsed.spare_parts) ? parsed.spare_parts : [],
        repair_tickets: Array.isArray(parsed.repair_tickets)
          ? parsed.repair_tickets
          : [],
        ticket_parts: Array.isArray(parsed.ticket_parts) ? parsed.ticket_parts : [],
        ticket_status_logs: Array.isArray(parsed.ticket_status_logs)
          ? parsed.ticket_status_logs
          : [],
      };
      this.isHydrated = true;
      return this.db;
    } catch {
      // If storage is corrupted or inaccessible, hydrate in-memory seed safely
      const seed = createSeedDatabase();
      this.db = seed;
      this.isHydrated = true;
      return seed;
    }
  }

  private persist(): void {
    if (!this.isHydrated || !this.db) {
      throw new Error('لم يتم تحميل قاعدة البيانات المحلية بعد.');
    }
    try {
      window.localStorage.setItem(DB_KEY, JSON.stringify(this.db));
    } catch {
      throw new Error(
        'تعذر حفظ البيانات في المتصفح (التخزين المحلي ممتلئ أو غير متاح). يرجى تصدير نسخة احتياطية وتفريغ المساحة.'
      );
    }
  }

  public init(): RepairDatabase {
    return this.ensureHydrated();
  }

  // Theme preference helper
  public getTheme(): 'light' | 'dark' {
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
      return window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    } catch {
      return 'light';
    }
  }

  public setTheme(theme: 'light' | 'dark'): void {
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore non-critical theme preference failure
    }
  }

  // Session helpers
  public getSavedSessionUser(): PublicUser | null {
    const db = this.ensureHydrated();
    try {
      const savedId = window.localStorage.getItem(SESSION_KEY);
      if (!savedId) return null;
      const user = db.users.find((u) => u.id === savedId && u.is_active);
      return user ? this.toPublicUser(user) : null;
    } catch {
      return null;
    }
  }

  public saveSessionUser(userId: string | null): void {
    try {
      if (userId) {
        window.localStorage.setItem(SESSION_KEY, userId);
      } else {
        window.localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // non-fatal
    }
  }

  private toPublicUser(user: User): PublicUser {
    return {
      id: user.id,
      full_name: user.full_name,
      role: user.role,
      is_active: user.is_active,
    };
  }

  private requireUser(actor: PublicUser | null): User {
    if (!actor) throw new Error('يرجى تسجيل الدخول أولاً.');
    const db = this.ensureHydrated();
    const found = db.users.find((u) => u.id === actor.id && u.is_active);
    if (!found) throw new Error('الحساب غير نشط أو غير موجود.');
    return found;
  }

  private requireRoles(actor: PublicUser | null, allowed: UserRole[]): User {
    const user = this.requireUser(actor);
    if (!allowed.includes(user.role)) {
      throw new Error(ADMIN_ONLY_MSG);
    }
    return user;
  }

  private recomputeTicketTotals(ticket: RepairTicket): void {
    const db = this.ensureHydrated();
    const parts = db.ticket_parts.filter((tp) => tp.ticket_id === ticket.id);
    const partsTotal = parts.reduce((sum, p) => sum + p.line_total, 0);
    ticket.parts_total = partsTotal;

    const gross =
      partsTotal +
      Math.max(0, ticket.labor_cost || 0) +
      Math.max(0, ticket.diagnostic_fee || 0) -
      Math.max(0, ticket.discount_amount || 0);
    ticket.total_cost = Math.max(0, gross);
    ticket.updated_at = nowISO();
  }

  private generateNextTicketCode(): string {
    const db = this.ensureHydrated();
    const year = new Date().getFullYear();
    const prefix = `RP-${year}-`;
    let maxNum = 0;
    for (const t of db.repair_tickets) {
      if (t.ticket_code.startsWith(prefix)) {
        const num = parseInt(t.ticket_code.slice(prefix.length), 10);
        if (!Number.isNaN(num) && num > maxNum) {
          maxNum = num;
        }
      }
    }
    return `${prefix}${String(maxNum + 1).padStart(4, '0')}`;
  }

  // ===== PUBLIC (NO LOGIN) =====

  public getShopPublicInfo(): Pick<ShopSettings, 'shop_name' | 'phone' | 'address'> {
    const db = this.ensureHydrated();
    return {
      shop_name: db.shop_settings.shop_name,
      phone: db.shop_settings.phone,
      address: db.shop_settings.address,
    };
  }

  public getLoginUsers(): PublicUser[] {
    const db = this.ensureHydrated();
    return db.users.filter((u) => u.is_active).map((u) => this.toPublicUser(u));
  }

  public authenticateWithPin(userId: string, pin: string): PublicUser {
    const db = this.ensureHydrated();
    const cleanPin = pin.trim();
    const user = db.users.find((u) => u.id === userId && u.is_active);
    if (!user) {
      throw new Error('لم يتم العثور على هذا المستخدم.');
    }
    if (user.pin !== cleanPin) {
      throw new Error('رمز الدخول (PIN) غير صحيح.');
    }
    this.saveSessionUser(user.id);
    return this.toPublicUser(user);
  }

  public lookupPublicTicket(
    ticketCodeInput: string,
    last4PhoneInput: string
  ): PublicTicketView {
    const db = this.ensureHydrated();
    const code = ticketCodeInput.trim().toUpperCase();
    const last4 = last4PhoneInput.replace(/[^\d]/g, '').slice(-4);

    if (!code) {
      throw new Error('يرجى إدخال رقم التذكرة.');
    }
    if (last4.length !== 4) {
      throw new Error('يرجى إدخال آخر 4 أرقام من رقم الجوال.');
    }

    const ticket = db.repair_tickets.find(
      (t) => t.ticket_code.toUpperCase() === code
    );
    if (!ticket) {
      throw new Error('لم يتم العثور على تذكرة بهذا الرقم أو البيانات غير مطابقة.');
    }

    const ticketDigits = ticket.customer_phone.replace(/[^\d]/g, '');
    if (!ticketDigits.endsWith(last4)) {
      throw new Error('لم يتم العثور على تذكرة بهذا الرقم أو البيانات غير مطابقة.');
    }

    const publicLogs = db.ticket_status_logs
      .filter((l) => l.ticket_id === ticket.id && l.is_public)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map((l) => ({
        id: l.id,
        status: l.status,
        note: l.note,
        created_at: l.created_at,
      }));

    return {
      shop_name: db.shop_settings.shop_name,
      shop_phone: db.shop_settings.phone,
      base_currency: db.shop_settings.base_currency,
      secondary_currency: db.shop_settings.secondary_currency,
      exchange_rate: db.shop_settings.exchange_rate,
      ticket_code: ticket.ticket_code,
      device_type: ticket.device_type,
      brand: ticket.brand,
      model: ticket.model,
      reported_issue: ticket.reported_issue,
      status: ticket.status,
      parts_total: ticket.parts_total,
      labor_cost: ticket.labor_cost,
      diagnostic_fee: ticket.diagnostic_fee,
      discount_amount: ticket.discount_amount,
      deposit_paid: ticket.deposit_paid,
      total_cost: ticket.total_cost,
      remaining_balance: computeRemainingBalance(ticket),
      warranty_days: ticket.warranty_days,
      warranty_until: ticket.warranty_until,
      created_at: ticket.created_at,
      updated_at: ticket.updated_at,
      delivered_at: ticket.delivered_at,
      public_logs: publicLogs,
    };
  }

  // ===== SHOP SETTINGS =====

  public getShopSettings(): ShopSettings {
    const db = this.ensureHydrated();
    return { ...db.shop_settings };
  }

  public updateShopSettings(
    actor: PublicUser,
    updates: Partial<ShopSettings>
  ): ShopSettings {
    this.requireRoles(actor, ['admin']);
    const db = this.ensureHydrated();
    db.shop_settings = {
      ...db.shop_settings,
      ...updates,
      exchange_rate: Math.max(1, Number(updates.exchange_rate ?? db.shop_settings.exchange_rate)),
      default_warranty_days: Math.max(
        0,
        Math.round(Number(updates.default_warranty_days ?? db.shop_settings.default_warranty_days))
      ),
    };
    this.persist();
    return { ...db.shop_settings };
  }

  // ===== STAFF & USERS =====

  public listTechnicians(actor: PublicUser): PublicUser[] {
    this.requireUser(actor);
    const db = this.ensureHydrated();
    return db.users
      .filter((u) => u.is_active && (u.role === 'technician' || u.role === 'admin'))
      .map((u) => this.toPublicUser(u));
  }

  public listUsersAdmin(actor: PublicUser): User[] {
    this.requireRoles(actor, ['admin']);
    const db = this.ensureHydrated();
    return db.users.map((u) => ({ ...u }));
  }

  public createUser(
    actor: PublicUser,
    input: { full_name: string; role: UserRole; pin: string }
  ): User {
    this.requireRoles(actor, ['admin']);
    const name = input.full_name.trim();
    const pin = input.pin.trim();
    if (!name) throw new Error('يرجى إدخال اسم الموظف.');
    if (!/^\d{4,6}$/.test(pin)) {
      throw new Error('يجب أن يتكون رمز الدخول PIN من 4 إلى 6 أرقام.');
    }
    const db = this.ensureHydrated();
    const newUser: User = {
      id: generateId('usr'),
      full_name: name,
      role: input.role,
      pin,
      is_active: true,
    };
    db.users.push(newUser);
    this.persist();
    return { ...newUser };
  }

  public updateUser(
    actor: PublicUser,
    userId: string,
    updates: Partial<Pick<User, 'full_name' | 'role' | 'pin' | 'is_active'>>
  ): User {
    this.requireRoles(actor, ['admin']);
    const db = this.ensureHydrated();
    const user = db.users.find((u) => u.id === userId);
    if (!user) throw new Error('المستخدم غير موجود.');

    if (updates.pin !== undefined && !/^\d{4,6}$/.test(updates.pin.trim())) {
      throw new Error('يجب أن يتكون رمز الدخول PIN من 4 إلى 6 أرقام.');
    }
    if (user.id === actor.id && updates.is_active === false) {
      throw new Error('لا يمكنك تعطيل حسابك الحالي.');
    }
    if (user.id === actor.id && updates.role && updates.role !== 'admin') {
      throw new Error('لا يمكنك تخفيض صلاحية حسابك الحالي.');
    }

    if (updates.full_name !== undefined) user.full_name = updates.full_name.trim();
    if (updates.role !== undefined) user.role = updates.role;
    if (updates.pin !== undefined) user.pin = updates.pin.trim();
    if (updates.is_active !== undefined) user.is_active = updates.is_active;

    this.persist();
    return { ...user };
  }

  // ===== SPARE PARTS =====

  public listSpareParts(actor: PublicUser): SafeSparePart[] {
    const user = this.requireUser(actor);
    const db = this.ensureHydrated();
    return db.spare_parts.map((part) => {
      if (user.role === 'admin') {
        return { ...part };
      }
      const { cost_price: _omitted, ...safe } = part;
      void _omitted;
      return safe;
    });
  }

  public createSparePart(
    actor: PublicUser,
    input: {
      sku: string;
      name: string;
      category: PartCategory;
      compatible_models: string;
      cost_price: number;
      sell_price: number;
      stock_qty: number;
      low_stock_threshold: number;
    }
  ): SparePart {
    this.requireRoles(actor, ['admin']);
    if (!input.name.trim()) throw new Error('يرجى إدخال اسم القطعة.');
    if (!input.sku.trim()) throw new Error('يرجى إدخال رمز SKU للقطعة.');

    const db = this.ensureHydrated();
    const exists = db.spare_parts.some(
      (p) => p.sku.toLowerCase() === input.sku.trim().toLowerCase()
    );
    if (exists) {
      throw new Error('رمز القطعة (SKU) مستخدم مسبقاً.');
    }

    const part: SparePart = {
      id: generateId('part'),
      sku: input.sku.trim().toUpperCase(),
      name: input.name.trim(),
      category: input.category,
      compatible_models: input.compatible_models.trim(),
      cost_price: Math.max(0, Math.round(Number(input.cost_price) || 0)),
      sell_price: Math.max(0, Math.round(Number(input.sell_price) || 0)),
      stock_qty: Math.max(0, Math.round(Number(input.stock_qty) || 0)),
      low_stock_threshold: Math.max(0, Math.round(Number(input.low_stock_threshold) || 0)),
    };
    db.spare_parts.unshift(part);
    this.persist();
    return { ...part };
  }

  public updateSparePart(
    actor: PublicUser,
    partId: string,
    updates: Partial<Omit<SparePart, 'id'>>
  ): SparePart {
    this.requireRoles(actor, ['admin']);
    const db = this.ensureHydrated();
    const part = db.spare_parts.find((p) => p.id === partId);
    if (!part) throw new Error('القطعة غير موجودة.');

    if (updates.sku !== undefined) {
      const cleanSku = updates.sku.trim().toUpperCase();
      if (!cleanSku) throw new Error('رمز القطعة (SKU) مطلوب.');
      const dup = db.spare_parts.some(
        (p) => p.id !== partId && p.sku.toUpperCase() === cleanSku
      );
      if (dup) throw new Error('رمز القطعة (SKU) مستخدم لقطعة أخرى.');
      part.sku = cleanSku;
    }
    if (updates.name !== undefined) {
      if (!updates.name.trim()) throw new Error('اسم القطعة مطلوب.');
      part.name = updates.name.trim();
    }
    if (updates.category !== undefined) part.category = updates.category;
    if (updates.compatible_models !== undefined) {
      part.compatible_models = updates.compatible_models.trim();
    }
    if (updates.cost_price !== undefined) {
      part.cost_price = Math.max(0, Math.round(Number(updates.cost_price) || 0));
    }
    if (updates.sell_price !== undefined) {
      part.sell_price = Math.max(0, Math.round(Number(updates.sell_price) || 0));
    }
    if (updates.stock_qty !== undefined) {
      part.stock_qty = Math.max(0, Math.round(Number(updates.stock_qty) || 0));
    }
    if (updates.low_stock_threshold !== undefined) {
      part.low_stock_threshold = Math.max(
        0,
        Math.round(Number(updates.low_stock_threshold) || 0)
      );
    }

    this.persist();
    return { ...part };
  }

  public adjustSparePartStock(
    actor: PublicUser,
    partId: string,
    delta: number
  ): SparePart {
    this.requireRoles(actor, ['admin']);
    const db = this.ensureHydrated();
    const part = db.spare_parts.find((p) => p.id === partId);
    if (!part) throw new Error('القطعة غير موجودة.');

    const nextQty = part.stock_qty + Math.round(delta);
    if (nextQty < 0) {
      throw new Error('لا يمكن أن يصبح المخزون أقل من صفر.');
    }
    part.stock_qty = nextQty;
    this.persist();
    return { ...part };
  }

  public deleteSparePart(actor: PublicUser, partId: string): void {
    this.requireRoles(actor, ['admin']);
    const db = this.ensureHydrated();
    const inUse = db.ticket_parts.some((tp) => tp.part_id === partId);
    if (inUse) {
      throw new Error('لا يمكن حذف قطعة مرتبطة بتذكرة صيانة حالية.');
    }
    db.spare_parts = db.spare_parts.filter((p) => p.id !== partId);
    this.persist();
  }

  // ===== TICKETS =====

  public listTickets(actor: PublicUser): RepairTicket[] {
    const user = this.requireUser(actor);
    const db = this.ensureHydrated();
    let tickets = [...db.repair_tickets];

    // Technician sees ONLY assigned active tickets
    if (user.role === 'technician') {
      tickets = tickets.filter(
        (t) =>
          t.assigned_tech_id === user.id &&
          TECH_ALLOWED_STATUSES.includes(t.status)
      );
    }

    return tickets
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )
      .map((t) => ({ ...t, physical_condition: [...t.physical_condition] }));
  }

  public getTicketById(actor: PublicUser, ticketId: string): RepairTicket {
    const user = this.requireUser(actor);
    const db = this.ensureHydrated();
    const ticket = db.repair_tickets.find((t) => t.id === ticketId);
    if (!ticket) throw new Error('التذكرة غير موجودة.');

    if (
      user.role === 'technician' &&
      (ticket.assigned_tech_id !== user.id ||
        !TECH_ALLOWED_STATUSES.includes(ticket.status))
    ) {
      throw new Error('غير مصرح لك بعرض هذه التذكرة.');
    }

    return { ...ticket, physical_condition: [...ticket.physical_condition] };
  }

  public getTicketParts(actor: PublicUser, ticketId: string): SafeTicketPart[] {
    const user = this.requireUser(actor);
    this.getTicketById(actor, ticketId); // enforce visibility
    const db = this.ensureHydrated();
    return db.ticket_parts
      .filter((tp) => tp.ticket_id === ticketId)
      .map((tp) => {
        if (user.role === 'admin') return { ...tp };
        const { unit_cost_snapshot: _omitted, ...safe } = tp;
        void _omitted;
        return safe;
      });
  }

  public getTicketLogs(actor: PublicUser, ticketId: string): TicketStatusLog[] {
    this.getTicketById(actor, ticketId);
    const db = this.ensureHydrated();
    return db.ticket_status_logs
      .filter((l) => l.ticket_id === ticketId)
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )
      .map((l) => ({ ...l }));
  }

  public createTicket(
    actor: PublicUser,
    input: {
      customer_name: string;
      customer_phone: string;
      device_type: DeviceType;
      brand: string;
      model: string;
      serial_or_imei: string;
      passcode_note: string;
      physical_condition: PhysicalCondition[];
      reported_issue: string;
      assigned_tech_id: string | null;
      deposit_paid: number;
      warranty_days?: number;
    }
  ): RepairTicket {
    const user = this.requireRoles(actor, ['admin', 'reception']);
    if (!input.customer_name.trim()) throw new Error('يرجى إدخال اسم العميل.');
    if (!input.customer_phone.trim()) throw new Error('يرجى إدخال رقم جوال العميل.');
    if (!input.brand.trim() || !input.model.trim()) {
      throw new Error('يرجى إدخال الشركة والموديل للجهاز.');
    }
    if (!input.reported_issue.trim()) {
      throw new Error('يرجى وصف العطل المبلّغ عنه.');
    }

    const db = this.ensureHydrated();
    const createdAt = nowISO();
    const ticket: RepairTicket = {
      id: generateId('tkt'),
      ticket_code: this.generateNextTicketCode(),
      customer_name: input.customer_name.trim(),
      customer_phone: input.customer_phone.trim(),
      device_type: input.device_type,
      brand: input.brand.trim(),
      model: input.model.trim(),
      serial_or_imei: input.serial_or_imei.trim(),
      passcode_note: input.passcode_note.trim(),
      physical_condition: [...input.physical_condition],
      reported_issue: input.reported_issue.trim(),
      diagnosis_notes: '',
      status: 'received',
      assigned_tech_id: input.assigned_tech_id || null,
      labor_cost: 0,
      diagnostic_fee: 0,
      discount_amount: 0,
      deposit_paid: Math.max(0, Math.round(Number(input.deposit_paid) || 0)),
      parts_total: 0,
      total_cost: 0,
      warranty_days:
        input.warranty_days !== undefined
          ? Math.max(0, Math.round(input.warranty_days))
          : db.shop_settings.default_warranty_days,
      warranty_until: null,
      created_at: createdAt,
      updated_at: createdAt,
      delivered_at: null,
    };

    db.repair_tickets.unshift(ticket);
    db.ticket_status_logs.unshift({
      id: generateId('log'),
      ticket_id: ticket.id,
      status: 'received',
      note: 'تم استلام الجهاز وتسجيل تذكرة الصيانة',
      is_public: true,
      changed_by_name: user.full_name,
      created_at: createdAt,
    });

    this.persist();
    return { ...ticket, physical_condition: [...ticket.physical_condition] };
  }

  public updateTicketDetails(
    actor: PublicUser,
    ticketId: string,
    updates: Partial<
      Pick<
        RepairTicket,
        | 'diagnosis_notes'
        | 'assigned_tech_id'
        | 'labor_cost'
        | 'diagnostic_fee'
        | 'discount_amount'
        | 'deposit_paid'
        | 'warranty_days'
        | 'passcode_note'
      >
    >
  ): RepairTicket {
    const user = this.requireUser(actor);
    const db = this.ensureHydrated();
    const ticket = db.repair_tickets.find((t) => t.id === ticketId);
    if (!ticket) throw new Error('التذكرة غير موجودة.');

    if (user.role === 'technician') {
      if (
        ticket.assigned_tech_id !== user.id ||
        !TECH_ALLOWED_STATUSES.includes(ticket.status)
      ) {
        throw new Error('غير مصرح لك بتعديل هذه التذكرة.');
      }
      if (updates.diagnosis_notes !== undefined) {
        ticket.diagnosis_notes = updates.diagnosis_notes;
      }
      if (updates.labor_cost !== undefined) {
        ticket.labor_cost = Math.max(0, Math.round(Number(updates.labor_cost) || 0));
      }
      // Technician cannot alter deposit, discount, diagnostic_fee, or reassign tech
    } else {
      if (updates.diagnosis_notes !== undefined) {
        ticket.diagnosis_notes = updates.diagnosis_notes;
      }
      if (updates.assigned_tech_id !== undefined) {
        ticket.assigned_tech_id = updates.assigned_tech_id || null;
      }
      if (updates.labor_cost !== undefined) {
        ticket.labor_cost = Math.max(0, Math.round(Number(updates.labor_cost) || 0));
      }
      if (updates.diagnostic_fee !== undefined) {
        ticket.diagnostic_fee = Math.max(
          0,
          Math.round(Number(updates.diagnostic_fee) || 0)
        );
      }
      if (updates.discount_amount !== undefined) {
        ticket.discount_amount = Math.max(
          0,
          Math.round(Number(updates.discount_amount) || 0)
        );
      }
      if (updates.deposit_paid !== undefined) {
        ticket.deposit_paid = Math.max(
          0,
          Math.round(Number(updates.deposit_paid) || 0)
        );
      }
      if (updates.warranty_days !== undefined) {
        ticket.warranty_days = Math.max(
          0,
          Math.round(Number(updates.warranty_days) || 0)
        );
        if (ticket.delivered_at) {
          const until = new Date(
            new Date(ticket.delivered_at).getTime() +
              ticket.warranty_days * 24 * 3600 * 1000
          );
          ticket.warranty_until = until.toISOString();
        }
      }
      if (updates.passcode_note !== undefined) {
        ticket.passcode_note = updates.passcode_note;
      }
    }

    this.recomputeTicketTotals(ticket);
    this.persist();
    return { ...ticket, physical_condition: [...ticket.physical_condition] };
  }

  public addPartToTicket(
    actor: PublicUser,
    ticketId: string,
    partId: string,
    qtyInput: number
  ): { ticket: RepairTicket; ticketPart: SafeTicketPart } {
    const user = this.requireUser(actor);
    const db = this.ensureHydrated();
    const ticket = db.repair_tickets.find((t) => t.id === ticketId);
    if (!ticket) throw new Error('التذكرة غير موجودة.');

    if (user.role === 'reception') {
      throw new Error('إضافة قطع الغيار متاحة للفنيين والمدير فقط.');
    }
    if (
      user.role === 'technician' &&
      (ticket.assigned_tech_id !== user.id ||
        !TECH_ALLOWED_STATUSES.includes(ticket.status))
    ) {
      throw new Error('غير مصرح لك بتعديل هذه التذكرة.');
    }
    if (ticket.status === 'delivered' || ticket.status === 'cancelled') {
      throw new Error('لا يمكن إضافة قطع لتذكرة مسلّمة أو ملغاة.');
    }

    const qty = Math.round(Number(qtyInput));
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new Error('يرجى إدخال كمية صحيحة أكبر من صفر.');
    }

    const part = db.spare_parts.find((p) => p.id === partId);
    if (!part) throw new Error('القطعة المختارة غير موجودة.');

    // Atomic check preventing negative stock
    if (part.stock_qty < qty) {
      throw new Error(
        `الكمية المتوفرة في المخزون غير كافية (${part.stock_qty} متوفر من ${part.name}).`
      );
    }

    part.stock_qty -= qty;

    const existing = db.ticket_parts.find(
      (tp) => tp.ticket_id === ticket.id && tp.part_id === part.id
    );

    let savedPart: TicketPart;
    if (existing) {
      existing.qty += qty;
      existing.line_total = existing.qty * existing.unit_sell_snapshot;
      savedPart = existing;
    } else {
      savedPart = {
        id: generateId('tp'),
        ticket_id: ticket.id,
        part_id: part.id,
        part_name: part.name,
        qty,
        unit_cost_snapshot: part.cost_price,
        unit_sell_snapshot: part.sell_price,
        line_total: qty * part.sell_price,
      };
      db.ticket_parts.push(savedPart);
    }

    this.recomputeTicketTotals(ticket);

    db.ticket_status_logs.unshift({
      id: generateId('log'),
      ticket_id: ticket.id,
      status: ticket.status,
      note: `إضافة قطعة: ${part.name} (×${qty})`,
      is_public: false,
      changed_by_name: user.full_name,
      created_at: nowISO(),
    });

    this.persist();

    const returnedPart: SafeTicketPart =
      user.role === 'admin'
        ? { ...savedPart }
        : {
            id: savedPart.id,
            ticket_id: savedPart.ticket_id,
            part_id: savedPart.part_id,
            part_name: savedPart.part_name,
            qty: savedPart.qty,
            unit_sell_snapshot: savedPart.unit_sell_snapshot,
            line_total: savedPart.line_total,
          };

    return {
      ticket: { ...ticket, physical_condition: [...ticket.physical_condition] },
      ticketPart: returnedPart,
    };
  }

  public removePartFromTicket(
    actor: PublicUser,
    ticketId: string,
    ticketPartId: string
  ): RepairTicket {
    const user = this.requireUser(actor);
    const db = this.ensureHydrated();
    const ticket = db.repair_tickets.find((t) => t.id === ticketId);
    if (!ticket) throw new Error('التذكرة غير موجودة.');

    if (user.role === 'reception') {
      throw new Error('حذف قطع الغيار متاح للفنيين والمدير فقط.');
    }
    if (
      user.role === 'technician' &&
      (ticket.assigned_tech_id !== user.id ||
        !TECH_ALLOWED_STATUSES.includes(ticket.status))
    ) {
      throw new Error('غير مصرح لك بتعديل هذه التذكرة.');
    }
    if (ticket.status === 'delivered' || ticket.status === 'cancelled') {
      throw new Error('لا يمكن حذف قطع من تذكرة مسلّمة أو ملغاة.');
    }

    const tpIndex = db.ticket_parts.findIndex(
      (tp) => tp.id === ticketPartId && tp.ticket_id === ticket.id
    );
    if (tpIndex === -1) throw new Error('القطعة غير موجودة في التذكرة.');

    const tp = db.ticket_parts[tpIndex];
    // Restore inventory safely
    const part = db.spare_parts.find((p) => p.id === tp.part_id);
    if (part) {
      part.stock_qty += tp.qty;
    }

    db.ticket_parts.splice(tpIndex, 1);
    this.recomputeTicketTotals(ticket);

    db.ticket_status_logs.unshift({
      id: generateId('log'),
      ticket_id: ticket.id,
      status: ticket.status,
      note: `إزالة قطعة وإعادتها للمخزون: ${tp.part_name} (×${tp.qty})`,
      is_public: false,
      changed_by_name: user.full_name,
      created_at: nowISO(),
    });

    this.persist();
    return { ...ticket, physical_condition: [...ticket.physical_condition] };
  }

  public changeTicketStatus(
    actor: PublicUser,
    ticketId: string,
    newStatus: TicketStatus,
    note: string,
    isPublic: boolean,
    diagnosticFee?: number
  ): RepairTicket {
    const user = this.requireUser(actor);
    const db = this.ensureHydrated();
    const ticket = db.repair_tickets.find((t) => t.id === ticketId);
    if (!ticket) throw new Error('التذكرة غير موجودة.');

    if (user.role === 'technician') {
      if (ticket.assigned_tech_id !== user.id) {
        throw new Error('غير مصرح لك بتحديث حالة هذه التذكرة.');
      }
      if (!TECH_ALLOWED_STATUSES.includes(newStatus)) {
        throw new Error('تسليم أو إلغاء التذاكر من صلاحية الاستقبال أو المدير فقط.');
      }
    }

    const previousStatus = ticket.status;
    ticket.status = newStatus;

    let restoredNote = '';
    if (newStatus === 'cancelled' && previousStatus !== 'cancelled') {
      // Restore all attached spare parts safely once and clear them so there's no double restore
      const attached = db.ticket_parts.filter((tp) => tp.ticket_id === ticket.id);
      if (attached.length > 0) {
        const names: string[] = [];
        for (const tp of attached) {
          const part = db.spare_parts.find((p) => p.id === tp.part_id);
          if (part) {
            part.stock_qty += tp.qty;
          }
          names.push(`${tp.part_name} (×${tp.qty})`);
        }
        db.ticket_parts = db.ticket_parts.filter((tp) => tp.ticket_id !== ticket.id);
        restoredNote = ` — تم إرجاع القطع للمخزون: ${names.join('، ')}`;
      }
      if (diagnosticFee !== undefined) {
        ticket.diagnostic_fee = Math.max(0, Math.round(Number(diagnosticFee) || 0));
      }
      ticket.labor_cost = 0;
      ticket.delivered_at = null;
      ticket.warranty_until = null;
    }

    if (newStatus === 'delivered') {
      const deliveredAt = nowISO();
      ticket.delivered_at = deliveredAt;
      const days = Math.max(0, ticket.warranty_days || 0);
      ticket.warranty_until =
        days > 0
          ? new Date(
              new Date(deliveredAt).getTime() + days * 24 * 3600 * 1000
            ).toISOString()
          : null;
    }

    this.recomputeTicketTotals(ticket);

    const logNote = note.trim() || `تحديث حالة التذكرة`;
    db.ticket_status_logs.unshift({
      id: generateId('log'),
      ticket_id: ticket.id,
      status: newStatus,
      note: logNote,
      is_public: isPublic,
      changed_by_name: user.full_name,
      created_at: nowISO(),
    });

    if (restoredNote) {
      db.ticket_status_logs.unshift({
        id: generateId('log'),
        ticket_id: ticket.id,
        status: newStatus,
        note: `تحديث مخزون داخلي${restoredNote}`,
        is_public: false,
        changed_by_name: user.full_name,
        created_at: nowISO(),
      });
    }

    this.persist();
    return { ...ticket, physical_condition: [...ticket.physical_condition] };
  }

  public addTicketNote(
    actor: PublicUser,
    ticketId: string,
    note: string,
    isPublic: boolean
  ): TicketStatusLog {
    const user = this.requireUser(actor);
    const ticket = this.getTicketById(actor, ticketId);
    const cleanNote = note.trim();
    if (!cleanNote) throw new Error('يرجى كتابة نص الملاحظة.');

    const db = this.ensureHydrated();
    const log: TicketStatusLog = {
      id: generateId('log'),
      ticket_id: ticket.id,
      status: ticket.status,
      note: cleanNote,
      is_public: isPublic,
      changed_by_name: user.full_name,
      created_at: nowISO(),
    };
    db.ticket_status_logs.unshift(log);
    this.persist();
    return { ...log };
  }

  public getTicketPasscode(actor: PublicUser, ticketId: string): string {
    const user = this.requireUser(actor);
    const ticket = this.getTicketById(actor, ticketId);
    if (user.role === 'reception') {
      throw new Error('عرض رمز القفل متاح للفني المكلّف أو المدير فقط.');
    }
    if (
      user.role === 'technician' &&
      (ticket.assigned_tech_id !== user.id ||
        !TECH_ALLOWED_STATUSES.includes(ticket.status))
    ) {
      throw new Error('عرض رمز القفل متاح للتذاكر المفتوحة المسندة إليك فقط.');
    }
    return ticket.passcode_note || '';
  }

  // ===== DASHBOARD & REPORTS =====

  public getReceptionCounts(actor: PublicUser): {
    today_intake: number;
    open_tickets: number;
    waiting_part_tickets: number;
    ready_tickets: number;
  } {
    this.requireRoles(actor, ['admin', 'reception']);
    const db = this.ensureHydrated();
    const todayStr = new Date().toISOString().slice(0, 10);
    return {
      today_intake: db.repair_tickets.filter((t) =>
        t.created_at.startsWith(todayStr)
      ).length,
      open_tickets: db.repair_tickets.filter(
        (t) => t.status !== 'delivered' && t.status !== 'cancelled'
      ).length,
      waiting_part_tickets: db.repair_tickets.filter(
        (t) => t.status === 'waiting_part'
      ).length,
      ready_tickets: db.repair_tickets.filter((t) => t.status === 'ready').length,
    };
  }

  public getFinancialSummary(actor: PublicUser): FinancialSummary {
    this.requireRoles(actor, ['admin']);
    const db = this.ensureHydrated();
    const todayStr = new Date().toISOString().slice(0, 10);

    const status_counts = ALL_STATUSES.reduce(
      (acc, st) => {
        acc[st] = 0;
        return acc;
      },
      {} as Record<TicketStatus, number>
    );

    let today_intake = 0;
    let total_revenue = 0;
    let parts_sell_total = 0;
    let parts_cost_total = 0;
    let labor_and_fees_total = 0;
    let discount_total = 0;

    for (const t of db.repair_tickets) {
      status_counts[t.status] += 1;
      if (t.created_at.startsWith(todayStr)) today_intake += 1;

      if (t.status === 'delivered') {
        total_revenue += t.total_cost;
        labor_and_fees_total += t.labor_cost + t.diagnostic_fee;
        discount_total += t.discount_amount;

        const parts = db.ticket_parts.filter((tp) => tp.ticket_id === t.id);
        for (const tp of parts) {
          parts_sell_total += tp.line_total;
          parts_cost_total += tp.qty * tp.unit_cost_snapshot;
        }
      } else if (t.status === 'cancelled' && t.diagnostic_fee > 0) {
        total_revenue += t.diagnostic_fee;
        labor_and_fees_total += t.diagnostic_fee;
      }
    }

    const low_stock_parts = db.spare_parts
      .filter((p) => p.stock_qty <= p.low_stock_threshold)
      .map((p) => ({ ...p }));

    return {
      total_tickets: db.repair_tickets.length,
      open_tickets: db.repair_tickets.filter(
        (t) => t.status !== 'delivered' && t.status !== 'cancelled'
      ).length,
      today_intake,
      ready_tickets: status_counts.ready,
      waiting_part_tickets: status_counts.waiting_part,
      delivered_tickets: status_counts.delivered,
      cancelled_tickets: status_counts.cancelled,
      total_revenue,
      parts_sell_total,
      parts_cost_total,
      labor_and_fees_total,
      discount_total,
      net_profit: total_revenue - parts_cost_total,
      low_stock_parts,
      status_counts,
    };
  }

  // ===== BACKUP & RESET (ADMIN ONLY) =====

  public exportDatabaseJson(actor: PublicUser): string {
    this.requireRoles(actor, ['admin']);
    const db = this.ensureHydrated();
    return JSON.stringify(
      {
        exported_at: nowISO(),
        app: 'RepairFlow',
        version: 1,
        data: db,
      },
      null,
      2
    );
  }

  public importDatabaseJson(actor: PublicUser, jsonString: string): void {
    this.requireRoles(actor, ['admin']);
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonString);
    } catch {
      throw new Error('ملف JSON غير صالح أو تالف.');
    }

    const maybeWrapped = parsed as { data?: Partial<RepairDatabase> } & Partial<RepairDatabase>;
    const payload = maybeWrapped.data ?? maybeWrapped;

    if (
      !payload.shop_settings ||
      !Array.isArray(payload.users) ||
      !Array.isArray(payload.spare_parts) ||
      !Array.isArray(payload.repair_tickets)
    ) {
      throw new Error('بنية ملف النسخة الاحتياطية غير مكتملة.');
    }

    this.db = {
      shop_settings: payload.shop_settings,
      users: payload.users,
      spare_parts: payload.spare_parts,
      repair_tickets: payload.repair_tickets,
      ticket_parts: Array.isArray(payload.ticket_parts) ? payload.ticket_parts : [],
      ticket_status_logs: Array.isArray(payload.ticket_status_logs)
        ? payload.ticket_status_logs
        : [],
    };
    this.isHydrated = true;
    this.persist();
    window.localStorage.setItem(INITIALIZED_KEY, 'true');
  }

  public resetDemoData(actor: PublicUser): void {
    this.requireRoles(actor, ['admin']);
    const seed = createSeedDatabase();
    this.db = seed;
    this.isHydrated = true;
    this.persist();
    window.localStorage.setItem(INITIALIZED_KEY, 'true');
  }
}

export const repairRepository = new RepairRepository();
