import React, { useMemo, useState } from 'react';
import {
  Search,
  LayoutGrid,
  List,
  MessageCircle,
  Printer,
  ArrowLeftRight,
  X,
  Plus,
} from 'lucide-react';
import { repairRepository } from '../services/repairRepository';
import {
  ALL_STATUSES,
  DEVICE_TYPE_LABELS,
  KANBAN_STATUSES,
  PrintDocumentType,
  PublicUser,
  RepairTicket,
  STATUS_LABELS,
  STATUS_SHORT_LABELS,
  STATUS_TEXT_COLORS,
  ShopSettings,
  TicketStatus,
  buildWhatsAppUrl,
  computeRemainingBalance,
  formatDateAR,
  formatYER,
  getTicketTrackingUrl,
} from '../types/repair';

interface TicketsBoardViewProps {
  currentUser: PublicUser;
  tickets: RepairTicket[];
  technicians: PublicUser[];
  settings: ShopSettings;
  onRefresh: () => void;
  onOpenTicket: (ticketId: string) => void;
  onOpenPrint: (ticket: RepairTicket, docType: PrintDocumentType) => void;
  onGoNewIntake?: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function TicketsBoardView({
  currentUser,
  tickets,
  technicians,
  settings,
  onRefresh,
  onOpenTicket,
  onOpenPrint,
  onGoNewIntake,
  onNotify,
}: TicketsBoardViewProps) {
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TicketStatus | 'all'>('all');

  // Quick status change modal
  const [statusModalTicket, setStatusModalTicket] = useState<RepairTicket | null>(
    null
  );
  const [nextStatus, setNextStatus] = useState<TicketStatus>('diagnosing');
  const [statusNote, setStatusNote] = useState('');
  const [isPublicNote, setIsPublicNote] = useState(true);
  const [cancelFee, setCancelFee] = useState('0');

  const isTech = currentUser.role === 'technician';

  const techMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of technicians) map.set(t.id, t.full_name);
    return map;
  }, [technicians]);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.ticket_code.toLowerCase().includes(q) ||
        t.customer_name.toLowerCase().includes(q) ||
        t.customer_phone.toLowerCase().includes(q) ||
        t.brand.toLowerCase().includes(q) ||
        t.model.toLowerCase().includes(q) ||
        t.reported_issue.toLowerCase().includes(q)
      );
    });
  }, [tickets, search, statusFilter]);

  const availableStatusesForUser: TicketStatus[] = isTech
    ? KANBAN_STATUSES
    : ALL_STATUSES;

  const openStatusModal = (ticket: RepairTicket, e: React.MouseEvent) => {
    e.stopPropagation();
    setStatusModalTicket(ticket);
    setNextStatus(ticket.status);
    setStatusNote('');
    setIsPublicNote(true);
    setCancelFee(String(ticket.diagnostic_fee || 0));
  };

  const handleStatusSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusModalTicket) return;
    try {
      repairRepository.changeTicketStatus(
        currentUser,
        statusModalTicket.id,
        nextStatus,
        statusNote,
        isPublicNote,
        nextStatus === 'cancelled' ? Number(cancelFee) || 0 : undefined
      );
      onNotify(
        'success',
        `تم تحديث حالة ${statusModalTicket.ticket_code} إلى "${STATUS_SHORT_LABELS[nextStatus]}".`
      );
      setStatusModalTicket(null);
      onRefresh();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذر تحديث حالة التذكرة.'
      );
    }
  };

  const buildTicketWhatsApp = (ticket: RepairTicket) => {
    const remaining = computeRemainingBalance(ticket);
    const trackUrl = getTicketTrackingUrl(ticket.ticket_code);
    let msg = `مرحباً ${ticket.customer_name}،\nتحديث بخصوص جهازك (${ticket.brand} ${ticket.model}) — تذكرة رقم: ${ticket.ticket_code}\nالحالة الحالية: ${STATUS_LABELS[ticket.status]}`;
    if (ticket.status === 'ready') {
      msg += `\nالإجمالي: ${formatYER(ticket.total_cost)}\nالعربون المدفوع: ${formatYER(ticket.deposit_paid)}\nالمتبقي عند الاستلام: ${formatYER(remaining)}`;
    }
    msg += `\nرابط التتبع (أدخل آخر 4 أرقام من جوالك):\n${trackUrl}\n— ${settings.shop_name}`;
    return buildWhatsAppUrl(ticket.customer_phone, msg);
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {isTech ? 'قائمة الأجهزة المسندة إليّ' : 'لوحة تذاكر الصيانة'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            إجمالي المعروض: {filteredTickets.length} تذكرة
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                viewMode === 'kanban'
                  ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>كانبان</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>جدول</span>
            </button>
          </div>

          {onGoNewIntake && !isTech && (
            <button
              type="button"
              onClick={onGoNewIntake}
              className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>استلام جديد</span>
            </button>
          )}
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث برقم التذكرة، اسم العميل، الجوال، أو الموديل..."
            className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
          />
        </div>

        {viewMode === 'table' && (
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as TicketStatus | 'all')
            }
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
          >
            <option value="all">جميع الحالات</option>
            {availableStatusesForUser.map((st) => (
              <option key={st} value={st}>
                {STATUS_SHORT_LABELS[st]}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* KANBAN VIEW */}
      {viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {KANBAN_STATUSES.map((status) => {
            const colTickets = filteredTickets.filter((t) => t.status === status);
            return (
              <div
                key={status}
                className="bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3 flex flex-col gap-3 min-h-[260px]"
              >
                <div className="flex items-center justify-between px-1.5 pt-1">
                  <h2
                    className={`text-sm font-bold ${STATUS_TEXT_COLORS[status]}`}
                  >
                    {STATUS_SHORT_LABELS[status]}
                  </h2>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                    {colTickets.length}
                  </span>
                </div>

                {colTickets.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400 dark:text-slate-600">
                    لا توجد أجهزة
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {colTickets.map((ticket) => {
                      const remaining = computeRemainingBalance(ticket);
                      return (
                        <div
                          key={ticket.id}
                          onClick={() => onOpenTicket(ticket.id)}
                          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500/60 dark:hover:border-teal-500/60 rounded-xl p-3.5 space-y-2.5 cursor-pointer transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-mono-code font-semibold text-slate-700 dark:text-slate-300">
                              {ticket.ticket_code}
                            </span>
                            <span>{DEVICE_TYPE_LABELS[ticket.device_type]}</span>
                          </div>

                          <div>
                            <div className="font-bold text-sm text-slate-900 dark:text-white leading-snug">
                              {ticket.brand} {ticket.model}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                              {ticket.customer_name}
                            </div>
                          </div>

                          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                            {ticket.reported_issue}
                          </p>

                          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                            <span className="tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                              {ticket.total_cost > 0
                                ? `المتبقي: ${formatYER(remaining)}`
                                : ticket.deposit_paid > 0
                                  ? `عربون: ${formatYER(ticket.deposit_paid)}`
                                  : 'قيد التقييم'}
                            </span>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => openStatusModal(ticket, e)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-teal-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                title="تغيير الحالة"
                                aria-label="تغيير الحالة"
                              >
                                <ArrowLeftRight className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenPrint(ticket, 'claim');
                                }}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                title="طباعة التذكرة"
                                aria-label="طباعة التذكرة"
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>
                              <a
                                href={buildTicketWhatsApp(ticket)}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
                                title="إرسال واتساب"
                                aria-label="إرسال واتساب"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW (includes delivered & cancelled) */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto custom-scroll">
            <table className="w-full text-sm text-right">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 whitespace-nowrap">رقم التذكرة</th>
                  <th className="py-3 px-4 whitespace-nowrap">العميل</th>
                  <th className="py-3 px-4 whitespace-nowrap">الجهاز</th>
                  <th className="py-3 px-4 whitespace-nowrap">الحالة</th>
                  {!isTech && (
                    <th className="py-3 px-4 whitespace-nowrap">الفني</th>
                  )}
                  <th className="py-3 px-4 whitespace-nowrap">الإجمالي</th>
                  <th className="py-3 px-4 whitespace-nowrap">المتبقي</th>
                  <th className="py-3 px-4 whitespace-nowrap">التاريخ</th>
                  <th className="py-3 px-4 whitespace-nowrap text-left">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredTickets.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isTech ? 8 : 9}
                      className="py-12 text-center text-sm text-slate-500"
                    >
                      لا توجد تذاكر مطابقة للبحث الحالي.
                    </td>
                  </tr>
                ) : (
                  filteredTickets.map((ticket) => {
                    const remaining = computeRemainingBalance(ticket);
                    return (
                      <tr
                        key={ticket.id}
                        onClick={() => onOpenTicket(ticket.id)}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-4 font-mono-code text-xs font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {ticket.ticket_code}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {ticket.customer_name}
                          </div>
                          <div className="font-mono-code text-xs text-slate-500">
                            {ticket.customer_phone}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="text-slate-900 dark:text-slate-100">
                            {ticket.brand} {ticket.model}
                          </div>
                          <div className="text-xs text-slate-500">
                            {DEVICE_TYPE_LABELS[ticket.device_type]}
                          </div>
                        </td>
                        <td
                          className={`py-3 px-4 text-xs font-bold whitespace-nowrap ${STATUS_TEXT_COLORS[ticket.status]}`}
                        >
                          {STATUS_SHORT_LABELS[ticket.status]}
                        </td>
                        {!isTech && (
                          <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {ticket.assigned_tech_id
                              ? techMap.get(ticket.assigned_tech_id) ?? '—'
                              : 'غير مسند'}
                          </td>
                        )}
                        <td className="py-3 px-4 tabular-nums text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {formatYER(ticket.total_cost)}
                        </td>
                        <td className="py-3 px-4 tabular-nums text-xs font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">
                          {formatYER(remaining)}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                          {formatDateAR(ticket.created_at)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={(e) => openStatusModal(ticket, e)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-teal-700 hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer"
                              title="تغيير الحالة"
                            >
                              <ArrowLeftRight className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenPrint(
                                  ticket,
                                  ticket.status === 'delivered'
                                    ? 'invoice'
                                    : 'claim'
                                );
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer"
                              title="طباعة"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            <a
                              href={buildTicketWhatsApp(ticket)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
                              title="واتساب"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </a>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Status Change Modal */}
      {statusModalTicket && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleStatusSubmit}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                تحديث حالة التذكرة{' '}
                <span className="font-mono-code text-sm text-teal-700 dark:text-teal-400">
                  {statusModalTicket.ticket_code}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setStatusModalTicket(null)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                الحالة الجديدة
              </label>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as TicketStatus)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40"
              >
                {availableStatusesForUser.map((st) => (
                  <option key={st} value={st}>
                    {STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            {nextStatus === 'cancelled' && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 space-y-2">
                <p className="text-xs text-rose-700 dark:text-rose-300">
                  عند إلغاء التذكرة سيتم إرجاع أي قطع غيار مضافة إلى المخزون تلقائياً.
                </p>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  رسوم الفحص (إن وجدت)
                </label>
                <input
                  type="number"
                  min={0}
                  value={cancelFee}
                  onChange={(e) => setCancelFee(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                ملاحظة التحديث
              </label>
              <textarea
                rows={3}
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="مثال: تم فحص البورد وتحديد العطل..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40"
              />
            </div>

            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isPublicNote}
                onChange={(e) => setIsPublicNote(e.target.checked)}
                className="w-4 h-4 accent-teal-700 rounded"
              />
              <span>مرئي للعميل في صفحة التتبع</span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStatusModalTicket(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
              >
                حفظ التحديث
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
