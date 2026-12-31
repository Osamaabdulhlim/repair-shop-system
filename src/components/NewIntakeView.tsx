import React, { useState } from 'react';
import {
  Smartphone,
  Laptop,
  Tablet,
  Eye,
  EyeOff,
  CheckCircle2,
  Printer,
  Tag,
  MessageCircle,
  Plus,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { repairRepository } from '../services/repairRepository';
import {
  DEVICE_TYPE_LABELS,
  DeviceType,
  PHYSICAL_CONDITIONS,
  PhysicalCondition,
  PrintDocumentType,
  PublicUser,
  RepairTicket,
  ShopSettings,
  buildWhatsAppUrl,
  formatYER,
  getTicketTrackingUrl,
} from '../types/repair';

interface NewIntakeViewProps {
  currentUser: PublicUser;
  technicians: PublicUser[];
  settings: ShopSettings;
  onTicketCreated: (ticket: RepairTicket) => void;
  onOpenPrint: (ticket: RepairTicket, docType: PrintDocumentType) => void;
  onOpenTicket: (ticketId: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function NewIntakeView({
  currentUser,
  technicians,
  settings,
  onTicketCreated,
  onOpenPrint,
  onOpenTicket,
  onNotify,
}: NewIntakeViewProps) {
  const [deviceType, setDeviceType] = useState<DeviceType>('phone');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [serialOrImei, setSerialOrImei] = useState('');
  const [passcodeNote, setPasscodeNote] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [conditions, setConditions] = useState<PhysicalCondition[]>([]);
  const [reportedIssue, setReportedIssue] = useState('');
  const [assignedTechId, setAssignedTechId] = useState<string>(
    technicians.find((t) => t.role === 'technician')?.id ??
      technicians[0]?.id ??
      ''
  );
  const [depositPaid, setDepositPaid] = useState('');
  const [warrantyDays, setWarrantyDays] = useState(
    String(settings.default_warranty_days)
  );
  const [createdTicket, setCreatedTicket] = useState<RepairTicket | null>(null);

  const toggleCondition = (cond: PhysicalCondition) => {
    setConditions((prev) =>
      prev.includes(cond) ? prev.filter((c) => c !== cond) : [...prev, cond]
    );
  };

  const resetForm = () => {
    setDeviceType('phone');
    setCustomerName('');
    setCustomerPhone('');
    setBrand('');
    setModel('');
    setSerialOrImei('');
    setPasscodeNote('');
    setShowPasscode(false);
    setConditions([]);
    setReportedIssue('');
    setDepositPaid('');
    setWarrantyDays(String(settings.default_warranty_days));
    setCreatedTicket(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const ticket = repairRepository.createTicket(currentUser, {
        customer_name: customerName,
        customer_phone: customerPhone,
        device_type: deviceType,
        brand,
        model,
        serial_or_imei: serialOrImei,
        passcode_note: passcodeNote,
        physical_condition: conditions,
        reported_issue: reportedIssue,
        assigned_tech_id: assignedTechId || null,
        deposit_paid: Number(depositPaid) || 0,
        warranty_days:
          warrantyDays !== '' ? Number(warrantyDays) : settings.default_warranty_days,
      });
      setCreatedTicket(ticket);
      onTicketCreated(ticket);
      onNotify('success', `تم إنشاء التذكرة ${ticket.ticket_code} بنجاح.`);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذر حفظ تذكرة الاستلام.'
      );
    }
  };

  if (createdTicket) {
    const trackingUrl = getTicketTrackingUrl(createdTicket.ticket_code);
    const waMessage = `مرحباً ${createdTicket.customer_name}، تم استلام جهازك (${createdTicket.brand} ${createdTicket.model}) لدى ${settings.shop_name}.\nرقم التذكرة: ${createdTicket.ticket_code}\nالعربون المدفوع: ${formatYER(createdTicket.deposit_paid)}\nلتتبع حالة جهازك استخدم آخر 4 أرقام من جوالك عبر الرابط:\n${trackingUrl}`;

    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                تم تسجيل استلام الجهاز بنجاح
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                يمكنك الآن طباعة تذكرة الاستلام أو ملصق الجهاز أو إرسال رقم التذكرة للعميل عبر واتساب.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6 p-5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="bg-white p-3 rounded-xl border border-slate-200 shrink-0">
              <QRCodeSVG
                value={trackingUrl}
                size={132}
                bgColor="#FFFFFF"
                fgColor="#0F172A"
                level="M"
              />
            </div>
            <div className="flex-1 text-center sm:text-right space-y-1.5 min-w-0">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                رقم التذكرة
              </div>
              <div className="font-mono-code text-2xl font-bold text-teal-800 dark:text-teal-300">
                {createdTicket.ticket_code}
              </div>
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {createdTicket.customer_name} ·{' '}
                <span className="font-mono-code text-xs">
                  {createdTicket.customer_phone}
                </span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {DEVICE_TYPE_LABELS[createdTicket.device_type]} ·{' '}
                {createdTicket.brand} {createdTicket.model} · العربون:{' '}
                <span className="tabular-nums font-semibold">
                  {formatYER(createdTicket.deposit_paid)}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => onOpenPrint(createdTicket, 'claim')}
              className="py-2.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>تذكرة العميل</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenPrint(createdTicket, 'label')}
              className="py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Tag className="w-4 h-4" />
              <span>ملصق الجهاز</span>
            </button>
            <a
              href={buildWhatsAppUrl(createdTicket.customer_phone, waMessage)}
              target="_blank"
              rel="noopener noreferrer"
              className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>إرسال واتساب</span>
            </a>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onOpenTicket(createdTicket.id)}
              className="text-sm font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
            >
              فتح تفاصيل التذكرة
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>استلام جهاز آخر</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          استلام جهاز جديد
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          سجّل بيانات العميل والجهاز وحالته الظاهرية لتوليد رقم التذكرة ورمز QR فوراً.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6"
      >
        {/* Device Type Toggle */}
        <div>
          <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2.5">
            نوع الجهاز
          </label>
          <div className="grid grid-cols-3 gap-2.5 sm:max-w-md">
            {(
              [
                { value: 'phone', label: 'جوال', icon: Smartphone },
                { value: 'laptop', label: 'لابتوب', icon: Laptop },
                { value: 'tablet', label: 'تابلت', icon: Tablet },
              ] as const
            ).map(({ value, label, icon: Icon }) => {
              const active = deviceType === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setDeviceType(value)}
                  className={`py-2.5 px-3 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-teal-50 border-teal-600 text-teal-800 dark:bg-teal-950/50 dark:border-teal-500 dark:text-teal-300'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Customer Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label
              htmlFor="intake-customer-name"
              className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              اسم العميل <span className="text-rose-600">*</span>
            </label>
            <input
              id="intake-customer-name"
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="مثال: علي صالح المقطري"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
            />
          </div>
          <div>
            <label
              htmlFor="intake-customer-phone"
              className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              رقم الجوال <span className="text-rose-600">*</span>
            </label>
            <input
              id="intake-customer-phone"
              type="tel"
              required
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="77xxxxxxx"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono-code text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
            />
          </div>
        </div>

        {/* Device Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label
              htmlFor="intake-brand"
              className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              الشركة المصنعة <span className="text-rose-600">*</span>
            </label>
            <input
              id="intake-brand"
              type="text"
              required
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="Apple / Samsung / Dell"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
            />
          </div>
          <div>
            <label
              htmlFor="intake-model"
              className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              الموديل <span className="text-rose-600">*</span>
            </label>
            <input
              id="intake-model"
              type="text"
              required
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="iPhone 14 Pro / A54"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
            />
          </div>
          <div>
            <label
              htmlFor="intake-imei"
              className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              IMEI / الرقم التسلسلي
            </label>
            <input
              id="intake-imei"
              type="text"
              value={serialOrImei}
              onChange={(e) => setSerialOrImei(e.target.value)}
              placeholder="اختياري"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono-code text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
            />
          </div>
          <div>
            <label
              htmlFor="intake-passcode"
              className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              رمز قفل الجهاز
            </label>
            <div className="relative">
              <input
                id="intake-passcode"
                type={showPasscode ? 'text' : 'password'}
                value={passcodeNote}
                onChange={(e) => setPasscodeNote(e.target.value)}
                placeholder="مخفي تلقائياً"
                className="w-full px-3.5 pl-10 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowPasscode((prev) => !prev)}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label={showPasscode ? 'إخفاء رمز القفل' : 'إظهار رمز القفل'}
              >
                {showPasscode ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Physical Condition Chips */}
        <div>
          <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2.5">
            الحالة الظاهرية عند الاستلام
          </label>
          <div className="flex flex-wrap gap-2">
            {PHYSICAL_CONDITIONS.map((cond) => {
              const checked = conditions.includes(cond);
              return (
                <button
                  key={cond}
                  type="button"
                  onClick={() => toggleCondition(cond)}
                  className={`px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    checked
                      ? 'bg-amber-50 border-amber-500 text-amber-800 dark:bg-amber-950/50 dark:border-amber-500 dark:text-amber-300'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 dark:bg-slate-950 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  {checked ? `✓ ${cond}` : cond}
                </button>
              );
            })}
          </div>
        </div>

        {/* Reported Issue */}
        <div>
          <label
            htmlFor="intake-issue"
            className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
          >
            وصف العطل المبلّغ عنه <span className="text-rose-600">*</span>
          </label>
          <textarea
            id="intake-issue"
            required
            rows={3}
            value={reportedIssue}
            onChange={(e) => setReportedIssue(e.target.value)}
            placeholder="اشرح المشكلة كما ذكرها العميل..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
          />
        </div>

        {/* Assignment, Deposit, Warranty */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label
              htmlFor="intake-tech"
              className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              إسناد إلى الفني
            </label>
            <select
              id="intake-tech"
              value={assignedTechId}
              onChange={(e) => setAssignedTechId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
            >
              <option value="">غير مسند حالياً</option>
              {technicians.map((tech) => (
                <option key={tech.id} value={tech.id}>
                  {tech.full_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="intake-deposit"
              className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              العربون المدفوع ({settings.base_currency})
            </label>
            <input
              id="intake-deposit"
              type="number"
              min={0}
              step="any"
              value={depositPaid}
              onChange={(e) => setDepositPaid(e.target.value)}
              placeholder="0"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
            />
          </div>
          <div>
            <label
              htmlFor="intake-warranty"
              className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              مدة الضمان (أيام)
            </label>
            <input
              id="intake-warranty"
              type="number"
              min={0}
              value={warrantyDays}
              onChange={(e) => setWarrantyDays(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600"
            />
          </div>
        </div>

        <div className="pt-4 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={resetForm}
            className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
          >
            إفراغ الحقول
          </button>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-semibold cursor-pointer transition-colors"
          >
            حفظ وإصدار التذكرة
          </button>
        </div>
      </form>
    </div>
  );
}
