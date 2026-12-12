export type UserRole = 'SUPER_ADMIN' | 'MANAGER' | 'STAFF' | 'CUSTOMER';

export type MembershipLevel = 'Bronze' | 'Silver' | 'Gold' | 'Black Obsidian';

export type CustomerSegment = 'New' | 'Regular' | 'Premium' | 'Inactive';

export type OrderStatus =
  | 'Placed'
  | 'Confirmed'
  | 'Preparing'
  | 'Ready'
  | 'Served'
  | 'Completed'
  | 'Cancelled'
  | 'Refunded';

export type PaymentMethod = 'Cash' | 'UPI' | 'Card' | 'Online Gateway';

export type TableCategory =
  | 'Regular'
  | 'Premium'
  | 'VIP'
  | 'Couple Seating'
  | 'Group Seating'
  | 'Private Party'
  | 'Outdoor Seating'
  | 'Rooftop Seating';

export type FoodCategory = 'Starters' | 'Main Course' | 'Snacks' | 'Desserts';
export type DietaryType = 'Vegetarian' | 'Non-Vegetarian' | 'Vegan';

export type EventType =
  | 'DJ Nights'
  | 'Live Music'
  | 'Bollywood Nights'
  | 'EDM Nights'
  | 'Karaoke'
  | "Ladies' Night"
  | 'Weekend Parties'
  | 'New Year Celebrations'
  | 'Birthday Parties'
  | 'Corporate Events'
  | 'Private Parties'
  | 'Sports Screenings';

export interface UserAccount {
  uid: string;
  displayName: string;
  role: UserRole;
  membershipLevel: MembershipLevel;
  loyaltyPoints: number;
  ageVerified: boolean;
  birthYear?: number;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone?: string;
  address?: string;
  dob?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BeverageItem {
  id: string;
  name: string;
  isAlcoholic: boolean;
  category: string;
  subCategory: string;
  imageUrl?: string;
  description: string;
  price: number;
  costPrice?: number;
  taxRate: number;
  size: string;
  available: boolean;
  isActive: boolean;
  abv: number;
  ingredients?: string;
  allergens?: string;
  stockQuantity: number;
  isBestseller: boolean;
  isHappyHour?: boolean;
  isTodaysSpecial?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FoodItem {
  id: string;
  name: string;
  category: FoodCategory;
  dietary: DietaryType;
  imageUrl?: string;
  description: string;
  price: number;
  costPrice?: number;
  taxRate: number;
  portionSize?: string;
  available: boolean;
  isActive: boolean;
  ingredients?: string;
  allergens?: string;
  stockQuantity: number;
  isBestseller: boolean;
  isTodaysSpecial?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  id: string;
  name: string;
  kind: 'beverage' | 'food';
  isAlcoholic: boolean;
  price: number;
  taxRate: number;
  quantity: number;
  sizeOrPortion: string;
  imageUrl?: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  tableNumber?: string;
  source: 'Customer App' | 'POS Terminal';
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: 'Pending' | 'Paid' | 'Refunded';
  subtotal: number;
  discount: number;
  taxTotal: number;
  grandTotal: number;
  containsAlcohol: boolean;
  ageVerified: boolean;
  itemCount: number;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LoungeTable {
  id: string;
  tableCode: string;
  category: TableCategory;
  capacity: number;
  zone: string;
  status: 'Available' | 'Reserved' | 'Occupied' | 'Maintenance';
  minimumSpend?: number;
  isActive: boolean;
}

export interface ReservationRecord {
  id: string;
  customerId: string;
  customerName: string;
  tableId: string;
  tableCode: string;
  seatingCategory: TableCategory;
  date: string;
  timeSlot: string;
  slotKey: string;
  guests: number;
  specialRequests?: string;
  status: 'Confirmed' | 'Seated' | 'Completed' | 'Cancelled';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LoungeEvent {
  id: string;
  title: string;
  eventType: EventType;
  bannerUrl?: string;
  description: string;
  date: string;
  timing: string;
  entryPrice: number;
  capacity: number;
  bookedCount: number;
  status: 'Open' | 'Limited' | 'Sold Out' | 'Completed' | 'Cancelled';
  isActive: boolean;
}

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  category:
    | 'Alcoholic Beverages'
    | 'Non-Alcoholic Beverages'
    | 'Food Ingredients'
    | 'Cocktail Ingredients'
    | 'Mocktail Ingredients'
    | 'Bottles'
    | 'Bar Equipment'
    | 'Packaging Materials';
  unit: string;
  quantity: number;
  minThreshold: number;
  unitCost: number;
  supplierId?: string;
  expiryDate?: string;
  wastageCount: number;
}

export interface SupplierRecord {
  id: string;
  name: string;
  category: string;
  contactName: string;
  contactPhone?: string;
  leadTimeDays: number;
  isActive: boolean;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  itemSummary: string;
  totalAmount: number;
  status: 'Ordered' | 'Received' | 'Cancelled';
}

export interface EmployeeRecord {
  id: string;
  employeeId: string;
  fullName: string;
  designation:
    | 'General Manager'
    | 'Bar Manager'
    | 'Bartender'
    | 'Head Chef'
    | 'Assistant Chef'
    | 'Waiter'
    | 'Cashier'
    | 'Receptionist'
    | 'Security Staff'
    | 'Housekeeping'
    | 'Marketing Executive';
  shift: string;
  attendanceStatus: 'On Duty' | 'Off Duty' | 'On Leave';
  monthlySalary: number;
  performanceScore: number;
  userUid?: string;
  isActive: boolean;
}

export interface CustomerProfile {
  id: string;
  uid: string;
  fullName: string;
  segment: CustomerSegment;
  membershipLevel: MembershipLevel;
  loyaltyPoints: number;
  visitCount: number;
  totalSpend: number;
  preferences?: string;
}

export interface ExpenseRecord {
  id: string;
  title: string;
  category: 'Salaries' | 'Rent' | 'Electricity' | 'Marketing' | 'Supplier Payment' | 'COGS' | 'Maintenance';
  amount: number;
  gstAmount: number;
  date: string;
  status: 'Paid' | 'Pending';
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  method: PaymentMethod;
  amount: number;
  taxCollected: number;
  type: 'Charge' | 'Refund';
  reconciled: boolean;
}

export interface PromotionCampaign {
  id: string;
  title: string;
  code: string;
  discountPercent: number;
  schedule: string;
  targetSegment: 'All' | CustomerSegment;
  isActive: boolean;
}

export interface FeedbackRecord {
  id: string;
  customerId: string;
  customerName: string;
  rating: number;
  comment: string;
  isPublic: boolean;
  createdAt?: unknown;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  category: 'Order' | 'Reservation' | 'Inventory' | 'Promotion' | 'Compliance';
  isRead: boolean;
  createdAt?: unknown;
}

export interface VenueSettings {
  venueName: string;
  minimumDrinkingAge: number;
  jurisdiction: string;
  alcoholServiceStartHour: number;
  alcoholServiceEndHour: number;
  foodGstPercent: number;
  beverageVatPercent: number;
  serviceChargePercent: number;
  isPublic: boolean;
}

export interface ColumnProfile {
  name: string;
  inferredType: 'numerical' | 'categorical' | 'datetime' | 'boolean' | 'text';
  missingCount: number;
  missingPercent: number;
  uniqueCount: number;
  stats?: {
    mean: number;
    median: number;
    mode: string;
    stdDev: number;
    min: number;
    max: number;
    q1: number;
    q3: number;
    outlierCount: number;
  };
  topFrequencies: { value: string; count: number }[];
  inconsistentFormatCount: number;
}

export interface CorrelationPair {
  colA: string;
  colB: string;
  pearsonR: number;
}

export interface DatasetProfile {
  fileName: string;
  fileFormat: 'CSV' | 'XLSX' | 'XLS';
  fileSizeBytes: number;
  rowCount: number;
  columnCount: number;
  duplicateCount: number;
  columns: ColumnProfile[];
  correlations: CorrelationPair[];
  anonymizedSampleRows: Record<string, string | number | boolean | null>[];
}

export interface GeminiAnalysisResult {
  datasetAssessment: {
    domainFit: string;
    summary: string;
    keyLimitationOrCaveat: string;
  };
  dataQualityFindings: {
    issue: string;
    severity: 'High' | 'Medium' | 'Low';
    affectedColumns: string[];
    recommendedPreprocessing: string;
    rationale: string;
  }[];
  analyticalObjectives: {
    objectiveName: string;
    category: 'Regression' | 'Classification' | 'Clustering' | 'Time Series' | 'Anomaly Detection' | 'Association' | 'Descriptive';
    targetVariable: string;
    inputVariables: string[];
    feasibility: 'Ready' | 'Needs Preprocessing' | 'Not Supported by Columns';
    limitationNote: string;
  }[];
  algorithmRecommendations: {
    objectiveName: string;
    rank: number;
    algorithmName: string;
    family: string;
    selectionReason: string;
    supportingDatasetCharacteristics: string;
    targetVariable: string;
    inputVariables: string[];
    advantages: string;
    limitations: string;
    expectedBusinessOutcome: string;
    modelStatus: string;
  }[];
  statisticalTechniques: {
    techniqueName: string;
    relevanceReason: string;
    applicableColumns: string[];
    expectedInsight: string;
  }[];
  businessInsights: {
    title: string;
    category: string;
    finding: string;
    supportedByColumns: string[];
    actionFor24x7High: string;
  }[];
  recommendedCharts: {
    chartType: 'bar' | 'line' | 'pie' | 'histogram' | 'scatter' | 'heatmap';
    title: string;
    xColumn: string;
    yColumn: string;
    rationale: string;
  }[];
  executiveReport: {
    overview: string;
    limitationsAndCaveats: string;
    finalRecommendations: string[];
  };
}
