import React, { useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  Clock,
  Filter,
  Lock,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  User,
  Users,
} from 'lucide-react';
import {
  ALCOHOLIC_CATEGORIES,
  IMAGES,
  NON_ALCOHOLIC_CATEGORIES,
} from '../data/demoCatalog';
import { useAuth } from '../context/AuthContext';
import { isAlcoholServiceOpen } from '../hooks/useVenueData';
import {
  BeverageItem,
  CartItem,
  DietaryType,
  FeedbackRecord,
  FoodCategory,
  FoodItem,
  LoungeEvent,
  LoungeTable,
  NotificationItem,
  OrderRecord,
  PromotionCampaign,
  ReservationRecord,
  TableCategory,
  VenueSettings,
} from '../types/domain';
import { MediaVisual } from './VisualFallbackCard';

interface Props {
  beverages: BeverageItem[];
  foodItems: FoodItem[];
  tables: LoungeTable[];
  events: LoungeEvent[];
  promotions: PromotionCampaign[];
  venueSettings: VenueSettings;
  orders: OrderRecord[];
  reservations: ReservationRecord[];
  notifications: NotificationItem[];
  feedbackList: FeedbackRecord[];
  onAddToCart: (item: CartItem) => void;
  onOpenCart: () => void;
  onCreateReservation: (input: {
    table: LoungeTable;
    date: string;
    timeSlot: string;
    guests: number;
    specialRequests?: string;
  }) => Promise<void>;
  onCancelReservation: (id: string) => Promise<void>;
  onCancelOrder: (order: OrderRecord) => Promise<void>;
  onBookEvent: (evt: LoungeEvent) => Promise<void>;
  onSubmitFeedback: (rating: number, comment: string) => Promise<void>;
  onMarkNotificationRead: (id: string) => Promise<void>;
  onOpenAuth: () => void;
}

type MenuGroup = 'alcoholic' | 'non-alcoholic' | 'food';

const TABLE_CATEGORIES: TableCategory[] = [
  'Regular',
  'Premium',
  'VIP',
  'Couple Seating',
  'Group Seating',
  'Private Party',
  'Outdoor Seating',
  'Rooftop Seating',
];

const TIME_SLOTS = ['1:00 PM', '4:30 PM', '7:30 PM', '9:00 PM', '10:30 PM', '11:45 PM'];

export const CustomerLounge: React.FC<Props> = ({
  beverages,
  foodItems,
  tables,
  events,
  promotions,
  venueSettings,
  orders,
  reservations,
  notifications,
  feedbackList,
  onAddToCart,
  onOpenCart,
  onCreateReservation,
  onCancelReservation,
  onCancelOrder,
  onBookEvent,
  onSubmitFeedback,
  onMarkNotificationRead,
  onOpenAuth,
}) => {
  const { firebaseUser, account, verifyCustomerAge, changePassword } = useAuth();

  // Menu filters
  const [menuGroup, setMenuGroup] = useState<MenuGroup>('alcoholic');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>('All');
  const [dietaryFilter, setDietaryFilter] = useState<'All' | DietaryType>('All');
  const [allergenExclude, setAllergenExclude] = useState<string>('None');
  const [maxPrice, setMaxPrice] = useState<number>(2500);
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(true);

  // Reservation state
  const [resDate, setResDate] = useState('2026-12-18');
  const [resTime, setResTime] = useState('9:00 PM');
  const [resGuests, setResGuests] = useState(4);
  const [resCategory, setResCategory] = useState<'All' | TableCategory>('All');
  const [selectedTableId, setSelectedTableId] = useState<string>(tables[0]?.id || '');
  const [specialReq, setSpecialReq] = useState('');
  const [resStatus, setResStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [resBusy, setResBusy] = useState(false);

  // Profile & Feedback state
  const [birthYearInput, setBirthYearInput] = useState('1996');
  const [newPwd, setNewPwd] = useState('');
  const [fbRating, setFbRating] = useState(5);
  const [fbComment, setFbComment] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const alcoholWindowOpen = isAlcoholServiceOpen(venueSettings);

  const featuredItems = useMemo(() => {
    const specials = [
      ...beverages.filter((b) => b.isTodaysSpecial || b.isBestseller).slice(0, 3),
    ];
    return specials;
  }, [beverages]);

  const categoryChoices = useMemo(() => {
    if (menuGroup === 'alcoholic') return ['All', ...Object.keys(ALCOHOLIC_CATEGORIES)];
    if (menuGroup === 'non-alcoholic') return ['All', ...Object.keys(NON_ALCOHOLIC_CATEGORIES)];
    return ['All', 'Starters', 'Main Course', 'Snacks', 'Desserts'];
  }, [menuGroup]);

  const subCategoryChoices = useMemo(() => {
    if (selectedCategory === 'All') return [];
    if (menuGroup === 'alcoholic') return ALCOHOLIC_CATEGORIES[selectedCategory] || [];
    if (menuGroup === 'non-alcoholic') return NON_ALCOHOLIC_CATEGORIES[selectedCategory] || [];
    return [];
  }, [menuGroup, selectedCategory]);

  const filteredBeverages = useMemo(() => {
    if (menuGroup === 'food') return [];
    const wantAlc = menuGroup === 'alcoholic';
    return beverages.filter((b) => {
      if (b.isAlcoholic !== wantAlc) return false;
      if (onlyAvailable && (!b.available || b.stockQuantity <= 0)) return false;
      if (b.price > maxPrice) return false;
      if (selectedCategory !== 'All' && b.category !== selectedCategory) return false;
      if (selectedSubCategory !== 'All' && b.subCategory !== selectedSubCategory) return false;
      if (
        allergenExclude !== 'None' &&
        (b.allergens || '').toLowerCase().includes(allergenExclude.toLowerCase())
      ) {
        return false;
      }
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          b.name.toLowerCase().includes(q) ||
          b.category.toLowerCase().includes(q) ||
          b.subCategory.toLowerCase().includes(q) ||
          b.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [
    beverages,
    menuGroup,
    onlyAvailable,
    maxPrice,
    selectedCategory,
    selectedSubCategory,
    allergenExclude,
    searchTerm,
  ]);

  const filteredFood = useMemo(() => {
    if (menuGroup !== 'food') return [];
    return foodItems.filter((f) => {
      if (onlyAvailable && (!f.available || f.stockQuantity <= 0)) return false;
      if (f.price > maxPrice) return false;
      if (selectedCategory !== 'All' && f.category !== (selectedCategory as FoodCategory)) return false;
      if (dietaryFilter !== 'All' && f.dietary !== dietaryFilter) return false;
      if (
        allergenExclude !== 'None' &&
        (f.allergens || '').toLowerCase().includes(allergenExclude.toLowerCase())
      ) {
        return false;
      }
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          f.name.toLowerCase().includes(q) ||
          f.category.toLowerCase().includes(q) ||
          f.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [foodItems, menuGroup, onlyAvailable, maxPrice, selectedCategory, dietaryFilter, allergenExclude, searchTerm]);

  const filteredTables = useMemo(() => {
    return tables.filter((t) => {
      if (resCategory !== 'All' && t.category !== resCategory) return false;
      return t.capacity >= Math.min(resGuests, 2);
    });
  }, [tables, resCategory, resGuests]);

  const handleBookTable = async (e: React.FormEvent) => {
    e.preventDefault();
    setResStatus(null);
    if (!firebaseUser || !firebaseUser.emailVerified) {
      onOpenAuth();
      return;
    }
    const chosen = tables.find((t) => t.id === selectedTableId) || filteredTables[0];
    if (!chosen) {
      setResStatus({ type: 'err', text: 'Please select an available table category.' });
      return;
    }
    setResBusy(true);
    try {
      await onCreateReservation({
        table: chosen,
        date: resDate,
        timeSlot: resTime,
        guests: resGuests,
        specialRequests: specialReq,
      });
      setResStatus({
        type: 'ok',
        text: `Confirmed ${chosen.tableCode} (${chosen.category}) on ${resDate} at ${resTime}.`,
      });
      setSpecialReq('');
    } catch (err) {
      setResStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to reserve table.',
      });
    } finally {
      setResBusy(false);
    }
  };

  return (
    <div className="space-y-20 pb-20">
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-40 px-4 py-3 rounded-lg bg-[#14141C] border border-[#D4AF37]/50 text-xs text-[#F4F2EE] shadow-xl">
          {toastMsg}
        </div>
      )}

      {/* 1. HERO BANNER */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 py-14 lg:py-20 grid lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div className="text-xs tracking-[0.22em] uppercase text-[#D4AF37] font-medium">
              24×7 HIGH · Luxury Bar, Lounge & Dining
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-white leading-[1.06] [text-wrap:balance]">
              Where Every Hour Becomes an Experience.
            </h1>
            <p className="text-base text-neutral-300 leading-relaxed max-w-xl">
              Single-malt reserves, cellar cocktails, botanical zero-proof elixirs, and charcoal-fired cuisine inside an obsidian skyline sanctuary.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#digital-menu"
                className="px-6 py-3 rounded-lg bg-[#D4AF37] text-[#09090C] text-sm font-semibold hover:bg-[#E2C25B] transition-colors whitespace-nowrap"
              >
                Explore Digital Menu
              </a>
              <a
                href="#reservations"
                className="px-6 py-3 rounded-lg border border-white/15 text-white text-sm font-medium hover:bg-white/5 transition-colors whitespace-nowrap"
              >
                Reserve a Table
              </a>
            </div>
            <div className="pt-4 border-t border-white/10 flex flex-wrap gap-x-6 gap-y-2 text-xs text-neutral-400">
              <span>Dining & Café: Open 24 Hours</span>
              <span aria-hidden="true">·</span>
              <span>
                Licensed Alcohol Service: {venueSettings.alcoholServiceStartHour}:00 – {venueSettings.alcoholServiceEndHour}:00
              </span>
              <span aria-hidden="true">·</span>
              <span>{venueSettings.minimumDrinkingAge}+ Verified Guests Only</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[320px] lg:min-h-[430px] rounded-xl overflow-hidden border border-white/10">
              <img
                src={IMAGES.heroLounge}
                alt="24x7 HIGH luxury obsidian lounge interior"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#09090C]/85 via-black/20 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-widest text-[#D4AF37]">Tonight at the Skyline Deck</p>
                  <p className="text-lg font-medium text-white mt-0.5">
                    {events[0]?.title || 'Obsidian Frequencies: Midnight Deep House'}
                  </p>
                </div>
                <a
                  href="#events"
                  className="px-4 py-2 rounded-lg bg-[#09090C]/80 border border-white/20 text-xs font-medium text-white hover:border-[#D4AF37] whitespace-nowrap"
                >
                  View Lineup
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FEATURED DRINKS & HAPPY HOUR */}
      <section className="max-w-7xl mx-auto px-6 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#D4AF37]">Curated Pour Selection</p>
            <h2 className="text-3xl font-semibold text-white mt-1">Featured & Today’s Specials</h2>
          </div>
          {promotions[0] && (
            <div className="text-xs text-neutral-300 border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 rounded-lg px-4 py-2.5">
              Happy Hour: <span className="text-white font-medium">{promotions[0].title}</span> · Code{' '}
              <span className="font-mono text-[#D4AF37] font-semibold">{promotions[0].code}</span> ({promotions[0].discountPercent}% off)
            </div>
          )}
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {featuredItems.map((item) => (
            <div
              key={item.id}
              className="group bg-[#121218] border border-white/10 rounded-xl overflow-hidden flex flex-col"
            >
              <MediaVisual
                src={item.imageUrl}
                alt={item.name}
                category={`${item.category} · ${item.subCategory}`}
                isAlcoholic={item.isAlcoholic}
                className="w-full h-52"
              />
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-neutral-400">
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.size}</span>
                    {item.isAlcoholic && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{item.abv}% ABV</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-lg font-semibold text-white mt-1.5">{item.name}</h3>
                  <p className="text-xs text-neutral-400 mt-1.5 line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-white/10">
                  <span className="text-base font-semibold text-[#D4AF37] tabular-nums">
                    ₹{item.price.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onAddToCart({
                        id: item.id,
                        name: item.name,
                        kind: 'beverage',
                        isAlcoholic: item.isAlcoholic,
                        price: item.price,
                        taxRate: item.taxRate,
                        quantity: 1,
                        sizeOrPortion: item.size,
                        imageUrl: item.imageUrl,
                      });
                      showToast(`Added ${item.name} to cart.`);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-white/5 border border-white/15 text-xs font-medium text-white hover:bg-[#D4AF37] hover:text-[#09090C] hover:border-[#D4AF37] transition-colors inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. COMPLETE DIGITAL BEVERAGE & FOOD MENU */}
      <section id="digital-menu" className="max-w-7xl mx-auto px-6 space-y-7">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#D4AF37]">Digital Bar & Kitchen</p>
            <h2 className="text-3xl font-semibold text-white mt-1">Complete Beverage & Culinary Menu</h2>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#121218] border border-white/10 rounded-lg self-start">
            {(
              [
                { id: 'alcoholic', label: 'Alcoholic Reserves' },
                { id: 'non-alcoholic', label: 'Non-Alcoholic & Zero-Proof' },
                { id: 'food', label: 'Culinary Kitchen' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMenuGroup(tab.id);
                  setSelectedCategory('All');
                  setSelectedSubCategory('All');
                }}
                className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  menuGroup === tab.id
                    ? 'bg-[#D4AF37] text-[#09090C] font-semibold'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Compliance Banner for Alcoholic Section */}
        {menuGroup === 'alcoholic' && (
          <div className="p-4 rounded-xl bg-[#121218] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 text-neutral-300">
              <ShieldCheck className="w-4 h-4 text-[#D4AF37] shrink-0" />
              <span>
                {venueSettings.jurisdiction} · Permitted Alcohol Service Hours: {venueSettings.alcoholServiceStartHour}:00 – {venueSettings.alcoholServiceEndHour}:00 ·{' '}
                {alcoholWindowOpen ? 'Service Window Active' : 'Outside Licensed Alcohol Hours'}
              </span>
            </div>
            {firebaseUser && !account?.ageVerified && (
              <span className="text-amber-300 font-medium">Age 21+ verification required at checkout</span>
            )}
          </div>
        )}

        {/* Filter Bar */}
        <div className="p-4 rounded-xl bg-[#121218] border border-white/10 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search whisky, cocktails, tikka, biryani..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setSelectedSubCategory('All');
              }}
              className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-xs text-white"
            >
              {categoryChoices.map((c) => (
                <option key={c} value={c}>
                  Category: {c}
                </option>
              ))}
            </select>
          </div>

          {menuGroup === 'food' ? (
            <div className="md:col-span-2">
              <select
                value={dietaryFilter}
                onChange={(e) => setDietaryFilter(e.target.value as 'All' | DietaryType)}
                className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-xs text-white"
              >
                <option value="All">Dietary: All</option>
                <option value="Vegetarian">Vegetarian</option>
                <option value="Non-Vegetarian">Non-Vegetarian</option>
                <option value="Vegan">Vegan</option>
              </select>
            </div>
          ) : (
            <div className="md:col-span-2">
              <select
                value={selectedSubCategory}
                onChange={(e) => setSelectedSubCategory(e.target.value)}
                disabled={subCategoryChoices.length === 0}
                className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-xs text-white disabled:opacity-50"
              >
                <option value="All">Style: All</option>
                {subCategoryChoices.map((sc) => (
                  <option key={sc} value={sc}>
                    {sc}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="md:col-span-2">
            <select
              value={allergenExclude}
              onChange={(e) => setAllergenExclude(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-xs text-white"
            >
              <option value="None">Allergens: Show All</option>
              <option value="Dairy">Exclude Dairy</option>
              <option value="Gluten">Exclude Gluten</option>
              <option value="Peanuts">Exclude Nuts</option>
            </select>
          </div>

          <div className="md:col-span-1 flex items-center justify-end">
            <button
              type="button"
              onClick={() => setOnlyAvailable((v) => !v)}
              className={`px-3 py-2 rounded-lg text-xs border whitespace-nowrap ${
                onlyAvailable
                  ? 'border-[#D4AF37]/50 text-[#D4AF37] bg-[#D4AF37]/10'
                  : 'border-white/15 text-neutral-400'
              }`}
            >
              In Stock
            </button>
          </div>

          <div className="md:col-span-12 flex items-center gap-4 pt-1 text-xs text-neutral-400">
            <span className="inline-flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5" />
              Max Price: <strong className="text-white tabular-nums">₹{maxPrice.toLocaleString()}</strong>
            </span>
            <input
              type="range"
              min={200}
              max={3000}
              step={50}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="flex-1 accent-[#D4AF37]"
            />
          </div>
        </div>

        {/* Menu Grid */}
        {menuGroup !== 'food' ? (
          filteredBeverages.length === 0 ? (
            <div className="p-12 text-center rounded-xl border border-white/10 bg-[#121218] text-sm text-neutral-400">
              No beverages match the selected filters. Try widening your price range or category.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredBeverages.map((item) => (
                <div
                  key={item.id}
                  className="group bg-[#121218] border border-white/10 rounded-xl overflow-hidden flex flex-col"
                >
                  <MediaVisual
                    src={item.imageUrl}
                    alt={item.name}
                    category={`${item.category} · ${item.subCategory}`}
                    isAlcoholic={item.isAlcoholic}
                    className="w-full h-44"
                  />
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs text-neutral-400">
                        <span className="truncate">
                          {item.category} · {item.subCategory}
                        </span>
                        {item.isBestseller && (
                          <span className="text-[#D4AF37] font-medium shrink-0">Bestseller</span>
                        )}
                      </div>
                      <h3 className="text-base font-semibold text-white">{item.name}</h3>
                      <p className="text-xs text-neutral-400 line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>
                      <div className="pt-1 text-[11px] text-neutral-500 space-y-0.5">
                        <p className="truncate">Ingredients: {item.ingredients || 'House Crafted'}</p>
                        <p>
                          Size: {item.size}
                          {item.isAlcoholic ? ` · ${item.abv}% ABV` : ' · 0.0% ABV'}
                          {item.allergens && item.allergens !== 'None' ? ` · Allergens: ${item.allergens}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-white/10">
                      <div>
                        <span className="text-base font-semibold text-white tabular-nums">
                          ₹{item.price.toLocaleString()}
                        </span>
                        <span className="ml-2 text-[11px] text-neutral-500 tabular-nums">
                          +{item.taxRate}% tax
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={!item.available || item.stockQuantity <= 0}
                        onClick={() => {
                          onAddToCart({
                            id: item.id,
                            name: item.name,
                            kind: 'beverage',
                            isAlcoholic: item.isAlcoholic,
                            price: item.price,
                            taxRate: item.taxRate,
                            quantity: 1,
                            sizeOrPortion: item.size,
                            imageUrl: item.imageUrl,
                          });
                          showToast(`Added ${item.name} to cart.`);
                        }}
                        className="px-3.5 py-2 rounded-lg bg-[#D4AF37] text-[#09090C] text-xs font-semibold hover:bg-[#E2C25B] transition-colors disabled:opacity-40"
                      >
                        {item.available ? 'Add to Cart' : 'Unavailable'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : filteredFood.length === 0 ? (
          <div className="p-12 text-center rounded-xl border border-white/10 bg-[#121218] text-sm text-neutral-400">
            No dishes match your dietary or allergen filters.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredFood.map((item) => (
              <div
                key={item.id}
                className="group bg-[#121218] border border-white/10 rounded-xl overflow-hidden flex flex-col"
              >
                <MediaVisual
                  src={item.imageUrl}
                  alt={item.name}
                  category={`${item.category} · ${item.dietary}`}
                  className="w-full h-44"
                />
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-neutral-400">
                      <span>
                        {item.category} · {item.dietary}
                      </span>
                      {item.isBestseller && <span className="text-[#D4AF37] font-medium">Bestseller</span>}
                    </div>
                    <h3 className="text-base font-semibold text-white">{item.name}</h3>
                    <p className="text-xs text-neutral-400 line-clamp-2 leading-relaxed">{item.description}</p>
                    <p className="text-[11px] text-neutral-500">
                      Portion: {item.portionSize || 'Standard'}
                      {item.allergens && item.allergens !== 'None' ? ` · Allergens: ${item.allergens}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-white/10">
                    <div>
                      <span className="text-base font-semibold text-white tabular-nums">
                        ₹{item.price.toLocaleString()}
                      </span>
                      <span className="ml-2 text-[11px] text-neutral-500 tabular-nums">
                        +{item.taxRate}% GST
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={!item.available || item.stockQuantity <= 0}
                      onClick={() => {
                        onAddToCart({
                          id: item.id,
                          name: item.name,
                          kind: 'food',
                          isAlcoholic: false,
                          price: item.price,
                          taxRate: item.taxRate,
                          quantity: 1,
                          sizeOrPortion: item.portionSize || '1 Portion',
                          imageUrl: item.imageUrl,
                        });
                        showToast(`Added ${item.name} to cart.`);
                      }}
                      className="px-3.5 py-2 rounded-lg bg-[#D4AF37] text-[#09090C] text-xs font-semibold hover:bg-[#E2C25B] transition-colors disabled:opacity-40"
                    >
                      Add to Cart
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. TABLE RESERVATION SYSTEM */}
      <section id="reservations" className="max-w-7xl mx-auto px-6 space-y-8">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#D4AF37]">Hospitality Concierge</p>
          <h2 className="text-3xl font-semibold text-white mt-1">Table Reservations & Seating Zones</h2>
        </div>

        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleBookTable}
            className="lg:col-span-5 bg-[#121218] border border-white/10 rounded-xl p-6 space-y-4"
          >
            <h3 className="text-lg font-semibold text-white">Book Your Table</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-neutral-400 mb-1">Date</label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="date"
                    required
                    value={resDate}
                    onChange={(e) => setResDate(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-xs text-white tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-neutral-400 mb-1">Time Slot</label>
                <div className="relative">
                  <Clock className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <select
                    value={resTime}
                    onChange={(e) => setResTime(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-xs text-white"
                  >
                    {TIME_SLOTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-neutral-400 mb-1">Guests</label>
                <div className="relative">
                  <Users className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={resGuests}
                    onChange={(e) => setResGuests(Number(e.target.value))}
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-xs text-white tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-neutral-400 mb-1">Seating Category</label>
                <select
                  value={resCategory}
                  onChange={(e) => setResCategory(e.target.value as 'All' | TableCategory)}
                  className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-xs text-white"
                >
                  <option value="All">All Categories</option>
                  {TABLE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-neutral-400 mb-1">Selected Table</label>
              <select
                value={selectedTableId}
                onChange={(e) => setSelectedTableId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-xs text-white"
              >
                {filteredTables.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.tableCode} · {t.category} ({t.capacity} Seats · {t.zone})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-neutral-400 mb-1">Special Requests</label>
              <input
                type="text"
                value={specialReq}
                onChange={(e) => setSpecialReq(e.target.value)}
                placeholder="Anniversary setup, quiet corner, bottle chilling..."
                className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-xs text-white"
              />
            </div>

            {resStatus && (
              <div
                className={`p-3 rounded-lg text-xs border ${
                  resStatus.type === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-red-500/10 border-red-500/30 text-red-300'
                }`}
              >
                {resStatus.text}
              </div>
            )}

            <button
              type="submit"
              disabled={resBusy}
              className="w-full py-2.5 px-4 rounded-lg bg-[#D4AF37] text-[#09090C] text-sm font-semibold hover:bg-[#E2C25B] transition-colors disabled:opacity-60"
            >
              {resBusy ? 'Checking Live Availability...' : 'Confirm Reservation'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              {filteredTables.map((t) => {
                const selected = t.id === selectedTableId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTableId(t.id)}
                    className={`text-left p-4 rounded-xl border transition-colors ${
                      selected
                        ? 'bg-[#1A1822] border-[#D4AF37]'
                        : 'bg-[#121218] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-[#D4AF37]">{t.tableCode}</span>
                      <span className="text-neutral-400">{t.status}</span>
                    </div>
                    <p className="text-sm font-semibold text-white mt-1.5">{t.category}</p>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      {t.zone} · Up to {t.capacity} Guests
                      {t.minimumSpend ? ` · Min Spend ₹${t.minimumSpend.toLocaleString()}` : ''}
                    </p>
                  </button>
                );
              })}
            </div>

            {firebaseUser && reservations.length > 0 && (
              <div className="bg-[#121218] border border-white/10 rounded-xl p-5 space-y-3">
                <h4 className="text-sm font-semibold text-white">Your Booking History</h4>
                <div className="divide-y divide-white/10">
                  {reservations.slice(0, 5).map((r) => (
                    <div key={r.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="text-white font-medium">
                          {r.tableCode} ({r.seatingCategory}) · {r.guests} Guests
                        </p>
                        <p className="text-neutral-400 tabular-nums">
                          {r.date} at {r.timeSlot} · Status: {r.status}
                        </p>
                      </div>
                      {r.status === 'Confirmed' && (
                        <button
                          type="button"
                          onClick={() => onCancelReservation(r.id)}
                          className="px-2.5 py-1 rounded border border-red-500/30 text-red-300 hover:bg-red-500/10"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 5. UPCOMING EVENTS */}
      <section id="events" className="max-w-7xl mx-auto px-6 space-y-8">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#D4AF37]">Nightlife Calendar</p>
          <h2 className="text-3xl font-semibold text-white mt-1">Upcoming Events & Theme Nights</h2>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {events.map((evt) => {
            const seatsLeft = Math.max(0, evt.capacity - evt.bookedCount);
            return (
              <div
                key={evt.id}
                className="bg-[#121218] border border-white/10 rounded-xl overflow-hidden flex flex-col"
              >
                <MediaVisual
                  src={evt.bannerUrl}
                  alt={evt.title}
                  category={evt.eventType}
                  isAlcoholic
                  className="w-full h-52"
                />
                <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-neutral-400">
                      <span>
                        {evt.eventType} · {evt.date} · {evt.timing}
                      </span>
                      <span className="text-[#D4AF37] font-medium">{evt.status}</span>
                    </div>
                    <h3 className="text-xl font-semibold text-white">{evt.title}</h3>
                    <p className="text-xs text-neutral-400 leading-relaxed">{evt.description}</p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-white/10">
                    <div className="text-xs tabular-nums">
                      <span className="text-white font-semibold text-sm">
                        {evt.entryPrice === 0 ? 'Complimentary Entry' : `₹${evt.entryPrice.toLocaleString()} Entry`}
                      </span>
                      <span className="ml-2 text-neutral-500">{seatsLeft} passes remaining</span>
                    </div>
                    <button
                      type="button"
                      disabled={seatsLeft <= 0}
                      onClick={async () => {
                        try {
                          await onBookEvent(evt);
                          showToast(`Reserved pass for ${evt.title}.`);
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Sign in required.');
                        }
                      }}
                      className="px-4 py-2 rounded-lg bg-[#8B5CF6] text-white text-xs font-semibold hover:bg-[#7C3AED] transition-colors disabled:opacity-40"
                    >
                      Reserve Pass
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. CUSTOMER PROFILE, ORDERS, NOTIFICATIONS & REVIEWS */}
      <section id="customer-hub" className="max-w-7xl mx-auto px-6 space-y-8">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#D4AF37]">Guest Sanctuary</p>
          <h2 className="text-3xl font-semibold text-white mt-1">Profile, Orders, Loyalty & Reviews</h2>
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          {/* Guest Profile & Security */}
          <div className="lg:col-span-5 bg-[#121218] border border-white/10 rounded-xl p-6 space-y-5">
            {!firebaseUser ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3 text-white">
                  <User className="w-5 h-5 text-[#D4AF37]" />
                  <h3 className="text-lg font-semibold">Sign In for VIP Privileges</h3>
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  Track live kitchen & bar orders, earn loyalty points on every visit, verify 21+ age eligibility once, and unlock member pricing.
                </p>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="px-5 py-2.5 rounded-lg bg-[#D4AF37] text-[#09090C] text-xs font-semibold hover:bg-[#E2C25B]"
                >
                  Sign In / Register
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-white">{account?.displayName}</h3>
                    <p className="text-xs text-neutral-400">
                      {account?.membershipLevel || 'Bronze'} Member · {account?.role || 'CUSTOMER'}
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-xl font-semibold text-[#D4AF37]">{account?.loyaltyPoints ?? 0}</p>
                    <p className="text-[11px] text-neutral-400">Loyalty Points</p>
                  </div>
                </div>

                <div className="p-3.5 rounded-lg bg-[#09090C] border border-white/10 flex items-center justify-between gap-3 text-xs">
                  <span>Age Verification ({venueSettings.minimumDrinkingAge}+)</span>
                  {account?.ageVerified ? (
                    <span className="text-emerald-400 font-medium">Verified</span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={birthYearInput}
                        onChange={(e) => setBirthYearInput(e.target.value)}
                        className="w-20 px-2 py-1 rounded bg-[#121218] border border-white/15 text-white tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => verifyCustomerAge(Number(birthYearInput))}
                        className="px-2.5 py-1 rounded bg-[#D4AF37] text-[#09090C] font-semibold"
                      >
                        Verify
                      </button>
                    </div>
                  )}
                </div>

                {/* Change Password */}
                <div className="pt-2 border-t border-white/10 space-y-2">
                  <label className="text-xs text-neutral-400 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    Update Account Password
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={newPwd}
                      onChange={(e) => setNewPwd(e.target.value)}
                      placeholder="New password (6+ chars)"
                      className="flex-1 px-3 py-1.5 rounded-lg bg-[#09090C] border border-white/15 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (newPwd.length < 6) return;
                        try {
                          await changePassword(newPwd);
                          setNewPwd('');
                          showToast('Password updated successfully.');
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Password update failed.');
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-white hover:bg-white/5"
                    >
                      Save
                    </button>
                  </div>
                </div>

                {/* Notifications */}
                <div className="pt-2 border-t border-white/10 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-neutral-300">
                    <Bell className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>Notifications ({notifications.filter((n) => !n.isRead).length} unread)</span>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-neutral-500">No recent alerts.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                      {notifications.slice(0, 5).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => onMarkNotificationRead(n.id)}
                          className={`w-full text-left p-2.5 rounded-lg border text-xs ${
                            n.isRead
                              ? 'bg-[#09090C] border-white/5 text-neutral-400'
                              : 'bg-[#1A1822] border-[#D4AF37]/30 text-white'
                          }`}
                        >
                          <p className="font-medium">{n.title}</p>
                          <p className="text-[11px] text-neutral-400 mt-0.5">{n.message}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Active Orders & Guest Feedback */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-white">Your Orders</h3>
                <button
                  type="button"
                  onClick={onOpenCart}
                  className="text-xs text-[#D4AF37] hover:underline inline-flex items-center gap-1.5"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Open Cart
                </button>
              </div>
              {orders.length === 0 ? (
                <p className="text-xs text-neutral-400">
                  {firebaseUser
                    ? 'You have no placed orders yet.'
                    : 'Sign in to view your live order tracking and receipts.'}
                </p>
              ) : (
                <div className="divide-y divide-white/10">
                  {orders.slice(0, 5).map((ord) => (
                    <div key={ord.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                      <div>
                        <p className="font-medium text-white">
                          #{ord.orderNumber} · {ord.tableNumber || 'Counter'}
                        </p>
                        <p className="text-neutral-400 mt-0.5 tabular-nums">
                          Status: <span className="text-[#D4AF37]">{ord.status}</span> · {ord.itemCount} items · ₹{ord.grandTotal.toLocaleString()}
                        </p>
                      </div>
                      {ord.status === 'Placed' && (
                        <button
                          type="button"
                          onClick={() => onCancelOrder(ord)}
                          className="px-3 py-1 rounded border border-red-500/30 text-red-300 hover:bg-red-500/10"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-white">Guest Reviews & Feedback</h3>
                <Sparkles className="w-4 h-4 text-[#D4AF37]" />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {feedbackList.slice(0, 4).map((fb) => (
                  <div key={fb.id} className="p-3.5 rounded-lg bg-[#09090C] border border-white/10 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-white">{fb.customerName}</span>
                      <span className="text-[#D4AF37] tabular-nums">{fb.rating} / 5 ★</span>
                    </div>
                    <p className="text-xs text-neutral-400 leading-relaxed">{fb.comment}</p>
                  </div>
                ))}
              </div>

              {firebaseUser && (
                <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row gap-2">
                  <select
                    value={fbRating}
                    onChange={(e) => setFbRating(Number(e.target.value))}
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-xs text-white"
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>
                        {r} Stars
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={fbComment}
                    onChange={(e) => setFbComment(e.target.value)}
                    placeholder="Share your 24×7 HIGH hospitality experience..."
                    className="flex-1 px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!fbComment.trim()) return;
                      await onSubmitFeedback(fbRating, fbComment);
                      setFbComment('');
                      showToast('Thank you for your review.');
                    }}
                    className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#09090C] text-xs font-semibold hover:bg-[#E2C25B] inline-flex items-center gap-1.5"
                  >
                    <Star className="w-3.5 h-3.5" />
                    Submit
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
