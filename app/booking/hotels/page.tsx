'use client';

import { moneyDigits, roundPaise } from '@/lib/money';
import { useCallback, useEffect, useState, Suspense, useMemo } from 'react';
import { Pagination, ResultsBusy } from '@/components/Results/Pagination';
import type { ResultPage } from '@/lib/results-api';
import { useResultPage } from '@/lib/use-result-page';
import { useResultPageSize } from '@/contexts/PreferencesContext';
import {
  BookButton,
  FilterCheckbox,
  FilterPanel,
  FilterSection as KitFilterSection,
  RESULT_CARD,
  ResultsEmpty,
  ResultsLoader,
  SortTabs,
  SummaryBar,
} from '@/components/Results/ui';
import { useSearchParams, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { authFetch } from '@/lib/api';
import { useRequireAuth } from '@/contexts/AuthContext';
import HotelStars from '@/components/HotelResults/HotelStars';
import { useHotelShortlist } from '@/lib/hotel-shortlist';
import {
  Car, Trees, CigaretteOff, Waves, Wifi, Utensils, Dumbbell, Sparkles,
  Wind, Coffee, Bath, Tv, Bell, Briefcase, Baby, Dog, Accessibility,
  ParkingCircle, ShieldCheck, Snowflake, Plane, Bus, CreditCard, Check,
  MapPin, X,
  type LucideIcon,
  CalendarDays,
  BedDouble,
  Share2,
  AlertTriangle,
  Building2,
  SlidersHorizontal,
  Star,
  Wallet,
} from 'lucide-react';

const HotelMap = dynamic(() => import('@/components/HotelMap/HotelMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-gray-100 text-gray-500 text-sm">
      Loading map…
    </div>
  ),
});

function getFacilityIcon(name: string): LucideIcon {
  const n = name.toLowerCase();
  if (n.includes('parking')) return n.includes('valet') ? Car : ParkingCircle;
  if (n.includes('garden') || n.includes('outdoor')) return Trees;
  if (n.includes('non smoking') || n.includes('non-smoking')) return CigaretteOff;
  if (n.includes('pool') || n.includes('swim')) return Waves;
  if (n.includes('internet') || n.includes('wifi') || n.includes('wi-fi')) return Wifi;
  if (n.includes('restaurant') || n.includes('dining') || n.includes('breakfast')) return Utensils;
  if (n.includes('gym') || n.includes('fitness')) return Dumbbell;
  if (n.includes('spa') || n.includes('massage')) return Sparkles;
  if (n.includes('air condition') || n.includes('ac ')) return Snowflake;
  if (n.includes('hair') || n.includes('dryer')) return Wind;
  if (n.includes('coffee') || n.includes('tea')) return Coffee;
  if (n.includes('bath') || n.includes('shower') || n.includes('toilet')) return Bath;
  if (n.includes('tv') || n.includes('television')) return Tv;
  if (n.includes('reception') || n.includes('concierge') || n.includes('front desk')) return Bell;
  if (n.includes('business') || n.includes('meeting')) return Briefcase;
  if (n.includes('child') || n.includes('kid') || n.includes('baby')) return Baby;
  if (n.includes('pet')) return Dog;
  if (n.includes('wheelchair') || n.includes('accessib')) return Accessibility;
  if (n.includes('safe') || n.includes('security')) return ShieldCheck;
  if (n.includes('airport') || n.includes('shuttle')) return Plane;
  if (n.includes('transport') || n.includes('bus')) return Bus;
  if (n.includes('card') || n.includes('payment')) return CreditCard;
  return Check;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1';

interface HotelRate {
  total: number;
  netPrice?: number;
  baseRate: number;
  currency: string;
}

interface Hotel {
  id: string;
  name: string;
  starRating: number;
  address: string;
  distance: number;
  heroImage: string;
  images: string[];
  facilities: Array<{ id: number; name: string }>;
  geoCode: { lat: number; long: number };
  userReview: { count: number; rating: number } | null;
  rate: HotelRate | null;
  isRefundable: boolean | null;
  freeBreakfast: boolean | null;
  freeCancellation: boolean | null;
  isSoldOut: boolean;
  payAtHotel: boolean | null;
  chainName: string | null;
  propertyType: string;
}

interface HotelOption {
  label: string;
  value: string;
  count: number;
}

/** Sidebar options, computed by the server from the whole result list. */
interface HotelFacets {
  starCounts: Record<number, number>;
  amenities: HotelOption[];
  chains: HotelOption[];
  propertyTypes: HotelOption[];
  /** max -1 = no upper bound */
  priceBands: Array<{ min: number; max: number; label: string; count: number }>;
  /** Hotels of this search on the user's shortlist. */
  shortlisted?: number;
}

type HotelResultPage = ResultPage<Hotel, HotelFacets>;

interface SearchResponse {
  resultId: string;
  searchId: string; // Benzy searchId
  searchTracingKey: string; // Benzy TUI
  destinationCountryCode: string;
  checkIn: string; // MM/DD/YYYY (Benzy format)
  checkOut: string;
  locationName: string;
  /** Page 1; filters/sort/pages come from GET /hotels/results/:resultId. */
  page: HotelResultPage;
  total: number;
  currency: string;
}

type SortType = 'featured' | 'rating' | 'price';

// ── Helpers ──

function ratingLabel(r: number): string {
  if (r >= 4.5) return 'Excellent';
  if (r >= 4.0) return 'Very Good';
  if (r >= 3.5) return 'Good';
  if (r >= 3.0) return 'Average';
  return 'Poor';
}

// Rating badges carry white text, so each tier is dark enough for 4.5:1
// (the old 500/600 shades were 2.2-3.2:1 and hard to read).
function ratingColor(r: number): string {
  if (r >= 4.0) return 'bg-green-800';
  if (r >= 3.5) return 'bg-green-700';
  if (r >= 3.0) return 'bg-amber-700';
  return 'bg-orange-700';
}

function fmt(amount: number, currency = 'INR'): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    ...moneyDigits(amount),
  }).format(amount);
}

function formatDate(d: string): string {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
  });
}

// ── Stars follow the guest rating (whole point = full star, .1-.9 = half; see HotelStars) ──
function Stars({ rating }: { rating: number | null | undefined }) {
  return <HotelStars rating={rating} size="xs" />;
}

// ── Sidebar Checkbox / Filter Section: the shared Results kit ──
function Checkbox({ checked, onChange, label, count }: { checked: boolean; onChange: () => void; label: string; count?: number }) {
  return (
    <FilterCheckbox
      checked={checked}
      onChange={onChange}
      label={<span className="block truncate">{label}</span>}
      meta={typeof count === 'number' ? `(${count})` : undefined}
    />
  );
}

// Long lists start closed (collapsible), everything else is always open.
function FilterSection({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  return (
    <KitFilterSection title={title} collapsible={!defaultOpen} defaultOpen={defaultOpen}>
      {children}
    </KitFilterSection>
  );
}

// ── Hotel Card ──
function HotelCard({
  hotel,
  currency,
  searchId,
  searchTracingKey,
  destinationCountryCode,
  benzyCheckIn,
  benzyCheckOut,
  checkIn,
  checkOut,
  nights,
  roomsParam,
  shortlisted,
  onToggleShortlist,
}: {
  shortlisted: boolean;
  onToggleShortlist: () => void;
  hotel: Hotel;
  currency: string;
  searchId: string;
  searchTracingKey: string;
  destinationCountryCode: string;
  benzyCheckIn: string;
  benzyCheckOut: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  roomsParam: string;
}) {
  const router = useRouter();
  const total = hotel.rate?.total ?? 0;
  const baseRate = hotel.rate?.baseRate ?? 0;
  // baseRate is the MRP (published/original), total is the after-discount price
  const hasSavings = baseRate > total && total > 0;
  const savings = hasSavings ? baseRate - total : 0;
  // Benzy's rate.total is the whole stay for all rooms, taxes included.
  const perNight = total > 0 && nights > 0 ? roundPaise(total / nights) : 0;
  const roomCount = (() => {
    try { const r = JSON.parse(roomsParam); return Array.isArray(r) && r.length > 0 ? r.length : 1; } catch { return 1; }
  })();

  const topFacilities = (hotel.facilities || []).slice(0, 5);

  function goToRooms() {
    const params = new URLSearchParams({
      searchId,
      hotelId: hotel.id,
      checkIn,
      checkOut,
      searchTracingKey,
      destinationCountryCode,
      benzyCheckIn,
      benzyCheckOut,
      rooms: roomsParam,
    });
    router.push(`/booking/hotels/rooms?${params.toString()}`);
  }

  return (
    <div className={`${RESULT_CARD} flex overflow-hidden h-[240px]`}>
      {/* Image */}
      <div className="w-48 flex-shrink-0 relative bg-gray-100 h-full">
        {hotel.heroImage ? (
          <img
            src={hotel.heroImage}
            alt={hotel.name}
            className="w-full h-full object-cover"
            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-300">
            <svg className="w-14 h-14" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-2 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
        )}
        {hotel.isSoldOut && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <span className="text-white font-bold text-xs bg-red-600 px-2 py-1 rounded">SOLD OUT</span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-1 p-4 gap-3 min-w-0 overflow-hidden">
        {/* Left: info */}
        <div className="flex-1 min-w-0">
          {/* Name + stars */}
          <div className="flex items-start gap-2 flex-wrap">
            <h3 className="font-bold text-gray-900 text-base leading-tight">{hotel.name}</h3>
            <Stars rating={hotel.userReview?.rating} />
          </div>

          {/* Address */}
          <div className="flex items-start gap-1 mt-1">
            <svg className="w-3.5 h-3.5 text-gray-400 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
            </svg>
            <p className="text-xs text-gray-500 line-clamp-1">{hotel.address}</p>
          </div>

          {/* Distance */}
          {hotel.distance > 0 && (
            <p className="text-xs text-(--color-links) mt-0.5">{hotel.distance.toFixed(1)} km from city centre</p>
          )}

          {/* Facilities */}
          {topFacilities.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {topFacilities.map((f, i) => {
                const Icon = getFacilityIcon(f.name);
                return (
                  <span key={`${f.id}-${f.name}-${i}`} className="flex items-center gap-1 text-xs text-gray-600 bg-gray-50 border border-gray-200 px-2 py-0.5 rounded">
                    <Icon className="w-3 h-3" />
                    {f.name}
                  </span>
                );
              })}
            </div>
          )}

          {/* Badges */}
          <div className="flex flex-wrap gap-1.5 mt-2">
            {hotel.freeBreakfast && (
              <span className="flex items-center gap-1 text-xs bg-orange-50 text-orange-700 border border-orange-200 px-2 py-0.5 rounded">
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M3 4a1 1 0 011-1h12a1 1 0 011 1v2a1 1 0 01-1 1H4a1 1 0 01-1-1V4zm0 4h14v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8z" />
                </svg>
                Breakfast Available
              </span>
            )}
            {hotel.freeCancellation && (
              <span className="text-xs bg-green-50 text-green-700 border border-green-200 px-2 py-0.5 rounded">Free Cancellation</span>
            )}
            {hotel.payAtHotel && (
              <span className="text-xs bg-blue-50 text-(--color-secondary-button) border border-blue-200 px-2 py-0.5 rounded">Pay at Hotel</span>
            )}
          </div>

          {/* Stay info */}
          <p className="text-xs text-gray-500 mt-2">
            {formatDate(checkIn)} – {formatDate(checkOut)} · {nights} Night{nights !== 1 ? 's' : ''} · {roomCount} Room{roomCount !== 1 ? 's' : ''}
          </p>
        </div>

        {/* Right: rating + price */}
        <div className="flex flex-col items-end justify-between flex-shrink-0 ml-2" style={{ minWidth: 150 }}>
          {/* Rating */}
          {hotel.userReview ? (
            <div className="flex flex-col items-end gap-0.5">
              <div className="flex items-center gap-1.5">
                <div className="text-right">
                  <div className="text-xs font-semibold text-gray-700">{ratingLabel(hotel.userReview.rating)}</div>
                  <div className="text-xs text-gray-500">{hotel.userReview.count.toLocaleString()} ratings</div>
                </div>
                <div className={`w-9 h-9 rounded flex items-center justify-center text-white font-bold text-sm ${ratingColor(hotel.userReview.rating)}`}>
                  {hotel.userReview.rating.toFixed(1)}
                </div>
              </div>
            </div>
          ) : <div />}

          {/* Price block */}
          <div className="text-right mt-2">
            {hotel.rate ? (
              <>
                {hasSavings && (
                  <div className="text-xs text-gray-500 line-through">{fmt(baseRate, currency)}</div>
                )}
                <div className="text-2xl font-bold text-gray-900">{fmt(total, currency)}</div>
                {hotel.rate.netPrice != null && (
                  <div className="text-sm text-gray-700">Net Price: {fmt(hotel.rate.netPrice, currency)}</div>
                )}
                <div className="text-xs text-gray-500">
                  for {nights} night{nights !== 1 ? 's' : ''}{roomCount > 1 ? `, ${roomCount} rooms` : ''} · incl. taxes
                </div>
                {nights > 1 && perNight > 0 && (
                  <div className="text-xs text-gray-400">{fmt(perNight, currency)} per night</div>
                )}
                {hasSavings && (
                  <div className="flex items-center justify-end gap-1 mt-0.5">
                    <span className="text-xs text-green-700 font-semibold">You Saved {fmt(savings, currency)}</span>
                    <svg className="w-3.5 h-3.5 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  </div>
                )}
                <div className="mt-2">
                  <BookButton onClick={goToRooms} disabled={hotel.isSoldOut}>
                    {hotel.isSoldOut ? 'Sold Out' : 'Select Room'}
                  </BookButton>
                </div>
                <button
                  type="button"
                  onClick={onToggleShortlist}
                  aria-pressed={shortlisted}
                  aria-label={shortlisted ? `Remove ${hotel.name} from your shortlist` : `Add ${hotel.name} to your shortlist`}
                  className={`mt-1.5 w-full flex items-center justify-center gap-1 text-xs transition-colors py-1 ${
                    shortlisted ? 'text-red-600 font-semibold hover:text-red-700' : 'text-gray-500 hover:text-red-500'
                  }`}
                >
                  <svg className="w-3.5 h-3.5" fill={shortlisted ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                  </svg>
                  {shortlisted ? 'Shortlisted' : 'Shortlist'}
                </button>
              </>
            ) : (
              <div className="flex flex-col items-end gap-2">
                <span className="text-sm text-gray-500 italic">Price unavailable</span>
                <BookButton onClick={goToRooms} disabled={hotel.isSoldOut}>
                  {hotel.isSoldOut ? 'Sold Out' : 'Check Rooms'}
                </BookButton>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Compact Hotel Card (used in map view) ──
function CompactHotelCard({
  hotel,
  currency,
  selected,
  onSelect,
  onBook,
}: {
  hotel: Hotel;
  currency: string;
  selected: boolean;
  onSelect: () => void;
  onBook: () => void;
}) {
  const total = hotel.rate?.total ?? 0;
  const baseRate = hotel.rate?.baseRate ?? 0;
  const hasSavings = baseRate > total && total > 0;
  const savings = hasSavings ? baseRate - total : 0;

  return (
    <div
      onClick={onSelect}
      className={`bg-white rounded border transition-all cursor-pointer flex overflow-hidden flex-shrink-0 ${
        selected ? 'border-(--color-ink) ring-2 ring-(--color-ink)/30 shadow-md' : 'border-gray-200 hover:shadow-sm'
      }`}
    >
      {/* Thumbnail */}
      <div className="w-24 flex-shrink-0 bg-gray-100 relative">
        {hotel.heroImage ? (
          <img
            src={hotel.heroImage}
            alt={hotel.name}
            className="w-full h-full object-cover"
            style={{ minHeight: 100 }}
            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
          />
        ) : (
          <div className="w-full h-full min-h-[100px] flex items-center justify-center text-gray-300">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-2 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
        )}
        {hotel.isSoldOut && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <span className="text-white font-bold text-[10px] bg-red-600 px-1.5 py-0.5 rounded">SOLD OUT</span>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 p-2 min-w-0 flex flex-col">
        <div className="flex items-start gap-1 flex-wrap">
          <h3 className="font-bold text-gray-900 text-xs leading-tight line-clamp-1">{hotel.name}</h3>
          <Stars rating={hotel.userReview?.rating} />
        </div>
        <p className="text-[11px] text-gray-500 line-clamp-1 mt-0.5">{hotel.address}</p>

        <div className="mt-auto flex items-end justify-between pt-1.5 gap-2">
          <div className="flex flex-col items-start min-w-0">
            {hotel.userReview && (
              <div className="flex items-center gap-1">
                <span className={`text-[10px] text-white font-bold px-1.5 py-0.5 rounded ${ratingColor(hotel.userReview.rating)}`}>
                  {hotel.userReview.rating.toFixed(1)}
                </span>
                <span className="text-[10px] text-gray-500">{ratingLabel(hotel.userReview.rating)}</span>
              </div>
            )}
            {hotel.rate && (
              <div className="mt-0.5">
                {hasSavings && (
                  <span className="text-[10px] text-gray-500 line-through mr-1">{fmt(baseRate, currency)}</span>
                )}
                <span className="text-sm font-bold text-gray-900">{fmt(total, currency)}</span>
                {hotel.rate.netPrice != null && (
                  <div className="text-[10px] text-gray-600">Net Price: {fmt(hotel.rate.netPrice, currency)}</div>
                )}
                {hasSavings && (
                  <div className="text-[10px] text-green-700 font-semibold">Saved {fmt(savings, currency)}</div>
                )}
              </div>
            )}
          </div>
          <button
            onClick={(e) => { e.stopPropagation(); onBook(); }}
            disabled={hotel.isSoldOut}
            className="px-2.5 py-1.5 bg-(--color-accent) hover:bg-(--color-accent-hover) disabled:bg-gray-400 text-white text-[11px] font-bold rounded transition-colors flex-shrink-0"
          >
            {hotel.isSoldOut ? 'Sold' : 'Select Room'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Sidebar ──
function Sidebar({
  facets,
  onShowMap,
  starFilter, setStarFilter,
  minRating, setMinRating,
  priceRange, setPriceRange,
  amenities, setAmenities,
  chainFilter, setChainFilter,
  propertyTypeFilter, setPropertyTypeFilter,
  freeCancellation, setFreeCancellation,
  breakfast, setBreakfast,
  nameSearch, setNameSearch,
  shortlistedOnly, setShortlistedOnly,
  hasShortlist,
}: {
  /** The user has shortlisted at least one hotel (anywhere). */
  hasShortlist: boolean;
  shortlistedOnly: boolean;
  setShortlistedOnly: (v: boolean) => void;
  facets: HotelFacets;
  onShowMap: () => void;
  starFilter: number[];
  setStarFilter: (v: number[]) => void;
  minRating: number;
  setMinRating: (v: number) => void;
  priceRange: [number, number] | null;
  setPriceRange: (v: [number, number] | null) => void;
  amenities: string[];
  setAmenities: (v: string[]) => void;
  chainFilter: string[];
  setChainFilter: (v: string[]) => void;
  propertyTypeFilter: string[];
  setPropertyTypeFilter: (v: string[]) => void;
  freeCancellation: boolean;
  setFreeCancellation: (v: boolean) => void;
  breakfast: boolean;
  setBreakfast: (v: boolean) => void;
  nameSearch: string;
  setNameSearch: (v: string) => void;
}) {
  // Options come from the server (facets of the whole result list); the
  // selection goes back to it as query params.
  const [showAllAmenities, setShowAllAmenities] = useState(false);
  const starCounts = facets.starCounts;
  const amenityOptions = facets.amenities;
  const chainOptions = facets.chains;
  const propertyTypeOptions = facets.propertyTypes;
  const priceOptions = facets.priceBands;

  function toggleStar(s: number) {
    setStarFilter(starFilter.includes(s) ? starFilter.filter(x => x !== s) : [...starFilter, s]);
  }

  function toggleAmenity(v: string) {
    setAmenities(amenities.includes(v) ? amenities.filter(x => x !== v) : [...amenities, v]);
  }

  function toggleChain(v: string) {
    setChainFilter(chainFilter.includes(v) ? chainFilter.filter(x => x !== v) : [...chainFilter, v]);
  }

  function togglePropertyType(v: string) {
    setPropertyTypeFilter(propertyTypeFilter.includes(v) ? propertyTypeFilter.filter(x => x !== v) : [...propertyTypeFilter, v]);
  }

  function selectPriceRange(min: number, max: number) {
    const key: [number, number] = [min, max];
    if (priceRange && priceRange[0] === min && priceRange[1] === max) {
      setPriceRange(null);
    } else {
      setPriceRange(key);
    }
  }

  return (
    <aside className="space-y-3">
      {/* See Map View */}
      <button
        onClick={onShowMap}
        className="w-full h-12 flex items-center justify-center gap-2 rounded-2xl border border-(--color-tertiary-button) shadow-sm transition-all hover:brightness-[0.97] group relative overflow-hidden"
      >
        {/* Stylized map illustration */}
        <svg
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 240 48"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden
        >
          {/* Land base */}
          <rect width="240" height="48" fill="#f4ecd6" />
          {/* Water bay top-right */}
          <path d="M198 0 Q192 10 204 18 Q220 16 240 20 L240 0 Z" fill="#a8cbe6" />
          {/* Park bottom-left */}
          <path d="M0 30 Q15 26 30 30 Q46 32 56 40 Q50 48 30 48 L0 48 Z" fill="#bcd5ae" />
          {/* Park top-center */}
          <circle cx="152" cy="8" r="6" fill="#bcd5ae" />
          <circle cx="162" cy="12" r="4" fill="#bcd5ae" opacity="0.85" />
          {/* Building clusters */}
          <g fill="#d8c8a5">
            <rect x="60" y="4" width="7" height="6" />
            <rect x="70" y="4" width="9" height="8" />
            <rect x="82" y="5" width="6" height="6" />
            <rect x="91" y="4" width="10" height="8" />
            <rect x="104" y="5" width="6" height="6" />
            <rect x="75" y="30" width="10" height="8" />
            <rect x="88" y="28" width="8" height="10" />
            <rect x="100" y="30" width="6" height="8" />
            <rect x="110" y="28" width="10" height="10" />
            <rect x="170" y="30" width="9" height="8" />
            <rect x="183" y="28" width="7" height="10" />
            <rect x="194" y="30" width="11" height="8" />
            <rect x="210" y="28" width="8" height="8" />
            <rect x="222" y="30" width="10" height="8" />
          </g>
          {/* Diagonal avenue */}
          <line x1="-4" y1="48" x2="60" y2="-2" stroke="white" strokeWidth="1.5" opacity="0.85" />
          {/* Primary horizontal road */}
          <line x1="0" y1="22" x2="240" y2="22" stroke="white" strokeWidth="3" />
          {/* Primary vertical road */}
          <line x1="125" y1="0" x2="125" y2="48" stroke="white" strokeWidth="3" />
          {/* Secondary roads */}
          <line x1="0" y1="14" x2="105" y2="14" stroke="white" strokeWidth="1.5" />
          <line x1="170" y1="40" x2="240" y2="40" stroke="white" strokeWidth="1.5" />
          <line x1="55" y1="0" x2="55" y2="22" stroke="white" strokeWidth="1.5" />
          <line x1="90" y1="0" x2="90" y2="22" stroke="white" strokeWidth="1.5" />
          <line x1="107" y1="22" x2="107" y2="48" stroke="white" strokeWidth="1.5" />
          <line x1="170" y1="22" x2="170" y2="48" stroke="white" strokeWidth="1.5" />
          <line x1="205" y1="22" x2="205" y2="48" stroke="white" strokeWidth="1.5" />
          {/* Navigation route (dashed red) */}
          <path
            d="M20 40 Q55 32 90 22 Q130 16 180 12"
            stroke="#EF5A24"
            strokeWidth="1.5"
            strokeDasharray="3 2"
            fill="none"
            opacity="0.7"
          />
          <circle cx="180" cy="12" r="2" fill="#EF5A24" opacity="0.75" />
        </svg>
        {/* Soft white scrim so label stays readable */}
        <span className="absolute inset-0 bg-white/30 group-hover:bg-white/20 transition-colors" />
        <MapPin
          className="w-4 h-4 text-(--color-accent) relative z-10"
          style={{ filter: 'drop-shadow(0 1px 1px rgba(255,255,255,0.9))' }}
        />
        <span
          className="font-bold text-sm text-(--color-ink) tracking-wide relative z-10"
          style={{ textShadow: '0 1px 2px rgba(255,255,255,0.95)' }}
        >
          SEE MAP VIEW
        </span>
      </button>

      <FilterPanel>
        {/* Hotel Name Search */}
        <FilterSection title="Hotel Name">
          <div className="flex items-center border border-(--color-tertiary-button) rounded-xl px-3 py-2 gap-1.5 focus-within:border-(--color-links) focus-within:ring-2 focus-within:ring-(--color-links)/15">
            <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={nameSearch}
              onChange={e => setNameSearch(e.target.value)}
              placeholder="Search by hotel name"
              className="text-xs flex-1 outline-none text-gray-800 placeholder-gray-400"
            />
          </div>
        </FilterSection>

        {/* Popular Filters */}
        <FilterSection title="Popular Filter">
          {/* Shown once a hotel in this search is shortlisted (or the filter is on). */}
          {(hasShortlist || (facets.shortlisted ?? 0) > 0 || shortlistedOnly) && (
            <Checkbox
              checked={shortlistedOnly}
              onChange={() => setShortlistedOnly(!shortlistedOnly)}
              label="Shortlisted"
              count={(facets.shortlisted ?? 0) > 0 ? facets.shortlisted : undefined}
            />
          )}
          <Checkbox checked={freeCancellation} onChange={() => setFreeCancellation(!freeCancellation)} label="Free Cancellation" />
          <Checkbox checked={breakfast} onChange={() => setBreakfast(!breakfast)} label="Breakfast Available" />
        </FilterSection>

        {/* Customer Ratings */}
        <FilterSection title="Customer Ratings">
          {[{ label: '4.5 & Above Excellent', val: 4.5 }, { label: '4 & Above Very Good', val: 4.0 }, { label: '3.5 & Above Good', val: 3.5 }].map(({ label, val }) => (
            <Checkbox
              key={val}
              checked={minRating === val}
              onChange={() => setMinRating(minRating === val ? 0 : val)}
              label={label}
            />
          ))}
        </FilterSection>

        {/* Star Rating - same stars as the cards: full stars of the guest rating (4.3 = 4 stars) */}
        <FilterSection title="Star Rating">
          {[5, 4, 3, 2, 1].map(s => (
            <FilterCheckbox
              key={s}
              checked={starFilter.includes(s)}
              onChange={() => toggleStar(s)}
              label={<Stars rating={s} />}
              meta={`(${starCounts[s] || 0})`}
            />
          ))}
        </FilterSection>

        {/* Price Range */}
        <FilterSection title="Price Range">
          {priceOptions.map((opt, i) => {
            const min = opt.min ?? 0;
            const max = opt.max ?? -1;
            const selected = priceRange ? priceRange[0] === min && priceRange[1] === max : false;
            return (
              <Checkbox
                key={i}
                checked={selected}
                onChange={() => selectPriceRange(min, max)}
                label={opt.label}
              />
            );
          })}
        </FilterSection>

        {/* Amenities */}
        {amenityOptions.length > 0 && (
          <FilterSection title="Amenities" defaultOpen={false}>
            {(showAllAmenities ? amenityOptions : amenityOptions.slice(0, 8)).map((a, i) => (
              <Checkbox
                key={i}
                checked={amenities.includes(a.value)}
                onChange={() => toggleAmenity(a.value)}
                label={a.label}
                count={a.count}
              />
            ))}
            {amenityOptions.length > 8 && (
              <button
                onClick={() => setShowAllAmenities(!showAllAmenities)}
                className="text-xs text-(--color-links) hover:underline mt-1 font-medium"
              >
                {showAllAmenities ? 'Show less' : `Show ${amenityOptions.length - 8} more`}
              </button>
            )}
          </FilterSection>
        )}

        {/* Property Type */}
        {propertyTypeOptions.length > 0 && (
          <FilterSection title="Property Type" defaultOpen={false}>
            {propertyTypeOptions.map((p, i) => (
              <Checkbox
                key={i}
                checked={propertyTypeFilter.includes(p.value)}
                onChange={() => togglePropertyType(p.value)}
                label={p.label}
                count={p.count}
              />
            ))}
          </FilterSection>
        )}

        {/* Hotel Chain */}
        {chainOptions.length > 0 && (
          <FilterSection title="Hotel Chain" defaultOpen={false}>
            {chainOptions.map((c, i) => (
              <Checkbox
                key={i}
                checked={chainFilter.includes(c.value)}
                onChange={() => toggleChain(c.value)}
                label={c.label}
                count={c.count}
              />
            ))}
          </FilterSection>
        )}
      </FilterPanel>
    </aside>
  );
}

const MAP_VIEW = { view: 'map' } as const;

const HOTEL_SORTS = [
  { key: 'featured', label: 'Featured', icon: Sparkles },
  { key: 'rating', label: 'Top Rated', icon: Star },
  { key: 'price', label: 'Lowest Price', icon: Wallet },
] as const satisfies readonly { key: SortType; label: string; icon: LucideIcon }[];

// ── Main Results ──
function HotelResults() {
  const { isAuthenticated, isLoading: authLoading } = useRequireAuth();
  const searchParams = useSearchParams();
  const router = useRouter();

  const locationId = searchParams.get('locationId') || '';
  const locationName = searchParams.get('locationName') || '';
  const lat = searchParams.get('lat') || '';
  const long = searchParams.get('long') || '';
  const checkIn = searchParams.get('checkIn') || '';
  const checkOut = searchParams.get('checkOut') || '';
  const roomsParam = searchParams.get('rooms') || '[{"adults":1,"children":0,"childAges":[]}]';
  const destinationCountryCode = searchParams.get('destinationCountryCode') || 'IN';

  const [results, setResults] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [nameSearch, setNameSearch] = useState('');
  const [starFilter, setStarFilter] = useState<number[]>([]);
  const [minRating, setMinRating] = useState(0);
  const [priceRange, setPriceRange] = useState<[number, number] | null>(null);
  const [amenities, setAmenities] = useState<string[]>([]);
  const [chainFilter, setChainFilter] = useState<string[]>([]);
  const [propertyTypeFilter, setPropertyTypeFilter] = useState<string[]>([]);
  const [freeCancellation, setFreeCancellation] = useState(false);
  const [breakfast, setBreakfast] = useState(false);
  const [shortlistedOnly, setShortlistedOnly] = useState(false);
  const shortlist = useHotelShortlist();
  const [sort, setSort] = useState<SortType>('featured');
  const [showMap, setShowMap] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [selectedHotelId, setSelectedHotelId] = useState<string | null>(null);
  // Bumped to re-run the search when the stored results expire.
  const [searchNonce, setSearchNonce] = useState(0);

  const nights = checkIn && checkOut
    ? Math.max(1, Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000))
    : 1;

  const rooms = useMemo(() => {
    try { return JSON.parse(roomsParam); } catch { return [{ adults: 1, children: 0 }]; }
  }, [roomsParam]);

  const totalGuests = rooms.reduce((s: number, r: { adults: number; children: number }) => s + r.adults + r.children, 0);

  // Search - single synchronous POST, no polling, no Redis handoff.
  useEffect(() => {
    if (authLoading || !isAuthenticated) return;
    if (!lat || !long || !checkIn || !checkOut) {
      setError('Missing search parameters.');
      setLoading(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    const search = async () => {
      setLoading(true);
      setError('');
      setResults(null);
      try {
        const res = await authFetch(`${API_URL}/hotels/search`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            locationId,
            locationName,
            lat,
            long,
            checkIn,
            checkOut,
            rooms,
            nationality: 'IN',
            countryOfResidence: 'IN',
            destinationCountryCode,
          }),
          signal: controller.signal,
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error((err as { message?: string }).message || `Search failed (${res.status})`);
        }
        const data = await res.json() as SearchResponse;
        if (cancelled) return;
        setResults(data);
      } catch (e) {
        if (cancelled || (e instanceof DOMException && e.name === 'AbortError')) return;
        setError(e instanceof Error ? e.message : 'Search failed. Please try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    search();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [authLoading, isAuthenticated, locationId, lat, long, checkIn, checkOut, roomsParam, locationName, destinationCountryCode, searchNonce]);

  // Filters + sort go to the server (defaults left out); the list and map are
  // answered from the stored search, never by re-searching.
  const query = useMemo(
    () => ({
      sort: sort === 'featured' ? undefined : sort,
      name: nameSearch.trim() || undefined,
      stars: starFilter,
      minRating: minRating || undefined,
      priceMin: priceRange ? priceRange[0] : undefined,
      priceMax: priceRange ? priceRange[1] : undefined,
      freeCancellation,
      breakfast,
      amenities,
      chains: chainFilter,
      propertyTypes: propertyTypeFilter,
      // The server reads the saved shortlist itself (shortlisted first under
      // "featured"), so a Shortlist click doesn't reshuffle the page under the cursor.
      shortlistedOnly,
    }),
    [sort, nameSearch, starFilter, minRating, priceRange, freeCancellation, breakfast, amenities, chainFilter, propertyTypeFilter, shortlistedOnly],
  );
  const reSearch = useCallback(() => setSearchNonce((n) => n + 1), []);
  const perPage = useResultPageSize('hotels');
  const list = useResultPage<Hotel, HotelFacets>({
    kind: 'hotels',
    initial: results?.page ?? null,
    query,
    onExpired: reSearch,
    pageSize: perPage.pageSize,
  });
  // Map view: every matching hotel (pins), fetched only while the map is open.
  const map = useResultPage<Hotel, HotelFacets>({
    kind: 'hotels',
    initial: results?.page ?? null,
    query,
    fixed: MAP_VIEW,
    enabled: showMap,
    initialAnswers: false,
    onExpired: reSearch,
  });
  const listPage = list.data;
  const displayed = (showMap ? map.data?.items : listPage?.items) ?? [];
  const matching = (showMap ? map.data?.total : listPage?.total) ?? 0;
  const listError = showMap ? map.error : list.error;

  const hasActiveFilters = nameSearch || starFilter.length > 0 || minRating > 0 || priceRange || freeCancellation || breakfast || amenities.length > 0 || chainFilter.length > 0 || propertyTypeFilter.length > 0 || shortlistedOnly;

  function clearFilters() {
    setShortlistedOnly(false);
    setNameSearch('');
    setStarFilter([]);
    setMinRating(0);
    setPriceRange(null);
    setFreeCancellation(false);
    setBreakfast(false);
    setAmenities([]);
    setChainFilter([]);
    setPropertyTypeFilter([]);
  }

  function goToRoomsFor(hotelId: string) {
    if (!results) return;
    const params = new URLSearchParams({
      searchId: results.searchId,
      hotelId,
      checkIn,
      checkOut,
      searchTracingKey: results.searchTracingKey,
      destinationCountryCode: results.destinationCountryCode,
      benzyCheckIn: results.checkIn,
      benzyCheckOut: results.checkOut,
      rooms: roomsParam,
    });
    router.push(`/booking/hotels/rooms?${params.toString()}`);
  }

  // Rendered in the desktop column and in the mobile drawer.
  const sidebar = listPage ? (
    <Sidebar
      facets={listPage.facets}
      onShowMap={() => {
        setShowMobileFilters(false);
        setShowMap(true);
      }}
      starFilter={starFilter} setStarFilter={setStarFilter}
      minRating={minRating} setMinRating={setMinRating}
      priceRange={priceRange} setPriceRange={setPriceRange}
      amenities={amenities} setAmenities={setAmenities}
      chainFilter={chainFilter} setChainFilter={setChainFilter}
      propertyTypeFilter={propertyTypeFilter} setPropertyTypeFilter={setPropertyTypeFilter}
      freeCancellation={freeCancellation} setFreeCancellation={setFreeCancellation}
      breakfast={breakfast} setBreakfast={setBreakfast}
      nameSearch={nameSearch} setNameSearch={setNameSearch}
      shortlistedOnly={shortlistedOnly} setShortlistedOnly={setShortlistedOnly}
      hasShortlist={shortlist.ids.length > 0}
    />
  ) : null;

  return (
    <div className="min-h-screen bg-(--color-background)">
      {/* ── Top Bar ── */}
      <SummaryBar
        modifyHref="/?tab=hotel#booking"
        fields={[
          { label: 'Destination', icon: MapPin, value: locationName || 'Hotels' },
          { label: 'Check-In', icon: CalendarDays, value: formatDate(checkIn), sub: `${nights} Night${nights !== 1 ? 's' : ''}` },
          { label: 'Check-Out', icon: CalendarDays, value: formatDate(checkOut) },
          {
            label: 'Rooms & Guests',
            icon: BedDouble,
            value: `${rooms.length} Room${rooms.length !== 1 ? 's' : ''}`,
            sub: `${totalGuests} Guest${totalGuests !== 1 ? 's' : ''}`,
          },
        ]}
        extra={
          <button
            type="button"
            aria-label="Share search"
            className="rounded-full border border-(--color-tertiary-button) p-2 text-(--color-inactive) transition-colors hover:border-(--color-links) hover:text-(--color-links)"
          >
            <Share2 className="h-4 w-4" />
          </button>
        }
      />

      {/* ── Body ── */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4">
        {/* Loading */}
        {loading && (
          <ResultsLoader
            title={`Searching hotels in ${locationName}...`}
            subtitle="Comparing prices from multiple providers for the best rates."
          />
        )}

        {/* Error */}
        {!loading && error && (
          <ResultsEmpty
            icon={AlertTriangle}
            title="Search Failed"
            message={error}
            action={{ label: 'Modify search', href: '/?tab=hotel#booking' }}
          />
        )}

        {/* Results */}
        {!loading && !error && results && results.page.totalAll === 0 && (
          <ResultsEmpty
            icon={Building2}
            title="No hotels found"
            message="Try different dates or another destination for more results."
            action={{ label: 'Modify search', href: '/?tab=hotel#booking' }}
          />
        )}

        {!loading && !error && results && listPage && results.page.totalAll > 0 && (
          <div className="flex gap-5">
            {/* Sidebar (hidden in map view) - independently scrollable (sticky).
                Desktop only: on phones a fixed 280px column left the results
                ~58px wide, so filters open in a drawer there instead. */}
            {!showMap && (
              <div className="hidden lg:block w-[280px] flex-shrink-0">
                <div className="sticky top-[calc(9rem+var(--staging-h))] max-h-[calc(100vh-160px-var(--staging-h))] overflow-y-auto pr-1 scrollbar-hide">
                  {sidebar}
                </div>
              </div>
            )}

            {showMobileFilters && !showMap && (
              <div className="lg:hidden fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Filters">
                <div className="absolute inset-0 bg-black/40" onClick={() => setShowMobileFilters(false)} />
                <div className="relative w-[300px] max-w-[85vw] bg-(--color-background) overflow-y-auto">
                  <div className="sticky top-0 bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between z-10">
                    <h2 className="text-base font-bold text-gray-900">Filters</h2>
                    <button
                      type="button"
                      aria-label="Close filters"
                      onClick={() => setShowMobileFilters(false)}
                      className="p-1 text-gray-500 hover:text-gray-700"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                  <div className="p-3">{sidebar}</div>
                </div>
              </div>
            )}

            {/* Main */}
            <div className="flex-1 min-w-0">
              {!showMap && (
                <div className="lg:hidden mb-3">
                  <button
                    type="button"
                    onClick={() => setShowMobileFilters(true)}
                    className="flex items-center gap-1.5 px-4 py-2 bg-white border border-(--color-tertiary-button) rounded-full text-sm font-semibold text-(--color-foreground) hover:border-(--color-links) hover:text-(--color-links)"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                    </svg>
                    Filters
                  </button>
                </div>
              )}
              {/* Result count + sort */}
              <div className="mb-4">
                <SortTabs
                  options={HOTEL_SORTS}
                  active={sort}
                  onChange={setSort}
                  shown={matching}
                  total={listPage.totalAll}
                  noun="Hotels"
                />
              </div>

              {listError && (
                <div role="alert" className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                  {listError}
                </div>
              )}

              {/* Active filter pills */}
              {hasActiveFilters && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {nameSearch && (
                    <span className="flex items-center gap-1 bg-(--color-primary-tint) text-(--color-links) text-xs font-semibold px-2.5 py-1 rounded-full">
                      "{nameSearch}"
                      <button onClick={() => setNameSearch('')} className="hover:text-(--color-secondary-button)">×</button>
                    </span>
                  )}
                  {shortlistedOnly && (
                    <span className="flex items-center gap-1 bg-(--color-primary-tint) text-(--color-links) text-xs font-semibold px-2.5 py-1 rounded-full">
                      Shortlisted
                      <button onClick={() => setShortlistedOnly(false)} aria-label="Show all hotels, not just shortlisted" className="hover:text-(--color-secondary-button)">×</button>
                    </span>
                  )}
                  {freeCancellation && (
                    <span className="flex items-center gap-1 bg-(--color-primary-tint) text-(--color-links) text-xs font-semibold px-2.5 py-1 rounded-full">
                      Free Cancellation
                      <button onClick={() => setFreeCancellation(false)} className="hover:text-(--color-secondary-button)">×</button>
                    </span>
                  )}
                  {breakfast && (
                    <span className="flex items-center gap-1 bg-(--color-primary-tint) text-(--color-links) text-xs font-semibold px-2.5 py-1 rounded-full">
                      Breakfast Available
                      <button onClick={() => setBreakfast(false)} className="hover:text-(--color-secondary-button)">×</button>
                    </span>
                  )}
                  {starFilter.map(s => (
                    <span key={s} className="flex items-center gap-1 bg-(--color-primary-tint) text-(--color-links) text-xs font-semibold px-2.5 py-1 rounded-full">
                      {s}★
                      <button onClick={() => setStarFilter(starFilter.filter(x => x !== s))} className="hover:text-(--color-secondary-button)">×</button>
                    </span>
                  ))}
                  <button onClick={clearFilters} className="text-xs text-(--color-links) hover:underline font-bold px-1">Clear all</button>
                </div>
              )}

              {/* Hotel cards */}
              {matching === 0 && !(showMap ? map.loading : list.loading) ? (
                <ResultsEmpty
                  icon={SlidersHorizontal}
                  title="No hotels match your filters"
                  message="Try adjusting or clearing your filters to see more hotels."
                  action={hasActiveFilters ? { label: 'Clear all filters', onClick: clearFilters } : undefined}
                />
              ) : showMap ? (
                // ── Map view: compact list + map ──
                <div
                  className={`flex gap-3 transition-opacity ${map.loading ? 'opacity-60' : ''}`}
                  aria-busy={map.loading}
                  style={{ height: 'calc(100vh - 180px)' }}
                >
                  {/* Compact list */}
                  <div className="w-[380px] flex-shrink-0 flex flex-col gap-2 overflow-y-auto pr-1">
                    <button
                      onClick={() => setShowMap(false)}
                      className="text-sm font-semibold text-(--color-ink) hover:underline text-left px-1 flex-shrink-0"
                    >
                      ← Back to List view
                    </button>
                    {displayed.map((hotel) => (
                      <CompactHotelCard
                        key={hotel.id}
                        hotel={hotel}
                        currency={results.currency || 'INR'}
                        selected={selectedHotelId === hotel.id}
                        onSelect={() => setSelectedHotelId(hotel.id)}
                        onBook={() => goToRoomsFor(hotel.id)}
                      />
                    ))}
                  </div>
                  {/* Map */}
                  <div className="flex-1 rounded-2xl border border-(--color-tertiary-button) overflow-hidden relative bg-gray-50">
                    <button
                      onClick={() => setShowMap(false)}
                      className="absolute top-3 right-3 z-[1000] w-8 h-8 bg-(--color-accent) hover:bg-(--color-accent-hover) text-white rounded-full flex items-center justify-center shadow-lg"
                      aria-label="Close map"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    <HotelMap
                      hotels={displayed.map(h => ({
                        id: h.id,
                        name: h.name,
                        starRating: h.starRating,
                        address: h.address,
                        heroImage: h.heroImage,
                        geoCode: h.geoCode,
                        rate: h.rate ? { total: h.rate.total, currency: h.rate.currency } : null,
                        isSoldOut: h.isSoldOut,
                      }))}
                      currency={results.currency || 'INR'}
                      selectedHotelId={selectedHotelId}
                      onSelectHotel={setSelectedHotelId}
                      onBookHotel={goToRoomsFor}
                      fallbackCenter={lat && long ? { lat: Number(lat), long: Number(long) } : undefined}
                    />
                  </div>
                </div>
              ) : (
                <ResultsBusy busy={list.loading} id="hotels-list">
                <div className="space-y-3">
                  {listPage.items.map((hotel) => (
                    <HotelCard
                      key={hotel.id}
                      hotel={hotel}
                      currency={results.currency || 'INR'}
                      searchId={results.searchId}
                      searchTracingKey={results.searchTracingKey}
                      destinationCountryCode={results.destinationCountryCode}
                      benzyCheckIn={results.checkIn}
                      benzyCheckOut={results.checkOut}
                      checkIn={checkIn}
                      checkOut={checkOut}
                      nights={nights}
                      roomsParam={roomsParam}
                      shortlisted={shortlist.isShortlisted(hotel.id)}
                      onToggleShortlist={() => shortlist.toggle(hotel)}
                    />
                  ))}
                </div>
                <Pagination
                  page={listPage.page}
                  totalPages={listPage.totalPages}
                  total={listPage.total}
                  pageSize={listPage.pageSize}
                  onPageChange={list.setPage}
                  onPageSizeChange={perPage.setPageSize}
                  noun="hotels"
                  scrollTargetId="hotels-list"
                  disabled={list.loading}
                />
                </ResultsBusy>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function HotelResultsPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-(--color-background)">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <ResultsLoader title="Loading search..." subtitle="Getting your search ready." rows={2} />
        </div>
      </div>
    }>
      <HotelResults />
    </Suspense>
  );
}
