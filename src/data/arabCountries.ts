import { ArabCountry } from '../types';

// Supported Arab countries for Google Maps Platform services
export const ARAB_COUNTRIES: ArabCountry[] = [
  {
    code: 'SA',
    name: 'المملكة العربية السعودية',
    currencyCode: 'SAR',
    currencySymbol: 'ر.س',
    sarRate: 1,
    inspectionAuthority: 'الفحص الفني الدوري (سلامة المركبات)',
    emergencyRoadside: '993',
    cities: [
      { id: 'riyadh', name: 'الرياض', lat: 24.7136, lng: 46.6753 },
      { id: 'jeddah', name: 'جدة', lat: 21.4858, lng: 39.1925 },
      { id: 'dammam', name: 'الدمام', lat: 26.4207, lng: 50.0888 },
      { id: 'makkah', name: 'مكة المكرمة', lat: 21.3891, lng: 39.8579 },
    ],
  },
  {
    code: 'AE',
    name: 'الإمارات العربية المتحدة',
    currencyCode: 'AED',
    currencySymbol: 'د.إ',
    sarRate: 0.98,
    inspectionAuthority: 'فحص مركبات هيئة الطرق (تسجيل / شامل)',
    emergencyRoadside: '999',
    cities: [
      { id: 'dubai', name: 'دبي', lat: 25.2048, lng: 55.2708 },
      { id: 'abudhabi', name: 'أبوظبي', lat: 24.4539, lng: 54.3773 },
      { id: 'sharjah', name: 'الشارقة', lat: 25.3463, lng: 55.4209 },
    ],
  },
  {
    code: 'EG',
    name: 'جمهورية مصر العربية',
    currencyCode: 'EGP',
    currencySymbol: 'ج.م',
    sarRate: 13.1,
    inspectionAuthority: 'الفحص الفني بإدارة المرور',
    emergencyRoadside: '01221110000',
    cities: [
      { id: 'cairo', name: 'القاهرة', lat: 30.0444, lng: 31.2357 },
      { id: 'alexandria', name: 'الإسكندرية', lat: 31.2001, lng: 29.9187 },
      { id: 'giza', name: 'الجيزة', lat: 30.0131, lng: 31.2089 },
    ],
  },
  {
    code: 'QA',
    name: 'دولة قطر',
    currencyCode: 'QAR',
    currencySymbol: 'ر.ق',
    sarRate: 0.97,
    inspectionAuthority: 'الفحص الفني الدوري (فاحص)',
    emergencyRoadside: '999',
    cities: [
      { id: 'doha', name: 'الدوحة', lat: 25.2854, lng: 51.531 },
      { id: 'alwakrah', name: 'الوكرة', lat: 25.1715, lng: 51.6034 },
    ],
  },
  {
    code: 'KW',
    name: 'دولة الكويت',
    currencyCode: 'KWD',
    currencySymbol: 'د.ك',
    sarRate: 0.082,
    inspectionAuthority: 'الفحص الفني بالإدارة العامة للمرور',
    emergencyRoadside: '112',
    cities: [
      { id: 'kuwait_city', name: 'مدينة الكويت', lat: 29.3759, lng: 47.9774 },
      { id: 'hawalli', name: 'حولي', lat: 29.3328, lng: 48.0286 },
    ],
  },
  {
    code: 'BH',
    name: 'مملكة البحرين',
    currencyCode: 'BHD',
    currencySymbol: 'د.ب',
    sarRate: 0.1,
    inspectionAuthority: 'الفحص الفني بالإدارة العامة للمرور',
    emergencyRoadside: '199',
    cities: [
      { id: 'manama', name: 'المنامة', lat: 26.2285, lng: 50.586 },
      { id: 'muharraq', name: 'المحرق', lat: 26.2572, lng: 50.6119 },
    ],
  },
  {
    code: 'OM',
    name: 'سلطنة عُمان',
    currencyCode: 'OMR',
    currencySymbol: 'ر.ع',
    sarRate: 0.103,
    inspectionAuthority: 'الفحص الفني بشرطة عُمان السلطانية',
    emergencyRoadside: '9999',
    cities: [
      { id: 'muscat', name: 'مسقط', lat: 23.588, lng: 58.3829 },
      { id: 'salalah', name: 'صلالة', lat: 17.0151, lng: 54.0924 },
    ],
  },
  {
    code: 'JO',
    name: 'المملكة الأردنية الهاشمية',
    currencyCode: 'JOD',
    currencySymbol: 'د.أ',
    sarRate: 0.189,
    inspectionAuthority: 'ترخيص السواقين والمركبات',
    emergencyRoadside: '911',
    cities: [
      { id: 'amman', name: 'عمّان', lat: 31.9454, lng: 35.9284 },
      { id: 'irbid', name: 'إربد', lat: 32.5568, lng: 35.8469 },
    ],
  },
  {
    code: 'MA',
    name: 'المملكة المغربية',
    currencyCode: 'MAD',
    currencySymbol: 'د.م',
    sarRate: 2.65,
    inspectionAuthority: 'الفحص التقني للمركبات (NARSA)',
    emergencyRoadside: '177',
    cities: [
      { id: 'casablanca', name: 'الدار البيضاء', lat: 33.5731, lng: -7.5898 },
      { id: 'rabat', name: 'الرباط', lat: 34.0209, lng: -6.8416 },
      { id: 'marrakech', name: 'مراكش', lat: 31.6295, lng: -7.9811 },
    ],
  },
  {
    code: 'TN',
    name: 'الجمهورية التونسية',
    currencyCode: 'TND',
    currencySymbol: 'د.ت',
    sarRate: 0.83,
    inspectionAuthority: 'الفحص الفني للعربات (ATTT)',
    emergencyRoadside: '197',
    cities: [
      { id: 'tunis', name: 'تونس العاصمة', lat: 36.8065, lng: 10.1815 },
      { id: 'sfax', name: 'صفاقس', lat: 34.7406, lng: 10.7603 },
    ],
  },
  {
    code: 'DZ',
    name: 'الجمهورية الجزائرية',
    currencyCode: 'DZD',
    currencySymbol: 'د.ج',
    sarRate: 35.8,
    inspectionAuthority: 'المراقبة التقنية للسيارات (ENACTA)',
    emergencyRoadside: '1055',
    cities: [
      { id: 'algiers', name: 'الجزائر العاصمة', lat: 36.7538, lng: 3.0588 },
      { id: 'oran', name: 'وهران', lat: 35.6969, lng: -0.6331 },
    ],
  },
  {
    code: 'LB',
    name: 'الجمهورية اللبنانية',
    currencyCode: 'USD',
    currencySymbol: '$',
    sarRate: 0.267,
    inspectionAuthority: 'معاينة الميكانيك الدورية',
    emergencyRoadside: '112',
    cities: [
      { id: 'beirut', name: 'بيروت', lat: 33.8938, lng: 35.5018 },
    ],
  },
  {
    code: 'IQ',
    name: 'جمهورية العراق',
    currencyCode: 'IQD',
    currencySymbol: 'د.ع',
    sarRate: 350,
    inspectionAuthority: 'مديرية المرور العامة — فحص المتانة',
    emergencyRoadside: '104',
    cities: [
      { id: 'baghdad', name: 'بغداد', lat: 33.3152, lng: 44.3661 },
      { id: 'erbil', name: 'أربيل', lat: 36.1911, lng: 44.0092 },
    ],
  },
  {
    code: 'PS',
    name: 'دولة فلسطين',
    currencyCode: 'ILS',
    currencySymbol: '₪',
    sarRate: 0.98,
    inspectionAuthority: 'الديناموميتر وفحص السلامة الدورية',
    emergencyRoadside: '100',
    cities: [
      { id: 'ramallah', name: 'رام الله', lat: 31.9038, lng: 35.2034 },
    ],
  },
  {
    code: 'LY',
    name: 'دولة ليبيا',
    currencyCode: 'LYD',
    currencySymbol: 'د.ل',
    sarRate: 1.29,
    inspectionAuthority: 'الفحص الفني للمركبات الآلية',
    emergencyRoadside: '191',
    cities: [
      { id: 'tripoli', name: 'طرابلس', lat: 32.8872, lng: 13.1913 },
    ],
  },
  {
    code: 'YE',
    name: 'الجمهورية اليمنية',
    currencyCode: 'YER',
    currencySymbol: 'ر.ي',
    sarRate: 66.7,
    inspectionAuthority: 'إدارة الفحص الفني والمرور',
    emergencyRoadside: '194',
    cities: [
      { id: 'aden', name: 'عدن', lat: 12.7855, lng: 45.0187 },
    ],
  },
  {
    code: 'MR',
    name: 'الجمهورية الإسلامية الموريتانية',
    currencyCode: 'MRU',
    currencySymbol: 'أ.م',
    sarRate: 10.6,
    inspectionAuthority: 'مركز الفحص الفني للسيارات',
    emergencyRoadside: '117',
    cities: [
      { id: 'nouakchott', name: 'نواكشوط', lat: 18.0735, lng: -15.9582 },
    ],
  },
  {
    code: 'DJ',
    name: 'جمهورية جيبوتي',
    currencyCode: 'DJF',
    currencySymbol: 'ف.ج',
    sarRate: 47.4,
    inspectionAuthority: 'هيئة الفحص الفني للمركبات',
    emergencyRoadside: '17',
    cities: [
      { id: 'djibouti', name: 'مدينة جيبوتي', lat: 11.5721, lng: 43.1456 },
    ],
  },
];

export function formatCurrency(amountSar: number, country: ArabCountry): string {
  const converted = amountSar * country.sarRate;
  const decimals = country.sarRate < 0.2 ? 2 : country.sarRate >= 10 ? 0 : 0;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(converted.toFixed(decimals)));
  return `${formatted} ${country.currencySymbol}`;
}
