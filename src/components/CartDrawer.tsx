import React, { useState } from 'react';
import { CheckCircle2, CreditCard, Minus, Plus, ShieldAlert, ShoppingBag, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isAlcoholServiceOpen } from '../hooks/useVenueData';
import { CartItem, OrderRecord, PaymentMethod, PromotionCampaign, VenueSettings } from '../types/domain';

interface Props {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (id: string, delta: number) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  promotions: PromotionCampaign[];
  venueSettings: VenueSettings;
  onPlaceOrder: (params: {
    items: CartItem[];
    source: 'Customer App' | 'POS Terminal';
    paymentMethod: PaymentMethod;
    tableNumber?: string;
    promoCode?: string;
    notes?: string;
  }) => Promise<OrderRecord>;
  onRequireAuth: () => void;
}

export const CartDrawer: React.FC<Props> = ({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemove,
  onClear,
  promotions,
  venueSettings,
  onPlaceOrder,
  onRequireAuth,
}) => {
  const { firebaseUser, account, verifyCustomerAge } = useAuth();
  const [tableNumber, setTableNumber] = useState('Table R-01');
  const [promoCode, setPromoCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [notes, setNotes] = useState('');
  const [birthYearInput, setBirthYearInput] = useState('1996');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  if (!open) return null;

  const containsAlcohol = items.some((i) => i.isAlcoholic);
  const serviceOpen = isAlcoholServiceOpen(venueSettings);
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const matchedPromo = promotions.find(
    (p) => p.isActive && p.code.toUpperCase() === promoCode.trim().toUpperCase()
  );
  const discount = matchedPromo ? Math.round((subtotal * matchedPromo.discountPercent) / 100) : 0;
  const taxableRatio = subtotal > 0 ? Math.max(0, subtotal - discount) / subtotal : 1;
  const taxTotal = Number(
    items.reduce((s, i) => s + i.price * i.quantity * taxableRatio * (i.taxRate / 100), 0).toFixed(2)
  );
  const grandTotal = Number((Math.max(0, subtotal - discount) + taxTotal).toFixed(2));

  const handleCheckout = async () => {
    setErrorMsg(null);
    if (!firebaseUser || !firebaseUser.emailVerified) {
      onRequireAuth();
      return;
    }

    if (containsAlcohol && !account?.ageVerified) {
      setErrorMsg(`Please confirm your birth year (${venueSettings.minimumDrinkingAge}+ legal age verification) below before ordering alcohol.`);
      return;
    }

    setSubmitting(true);
    try {
      const order = await onPlaceOrder({
        items,
        source: 'Customer App',
        paymentMethod,
        tableNumber,
        promoCode: matchedPromo?.code,
        notes,
      });
      setConfirmedOrder(order);
      onClear();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-md bg-[#111117] border-l border-white/10 h-full flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#D4AF37]" />
            <h2 className="text-xl font-semibold text-white">Your Lounge Order</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              onClose();
            }}
            aria-label="Close cart drawer"
            className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/5"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {confirmedOrder ? (
            <div className="p-5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 space-y-3">
              <div className="flex items-center gap-2 text-emerald-400 font-semibold">
                <CheckCircle2 className="w-5 h-5" />
                <span>Order #{confirmedOrder.orderNumber} Placed</span>
              </div>
              <p className="text-xs text-neutral-300 leading-relaxed">
                Your order has been routed to the 24×7 HIGH bar & kitchen queue for {confirmedOrder.tableNumber}.
              </p>
              <div className="pt-2 border-t border-white/10 flex justify-between text-sm font-medium text-white tabular-nums">
                <span>Grand Total ({confirmedOrder.paymentMethod})</span>
                <span>₹{confirmedOrder.grandTotal.toLocaleString()}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setConfirmedOrder(null);
                  onClose();
                }}
                className="w-full py-2.5 rounded-lg bg-[#D4AF37] text-[#09090C] text-sm font-semibold hover:bg-[#E2C25B]"
              >
                Continue Exploring
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-neutral-600 mx-auto" />
              <p className="text-sm text-neutral-400">Your cart is empty. Add cocktails, pours, or gourmet dishes from the menu.</p>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-[#09090C] border border-white/10"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{item.name}</p>
                      <p className="text-xs text-neutral-400 mt-0.5 tabular-nums">
                        {item.sizeOrPortion} · ₹{item.price} · {item.taxRate}% tax
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, -1)}
                        className="w-7 h-7 rounded border border-white/15 flex items-center justify-center text-neutral-300 hover:bg-white/10"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-xs font-mono tabular-nums text-white">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, 1)}
                        className="w-7 h-7 rounded border border-white/15 flex items-center justify-center text-neutral-300 hover:bg-white/10"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemove(item.id)}
                        className="p-1.5 text-neutral-500 hover:text-red-400"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {containsAlcohol && !serviceOpen && (
                <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                  <span>
                    Licensed alcohol service hours are {venueSettings.alcoholServiceStartHour}:00 to {venueSettings.alcoholServiceEndHour}:00. Remove alcoholic items to place an order outside licensed service hours.
                  </span>
                </div>
              )}

              {containsAlcohol && firebaseUser && !account?.ageVerified && (
                <div className="p-4 rounded-lg bg-[#1A1822] border border-[#8B5CF6]/30 space-y-2.5">
                  <p className="text-xs font-medium text-[#D4AF37]">
                    Legal Age Verification ({venueSettings.minimumDrinkingAge}+ Required)
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1925}
                      max={2010}
                      value={birthYearInput}
                      onChange={(e) => setBirthYearInput(e.target.value)}
                      className="flex-1 px-3 py-1.5 rounded bg-[#09090C] border border-white/15 text-xs text-white tabular-nums"
                      placeholder="Birth Year (e.g. 1996)"
                    />
                    <button
                      type="button"
                      onClick={() => verifyCustomerAge(Number(birthYearInput))}
                      className="px-3 py-1.5 rounded bg-[#D4AF37] text-[#09090C] text-xs font-semibold hover:bg-[#E2C25B]"
                    >
                      Verify Age
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-3 pt-2 border-t border-white/10">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">Table / Delivery Spot</label>
                    <input
                      type="text"
                      value={tableNumber}
                      onChange={(e) => setTableNumber(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">Promo Code</label>
                    <input
                      type="text"
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value)}
                      placeholder="GOLDENHOUR"
                      className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-xs text-white uppercase"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-neutral-400 mb-1">Payment Method</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['UPI', 'Card', 'Online Gateway', 'Cash'] as PaymentMethod[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentMethod(m)}
                        className={`py-2 px-2 rounded-lg text-[11px] font-medium border transition-colors ${
                          paymentMethod === m
                            ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#D4AF37]'
                            : 'bg-[#09090C] border-white/10 text-neutral-400 hover:text-white'
                        }`}
                      >
                        {m === 'Online Gateway' ? 'Online' : m}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-neutral-400 mb-1">Special Instructions</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Less ice, extra lime, allergy notes..."
                    className="w-full px-3 py-2 rounded-lg bg-[#09090C] border border-white/15 text-xs text-white"
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                  {errorMsg}
                </div>
              )}
            </>
          )}
        </div>

        {items.length > 0 && !confirmedOrder && (
          <div className="p-6 border-t border-white/10 bg-[#0D0D12] space-y-3">
            <div className="space-y-1.5 text-xs text-neutral-300 tabular-nums">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>₹{subtotal.toLocaleString()}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Promo ({matchedPromo?.code})</span>
                  <span>-₹{discount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>GST & Excise VAT</span>
                <span>₹{taxTotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm font-semibold text-white pt-2 border-t border-white/10">
                <span>Total Payable</span>
                <span>₹{grandTotal.toLocaleString()}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={handleCheckout}
              className="w-full py-3 px-4 rounded-lg bg-[#D4AF37] text-[#09090C] text-sm font-semibold hover:bg-[#E2C25B] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <CreditCard className="w-4 h-4" />
              {submitting ? 'Confirming Order...' : firebaseUser ? 'Place Order' : 'Sign In to Place Order'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
