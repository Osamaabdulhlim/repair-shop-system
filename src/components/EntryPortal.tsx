import React, { useEffect, useState } from 'react';
import {
  Search,
  Lock,
  Moon,
  Sun,
  Smartphone,
  Laptop,
  Tablet,
  Check,
  AlertTriangle,
  MessageCircle,
  Delete,
  ShieldCheck,
  ArrowLeft,
  Info,
  Wrench,
} from 'lucide-react';
import { repairRepository } from '../services/repairRepository';
import {
  DEVICE_TYPE_LABELS,
  PublicTicketView,
  PublicUser,
  ROLE_LABELS,
  STATUS_LABELS,
  TicketStatus,
  buildWhatsAppUrl,
  formatDateAR,
  formatDateTimeAR,
  formatUSDFromYER,
  formatYER,
} from '../types/repair';

interface EntryPortalProps {
  initialTrackCode: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLoginSuccess: (user: PublicUser) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const TRACK_STEPS: Array<{ status: TicketStatus; label: string }> = [
  { status: 'received', label: 'استلام' },
  { status: 'diagnosing', label: 'فحص' },
  { status: 'waiting_part', label: 'انتظار قطعة' },
  { status: 'ready', label: 'جاهز' },
  { status: 'delivered', label: 'تم التسليم' },
];

export function EntryPortal({
  initialTrackCode,
  theme,
  onToggleTheme,
  onLoginSuccess,
  onNotify,
}: EntryPortalProps) {
  const shopInfo = repairRepository.getShopPublicInfo();
  const loginUsers = repairRepository.getLoginUsers();

  const [mode, setMode] = useState<'track' | 'staff'>(
    initialTrackCode ? 'track' : 'track'
  );

  // Public tracking state
  const [ticketCode, setTicketCode] = useState(initialTrackCode);
  const [last4Phone, setLast4Phone] = useState('');
  const [trackError, setTrackError] = useState('');
  const [trackedTicket, setTrackedTicket] = useState<PublicTicketView | null>(null);

  // Staff login state
  const [selectedUserId, setSelectedUserId] = useState<string>(
    loginUsers[0]?.id ?? ''
  );
  const [pin, setPin] = useState('');
  const [loginError, setLoginError] = useState('');

  useEffect(() => {
    if (initialTrackCode) {
      setTicketCode(initialTrackCode);
      setMode('track');
    }
  }, [initialTrackCode]);

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError('');
    try {
      const result = repairRepository.lookupPublicTicket(ticketCode, last4Phone);
      setTrackedTicket(result);
    } catch (err) {
      setTrackedTicket(null);
      setTrackError(
        err instanceof Error ? err.message : 'تعذر التحقق من بيانات التذكرة.'
      );
    }
  };

  const handleFillDemoTicket = () => {
    setTicketCode('RP-2026-0004');
    setLast4Phone('5520');
    setTrackError('');
    try {
      const result = repairRepository.lookupPublicTicket('RP-2026-0004', '5520');
      setTrackedTicket(result);
    } catch {
      // If user deleted/reset demo ticket, just keep prefilled inputs
    }
  };

  const handlePinDigit = (digit: string) => {
    setLoginError('');
    if (pin.length < 6) {
      setPin((prev) => prev + digit);
    }
  };

  const handlePinBackspace = () => {
    setLoginError('');
    setPin((prev) => prev.slice(0, -1));
  };

  const handlePinClear = () => {
    setLoginError('');
    setPin('');
  };

  const handleStaffLogin = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoginError('');
    try {
      const user = repairRepository.authenticateWithPin(selectedUserId, pin);
      onNotify('success', `مرحباً ${user.full_name}`);
      onLoginSuccess(user);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'رمز الدخول (PIN) غير صحيح.';
      setLoginError(msg);
      setPin('');
    }
  };

  const activeStepIndex = trackedTicket
    ? TRACK_STEPS.findIndex((s) => s.status === trackedTicket.status)
    : -1;

  const DeviceIcon =
    trackedTicket?.device_type === 'laptop'
      ? Laptop
      : trackedTicket?.device_type === 'tablet'
        ? Tablet
        : Smartphone;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Bar Contract: Brand wordmark — Mode nav links — Theme action */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Wrench className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0" />
            <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap truncate">
              {shopInfo.shop_name}
            </span>
          </div>

          <nav className="hidden sm:flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setMode('track')}
              className={`py-1 whitespace-nowrap shrink-0 cursor-pointer border-b-2 transition-colors ${
                mode === 'track'
                  ? 'border-teal-700 text-teal-800 dark:border-teal-400 dark:text-teal-300 font-semibold'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              تتبع جهازك
            </button>
            <button
              type="button"
              onClick={() => setMode('staff')}
              className={`py-1 whitespace-nowrap shrink-0 cursor-pointer border-b-2 transition-colors ${
                mode === 'staff'
                  ? 'border-teal-700 text-teal-800 dark:border-teal-400 dark:text-teal-300 font-semibold'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              دخول الموظفين
            </button>
          </nav>

          <button
            type="button"
            onClick={onToggleTheme}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            aria-label={theme === 'dark' ? 'التبديل للوضع الفاتح' : 'التبديل للوضع الداكن'}
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-600" />
            )}
            <span className="hidden sm:inline">
              {theme === 'dark' ? 'فاتح' : 'داكن'}
            </span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {/* Mobile mode switch */}
        <div className="sm:hidden flex items-center gap-1 p-1 mb-6 rounded-xl bg-slate-200/70 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setMode('track')}
            className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'track'
                ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            تتبع جهازك
          </button>
          <button
            type="button"
            onClick={() => setMode('staff')}
            className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'staff'
                ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            دخول الموظفين
          </button>
        </div>

        {mode === 'track' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Search Form Column */}
            <div className="lg:col-span-5">
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white leading-snug mb-3">
                تابع حالة صيانة جهازك مباشرة
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
                أدخل رقم التذكرة الموجود على الإيصال أو عبر مسح رمز QR مع آخر 4 أرقام من رقم جوالك لعرض حالة الإصلاح والتكلفة المتبقية.
              </p>

              <form
                onSubmit={handleTrackSubmit}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
              >
                <div>
                  <label
                    htmlFor="track-ticket-code"
                    className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                  >
                    رقم التذكرة
                  </label>
                  <input
                    id="track-ticket-code"
                    type="text"
                    value={ticketCode}
                    onChange={(e) => setTicketCode(e.target.value)}
                    placeholder="RP-2026-0004"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono-code text-base focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
                    autoComplete="off"
                  />
                </div>

                <div>
                  <label
                    htmlFor="track-last4"
                    className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                  >
                    آخر 4 أرقام من رقم الجوال
                  </label>
                  <input
                    id="track-last4"
                    type="tel"
                    inputMode="numeric"
                    maxLength={4}
                    value={last4Phone}
                    onChange={(e) =>
                      setLast4Phone(e.target.value.replace(/[^\d]/g, '').slice(0, 4))
                    }
                    placeholder="5520"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono-code text-base tracking-widest focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
                    autoComplete="off"
                  />
                </div>

                {trackError && (
                  <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm">
                    <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>{trackError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-3 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  <span>عرض حالة الجهاز</span>
                </button>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    تذكرة تجريبية:{' '}
                    <span className="font-mono-code text-slate-700 dark:text-slate-300">
                      RP-2026-0004
                    </span>{' '}
                    · آخر 4 أرقام:{' '}
                    <span className="font-mono-code text-slate-700 dark:text-slate-300">
                      5520
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={handleFillDemoTicket}
                    className="text-teal-700 dark:text-teal-400 font-semibold hover:underline cursor-pointer whitespace-nowrap"
                  >
                    تجربة فورية
                  </button>
                </div>
              </form>

              <div className="mt-4 flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed px-1">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" />
                <span>
                  تعمل ميزة التتبع حالياً على التخزين المحلي لهذا المتصفح — لفتح العميل رابط التتبع من جواله الشخصي يلزم ربط Supabase.
                </span>
              </div>
            </div>

            {/* Result Column */}
            <div className="lg:col-span-7">
              {trackedTicket ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-7">
                  {/* Result Header */}
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                        <span className="font-mono-code font-semibold text-slate-700 dark:text-slate-300">
                          {trackedTicket.ticket_code}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{DEVICE_TYPE_LABELS[trackedTicket.device_type]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDateAR(trackedTicket.created_at)}</span>
                      </div>
                      <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
                        <DeviceIcon className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0" />
                        <span>
                          {trackedTicket.brand} {trackedTicket.model}
                        </span>
                      </h2>
                      <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
                        العطل المبلّغ: {trackedTicket.reported_issue}
                      </p>
                    </div>

                    <div className="text-left">
                      <div className="text-xs text-slate-500 dark:text-slate-400 mb-0.5">
                        الحالة الحالية
                      </div>
                      <div
                        className={`text-base font-bold ${
                          trackedTicket.status === 'ready' ||
                          trackedTicket.status === 'delivered'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : trackedTicket.status === 'waiting_part'
                              ? 'text-amber-700 dark:text-amber-400'
                              : trackedTicket.status === 'cancelled'
                                ? 'text-rose-700 dark:text-rose-400'
                                : 'text-teal-800 dark:text-teal-300'
                        }`}
                      >
                        {STATUS_LABELS[trackedTicket.status]}
                      </div>
                    </div>
                  </div>

                  {/* Visual Stepper */}
                  {trackedTicket.status === 'cancelled' ? (
                    <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm">
                      تعذر إتمام إصلاح هذا الجهاز أو تم إلغاء الطلب. يرجى التواصل مع المركز لاستلام جهازك ومعرفة التفاصيل.
                    </div>
                  ) : (
                    <div>
                      <div className="grid grid-cols-5 gap-2">
                        {TRACK_STEPS.map((step, idx) => {
                          const completed = idx < activeStepIndex;
                          const current = idx === activeStepIndex;
                          return (
                            <div
                              key={step.status}
                              className="flex flex-col items-center text-center gap-2"
                            >
                              <div
                                className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-xs font-bold border transition-colors ${
                                  completed
                                    ? 'bg-teal-700 border-teal-700 text-white dark:bg-teal-600 dark:border-teal-600'
                                    : current
                                      ? step.status === 'ready'
                                        ? 'bg-emerald-600 border-emerald-600 text-white'
                                        : step.status === 'waiting_part'
                                          ? 'bg-amber-500 border-amber-500 text-white'
                                          : 'bg-teal-700 border-teal-700 text-white dark:bg-teal-500 dark:border-teal-500'
                                      : 'bg-slate-100 border-slate-300 text-slate-400 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-500'
                                }`}
                              >
                                {completed ? (
                                  <Check className="w-4 h-4" />
                                ) : (
                                  <span className="tabular-nums">{idx + 1}</span>
                                )}
                              </div>
                              <span
                                className={`text-[11px] sm:text-xs leading-tight ${
                                  current
                                    ? 'font-bold text-slate-900 dark:text-white'
                                    : completed
                                      ? 'font-medium text-teal-800 dark:text-teal-300'
                                      : 'text-slate-500 dark:text-slate-500'
                                }`}
                              >
                                {step.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Financial summary */}
                  <div className="pt-5 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-4">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                        إجمالي التكلفة
                      </div>
                      <div className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                        {formatYER(trackedTicket.total_cost)}
                      </div>
                      {trackedTicket.exchange_rate > 0 && (
                        <div className="text-xs text-slate-500 font-mono-code">
                          {formatUSDFromYER(
                            trackedTicket.total_cost,
                            trackedTicket.exchange_rate
                          )}
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                        العربون المدفوع
                      </div>
                      <div className="text-base sm:text-lg font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {formatYER(trackedTicket.deposit_paid)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                        المتبقي عند التسليم
                      </div>
                      <div className="text-base sm:text-lg font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                        {formatYER(trackedTicket.remaining_balance)}
                      </div>
                      {trackedTicket.exchange_rate > 0 && (
                        <div className="text-xs text-slate-500 font-mono-code">
                          {formatUSDFromYER(
                            trackedTicket.remaining_balance,
                            trackedTicket.exchange_rate
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Warranty expiry when delivered */}
                  {trackedTicket.status === 'delivered' &&
                    trackedTicket.warranty_until && (
                      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2.5 text-sm text-teal-800 dark:text-teal-300">
                        <ShieldCheck className="w-5 h-5 shrink-0" />
                        <span>
                          الضمان سارٍ حتى تاريخ{' '}
                          <strong className="font-bold">
                            {formatDateAR(trackedTicket.warranty_until)}
                          </strong>{' '}
                          ({trackedTicket.warranty_days} يوماً)
                        </span>
                      </div>
                    )}

                  {/* Public status timeline */}
                  <div className="pt-5 border-t border-slate-200 dark:border-slate-800">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
                      سجل التحديثات
                    </h3>
                    {trackedTicket.public_logs.length === 0 ? (
                      <p className="text-sm text-slate-500">
                        لا توجد تحديثات إضافية حالياً.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {trackedTicket.public_logs.map((log) => (
                          <div
                            key={log.id}
                            className="flex flex-col sm:flex-row sm:items-start justify-between gap-1 pb-3 border-b border-slate-100 dark:border-slate-800/70 last:border-b-0 last:pb-0"
                          >
                            <div className="space-y-0.5">
                              <div className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                                {STATUS_LABELS[log.status]}
                              </div>
                              <p className="text-sm text-slate-700 dark:text-slate-300">
                                {log.note}
                              </p>
                            </div>
                            <span className="text-xs text-slate-500 whitespace-nowrap tabular-nums">
                              {formatDateTimeAR(log.created_at)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Direct WhatsApp Contact */}
                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {trackedTicket.shop_name} ·{' '}
                      <span className="font-mono-code">
                        {trackedTicket.shop_phone}
                      </span>
                    </div>
                    <a
                      href={buildWhatsAppUrl(
                        trackedTicket.shop_phone,
                        `مرحباً، أستفسر عن تذكرة الصيانة رقم ${trackedTicket.ticket_code} (${trackedTicket.brand} ${trackedTicket.model}).`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>تواصل عبر واتساب</span>
                    </a>
                  </div>
                </div>
              ) : (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 sm:p-12 flex flex-col items-start justify-center min-h-[340px]">
                  <div className="text-xs font-semibold text-teal-700 dark:text-teal-400 mb-3">
                    بوابة الاستعلام الآمنة للعملاء
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                    ستظهر تفاصيل جهازك هنا فور التحقق
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md mb-6">
                    لضمان خصوصية بيانات العملاء، نطلب مطابقة رقم التذكرة مع آخر 4 أرقام من رقم الجوال المسجل. تعرض هذه الصفحة حالة الإصلاح والمبالغ والضمان فقط دون أي بيانات شخصية أو ملاحظات فنية داخلية.
                  </p>
                  <button
                    type="button"
                    onClick={() => setMode('staff')}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 transition-colors cursor-pointer"
                  >
                    <span>هل أنت أحد موظفي المركز؟ انتقل لدخول الموظفين</span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Staff PIN Login View */
          <div className="max-w-3xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
              {/* Staff Selector */}
              <div className="md:col-span-6 space-y-5">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
                    دخول الموظفين
                  </h1>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    اختر حسابك ثم أدخل رمز الدخول المكون من 4 أرقام للوصول إلى لوحة العمل حسب صلاحياتك.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {loginUsers.map((user) => {
                    const selected = user.id === selectedUserId;
                    return (
                      <button
                        key={user.id}
                        type="button"
                        onClick={() => {
                          setSelectedUserId(user.id);
                          setPin('');
                          setLoginError('');
                        }}
                        className={`w-full text-right p-4 rounded-xl border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          selected
                            ? 'bg-teal-50 border-teal-600 dark:bg-teal-950/40 dark:border-teal-500'
                            : 'bg-white border-slate-200 hover:border-slate-300 dark:bg-slate-900 dark:border-slate-800 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                            {user.full_name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {ROLE_LABELS[user.role]}
                          </div>
                        </div>
                        <Lock
                          className={`w-4 h-4 shrink-0 ${
                            selected
                              ? 'text-teal-700 dark:text-teal-400'
                              : 'text-slate-400'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-3 border-t border-slate-200 dark:border-slate-800">
                  <div className="font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    رموز الدخول التجريبية:
                  </div>
                  <div className="space-y-1">
                    <div>
                      مدير المحل: <span className="font-mono-code font-semibold">1234</span>
                    </div>
                    <div>
                      موظف الاستقبال: <span className="font-mono-code font-semibold">2222</span>
                    </div>
                    <div>
                      فني صيانة: <span className="font-mono-code font-semibold">3333</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Numeric Keypad */}
              <div className="md:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
                <form onSubmit={handleStaffLogin} className="space-y-5">
                  <div>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 text-center mb-3">
                      أدخل رمز PIN
                    </div>
                    <div className="h-14 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-center gap-3">
                      {[0, 1, 2, 3].map((idx) => (
                        <div
                          key={idx}
                          className={`w-3.5 h-3.5 rounded-full border transition-colors ${
                            pin.length > idx
                              ? 'bg-teal-700 border-teal-700 dark:bg-teal-400 dark:border-teal-400'
                              : 'bg-transparent border-slate-300 dark:border-slate-600'
                          }`}
                        />
                      ))}
                      {pin.length > 4 &&
                        Array.from({ length: pin.length - 4 }).map((_, i) => (
                          <div
                            key={`extra-${i}`}
                            className="w-3.5 h-3.5 rounded-full bg-teal-700 dark:bg-teal-400"
                          />
                        ))}
                    </div>
                  </div>

                  {loginError && (
                    <div className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-2 text-center">
                      {loginError}
                    </div>
                  )}

                  {/* Keypad Grid (dir=ltr so 1 2 3 reads naturally) */}
                  <div className="grid grid-cols-3 gap-2.5" dir="ltr">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => handlePinDigit(d)}
                        className="h-14 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 active:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xl font-bold text-slate-900 dark:text-white tabular-nums transition-colors cursor-pointer"
                      >
                        {d}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={handlePinClear}
                      className="h-14 rounded-xl border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                    >
                      مسح
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePinDigit('0')}
                      className="h-14 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 active:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xl font-bold text-slate-900 dark:text-white tabular-nums transition-colors cursor-pointer"
                    >
                      0
                    </button>
                    <button
                      type="button"
                      onClick={handlePinBackspace}
                      className="h-14 rounded-xl border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                      aria-label="حذف رقم"
                    >
                      <Delete className="w-5 h-5" />
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={pin.length < 4}
                    className="w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 dark:disabled:bg-slate-700 dark:bg-teal-600 dark:hover:bg-teal-500 text-white font-semibold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    تسجيل الدخول
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-4 px-4 text-center text-xs text-slate-500 dark:text-slate-500">
        {shopInfo.address} · هاتف:{' '}
        <span className="font-mono-code">{shopInfo.phone}</span>
      </footer>
    </div>
  );
}
