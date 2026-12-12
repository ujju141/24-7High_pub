import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Minus,
  Plus,
  Receipt,
  Search,
  Trash2,
} from 'lucide-react';
import { exportOrderInvoicePdf } from '../lib/pdfExport';
import {
  BeverageItem,
  CartItem,
  FoodItem,
  LoungeTable,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
} from '../types/domain';

interface Props {
  beverages: BeverageItem[];
  foodItems: FoodItem[];
  tables: LoungeTable[];
  orders: OrderRecord[];
  isManagerOrAbove: boolean;
  onPlaceOrder: (params: {
    items: CartItem[];
    source: 'Customer App' | 'POS Terminal';
    paymentMethod: PaymentMethod;
    tableNumber?: string;
    discountOverride?: number;
    customerNameOverride?: string;
    notes?: string;
  }) => Promise<OrderRecord>;
  onUpdateOrderStatus: (order: OrderRecord, nextStatus: OrderStatus) => Promise<void>;
}

const WORKFLOW_STEPS: OrderStatus[] = ['Placed', 'Confirmed', 'Preparing', 'Ready', 'Served', 'Completed'];

export const PosPanel: React.FC<Props> = ({
  beverages,
  foodItems,
  tables,
  orders,
  isManagerOrAbove,
  onPlaceOrder,
  onUpdateOrderStatus,
}) => {
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'beverage' | 'food'>('all');
  const [posCart, setPosCart] = useState<CartItem[]>([]);
  const [tableCode, setTableCode] = useState(tables[0]?.tableCode || 'Bar Counter');
  const [guestName, setGuestName] = useState('Walk-In Guest');
  const [discountAmt, setDiscountAmt] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [lastOrder, setLastOrder] = useState<{ order: OrderRecord; items: CartItem[] } | null>(null);

  const catalog = useMemo(() => {
    const bev = beverages
      .filter((b) => b.available)
      .map((b) => ({
        id: b.id,
        name: b.name,
        kind: 'beverage' as const,
        isAlcoholic: b.isAlcoholic,
        price: b.price,
        taxRate: b.taxRate,
        sizeOrPortion: b.size,
        category: b.category,
      }));
    const food = foodItems
      .filter((f) => f.available)
      .map((f) => ({
        id: f.id,
        name: f.name,
        kind: 'food' as const,
        isAlcoholic: false,
        price: f.price,
        taxRate: f.taxRate,
        sizeOrPortion: f.portionSize || '1 Portion',
        category: f.category,
      }));
    return [...bev, ...food].filter((item) => {
      if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return item.name.toLowerCase().includes(q) || item.category.toLowerCase().includes(q);
      }
      return true;
    });
  }, [beverages, foodItems, kindFilter, search]);

  const addItem = (item: (typeof catalog)[number]) => {
    setPosCart((prev) => {
      const existing = prev.find((c) => c.id === item.id);
      if (existing) {
        return prev.map((c) => (c.id === item.id ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [
        ...prev,
        {
          id: item.id,
          name: item.name,
          kind: item.kind,
          isAlcoholic: item.isAlcoholic,
          price: item.price,
          taxRate: item.taxRate,
          quantity: 1,
          sizeOrPortion: item.sizeOrPortion,
        },
      ];
    });
  };

  const subtotal = posCart.reduce((s, i) => s + i.price * i.quantity, 0);
  const taxableRatio = subtotal > 0 ? Math.max(0, subtotal - discountAmt) / subtotal : 1;
  const taxTotal = Number(
    posCart.reduce((s, i) => s + i.price * i.quantity * taxableRatio * (i.taxRate / 100), 0).toFixed(2)
  );
  const grandTotal = Number((Math.max(0, subtotal - discountAmt) + taxTotal).toFixed(2));

  const submitPosOrder = async () => {
    if (posCart.length === 0) return;
    setBusy(true);
    setFeedback(null);
    try {
      const snapshotItems = [...posCart];
      const order = await onPlaceOrder({
        items: posCart,
        source: 'POS Terminal',
        paymentMethod,
        tableNumber: tableCode,
        discountOverride: discountAmt,
        customerNameOverride: guestName,
      });
      setLastOrder({ order, items: snapshotItems });
      setPosCart([]);
      setDiscountAmt(0);
      setFeedback({ type: 'ok', text: `POS Invoice #${order.orderNumber} settled (${paymentMethod}).` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'POS checkout failed.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: POS Product Selector */}
        <div className="lg:col-span-7 bg-[#121218] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Quick search POS menu..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-xs text-white"
              />
            </div>
            <div className="flex gap-1 p-1 rounded-lg bg-[#09090C] border border-white/10">
              {(['all', 'beverage', 'food'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKindFilter(k)}
                  className={`px-3 py-1.5 rounded text-xs capitalize ${
                    kindFilter === k ? 'bg-[#D4AF37] text-[#09090C] font-semibold' : 'text-neutral-400'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5 max-h-[460px] overflow-y-auto pr-1">
            {catalog.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => addItem(item)}
                className="text-left p-3 rounded-lg bg-[#09090C] border border-white/10 hover:border-[#D4AF37]/60 transition-colors flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-white truncate">{item.name}</p>
                  <p className="text-[11px] text-neutral-400 truncate">
                    {item.category} · {item.sizeOrPortion}
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#D4AF37] tabular-nums shrink-0">
                  ₹{item.price}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Active POS Ticket */}
        <div className="lg:col-span-5 bg-[#121218] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#D4AF37]" />
              <h3 className="text-base font-semibold text-white">POS Billing Ticket</h3>
            </div>
            {lastOrder && (
              <button
                type="button"
                onClick={() =>
                  exportOrderInvoicePdf(
                    lastOrder.order,
                    lastOrder.items.map((i) => ({
                      name: i.name,
                      quantity: i.quantity,
                      unitPrice: i.price,
                      taxAmount: Number(((i.price * i.quantity * i.taxRate) / 100).toFixed(2)),
                      lineTotal: Number((i.price * i.quantity * (1 + i.taxRate / 100)).toFixed(2)),
                    }))
                  )
                }
                className="text-xs text-[#D4AF37] hover:underline inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" />
                Last Invoice PDF
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div>
              <label className="block text-neutral-400 mb-1">Table / Zone</label>
              <select
                value={tableCode}
                onChange={(e) => setTableCode(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
              >
                <option value="Bar Counter">Bar Counter</option>
                {tables.map((t) => (
                  <option key={t.id} value={t.tableCode}>
                    {t.tableCode} ({t.category})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-neutral-400 mb-1">Guest Name</label>
              <input
                type="text"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
              />
            </div>
          </div>

          <div className="space-y-2 max-h-48 overflow-y-auto">
            {posCart.length === 0 ? (
              <p className="text-xs text-neutral-500 py-6 text-center">
                Select drinks or dishes from the left to build a POS bill.
              </p>
            ) : (
              posCart.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#09090C] border border-white/10 text-xs"
                >
                  <div className="min-w-0">
                    <p className="text-white truncate">{c.name}</p>
                    <p className="text-neutral-400 tabular-nums">₹{c.price} × {c.quantity}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setPosCart((prev) =>
                          prev
                            .map((x) => (x.id === c.id ? { ...x, quantity: x.quantity - 1 } : x))
                            .filter((x) => x.quantity > 0)
                        )
                      }
                      className="p-1 rounded border border-white/15 text-neutral-300"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPosCart((prev) =>
                          prev.map((x) => (x.id === c.id ? { ...x, quantity: x.quantity + 1 } : x))
                        )
                      }
                      className="p-1 rounded border border-white/15 text-neutral-300"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPosCart((prev) => prev.filter((x) => x.id !== c.id))}
                      className="p-1 text-neutral-500 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs pt-2 border-t border-white/10">
            <div>
              <label className="block text-neutral-400 mb-1">Discount (₹)</label>
              <input
                type="number"
                min={0}
                value={discountAmt}
                onChange={(e) => setDiscountAmt(Math.max(0, Number(e.target.value)))}
                className="w-full px-2.5 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white tabular-nums"
              />
            </div>
            <div>
              <label className="block text-neutral-400 mb-1">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-2.5 py-2 rounded-lg bg-[#09090C] border border-white/15 text-white"
              >
                <option value="Card">Card</option>
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="Online Gateway">Online Gateway</option>
              </select>
            </div>
          </div>

          <div className="space-y-1 text-xs text-neutral-300 tabular-nums pt-2 border-t border-white/10">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>₹{subtotal.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>Taxes (GST / VAT)</span>
              <span>₹{taxTotal.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm font-semibold text-white pt-1">
              <span>Grand Total</span>
              <span>₹{grandTotal.toLocaleString()}</span>
            </div>
          </div>

          {feedback && (
            <div
              className={`p-3 rounded-lg text-xs border flex items-center gap-2 ${
                feedback.type === 'ok'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-red-500/10 border-red-500/30 text-red-300'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback.text}</span>
            </div>
          )}

          <button
            type="button"
            disabled={busy || posCart.length === 0}
            onClick={submitPosOrder}
            className="w-full py-2.5 rounded-lg bg-[#D4AF37] text-[#09090C] text-xs font-semibold hover:bg-[#E2C25B] disabled:opacity-50"
          >
            {busy ? 'Settling...' : 'Settle & Generate Invoice'}
          </button>
        </div>
      </div>

      {/* Live Order Queue & Lifecycle Tracking */}
      <div className="bg-[#121218] border border-white/10 rounded-xl p-6 space-y-4">
        <h3 className="text-lg font-semibold text-white">Live Order Pipeline & Refunds</h3>
        {orders.length === 0 ? (
          <p className="text-xs text-neutral-400">No orders recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-neutral-400">
                  <th className="py-2.5 pr-4">Order #</th>
                  <th className="py-2.5 pr-4">Guest / Table</th>
                  <th className="py-2.5 pr-4">Source</th>
                  <th className="py-2.5 pr-4">Payment</th>
                  <th className="py-2.5 pr-4 text-right">Total</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Workflow Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 tabular-nums">
                {orders.map((ord) => {
                  const idx = WORKFLOW_STEPS.indexOf(ord.status);
                  const nextStep = idx >= 0 && idx < WORKFLOW_STEPS.length - 1 ? WORKFLOW_STEPS[idx + 1] : null;
                  return (
                    <tr key={ord.id}>
                      <td className="py-3 pr-4 font-mono text-white">{ord.orderNumber}</td>
                      <td className="py-3 pr-4 text-neutral-300">
                        {ord.customerName} · {ord.tableNumber || 'Counter'}
                      </td>
                      <td className="py-3 pr-4 text-neutral-400">{ord.source}</td>
                      <td className="py-3 pr-4 text-neutral-300">
                        {ord.paymentMethod} ({ord.paymentStatus})
                      </td>
                      <td className="py-3 pr-4 text-right text-white font-semibold">
                        ₹{ord.grandTotal.toLocaleString()}
                      </td>
                      <td className="py-3 pr-4 text-[#D4AF37] font-medium">{ord.status}</td>
                      <td className="py-3 text-right space-x-2 whitespace-nowrap">
                        {nextStep && (
                          <button
                            type="button"
                            onClick={() => onUpdateOrderStatus(ord, nextStep)}
                            className="px-2.5 py-1 rounded bg-[#D4AF37] text-[#09090C] font-semibold hover:bg-[#E2C25B]"
                          >
                            Mark {nextStep}
                          </button>
                        )}
                        {isManagerOrAbove && ord.status !== 'Cancelled' && ord.status !== 'Refunded' && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateOrderStatus(ord, ord.paymentStatus === 'Paid' ? 'Refunded' : 'Cancelled')
                            }
                            className="px-2.5 py-1 rounded border border-red-500/30 text-red-300 hover:bg-red-500/10"
                          >
                            {ord.paymentStatus === 'Paid' ? 'Refund' : 'Cancel'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
