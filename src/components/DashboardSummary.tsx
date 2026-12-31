import { Plus, ArrowLeft } from 'lucide-react';
import {
  DEVICE_TYPE_LABELS,
  PublicUser,
  RepairTicket,
  STATUS_SHORT_LABELS,
  STATUS_TEXT_COLORS,
  ShopSettings,
  formatDateAR,
  formatYER,
} from '../types/repair';
import { repairRepository } from '../services/repairRepository';

interface DashboardSummaryProps {
  currentUser: PublicUser;
  tickets: RepairTicket[];
  settings: ShopSettings;
  onGoNewIntake: () => void;
  onGoTickets: () => void;
  onOpenTicket: (ticketId: string) => void;
  onGoAdmin?: () => void;
}

export function DashboardSummary({
  currentUser,
  tickets,
  settings,
  onGoNewIntake,
  onGoTickets,
  onOpenTicket,
  onGoAdmin,
}: DashboardSummaryProps) {
  const isAdmin = currentUser.role === 'admin';
  const counts = repairRepository.getReceptionCounts(currentUser);
  const summary = isAdmin ? repairRepository.getFinancialSummary(currentUser) : null;

  const recentTickets = tickets.slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            مرحباً، {currentUser.full_name}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {settings.shop_name}
          </p>
        </div>

        <button
          type="button"
          onClick={onGoNewIntake}
          className="px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer self-start sm:self-auto whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>استلام جهاز جديد</span>
        </button>
      </div>

      {/* Operational KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            استلام اليوم
          </div>
          <div className="text-3xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {counts.today_intake}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            تذاكر مفتوحة
          </div>
          <div className="text-3xl font-bold text-teal-800 dark:text-teal-300 mt-2 tabular-nums">
            {counts.open_tickets}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            بانتظار قطعة
          </div>
          <div className="text-3xl font-bold text-amber-700 dark:text-amber-400 mt-2 tabular-nums">
            {counts.waiting_part_tickets}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            جاهز للاستلام
          </div>
          <div className="text-3xl font-bold text-emerald-700 dark:text-emerald-400 mt-2 tabular-nums">
            {counts.ready_tickets}
          </div>
        </div>
      </div>

      {/* Admin-only quick financial banner */}
      {isAdmin && summary && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="grid grid-cols-3 gap-6 flex-1">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                الإيرادات المحصلة
              </div>
              <div className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                {formatYER(summary.total_revenue)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                صافي الربح
              </div>
              <div className="text-lg sm:text-xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                {formatYER(summary.net_profit)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                أصناف قرب النفاد
              </div>
              <div className="text-lg sm:text-xl font-bold text-amber-700 dark:text-amber-400 mt-1 tabular-nums">
                {summary.low_stock_parts.length}
              </div>
            </div>
          </div>

          {onGoAdmin && (
            <button
              type="button"
              onClick={onGoAdmin}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer whitespace-nowrap"
            >
              <span>التقارير التفصيلية</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Recent Tickets */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            أحدث تذاكر الصيانة
          </h2>
          <button
            type="button"
            onClick={onGoTickets}
            className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
          >
            عرض الكل
          </button>
        </div>

        <div className="overflow-x-auto custom-scroll">
          <table className="w-full text-sm text-right">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4 whitespace-nowrap">رقم التذكرة</th>
                <th className="py-2.5 px-4 whitespace-nowrap">العميل</th>
                <th className="py-2.5 px-4 whitespace-nowrap">الجهاز</th>
                <th className="py-2.5 px-4 whitespace-nowrap">الحالة</th>
                <th className="py-2.5 px-4 whitespace-nowrap">الإجمالي</th>
                <th className="py-2.5 px-4 whitespace-nowrap">التاريخ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentTickets.map((t) => (
                <tr
                  key={t.id}
                  onClick={() => onOpenTicket(t.id)}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                >
                  <td className="py-3 px-4 font-mono-code text-xs font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                    {t.ticket_code}
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    {t.customer_name}
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {t.brand} {t.model}{' '}
                    <span className="text-xs text-slate-400">
                      · {DEVICE_TYPE_LABELS[t.device_type]}
                    </span>
                  </td>
                  <td
                    className={`py-3 px-4 text-xs font-bold whitespace-nowrap ${STATUS_TEXT_COLORS[t.status]}`}
                  >
                    {STATUS_SHORT_LABELS[t.status]}
                  </td>
                  <td className="py-3 px-4 text-xs tabular-nums font-semibold whitespace-nowrap">
                    {formatYER(t.total_cost)}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                    {formatDateAR(t.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
