import React, { useMemo, useState } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Laptop,
  MapPin,
  Share,
  Share2,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const SHARED_APP_URL =
  'https://ais-pre-6ft5sjv45cqsqnauopkhtt-576803177218.europe-west2.run.app';

interface PWAInstallButtonProps {
  variant?: 'toolbar' | 'hero';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'toolbar' }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, isInIframe, swReady, install } =
    usePWAInstall();
  const [modalOpen, setModalOpen] = useState(false);
  const [platformTab, setPlatformTab] = useState<'android' | 'ios' | 'desktop'>(() => {
    if (isIOS) return 'ios';
    if (isAndroid) return 'android';
    return 'desktop';
  });
  const [copied, setCopied] = useState(false);
  const [installingNow, setInstallingNow] = useState(false);
  const [notifStatus, setNotifStatus] = useState<'idle' | 'granted' | 'denied'>('idle');
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'granted' | 'denied'>('idle');

  const standaloneUrl = useMemo(() => {
    if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
      return window.location.origin;
    }
    return SHARED_APP_URL;
  }, []);

  if (isInstalled) {
    return null;
  }

  const handleTriggerNativeInstall = async () => {
    setInstallingNow(true);
    const accepted = await install();
    setInstallingNow(false);
    if (accepted) {
      setModalOpen(false);
    } else {
      setModalOpen(true);
    }
  };

  const handlePrimaryClick = async () => {
    if (isInstallable) {
      await handleTriggerNativeInstall();
    } else {
      if (isIOS) setPlatformTab('ios');
      else if (isAndroid) setPlatformTab('android');
      else setPlatformTab('desktop');
      setModalOpen(true);
    }
  };

  const handleCopyUrl = () => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(SHARED_APP_URL);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'مِسار 2027 — رفيق السائق وصيانة السيارات',
          text: 'ثبّت تطبيق مِسار 2027 لصيانة السيارات والفحص الدوري على هاتفك',
          url: SHARED_APP_URL,
        });
        return;
      } catch {
        // User canceled share
      }
    }
    handleCopyUrl();
  };

  const handleEnableNotifications = async () => {
    if (!('Notification' in window)) {
      setNotifStatus('denied');
      return;
    }
    try {
      const res = await Notification.requestPermission();
      setNotifStatus(res === 'granted' ? 'granted' : 'denied');
    } catch {
      setNotifStatus('denied');
    }
  };

  const handleEnableGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('denied');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => setGpsStatus('granted'),
      () => setGpsStatus('denied'),
      { timeout: 6000 }
    );
  };

  return (
    <>
      {variant === 'hero' ? (
        <button
          type="button"
          onClick={() => void handlePrimaryClick()}
          disabled={installingNow}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4 text-amber-400" />
          <span>{isInstallable ? 'تثبيت التطبيق الآن' : 'تنزيل التطبيق (الهاتف والكمبيوتر)'}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handlePrimaryClick()}
          disabled={installingNow}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200/90 text-amber-900 font-semibold transition-colors whitespace-nowrap shrink-0"
          title="تثبيت تطبيق مِسار 2027 على الهاتف أو الكمبيوتر"
        >
          <Download className="w-3.5 h-3.5 text-amber-700" />
          <span>{isInstallable ? 'تثبيت الآن' : 'تنزيل التطبيق'}</span>
        </button>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden text-right">
            <div className="px-6 py-4 bg-[#0B111E] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
                  <Download className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-white">
                    تثبيت تطبيق مِسار 2027
                  </h2>
                  <p className="text-[11px] text-slate-300">
                    متوافق مع Android وiPhone وWindows وMac
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
              {/* Primary Action: Native Install OR Open Outside Preview Frame */}
              {isInstallable ? (
                <button
                  type="button"
                  onClick={() => void handleTriggerNativeInstall()}
                  disabled={installingNow}
                  className="w-full py-3.5 px-5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>{installingNow ? 'جارٍ التثبيت...' : 'تثبيت مِسار الآن بضغطة واحدة'}</span>
                </button>
              ) : isInIframe ? (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-3">
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-amber-950">
                      ملاحظة مهمة لتفعيل التثبيت الفوري
                    </p>
                    <p className="text-xs text-amber-900 leading-relaxed">
                      المتصفحات تمنع إظهار نافذة التثبيت داخل نافذة المعاينة المصغّرة. اضغط الزر أدناه لفتح التطبيق في نافذة مستقلة، وسيظهر لك زر التثبيت المباشر فوراً على الكمبيوتر أو الهاتف.
                    </p>
                  </div>
                  <a
                    href={standaloneUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 px-4 rounded-xl bg-slate-950 hover:bg-amber-600 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>فتح في نافذة مستقلة للتثبيت الفوري</span>
                  </a>
                </div>
              ) : null}

              {/* Live Readiness Check */}
              <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-2.5 space-y-1">
                  <CheckCircle2
                    className={`w-4 h-4 mx-auto ${
                      !isInIframe ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  />
                  <p className="font-semibold text-slate-900">
                    {!isInIframe ? 'نافذة مستقلة' : 'داخل معاينة'}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-2.5 space-y-1">
                  <CheckCircle2
                    className={`w-4 h-4 mx-auto ${
                      swReady ? 'text-emerald-600' : 'text-slate-400'
                    }`}
                  />
                  <p className="font-semibold text-slate-900">
                    {swReady ? 'يعمل دون إنترنت' : 'جارٍ التهيئة'}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-2.5 space-y-1">
                  <CheckCircle2 className="w-4 h-4 mx-auto text-emerald-600" />
                  <p className="font-semibold text-slate-900">أيقونات PWA جاهزة</p>
                </div>
              </div>

              {/* Direct Shareable Link for Phone & Desktop */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900">رابط التثبيت للهاتف والكمبيوتر</span>
                  <button
                    type="button"
                    onClick={() => void handleNativeShare()}
                    className="inline-flex items-center gap-1 text-amber-700 font-semibold hover:underline"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>مشاركة لهاتفي</span>
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    dir="ltr"
                    value={SHARED_APP_URL}
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono text-slate-700 truncate"
                  />
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="px-3.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>نُسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>نسخ</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Platform Guide Tabs */}
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setPlatformTab('desktop')}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                      platformTab === 'desktop'
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    <Laptop className="w-3.5 h-3.5" />
                    <span>الكمبيوتر</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlatformTab('android')}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                      platformTab === 'android'
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Android</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlatformTab('ios')}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                      platformTab === 'ios'
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    <Share className="w-3.5 h-3.5" />
                    <span>iPhone</span>
                  </button>
                </div>

                {platformTab === 'desktop' && (
                  <ol className="text-xs text-slate-700 space-y-2 list-decimal list-inside leading-relaxed">
                    <li>
                      افتح التطبيق في نافذة مستقلة عبر <strong>Google Chrome</strong> أو{' '}
                      <strong>Microsoft Edge</strong>.
                    </li>
                    <li>
                      اضغط على أيقونة التثبيت (شاشة وبداخلها سهم تنزيل) في أقصى شريط العنوان، أو من قائمة المتصفح (⋮) اختر{' '}
                      <strong>حفظ ومشاركة ← تثبيت مِسار (Install Masar)</strong>.
                    </li>
                    <li>سيتم إنشاء أيقونة تطبيق مستقلة على سطح المكتب وقائمة ابدأ.</li>
                  </ol>
                )}

                {platformTab === 'android' && (
                  <ol className="text-xs text-slate-700 space-y-2 list-decimal list-inside leading-relaxed">
                    <li>افتح الرابط في متصفح <strong>Google Chrome</strong> أو <strong>Samsung Internet</strong>.</li>
                    <li>اضغط زر <strong>تثبيت الآن</strong> داخل التطبيق أو افتح القائمة (⋮) واختر <strong>تثبيت التطبيق (Install app)</strong>.</li>
                    <li>سيظهر تطبيق <strong>مِسار</strong> بأيقونته الخاصة في قائمة التطبيقات ويعمل بملء الشاشة.</li>
                  </ol>
                )}

                {platformTab === 'ios' && (
                  <ol className="text-xs text-slate-700 space-y-2 list-decimal list-inside leading-relaxed">
                    <li>افتح الرابط مباشرة في متصفح <strong>Safari</strong> على iPhone أو iPad.</li>
                    <li>اضغط أيقونة <strong>المشاركة (Share)</strong> أسفل الشاشة.</li>
                    <li>اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong> ثم اضغط <strong>إضافة</strong>.</li>
                  </ol>
                )}
              </div>

              {/* One-Click Feature Activations */}
              <div className="pt-3 border-t border-slate-100 space-y-2.5">
                <p className="text-xs font-bold text-slate-900">تفعيل الصلاحيات الذكية</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleEnableGps}
                    className={`p-3 rounded-xl border text-right flex items-center justify-between gap-2 text-xs font-semibold transition-colors ${
                      gpsStatus === 'granted'
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 hover:border-slate-400 text-slate-800'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-amber-600" />
                      <span>تفعيل الموقع GPS</span>
                    </span>
                    <span className="text-[11px]">
                      {gpsStatus === 'granted' ? 'مفعّل' : gpsStatus === 'denied' ? 'مرفوض' : 'تفعيل'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleEnableNotifications()}
                    className={`p-3 rounded-xl border text-right flex items-center justify-between gap-2 text-xs font-semibold transition-colors ${
                      notifStatus === 'granted'
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 hover:border-slate-400 text-slate-800'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-amber-600" />
                      <span>تنبيهات الفحص الدوري</span>
                    </span>
                    <span className="text-[11px]">
                      {notifStatus === 'granted' ? 'مفعّلة' : notifStatus === 'denied' ? 'مغلقة' : 'تفعيل'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
