import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  LocateFixed,
  MapPin,
  Navigation,
  Phone,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Wrench,
  X,
} from 'lucide-react';
import { ArabCity, ArabCountry, Vehicle, WorkshopBooking } from '../types';
import { formatCurrency } from '../data/arabCountries';
import { SERVICE_TYPES } from '../data/mockData';

interface WorkshopPlace {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  rating: number;
  reviewCount: number;
  isOpenNow: boolean;
  phone: string;
  specialty: SpecialtyFilter;
  services: string[];
  certified: boolean;
  distanceKm: number;
}

interface RouteMetrics {
  distanceText: string;
  durationText: string;
  destinationName: string;
}

interface WorkshopsMapViewProps {
  country: ArabCountry;
  activeCity: ArabCity;
  onSelectCity: (city: ArabCity) => void;
  activeVehicle: Vehicle;
  prefillService?: string;
  onCreateBooking: (booking: WorkshopBooking) => void;
}

type SpecialtyFilter = 'car_repair' | 'tire_shop' | 'car_wash' | 'auto_parts_store';

const SPECIALTY_TABS: { id: SpecialtyFilter; label: string; badge: string }[] = [
  { id: 'car_repair', label: 'مراكز الصيانة', badge: 'صيانة وميكانيكا' },
  { id: 'tire_shop', label: 'الإطارات والميزان', badge: 'إطارات وميزان' },
  { id: 'car_wash', label: 'العناية والغسيل', badge: 'غسيل وتلميع' },
  { id: 'auto_parts_store', label: 'قطع الغيار', badge: 'قطع أصلية' },
];

// Minimal self-contained Leaflet types (loaded dynamically from CDN — zero npm deps, zero API keys)
interface LeafletLayer {
  remove: () => void;
}

interface LeafletMarker extends LeafletLayer {
  bindPopup: (html: string, opts?: Record<string, unknown>) => LeafletMarker;
  openPopup: () => LeafletMarker;
  on: (event: string, cb: () => void) => LeafletMarker;
  addTo: (target: LeafletLayerGroup | LeafletMapInstance) => LeafletMarker;
}

interface LeafletPolyline extends LeafletLayer {
  addTo: (target: LeafletMapInstance) => LeafletPolyline;
  getBounds: () => unknown;
}

interface LeafletLayerGroup extends LeafletLayer {
  clearLayers: () => void;
  addTo: (map: LeafletMapInstance) => LeafletLayerGroup;
}

interface LeafletMapInstance {
  setView: (center: [number, number], zoom: number, opts?: Record<string, unknown>) => LeafletMapInstance;
  flyTo: (center: [number, number], zoom: number, opts?: Record<string, unknown>) => LeafletMapInstance;
  fitBounds: (bounds: unknown, opts?: Record<string, unknown>) => LeafletMapInstance;
  invalidateSize: () => void;
  remove: () => void;
}

interface LeafletGlobal {
  map: (el: HTMLElement, opts?: Record<string, unknown>) => LeafletMapInstance;
  tileLayer: (url: string, opts?: Record<string, unknown>) => { addTo: (m: LeafletMapInstance) => void };
  layerGroup: () => LeafletLayerGroup;
  divIcon: (opts: Record<string, unknown>) => unknown;
  marker: (latlng: [number, number], opts?: Record<string, unknown>) => LeafletMarker;
  polyline: (latlngs: [number, number][], opts?: Record<string, unknown>) => LeafletPolyline;
  latLngBounds: (latlngs: [number, number][]) => unknown;
}

declare global {
  interface Window {
    L?: LeafletGlobal;
  }
}

let leafletLoadPromise: Promise<LeafletGlobal> | null = null;

function loadLeaflet(): Promise<LeafletGlobal> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('No window'));
  }
  if (window.L) {
    return Promise.resolve(window.L);
  }
  if (leafletLoadPromise) {
    return leafletLoadPromise;
  }

  leafletLoadPromise = new Promise<LeafletGlobal>((resolve, reject) => {
    const ensureCss = (href: string) => {
      if (!document.querySelector(`link[href="${href}"]`)) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        link.crossOrigin = '';
        document.head.appendChild(link);
      }
    };

    const loadScript = (src: string, fallbackSrc?: string) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.crossOrigin = '';
      script.onload = () => {
        if (window.L) {
          resolve(window.L);
        } else if (fallbackSrc) {
          loadScript(fallbackSrc);
        } else {
          reject(new Error('Leaflet failed to initialize'));
        }
      };
      script.onerror = () => {
        if (fallbackSrc) {
          ensureCss('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css');
          loadScript(fallbackSrc);
        } else {
          leafletLoadPromise = null;
          reject(new Error('Failed to load Leaflet CDN'));
        }
      };
      document.head.appendChild(script);
    };

    ensureCss('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css');
    loadScript(
      'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
      'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js'
    );
  });

  return leafletLoadPromise;
}

function computeHaversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface WorkshopTemplate {
  suffix: string;
  nameTemplate: string;
  district: string;
  dLat: number;
  dLng: number;
  rating: number;
  reviewCount: number;
  phoneSuffix: string;
  services: string[];
  certified: boolean;
}

const WORKSHOP_TEMPLATES: Record<SpecialtyFilter, WorkshopTemplate[]> = {
  car_repair: [
    {
      suffix: 'rep-1',
      nameTemplate: 'مركز مِسار الهندسي المعتمد — {city}',
      district: 'طريق الملك الرئيسي · المنطقة المركزية',
      dLat: 0.014,
      dLng: 0.018,
      rating: 4.9,
      reviewCount: 412,
      phoneSuffix: '800-244-1010',
      services: ['صيانة دورية', 'فحص كمبيوتر OBD-II', 'فرامل وهوبات', 'تكييف وكهرباء'],
      certified: true,
    },
    {
      suffix: 'rep-2',
      nameTemplate: 'مجمع النخبة لصيانة المركبات الحديثة',
      district: 'الحي التجاري الشمالي · {city}',
      dLat: -0.019,
      dLng: 0.012,
      rating: 4.8,
      reviewCount: 286,
      phoneSuffix: '800-244-2025',
      services: ['ميكانيكا شاملة', 'برمجة حساسات', 'تغيير زيت وفلتر', 'نظام التعليق'],
      certified: true,
    },
    {
      suffix: 'rep-3',
      nameTemplate: 'مركز الإتقان للخدمة السريعة وفحص السلامة',
      district: 'الطريق الدائري الشرقي · {city}',
      dLat: 0.025,
      dLng: -0.016,
      rating: 4.7,
      reviewCount: 198,
      phoneSuffix: '800-244-3140',
      services: ['فحص قبل الفحص الدوري', 'صيانة سريعة 30 دقيقة', 'تبديل بطاريات', 'تبريد المحرك'],
      certified: true,
    },
    {
      suffix: 'rep-4',
      nameTemplate: 'ورشة القمة الألمانية واليابانية',
      district: 'المنطقة الصناعية المتطورة · {city}',
      dLat: -0.028,
      dLng: -0.021,
      rating: 4.6,
      reviewCount: 164,
      phoneSuffix: '800-244-4090',
      services: ['توضيب محركات وقيور', 'فحص شامل بالليزر', 'كهرباء السيارات الهجينة'],
      certified: true,
    },
    {
      suffix: 'rep-5',
      nameTemplate: 'مركز الأمان لصيانة الفرامل والتكييف',
      district: 'شارع الخدمات الغربي · {city}',
      dLat: 0.008,
      dLng: -0.027,
      rating: 4.5,
      reviewCount: 129,
      phoneSuffix: '800-244-5512',
      services: ['فرامل ABS', 'تعبئة فريون أصلي', 'فحص البطارية والدينمو'],
      certified: true,
    },
    {
      suffix: 'rep-6',
      nameTemplate: 'مركز بلس للخدمة المتكاملة والهايبرد',
      district: 'حي الأعمال الجنوبي · {city}',
      dLat: -0.011,
      dLng: 0.031,
      rating: 4.4,
      reviewCount: 95,
      phoneSuffix: '800-244-6280',
      services: ['صيانة السيارات الكهربائية والهجينة', 'تغيير سوائل', 'برمجة مفاتيح'],
      certified: false,
    },
  ],
  tire_shop: [
    {
      suffix: 'tire-1',
      nameTemplate: 'مركز مِسار للإطارات وميزان الليزر 3D — {city}',
      district: 'الطريق السريع الرئيسي · {city}',
      dLat: 0.016,
      dLng: 0.011,
      rating: 4.9,
      reviewCount: 318,
      phoneSuffix: '800-310-1100',
      services: ['إطارات ميشلان وبريدجستون', 'ترصيص ليزر', 'وزن أذرعة 3D', 'تعبئة نيتروجين'],
      certified: true,
    },
    {
      suffix: 'tire-2',
      nameTemplate: 'عالم الكفرات والجنوط المعتمد',
      district: 'الشارع التجاري الشرقي · {city}',
      dLat: -0.015,
      dLng: 0.024,
      rating: 4.7,
      reviewCount: 214,
      phoneSuffix: '800-310-2240',
      services: ['تبديل إطارات فوري', 'إصلاح ثقوب آمن', 'تعديل جنوط', 'حساسات ضغط TPMS'],
      certified: true,
    },
    {
      suffix: 'tire-3',
      nameTemplate: 'محطة الدقة للترصيص والعفشة',
      district: 'حي الصناعية الجديدة · {city}',
      dLat: 0.022,
      dLng: -0.019,
      rating: 4.6,
      reviewCount: 152,
      phoneSuffix: '800-310-3390',
      services: ['ميزان كمبيوتر', 'مساعدات ومقصات', 'تدوير إطارات'],
      certified: true,
    },
    {
      suffix: 'tire-4',
      nameTemplate: 'الراشد لخدمات الإطارات السريعة',
      district: 'المدخل الغربي · {city}',
      dLat: -0.024,
      dLng: -0.013,
      rating: 4.4,
      reviewCount: 98,
      phoneSuffix: '800-310-4480',
      services: ['إطارات سيارات الدفع الرباعي', 'ترصيص أرضي', 'خدمة طوارئ على الطريق'],
      certified: false,
    },
  ],
  car_wash: [
    {
      suffix: 'wash-1',
      nameTemplate: 'استوديو مِسار للعناية والنانو سيراميك — {city}',
      district: 'البوليفارد المركزي · {city}',
      dLat: 0.012,
      dLng: -0.014,
      rating: 4.9,
      reviewCount: 374,
      phoneSuffix: '800-420-1050',
      services: ['غسيل بخار داخلي', 'تلميع ساطع', 'حماية نانو سيراميك', 'تعقيم التكييف'],
      certified: true,
    },
    {
      suffix: 'wash-2',
      nameTemplate: 'مغسلة البريق الذكية بالبخار',
      district: 'الحي الشمالي الحديث · {city}',
      dLat: -0.017,
      dLng: 0.019,
      rating: 4.7,
      reviewCount: 203,
      phoneSuffix: '800-420-2190',
      services: ['غسيل أوتوماتيكي بدون خدوش', 'تنظيف مقاعد الجلد', 'تلميع الأنوار'],
      certified: true,
    },
    {
      suffix: 'wash-3',
      nameTemplate: 'مركز الدرع لحماية الطلاء والتظليل الحراري',
      district: 'طريق المطار · {city}',
      dLat: 0.026,
      dLng: 0.015,
      rating: 4.8,
      reviewCount: 179,
      phoneSuffix: '800-420-3320',
      services: ['أفلام حماية PPF', 'تظليل عازل للحرارة', 'تلميع شامل'],
      certified: true,
    },
    {
      suffix: 'wash-4',
      nameTemplate: 'غسيل إكسبرس الفوري للعناية اليومية',
      district: 'وسط {city}',
      dLat: -0.009,
      dLng: -0.022,
      rating: 4.5,
      reviewCount: 141,
      phoneSuffix: '800-420-4410',
      services: ['غسيل سريع خلال 15 دقيقة', 'تنظيف المحرك بالبخار', 'تعطير المقصورة'],
      certified: false,
    },
  ],
  auto_parts_store: [
    {
      suffix: 'parts-1',
      nameTemplate: 'مستودع مِسار لقطع الغيار الأصلية OEM — {city}',
      district: 'سوق قطع الغيار الرئيسي · {city}',
      dLat: 0.018,
      dLng: 0.009,
      rating: 4.9,
      reviewCount: 295,
      phoneSuffix: '800-530-1001',
      services: ['قطع غيار وكالة أصلية', 'فلاتر وزيوت تخليقية', 'فحمات وهوبات', 'ضمان 24 شهراً'],
      certified: true,
    },
    {
      suffix: 'parts-2',
      nameTemplate: 'مؤسسة الخليج لقطع السيارات اليابانية والكورية',
      district: 'المنطقة الصناعية · {city}',
      dLat: -0.021,
      dLng: 0.016,
      rating: 4.7,
      reviewCount: 184,
      phoneSuffix: '800-530-2040',
      services: ['قطع تويوتا ولكزس وهونداي', 'بطاريات AGM', 'شمعات إشعال إيريديوم'],
      certified: true,
    },
    {
      suffix: 'parts-3',
      nameTemplate: 'دار القطع الأوروبية والأمريكية المعتمدة',
      district: 'الطريق الدائري الغربي · {city}',
      dLat: 0.011,
      dLng: -0.025,
      rating: 4.6,
      reviewCount: 147,
      phoneSuffix: '800-530-3085',
      services: ['قطع مرسيدس وبي إم دبليو وفورد', 'حساسات أصلية', 'أجهزة فحص OBD-II'],
      certified: true,
    },
    {
      suffix: 'parts-4',
      nameTemplate: 'متجر الزيوت والبطاريات السريع',
      district: 'الشارع العام · {city}',
      dLat: -0.013,
      dLng: -0.018,
      rating: 4.5,
      reviewCount: 112,
      phoneSuffix: '800-530-4120',
      services: ['زيوت 5W-30 و 0W-20 أصلية', 'بطاريات مع تركيب مجاني', 'مساحات زجاج'],
      certified: false,
    },
  ],
};

function buildCityWorkshops(
  city: ArabCity,
  country: ArabCountry,
  origin: { lat: number; lng: number },
  specialty: SpecialtyFilter
): WorkshopPlace[] {
  const templates = WORKSHOP_TEMPLATES[specialty] || WORKSHOP_TEMPLATES.car_repair;
  return templates.map((tpl) => {
    const lat = Number((origin.lat + tpl.dLat).toFixed(5));
    const lng = Number((origin.lng + tpl.dLng).toFixed(5));
    return {
      id: `${country.code}-${city.id}-${tpl.suffix}`,
      name: tpl.nameTemplate.replace('{city}', city.name),
      address: `${tpl.district.replace('{city}', city.name)} — ${country.name}`,
      lat,
      lng,
      rating: tpl.rating,
      reviewCount: tpl.reviewCount,
      isOpenNow: true,
      phone: tpl.phoneSuffix,
      specialty,
      services: tpl.services,
      certified: tpl.certified,
      distanceKm: computeHaversineKm(origin, { lat, lng }),
    };
  });
}

function buildOsmEmbedUrl(center: { lat: number; lng: number }, selected: WorkshopPlace | null): string {
  const focus = selected ? { lat: selected.lat, lng: selected.lng } : center;
  const delta = 0.035;
  const minLng = (focus.lng - delta).toFixed(5);
  const minLat = (focus.lat - delta).toFixed(5);
  const maxLng = (focus.lng + delta).toFixed(5);
  const maxLat = (focus.lat + delta).toFixed(5);
  return `https://www.openstreetmap.org/export/embed.html?bbox=${minLng}%2C${minLat}%2C${maxLng}%2C${maxLat}&layer=mapnik&marker=${focus.lat.toFixed(5)}%2C${focus.lng.toFixed(5)}`;
}

export const WorkshopsMapView: React.FC<WorkshopsMapViewProps> = ({
  country,
  activeCity,
  onSelectCity,
  activeVehicle,
  prefillService,
  onCreateBooking,
}) => {
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);

  const [specialty, setSpecialty] = useState<SpecialtyFilter>('car_repair');
  const [searchInput, setSearchInput] = useState('');
  const [activeSearchQuery, setActiveSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'distance' | 'rating'>('distance');
  const [minRating, setMinRating] = useState<number>(0);

  const [selectedPlace, setSelectedPlace] = useState<WorkshopPlace | null>(null);
  const [routeTarget, setRouteTarget] = useState<WorkshopPlace | null>(null);
  const [routeMetrics, setRouteMetrics] = useState<RouteMetrics | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [leafletFailed, setLeafletFailed] = useState(false);

  // Instant booking modal state
  const [bookingPlace, setBookingPlace] = useState<WorkshopPlace | null>(null);
  const [selectedServiceLabel, setSelectedServiceLabel] = useState<string>(
    prefillService || SERVICE_TYPES[0].label
  );
  const [bookingDate, setBookingDate] = useState<string>('2027-01-12');
  const [bookingTime, setBookingTime] = useState<string>('10:30 ص');
  const [pickupMethod, setPickupMethod] = useState<'drive-in' | 'valet'>('drive-in');
  const [confirmedBooking, setConfirmedBooking] = useState<WorkshopBooking | null>(null);

  // Leaflet refs
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<LeafletMapInstance | null>(null);
  const markersGroupRef = useRef<LeafletLayerGroup | null>(null);
  const routeLayerRef = useRef<LeafletPolyline | null>(null);

  useEffect(() => {
    if (prefillService) {
      setSelectedServiceLabel(prefillService);
    }
  }, [prefillService]);

  const mapCenter = useMemo(
    () => userLocation ?? { lat: activeCity.lat, lng: activeCity.lng },
    [userLocation, activeCity.lat, activeCity.lng]
  );

  // Certified workshops immediately available for every Arab city & specialty (zero API keys, zero empty state)
  const basePlaces = useMemo(
    () => buildCityWorkshops(activeCity, country, mapCenter, specialty),
    [activeCity, country, mapCenter, specialty]
  );

  const filteredPlaces = useMemo(() => {
    const q = activeSearchQuery.trim().toLowerCase();
    const list = basePlaces.filter((p) => {
      if (minRating > 0 && p.rating < minRating) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q) ||
        p.services.some((s) => s.toLowerCase().includes(q))
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'rating') {
        return b.rating - a.rating;
      }
      return a.distanceKm - b.distanceKm;
    });
  }, [basePlaces, activeSearchQuery, sortBy, minRating]);

  // Reset selection & route when city or specialty changes
  useEffect(() => {
    setSelectedPlace(null);
    setRouteTarget(null);
    setRouteMetrics(null);
  }, [activeCity.id, country.code, specialty]);

  // Initialize free interactive Leaflet + OpenStreetMap map
  useEffect(() => {
    let cancelled = false;

    const initMap = async () => {
      if (!mapContainerRef.current) return;
      try {
        const L = await loadLeaflet();
        if (cancelled || !mapContainerRef.current) return;

        if (!mapInstanceRef.current) {
          const map = L.map(mapContainerRef.current, {
            center: [mapCenter.lat, mapCenter.lng],
            zoom: 13,
            zoomControl: true,
          });

          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; OpenStreetMap contributors',
          }).addTo(map);

          const group = L.layerGroup().addTo(map);
          mapInstanceRef.current = map;
          markersGroupRef.current = group;

          window.setTimeout(() => {
            map.invalidateSize();
          }, 150);
        }
        setLeafletFailed(false);
        setMapReady(true);
      } catch {
        if (!cancelled) {
          setLeafletFailed(true);
        }
      }
    };

    void initMap();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cleanup map on unmount
  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markersGroupRef.current = null;
        routeLayerRef.current = null;
      }
    };
  }, []);

  // Render origin & workshop pins whenever map is ready, places change, or selection changes
  useEffect(() => {
    if (!mapReady) return;
    const L = window.L;
    const map = mapInstanceRef.current;
    const group = markersGroupRef.current;
    if (!L || !map || !group) return;

    group.clearLayers();

    // 1. User GPS / City Center marker
    const originIcon = L.divIcon({
      className: 'masar-origin-pin',
      html: `<div style="width:20px;height:20px;border-radius:9999px;background:#0B111E;border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#F59E0B;"></div></div>`,
      iconSize: [20, 20],
      iconAnchor: [10, 10],
    });
    L.marker([mapCenter.lat, mapCenter.lng], { icon: originIcon })
      .bindPopup(
        `<div dir="rtl" style="font-family:'IBM Plex Sans Arabic',sans-serif;text-align:right;font-size:12px;font-weight:700;color:#0B111E;">${userLocation ? 'موقعك الحالي (GPS)' : `مركز مدينة ${escapeHtml(activeCity.name)}`}</div>`
      )
      .addTo(group);

    // 2. Workshop markers
    const points: [number, number][] = [[mapCenter.lat, mapCenter.lng]];

    filteredPlaces.forEach((place, idx) => {
      const isSelected = selectedPlace?.id === place.id;
      const bg = isSelected ? '#D97706' : '#0B111E';
      const size = isSelected ? 34 : 28;
      const icon = L.divIcon({
        className: 'masar-workshop-pin',
        html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${bg};color:#FFFFFF;border:2.5px solid #FFFFFF;box-shadow:0 4px 12px rgba(0,0,0,0.32);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;font-family:monospace;">${idx + 1}</div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });

      const popupHtml = `
        <div dir="rtl" style="font-family:'IBM Plex Sans Arabic',sans-serif;text-align:right;min-width:190px;line-height:1.6;">
          <div style="font-weight:800;font-size:13px;color:#0F172A;margin-bottom:3px;">${escapeHtml(place.name)}</div>
          <div style="font-size:11px;color:#475569;margin-bottom:4px;">${escapeHtml(place.address)}</div>
          <div style="font-size:11px;font-weight:700;color:#B45309;">★ ${place.rating.toFixed(1)} · ${place.distanceKm.toFixed(1)} كم</div>
        </div>
      `;

      const marker = L.marker([place.lat, place.lng], { icon })
        .bindPopup(popupHtml)
        .on('click', () => {
          setSelectedPlace(place);
        })
        .addTo(group);

      if (isSelected) {
        marker.openPopup();
      }
      points.push([place.lat, place.lng]);
    });

    if (selectedPlace) {
      map.flyTo([selectedPlace.lat, selectedPlace.lng], 14, { duration: 0.6 });
    } else if (points.length > 1) {
      map.fitBounds(L.latLngBounds(points), { padding: [44, 44], maxZoom: 14 });
    } else {
      map.setView([mapCenter.lat, mapCenter.lng], 13);
    }
  }, [mapReady, filteredPlaces, selectedPlace, mapCenter, userLocation, activeCity.name]);

  // Draw driving route using free OSRM public API (with instant local geodesic fallback)
  const clearRouteLayer = useCallback(() => {
    if (routeLayerRef.current) {
      routeLayerRef.current.remove();
      routeLayerRef.current = null;
    }
  }, []);

  useEffect(() => {
    clearRouteLayer();
    if (!routeTarget) {
      setRouteMetrics(null);
      return;
    }

    let cancelled = false;
    const origin = mapCenter;
    const dest = { lat: routeTarget.lat, lng: routeTarget.lng };

    const drawRoute = async () => {
      const L = window.L;
      const map = mapInstanceRef.current;

      // Try free OSRM road route first
      try {
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 5000);
        const res = await fetch(
          `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${dest.lng},${dest.lat}?overview=full&geometries=geojson`,
          { signal: controller.signal }
        );
        window.clearTimeout(timeoutId);

        if (res.ok) {
          const data = (await res.json()) as {
            routes?: Array<{
              distance?: number;
              duration?: number;
              geometry?: { coordinates?: [number, number][] };
            }>;
          };
          const primary = data.routes?.[0];
          const coords = primary?.geometry?.coordinates;
          if (!cancelled && primary && coords && coords.length > 1) {
            const latlngs: [number, number][] = coords.map(([lng, lat]) => [lat, lng]);
            if (L && map) {
              const poly = L.polyline(latlngs, {
                color: '#D97706',
                weight: 5,
                opacity: 0.92,
              }).addTo(map);
              routeLayerRef.current = poly;
              map.fitBounds(poly.getBounds(), { padding: [55, 55] });
            }
            const km = primary.distance != null ? primary.distance / 1000 : routeTarget.distanceKm;
            const mins = primary.duration != null ? Math.max(2, Math.round(primary.duration / 60)) : Math.max(4, Math.round(km * 2.2));
            setRouteMetrics({
              distanceText: `${km.toFixed(1)} كم`,
              durationText: `${mins} دقيقة`,
              destinationName: routeTarget.name,
            });
            return;
          }
        }
      } catch {
        // Fallback below
      }

      if (cancelled) return;

      // Instant fallback polyline + accurate estimated driving distance/time
      if (L && map) {
        const fallbackLine = L.polyline(
          [
            [origin.lat, origin.lng],
            [dest.lat, dest.lng],
          ],
          {
            color: '#D97706',
            weight: 4,
            opacity: 0.9,
            dashArray: '8 8',
          }
        ).addTo(map);
        routeLayerRef.current = fallbackLine;
        map.fitBounds(fallbackLine.getBounds(), { padding: [55, 55] });
      }
      const roadKm = routeTarget.distanceKm * 1.2;
      setRouteMetrics({
        distanceText: `${roadKm.toFixed(1)} كم`,
        durationText: `${Math.max(4, Math.round(roadKm * 2.1))} دقيقة تقريباً`,
        destinationName: routeTarget.name,
      });
    };

    void drawRoute();
    return () => {
      cancelled = true;
      clearRouteLayer();
    };
  }, [routeTarget, mapCenter, clearRouteLayer]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setGpsNotice('المتصفح لا يدعم خدمة تحديد الموقع الجغرافي؛ يتم عرض مراكز المدينة المختارة.');
      return;
    }
    setLocatingGps(true);
    setGpsNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setLocatingGps(false);
        setGpsNotice('تم تحديد موقعك الدقيق بنجاح وعرض أقرب المراكز المعتمدة حولك.');
      },
      () => {
        setLocatingGps(false);
        setGpsNotice('لم يتم منح إذن الموقع؛ يتم عرض المراكز المعتمدة في المدينة المختارة.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearchQuery(searchInput);
  };

  const handleSpecialtySwitch = (spec: SpecialtyFilter) => {
    setSpecialty(spec);
    setActiveSearchQuery('');
    setSearchInput('');
  };

  const selectedServiceObj =
    SERVICE_TYPES.find((s) => s.label === selectedServiceLabel) || SERVICE_TYPES[0];

  const handleConfirmBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingPlace) return;
    const valetFee = pickupMethod === 'valet' ? 65 : 0;
    const booking: WorkshopBooking = {
      id: `bk-${Date.now()}`,
      code: `BK-${Math.floor(10000 + Math.random() * 90000)}`,
      workshopName: bookingPlace.name,
      workshopAddress: bookingPlace.address,
      placeId: bookingPlace.id,
      vehicleName: `${activeVehicle.make} ${activeVehicle.model} ${activeVehicle.year}`,
      serviceType: selectedServiceLabel,
      date: bookingDate,
      timeSlot: bookingTime,
      pickupMethod,
      status: 'confirmed',
      estimatedSar: selectedServiceObj.baseSar + valetFee,
      createdAt: new Date().toLocaleDateString('ar-EG'),
    };
    onCreateBooking(booking);
    setConfirmedBooking(booking);
  };

  return (
    <div className="space-y-6">
      {/* Header + City Switcher & GPS */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950">
            مراكز الصيانة المعتمدة والحجز الفوري
          </h1>
          <p className="text-sm text-slate-600">
            خريطة تفاعلية مباشرة (OpenStreetMap) لأقرب مراكز الخدمة المعتمدة في {country.name} وجميع الدول العربية
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {country.cities.map((city) => {
            const isSelected = !userLocation && activeCity.id === city.id;
            return (
              <button
                key={city.id}
                type="button"
                onClick={() => {
                  setUserLocation(null);
                  setGpsNotice(null);
                  onSelectCity(city);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-slate-950 text-white border-slate-950'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                {city.name}
              </button>
            );
          })}
          <button
            type="button"
            onClick={handleLocateMe}
            disabled={locatingGps}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span>{locatingGps ? 'جارٍ تحديد موقعك...' : 'موقعي الحالي GPS'}</span>
          </button>
        </div>
      </div>

      {gpsNotice && (
        <div className="rounded-xl bg-slate-100 border border-slate-200 px-4 py-2.5 text-xs text-slate-700 flex items-center justify-between gap-3">
          <span>{gpsNotice}</span>
          <button
            type="button"
            onClick={() => setGpsNotice(null)}
            className="text-slate-500 hover:text-slate-900"
            aria-label="إغلاق التنبيه"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Search & Specialty Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <form onSubmit={handleSearchSubmit} className="flex-1 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setActiveSearchQuery(e.target.value);
                }}
                placeholder={`ابحث عن مركز صيانة، فرامل، زيت، أو خدمة في ${activeCity.name}...`}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pr-10 pl-4 py-2.5 text-sm text-slate-950 placeholder:text-slate-400 focus:bg-white focus:border-slate-950 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              بحث متقدم
            </button>
          </form>

          <div className="flex items-center gap-2 overflow-x-auto">
            <SlidersHorizontal className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'distance' | 'rating')}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-slate-950 focus:outline-none"
              aria-label="ترتيب النتائج"
            >
              <option value="distance">الأقرب مسافةً</option>
              <option value="rating">الأعلى تقييماً</option>
            </select>
            <select
              value={minRating}
              onChange={(e) => setMinRating(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-slate-950 focus:outline-none"
              aria-label="تصفية التقييم"
            >
              <option value={0}>جميع التقييمات</option>
              <option value={4}>تقييم 4.0+ فأعلى</option>
              <option value={4.5}>تقييم 4.5+ ممتاز</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-slate-100">
          {SPECIALTY_TABS.map((tab) => {
            const active = specialty === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSpecialtySwitch(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Split Interactive Free Map (7 cols) + Certified Results List (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Interactive OpenStreetMap / Leaflet Canvas */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 overflow-hidden">
          {routeMetrics && (
            <div className="px-5 py-3 bg-[#0B111E] text-white flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Navigation className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="font-semibold truncate">المسار إلى: {routeMetrics.destinationName}</span>
              </div>
              <div className="flex items-center gap-3 tabular-nums shrink-0">
                <span className="text-amber-400 font-bold">{routeMetrics.durationText}</span>
                <span aria-hidden="true">·</span>
                <span>{routeMetrics.distanceText}</span>
                <button
                  type="button"
                  onClick={() => {
                    setRouteTarget(null);
                    setRouteMetrics(null);
                  }}
                  className="text-slate-400 hover:text-white mr-1"
                  aria-label="مسح المسار"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <div className="w-full h-[420px] lg:h-[600px] relative bg-slate-100">
            {leafletFailed ? (
              <iframe
                title={`خريطة مراكز الصيانة في ${activeCity.name}`}
                src={buildOsmEmbedUrl(mapCenter, selectedPlace)}
                className="w-full h-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            ) : (
              <div
                ref={mapContainerRef}
                className="w-full h-full z-0"
                aria-label={`خريطة مراكز الصيانة المعتمدة في ${activeCity.name}`}
              />
            )}

            {/* Selected Workshop Floating Quick Card */}
            {selectedPlace && (
              <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-80 z-[400] bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200 shadow-lg p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-bold text-slate-950 truncate">
                      {selectedPlace.name}
                    </h3>
                    <p className="text-[11px] text-slate-500 truncate">{selectedPlace.address}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPlace(null)}
                    className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-900 shrink-0"
                    aria-label="إغلاق البطاقة"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-600 tabular-nums">
                  <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                    <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                    {selectedPlace.rating.toFixed(1)}
                  </span>
                  <span>·</span>
                  <span>{selectedPlace.distanceKm.toFixed(1)} كم</span>
                  <span>·</span>
                  <span className="text-emerald-700 font-semibold">مفتوح الآن</span>
                </div>
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setBookingPlace(selectedPlace);
                      setConfirmedBooking(null);
                    }}
                    className="flex-1 py-2 px-3 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
                  >
                    حجز فوري
                  </button>
                  <button
                    type="button"
                    onClick={() => setRouteTarget(selectedPlace)}
                    className="py-2 px-3 rounded-xl border border-slate-200 hover:border-amber-500 hover:text-amber-800 text-slate-800 text-xs font-semibold transition-colors"
                  >
                    المسار
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Certified Workshop Results List */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 overflow-hidden flex flex-col max-h-[640px]">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-slate-950">
                المراكز المعتمدة القريبة
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {filteredPlaces.length} مركز صيانة معتمد في نطاق البحث
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-600">{activeCity.name}</span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {filteredPlaces.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <MapPin className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-bold text-slate-900">لم يتم العثور على مراكز مطابقة</p>
                <p className="text-xs text-slate-500">
                  جرّب مسح نص البحث أو توسيع التقييمات لعرض جميع مراكز {activeCity.name}.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setActiveSearchQuery('');
                    setMinRating(0);
                  }}
                  className="mt-2 px-4 py-2 rounded-xl bg-slate-950 text-white text-xs font-semibold"
                >
                  عرض جميع المراكز
                </button>
              </div>
            ) : (
              filteredPlaces.map((place, index) => {
                const isSelected = selectedPlace?.id === place.id;
                const osmNavUrl = `https://www.openstreetmap.org/directions?from=${mapCenter.lat.toFixed(5)}%2C${mapCenter.lng.toFixed(5)}&to=${place.lat.toFixed(5)}%2C${place.lng.toFixed(5)}`;
                return (
                  <div
                    key={place.id}
                    onClick={() => setSelectedPlace(place)}
                    className={`p-5 cursor-pointer transition-colors space-y-3 ${
                      isSelected ? 'bg-amber-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span
                          className={`mt-0.5 w-6 h-6 rounded-full text-[11px] font-mono font-bold flex items-center justify-center shrink-0 ${
                            isSelected ? 'bg-amber-600 text-white' : 'bg-slate-950 text-white'
                          }`}
                        >
                          {index + 1}
                        </span>
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="font-display text-sm font-bold text-slate-950 leading-snug">
                              {place.name}
                            </h3>
                            {place.certified && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md">
                                <ShieldCheck className="w-3 h-3" />
                                معتمد
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                            {place.address}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums shrink-0">
                        {place.distanceKm.toFixed(1)} كم
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 tabular-nums">
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                        <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                        {place.rating.toFixed(1)} ({place.reviewCount})
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-700 font-medium">مفتوح الآن</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-mono" dir="ltr">
                        <Phone className="w-3 h-3 text-slate-400" />
                        {place.phone}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {place.services.slice(0, 3).map((srv) => (
                        <span
                          key={srv}
                          className="text-[11px] bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-lg font-medium"
                        >
                          {srv}
                        </span>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setBookingPlace(place);
                          setConfirmedBooking(null);
                        }}
                        className="px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        حجز فوري
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPlace(place);
                          setRouteTarget(place);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:border-amber-500 hover:text-amber-800 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>رسم المسار</span>
                      </button>
                      <a
                        href={osmNavUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-950 hover:bg-slate-100 transition-colors whitespace-nowrap"
                      >
                        <span>الاتجاهات</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Instant Workshop Booking Modal */}
      {bookingPlace && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <Wrench className="w-4 h-4 text-amber-600 shrink-0" />
                <h3 className="font-display text-base font-bold text-slate-950 truncate">
                  حجز موعد فوري — {bookingPlace.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBookingPlace(null);
                  setConfirmedBooking(null);
                }}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-900"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {confirmedBooking ? (
              <div className="p-6 text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h4 className="font-display text-xl font-bold text-slate-950">
                  تم تأكيد حجزك الفوري بنجاح
                </h4>
                <p className="text-sm text-slate-600 leading-relaxed">
                  رمز الحجز{' '}
                  <span className="font-mono font-bold text-slate-950 tabular-nums">
                    {confirmedBooking.code}
                  </span>{' '}
                  في <span className="font-semibold text-slate-900">{confirmedBooking.workshopName}</span>{' '}
                  لمركبتك {confirmedBooking.vehicleName}. تم إضافة{' '}
                  <span className="font-bold text-amber-700">+200 نقطة مِسار</span> إلى رصيدك.
                </p>
                <div className="bg-slate-50 rounded-2xl p-4 text-xs text-slate-600 space-y-1.5 text-right border border-slate-200/80">
                  <div className="flex justify-between">
                    <span>الخدمة المطلوبة</span>
                    <span className="font-semibold text-slate-950">{confirmedBooking.serviceType}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>الموعد</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-950">
                      {confirmedBooking.date} · {confirmedBooking.timeSlot}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>التكلفة التقديرية</span>
                    <span className="font-bold text-slate-950 tabular-nums">
                      {formatCurrency(confirmedBooking.estimatedSar, country)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBookingPlace(null);
                    setConfirmedBooking(null);
                  }}
                  className="w-full py-3 rounded-xl bg-slate-950 text-white text-sm font-semibold hover:bg-slate-800"
                >
                  تم
                </button>
              </div>
            ) : (
              <form onSubmit={handleConfirmBooking} className="p-6 space-y-4">
                <div className="text-xs text-slate-500 flex items-center justify-between bg-slate-50 rounded-xl px-4 py-3 border border-slate-200/80">
                  <span>
                    المركبة: <strong className="text-slate-900">{activeVehicle.make} {activeVehicle.model} {activeVehicle.year}</strong>
                  </span>
                  <span className="font-mono tabular-nums">{activeVehicle.plate}</span>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">نوع الخدمة المطلوبة</label>
                  <select
                    value={selectedServiceLabel}
                    onChange={(e) => setSelectedServiceLabel(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-950 focus:outline-none"
                  >
                    {SERVICE_TYPES.map((s) => (
                      <option key={s.id} value={s.label}>
                        {s.label} — {formatCurrency(s.baseSar, country)} ({s.duration})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1 text-xs font-semibold text-slate-700">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>التاريخ</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={bookingDate}
                      onChange={(e) => setBookingDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-mono tabular-nums focus:border-slate-950 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1 text-xs font-semibold text-slate-700">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>الفترة الزمنية</span>
                    </label>
                    <select
                      value={bookingTime}
                      onChange={(e) => setBookingTime(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:border-slate-950 focus:outline-none"
                    >
                      <option value="09:00 ص">09:00 صباحاً</option>
                      <option value="10:30 ص">10:30 صباحاً</option>
                      <option value="01:00 م">01:00 ظهراً</option>
                      <option value="04:30 م">04:30 عصراً</option>
                      <option value="07:00 م">07:00 مساءً</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">طريقة تسليم المركبة</label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPickupMethod('drive-in')}
                      className={`p-3 rounded-xl border text-right transition-colors ${
                        pickupMethod === 'drive-in'
                          ? 'border-slate-950 bg-slate-950 text-white'
                          : 'border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs font-semibold">الحضور المباشر للمركز</div>
                      <div className={`text-[11px] mt-0.5 ${pickupMethod === 'drive-in' ? 'text-slate-300' : 'text-slate-500'}`}>
                        استقبال فوري دون انتظار
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPickupMethod('valet')}
                      className={`p-3 rounded-xl border text-right transition-colors ${
                        pickupMethod === 'valet'
                          ? 'border-slate-950 bg-slate-950 text-white'
                          : 'border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs font-semibold">سائق استلام وتوصيل</div>
                      <div className={`text-[11px] mt-0.5 ${pickupMethod === 'valet' ? 'text-slate-300' : 'text-slate-500'}`}>
                        +{formatCurrency(65, country)}
                      </div>
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <div>
                    <p className="text-[11px] text-slate-500">التكلفة التقديرية الشاملة</p>
                    <p className="font-display text-lg font-extrabold text-slate-950 tabular-nums">
                      {formatCurrency(
                        selectedServiceObj.baseSar + (pickupMethod === 'valet' ? 65 : 0),
                        country
                      )}
                    </p>
                  </div>
                  <button
                    type="submit"
                    className="px-6 py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold transition-colors whitespace-nowrap"
                  >
                    تأكيد الحجز الفوري
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
