import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Printer,
  Tag,
  FileText,
  MessageCircle,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  ShieldCheck,
  CheckCircle2,
  Ban,
  Send,
} from 'lucide-react';
import { repairRepository } from '../services/repairRepository';
import {
  ALL_STATUSES,
  DEVICE_TYPE_LABELS,
  KANBAN_STATUSES,
  PrintDocumentType,
  PublicUser,
  RepairTicket,
  SafeSparePart,
  SafeTicketPart,
  STATUS_LABELS,
  STATUS_TEXT_COLORS,
  ShopSettings,
  TicketStatus,
  TicketStatusLog,
  buildWhatsAppUrl,
  computeRemainingBalance,
  formatDateAR,
  formatDateTimeAR,
  formatUSDFromYER,
  formatYER,
  getTicketTrackingUrl,
} from '../types/repair';

interface TicketDetailModalProps {
  ticketId: string;
  currentUser: PublicUser;
  technicians: PublicUser[];
  settings: ShopSettings;
  onClose: () => void;
  onRefresh: () => void;
  onOpenPrint: (ticket: RepairTicket, docType: PrintDocumentType) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function TicketDetailModal({
  ticketId,
  currentUser,
  technicians,
  settings,
  onClose,
  onRefresh,
  onOpenPrint,
  onNotify,
}: TicketDetailModalProps) {
  const isAdmin = currentUser.role === 'admin';
  const isTech = currentUser.role === 'technician';
  const isReception = currentUser.role === 'reception';

  const [ticket, setTicket] = useState<RepairTicket | null>(null);
  const [ticketParts, setTicketParts] = useState<SafeTicketPart[]>([]);
  const [logs, setLogs] = useState<TicketStatusLog[]>([]);
  const [inventory, setInventory] = useState<SafeSparePart[]>([]);

  // Editable form state
  const [diagnosisNotes, setDiagnosisNotes] = useState('');
  const [assignedTechId, setAssignedTechId] = useState('');
  const [laborCost, setLaborCost] = useState('0');
  const [diagnosticFee, setDiagnosticFee] = useState('0');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [depositPaid, setDepositPaid] = useState('0');
  const [warrantyDays, setWarrantyDays] = useState('30');

  // Passcode reveal
  const [revealedPasscode, setRevealedPasscode] = useState<string | null>(null);

  // Add part state
  const [selectedPartId, setSelectedPartId] = useState('');
  const [partQty, setPartQty] = useState('1');

  // Add note state
  const [noteText, setNoteText] = useState('');
  const [noteIsPublic, setNoteIsPublic] = useState(true);

  const [errorBanner, setErrorBanner] = useState('');

  const loadData = () => {
    try {
      const t = repairRepository.getTicketById(currentUser, ticketId);
      const tp = repairRepository.getTicketParts(currentUser, ticketId);
      const l = repairRepository.getTicketLogs(currentUser, ticketId);
      const inv = repairRepository.listSpareParts(currentUser);

      setTicket(t);
      setTicketParts(tp);
      setLogs(l);
      setInventory(inv);

      setDiagnosisNotes(t.diagnosis_notes);
      setAssignedTechId(t.assigned_tech_id ?? '');
      setLaborCost(String(t.labor_cost));
      setDiagnosticFee(String(t.diagnostic_fee));
      setDiscountAmount(String(t.discount_amount));
      setDepositPaid(String(t.deposit_paid));
      setWarrantyDays(String(t.warranty_days));
      setErrorBanner('');

      if (!selectedPartId) {
        const firstAvailable = inv.find((p) => p.stock_qty > 0);
        if (firstAvailable) setSelectedPartId(firstAvailable.id);
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'تعذر تحميل بيانات التذكرة.'
      );
    }
  };

  useEffect(() => {
    setRevealedPasscode(null);
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticketId, currentUser.id]);

  const isClosed =
    ticket?.status === 'delivered' || ticket?.status === 'cancelled';

  const canModifyParts =
    !isClosed && (isAdmin || isTech);

  const canRevealPasscode =
    !isReception &&
    ticket &&
    (isAdmin ||
      (isTech && ticket.assigned_tech_id === currentUser.id && !isClosed));

  const profitCalc = useMemo(() => {
    if (!isAdmin || !ticket) return null;
    const partsCost = ticketParts.reduce(
      (sum, tp) => sum + (tp.unit_cost_snapshot ?? 0) * tp.qty,
      0
    );
    return ticket.total_cost - partsCost;
  }, [isAdmin, ticket, ticketParts]);

  if (!ticket) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 max-w-md w-full text-center space-y-4">
          <p className="text-sm text-rose-600 dark:text-rose-400">
            {errorBanner || 'جاري تحميل التذكرة...'}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    );
  }

  const remaining = computeRemainingBalance(ticket);
  const trackUrl = getTicketTrackingUrl(ticket.ticket_code);
  const waMessage = `مرحباً ${ticket.customer_name}،\nبخصوص جهازك (${ticket.brand} ${ticket.model}) — تذكرة: ${ticket.ticket_code}\nالحالة: ${STATUS_LABELS[ticket.status]}${
    ticket.status === 'ready'
      ? `\nالإجمالي: ${formatYER(ticket.total_cost)}\nالعربون: ${formatYER(ticket.deposit_paid)}\nالمتبقي: ${formatYER(remaining)}`
      : ''
  }\nرابط التتبع:\n${trackUrl}`;

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      repairRepository.updateTicketDetails(currentUser, ticket.id, {
        diagnosis_notes: diagnosisNotes,
        assigned_tech_id: isTech ? undefined : assignedTechId || null,
        labor_cost: Number(laborCost) || 0,
        diagnostic_fee: isTech ? undefined : Number(diagnosticFee) || 0,
        discount_amount: isTech ? undefined : Number(discountAmount) || 0,
        deposit_paid: isTech ? undefined : Number(depositPaid) || 0,
        warranty_days: isTech ? undefined : Number(warrantyDays) || 0,
      });
      onNotify('success', 'تم حفظ تحديثات التذكرة.');
      loadData();
      onRefresh();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذر حفظ التعديلات.'
      );
    }
  };

  const handleAddPart = () => {
    if (!selectedPartId) {
      onNotify('error', 'يرجى اختيار قطعة من المخزون.');
      return;
    }
    try {
      repairRepository.addPartToTicket(
        currentUser,
        ticket.id,
        selectedPartId,
        Number(partQty) || 1
      );
      setPartQty('1');
      onNotify('success', 'تمت إضافة القطعة وخصمها من المخزون.');
      loadData();
      onRefresh();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذر إضافة القطعة.'
      );
    }
  };

  const handleRemovePart = (tpId: string) => {
    try {
      repairRepository.removePartFromTicket(currentUser, ticket.id, tpId);
      onNotify('info', 'تمت إزالة القطعة وإعادتها للمخزون.');
      loadData();
      onRefresh();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذر إزالة القطعة.'
      );
    }
  };

  const handleStatusChange = (newStatus: TicketStatus, defaultNote?: string) => {
    try {
      repairRepository.changeTicketStatus(
        currentUser,
        ticket.id,
        newStatus,
        defaultNote || `تم تغيير الحالة إلى ${STATUS_LABELS[newStatus]}`,
        true,
        newStatus === 'cancelled' ? Number(diagnosticFee) || 0 : undefined
      );
      onNotify(
        'success',
        `تم تحديث الحالة إلى "${STATUS_LABELS[newStatus]}".`
      );
      loadData();
      onRefresh();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذر تغيير الحالة.'
      );
    }
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      repairRepository.addTicketNote(
        currentUser,
        ticket.id,
        noteText,
        noteIsPublic
      );
      setNoteText('');
      onNotify('success', 'تمت إضافة الملاحظة.');
      loadData();
      onRefresh();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذر إضافة الملاحظة.'
      );
    }
  };

  const handleTogglePasscode = () => {
    if (revealedPasscode !== null) {
      setRevealedPasscode(null);
      return;
    }
    try {
      const code = repairRepository.getTicketPasscode(currentUser, ticket.id);
      setRevealedPasscode(code || 'غير مسجل');
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'غير مصرح لك بعرض رمز القفل.'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-5xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-4">
        {/* Top Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-start justify-between gap-4 bg-slate-50/70 dark:bg-slate-950/50">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
              <span className="font-mono-code font-bold text-slate-900 dark:text-white text-sm">
                {ticket.ticket_code}
              </span>
              <span aria-hidden="true">·</span>
              <span className={`font-bold ${STATUS_TEXT_COLORS[ticket.status]}`}>
                {STATUS_LABELS[ticket.status]}
              </span>
              <span aria-hidden="true">·</span>
              <span>{DEVICE_TYPE_LABELS[ticket.device_type]}</span>
              <span aria-hidden="true">·</span>
              <span>{formatDateAR(ticket.created_at)}</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {ticket.brand} {ticket.model}
            </h2>
            <div className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              {ticket.customer_name} ·{' '}
              <span className="font-mono-code text-xs">
                {ticket.customer_phone}
              </span>
              {ticket.serial_or_imei && (
                <>
                  {' '}
                  · IMEI:{' '}
                  <span className="font-mono-code text-xs">
                    {ticket.serial_or_imei}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => onOpenPrint(ticket, 'claim')}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>تذكرة</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenPrint(ticket, 'label')}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Tag className="w-3.5 h-3.5" />
              <span>ملصق</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenPrint(ticket, 'invoice')}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>فاتورة</span>
            </button>
            <a
              href={buildWhatsAppUrl(ticket.customer_phone, waMessage)}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>واتساب</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 max-h-[80vh] overflow-y-auto custom-scroll">
          {/* Main Column */}
          <div className="lg:col-span-7 space-y-6">
            {/* Issue & Physical Condition */}
            <div className="space-y-2 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                العطل المبلّغ عنه
              </div>
              <p className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed">
                {ticket.reported_issue}
              </p>
              {ticket.physical_condition.length > 0 && (
                <div className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                  الحالة الظاهرية:{' '}
                  <span className="text-amber-700 dark:text-amber-400 font-medium">
                    {ticket.physical_condition.join(' · ')}
                  </span>
                </div>
              )}
              {canRevealPasscode && (
                <div className="pt-2 flex items-center gap-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    رمز قفل الجهاز:
                  </span>
                  <span className="font-mono-code text-xs font-bold text-slate-800 dark:text-slate-200">
                    {revealedPasscode !== null ? revealedPasscode : '••••••'}
                  </span>
                  <button
                    type="button"
                    onClick={handleTogglePasscode}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    {revealedPasscode !== null ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>إخفاء</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>إظهار الرمز</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Spare Parts Calculator */}
            <div className="space-y-3 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  قطع الغيار المستخدمة
                </h3>
                <span className="text-xs text-slate-500 tabular-nums">
                  {ticketParts.length} قطعة
                </span>
              </div>

              {canModifyParts && (
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={selectedPartId}
                    onChange={(e) => setSelectedPartId(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm text-slate-900 dark:text-white"
                  >
                    <option value="">اختر قطعة من المخزون...</option>
                    {inventory.map((p) => (
                      <option
                        key={p.id}
                        value={p.id}
                        disabled={p.stock_qty <= 0}
                      >
                        {p.name} — {formatYER(p.sell_price)} (متوفر: {p.stock_qty})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={partQty}
                    onChange={(e) => setPartQty(e.target.value)}
                    className="w-20 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-center tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={handleAddPart}
                    className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة</span>
                  </button>
                </div>
              )}

              {ticketParts.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  لم يتم إضافة قطع غيار لهذه التذكرة بعد.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-right">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-2 font-semibold">القطعة</th>
                        <th className="py-2 font-semibold text-center">الكمية</th>
                        <th className="py-2 font-semibold">سعر البيع</th>
                        {isAdmin && (
                          <th className="py-2 font-semibold">التكلفة</th>
                        )}
                        <th className="py-2 font-semibold">الإجمالي</th>
                        {canModifyParts && <th className="py-2 w-8"></th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {ticketParts.map((tp) => (
                        <tr key={tp.id}>
                          <td className="py-2.5 font-medium text-slate-800 dark:text-slate-200">
                            {tp.part_name}
                          </td>
                          <td className="py-2.5 text-center tabular-nums">
                            {tp.qty}
                          </td>
                          <td className="py-2.5 tabular-nums">
                            {formatYER(tp.unit_sell_snapshot)}
                          </td>
                          {isAdmin && (
                            <td className="py-2.5 tabular-nums text-slate-500">
                              {formatYER(tp.unit_cost_snapshot ?? 0)}
                            </td>
                          )}
                          <td className="py-2.5 tabular-nums font-semibold">
                            {formatYER(tp.line_total)}
                          </td>
                          {canModifyParts && (
                            <td className="py-2.5 text-left">
                              <button
                                type="button"
                                onClick={() => handleRemovePart(tp.id)}
                                className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                                title="إزالة وإرجاع للمخزون"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Diagnosis & Pricing Form */}
            <form onSubmit={handleSaveDetails} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  ملاحظات الفحص والتشخيص
                </label>
                <textarea
                  rows={2}
                  disabled={isClosed && !isAdmin}
                  value={diagnosisNotes}
                  onChange={(e) => setDiagnosisNotes(e.target.value)}
                  placeholder="نتيجة الفحص والأعمال المنفذة..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm disabled:opacity-60"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    أجرة الصيانة
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={isClosed && !isAdmin}
                    value={laborCost}
                    onChange={(e) => setLaborCost(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm tabular-nums disabled:opacity-60"
                  />
                </div>
                {!isTech && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        رسوم الفحص
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={isClosed && !isAdmin}
                        value={diagnosticFee}
                        onChange={(e) => setDiagnosticFee(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm tabular-nums disabled:opacity-60"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        الخصم
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={isClosed && !isAdmin}
                        value={discountAmount}
                        onChange={(e) => setDiscountAmount(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm tabular-nums disabled:opacity-60"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        العربون المدفوع
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={isClosed && !isAdmin}
                        value={depositPaid}
                        onChange={(e) => setDepositPaid(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm tabular-nums disabled:opacity-60"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        الضمان (أيام)
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={isClosed && !isAdmin}
                        value={warrantyDays}
                        onChange={(e) => setWarrantyDays(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm tabular-nums disabled:opacity-60"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        الفني المكلّف
                      </label>
                      <select
                        disabled={isClosed && !isAdmin}
                        value={assignedTechId}
                        onChange={(e) => setAssignedTechId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm disabled:opacity-60"
                      >
                        <option value="">غير مسند</option>
                        {technicians.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.full_name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
              </div>

              {(!isClosed || isAdmin) && (
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    حفظ التعديلات والحساب
                  </button>
                </div>
              )}
            </form>
          </div>

          {/* Side Summary & Timeline Column */}
          <div className="lg:col-span-5 space-y-6">
            {/* Totals Summary */}
            <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5 text-sm">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-2">
                ملخص الحساب
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">
                  إجمالي القطع
                </span>
                <span className="tabular-nums font-semibold">
                  {formatYER(ticket.parts_total)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">
                  أجرة الصيانة
                </span>
                <span className="tabular-nums font-semibold">
                  {formatYER(ticket.labor_cost)}
                </span>
              </div>
              {ticket.diagnostic_fee > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">
                    رسوم الفحص
                  </span>
                  <span className="tabular-nums font-semibold">
                    {formatYER(ticket.diagnostic_fee)}
                  </span>
                </div>
              )}
              {ticket.discount_amount > 0 && (
                <div className="flex justify-between text-rose-600 dark:text-rose-400">
                  <span>الخصم</span>
                  <span className="tabular-nums font-semibold">
                    - {formatYER(ticket.discount_amount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 font-bold text-base">
                <span>الإجمالي النهائي</span>
                <div className="text-left">
                  <div className="tabular-nums">
                    {formatYER(ticket.total_cost)}
                  </div>
                  {settings.exchange_rate > 0 && (
                    <div className="text-xs font-mono-code font-normal text-slate-500">
                      {formatUSDFromYER(
                        ticket.total_cost,
                        settings.exchange_rate
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                <span>العربون المدفوع</span>
                <span className="tabular-nums font-semibold">
                  - {formatYER(ticket.deposit_paid)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-dashed border-slate-300 dark:border-slate-700 font-bold text-amber-700 dark:text-amber-400 text-base">
                <span>المتبقي عند التسليم</span>
                <div className="text-left">
                  <div className="tabular-nums">{formatYER(remaining)}</div>
                  {settings.exchange_rate > 0 && (
                    <div className="text-xs font-mono-code font-normal text-slate-500">
                      {formatUSDFromYER(remaining, settings.exchange_rate)}
                    </div>
                  )}
                </div>
              </div>

              {/* Net Profit — strictly Admin only */}
              {isAdmin && profitCalc !== null && (
                <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-teal-800 dark:text-teal-300 font-bold">
                  <span>صافي الربح (للمدير فقط)</span>
                  <span className="tabular-nums">{formatYER(profitCalc)}</span>
                </div>
              )}

              {ticket.warranty_until && (
                <div className="flex items-center gap-2 pt-2 text-xs text-teal-700 dark:text-teal-400 font-semibold">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>
                    الضمان سارٍ حتى {formatDateAR(ticket.warranty_until)}
                  </span>
                </div>
              )}
            </div>

            {/* Quick Status Actions */}
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                تغيير سريع للحالة
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(isTech ? KANBAN_STATUSES : ALL_STATUSES).map((st) => {
                  const active = ticket.status === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      disabled={active}
                      onClick={() => handleStatusChange(st)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:cursor-default ${
                        active
                          ? 'bg-teal-700 border-teal-700 text-white'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-teal-500'
                      }`}
                    >
                      {st === 'cancelled' ? 'ملغي' : STATUS_LABELS[st]}
                    </button>
                  );
                })}
              </div>

              {!isTech && !isClosed && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      handleStatusChange(
                        'delivered',
                        `تم تسليم الجهاز للعميل وتفعيل الضمان (${ticket.warranty_days} يوماً)`
                      )
                    }
                    className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تسليم وتفعيل الضمان</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleStatusChange(
                        'cancelled',
                        'تعذر إصلاح الجهاز وتم إرجاع القطع للمخزون'
                      )
                    }
                    className="py-2.5 px-3 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Ban className="w-4 h-4" />
                    <span>إلغاء التذكرة</span>
                  </button>
                </div>
              )}
            </div>

            {/* Status Timeline & Add Note */}
            <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                سجل الملاحظات والحالات
              </div>

              <form onSubmit={handleAddNote} className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="أضف ملاحظة سريعة..."
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={noteIsPublic}
                    onChange={(e) => setNoteIsPublic(e.target.checked)}
                    className="accent-teal-700"
                  />
                  <span>ملاحظة مرئية للعميل في صفحة التتبع</span>
                </label>
              </form>

              <div className="space-y-2.5 max-h-56 overflow-y-auto custom-scroll pr-1">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="pb-2.5 border-b border-slate-100 dark:border-slate-800/70 last:border-b-0 text-xs space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {STATUS_LABELS[log.status]} ·{' '}
                        <span
                          className={
                            log.is_public
                              ? 'text-emerald-700 dark:text-emerald-400 font-normal'
                              : 'text-amber-700 dark:text-amber-400 font-normal'
                          }
                        >
                          {log.is_public ? 'عام' : 'داخلي'}
                        </span>
                      </span>
                      <span className="text-[11px] text-slate-400 whitespace-nowrap tabular-nums">
                        {formatDateTimeAR(log.created_at)}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">
                      {log.note}
                    </p>
                    <div className="text-[11px] text-slate-400">
                      بواسطة: {log.changed_by_name}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
