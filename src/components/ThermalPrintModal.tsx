import { useState } from 'react';
import { Printer, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  DEVICE_TYPE_LABELS,
  PrintDocumentType,
  RepairTicket,
  SafeTicketPart,
  ShopSettings,
  computeRemainingBalance,
  formatDateAR,
  formatDateTimeAR,
  formatUSDFromYER,
  formatYER,
  getTicketTrackingUrl,
} from '../types/repair';

interface ThermalPrintModalProps {
  ticket: RepairTicket;
  parts: SafeTicketPart[];
  settings: ShopSettings;
  initialDocType: PrintDocumentType;
  onClose: () => void;
}

export function ThermalPrintModal({
  ticket,
  parts,
  settings,
  initialDocType,
  onClose,
}: ThermalPrintModalProps) {
  const [docType, setDocType] = useState<PrintDocumentType>(initialDocType);
  const [width, setWidth] = useState<'80mm' | '58mm'>(settings.printer_width);

  const trackingUrl = getTicketTrackingUrl(ticket.ticket_code);
  const remaining = computeRemainingBalance(ticket);

  const paperClass =
    docType === 'label'
      ? 'thermal-paper-label w-[220px]'
      : width === '58mm'
        ? 'thermal-paper-58 w-[220px]'
        : 'thermal-paper-80 w-[304px]';

  const qrSize = docType === 'label' ? 76 : width === '58mm' ? 92 : 112;

  return (
    <div className="print-only-portal fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex flex-col items-center justify-center p-4 overflow-y-auto">
      {/* Controls bar (hidden on print) */}
      <div className="no-print w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setDocType('claim')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              docType === 'claim'
                ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            تذكرة استلام
          </button>
          <button
            type="button"
            onClick={() => setDocType('label')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              docType === 'label'
                ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            ملصق الجهاز
          </button>
          <button
            type="button"
            onClick={() => setDocType('invoice')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              docType === 'invoice'
                ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            فاتورة التسليم
          </button>
        </div>

        <div className="flex items-center gap-2">
          {docType !== 'label' && (
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setWidth('80mm')}
                className={`px-2.5 py-1 rounded text-xs font-mono-code cursor-pointer ${
                  width === '80mm'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                80mm
              </button>
              <button
                type="button"
                onClick={() => setWidth('58mm')}
                className={`px-2.5 py-1 rounded text-xs font-mono-code cursor-pointer ${
                  width === '58mm'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                58mm
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="إغلاق المعاينة"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Preview Stage */}
      <div className="no-print-stage w-full max-w-2xl bg-slate-200 dark:bg-slate-800 p-6 rounded-b-2xl flex justify-center print:bg-white print:p-0 print:max-w-none print:rounded-none">
        <div
          dir="rtl"
          className={`${paperClass} bg-white text-black p-4 shadow-md border border-slate-300 text-[11px] leading-relaxed`}
        >
          {/* ===== CLAIM TICKET ===== */}
          {docType === 'claim' && (
            <div className="space-y-2.5">
              <div className="text-center border-b border-dashed border-black pb-2">
                <div className="font-bold text-sm">{settings.shop_name}</div>
                <div className="text-[10px]">{settings.address}</div>
                <div className="font-mono-code text-[10px]">
                  {settings.phone}
                </div>
                <div className="font-bold mt-1 text-xs">
                  تذكرة استلام جهاز للصيانة
                </div>
              </div>

              <div className="text-center py-1">
                <div className="font-mono-code font-bold text-base tracking-wide">
                  {ticket.ticket_code}
                </div>
                <div className="text-[10px]">
                  {formatDateTimeAR(ticket.created_at)}
                </div>
              </div>

              <div className="border-t border-b border-dashed border-black py-2 space-y-1">
                <div className="flex justify-between gap-2">
                  <span className="font-bold">العميل:</span>
                  <span>{ticket.customer_name}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="font-bold">الجوال:</span>
                  <span className="font-mono-code">{ticket.customer_phone}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="font-bold">الجهاز:</span>
                  <span>
                    {DEVICE_TYPE_LABELS[ticket.device_type]} · {ticket.brand}{' '}
                    {ticket.model}
                  </span>
                </div>
                {ticket.serial_or_imei && (
                  <div className="flex justify-between gap-2">
                    <span className="font-bold">IMEI/SN:</span>
                    <span className="font-mono-code text-[10px]">
                      {ticket.serial_or_imei}
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <div className="font-bold">وصف العطل:</div>
                <div>{ticket.reported_issue}</div>
              </div>

              {ticket.physical_condition.length > 0 && (
                <div className="space-y-1">
                  <div className="font-bold">الحالة الظاهرية عند الاستلام:</div>
                  <div className="text-[10px]">
                    {ticket.physical_condition.map((c) => `☑ ${c}`).join('   ')}
                  </div>
                </div>
              )}

              <div className="border-t border-dashed border-black pt-2 flex justify-between font-bold">
                <span>العربون المدفوع:</span>
                <span className="tabular-nums">
                  {formatYER(ticket.deposit_paid)}
                </span>
              </div>

              <div className="flex flex-col items-center gap-1 pt-2 border-t border-dashed border-black">
                <QRCodeSVG
                  value={trackingUrl}
                  size={qrSize}
                  bgColor="#FFFFFF"
                  fgColor="#000000"
                  level="M"
                />
                <div className="text-[9.5px] text-center">
                  امسح الرمز لتتبع حالة جهازك وأدخل آخر 4 أرقام من جوالك
                </div>
              </div>

              <div className="border-t border-dashed border-black pt-2 text-[9px] text-justify leading-snug">
                {settings.ticket_terms}
              </div>
            </div>
          )}

          {/* ===== COMPACT DEVICE LABEL (NO PRICE) ===== */}
          {docType === 'label' && (
            <div className="flex items-center gap-2 border border-dashed border-black p-2">
              <div className="shrink-0">
                <QRCodeSVG
                  value={trackingUrl}
                  size={qrSize}
                  bgColor="#FFFFFF"
                  fgColor="#000000"
                  level="M"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5 text-[9.5px] leading-tight">
                <div className="font-mono-code font-bold text-xs">
                  {ticket.ticket_code}
                </div>
                <div className="font-bold truncate">
                  {ticket.customer_name.split(' ').slice(0, 2).join(' ')}
                </div>
                <div className="truncate">
                  {ticket.brand} {ticket.model}
                </div>
                <div className="text-[8.5px] line-clamp-2">
                  {ticket.reported_issue}
                </div>
              </div>
            </div>
          )}

          {/* ===== DELIVERY INVOICE & WARRANTY ===== */}
          {docType === 'invoice' && (
            <div className="space-y-2.5">
              <div className="text-center border-b border-dashed border-black pb-2">
                <div className="font-bold text-sm">{settings.shop_name}</div>
                <div className="text-[10px]">{settings.address}</div>
                <div className="font-mono-code text-[10px]">
                  {settings.phone}
                </div>
                <div className="font-bold mt-1 text-xs">
                  فاتورة تسليم وضمان صيانة
                </div>
              </div>

              <div className="space-y-0.5 border-b border-dashed border-black pb-2">
                <div className="flex justify-between">
                  <span className="font-bold">رقم التذكرة:</span>
                  <span className="font-mono-code font-bold">
                    {ticket.ticket_code}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold">العميل:</span>
                  <span>{ticket.customer_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold">الجهاز:</span>
                  <span>
                    {ticket.brand} {ticket.model}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold">تاريخ التسليم:</span>
                  <span>
                    {formatDateAR(ticket.delivered_at || new Date().toISOString())}
                  </span>
                </div>
              </div>

              {/* Itemized Table */}
              <table className="w-full text-[10px] border-collapse">
                <thead>
                  <tr className="border-b border-black">
                    <th className="text-right py-1">البيان</th>
                    <th className="text-center py-1">الكمية</th>
                    <th className="text-left py-1">المبلغ</th>
                  </tr>
                </thead>
                <tbody>
                  {parts.map((part) => (
                    <tr key={part.id} className="border-b border-dotted border-gray-400">
                      <td className="py-1">{part.part_name}</td>
                      <td className="text-center py-1 tabular-nums">{part.qty}</td>
                      <td className="text-left py-1 tabular-nums">
                        {formatYER(part.line_total)}
                      </td>
                    </tr>
                  ))}
                  {ticket.labor_cost > 0 && (
                    <tr className="border-b border-dotted border-gray-400">
                      <td className="py-1">أجرة الصيانة والتركيب</td>
                      <td className="text-center py-1">1</td>
                      <td className="text-left py-1 tabular-nums">
                        {formatYER(ticket.labor_cost)}
                      </td>
                    </tr>
                  )}
                  {ticket.diagnostic_fee > 0 && (
                    <tr className="border-b border-dotted border-gray-400">
                      <td className="py-1">رسوم الفحص</td>
                      <td className="text-center py-1">1</td>
                      <td className="text-left py-1 tabular-nums">
                        {formatYER(ticket.diagnostic_fee)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              <div className="space-y-1 border-t border-black pt-2">
                {ticket.discount_amount > 0 && (
                  <div className="flex justify-between">
                    <span>الخصم:</span>
                    <span className="tabular-nums">
                      - {formatYER(ticket.discount_amount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-xs">
                  <span>الإجمالي النهائي:</span>
                  <span className="tabular-nums">
                    {formatYER(ticket.total_cost)}
                  </span>
                </div>
                {settings.exchange_rate > 0 && (
                  <div className="flex justify-between text-[10px]">
                    <span>المعادل بالدولار:</span>
                    <span className="font-mono-code">
                      {formatUSDFromYER(ticket.total_cost, settings.exchange_rate)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>العربون المدفوع مسبقاً:</span>
                  <span className="tabular-nums">
                    - {formatYER(ticket.deposit_paid)}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-xs border-t border-dashed border-black pt-1">
                  <span>المتبقي المدفوع عند التسليم:</span>
                  <span className="tabular-nums">{formatYER(remaining)}</span>
                </div>
              </div>

              {ticket.warranty_until ? (
                <div className="border border-black p-2 text-center text-[10px] font-bold">
                  ضمان الصيانة سارٍ حتى {formatDateAR(ticket.warranty_until)} (
                  {ticket.warranty_days} يوماً)
                </div>
              ) : (
                ticket.warranty_days > 0 &&
                ticket.status !== 'cancelled' && (
                  <div className="border border-black p-2 text-center text-[10px]">
                    مدة الضمان المعتمدة: {ticket.warranty_days} يوماً من تاريخ التسليم
                  </div>
                )
              )}

              <div className="flex flex-col items-center gap-1 pt-2">
                <QRCodeSVG
                  value={trackingUrl}
                  size={Math.max(76, qrSize - 16)}
                  bgColor="#FFFFFF"
                  fgColor="#000000"
                  level="M"
                />
                <div className="text-[9px] text-center">شكراً لاختياركم {settings.shop_name}</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
