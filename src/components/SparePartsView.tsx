import React, { useMemo, useState } from 'react';
import { Search, Plus, Minus, Edit2, Trash2, X } from 'lucide-react';
import { repairRepository } from '../services/repairRepository';
import {
  PART_CATEGORIES,
  PartCategory,
  PublicUser,
  SafeSparePart,
  formatYER,
} from '../types/repair';

interface SparePartsViewProps {
  currentUser: PublicUser;
  parts: SafeSparePart[];
  onRefresh: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function SparePartsView({
  currentUser,
  parts,
  onRefresh,
  onNotify,
}: SparePartsViewProps) {
  const isAdmin = currentUser.role === 'admin';
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<PartCategory | 'all'>('all');

  // CRUD Modal (admin only)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPart, setEditingPart] = useState<SafeSparePart | null>(null);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [partCat, setPartCat] = useState<PartCategory>('شاشات');
  const [compatibleModels, setCompatibleModels] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [sellPrice, setSellPrice] = useState('');
  const [stockQty, setStockQty] = useState('');
  const [lowThreshold, setLowThreshold] = useState('2');
  const [deleteTarget, setDeleteTarget] = useState<SafeSparePart | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return parts.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.compatible_models.toLowerCase().includes(q)
      );
    });
  }, [parts, search, category]);

  const openCreateModal = () => {
    setEditingPart(null);
    setSku('');
    setName('');
    setPartCat('شاشات');
    setCompatibleModels('');
    setCostPrice('');
    setSellPrice('');
    setStockQty('1');
    setLowThreshold('2');
    setModalOpen(true);
  };

  const openEditModal = (part: SafeSparePart) => {
    setEditingPart(part);
    setSku(part.sku);
    setName(part.name);
    setPartCat(part.category);
    setCompatibleModels(part.compatible_models);
    setCostPrice(String(part.cost_price ?? 0));
    setSellPrice(String(part.sell_price));
    setStockQty(String(part.stock_qty));
    setLowThreshold(String(part.low_stock_threshold));
    setModalOpen(true);
  };

  const handleSavePart = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingPart) {
        repairRepository.updateSparePart(currentUser, editingPart.id, {
          sku,
          name,
          category: partCat,
          compatible_models: compatibleModels,
          cost_price: Number(costPrice) || 0,
          sell_price: Number(sellPrice) || 0,
          stock_qty: Number(stockQty) || 0,
          low_stock_threshold: Number(lowThreshold) || 0,
        });
        onNotify('success', `تم تحديث بيانات "${name}".`);
      } else {
        repairRepository.createSparePart(currentUser, {
          sku,
          name,
          category: partCat,
          compatible_models: compatibleModels,
          cost_price: Number(costPrice) || 0,
          sell_price: Number(sellPrice) || 0,
          stock_qty: Number(stockQty) || 0,
          low_stock_threshold: Number(lowThreshold) || 0,
        });
        onNotify('success', `تمت إضافة القطعة "${name}" إلى المخزون.`);
      }
      setModalOpen(false);
      onRefresh();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذر حفظ بيانات القطعة.'
      );
    }
  };

  const handleAdjustStock = (part: SafeSparePart, delta: number) => {
    try {
      repairRepository.adjustSparePartStock(currentUser, part.id, delta);
      onRefresh();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذر تعديل الكمية.'
      );
    }
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    try {
      repairRepository.deleteSparePart(currentUser, deleteTarget.id);
      onNotify('info', `تم حذف "${deleteTarget.name}" من المخزون.`);
      setDeleteTarget(null);
      onRefresh();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذر حذف القطعة.'
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            مخزون قطع الغيار
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {isAdmin
              ? `إدارة كاملة للمخزون والتكاليف · ${filtered.length} صنف`
              : `عرض التوفر وأسعار البيع فقط · ${filtered.length} صنف`}
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة قطعة جديدة</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم القطعة، SKU، أو الموديل المتوافق..."
            className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scroll">
          <button
            type="button"
            onClick={() => setCategory('all')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border whitespace-nowrap cursor-pointer transition-colors ${
              category === 'all'
                ? 'bg-teal-700 border-teal-700 text-white'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            الكل
          </button>
          {PART_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold border whitespace-nowrap cursor-pointer transition-colors ${
                category === cat
                  ? 'bg-teal-700 border-teal-700 text-white'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto custom-scroll">
          <table className="w-full text-sm text-right">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 whitespace-nowrap">SKU</th>
                <th className="py-3 px-4 whitespace-nowrap">القطعة</th>
                <th className="py-3 px-4 whitespace-nowrap">الفئة</th>
                <th className="py-3 px-4 whitespace-nowrap">التوافق</th>
                {isAdmin && (
                  <th className="py-3 px-4 whitespace-nowrap">التكلفة</th>
                )}
                <th className="py-3 px-4 whitespace-nowrap">سعر البيع</th>
                <th className="py-3 px-4 whitespace-nowrap">المتوفر</th>
                <th className="py-3 px-4 whitespace-nowrap">الحالة</th>
                {isAdmin && (
                  <th className="py-3 px-4 whitespace-nowrap text-left">
                    إدارة
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={isAdmin ? 9 : 7}
                    className="py-12 text-center text-sm text-slate-500"
                  >
                    لا توجد قطع غيار مطابقة للبحث.
                  </td>
                </tr>
              ) : (
                filtered.map((part) => {
                  const outOfStock = part.stock_qty <= 0;
                  const lowStock =
                    !outOfStock && part.stock_qty <= part.low_stock_threshold;
                  return (
                    <tr
                      key={part.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono-code text-xs text-slate-500 whitespace-nowrap">
                        {part.sku}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {part.name}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {part.category}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 max-w-[180px] truncate">
                        {part.compatible_models || '—'}
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-4 tabular-nums text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {formatYER(part.cost_price ?? 0)}
                        </td>
                      )}
                      <td className="py-3 px-4 tabular-nums text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatYER(part.sell_price)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isAdmin ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleAdjustStock(part, -1)}
                              disabled={part.stock_qty <= 0}
                              className="w-6 h-6 rounded border border-slate-300 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-7 text-center tabular-nums font-bold text-xs">
                              {part.stock_qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleAdjustStock(part, 1)}
                              className="w-6 h-6 rounded border border-slate-300 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <span className="tabular-nums font-bold text-xs">
                            {part.stock_qty}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-bold whitespace-nowrap">
                        {outOfStock ? (
                          <span className="text-rose-700 dark:text-rose-400">
                            نفد
                          </span>
                        ) : lowStock ? (
                          <span className="text-amber-700 dark:text-amber-400">
                            قريب النفاد
                          </span>
                        ) : (
                          <span className="text-emerald-700 dark:text-emerald-400">
                            متوفر
                          </span>
                        )}
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-4 whitespace-nowrap text-left">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(part)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-teal-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              title="تعديل"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(part)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                              title="حذف"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Part Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSavePart}
            className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingPart ? 'تعديل قطعة غيار' : 'إضافة قطعة غيار جديدة'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  رمز SKU *
                </label>
                <input
                  type="text"
                  required
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-code text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  الفئة
                </label>
                <select
                  value={partCat}
                  onChange={(e) => setPartCat(e.target.value as PartCategory)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                >
                  {PART_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">
                  اسم القطعة *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">
                  الموديلات المتوافقة
                </label>
                <input
                  type="text"
                  value={compatibleModels}
                  onChange={(e) => setCompatibleModels(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  سعر التكلفة (ر.ي)
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  سعر البيع (ر.ي)
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={sellPrice}
                  onChange={(e) => setSellPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  الكمية المتوفرة
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  حد التنبيه بالنفاد
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={lowThreshold}
                  onChange={(e) => setLowThreshold(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
              >
                حفظ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              تأكيد حذف القطعة
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              هل أنت متأكد من حذف "{deleteTarget.name}" من المخزون نهائياً؟
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold cursor-pointer"
              >
                تراجع
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
              >
                حذف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
