import React, { useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import { AIBusinessIntelligence } from './components/AIBusinessIntelligence';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { CustomerLounge } from './components/CustomerLounge';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './context/AuthContext';
import { useVenueData } from './hooks/useVenueData';
import { CartItem } from './types/domain';

type AppView = 'lounge' | 'ai-advisor' | 'management';

const MainShell: React.FC = () => {
  const { firebaseUser, account, logout, isStaffOrAbove } = useAuth();
  const venueData = useVenueData();

  const [view, setView] = useState<AppView>('lounge');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  const handleAddToCart = (item: CartItem) => {
    setCartItems((prev) => {
      const existing = prev.find((c) => c.id === item.id);
      if (existing) {
        return prev.map((c) =>
          c.id === item.id ? { ...c, quantity: c.quantity + item.quantity } : c
        );
      }
      return [...prev, item];
    });
  };

  const handleUpdateQty = (id: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((c) => (c.id === id ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const cartCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="min-h-screen bg-[#09090C] text-[#F4F2EE] flex flex-col">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-[#09090C]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setView('lounge')}
            className="font-display text-2xl font-semibold tracking-tight text-[#D4AF37] whitespace-nowrap shrink-0"
          >
            24×7 HIGH
          </button>

          <nav className="flex items-center gap-5 sm:gap-7 text-xs sm:text-sm font-medium text-neutral-300 overflow-x-auto">
            <button
              type="button"
              onClick={() => setView('lounge')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-white ${
                view === 'lounge' ? 'text-white underline underline-offset-8 decoration-[#D4AF37]' : ''
              }`}
            >
              Lounge
            </button>
            <button
              type="button"
              onClick={() => setView('ai-advisor')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-white ${
                view === 'ai-advisor' ? 'text-white underline underline-offset-8 decoration-[#D4AF37]' : ''
              }`}
            >
              AI Advisor
            </button>
            <button
              type="button"
              onClick={() => setView('management')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-white ${
                view === 'management' ? 'text-white underline underline-offset-8 decoration-[#D4AF37]' : ''
              }`}
            >
              {isStaffOrAbove ? 'Management' : 'Operations'}
            </button>
            {firebaseUser && firebaseUser.emailVerified ? (
              <button
                type="button"
                onClick={logout}
                className="whitespace-nowrap shrink-0 text-neutral-400 hover:text-white transition-colors"
                title={`Signed in as ${account?.displayName || firebaseUser.email}`}
              >
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="whitespace-nowrap shrink-0 text-[#D4AF37] hover:text-[#E2C25B] transition-colors"
              >
                Sign In
              </button>
            )}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#09090C] text-xs font-semibold hover:bg-[#E2C25B] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 tabular-nums"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Order Bag ({cartCount})
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1">
        {view === 'lounge' && (
          <CustomerLounge
            beverages={venueData.beverages}
            foodItems={venueData.foodItems}
            tables={venueData.tables}
            events={venueData.events}
            promotions={venueData.promotions}
            venueSettings={venueData.venueSettings}
            orders={venueData.orders}
            reservations={venueData.reservations}
            notifications={venueData.notifications}
            feedbackList={venueData.feedbackList}
            onAddToCart={handleAddToCart}
            onOpenCart={() => setCartOpen(true)}
            onCreateReservation={venueData.createReservation}
            onCancelReservation={(id) => venueData.updateReservationStatus(id, 'Cancelled')}
            onCancelOrder={(ord) => venueData.updateOrderStatus(ord, 'Cancelled')}
            onBookEvent={venueData.bookEventSeat}
            onSubmitFeedback={venueData.submitFeedback}
            onMarkNotificationRead={venueData.markNotificationRead}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {view === 'ai-advisor' && (
          <div className="max-w-7xl mx-auto px-6 py-10">
            <AIBusinessIntelligence onRequireAuth={() => setAuthModalOpen(true)} />
          </div>
        )}

        {view === 'management' && (
          <AdminDashboard
            venueData={venueData}
            onRequireAuth={() => setAuthModalOpen(true)}
          />
        )}
      </div>

      <footer className="border-t border-white/10 bg-[#0D0D12] py-8 px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <span>24×7 HIGH · Where Every Hour Becomes an Experience.</span>
          <span>
            Dining 24 Hours · Alcohol Service {venueData.venueSettings.alcoholServiceStartHour}:00–
            {venueData.venueSettings.alcoholServiceEndHour}:00 ({venueData.venueSettings.minimumDrinkingAge}+ Verified Guests)
          </span>
        </div>
      </footer>

      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cartItems}
        onUpdateQty={handleUpdateQty}
        onRemove={(id) => setCartItems((prev) => prev.filter((c) => c.id !== id))}
        onClear={() => setCartItems([])}
        promotions={venueData.promotions}
        venueSettings={venueData.venueSettings}
        onPlaceOrder={venueData.placeOrder}
        onRequireAuth={() => {
          setCartOpen(false);
          setAuthModalOpen(true);
        }}
      />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <MainShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
