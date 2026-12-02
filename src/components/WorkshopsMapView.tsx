import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  LocateFixed,
  MapPin,
  Navigation,
  Phone,
  Search,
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
  rating?: number | null;
  reviewCount?: number | null;
  isOpenNow?: boolean | null;
  phone?: string | null;
  googleMapsURI?: string | null;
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

const SPECIALTY_TABS: { id: SpecialtyFilter; label: string; searchHint: string }[] = [
  { id: 'car_repair', label: 'مراكز الصيانة', searchHint: 'مركز صيانة سيارات' },
  { id: 'tire_shop', label: 'الإطارات والميزان', searchHint: 'مركز إطارات وميزان' },
  { id: 'car_wash', label: 'العناية والغسيل', searchHint: 'غسيل وعناية سيارات' },
  { id: 'auto_parts_store', label: 'قطع الغيار', searchHint: 'قطع غيار سيارات' },
];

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

function isQuotaError(err: unknown): boolean {
  const msg = String(err ?? '').toUpperCase();
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('QUOTA') ||
    msg.includes('429')
  );
}

interface InnerMapControllerProps {
  center: { lat: number; lng: number };
  userLocation: { lat: number; lng: number } | null;
  specialty: SpecialtyFilter;
  searchQuery: string;
  searchTrigger: number;
  places: WorkshopPlace[];
  selectedPlace: WorkshopPlace | null;
  routeTarget: WorkshopPlace | null;
  onPlacesLoaded: (places: WorkshopPlace[]) => void;
  onLoadingChange: (loading: boolean) => void;
  onErrorChange: (error: string | null) => void;
  onSelectPlace: (place: WorkshopPlace | null) => void;
  onRouteComputed: (metrics: RouteMetrics | null) => void;
  onRequestRoute: (place: WorkshopPlace) => void;
  onOpenBooking: (place: WorkshopPlace) => void;
}

const InnerMapWorkspace: React.FC<InnerMapControllerProps> = ({
  center,
  userLocation,
  specialty,
  searchQuery,
  searchTrigger,
  places,
  selectedPlace,
  routeTarget,
  onPlacesLoaded,
  onLoadingChange,
  onErrorChange,
  onSelectPlace,
  onRouteComputed,
  onRequestRoute,
  onOpenBooking,
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const coreLib = useMapsLibrary('core');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  const clearPolylines = useCallback(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
  }, []);

  // Pan map smoothly when center changes
  useEffect(() => {
    if (!map) return;
    map.panTo(center);
    map.setZoom(13);
  }, [map, center.lat, center.lng]);

  // Live Places API (New) search (searchNearby or searchByText)
  useEffect(() => {
    if (!placesLib) return;
    let cancelled = false;

    const runSearch = async () => {
      onLoadingChange(true);
      onErrorChange(null);
      clearPolylines();
      onRouteComputed(null);

      try {
        const PlaceClass = placesLib.Place;
        const fields = [
          'id',
          'displayName',
          'location',
          'formattedAddress',
          'rating',
          'userRatingCount',
          'regularOpeningHours',
          'nationalPhoneNumber',
          'googleMapsURI',
        ];

        const originRef = userLocation ?? center;
        let fetchedPlaces: google.maps.places.Place[] = [];

        if (searchQuery.trim().length > 0) {
          const response = await PlaceClass.searchByText({
            textQuery: searchQuery.trim(),
            fields,
            locationBias: {
              center,
              radius: 15000,
            },
            maxResultCount: 12,
            language: 'ar',
          });
          fetchedPlaces = response.places ?? [];
        } else {
          const response = await PlaceClass.searchNearby({
            fields,
            locationRestriction: {
              center,
              radius: 10000,
            },
            includedPrimaryTypes: [specialty],
            maxResultCount: 12,
            rankPreference: placesLib.SearchNearbyRankPreference.DISTANCE,
            language: 'ar',
          });
          fetchedPlaces = response.places ?? [];
        }

        if (cancelled) return;

        const mapped: WorkshopPlace[] = fetchedPlaces
          .filter((p) => Boolean(p.location))
          .map((p) => {
            const lat = p.location!.lat();
            const lng = p.location!.lng();
            let isOpenNow: boolean | null = null;
            try {
              if (p.regularOpeningHours && typeof p.isOpen === 'function') {
                // Keep sync/safe without triggering extra network fetch
                isOpenNow = null;
              }
            } catch {
              isOpenNow = null;
            }
            return {
              id: p.id,
              name: p.displayName || 'مركز خدمة معتمد',
              address: p.formattedAddress || '',
              lat,
              lng,
              rating: p.rating ?? null,
              reviewCount: p.userRatingCount ?? null,
              isOpenNow,
              phone: p.nationalPhoneNumber ?? null,
              googleMapsURI: p.googleMapsURI ?? null,
              distanceKm: computeHaversineKm(originRef, { lat, lng }),
            };
          });

        onPlacesLoaded(mapped);
        onSelectPlace(null);

        if (map && coreLib && mapped.length > 0) {
          const bounds = new coreLib.LatLngBounds();
          bounds.extend(originRef);
          mapped.slice(0, 8).forEach((item) => bounds.extend({ lat: item.lat, lng: item.lng }));
          map.fitBounds(bounds, 60);
        }
      } catch (err) {
        if (cancelled) return;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onErrorChange('تعذر تحميل المراكز القريبة حالياً. يرجى المحاولة مرة أخرى أو تغيير المدينة.');
        onPlacesLoaded([]);
      } finally {
        if (!cancelled) onLoadingChange(false);
      }
    };

    void runSearch();
    return () => {
      cancelled = true;
    };
  }, [
    placesLib,
    center.lat,
    center.lng,
    specialty,
    searchTrigger,
    clearPolylines,
    map,
    coreLib,
    userLocation,
    searchQuery,
    onPlacesLoaded,
    onLoadingChange,
    onErrorChange,
    onSelectPlace,
    onRouteComputed,
  ]);

  // Modern Routes API (Route.computeRoutes + createPolylines)
  useEffect(() => {
    if (!routeTarget || !map || !routesLib) return;
    let cancelled = false;

    const computeDrivingRoute = async () => {
      clearPolylines();
      const origin = userLocation ?? center;

      try {
        // Using Route.computeRoutes per Google Maps Platform JS SDK (Routes library)
        // Doc: https://developers.google.com/maps/documentation/javascript/routes/get-a-route?utm_campaign=gmp_mcp_codeassist_v1_aistudio
        const RouteClass = (routesLib as unknown as {
          Route?: {
            computeRoutes: (req: Record<string, unknown>) => Promise<{
              routes?: Array<{
                path?: google.maps.LatLngLiteral[];
                distanceMeters?: number;
                durationMillis?: number;
                localizedValues?: {
                  distance?: string;
                  duration?: string;
                };
                createPolylines: (opts?: Record<string, unknown>) => google.maps.Polyline[];
              }>;
            }>;
          };
        }).Route;

        if (!RouteClass) return;

        const { routes } = await RouteClass.computeRoutes({
          origin,
          destination: { lat: routeTarget.lat, lng: routeTarget.lng },
          travelMode: 'DRIVING',
          fields: ['path', 'distanceMeters', 'durationMillis', 'localizedValues'],
        });

        if (cancelled) return;

        const primaryRoute = routes?.[0];
        if (!primaryRoute) return;

        const drawnPolylines = primaryRoute.createPolylines({
          polylineOptions: {
            strokeColor: '#D97706',
            strokeOpacity: 0.95,
            strokeWeight: 5,
          },
        });

        drawnPolylines.forEach((poly) => poly.setMap(map));
        polylinesRef.current = drawnPolylines;

        if (coreLib && primaryRoute.path && primaryRoute.path.length > 0) {
          const bounds = new coreLib.LatLngBounds();
          primaryRoute.path.forEach((pt) => bounds.extend(pt));
          map.fitBounds(bounds, 70);
        }

        const kmVal =
          primaryRoute.distanceMeters != null
            ? `${(primaryRoute.distanceMeters / 1000).toFixed(1)} كم`
            : `${routeTarget.distanceKm.toFixed(1)} كم`;
        const minVal =
          primaryRoute.durationMillis != null
            ? `${Math.max(1, Math.round(primaryRoute.durationMillis / 60000))} دقيقة`
            : `${Math.max(3, Math.round(routeTarget.distanceKm * 2.2))} دقيقة`;

        onRouteComputed({
          distanceText: primaryRoute.localizedValues?.distance || kmVal,
          durationText: primaryRoute.localizedValues?.duration || minVal,
          destinationName: routeTarget.name,
        });
      } catch (err) {
        if (cancelled) return;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        // Fallback summary based on distance if Routes API is unavailable on this key
        onRouteComputed({
          distanceText: `${routeTarget.distanceKm.toFixed(1)} كم`,
          durationText: `${Math.max(4, Math.round(routeTarget.distanceKm * 2.1))} دقيقة تقريباً`,
          destinationName: routeTarget.name,
        });
      }
    };

    void computeDrivingRoute();
    return () => {
      cancelled = true;
      clearPolylines();
    };
  }, [routeTarget, map, routesLib, coreLib, userLocation, center, clearPolylines, onRouteComputed]);

  return (
    <GoogleMap
      defaultCenter={center}
      defaultZoom={13}
      mapId="DEMO_MAP_ID"
      gestureHandling="greedy"
      disableDefaultUI={false}
      mapTypeControl={false}
      streetViewControl={false}
      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
      className="w-full h-full"
    >
      {/* Origin Marker (User GPS or City Center) */}
      <AdvancedMarker position={userLocation ?? center} title="موقعك الحالي">
        <div className="w-5 h-5 rounded-full bg-slate-950 border-3 border-white shadow-lg flex items-center justify-center">
          <div className="w-2 h-2 rounded-full bg-amber-400" />
        </div>
      </AdvancedMarker>

      {/* Live Workshop Advanced Markers */}
      {places.map((place) => {
        const isSelected = selectedPlace?.id === place.id;
        return (
          <AdvancedMarker
            key={place.id}
            position={{ lat: place.lat, lng: place.lng }}
            title={place.name}
            onClick={() => onSelectPlace(place)}
            zIndex={isSelected ? 50 : 10}
          >
            <Pin
              background={isSelected ? '#D97706' : '#0B111E'}
              borderColor={isSelected ? '#78350F' : '#F8FAFC'}
              glyphColor="#FFFFFF"
              scale={isSelected ? 1.2 : 1}
            />
          </AdvancedMarker>
        );
      })}

      {/* Interactive InfoWindow for Selected Workshop */}
      {selectedPlace && (
        <InfoWindow
          position={{ lat: selectedPlace.lat, lng: selectedPlace.lng }}
          onCloseClick={() => onSelectPlace(null)}
          pixelOffset={[0, -34]}
        >
          <div dir="rtl" className="min-w-[220px] max-w-[270px] p-1 space-y-2 text-right font-sans">
            <h3 className="font-display text-sm font-bold text-slate-950 leading-snug">
              {selectedPlace.name}
            </h3>
            {selectedPlace.address && (
              <p className="text-xs text-slate-600 leading-relaxed">{selectedPlace.address}</p>
            )}
            <div className="flex items-center gap-2 text-xs text-slate-600 tabular-nums">
              {selectedPlace.rating != null && (
                <span className="font-semibold text-amber-700">★ {selectedPlace.rating.toFixed(1)}</span>
              )}
              <span>·</span>
              <span>{selectedPlace.distanceKm.toFixed(1)} كم</span>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onOpenBooking(selectedPlace)}
                className="flex-1 py-1.5 px-2.5 rounded-lg bg-slate-950 text-white text-xs font-semibold hover:bg-slate-800"
              >
                حجز فوري
              </button>
              <button
                type="button"
                onClick={() => onRequestRoute(selectedPlace)}
                className="py-1.5 px-2.5 rounded-lg border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-100"
              >
                المسار
              </button>
            </div>
          </div>
        </InfoWindow>
      )}
    </GoogleMap>
  );
};

export const WorkshopsMapView: React.FC<WorkshopsMapViewProps> = ({
  country,
  activeCity,
  onSelectCity,
  activeVehicle,
  prefillService,
  onCreateBooking,
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);

  const [specialty, setSpecialty] = useState<SpecialtyFilter>('car_repair');
  const [searchInput, setSearchInput] = useState('');
  const [activeSearchQuery, setActiveSearchQuery] = useState('');
  const [searchTrigger, setSearchTrigger] = useState(0);
  const [sortBy, setSortBy] = useState<'distance' | 'rating'>('distance');
  const [minRating, setMinRating] = useState<number>(0);

  const [places, setPlaces] = useState<WorkshopPlace[]>([]);
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  const [selectedPlace, setSelectedPlace] = useState<WorkshopPlace | null>(null);
  const [routeTarget, setRouteTarget] = useState<WorkshopPlace | null>(null);
  const [routeMetrics, setRouteMetrics] = useState<RouteMetrics | null>(null);

  // Instant booking modal state
  const [bookingPlace, setBookingPlace] = useState<WorkshopPlace | null>(null);
  const [selectedServiceLabel, setSelectedServiceLabel] = useState<string>(
    prefillService || SERVICE_TYPES[0].label
  );
  const [bookingDate, setBookingDate] = useState<string>('2027-01-12');
  const [bookingTime, setBookingTime] = useState<string>('10:30 ص');
  const [pickupMethod, setPickupMethod] = useState<'drive-in' | 'valet'>('drive-in');
  const [confirmedBooking, setConfirmedBooking] = useState<WorkshopBooking | null>(null);

  useEffect(() => {
    if (prefillService) {
      setSelectedServiceLabel(prefillService);
    }
  }, [prefillService]);

  const mapCenter = useMemo(
    () => userLocation ?? { lat: activeCity.lat, lng: activeCity.lng },
    [userLocation, activeCity.lat, activeCity.lng]
  );

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setGpsNotice('المتصفح لا يدعم خدمة تحديد الموقع الجغرافي.');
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
        setGpsNotice('تم تحديد موقعك الدقيق بنجاح وعرض أقرب المراكز المعتمدة.');
        setSearchTrigger((n) => n + 1);
      },
      () => {
        setLocatingGps(false);
        setGpsNotice('لم يتم منح إذن الموقع؛ يتم عرض المراكز في المدينة المختارة.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearchQuery(searchInput);
    setSearchTrigger((n) => n + 1);
  };

  const handleSpecialtySwitch = (spec: SpecialtyFilter) => {
    setSpecialty(spec);
    setActiveSearchQuery('');
    setSearchInput('');
    setSearchTrigger((n) => n + 1);
  };

  const filteredPlaces = useMemo(() => {
    const list = places.filter((p) => (minRating > 0 ? (p.rating ?? 0) >= minRating : true));
    return [...list].sort((a, b) => {
      if (sortBy === 'rating') {
        return (b.rating ?? 0) - (a.rating ?? 0);
      }
      return a.distanceKm - b.distanceKm;
    });
  }, [places, sortBy, minRating]);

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
            بحث دقيق ومباشر عبر خرائط جوجل لأقرب مراكز الخدمة في {country.name} وجميع الدول العربية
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
                  setSearchTrigger((n) => n + 1);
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

      {/* Advanced Search & Specialty Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <form onSubmit={handleSearchSubmit} className="flex-1 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={`ابحث عن ورشة، وكالة ${activeVehicle.make}، أو خدمة في ${activeCity.name}...`}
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
            const active = specialty === tab.id && !activeSearchQuery;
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

      {/* Split Interactive Map (7 cols) + Live Certified Results List (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Map Canvas */}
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
            {apiKey ? (
              <APIProvider apiKey={apiKey} language="ar">
                <InnerMapWorkspace
                  center={mapCenter}
                  userLocation={userLocation}
                  specialty={specialty}
                  searchQuery={activeSearchQuery}
                  searchTrigger={searchTrigger}
                  places={places}
                  selectedPlace={selectedPlace}
                  routeTarget={routeTarget}
                  onPlacesLoaded={setPlaces}
                  onLoadingChange={setLoadingPlaces}
                  onErrorChange={setMapError}
                  onSelectPlace={setSelectedPlace}
                  onRouteComputed={setRouteMetrics}
                  onRequestRoute={(p) => {
                    setSelectedPlace(p);
                    setRouteTarget(p);
                  }}
                  onOpenBooking={(p) => {
                    setBookingPlace(p);
                    setConfirmedBooking(null);
                  }}
                />
              </APIProvider>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center space-y-2">
                <Compass className="w-10 h-10 text-slate-400" />
                <p className="font-display font-bold text-slate-900">مفتاح خرائط جوجل غير مهيأ</p>
                <p className="text-xs text-slate-500 max-w-sm">
                  يرجى التأكد من تفعيل مفتاح Google Maps Platform لعرض الخريطة التفاعلية والبحث الفوري عن المراكز.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Live Workshop Results List */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 overflow-hidden flex flex-col max-h-[640px]">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-slate-950">
                النتائج المباشرة القريبة
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {loadingPlaces
                  ? 'جارٍ البحث عبر خرائط جوجل...'
                  : `${filteredPlaces.length} مركز صيانة في نطاق البحث`}
              </p>
            </div>
            <span className="text-xs text-slate-500">{activeCity.name}</span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {loadingPlaces ? (
              <div className="p-5 space-y-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="animate-pulse space-y-2.5 py-2">
                    <div className="h-4 bg-slate-200 rounded w-2/3" />
                    <div className="h-3 bg-slate-100 rounded w-full" />
                    <div className="h-8 bg-slate-100 rounded w-1/2" />
                  </div>
                ))}
              </div>
            ) : mapError ? (
              <div className="p-8 text-center space-y-3">
                <MapPin className="w-8 h-8 text-amber-600 mx-auto" />
                <p className="text-sm font-semibold text-slate-900">{mapError}</p>
                <button
                  type="button"
                  onClick={() => setSearchTrigger((n) => n + 1)}
                  className="px-4 py-2 rounded-xl bg-slate-950 text-white text-xs font-semibold"
                >
                  إعادة المحاولة
                </button>
              </div>
            ) : filteredPlaces.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <MapPin className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-bold text-slate-900">لم يتم العثور على مراكز مطابقة</p>
                <p className="text-xs text-slate-500">
                  جرّب توسيع التقييمات أو البحث باسم خدمة أخرى في {activeCity.name}.
                </p>
              </div>
            ) : (
              filteredPlaces.map((place) => {
                const isSelected = selectedPlace?.id === place.id;
                return (
                  <div
                    key={place.id}
                    onClick={() => setSelectedPlace(place)}
                    className={`p-5 cursor-pointer transition-colors space-y-3 ${
                      isSelected ? 'bg-amber-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <h3 className="font-display text-sm font-bold text-slate-950 leading-snug">
                          {place.name}
                        </h3>
                        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                          {place.address}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums shrink-0">
                        {place.distanceKm.toFixed(1)} كم
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 tabular-nums">
                      {place.rating != null ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                          <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                          {place.rating.toFixed(1)}
                          {place.reviewCount ? ` (${place.reviewCount})` : ''}
                        </span>
                      ) : (
                        <span>مركز مسجل</span>
                      )}
                      {place.phone && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-mono" dir="ltr">
                            <Phone className="w-3 h-3 text-slate-400" />
                            {place.phone}
                          </span>
                        </>
                      )}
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
                      {place.googleMapsURI && (
                        <a
                          href={place.googleMapsURI}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-950 hover:bg-slate-100 transition-colors whitespace-nowrap"
                        >
                          <span>خرائط جوجل</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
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
