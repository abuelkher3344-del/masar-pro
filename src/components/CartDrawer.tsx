import React, { useState } from 'react';
import { X, Plus, Minus, Trash2, CheckCircle2, Wrench, ShieldCheck, Tag } from 'lucide-react';
import { ArabCountry, CartItem, RedeemedVoucher } from '../types';
import { formatCurrency } from '../data/arabCountries';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  country: ArabCountry;
  vouchers: RedeemedVoucher[];
  onUpdateQty: (partId: string, delta: number) => void;
  onToggleInstall: (partId: string) => void;
  onRemoveItem: (partId: string) => void;
  onCheckoutComplete: (voucherCodeUsed?: string, totalSar?: number) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  items,
  country,
  vouchers,
  onUpdateQty,
  onToggleInstall,
  onRemoveItem,
  onCheckoutComplete,
}) => {
  const [selectedVoucherCode, setSelectedVoucherCode] = useState<string>('');
  const [deliveryMethod, setDeliveryMethod] = useState<'express' | 'workshop'>('express');
  const [orderDone, setOrderDone] = useState<{ code: string; earnedPoints: number } | null>(null);

  if (!open) return null;

  const subtotalSar = items.reduce((sum, item) => {
    const installFee = item.includeInstallation ? 75 : 0;
    return sum + (item.part.priceSar + installFee) * item.quantity;
  }, 0);

  const activeVoucher = vouchers.find((v) => !v.used && v.code === selectedVoucherCode);
  let discountSar = 0;
  if (activeVoucher) {
    if (activeVoucher.discountSar) {
      discountSar = Math.min(activeVoucher.discountSar, subtotalSar);
    } else if (activeVoucher.discountPercent) {
      discountSar = Math.round((subtotalSar * activeVoucher.discountPercent) / 100);
    }
  }

  const shippingSar = deliveryMethod === 'workshop' || subtotalSar >= 500 || items.length === 0 ? 0 : 28;
  const totalSar = Math.max(0, subtotalSar - discountSar + shippingSar);
  const earnedPoints = Math.max(40, Math.round(totalSar * 0.25));

  const handleConfirmOrder = () => {
    const code = `MSR-${Math.floor(100000 + Math.random() * 900000)}`;
    setOrderDone({ code, earnedPoints });
    onCheckoutComplete(activeVoucher?.code, totalSar);
  };

  const handleClose = () => {
    setOrderDone(null);
    setSelectedVoucherCode('');
    onClose();
  };

  const unusedVouchers = vouchers.filter((v) => !v.used);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
      <div
        className="fixed inset-0"
        onClick={handleClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-full max-w-md bg-white h-full flex flex-col border-r border-slate-200 shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-950">سلة قطع الغيار</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {items.reduce((acc, i) => acc + i.quantity, 0)} منتج · التسعير بعملة {country.name}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            aria-label="إغلاق السلة"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {orderDone ? (
            <div className="py-10 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="font-display text-xl font-bold text-slate-950">تم تأكيد طلبك بنجاح</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                رقم الطلب المرجعي{' '}
                <span className="font-mono font-semibold text-slate-950 tabular-nums">
                  {orderDone.code}
                </span>
                . تم تجهيز القطع الأصلية للشحن السريع، وأُضيف لرصيدك{' '}
                <span className="font-semibold text-amber-700 tabular-nums">
                  +{orderDone.earnedPoints} نقطة مِسار
                </span>
                .
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="mt-4 w-full py-3 px-5 rounded-xl bg-slate-950 text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
              >
                متابعة التصفح
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="font-display text-base font-bold text-slate-900">السلة فارغة حالياً</p>
              <p className="text-sm text-slate-500 max-w-xs mx-auto leading-relaxed">
                تصفح متجر قطع الغيار الأصلية المتوافقة مع مركبتك وأضف الزيوت أو الفحمات أو البطاريات بضمان معتمد.
              </p>
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-100">
                {items.map((item) => (
                  <div key={item.part.id} className="py-4 first:pt-0 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs text-slate-500">
                          {item.part.brand} · <span className="font-mono">{item.part.sku}</span>
                        </p>
                        <h3 className="text-sm font-semibold text-slate-950 mt-0.5 leading-snug">
                          {item.part.name}
                        </h3>
                        <p className="text-sm font-bold text-slate-900 mt-1 tabular-nums">
                          {formatCurrency(item.part.priceSar, country)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.part.id)}
                        className="p-2 text-slate-400 hover:text-red-600 transition-colors shrink-0"
                        aria-label="حذف المنتج"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={item.includeInstallation}
                          onChange={() => onToggleInstall(item.part.id)}
                          className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                        />
                        <Wrench className="w-3.5 h-3.5 text-slate-400" />
                        <span>إضافة خدمة التركيب في أقرب مركز (+{formatCurrency(75, country)})</span>
                      </label>

                      <div className="inline-flex items-center border border-slate-200 rounded-lg bg-slate-50 shrink-0">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.part.id, -1)}
                          className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-slate-200/70 rounded-r-lg transition-colors"
                          aria-label="تقليل الكمية"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center text-xs font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.part.id, 1)}
                          className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-slate-200/70 rounded-l-lg transition-colors"
                          aria-label="زيادة الكمية"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Delivery selector */}
              <div className="pt-4 border-t border-slate-200 space-y-2.5">
                <p className="text-xs font-semibold text-slate-700">طريقة الاستلام والتوصيل</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('express')}
                    className={`p-3 rounded-xl border text-right transition-colors ${
                      deliveryMethod === 'express'
                        ? 'border-slate-950 bg-slate-950 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-xs font-semibold">توصيل سريع للعنوان</div>
                    <div className={`text-[11px] mt-0.5 ${deliveryMethod === 'express' ? 'text-slate-300' : 'text-slate-500'}`}>
                      خلال 24 ساعة
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('workshop')}
                    className={`p-3 rounded-xl border text-right transition-colors ${
                      deliveryMethod === 'workshop'
                        ? 'border-slate-950 bg-slate-950 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-xs font-semibold">توصيل لورشة الحجز</div>
                    <div className={`text-[11px] mt-0.5 ${deliveryMethod === 'workshop' ? 'text-slate-300' : 'text-slate-500'}`}>
                      توصيل مجاني
                    </div>
                  </button>
                </div>
              </div>

              {/* Voucher selector */}
              {unusedVouchers.length > 0 && (
                <div className="pt-3 space-y-2">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Tag className="w-3.5 h-3.5 text-amber-600" />
                    <span>تطبيق قسيمة مكافآت مِسار</span>
                  </label>
                  <select
                    value={selectedVoucherCode}
                    onChange={(e) => setSelectedVoucherCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                  >
                    <option value="">بدون قسيمة خصم</option>
                    {unusedVouchers.map((v) => (
                      <option key={v.id} value={v.code}>
                        {v.code} — {v.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          )}
        </div>

        {!orderDone && items.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50/90 px-6 py-4 space-y-3">
            <div className="space-y-1.5 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>المجموع الفرعي</span>
                <span className="tabular-nums font-medium text-slate-900">
                  {formatCurrency(subtotalSar, country)}
                </span>
              </div>
              {discountSar > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>خصم قسيمة المكافآت</span>
                  <span className="tabular-nums font-semibold">
                    -{formatCurrency(discountSar, country)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span>الشحن السريع</span>
                <span className="tabular-nums font-medium text-slate-900">
                  {shippingSar === 0 ? 'مجاني' : formatCurrency(shippingSar, country)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-bold text-slate-950">
                <span>الإجمالي النهائي</span>
                <span className="tabular-nums">{formatCurrency(totalSar, country)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                ضمان أصالة القطع 100%
              </span>
              <span className="tabular-nums font-medium text-amber-700">
                ستكسب +{earnedPoints} نقطة
              </span>
            </div>

            <button
              type="button"
              onClick={handleConfirmOrder}
              className="w-full py-3.5 px-5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold transition-colors whitespace-nowrap"
            >
              تأكيد الطلب وإتمام الشراء
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
