import React, { useMemo, useRef, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  Download,
  Upload,
  RotateCcw,
  Plus,
  UserCheck,
  UserX,
  AlertTriangle,
} from 'lucide-react';
import { repairRepository } from '../services/repairRepository';
import {
  ALL_STATUSES,
  PrinterWidth,
  PublicUser,
  ROLE_LABELS,
  STATUS_SHORT_LABELS,
  ShopSettings,
  User,
  UserRole,
  formatUSDFromYER,
  formatYER,
} from '../types/repair';

interface AdminViewProps {
  currentUser: PublicUser;
  settings: ShopSettings;
  onRefresh: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

type AdminTab = 'reports' | 'settings' | 'staff' | 'backup';

export function AdminView({
  currentUser,
  settings,
  onRefresh,
  onNotify,
}: AdminViewProps) {
  const isAdmin = currentUser.role === 'admin';
  const [tab, setTab] = useState<AdminTab>('reports');

  // Settings form state
  const [shopName, setShopName] = useState(settings.shop_name);
  const [phone, setPhone] = useState(settings.phone);
  const [address, setAddress] = useState(settings.address);
  const [exchangeRate, setExchangeRate] = useState(
    String(settings.exchange_rate)
  );
  const [printerWidth, setPrinterWidth] = useState<PrinterWidth>(
    settings.printer_width
  );
  const [defaultWarranty, setDefaultWarranty] = useState(
    String(settings.default_warranty_days)
  );
  const [ticketTerms, setTicketTerms] = useState(settings.ticket_terms);

  // Staff creation form
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<UserRole>('technician');
  const [newStaffPin, setNewStaffPin] = useState('');
  const [pinEdits, setPinEdits] = useState<Record<string, string>>({});

  // Backup state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const summary = isAdmin
    ? repairRepository.getFinancialSummary(currentUser)
    : null;
  const staffList = isAdmin ? repairRepository.listUsersAdmin(currentUser) : [];

  const chartData = useMemo(
    () =>
      summary
        ? ALL_STATUSES.map((status) => ({
            name: STATUS_SHORT_LABELS[status],
            count: summary.status_counts[status],
          }))
        : [],
    [summary]
  );

  // Guard view strictly for admin
  if (!isAdmin || !summary) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
        <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">
          ليس لديك صلاحية الوصول إلى صفحة التقارير والإدارة.
        </p>
      </div>
    );
  }

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      repairRepository.updateShopSettings(currentUser, {
        shop_name: shopName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        exchange_rate: Number(exchangeRate) || 535,
        printer_width: printerWidth,
        default_warranty_days: Number(defaultWarranty) || 30,
        ticket_terms: ticketTerms.trim(),
      });
      onNotify('success', 'تم حفظ إعدادات المحل بنجاح.');
      onRefresh();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذر حفظ الإعدادات.'
      );
    }
  };

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      repairRepository.createUser(currentUser, {
        full_name: newStaffName,
        role: newStaffRole,
        pin: newStaffPin,
      });
      setNewStaffName('');
      setNewStaffPin('');
      onNotify('success', 'تمت إضافة الموظف بنجاح.');
      onRefresh();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذر إضافة الموظف.'
      );
    }
  };

  const handleToggleUserActive = (user: User) => {
    try {
      repairRepository.updateUser(currentUser, user.id, {
        is_active: !user.is_active,
      });
      onNotify(
        'info',
        user.is_active
          ? `تم تعطيل حساب "${user.full_name}".`
          : `تم تفعيل حساب "${user.full_name}".`
      );
      onRefresh();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذر تحديث حالة الحساب.'
      );
    }
  };

  const handleUpdateUserPin = (user: User) => {
    const nextPin = pinEdits[user.id];
    if (!nextPin) return;
    try {
      repairRepository.updateUser(currentUser, user.id, { pin: nextPin });
      setPinEdits((prev) => ({ ...prev, [user.id]: '' }));
      onNotify('success', `تم تحديث رمز PIN لـ "${user.full_name}".`);
      onRefresh();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذر تحديث رمز PIN.'
      );
    }
  };

  const handleExportJson = () => {
    try {
      const json = repairRepository.exportDatabaseJson(currentUser);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `repairflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify('success', 'تم تصدير النسخة الاحتياطية بنجاح.');
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذر تصدير النسخة الاحتياطية.'
      );
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        repairRepository.importDatabaseJson(
          currentUser,
          String(reader.result || '')
        );
        onNotify('success', 'تم استيراد النسخة الاحتياطية بنجاح.');
        onRefresh();
      } catch (err) {
        onNotify(
          'error',
          err instanceof Error ? err.message : 'فشل استيراد الملف.'
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmReset = () => {
    try {
      repairRepository.resetDemoData(currentUser);
      setConfirmResetOpen(false);
      onNotify('info', 'تمت إعادة تعيين البيانات التجريبية بنجاح.');
      onRefresh();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذرت إعادة تعيين البيانات.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            التقارير والإدارة
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            صلاحيات مدير المحل الكاملة
          </p>
        </div>

        {/* Section Tabs */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 overflow-x-auto">
          {(
            [
              { id: 'reports', label: 'التقارير المالية' },
              { id: 'settings', label: 'إعدادات المحل' },
              { id: 'staff', label: 'الموظفون' },
              { id: 'backup', label: 'النسخ الاحتياطي' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                tab === t.id
                  ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* REPORTS TAB */}
      {tab === 'reports' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                تذاكر مفتوحة
              </div>
              <div className="text-2xl font-bold mt-1.5 tabular-nums">
                {summary.open_tickets}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                جاهز للاستلام
              </div>
              <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1.5 tabular-nums">
                {summary.ready_tickets}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                الإيرادات المحصلة
              </div>
              <div className="text-xl font-bold mt-1.5 tabular-nums">
                {formatYER(summary.total_revenue)}
              </div>
              <div className="text-[11px] font-mono-code text-slate-500">
                {formatUSDFromYER(summary.total_revenue, settings.exchange_rate)}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                تكلفة قطع الغيار
              </div>
              <div className="text-xl font-bold text-amber-700 dark:text-amber-400 mt-1.5 tabular-nums">
                {formatYER(summary.parts_cost_total)}
              </div>
            </div>
            <div className="col-span-2 lg:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                صافي الربح
              </div>
              <div className="text-xl font-bold text-teal-700 dark:text-teal-400 mt-1.5 tabular-nums">
                {formatYER(summary.net_profit)}
              </div>
              <div className="text-[11px] font-mono-code text-slate-500">
                {formatUSDFromYER(summary.net_profit, settings.exchange_rate)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Status Breakdown Chart */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
                توزيع التذاكر حسب الحالة
              </h2>
              <div className="h-64 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 12, fill: '#64748b' }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 12, fill: '#64748b' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: 'none',
                        borderRadius: '10px',
                        color: '#f8fafc',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="count"
                      name="عدد التذاكر"
                      fill="#0f766e"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Low-Stock Alert Panel */}
            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span>تنبيهات انخفاض المخزون</span>
                </h2>
                <span className="text-xs font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                  {summary.low_stock_parts.length}
                </span>
              </div>

              {summary.low_stock_parts.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  جميع قطع الغيار فوق حد التنبيه.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {summary.low_stock_parts.map((p) => (
                    <div
                      key={p.id}
                      className="py-3 flex items-center justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white truncate">
                          {p.name}
                        </div>
                        <div className="text-xs font-mono-code text-slate-500">
                          {p.sku}
                        </div>
                      </div>
                      <div className="text-left shrink-0">
                        <div
                          className={`text-xs font-bold tabular-nums ${
                            p.stock_qty <= 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {p.stock_qty <= 0
                            ? 'نفد بالكامل'
                            : `متبقي ${p.stock_qty}`}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          الحد: {p.low_stock_threshold}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS TAB */}
      {tab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1.5">
                اسم المركز / المحل
              </label>
              <input
                type="text"
                required
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">
                رقم الهاتف / واتساب المحل
              </label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-code text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">
                عرض الطباعة الحرارية
              </label>
              <select
                value={printerWidth}
                onChange={(e) =>
                  setPrinterWidth(e.target.value as PrinterWidth)
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="80mm">80mm (قياسي)</option>
                <option value="58mm">58mm (مصغر)</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1.5">
                العنوان
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">
                سعر صرف الدولار ({settings.base_currency} لكل 1 {settings.secondary_currency})
              </label>
              <input
                type="number"
                min={1}
                required
                value={exchangeRate}
                onChange={(e) => setExchangeRate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">
                مدة الضمان الافتراضية (أيام)
              </label>
              <input
                type="number"
                min={0}
                required
                value={defaultWarranty}
                onChange={(e) => setDefaultWarranty(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1.5">
                شروط تذكرة الاستلام والضمان
              </label>
              <textarea
                rows={4}
                value={ticketTerms}
                onChange={(e) => setTicketTerms(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm leading-relaxed"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
            >
              حفظ الإعدادات
            </button>
          </div>
        </form>
      )}

      {/* STAFF TAB */}
      {tab === 'staff' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddStaff}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row gap-3 items-end"
          >
            <div className="flex-1 w-full">
              <label className="block text-xs font-semibold mb-1">
                اسم الموظف الجديد
              </label>
              <input
                type="text"
                required
                value={newStaffName}
                onChange={(e) => setNewStaffName(e.target.value)}
                placeholder="مثال: طارق الزبيدي"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </div>
            <div className="w-full sm:w-44">
              <label className="block text-xs font-semibold mb-1">
                الصلاحية
              </label>
              <select
                value={newStaffRole}
                onChange={(e) => setNewStaffRole(e.target.value as UserRole)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="technician">فني صيانة</option>
                <option value="reception">موظف الاستقبال</option>
                <option value="admin">مدير المحل</option>
              </select>
            </div>
            <div className="w-full sm:w-32">
              <label className="block text-xs font-semibold mb-1">
                رمز PIN
              </label>
              <input
                type="text"
                required
                maxLength={6}
                value={newStaffPin}
                onChange={(e) =>
                  setNewStaffPin(e.target.value.replace(/[^\d]/g, ''))
                }
                placeholder="4 أرقام"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-code text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة</span>
            </button>
          </form>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto custom-scroll">
              <table className="w-full text-sm text-right">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-xs font-semibold text-slate-500">
                    <th className="py-3 px-4">الاسم</th>
                    <th className="py-3 px-4">الدور</th>
                    <th className="py-3 px-4">الحالة</th>
                    <th className="py-3 px-4">تغيير رمز PIN</th>
                    <th className="py-3 px-4 text-left">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {staffList.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {u.full_name}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {ROLE_LABELS[u.role]}
                      </td>
                      <td className="py-3 px-4 text-xs font-bold whitespace-nowrap">
                        {u.is_active ? (
                          <span className="text-emerald-700 dark:text-emerald-400">
                            نشط
                          </span>
                        ) : (
                          <span className="text-slate-400">معطل</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            maxLength={6}
                            value={pinEdits[u.id] ?? ''}
                            onChange={(e) =>
                              setPinEdits((prev) => ({
                                ...prev,
                                [u.id]: e.target.value.replace(/[^\d]/g, ''),
                              }))
                            }
                            placeholder={`الحالي: ${u.pin}`}
                            className="w-28 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-code text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateUserPin(u)}
                            disabled={!pinEdits[u.id]}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold disabled:opacity-30 cursor-pointer"
                          >
                            حفظ
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-left whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleUserActive(u)}
                          disabled={u.id === currentUser.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                        >
                          {u.is_active ? (
                            <>
                              <UserX className="w-3.5 h-3.5 text-rose-500" />
                              <span>تعطيل</span>
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                              <span>تفعيل</span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* BACKUP TAB */}
      {tab === 'backup' && (
        <div className="max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1">
              النسخ الاحتياطي واستعادة البيانات (JSON)
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              يمكنك حفظ نسخة كاملة من التذاكر والمخزون والإعدادات على جهازك أو استعادتها في أي وقت.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleExportJson}
              className="py-3 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>تصدير نسخة احتياطية</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="py-3 px-4 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>استيراد نسخة احتياطية</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>

          <div className="pt-5 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-sm font-bold text-rose-700 dark:text-rose-400">
                إعادة تعيين البيانات التجريبية
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                سيتم مسح جميع التعديلات الحالية وإرجاع التذاكر والمخزون التجريبي.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="px-4 py-2.5 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap self-start"
            >
              <RotateCcw className="w-4 h-4" />
              <span>إعادة تعيين</span>
            </button>
          </div>
        </div>
      )}

      {/* Confirm Reset Modal */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              تأكيد إعادة تعيين البيانات
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              هل أنت متأكد من مسح البيانات الحالية واستعادة البيانات التجريبية الافتراضية؟ يُنصح بتصدير نسخة احتياطية أولاً.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
              >
                تأكيد وإعادة تعيين
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
