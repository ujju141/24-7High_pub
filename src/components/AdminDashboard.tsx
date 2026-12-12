import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Boxes,
  BrainCircuit,
  CalendarDays,
  CreditCard,
  Database,
  FileText,
  LayoutDashboard,
  Megaphone,
  Menu,
  PackageCheck,
  Receipt,
  Settings,
  Shield,
  Trash2,
  Truck,
  Users,
  Utensils,
  Wine,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useVenueData } from '../hooks/useVenueData';
import {
  BeverageItem,
  EmployeeRecord,
  ExpenseRecord,
  FoodItem,
  InventoryItem,
  LoungeEvent,
  LoungeTable,
  PromotionCampaign,
  TableCategory,
  UserRole,
  VenueSettings,
} from '../types/domain';
import { AIBusinessIntelligence } from './AIBusinessIntelligence';
import { PosPanel } from './PosPanel';

export type AdminSection =
  | 'overview'
  | 'pos'
  | 'menu'
  | 'beverages'
  | 'food'
  | 'reservations'
  | 'tables'
  | 'events'
  | 'inventory'
  | 'suppliers'
  | 'employees'
  | 'customers'
  | 'finance'
  | 'marketing'
  | 'ai-bi'
  | 'reports'
  | 'settings';

const NAV_ITEMS: { id: AdminSection; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'pos', label: 'POS & Orders', icon: Receipt },
  { id: 'menu', label: 'Menu Management', icon: BookOpen },
  { id: 'beverages', label: 'Beverage Management', icon: Wine },
  { id: 'food', label: 'Food Management', icon: Utensils },
  { id: 'reservations', label: 'Reservations', icon: CalendarDays },
  { id: 'tables', label: 'Table Management', icon: LayoutDashboard },
  { id: 'events', label: 'Events', icon: CalendarDays },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'suppliers', label: 'Suppliers', icon: Truck },
  { id: 'employees', label: 'Employees', icon: Users },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'finance', label: 'Finance', icon: CreditCard },
  { id: 'marketing', label: 'Marketing', icon: Megaphone },
  { id: 'ai-bi', label: 'AI Business Intelligence', icon: BrainCircuit },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface Props {
  venueData: ReturnType<typeof useVenueData>;
  initialSection?: AdminSection;
  onRequireAuth: () => void;
}

export const AdminDashboard: React.FC<Props> = ({
  venueData,
  initialSection = 'overview',
  onRequireAuth,
}) => {
  const { role, isStaffOrAbove, isManagerOrAbove, isSuperAdmin } = useAuth();
  const [section, setSection] = useState<AdminSection>(initialSection);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Forms state
  const [bevForm, setBevForm] = useState<Partial<BeverageItem>>({
    name: '',
    isAlcoholic: true,
    category: 'Cocktails',
    subCategory: 'Old Fashioned',
    price: 850,
    costPrice: 240,
    taxRate: 18,
    size: '90 ml',
    abv: 28,
    stockQuantity: 30,
    description: '',
    ingredients: '',
    allergens: 'None',
  });
  const [foodForm, setFoodForm] = useState<Partial<FoodItem>>({
    name: '',
    category: 'Starters',
    dietary: 'Vegetarian',
    price: 550,
    costPrice: 160,
    taxRate: 5,
    portionSize: '1 Portion',
    stockQuantity: 30,
    description: '',
    allergens: 'None',
  });
  const [invForm, setInvForm] = useState<Partial<InventoryItem>>({
    sku: '',
    name: '',
    category: 'Alcoholic Beverages',
    unit: 'Bottles',
    quantity: 12,
    minThreshold: 6,
    unitCost: 2200,
    wastageCount: 0,
  });
  const [empForm, setEmpForm] = useState<Partial<EmployeeRecord>>({
    fullName: '',
    designation: 'Bartender',
    shift: '6:00 PM – 1:30 AM',
    attendanceStatus: 'On Duty',
    monthlySalary: 42000,
    performanceScore: 90,
  });
  const [expForm, setExpForm] = useState<Partial<ExpenseRecord>>({
    title: '',
    category: 'Electricity',
    amount: 12500,
    gstAmount: 2250,
    date: '2026-12-12',
    status: 'Paid',
  });
  const [evtForm, setEvtForm] = useState<Partial<LoungeEvent>>({
    title: '',
    eventType: 'DJ Nights',
    date: '2026-12-24',
    timing: '9:00 PM – 1:00 AM',
    entryPrice: 1500,
    capacity: 160,
    description: '',
  });
  const [promoForm, setPromoForm] = useState<Partial<PromotionCampaign>>({
    title: '',
    code: '',
    discountPercent: 15,
    schedule: 'Daily 5 PM – 8 PM',
    targetSegment: 'All',
  });
  const [tblForm, setTblForm] = useState<Partial<LoungeTable>>({
    tableCode: '',
    category: 'VIP',
    capacity: 6,
    zone: 'Skyline Mezzanine',
    minimumSpend: 10000,
  });
  const [poForm, setPoForm] = useState({
    supplierId: venueData.suppliers[0]?.id || 'sup-spirits',
    itemSummary: '',
    totalAmount: 18000,
  });
  const [settingsDraft, setSettingsDraft] = useState<VenueSettings>(venueData.venueSettings);

  const notify = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  // Financial aggregations
  const financeStats = useMemo(() => {
    const validOrders = venueData.orders.filter(
      (o) => o.status !== 'Cancelled' && o.status !== 'Refunded'
    );
    const totalRevenue = validOrders.reduce((s, o) => s + o.grandTotal, 0);
    const totalTaxCollected = validOrders.reduce((s, o) => s + o.taxTotal, 0);
    const totalExpenses = venueData.expenses.reduce((s, e) => s + e.amount, 0);
    const payrollMonthly = venueData.employees.reduce((s, e) => s + e.monthlySalary, 0);
    const cogsEstimate = totalRevenue * 0.31;
    const grossProfit = totalRevenue - cogsEstimate;
    const netProfit = grossProfit - totalExpenses;
    const inventoryValuation = venueData.inventory.reduce(
      (s, i) => s + i.quantity * i.unitCost,
      0
    );
    const lowStockItems = venueData.inventory.filter((i) => i.quantity <= i.minThreshold);

    return {
      totalRevenue,
      totalTaxCollected,
      totalExpenses,
      payrollMonthly,
      grossProfit,
      netProfit,
      inventoryValuation,
      lowStockItems,
    };
  }, [venueData.orders, venueData.expenses, venueData.employees, venueData.inventory]);

  const revenueChartData = useMemo(() => {
    const base = [
      { day: 'Mon', revenue: 48200, expenses: 19400 },
      { day: 'Tue', revenue: 52100, expenses: 20100 },
      { day: 'Wed', revenue: 64800, expenses: 22300 },
      { day: 'Thu', revenue: 79400, expenses: 25600 },
      { day: 'Fri', revenue: 138500, expenses: 38200 },
      { day: 'Sat', revenue: 164200, expenses: 41900 },
      { day: 'Sun', revenue: 112900, expenses: 31400 },
    ];
    if (financeStats.totalRevenue > 0) {
      base[base.length - 1].revenue += Math.round(financeStats.totalRevenue);
    }
    return base;
  }, [financeStats.totalRevenue]);

  const visibleNav = NAV_ITEMS.filter((item) => {
    if (item.id === 'ai-bi') return true;
    if (!isStaffOrAbove) return item.id === 'overview';
    if (role === 'STAFF') {
      return ['overview', 'pos', 'reservations', 'tables', 'inventory', 'ai-bi'].includes(item.id);
    }
    return true;
  });

  if (!isStaffOrAbove && section !== 'ai-bi') {
    return (
      <div className="max-w-4xl mx-auto px-6 py-16 space-y-6">
        <div className="bg-[#121218] border border-white/10 rounded-xl p-8 space-y-4">
          <div className="flex items-center gap-3 text-[#D4AF37]">
            <Shield className="w-6 h-6" />
            <h2 className="text-2xl font-semibold text-white">Staff & Admin Operations Console</h2>
          </div>
          <p className="text-sm text-neutral-300 leading-relaxed">
            This management suite is restricted to authorized <strong>Staff</strong>, <strong>Managers</strong>, and <strong>Super Admins</strong>. You can still use the <strong>AI Business Intelligence</strong> advisor or return to the Customer Lounge.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setSection('ai-bi')}
              className="px-5 py-2.5 rounded-lg bg-[#8B5CF6] text-white text-xs font-semibold hover:bg-[#7C3AED]"
            >
              Open AI Business Intelligence
            </button>
            <button
              type="button"
              onClick={onRequireAuth}
              className="px-5 py-2.5 rounded-lg border border-white/15 text-white text-xs font-medium hover:bg-white/5"
            >
              Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-65px)] flex bg-[#09090C]">
      {notice && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-lg bg-[#14141C] border border-[#D4AF37]/50 text-xs text-white shadow-xl">
          {notice}
        </div>
      )}

      {/* Sidebar (Desktop) */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-white/10 bg-[#0D0D12] p-4 space-y-1">
        <div className="px-3 py-2 mb-2">
          <p className="text-[11px] uppercase tracking-widest text-[#D4AF37]">{role} Workspace</p>
          <p className="text-xs text-neutral-400 mt-0.5">24×7 HIGH Operations</p>
        </div>
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors text-left ${
                active
                  ? 'bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30'
                  : 'text-neutral-300 hover:bg-white/5 hover:text-white border border-transparent'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex bg-black/75">
          <div className="w-72 bg-[#0D0D12] border-r border-white/10 p-4 space-y-1 overflow-y-auto">
            <div className="flex items-center justify-between px-2 pb-3 border-b border-white/10">
              <span className="text-sm font-semibold text-white">Admin Navigation</span>
              <button type="button" onClick={() => setMobileNavOpen(false)} className="p-1 text-neutral-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            {visibleNav.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium ${
                    section === item.id ? 'bg-[#D4AF37]/15 text-[#D4AF37]' : 'text-neutral-300'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <main className="flex-1 min-w-0 p-6 lg:p-8 space-y-6 overflow-x-hidden">
        {/* Top Breadcrumb Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-white/15 text-neutral-300"
              aria-label="Open admin menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs text-neutral-400">
              <span>24×7 HIGH Console</span>
              <span className="mx-2">/</span>
              <span className="text-white font-medium">
                {NAV_ITEMS.find((n) => n.id === section)?.label}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => venueData.setIncludeDemoCatalog((v) => !v)}
              className={`px-3 py-1.5 rounded-lg border transition-colors ${
                venueData.includeDemoCatalog
                  ? 'border-[#8B5CF6]/50 bg-[#8B5CF6]/10 text-purple-200'
                  : 'border-white/15 text-neutral-400'
              }`}
            >
              {venueData.includeDemoCatalog ? 'Showing Demo + Live Records' : 'Live Firestore Records Only'}
            </button>
            {isManagerOrAbove && (
              <button
                type="button"
                onClick={async () => {
                  await venueData.seedStarterCatalog();
                  notify('Starter catalog seeded to Cloud Firestore.');
                }}
                className="px-3.5 py-1.5 rounded-lg bg-[#D4AF37] text-[#09090C] font-semibold hover:bg-[#E2C25B] inline-flex items-center gap-1.5"
              >
                <Database className="w-3.5 h-3.5" />
                Seed Firestore Catalog
              </button>
            )}
          </div>
        </div>

        {/* 1. OVERVIEW */}
        {section === 'overview' && (
          <div className="space-y-6">
            <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 tabular-nums">
              <div className="bg-[#121218] border border-white/10 rounded-xl p-5">
                <p className="text-xs text-neutral-400">Recorded Order Revenue</p>
                <p className="text-2xl font-semibold text-white mt-1">
                  ₹{financeStats.totalRevenue.toLocaleString()}
                </p>
                <p className="text-[11px] text-neutral-500 mt-1">{venueData.orders.length} orders tracked</p>
              </div>
              <div className="bg-[#121218] border border-white/10 rounded-xl p-5">
                <p className="text-xs text-neutral-400">Active Reservations</p>
                <p className="text-2xl font-semibold text-[#D4AF37] mt-1">
                  {venueData.reservations.filter((r) => r.status === 'Confirmed' || r.status === 'Seated').length}
                </p>
                <p className="text-[11px] text-neutral-500 mt-1">{venueData.tables.length} configured tables</p>
              </div>
              <div className="bg-[#121218] border border-white/10 rounded-xl p-5">
                <p className="text-xs text-neutral-400">Inventory Valuation</p>
                <p className="text-2xl font-semibold text-white mt-1">
                  ₹{financeStats.inventoryValuation.toLocaleString()}
                </p>
                <p className="text-[11px] text-neutral-500 mt-1">
                  {venueData.inventory.length} stock SKUs
                </p>
              </div>
              <div className="bg-[#121218] border border-white/10 rounded-xl p-5">
                <p className="text-xs text-neutral-400">Low Stock Alerts</p>
                <p className="text-2xl font-semibold text-amber-400 mt-1">
                  {financeStats.lowStockItems.length}
                </p>
                <p className="text-[11px] text-neutral-500 mt-1">Items at or below minimum threshold</p>
              </div>
            </div>

            {financeStats.lowStockItems.length > 0 && (
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-200">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    Low Stock Alert: {financeStats.lowStockItems.map((i) => `${i.name} (${i.quantity} ${i.unit})`).join(', ')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSection('inventory')}
                  className="px-3 py-1 rounded bg-amber-400 text-[#09090C] font-semibold"
                >
                  Restock Inventory
                </button>
              </div>
            )}

            <div className="grid lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 bg-[#121218] border border-white/10 rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-white">Weekly Revenue vs Operating Cost</h3>
                  <BarChart3 className="w-4 h-4 text-[#D4AF37]" />
                </div>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenueChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="day" stroke="#9CA3AF" fontSize={11} />
                      <YAxis stroke="#9CA3AF" fontSize={11} />
                      <Tooltip contentStyle={{ backgroundColor: '#121218', borderColor: '#2A2A35', fontSize: 12 }} />
                      <Bar dataKey="revenue" name="Revenue (₹)" fill="#D4AF37" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="expenses" name="Operating Cost (₹)" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-4 bg-[#121218] border border-white/10 rounded-xl p-6 space-y-4">
                <h3 className="text-base font-semibold text-white">Live Data Separation</h3>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  24×7 HIGH cleanly isolates demonstration showcase items from real Firestore business records.
                </p>
                <div className="space-y-2.5 text-xs tabular-nums pt-2 border-t border-white/10">
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Live Firestore Beverages</span>
                    <span className="text-white font-mono">{venueData.liveBeveragesCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Live Firestore Food</span>
                    <span className="text-white font-mono">{venueData.liveFoodCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Live Orders</span>
                    <span className="text-white font-mono">{venueData.orders.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Live Reservations</span>
                    <span className="text-white font-mono">{venueData.reservations.length}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSection('ai-bi')}
                  className="w-full py-2.5 rounded-lg bg-[#8B5CF6] text-white text-xs font-semibold hover:bg-[#7C3AED]"
                >
                  Launch AI Business Intelligence
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 2. POS & ORDERS */}
        {section === 'pos' && (
          <PosPanel
            beverages={venueData.beverages}
            foodItems={venueData.foodItems}
            tables={venueData.tables}
            orders={venueData.orders}
            isManagerOrAbove={isManagerOrAbove}
            onPlaceOrder={venueData.placeOrder}
            onUpdateOrderStatus={venueData.updateOrderStatus}
          />
        )}

        {/* 3. MENU OVERVIEW */}
        {section === 'menu' && (
          <div className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-5">
            <h3 className="text-lg font-semibold text-white">Unified Menu & Pricing Summary</h3>
            <div className="grid sm:grid-cols-3 gap-4 text-xs tabular-nums">
              <div className="p-4 rounded-lg bg-[#09090C] border border-white/10">
                <p className="text-neutral-400">Alcoholic Beverages</p>
                <p className="text-xl font-semibold text-[#D4AF37] mt-1">
                  {venueData.beverages.filter((b) => b.isAlcoholic).length} Items
                </p>
              </div>
              <div className="p-4 rounded-lg bg-[#09090C] border border-white/10">
                <p className="text-neutral-400">Non-Alcoholic Drinks</p>
                <p className="text-xl font-semibold text-white mt-1">
                  {venueData.beverages.filter((b) => !b.isAlcoholic).length} Items
                </p>
              </div>
              <div className="p-4 rounded-lg bg-[#09090C] border border-white/10">
                <p className="text-neutral-400">Culinary Dishes</p>
                <p className="text-xl font-semibold text-white mt-1">{venueData.foodItems.length} Items</p>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setSection('beverages')}
                className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#09090C] text-xs font-semibold"
              >
                Manage Beverages
              </button>
              <button
                type="button"
                onClick={() => setSection('food')}
                className="px-4 py-2 rounded-lg border border-white/15 text-white text-xs"
              >
                Manage Food
              </button>
            </div>
          </div>
        )}

        {/* 4. BEVERAGE MANAGEMENT */}
        {section === 'beverages' && (
          <div className="space-y-6">
            {isManagerOrAbove && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await venueData.saveBeverage(bevForm);
                  setBevForm({ ...bevForm, name: '', description: '' });
                  notify('Beverage saved to Firestore.');
                }}
                className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-4"
              >
                <h3 className="text-base font-semibold text-white">Add / Update Beverage Product</h3>
                <div className="grid sm:grid-cols-3 gap-3 text-xs">
                  <input
                    required
                    placeholder="Product Name"
                    value={bevForm.name || ''}
                    onChange={(e) => setBevForm({ ...bevForm, name: e.target.value })}
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  />
                  <select
                    value={bevForm.isAlcoholic ? 'alc' : 'na'}
                    onChange={(e) =>
                      setBevForm({
                        ...bevForm,
                        isAlcoholic: e.target.value === 'alc',
                        taxRate: e.target.value === 'alc' ? 18 : 5,
                      })
                    }
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  >
                    <option value="alc">Alcoholic</option>
                    <option value="na">Non-Alcoholic</option>
                  </select>
                  <input
                    required
                    placeholder="Category (e.g. Whisky, Mocktails)"
                    value={bevForm.category || ''}
                    onChange={(e) => setBevForm({ ...bevForm, category: e.target.value })}
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  />
                  <input
                    required
                    placeholder="Sub-Category (e.g. Single Malt)"
                    value={bevForm.subCategory || ''}
                    onChange={(e) => setBevForm({ ...bevForm, subCategory: e.target.value })}
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  />
                  <input
                    type="number"
                    required
                    placeholder="Price (₹)"
                    value={bevForm.price ?? 0}
                    onChange={(e) => setBevForm({ ...bevForm, price: Number(e.target.value) })}
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white tabular-nums"
                  />
                  <input
                    type="number"
                    placeholder="ABV %"
                    value={bevForm.abv ?? 0}
                    onChange={(e) => setBevForm({ ...bevForm, abv: Number(e.target.value) })}
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white tabular-nums"
                  />
                  <input
                    placeholder="Size (e.g. 60 ml)"
                    value={bevForm.size || ''}
                    onChange={(e) => setBevForm({ ...bevForm, size: e.target.value })}
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  />
                  <input
                    type="number"
                    placeholder="Stock Qty"
                    value={bevForm.stockQuantity ?? 20}
                    onChange={(e) => setBevForm({ ...bevForm, stockQuantity: Number(e.target.value) })}
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white tabular-nums"
                  />
                  <input
                    placeholder="Description"
                    value={bevForm.description || ''}
                    onChange={(e) => setBevForm({ ...bevForm, description: e.target.value })}
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#D4AF37] text-[#09090C] text-xs font-semibold hover:bg-[#E2C25B]"
                >
                  Save Beverage
                </button>
              </form>
            )}

            <div className="bg-[#121218] border border-white/10 rounded-xl p-6 overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-neutral-400">
                    <th className="py-2 pr-4">Name</th>
                    <th className="py-2 pr-4">Category</th>
                    <th className="py-2 pr-4 text-right">ABV</th>
                    <th className="py-2 pr-4 text-right">Price</th>
                    <th className="py-2 pr-4 text-right">Stock</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 tabular-nums">
                  {venueData.beverages.map((b) => (
                    <tr key={b.id}>
                      <td className="py-2.5 pr-4 text-white font-medium">{b.name}</td>
                      <td className="py-2.5 pr-4 text-neutral-400">
                        {b.category} · {b.subCategory}
                      </td>
                      <td className="py-2.5 pr-4 text-right text-neutral-300">{b.abv}%</td>
                      <td className="py-2.5 pr-4 text-right text-[#D4AF37]">₹{b.price}</td>
                      <td className="py-2.5 pr-4 text-right text-neutral-300">{b.stockQuantity}</td>
                      <td className="py-2.5 text-right">
                        {isSuperAdmin && !b.id.startsWith('demo-') && (
                          <button
                            type="button"
                            onClick={() => venueData.deleteBeverage(b.id)}
                            className="text-red-400 hover:text-red-300"
                          >
                            <Trash2 className="w-4 h-4 inline" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 5. FOOD MANAGEMENT */}
        {section === 'food' && (
          <div className="space-y-6">
            {isManagerOrAbove && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await venueData.saveFoodItem(foodForm);
                  setFoodForm({ ...foodForm, name: '', description: '' });
                  notify('Dish saved to Firestore.');
                }}
                className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-4"
              >
                <h3 className="text-base font-semibold text-white">Add Kitchen Dish</h3>
                <div className="grid sm:grid-cols-3 gap-3 text-xs">
                  <input
                    required
                    placeholder="Dish Name"
                    value={foodForm.name || ''}
                    onChange={(e) => setFoodForm({ ...foodForm, name: e.target.value })}
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  />
                  <select
                    value={foodForm.category}
                    onChange={(e) => setFoodForm({ ...foodForm, category: e.target.value as FoodItem['category'] })}
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  >
                    <option value="Starters">Starters</option>
                    <option value="Main Course">Main Course</option>
                    <option value="Snacks">Snacks</option>
                    <option value="Desserts">Desserts</option>
                  </select>
                  <select
                    value={foodForm.dietary}
                    onChange={(e) => setFoodForm({ ...foodForm, dietary: e.target.value as FoodItem['dietary'] })}
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  >
                    <option value="Vegetarian">Vegetarian</option>
                    <option value="Non-Vegetarian">Non-Vegetarian</option>
                    <option value="Vegan">Vegan</option>
                  </select>
                  <input
                    type="number"
                    required
                    placeholder="Price (₹)"
                    value={foodForm.price ?? 0}
                    onChange={(e) => setFoodForm({ ...foodForm, price: Number(e.target.value) })}
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white tabular-nums"
                  />
                  <input
                    placeholder="Portion Size"
                    value={foodForm.portionSize || ''}
                    onChange={(e) => setFoodForm({ ...foodForm, portionSize: e.target.value })}
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  />
                  <input
                    placeholder="Description"
                    value={foodForm.description || ''}
                    onChange={(e) => setFoodForm({ ...foodForm, description: e.target.value })}
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#D4AF37] text-[#09090C] text-xs font-semibold"
                >
                  Save Food Item
                </button>
              </form>
            )}

            <div className="bg-[#121218] border border-white/10 rounded-xl p-6 overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-neutral-400">
                    <th className="py-2 pr-4">Dish</th>
                    <th className="py-2 pr-4">Category</th>
                    <th className="py-2 pr-4">Dietary</th>
                    <th className="py-2 pr-4 text-right">Price</th>
                    <th className="py-2 text-right">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 tabular-nums">
                  {venueData.foodItems.map((f) => (
                    <tr key={f.id}>
                      <td className="py-2.5 pr-4 text-white font-medium">{f.name}</td>
                      <td className="py-2.5 pr-4 text-neutral-400">{f.category}</td>
                      <td className="py-2.5 pr-4 text-neutral-300">{f.dietary}</td>
                      <td className="py-2.5 pr-4 text-right text-[#D4AF37]">₹{f.price}</td>
                      <td className="py-2.5 text-right text-neutral-300">{f.stockQuantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 6. RESERVATIONS */}
        {section === 'reservations' && (
          <div className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-4">
            <h3 className="text-lg font-semibold text-white">Table Reservations Ledger</h3>
            {venueData.reservations.length === 0 ? (
              <p className="text-xs text-neutral-400">No reservations found yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-neutral-400">
                      <th className="py-2 pr-4">Guest</th>
                      <th className="py-2 pr-4">Table</th>
                      <th className="py-2 pr-4">Date & Slot</th>
                      <th className="py-2 pr-4 text-right">Guests</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 text-right">Update</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 tabular-nums">
                    {venueData.reservations.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 pr-4 text-white font-medium">{r.customerName}</td>
                        <td className="py-2.5 pr-4 text-neutral-300">
                          {r.tableCode} ({r.seatingCategory})
                        </td>
                        <td className="py-2.5 pr-4 text-neutral-300">
                          {r.date} · {r.timeSlot}
                        </td>
                        <td className="py-2.5 pr-4 text-right">{r.guests}</td>
                        <td className="py-2.5 pr-4 text-[#D4AF37]">{r.status}</td>
                        <td className="py-2.5 text-right space-x-2">
                          {r.status === 'Confirmed' && (
                            <button
                              type="button"
                              onClick={() => venueData.updateReservationStatus(r.id, 'Seated')}
                              className="px-2.5 py-1 rounded bg-[#D4AF37] text-[#09090C] font-semibold"
                            >
                              Seat Guest
                            </button>
                          )}
                          {r.status === 'Seated' && (
                            <button
                              type="button"
                              onClick={() => venueData.updateReservationStatus(r.id, 'Completed')}
                              className="px-2.5 py-1 rounded bg-emerald-500 text-[#09090C] font-semibold"
                            >
                              Complete
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* 7. TABLE MANAGEMENT */}
        {section === 'tables' && (
          <div className="space-y-6">
            {isManagerOrAbove && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await venueData.saveTable(tblForm);
                  setTblForm({ ...tblForm, tableCode: '' });
                  notify('Table saved.');
                }}
                className="bg-[#121218] border border-white/10 rounded-xl p-6 grid sm:grid-cols-5 gap-3 items-end text-xs"
              >
                <div>
                  <label className="block text-neutral-400 mb-1">Table Code</label>
                  <input
                    required
                    placeholder="VIP-02"
                    value={tblForm.tableCode || ''}
                    onChange={(e) => setTblForm({ ...tblForm, tableCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  />
                </div>
                <div>
                  <label className="block text-neutral-400 mb-1">Category</label>
                  <select
                    value={tblForm.category}
                    onChange={(e) => setTblForm({ ...tblForm, category: e.target.value as TableCategory })}
                    className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  >
                    {[
                      'Regular',
                      'Premium',
                      'VIP',
                      'Couple Seating',
                      'Group Seating',
                      'Private Party',
                      'Outdoor Seating',
                      'Rooftop Seating',
                    ].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-neutral-400 mb-1">Capacity</label>
                  <input
                    type="number"
                    min={1}
                    value={tblForm.capacity ?? 4}
                    onChange={(e) => setTblForm({ ...tblForm, capacity: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-neutral-400 mb-1">Zone</label>
                  <input
                    value={tblForm.zone || ''}
                    onChange={(e) => setTblForm({ ...tblForm, zone: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  />
                </div>
                <button type="submit" className="py-2 px-4 rounded-lg bg-[#D4AF37] text-[#09090C] font-semibold">
                  Add Table
                </button>
              </form>
            )}

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {venueData.tables.map((t) => (
                <div key={t.id} className="bg-[#121218] border border-white/10 rounded-xl p-4 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="font-mono text-[#D4AF37] font-semibold">{t.tableCode}</span>
                    <span className="text-neutral-300">{t.status}</span>
                  </div>
                  <p className="text-sm font-semibold text-white">{t.category}</p>
                  <p className="text-neutral-400">
                    {t.zone} · {t.capacity} Seats
                  </p>
                  <div className="pt-2 flex gap-1.5">
                    {(['Available', 'Occupied', 'Reserved'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => venueData.saveTable({ ...t, status: st })}
                        className={`flex-1 py-1 rounded border text-[11px] ${
                          t.status === st
                            ? 'border-[#D4AF37] text-[#D4AF37]'
                            : 'border-white/10 text-neutral-400'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 8. EVENTS */}
        {section === 'events' && (
          <div className="space-y-6">
            {isManagerOrAbove && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await venueData.saveEvent(evtForm);
                  setEvtForm({ ...evtForm, title: '', description: '' });
                  notify('Event published.');
                }}
                className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-4 text-xs"
              >
                <h3 className="text-base font-semibold text-white">Create Lounge Event</h3>
                <div className="grid sm:grid-cols-3 gap-3">
                  <input
                    required
                    placeholder="Event Title"
                    value={evtForm.title || ''}
                    onChange={(e) => setEvtForm({ ...evtForm, title: e.target.value })}
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  />
                  <select
                    value={evtForm.eventType}
                    onChange={(e) => setEvtForm({ ...evtForm, eventType: e.target.value as LoungeEvent['eventType'] })}
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  >
                    {[
                      'DJ Nights',
                      'Live Music',
                      'Bollywood Nights',
                      'EDM Nights',
                      'Karaoke',
                      "Ladies' Night",
                      'Weekend Parties',
                      'New Year Celebrations',
                      'Birthday Parties',
                      'Corporate Events',
                      'Private Parties',
                      'Sports Screenings',
                    ].map((et) => (
                      <option key={et} value={et}>
                        {et}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={evtForm.date || ''}
                    onChange={(e) => setEvtForm({ ...evtForm, date: e.target.value })}
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  />
                  <input
                    placeholder="Timing (e.g. 9 PM – 1 AM)"
                    value={evtForm.timing || ''}
                    onChange={(e) => setEvtForm({ ...evtForm, timing: e.target.value })}
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  />
                  <input
                    type="number"
                    placeholder="Entry Price (₹)"
                    value={evtForm.entryPrice ?? 0}
                    onChange={(e) => setEvtForm({ ...evtForm, entryPrice: Number(e.target.value) })}
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white tabular-nums"
                  />
                  <input
                    type="number"
                    placeholder="Capacity"
                    value={evtForm.capacity ?? 120}
                    onChange={(e) => setEvtForm({ ...evtForm, capacity: Number(e.target.value) })}
                    className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white tabular-nums"
                  />
                </div>
                <input
                  placeholder="Event Description"
                  value={evtForm.description || ''}
                  onChange={(e) => setEvtForm({ ...evtForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                />
                <button type="submit" className="px-5 py-2 rounded-lg bg-[#D4AF37] text-[#09090C] font-semibold">
                  Publish Event
                </button>
              </form>
            )}

            <div className="grid md:grid-cols-2 gap-4">
              {venueData.events.map((ev) => (
                <div key={ev.id} className="bg-[#121218] border border-white/10 rounded-xl p-5 space-y-2 text-xs">
                  <div className="flex justify-between text-[#D4AF37]">
                    <span>{ev.eventType}</span>
                    <span className="tabular-nums">
                      {ev.bookedCount} / {ev.capacity} Booked
                    </span>
                  </div>
                  <h4 className="text-base font-semibold text-white">{ev.title}</h4>
                  <p className="text-neutral-400">
                    {ev.date} · {ev.timing} · Entry ₹{ev.entryPrice}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 9. INVENTORY */}
        {section === 'inventory' && (
          <div className="space-y-6">
            {isManagerOrAbove && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await venueData.saveInventoryItem(invForm);
                  setInvForm({ ...invForm, sku: '', name: '' });
                  notify('Inventory record updated.');
                }}
                className="bg-[#121218] border border-white/10 rounded-xl p-6 grid sm:grid-cols-4 gap-3 items-end text-xs"
              >
                <div>
                  <label className="block text-neutral-400 mb-1">SKU</label>
                  <input
                    required
                    placeholder="ALC-VOD1"
                    value={invForm.sku || ''}
                    onChange={(e) => setInvForm({ ...invForm, sku: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  />
                </div>
                <div>
                  <label className="block text-neutral-400 mb-1">Item Name</label>
                  <input
                    required
                    placeholder="Belvedere Vodka 750ml"
                    value={invForm.name || ''}
                    onChange={(e) => setInvForm({ ...invForm, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  />
                </div>
                <div>
                  <label className="block text-neutral-400 mb-1">Category</label>
                  <select
                    value={invForm.category}
                    onChange={(e) => setInvForm({ ...invForm, category: e.target.value as InventoryItem['category'] })}
                    className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  >
                    {[
                      'Alcoholic Beverages',
                      'Non-Alcoholic Beverages',
                      'Food Ingredients',
                      'Cocktail Ingredients',
                      'Mocktail Ingredients',
                      'Bottles',
                      'Bar Equipment',
                      'Packaging Materials',
                    ].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-neutral-400 mb-1">Quantity & Unit Cost</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={invForm.quantity ?? 0}
                      onChange={(e) => setInvForm({ ...invForm, quantity: Number(e.target.value) })}
                      className="w-1/2 px-2 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white tabular-nums"
                    />
                    <input
                      type="number"
                      value={invForm.unitCost ?? 0}
                      onChange={(e) => setInvForm({ ...invForm, unitCost: Number(e.target.value) })}
                      className="w-1/2 px-2 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white tabular-nums"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="sm:col-span-4 py-2 px-4 rounded-lg bg-[#D4AF37] text-[#09090C] font-semibold w-fit"
                >
                  Save Inventory Item
                </button>
              </form>
            )}

            <div className="bg-[#121218] border border-white/10 rounded-xl p-6 overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-neutral-400">
                    <th className="py-2 pr-4">SKU</th>
                    <th className="py-2 pr-4">Item</th>
                    <th className="py-2 pr-4">Category</th>
                    <th className="py-2 pr-4 text-right">Stock</th>
                    <th className="py-2 pr-4 text-right">Min</th>
                    <th className="py-2 pr-4 text-right">Valuation</th>
                    <th className="py-2 pr-4 text-right">Wastage</th>
                    <th className="py-2 text-right">Quick Adjust</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 tabular-nums">
                  {venueData.inventory.map((inv) => {
                    const low = inv.quantity <= inv.minThreshold;
                    return (
                      <tr key={inv.id}>
                        <td className="py-2.5 pr-4 font-mono text-neutral-300">{inv.sku}</td>
                        <td className="py-2.5 pr-4 text-white font-medium">{inv.name}</td>
                        <td className="py-2.5 pr-4 text-neutral-400">{inv.category}</td>
                        <td className={`py-2.5 pr-4 text-right font-semibold ${low ? 'text-amber-400' : 'text-white'}`}>
                          {inv.quantity} {inv.unit}
                        </td>
                        <td className="py-2.5 pr-4 text-right text-neutral-400">{inv.minThreshold}</td>
                        <td className="py-2.5 pr-4 text-right text-neutral-300">
                          ₹{(inv.quantity * inv.unitCost).toLocaleString()}
                        </td>
                        <td className="py-2.5 pr-4 text-right text-neutral-400">{inv.wastageCount}</td>
                        <td className="py-2.5 text-right space-x-1.5">
                          <button
                            type="button"
                            onClick={() => venueData.saveInventoryItem({ ...inv, quantity: inv.quantity + 5 })}
                            className="px-2 py-1 rounded bg-white/10 text-white hover:bg-white/20"
                          >
                            +5
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              venueData.saveInventoryItem({
                                ...inv,
                                quantity: Math.max(0, inv.quantity - 1),
                                wastageCount: inv.wastageCount + 1,
                              })
                            }
                            className="px-2 py-1 rounded border border-red-500/30 text-red-300"
                          >
                            -1 Waste
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 10. SUPPLIERS & PURCHASE ORDERS */}
        {section === 'suppliers' && (
          <div className="space-y-6">
            <div className="grid md:grid-cols-3 gap-4">
              {venueData.suppliers.map((s) => (
                <div key={s.id} className="bg-[#121218] border border-white/10 rounded-xl p-5 space-y-1.5 text-xs">
                  <p className="text-[#D4AF37]">{s.category}</p>
                  <h4 className="text-sm font-semibold text-white">{s.name}</h4>
                  <p className="text-neutral-400">
                    Contact: {s.contactName} · {s.contactPhone || 'On file'}
                  </p>
                  <p className="text-neutral-500 tabular-nums">Lead Time: {s.leadTimeDays} days</p>
                </div>
              ))}
            </div>

            {isManagerOrAbove && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const sup = venueData.suppliers.find((s) => s.id === poForm.supplierId);
                  await venueData.createPurchaseOrder({
                    supplierId: poForm.supplierId,
                    supplierName: sup?.name || 'Supplier',
                    itemSummary: poForm.itemSummary,
                    totalAmount: poForm.totalAmount,
                  });
                  setPoForm({ ...poForm, itemSummary: '' });
                  notify('Purchase order issued.');
                }}
                className="bg-[#121218] border border-white/10 rounded-xl p-6 grid sm:grid-cols-4 gap-3 items-end text-xs"
              >
                <div>
                  <label className="block text-neutral-400 mb-1">Supplier</label>
                  <select
                    value={poForm.supplierId}
                    onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  >
                    {venueData.suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-neutral-400 mb-1">Items Summary</label>
                  <input
                    required
                    placeholder="12x Single Malt Reserve, 24x Botanical Tonic Cases"
                    value={poForm.itemSummary}
                    onChange={(e) => setPoForm({ ...poForm, itemSummary: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="py-2 px-4 rounded-lg bg-[#D4AF37] text-[#09090C] font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <PackageCheck className="w-4 h-4" />
                  Create PO (₹{poForm.totalAmount.toLocaleString()})
                </button>
              </form>
            )}

            {venueData.purchases.length > 0 && (
              <div className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-2 text-xs">
                <h4 className="text-sm font-semibold text-white">Recent Purchase Orders</h4>
                {venueData.purchases.map((po) => (
                  <div key={po.id} className="flex justify-between py-2 border-b border-white/5 tabular-nums">
                    <span>
                      <strong className="font-mono text-[#D4AF37]">{po.poNumber}</strong> · {po.supplierName} — {po.itemSummary}
                    </span>
                    <span className="text-white">
                      ₹{po.totalAmount.toLocaleString()} ({po.status})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 11. EMPLOYEES & RBAC */}
        {section === 'employees' && (
          <div className="space-y-6">
            {isManagerOrAbove && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await venueData.saveEmployee(empForm);
                  setEmpForm({ ...empForm, fullName: '' });
                  notify('Employee record saved.');
                }}
                className="bg-[#121218] border border-white/10 rounded-xl p-6 grid sm:grid-cols-5 gap-3 items-end text-xs"
              >
                <input
                  required
                  placeholder="Full Name"
                  value={empForm.fullName || ''}
                  onChange={(e) => setEmpForm({ ...empForm, fullName: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                />
                <select
                  value={empForm.designation}
                  onChange={(e) => setEmpForm({ ...empForm, designation: e.target.value as EmployeeRecord['designation'] })}
                  className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                >
                  {[
                    'General Manager',
                    'Bar Manager',
                    'Bartender',
                    'Head Chef',
                    'Assistant Chef',
                    'Waiter',
                    'Cashier',
                    'Receptionist',
                    'Security Staff',
                    'Housekeeping',
                    'Marketing Executive',
                  ].map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <input
                  placeholder="Shift"
                  value={empForm.shift || ''}
                  onChange={(e) => setEmpForm({ ...empForm, shift: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                />
                <input
                  type="number"
                  placeholder="Monthly Salary (₹)"
                  value={empForm.monthlySalary ?? 35000}
                  onChange={(e) => setEmpForm({ ...empForm, monthlySalary: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white tabular-nums"
                />
                <button type="submit" className="py-2 px-4 rounded-lg bg-[#D4AF37] text-[#09090C] font-semibold">
                  Add Staff
                </button>
              </form>
            )}

            <div className="bg-[#121218] border border-white/10 rounded-xl p-6 overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-neutral-400">
                    <th className="py-2 pr-4">ID</th>
                    <th className="py-2 pr-4">Name</th>
                    <th className="py-2 pr-4">Designation</th>
                    <th className="py-2 pr-4">Shift</th>
                    <th className="py-2 pr-4">Attendance</th>
                    <th className="py-2 pr-4 text-right">Salary</th>
                    <th className="py-2 text-right">Performance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 tabular-nums">
                  {venueData.employees.map((emp) => (
                    <tr key={emp.id}>
                      <td className="py-2.5 pr-4 font-mono text-[#D4AF37]">{emp.employeeId}</td>
                      <td className="py-2.5 pr-4 text-white font-medium">{emp.fullName}</td>
                      <td className="py-2.5 pr-4 text-neutral-300">{emp.designation}</td>
                      <td className="py-2.5 pr-4 text-neutral-400">{emp.shift}</td>
                      <td className="py-2.5 pr-4">
                        <select
                          value={emp.attendanceStatus}
                          onChange={(e) =>
                            venueData.saveEmployee({
                              ...emp,
                              attendanceStatus: e.target.value as EmployeeRecord['attendanceStatus'],
                            })
                          }
                          className="px-2 py-1 rounded bg-[#09090C] border border-white/15 text-xs text-white"
                        >
                          <option value="On Duty">On Duty</option>
                          <option value="Off Duty">Off Duty</option>
                          <option value="On Leave">On Leave</option>
                        </select>
                      </td>
                      <td className="py-2.5 pr-4 text-right text-neutral-300">
                        ₹{emp.monthlySalary.toLocaleString()}
                      </td>
                      <td className="py-2.5 text-right text-emerald-400">{emp.performanceScore}/100</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {isSuperAdmin && venueData.usersList.length > 0 && (
              <div className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-4">
                <h3 className="text-base font-semibold text-white">
                  Super Admin Role Assignment (RBAC Access Control)
                </h3>
                <div className="divide-y divide-white/10 text-xs">
                  {venueData.usersList.map((u) => (
                    <div key={u.uid} className="py-2.5 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-white font-medium">{u.displayName}</p>
                        <p className="text-neutral-500 font-mono text-[11px]">{u.uid}</p>
                      </div>
                      <select
                        value={u.role}
                        onChange={(e) => venueData.assignUserRole(u.uid, e.target.value as UserRole)}
                        className="px-3 py-1.5 rounded bg-[#09090C] border border-white/15 text-white"
                      >
                        <option value="CUSTOMER">CUSTOMER</option>
                        <option value="STAFF">STAFF</option>
                        <option value="MANAGER">MANAGER</option>
                        <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 12. CUSTOMERS (CRM) */}
        {section === 'customers' && (
          <div className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-semibold text-white">Customer Relationship Management & Segments</h3>
              <span className="text-xs text-neutral-400">
                PII isolated from analytics views
              </span>
            </div>
            <div className="grid sm:grid-cols-4 gap-3 text-xs tabular-nums">
              {(['New', 'Regular', 'Premium', 'Inactive'] as const).map((seg) => (
                <div key={seg} className="p-4 rounded-lg bg-[#09090C] border border-white/10">
                  <p className="text-neutral-400">{seg} Customers</p>
                  <p className="text-xl font-semibold text-white mt-1">
                    {venueData.customers.filter((c) => c.segment === seg).length}
                  </p>
                </div>
              ))}
            </div>
            {venueData.customers.length === 0 ? (
              <p className="text-xs text-neutral-400">Customer profiles populate automatically as guests sign in and place orders.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-neutral-400">
                      <th className="py-2 pr-4">Guest Name</th>
                      <th className="py-2 pr-4">Segment</th>
                      <th className="py-2 pr-4">Tier</th>
                      <th className="py-2 pr-4 text-right">Visits</th>
                      <th className="py-2 pr-4 text-right">Points</th>
                      <th className="py-2 text-right">Total Spend</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 tabular-nums">
                    {venueData.customers.map((c) => (
                      <tr key={c.id}>
                        <td className="py-2.5 pr-4 text-white font-medium">{c.fullName}</td>
                        <td className="py-2.5 pr-4 text-[#D4AF37]">{c.segment}</td>
                        <td className="py-2.5 pr-4 text-neutral-300">{c.membershipLevel}</td>
                        <td className="py-2.5 pr-4 text-right">{c.visitCount}</td>
                        <td className="py-2.5 pr-4 text-right">{c.loyaltyPoints}</td>
                        <td className="py-2.5 text-right text-white">₹{c.totalSpend.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* 13. FINANCE & ACCOUNTING */}
        {section === 'finance' && (
          <div className="space-y-6">
            <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 tabular-nums text-xs">
              <div className="bg-[#121218] border border-white/10 rounded-xl p-5">
                <p className="text-neutral-400">Total Revenue</p>
                <p className="text-2xl font-semibold text-white mt-1">₹{financeStats.totalRevenue.toLocaleString()}</p>
              </div>
              <div className="bg-[#121218] border border-white/10 rounded-xl p-5">
                <p className="text-neutral-400">Gross Profit (Est.)</p>
                <p className="text-2xl font-semibold text-emerald-400 mt-1">
                  ₹{Math.round(financeStats.grossProfit).toLocaleString()}
                </p>
              </div>
              <div className="bg-[#121218] border border-white/10 rounded-xl p-5">
                <p className="text-neutral-400">GST & Excise Collected</p>
                <p className="text-2xl font-semibold text-[#D4AF37] mt-1">
                  ₹{financeStats.totalTaxCollected.toLocaleString()}
                </p>
              </div>
              <div className="bg-[#121218] border border-white/10 rounded-xl p-5">
                <p className="text-neutral-400">Monthly Payroll + OpEx</p>
                <p className="text-2xl font-semibold text-white mt-1">
                  ₹{(financeStats.totalExpenses + financeStats.payrollMonthly).toLocaleString()}
                </p>
              </div>
            </div>

            <div className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-4">
              <h3 className="text-base font-semibold text-white">Financial Performance Trend</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={revenueChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="day" stroke="#9CA3AF" fontSize={11} />
                    <YAxis stroke="#9CA3AF" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#121218', borderColor: '#2A2A35', fontSize: 12 }} />
                    <Line type="monotone" dataKey="revenue" name="Revenue (₹)" stroke="#D4AF37" strokeWidth={2} />
                    <Line type="monotone" dataKey="expenses" name="Expenses (₹)" stroke="#8B5CF6" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {isManagerOrAbove && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await venueData.saveExpense(expForm);
                  setExpForm({ ...expForm, title: '' });
                  notify('Operating expense recorded.');
                }}
                className="bg-[#121218] border border-white/10 rounded-xl p-6 grid sm:grid-cols-5 gap-3 items-end text-xs"
              >
                <input
                  required
                  placeholder="Expense Title"
                  value={expForm.title || ''}
                  onChange={(e) => setExpForm({ ...expForm, title: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                />
                <select
                  value={expForm.category}
                  onChange={(e) => setExpForm({ ...expForm, category: e.target.value as ExpenseRecord['category'] })}
                  className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                >
                  {['Salaries', 'Rent', 'Electricity', 'Marketing', 'Supplier Payment', 'COGS', 'Maintenance'].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  placeholder="Amount (₹)"
                  value={expForm.amount ?? 0}
                  onChange={(e) => setExpForm({ ...expForm, amount: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white tabular-nums"
                />
                <input
                  type="number"
                  placeholder="GST Input (₹)"
                  value={expForm.gstAmount ?? 0}
                  onChange={(e) => setExpForm({ ...expForm, gstAmount: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white tabular-nums"
                />
                <button type="submit" className="py-2 px-4 rounded-lg bg-[#D4AF37] text-[#09090C] font-semibold">
                  Record Expense
                </button>
              </form>
            )}

            <div className="grid lg:grid-cols-2 gap-6 text-xs">
              <div className="bg-[#121218] border border-white/10 rounded-xl p-5 space-y-3">
                <h4 className="text-sm font-semibold text-white">Expense Ledger</h4>
                {venueData.expenses.length === 0 ? (
                  <p className="text-neutral-500">No expenses logged yet.</p>
                ) : (
                  venueData.expenses.map((ex) => (
                    <div key={ex.id} className="flex justify-between py-2 border-b border-white/5 tabular-nums">
                      <span>
                        <strong className="text-white">{ex.title}</strong> · {ex.category} ({ex.date})
                      </span>
                      <span className="text-red-300">₹{ex.amount.toLocaleString()}</span>
                    </div>
                  ))
                )}
              </div>

              <div className="bg-[#121218] border border-white/10 rounded-xl p-5 space-y-3">
                <h4 className="text-sm font-semibold text-white">Payment Reconciliation</h4>
                {venueData.payments.length === 0 ? (
                  <p className="text-neutral-500">Payments appear automatically when POS/Customer orders settle.</p>
                ) : (
                  venueData.payments.map((p) => (
                    <div key={p.id} className="flex justify-between py-2 border-b border-white/5 tabular-nums">
                      <span>
                        <strong className="font-mono text-[#D4AF37]">{p.orderNumber}</strong> · {p.method} ({p.type})
                      </span>
                      <span className={p.type === 'Refund' ? 'text-red-300' : 'text-emerald-400'}>
                        {p.type === 'Refund' ? '-' : '+'}₹{p.amount.toLocaleString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* 14. MARKETING */}
        {section === 'marketing' && (
          <div className="space-y-6">
            {isManagerOrAbove && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await venueData.savePromotion(promoForm);
                  setPromoForm({ ...promoForm, title: '', code: '' });
                  notify('Promotional campaign launched.');
                }}
                className="bg-[#121218] border border-white/10 rounded-xl p-6 grid sm:grid-cols-5 gap-3 items-end text-xs"
              >
                <input
                  required
                  placeholder="Campaign Title"
                  value={promoForm.title || ''}
                  onChange={(e) => setPromoForm({ ...promoForm, title: e.target.value })}
                  className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                />
                <input
                  required
                  placeholder="Code (NIGHT20)"
                  value={promoForm.code || ''}
                  onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase() })}
                  className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white uppercase"
                />
                <input
                  type="number"
                  placeholder="Discount %"
                  value={promoForm.discountPercent ?? 15}
                  onChange={(e) => setPromoForm({ ...promoForm, discountPercent: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white tabular-nums"
                />
                <button type="submit" className="py-2 px-4 rounded-lg bg-[#D4AF37] text-[#09090C] font-semibold">
                  Launch Promo
                </button>
              </form>
            )}
            <div className="grid sm:grid-cols-3 gap-4">
              {venueData.promotions.map((p) => (
                <div key={p.id} className="bg-[#121218] border border-white/10 rounded-xl p-5 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="font-mono text-[#D4AF37] font-semibold">{p.code}</span>
                    <span className="text-emerald-400">{p.discountPercent}% OFF</span>
                  </div>
                  <h4 className="text-sm font-semibold text-white">{p.title}</h4>
                  <p className="text-neutral-400">
                    {p.schedule} · Segment: {p.targetSegment}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 15. AI BUSINESS INTELLIGENCE */}
        {section === 'ai-bi' && <AIBusinessIntelligence onRequireAuth={onRequireAuth} />}

        {/* 16. REPORTS */}
        {section === 'reports' && (
          <div className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-4">
            <h3 className="text-lg font-semibold text-white">Operational & Analytical Reports</h3>
            <p className="text-xs text-neutral-400">
              Generate interactive dataset reports inside AI Business Intelligence or export tax invoices directly from POS & Orders.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setSection('ai-bi')}
                className="px-4 py-2 rounded-lg bg-[#8B5CF6] text-white text-xs font-semibold"
              >
                Open AI Analytics Report Studio
              </button>
              <button
                type="button"
                onClick={() => setSection('pos')}
                className="px-4 py-2 rounded-lg border border-white/15 text-white text-xs"
              >
                Open POS Invoices
              </button>
            </div>
          </div>
        )}

        {/* 17. SETTINGS (COMPLIANCE, HOURS, TAXES) */}
        {section === 'settings' && (
          <div className="bg-[#121218] border border-white/10 rounded-xl p-6 max-w-2xl space-y-4">
            <h3 className="text-lg font-semibold text-white">
              Licensing, Alcohol Service Hours & Tax Settings
            </h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Configure applicable state excise rules, minimum legal drinking age, permitted alcohol service window, and GST/VAT percentages. 24×7 HIGH strictly enforces these rules at checkout.
            </p>
            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-neutral-400 mb-1">Jurisdiction / Excise Policy</label>
                <input
                  value={settingsDraft.jurisdiction}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, jurisdiction: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
                />
              </div>
              <div>
                <label className="block text-neutral-400 mb-1">Minimum Drinking Age</label>
                <input
                  type="number"
                  min={18}
                  max={25}
                  value={settingsDraft.minimumDrinkingAge}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, minimumDrinkingAge: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-neutral-400 mb-1">Alcohol Service Start Hour (0–23)</label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={settingsDraft.alcoholServiceStartHour}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, alcoholServiceStartHour: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-neutral-400 mb-1">Alcohol Service End Hour (0–23)</label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={settingsDraft.alcoholServiceEndHour}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, alcoholServiceEndHour: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-neutral-400 mb-1">Food GST %</label>
                <input
                  type="number"
                  value={settingsDraft.foodGstPercent}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, foodGstPercent: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-neutral-400 mb-1">Alcohol VAT / Excise %</label>
                <input
                  type="number"
                  value={settingsDraft.beverageVatPercent}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, beverageVatPercent: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white tabular-nums"
                />
              </div>
            </div>
            {isSuperAdmin ? (
              <button
                type="button"
                onClick={async () => {
                  await venueData.saveVenueSettings(settingsDraft);
                  notify('Compliance and tax settings saved.');
                }}
                className="px-5 py-2.5 rounded-lg bg-[#D4AF37] text-[#09090C] text-xs font-semibold hover:bg-[#E2C25B]"
              >
                Save Compliance Settings
              </button>
            ) : (
              <p className="text-xs text-amber-300">Only a Super Admin can modify licensing settings.</p>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
