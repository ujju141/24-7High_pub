import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_VENUE_SETTINGS,
  DEMO_BEVERAGES,
  DEMO_EMPLOYEES,
  DEMO_EVENTS,
  DEMO_FOOD,
  DEMO_INVENTORY,
  DEMO_PROMOTIONS,
  DEMO_SUPPLIERS,
  DEMO_TABLES,
} from '../data/demoCatalog';
import { useAuth } from '../context/AuthContext';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import {
  BeverageItem,
  CartItem,
  CustomerProfile,
  EmployeeRecord,
  ExpenseRecord,
  FeedbackRecord,
  FoodItem,
  InventoryItem,
  LoungeEvent,
  LoungeTable,
  NotificationItem,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PaymentRecord,
  PromotionCampaign,
  PurchaseOrder,
  ReservationRecord,
  SupplierRecord,
  UserAccount,
  UserRole,
  VenueSettings,
} from '../types/domain';

function makeSafeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function isAlcoholServiceOpen(settings: VenueSettings, hourOverride?: number): boolean {
  const nowHour = hourOverride !== undefined ? hourOverride : new Date().getHours();
  const start = settings.alcoholServiceStartHour;
  const end = settings.alcoholServiceEndHour;
  if (start <= end) {
    return nowHour >= start && nowHour < end;
  }
  // Cross-midnight service window e.g., 11:00 to 01:00
  return nowHour >= start || nowHour < end;
}

export function useVenueData() {
  const { authReady, firebaseUser, account, isStaffOrAbove, isManagerOrAbove, isSuperAdmin } = useAuth();

  const [includeDemoCatalog, setIncludeDemoCatalog] = useState(true);
  const [loading, setLoading] = useState(true);
  const [liveBeverages, setLiveBeverages] = useState<BeverageItem[]>([]);
  const [liveFood, setLiveFood] = useState<FoodItem[]>([]);
  const [liveTables, setLiveTables] = useState<LoungeTable[]>([]);
  const [liveEvents, setLiveEvents] = useState<LoungeEvent[]>([]);
  const [livePromotions, setLivePromotions] = useState<PromotionCampaign[]>([]);
  const [venueSettings, setVenueSettings] = useState<VenueSettings>(DEFAULT_VENUE_SETTINGS);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [reservations, setReservations] = useState<ReservationRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [feedbackList, setFeedbackList] = useState<FeedbackRecord[]>([]);

  // Operations collections (Staff/Manager/Admin)
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [purchases, setPurchases] = useState<PurchaseOrder[]>([]);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [usersList, setUsersList] = useState<UserAccount[]>([]);

  const loadCatalog = useCallback(async () => {
    try {
      const [bevSnap, foodSnap, tblSnap, evtSnap, promoSnap, fbSnap] = await Promise.all([
        getDocs(query(collection(db, 'beverages'), where('isActive', '==', true), limit(80))),
        getDocs(query(collection(db, 'food_items'), where('isActive', '==', true), limit(80))),
        getDocs(query(collection(db, 'tables'), where('isActive', '==', true), limit(50))),
        getDocs(query(collection(db, 'events'), where('isActive', '==', true), limit(30))),
        getDocs(query(collection(db, 'promotions'), where('isActive', '==', true), limit(25))),
        getDocs(query(collection(db, 'feedback'), where('isPublic', '==', true), limit(30))),
      ]);

      setLiveBeverages(bevSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BeverageItem, 'id'>) })));
      setLiveFood(foodSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FoodItem, 'id'>) })));
      setLiveTables(tblSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LoungeTable, 'id'>) })));
      setLiveEvents(evtSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LoungeEvent, 'id'>) })));
      setLivePromotions(promoSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PromotionCampaign, 'id'>) })));
      setFeedbackList(fbSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FeedbackRecord, 'id'>) })));

      const settingsSnap = await getDocs(query(collection(db, 'venue_settings'), where('isPublic', '==', true), limit(1)));
      if (!settingsSnap.empty) {
        setVenueSettings(settingsSnap.docs[0].data() as VenueSettings);
      }
    } catch (err) {
      console.warn('Public catalog load notice:', err);
    }
  }, []);

  const loadAuthenticatedData = useCallback(async () => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) {
      setOrders([]);
      setReservations([]);
      setNotifications([]);
      return;
    }

    try {
      const uid = firebaseUser.uid;
      const orderQ = isStaffOrAbove
        ? query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(80))
        : query(collection(db, 'orders'), where('customerId', '==', uid), limit(40));

      const resQ = isStaffOrAbove
        ? query(collection(db, 'reservations'), orderBy('createdAt', 'desc'), limit(80))
        : query(collection(db, 'reservations'), where('customerId', '==', uid), limit(40));

      const notifQ = query(collection(db, 'notifications'), where('userId', '==', uid), limit(30));

      const [orderSnap, resSnap, notifSnap] = await Promise.all([
        getDocs(orderQ),
        getDocs(resQ),
        getDocs(notifQ),
      ]);

      setOrders(orderSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) })));
      setReservations(resSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReservationRecord, 'id'>) })));
      setNotifications(notifSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) })));

      if (isStaffOrAbove) {
        const invSnap = await getDocs(query(collection(db, 'inventory'), limit(80)));
        setInventory(invSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InventoryItem, 'id'>) })));
      }

      if (isManagerOrAbove) {
        const [supSnap, poSnap, empSnap, custSnap, expSnap, paySnap, usrSnap] = await Promise.all([
          getDocs(query(collection(db, 'suppliers'), limit(40))),
          getDocs(query(collection(db, 'purchases'), limit(50))),
          getDocs(query(collection(db, 'employees'), limit(60))),
          getDocs(query(collection(db, 'customers'), limit(80))),
          getDocs(query(collection(db, 'expenses'), limit(80))),
          getDocs(query(collection(db, 'payments'), limit(80))),
          getDocs(query(collection(db, 'users'), limit(80))),
        ]);

        setSuppliers(supSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupplierRecord, 'id'>) })));
        setPurchases(poSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PurchaseOrder, 'id'>) })));
        setEmployees(empSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EmployeeRecord, 'id'>) })));
        setCustomers(custSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CustomerProfile, 'id'>) })));
        setExpenses(expSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ExpenseRecord, 'id'>) })));
        setPayments(paySnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) })));
        setUsersList(usrSnap.docs.map((d) => d.data() as UserAccount));
      }
    } catch (err) {
      console.error('Error loading operational data:', err);
    }
  }, [authReady, firebaseUser, isStaffOrAbove, isManagerOrAbove]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([loadCatalog(), loadAuthenticatedData()]);
    setLoading(false);
  }, [loadCatalog, loadAuthenticatedData]);

  useEffect(() => {
    if (!authReady) return;
    refreshAll();
  }, [authReady, refreshAll]);

  // Separate live Firestore records from sample demonstration items cleanly
  const beverages = useMemo(() => {
    if (!includeDemoCatalog) return liveBeverages;
    const liveIds = new Set(liveBeverages.map((b) => b.id));
    return [...liveBeverages, ...DEMO_BEVERAGES.filter((d) => !liveIds.has(d.id))];
  }, [liveBeverages, includeDemoCatalog]);

  const foodItems = useMemo(() => {
    if (!includeDemoCatalog) return liveFood;
    const liveIds = new Set(liveFood.map((f) => f.id));
    return [...liveFood, ...DEMO_FOOD.filter((d) => !liveIds.has(d.id))];
  }, [liveFood, includeDemoCatalog]);

  const tables = useMemo(() => {
    if (!includeDemoCatalog) return liveTables;
    const liveIds = new Set(liveTables.map((t) => t.id));
    return [...liveTables, ...DEMO_TABLES.filter((d) => !liveIds.has(d.id))];
  }, [liveTables, includeDemoCatalog]);

  const events = useMemo(() => {
    if (!includeDemoCatalog) return liveEvents;
    const liveIds = new Set(liveEvents.map((e) => e.id));
    return [...liveEvents, ...DEMO_EVENTS.filter((d) => !liveIds.has(d.id))];
  }, [liveEvents, includeDemoCatalog]);

  const promotions = useMemo(() => {
    if (!includeDemoCatalog) return livePromotions;
    const liveIds = new Set(livePromotions.map((p) => p.id));
    return [...livePromotions, ...DEMO_PROMOTIONS.filter((d) => !liveIds.has(d.id))];
  }, [livePromotions, includeDemoCatalog]);

  const effectiveInventory = useMemo(() => {
    if (!includeDemoCatalog || inventory.length > 0) return inventory;
    return DEMO_INVENTORY;
  }, [inventory, includeDemoCatalog]);

  const effectiveSuppliers = useMemo(() => {
    if (!includeDemoCatalog || suppliers.length > 0) return suppliers;
    return DEMO_SUPPLIERS;
  }, [suppliers, includeDemoCatalog]);

  const effectiveEmployees = useMemo(() => {
    if (!includeDemoCatalog || employees.length > 0) return employees;
    return DEMO_EMPLOYEES;
  }, [employees, includeDemoCatalog]);

  const writeAuditLog = async (action: string, entityType: string, entityId: string, details: string) => {
    if (!firebaseUser) return;
    const logId = makeSafeId('log');
    try {
      await setDoc(doc(db, 'audit_logs', logId), {
        actorUid: firebaseUser.uid,
        action,
        entityType,
        entityId,
        details: details.slice(0, 480),
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking audit log
    }
  };

  // Guarded explicit seed action for Admin/Manager (max 1 batch)
  const seedStarterCatalog = async () => {
    if (!isManagerOrAbove || !firebaseUser) {
      throw new Error('Only Managers or Super Admins can seed the starter Firestore catalog.');
    }
    const batch = writeBatch(db);
    DEMO_BEVERAGES.slice(0, 8).forEach(({ id, ...rest }) => {
      batch.set(doc(db, 'beverages', id), {
        ...rest,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    DEMO_FOOD.slice(0, 6).forEach(({ id, ...rest }) => {
      batch.set(doc(db, 'food_items', id), {
        ...rest,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    DEMO_TABLES.forEach(({ id, ...rest }) => {
      batch.set(doc(db, 'tables', id), {
        ...rest,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    DEMO_EVENTS.forEach(({ id, ...rest }) => {
      batch.set(doc(db, 'events', id), {
        ...rest,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    DEMO_PROMOTIONS.forEach(({ id, ...rest }) => {
      batch.set(doc(db, 'promotions', id), {
        ...rest,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    DEMO_SUPPLIERS.forEach(({ id, ...rest }) => {
      batch.set(doc(db, 'suppliers', id), {
        ...rest,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    DEMO_INVENTORY.forEach(({ id, ...rest }) => {
      batch.set(doc(db, 'inventory', id), {
        ...rest,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    DEMO_EMPLOYEES.forEach(({ id, ...rest }) => {
      batch.set(doc(db, 'employees', id), {
        ...rest,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    batch.set(doc(db, 'venue_settings', 'config'), {
      ...DEFAULT_VENUE_SETTINGS,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    await writeAuditLog('SEED_CATALOG', 'system', 'config', 'Seeded initial 24x7 HIGH catalog into Firestore');
    await refreshAll();
  };

  // Place Customer or POS Order
  const placeOrder = async (params: {
    items: CartItem[];
    source: 'Customer App' | 'POS Terminal';
    paymentMethod: PaymentMethod;
    tableNumber?: string;
    promoCode?: string;
    discountOverride?: number;
    customerNameOverride?: string;
    notes?: string;
  }): Promise<OrderRecord> => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      throw new Error('Please sign in with a verified account to place an order.');
    }
    if (params.items.length === 0) {
      throw new Error('Your order cart is empty.');
    }

    const containsAlcohol = params.items.some((i) => i.isAlcoholic);
    if (containsAlcohol) {
      if (!isStaffOrAbove && !account?.ageVerified) {
        throw new Error(
          `Minimum legal drinking age (${venueSettings.minimumDrinkingAge}+) verification is required before ordering alcoholic beverages.`
        );
      }
      if (!isAlcoholServiceOpen(venueSettings)) {
        throw new Error(
          `Alcohol service is permitted only between ${venueSettings.alcoholServiceStartHour}:00 and ${venueSettings.alcoholServiceEndHour}:00 per ${venueSettings.jurisdiction}. Non-alcoholic beverages and food remain available.`
        );
      }
    }

    const subtotal = params.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    let discount = params.discountOverride ?? 0;

    if (params.promoCode) {
      const matched = promotions.find(
        (p) => p.isActive && p.code.toUpperCase() === params.promoCode?.trim().toUpperCase()
      );
      if (matched) {
        discount = Math.round((subtotal * matched.discountPercent) / 100);
      }
    }

    const taxableRatio = subtotal > 0 ? Math.max(0, subtotal - discount) / subtotal : 1;
    const taxTotal = Number(
      params.items
        .reduce((sum, item) => sum + item.price * item.quantity * taxableRatio * (item.taxRate / 100), 0)
        .toFixed(2)
    );
    const grandTotal = Number((Math.max(0, subtotal - discount) + taxTotal).toFixed(2));
    const orderId = makeSafeId('ord');
    const orderNumber = `247-${Date.now().toString().slice(-6)}`;
    const isPosPaid = params.source === 'POS Terminal';

    if (params.paymentMethod === 'Online Gateway') {
      const token = await firebaseUser.getIdToken();
      const gwRes = await fetch('/api/pos/gateway-intent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ amount: grandTotal, orderNumber, method: params.paymentMethod }),
      });
      if (!gwRes.ok) {
        const errBody = await gwRes.json().catch(() => ({}));
        throw new Error(errBody.error || 'Online gateway authorization failed.');
      }
    }

    const orderPayload = {
      orderNumber,
      customerId: firebaseUser.uid,
      customerName: params.customerNameOverride?.trim() || account?.displayName || 'Guest',
      tableNumber: params.tableNumber?.trim() || 'Lounge Counter',
      source: params.source,
      status: (isPosPaid ? 'Confirmed' : 'Placed') as OrderStatus,
      paymentMethod: params.paymentMethod,
      paymentStatus: (isPosPaid ? 'Paid' : 'Pending') as 'Pending' | 'Paid' | 'Refunded',
      subtotal: Number(subtotal.toFixed(2)),
      discount: Number(discount.toFixed(2)),
      taxTotal,
      grandTotal,
      containsAlcohol,
      ageVerified: containsAlcohol ? Boolean(account?.ageVerified || isStaffOrAbove) : true,
      itemCount: params.items.reduce((acc, i) => acc + i.quantity, 0),
      notes: params.notes?.trim() || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'orders', orderId), orderPayload);

      params.items.forEach((item, idx) => {
        const itemRef = doc(db, 'order_items', `${orderId}_${idx}`);
        const itemTax = Number((item.price * item.quantity * taxableRatio * (item.taxRate / 100)).toFixed(2));
        batch.set(itemRef, {
          orderId,
          customerId: firebaseUser.uid,
          productId: item.id,
          productName: item.name,
          kind: item.kind,
          unitPrice: item.price,
          quantity: item.quantity,
          taxAmount: itemTax,
          lineTotal: Number((item.price * item.quantity + itemTax).toFixed(2)),
          createdAt: serverTimestamp(),
        });
      });

      if (isPosPaid && isStaffOrAbove) {
        batch.set(doc(db, 'payments', makeSafeId('pay')), {
          orderId,
          orderNumber,
          method: params.paymentMethod,
          amount: grandTotal,
          taxCollected: taxTotal,
          type: 'Charge',
          reconciled: true,
          createdAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'notifications', makeSafeId('ntf')), {
        userId: firebaseUser.uid,
        title: `Order #${orderNumber} ${orderPayload.status}`,
        message: `Total ₹${grandTotal.toLocaleString()} via ${params.paymentMethod}.`,
        category: 'Order',
        isRead: false,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      await writeAuditLog('CREATE_ORDER', 'orders', orderId, `Order ${orderNumber} placed for ₹${grandTotal}`);
      await refreshAll();
      return { id: orderId, ...orderPayload };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}`);
    }
  };

  const updateOrderStatus = async (order: OrderRecord, nextStatus: OrderStatus) => {
    if (!isStaffOrAbove && !(order.customerId === firebaseUser?.uid && nextStatus === 'Cancelled')) {
      throw new Error('Unauthorized to update order status.');
    }
    try {
      const updates: Record<string, unknown> = {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      };
      if (nextStatus === 'Completed') {
        updates.paymentStatus = 'Paid';
      } else if (nextStatus === 'Refunded') {
        updates.paymentStatus = 'Refunded';
      }
      await updateDoc(doc(db, 'orders', order.id), updates);

      // Record payment or refund ledger on completion/refund
      if (nextStatus === 'Completed' && order.paymentStatus !== 'Paid' && isStaffOrAbove) {
        await setDoc(doc(db, 'payments', makeSafeId('pay')), {
          orderId: order.id,
          orderNumber: order.orderNumber,
          method: order.paymentMethod,
          amount: order.grandTotal,
          taxCollected: order.taxTotal,
          type: 'Charge',
          reconciled: true,
          createdAt: serverTimestamp(),
        });
        // Award loyalty points (1 pt per ₹100)
        if (isManagerOrAbove) {
          const pts = Math.max(1, Math.floor(order.grandTotal / 100));
          await setDoc(doc(db, 'loyalty_points', makeSafeId('loy')), {
            customerId: order.customerId,
            points: pts,
            reason: `Completed Order #${order.orderNumber}`,
            createdAt: serverTimestamp(),
          });
          await updateDoc(doc(db, 'customers', order.customerId), {
            loyaltyPoints: increment(pts),
            visitCount: increment(1),
            totalSpend: increment(order.grandTotal),
            lastVisitAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
      } else if (nextStatus === 'Refunded' && isStaffOrAbove) {
        await setDoc(doc(db, 'payments', makeSafeId('ref')), {
          orderId: order.id,
          orderNumber: order.orderNumber,
          method: order.paymentMethod,
          amount: order.grandTotal,
          taxCollected: order.taxTotal,
          type: 'Refund',
          reconciled: true,
          createdAt: serverTimestamp(),
        });
      }

      // Deduct inventory stock proportionally when completed
      if (nextStatus === 'Completed' && isStaffOrAbove) {
        const itemsSnap = await getDocs(query(collection(db, 'order_items'), where('orderId', '==', order.id), limit(40)));
        for (const itemDoc of itemsSnap.docs) {
          const line = itemDoc.data() as { productId: string; kind: string; quantity: number };
          const targetCol = line.kind === 'beverage' ? 'beverages' : 'food_items';
          const isLiveDoc = (line.kind === 'beverage' ? liveBeverages : liveFood).some((x) => x.id === line.productId);
          if (isLiveDoc) {
            await updateDoc(doc(db, targetCol, line.productId), {
              stockQuantity: increment(-Math.abs(line.quantity)),
              updatedAt: serverTimestamp(),
            }).catch(() => {});
          }
        }
      }

      await writeAuditLog('UPDATE_ORDER_STATUS', 'orders', order.id, `${order.orderNumber} -> ${nextStatus}`);
      await refreshAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  // Transactional Table Reservation avoiding double bookings
  const createReservation = async (input: {
    table: LoungeTable;
    date: string;
    timeSlot: string;
    guests: number;
    specialRequests?: string;
  }) => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      throw new Error('Please sign in with a verified account to reserve a table.');
    }

    // Ensure table exists in Firestore so exists(/tables/tableId) rule succeeds
    const tableRef = doc(db, 'tables', input.table.id);
    if (!liveTables.some((t) => t.id === input.table.id)) {
      if (isManagerOrAbove) {
        const { id: _tableId, ...tableFields } = input.table;
        await setDoc(tableRef, { ...tableFields, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      } else {
        throw new Error('This sample table has not been published to live reservations yet. Please ask an admin/manager to initialize the live catalog.');
      }
    }

    const cleanSlot = input.timeSlot.replace(/[^a-zA-Z0-9_-]/g, '');
    const slotKey = `${input.table.id}_${input.date}_${cleanSlot}`;

    // Check active conflict
    const conflictSnap = await getDocs(
      query(
        collection(db, 'reservations'),
        where('slotKey', '==', slotKey),
        limit(5)
      )
    );
    const hasConflict = conflictSnap.docs.some((d) => {
      const st = d.data().status;
      return st === 'Confirmed' || st === 'Seated';
    });
    if (hasConflict) {
      throw new Error(`Table ${input.table.tableCode} is already booked for ${input.date} at ${input.timeSlot}. Please pick another slot or table.`);
    }

    const resId = makeSafeId('res');
    try {
      await setDoc(doc(db, 'reservations', resId), {
        customerId: firebaseUser.uid,
        customerName: account?.displayName || 'Guest',
        tableId: input.table.id,
        tableCode: input.table.tableCode,
        seatingCategory: input.table.category,
        date: input.date,
        timeSlot: input.timeSlot,
        slotKey,
        guests: input.guests,
        specialRequests: input.specialRequests?.trim() || '',
        status: 'Confirmed',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'notifications', makeSafeId('ntf')), {
        userId: firebaseUser.uid,
        title: `Table ${input.table.tableCode} Confirmed`,
        message: `${input.table.category} for ${input.guests} guests on ${input.date} (${input.timeSlot}).`,
        category: 'Reservation',
        isRead: false,
        createdAt: serverTimestamp(),
      });

      await writeAuditLog('CREATE_RESERVATION', 'reservations', resId, `Booked ${input.table.tableCode} for ${input.date} ${input.timeSlot}`);
      await refreshAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `reservations/${resId}`);
    }
  };

  const updateReservationStatus = async (reservationId: string, status: ReservationRecord['status']) => {
    try {
      await updateDoc(doc(db, 'reservations', reservationId), {
        status,
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog('UPDATE_RESERVATION', 'reservations', reservationId, `Status -> ${status}`);
      await refreshAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reservations/${reservationId}`);
    }
  };

  const bookEventSeat = async (evt: LoungeEvent) => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      throw new Error('Please sign in to RSVP or book event passes.');
    }
    if (evt.bookedCount >= evt.capacity || evt.status === 'Sold Out') {
      throw new Error('This event is sold out.');
    }
    const isLive = liveEvents.some((e) => e.id === evt.id);
    if (isLive) {
      try {
        await updateDoc(doc(db, 'events', evt.id), {
          bookedCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `events/${evt.id}`);
      }
    }
    await setDoc(doc(db, 'notifications', makeSafeId('ntf')), {
      userId: firebaseUser.uid,
      title: `Event Pass Reserved: ${evt.title}`,
      message: `${evt.date} · ${evt.timing} · Entry ₹${evt.entryPrice.toLocaleString()}`,
      category: 'Promotion',
      isRead: false,
      createdAt: serverTimestamp(),
    });
    await refreshAll();
  };

  const submitFeedback = async (rating: number, comment: string) => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      throw new Error('Please sign in to leave feedback.');
    }
    const fbId = makeSafeId('fb');
    try {
      await setDoc(doc(db, 'feedback', fbId), {
        customerId: firebaseUser.uid,
        customerName: account?.displayName || 'Guest',
        rating,
        comment: comment.trim().slice(0, 580),
        isPublic: true,
        createdAt: serverTimestamp(),
      });
      await refreshAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `feedback/${fbId}`);
    }
  };

  // Admin & Manager CRUD mutations
  const saveBeverage = async (item: Partial<BeverageItem> & { id?: string }) => {
    const id = item.id || makeSafeId('bev');
    const isExisting = liveBeverages.some((b) => b.id === id);
    const payload = {
      name: item.name || 'New Beverage',
      isAlcoholic: Boolean(item.isAlcoholic),
      category: item.category || 'Cocktails',
      subCategory: item.subCategory || 'Signature',
      imageUrl: item.imageUrl || '',
      description: item.description || '',
      price: Number(item.price || 0),
      costPrice: Number(item.costPrice || 0),
      taxRate: Number(item.taxRate ?? (item.isAlcoholic ? 18 : 5)),
      size: item.size || '60 ml',
      available: item.available ?? true,
      isActive: item.isActive ?? true,
      abv: Number(item.abv || 0),
      ingredients: item.ingredients || '',
      allergens: item.allergens || 'None',
      stockQuantity: Number(item.stockQuantity ?? 20),
      isBestseller: Boolean(item.isBestseller),
      isHappyHour: Boolean(item.isHappyHour),
      isTodaysSpecial: Boolean(item.isTodaysSpecial),
      updatedAt: serverTimestamp(),
      ...(isExisting ? {} : { createdAt: serverTimestamp() }),
    };
    try {
      await setDoc(doc(db, 'beverages', id), payload, { merge: isExisting });
      await writeAuditLog(isExisting ? 'UPDATE_BEVERAGE' : 'CREATE_BEVERAGE', 'beverages', id, payload.name);
      await refreshAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `beverages/${id}`);
    }
  };

  const deleteBeverage = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'beverages', id));
      await refreshAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `beverages/${id}`);
    }
  };

  const saveFoodItem = async (item: Partial<FoodItem> & { id?: string }) => {
    const id = item.id || makeSafeId('food');
    const isExisting = liveFood.some((f) => f.id === id);
    const payload = {
      name: item.name || 'New Dish',
      category: item.category || 'Starters',
      dietary: item.dietary || 'Vegetarian',
      imageUrl: item.imageUrl || '',
      description: item.description || '',
      price: Number(item.price || 0),
      costPrice: Number(item.costPrice || 0),
      taxRate: Number(item.taxRate ?? 5),
      portionSize: item.portionSize || '1 Portion',
      available: item.available ?? true,
      isActive: item.isActive ?? true,
      ingredients: item.ingredients || '',
      allergens: item.allergens || 'None',
      stockQuantity: Number(item.stockQuantity ?? 25),
      isBestseller: Boolean(item.isBestseller),
      isTodaysSpecial: Boolean(item.isTodaysSpecial),
      updatedAt: serverTimestamp(),
      ...(isExisting ? {} : { createdAt: serverTimestamp() }),
    };
    try {
      await setDoc(doc(db, 'food_items', id), payload, { merge: isExisting });
      await writeAuditLog(isExisting ? 'UPDATE_FOOD' : 'CREATE_FOOD', 'food_items', id, payload.name);
      await refreshAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `food_items/${id}`);
    }
  };

  const saveInventoryItem = async (item: Partial<InventoryItem> & { id?: string }) => {
    const id = item.id || makeSafeId('inv');
    const isExisting = inventory.some((i) => i.id === id);
    const payload = {
      sku: item.sku || `SKU-${Date.now().toString().slice(-4)}`,
      name: item.name || 'Stock Item',
      category: item.category || 'Alcoholic Beverages',
      unit: item.unit || 'Bottles',
      quantity: Math.max(0, Number(item.quantity ?? 0)),
      minThreshold: Math.max(0, Number(item.minThreshold ?? 5)),
      unitCost: Math.max(0, Number(item.unitCost ?? 0)),
      supplierId: item.supplierId || '',
      expiryDate: item.expiryDate || '',
      wastageCount: Math.max(0, Number(item.wastageCount ?? 0)),
      updatedAt: serverTimestamp(),
      ...(isExisting ? {} : { createdAt: serverTimestamp() }),
    };
    try {
      await setDoc(doc(db, 'inventory', id), payload, { merge: isExisting });
      await refreshAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `inventory/${id}`);
    }
  };

  const saveEmployee = async (emp: Partial<EmployeeRecord> & { id?: string }) => {
    const id = emp.id || makeSafeId('emp');
    const isExisting = employees.some((e) => e.id === id);
    const payload = {
      employeeId: emp.employeeId || `EMP-${Date.now().toString().slice(-4)}`,
      fullName: emp.fullName || 'Team Member',
      designation: emp.designation || 'Bartender',
      shift: emp.shift || '5:00 PM – 1:30 AM',
      attendanceStatus: emp.attendanceStatus || 'On Duty',
      monthlySalary: Math.max(0, Number(emp.monthlySalary ?? 35000)),
      performanceScore: Math.min(100, Math.max(0, Number(emp.performanceScore ?? 90))),
      userUid: emp.userUid || '',
      isActive: emp.isActive ?? true,
      updatedAt: serverTimestamp(),
      ...(isExisting ? {} : { createdAt: serverTimestamp() }),
    };
    try {
      await setDoc(doc(db, 'employees', id), payload, { merge: isExisting });
      await refreshAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `employees/${id}`);
    }
  };

  const assignUserRole = async (targetUid: string, newRole: UserRole) => {
    if (!isSuperAdmin) {
      throw new Error('Only a Super Admin can modify user access roles.');
    }
    try {
      await updateDoc(doc(db, 'users', targetUid), {
        role: newRole,
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog('ASSIGN_ROLE', 'users', targetUid, `Role updated to ${newRole}`);
      await refreshAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
    }
  };

  const saveExpense = async (exp: Partial<ExpenseRecord> & { id?: string }) => {
    const id = exp.id || makeSafeId('exp');
    const isExisting = expenses.some((e) => e.id === id);
    const payload = {
      title: exp.title || 'Operating Expense',
      category: exp.category || 'COGS',
      amount: Math.max(0, Number(exp.amount ?? 0)),
      gstAmount: Math.max(0, Number(exp.gstAmount ?? 0)),
      date: exp.date || new Date().toISOString().slice(0, 10),
      status: exp.status || 'Paid',
      updatedAt: serverTimestamp(),
      ...(isExisting ? {} : { createdAt: serverTimestamp() }),
    };
    try {
      await setDoc(doc(db, 'expenses', id), payload, { merge: isExisting });
      await refreshAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `expenses/${id}`);
    }
  };

  const saveEvent = async (evt: Partial<LoungeEvent> & { id?: string }) => {
    const id = evt.id || makeSafeId('evt');
    const isExisting = liveEvents.some((e) => e.id === id);
    const payload = {
      title: evt.title || '24x7 HIGH Special Night',
      eventType: evt.eventType || 'DJ Nights',
      bannerUrl: evt.bannerUrl || '',
      description: evt.description || '',
      date: evt.date || new Date().toISOString().slice(0, 10),
      timing: evt.timing || '9:00 PM – 1:00 AM',
      entryPrice: Math.max(0, Number(evt.entryPrice ?? 0)),
      capacity: Math.max(1, Number(evt.capacity ?? 120)),
      bookedCount: Math.max(0, Number(evt.bookedCount ?? 0)),
      status: evt.status || 'Open',
      isActive: evt.isActive ?? true,
      updatedAt: serverTimestamp(),
      ...(isExisting ? {} : { createdAt: serverTimestamp() }),
    };
    try {
      await setDoc(doc(db, 'events', id), payload, { merge: isExisting });
      await refreshAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `events/${id}`);
    }
  };

  const savePromotion = async (promo: Partial<PromotionCampaign> & { id?: string }) => {
    const id = promo.id || makeSafeId('prm');
    const isExisting = livePromotions.some((p) => p.id === id);
    const payload = {
      title: promo.title || 'Lounge Offer',
      code: (promo.code || 'HIGH10').toUpperCase(),
      discountPercent: Math.min(100, Math.max(0, Number(promo.discountPercent ?? 10))),
      schedule: promo.schedule || 'Daily 5 PM – 8 PM',
      targetSegment: promo.targetSegment || 'All',
      isActive: promo.isActive ?? true,
      updatedAt: serverTimestamp(),
      ...(isExisting ? {} : { createdAt: serverTimestamp() }),
    };
    try {
      await setDoc(doc(db, 'promotions', id), payload, { merge: isExisting });
      await refreshAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `promotions/${id}`);
    }
  };

  const saveTable = async (tbl: Partial<LoungeTable> & { id?: string }) => {
    const id = tbl.id || makeSafeId('tbl');
    const isExisting = liveTables.some((t) => t.id === id);
    const payload = {
      tableCode: tbl.tableCode || `T-${Date.now().toString().slice(-3)}`,
      category: tbl.category || 'Regular',
      capacity: Math.max(1, Number(tbl.capacity ?? 4)),
      zone: tbl.zone || 'Main Lounge',
      status: tbl.status || 'Available',
      minimumSpend: Math.max(0, Number(tbl.minimumSpend ?? 0)),
      isActive: tbl.isActive ?? true,
      updatedAt: serverTimestamp(),
      ...(isExisting ? {} : { createdAt: serverTimestamp() }),
    };
    try {
      await setDoc(doc(db, 'tables', id), payload, { merge: isExisting });
      await refreshAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `tables/${id}`);
    }
  };

  const saveSupplier = async (sup: Partial<SupplierRecord> & { id?: string }) => {
    const id = sup.id || makeSafeId('sup');
    const isExisting = suppliers.some((s) => s.id === id);
    const payload = {
      name: sup.name || 'Distributor',
      category: sup.category || 'Beverages',
      contactName: sup.contactName || 'Manager',
      contactPhone: sup.contactPhone || '',
      leadTimeDays: Math.max(0, Number(sup.leadTimeDays ?? 2)),
      isActive: sup.isActive ?? true,
      updatedAt: serverTimestamp(),
      ...(isExisting ? {} : { createdAt: serverTimestamp() }),
    };
    try {
      await setDoc(doc(db, 'suppliers', id), payload, { merge: isExisting });
      await refreshAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `suppliers/${id}`);
    }
  };

  const createPurchaseOrder = async (po: { supplierId: string; supplierName: string; itemSummary: string; totalAmount: number }) => {
    const id = makeSafeId('po');
    try {
      await setDoc(doc(db, 'purchases', id), {
        poNumber: `PO-${Date.now().toString().slice(-5)}`,
        supplierId: po.supplierId,
        supplierName: po.supplierName,
        itemSummary: po.itemSummary,
        totalAmount: Math.max(0, po.totalAmount),
        status: 'Ordered',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await refreshAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `purchases/${id}`);
    }
  };

  const saveVenueSettings = async (next: VenueSettings) => {
    if (!isSuperAdmin) {
      throw new Error('Only Super Admins can modify compliance and tax settings.');
    }
    try {
      await setDoc(doc(db, 'venue_settings', 'config'), {
        ...next,
        updatedAt: serverTimestamp(),
      });
      setVenueSettings(next);
      await writeAuditLog('UPDATE_SETTINGS', 'venue_settings', 'config', 'Updated licensing, hours, and tax rates');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'venue_settings/config');
    }
  };

  const markNotificationRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { isRead: true });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
    }
  };

  return {
    loading,
    includeDemoCatalog,
    setIncludeDemoCatalog,
    liveBeveragesCount: liveBeverages.length,
    liveFoodCount: liveFood.length,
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
    inventory: effectiveInventory,
    suppliers: effectiveSuppliers,
    purchases,
    employees: effectiveEmployees,
    customers,
    expenses,
    payments,
    usersList,
    refreshAll,
    seedStarterCatalog,
    placeOrder,
    updateOrderStatus,
    createReservation,
    updateReservationStatus,
    bookEventSeat,
    submitFeedback,
    saveBeverage,
    deleteBeverage,
    saveFoodItem,
    saveInventoryItem,
    saveEmployee,
    assignUserRole,
    saveExpense,
    saveEvent,
    savePromotion,
    saveTable,
    saveSupplier,
    createPurchaseOrder,
    saveVenueSettings,
    markNotificationRead,
  };
}
