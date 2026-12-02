import React, { useMemo, useState } from 'react';
import {
  Check,
  Cpu,
  Filter,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Wind,
  Zap,
} from 'lucide-react';
import { ArabCountry, SparePart, Vehicle } from '../types';
import { formatCurrency } from '../data/arabCountries';
import { SPARE_PARTS_CATALOG } from '../data/mockData';

interface StoreViewProps {
  country: ArabCountry;
  activeVehicle: Vehicle;
  cartCount: number;
  onAddToCart: (part: SparePart) => void;
  onOpenCart: () => void;
}

const CATEGORIES: { id: 'all' | SparePart['category']; label: string }[] = [
  { id: 'all', label: 'جميع القطع' },
  { id: 'oils', label: 'زيوت وفلاتر' },
  { id: 'brakes', label: 'فرامل ومكابح' },
  { id: 'electrical', label: 'بطاريات وكهرباء' },
  { id: 'diagnostics', label: 'أجهزة الفحص' },
];

const TechnicalPartVisual: React.FC<{ part: SparePart }> = ({ part }) => {
  const iconMap = {
    spark: Zap,
    filter: Wind,
    wiper: Filter,
    obd: Cpu,
  };
  const Icon = iconMap[part.accentType || 'obd'];

  return (
    <div className="w-full h-full bg-gradient-to-br from-slate-100 via-slate-50 to-slate-200/70 flex flex-col items-center justify-center p-6 text-slate-800 relative overflow-hidden">
      <svg
        className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id={`grid-${part.id}`} width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#94A3B8" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#grid-${part.id})`} />
      </svg>
      <div className="relative z-10 w-16 h-16 rounded-2xl bg-slate-950 text-amber-400 flex items-center justify-center shadow-md mb-3">
        <Icon className="w-8 h-8" />
      </div>
      <span className="relative z-10 font-mono text-xs font-semibold text-slate-600 tracking-wide">
        {part.sku}
      </span>
      <span className="relative z-10 text-xs text-slate-500 mt-0.5">{part.brand}</span>
    </div>
  );
};

export const StoreView: React.FC<StoreViewProps> = ({
  country,
  activeVehicle,
  cartCount,
  onAddToCart,
  onOpenCart,
}) => {
  const [category, setCategory] = useState<'all' | SparePart['category']>('all');
  const [search, setSearch] = useState('');
  const [compatibleOnly, setCompatibleOnly] = useState(true);
  const [addedPartId, setAddedPartId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const filteredParts = useMemo(() => {
    return SPARE_PARTS_CATALOG.filter((part) => {
      if (category !== 'all' && part.category !== category) return false;
      if (compatibleOnly && !part.compatibleDrivetrains.includes(activeVehicle.drivetrain)) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          part.name.toLowerCase().includes(q) ||
          part.brand.toLowerCase().includes(q) ||
          part.sku.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [category, compatibleOnly, activeVehicle.drivetrain, search]);

  const handleAdd = (part: SparePart) => {
    onAddToCart(part);
    setAddedPartId(part.id);
    window.setTimeout(() => {
      setAddedPartId((prev) => (prev === part.id ? null : prev));
    }, 1100);
  };

  return (
    <div className="space-y-8">
      {/* Store Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-slate-500">
            قطع أصلية بضمان الوكيل · شحن سريع داخل {country.name}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950">
            متجر قطع الغيار الأصلية
          </h1>
          <p className="text-sm text-slate-600">
            تمت مطابقة التوافق تلقائياً لمركبتك{' '}
            <strong className="text-slate-950">
              {activeVehicle.make} {activeVehicle.model} {activeVehicle.year}
            </strong>
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCart}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <ShoppingBag className="w-4 h-4 text-amber-400" />
          <span>سلة المشتريات</span>
          <span className="font-mono text-xs text-amber-400 tabular-nums">({cartCount})</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-slate-950 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={compatibleOnly}
              onChange={(e) => setCompatibleOnly(e.target.checked)}
              className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
            />
            <span>المتوافق مع مركبتي فقط</span>
          </label>

          <div className="relative min-w-[230px]">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث برقم القطعة أو الاسم..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-slate-950 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {filteredParts.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3">
          <p className="font-display text-base font-bold text-slate-950">
            لا توجد قطع مطابقة لخيارات البحث الحالية
          </p>
          <p className="text-xs text-slate-500">
            جرّب إلغاء التصفية أو استعراض جميع القطع المتاحة في المتجر.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setSearch('');
              setCompatibleOnly(false);
            }}
            className="px-4 py-2 rounded-xl bg-slate-950 text-white text-xs font-semibold"
          >
            إعادة ضبط الفلاتر
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredParts.map((part) => {
            const isCompatible = part.compatibleDrivetrains.includes(activeVehicle.drivetrain);
            const justAdded = addedPartId === part.id;
            const showPhoto = Boolean(part.image) && !failedImages[part.id];

            return (
              <article
                key={part.id}
                className="bg-white rounded-3xl border border-slate-200 overflow-hidden flex flex-col justify-between transition-colors hover:border-slate-300"
              >
                <div>
                  <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden relative">
                    {showPhoto ? (
                      <img
                        src={part.image}
                        alt={part.name}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [part.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <TechnicalPartVisual part={part} />
                    )}
                  </div>

                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span>
                        {part.brand} · <span className="font-mono">{part.sku}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-700 tabular-nums shrink-0">
                        <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                        {part.rating.toFixed(1)}
                      </span>
                    </div>

                    <h2 className="font-display text-base font-bold text-slate-950 leading-snug">
                      {part.name}
                    </h2>

                    <p className="text-xs text-slate-600 leading-relaxed">{part.specs}</p>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 pt-1">
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        ضمان {part.warrantyMonths} شهراً
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {isCompatible ? `متوافق مع ${activeVehicle.model}` : 'للمركبات ذات المحركات التقليدية'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-5 py-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-display text-lg font-extrabold text-slate-950 tabular-nums">
                      {formatCurrency(part.priceSar, country)}
                    </p>
                    <p className="text-[11px] text-amber-700 inline-flex items-center gap-1 tabular-nums">
                      <Sparkles className="w-3 h-3" />
                      +{Math.round(part.priceSar * 0.25)} نقطة
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAdd(part)}
                    className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                      justAdded
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-950 hover:bg-amber-600 text-white'
                    }`}
                  >
                    {justAdded ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>أُضيفت للسلة</span>
                      </>
                    ) : (
                      <span>أضف للسلة</span>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
