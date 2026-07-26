export type ActivityType =
  | "mileage_update"
  | "maintenance"
  | "vehicle_added"
  | "deadline"
  | "assignment";

export type VehicleDocumentCategory =
  | "registration_certificate"
  | "insurance"
  | "vehicle_inspection"
  | "road_tax"
  | "ncc_authorization"
  | "leasing_contract"
  | "other";

export type VehicleDocumentStatus =
  | "valid"
  | "expiring_soon"
  | "expired"
  | "no_expiry";

export interface VehicleDocument {
  id: string;
  category: VehicleDocumentCategory;
  documentNumber: string;
  issueDate: string | null;
  expirationDate: string | null;
  issuer: string;
  cost: number | null;
  notes: string;
  pdfUrl: string | null;
  pdfName: string | null;
  /** Reserved for Phase 2 persistent storage; unused in mock Phase 1. */
  fileStorageKey: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ItalianVatRate = 22 | 10 | 5 | 4 | 0;

export interface VehicleCostEntry {
  id: string;
  date: string;
  category: VehicleCostCategory;
  description: string;
  supplier: string;
  netAmount: number | null;
  vatAmount: number | null;
  vatRate?: ItalianVatRate | null;
  totalAmount: number;
  mileage: number | null;
  notes: string;
  invoicePdfUrl: string | null;
  invoicePdfName: string | null;
  createdAt: string;
  updatedAt: string;
}

export type VehicleCostCategory =
  | "maintenance"
  | "repairs"
  | "tires"
  | "insurance"
  | "road_tax"
  | "vehicle_inspection"
  | "ncc_license"
  | "cleaning"
  | "parking"
  | "tolls"
  | "fuel"
  | "adblue"
  | "other";

export interface VehicleCostFormData {
  vehicleId: string;
  date: string;
  category: VehicleCostCategory;
  description: string;
  supplier: string;
  netAmount: number | "";
  vatRate: ItalianVatRate;
  mileage: number | "";
  notes: string;
  invoicePdfUrl: string | null;
  invoicePdfName: string | null;
}

export interface VehicleCostKPIs {
  totalYear: number;
  totalMonth: number;
  maintenanceRepairsYear: number;
  fuelYear: number;
  costPerKm: number | null;
}

export type VehicleHistoryType =
  | "mileage_update"
  | "vehicle_created"
  | "vehicle_updated"
  | "document_added"
  | "document_updated"
  | "document_deleted"
  | "cost_added"
  | "maintenance"
  | "insurance_renewal"
  | "road_tax_payment"
  | "inspection"
  | "tire_replacement"
  | "tire_rotation"
  | "automatic_transmission_service"
  | "vehicle_purchase"
  | "deadline";

export type VehicleDeadlineCategory =
  | "insurance"
  | "road_tax"
  | "vehicle_inspection"
  | "ncc_license"
  | "scheduled_service"
  | "oil_change"
  | "automatic_transmission_service"
  | "tire_rotation"
  | "tire_replacement"
  | "brakes"
  | "battery"
  | "custom";

export type DeadlineUrgency = "overdue" | "urgent" | "approaching" | "normal";

export type DeadlineTriggerType = "date" | "mileage" | "both";

export interface VehicleDeadline {
  id: string;
  category: VehicleDeadlineCategory;
  label: string;
  dueDate: string | null;
  targetMileage: number | null;
  notes: string;
  sourceMaintenanceId: string | null;
  sourceDocumentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ComputedDeadline extends VehicleDeadline {
  urgency: DeadlineUrgency;
  daysRemaining: number | null;
  remainingKm: number | null;
  currentMileage: number;
  isAdministrative: boolean;
  triggerType: DeadlineTriggerType;
  isEditable: boolean;
}

export interface FleetDeadlineRow extends ComputedDeadline {
  vehicleId: string;
  licensePlate: string;
  vehicleBrand: string;
  vehicleModel: string;
}

export interface VehicleDeadlineFormData {
  vehicleId: string;
  category: VehicleDeadlineCategory;
  triggerType: DeadlineTriggerType;
  dueDate: string | null;
  targetMileage: number | "";
  notes: string;
}

export interface DeadlineKPIs {
  overdue: number;
  dueWithin7Days: number;
  dueWithin30Days: number;
  mileageAlerts: number;
}

export interface VehicleHistoryEntry {
  id: string;
  type: VehicleHistoryType;
  description: string;
  timestamp: string;
}

/**
 * Manual fleet operational state (Phase 3).
 * Independent from MaintenanceStatus, DeadlineUrgency,
 * VehicleDocumentStatus, MaintenanceAlert, and DriverStatus.
 */
export type VehicleOperationalStatus =
  | "available"
  | "in_service"
  | "in_maintenance"
  | "out_of_service"
  | "unavailable";

export interface Vehicle {
  id: string;
  licensePlate: string;
  brand: string;
  model: string;
  version: string;
  year: number;
  firstRegistrationDate: string | null;
  vin: string;
  currentMileage: number;
  lastMileageUpdateDate: string | null;
  notes: string;
  purchaseDate: string | null;
  purchasePrice: number | null;
  /**
   * Manual operational availability. Never auto-derived from
   * maintenance, deadlines, documents, or alerts (Phase 3 Step 1).
   */
  operationalStatus: VehicleOperationalStatus;
  documents: VehicleDocument[];
  costs: VehicleCostEntry[];
  deadlines: VehicleDeadline[];
  history: VehicleHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface VehicleListItem {
  id: string;
  licensePlate: string;
  brand: string;
  model: string;
  version: string;
  currentMileage: number;
  operationalStatus: VehicleOperationalStatus;
  nextDeadline: {
    label: string;
    urgency: DeadlineUrgency;
    dueDate: string | null;
    targetMileage: number | null;
    daysRemaining: number | null;
    remainingKm: number | null;
  } | null;
}

export interface VehicleFormData {
  licensePlate: string;
  brand: string;
  model: string;
  version: string;
  year: number | "";
  firstRegistrationDate: string | null;
  vin: string;
  currentMileage: number | "";
  notes: string;
  purchaseDate: string | null;
  purchasePrice: number | "";
  operationalStatus: VehicleOperationalStatus;
}

export interface VehicleDocumentFormData {
  category: VehicleDocumentCategory;
  documentNumber: string;
  issueDate: string | null;
  expirationDate: string | null;
  issuer: string;
  cost: number | "";
  notes: string;
  pdfUrl: string | null;
  pdfName: string | null;
  fileStorageKey: string | null;
}

/** Live Dashboard / history activity row (from vehicle history). */
export interface Activity {
  id: string;
  type: ActivityType;
  description: string;
  vehiclePlate?: string;
  timestamp: string;
}

export interface MonthlyCosts {
  total: number;
  fuel: number;
  maintenance: number;
  insurance: number;
  other: number;
}

/** Dashboard mock costs only — vehicle-status KPIs are live from the store. */
export interface FleetStats {
  monthlyCosts: MonthlyCosts;
}

export interface VehicleFilters {
  brand?: string;
  search?: string;
  /** Empty / "all" / omitted = every status. */
  operationalStatus?: VehicleOperationalStatus | "all" | "";
}

// ─── Drivers ───────────────────────────────────────────────────────────────

export type DriverStatus = "active" | "on_duty" | "on_leave" | "inactive";

export type DriverContractType = "employee" | "collaborator" | "freelance";

export type DriverLeaveType = "vacation" | "sick" | "personal" | "other";

export type DriverLeaveStatus = "approved" | "pending" | "rejected";

export type DriverFileCategory =
  | "identity"
  | "license"
  | "contract"
  | "medical"
  | "other";

export interface DriverPersonal {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth: string | null;
  address: string;
  taxCode: string;
  languages: string[];
}

export interface DriverDocuments {
  drivingLicenseNumber: string;
  drivingLicenseExpiration: string | null;
  cqcExpiration: string | null;
  nccLicenseNumber: string | null;
  nccLicenseExpiration: string | null;
  medicalCertificateExpiration: string | null;
}

export interface DriverOperational {
  status: DriverStatus;
  assignedVehicleId: string | null;
  hireDate: string | null;
  contractType: DriverContractType;
  employeeId: string;
}

export interface DriverFile {
  id: string;
  name: string;
  type: "pdf" | "image";
  category: DriverFileCategory;
  url: string;
  uploadedAt: string;
}

export interface DriverAssignment {
  id: string;
  vehicleId: string;
  vehiclePlate: string;
  vehicleBrand: string;
  vehicleModel: string;
  startDate: string;
  endDate: string | null;
  notes: string;
}

export interface DriverLeave {
  id: string;
  type: DriverLeaveType;
  startDate: string;
  endDate: string;
  status: DriverLeaveStatus;
  notes: string;
}

export interface Driver {
  id: string;
  photoUrl: string | null;
  personal: DriverPersonal;
  documents: DriverDocuments;
  operational: DriverOperational;
  files: DriverFile[];
  assignments: DriverAssignment[];
  leaves: DriverLeave[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface DriverListItem {
  id: string;
  photoUrl: string | null;
  fullName: string;
  phone: string;
  assignedVehicle: {
    id: string;
    plate: string;
    brand: string;
    model: string;
  } | null;
  status: DriverStatus;
  drivingLicenseExpiration: string | null;
  cqcExpiration: string | null;
  languages: string[];
}

export interface DriverFormData {
  photoUrl: string | null;
  personal: DriverPersonal;
  documents: DriverDocuments;
  operational: DriverOperational;
  files: DriverFile[];
  notes: string;
}

export interface DriverFilters {
  status?: DriverStatus | "all";
  vehicleId?: string;
  language?: string;
  search?: string;
}

// ─── Maintenance ───────────────────────────────────────────────────────────

export type MaintenanceCategory =
  | "scheduled_service"
  | "oil_change"
  | "automatic_transmission_service"
  | "tire_replacement"
  | "tire_rotation"
  | "brakes"
  | "battery"
  | "air_conditioning"
  | "mechanical_repair"
  | "bodywork"
  | "other";

/** Lifecycle of a logged workshop operation (Phase 2). */
export type MaintenanceStatus = "completed" | "cancelled";

/**
 * How the next service is scheduled from recurrence.
 * Mirrors deadline trigger semantics (date / mileage / both).
 */
export type MaintenanceTriggerType = DeadlineTriggerType | "none";

export type TireType = "summer" | "winter" | "all_season";

export interface TireDetails {
  tireType: TireType;
  brand: string;
  model: string;
  size: string;
  installationDate: string;
  installationMileage: number;
}

export interface MaintenanceRecurrence {
  enabled: boolean;
  /** Mileage interval for next due (null = date-only or disabled). */
  repeatEveryKm: number | null;
  /** Month interval for next due (null = mileage-only or disabled). */
  repeatEveryMonths: number | null;
}

export interface TireRotationReminder {
  enabled: boolean;
  intervalKm: number;
}

export interface MaintenanceRecord {
  id: string;
  vehicleId: string;
  category: MaintenanceCategory;
  /** completed = performed work; cancelled = voided log (no open schedule). */
  status: MaintenanceStatus;
  description: string;
  /** Workshop / provider. */
  workshop: string;
  /** Date the maintenance was performed (ISO date YYYY-MM-DD). */
  completedDate: string;
  /** Odometer at service. */
  mileage: number;
  labourCost: number;
  totalCost: number;
  notes: string;
  invoicePdfUrl: string | null;
  invoicePdfName: string | null;
  tireDetails: TireDetails | null;
  /** Snapshot of recurrence chosen when logging (drives next deadline). */
  recurrence: MaintenanceRecurrence | null;
  /**
   * IDs of VehicleDeadline rows created from this record.
   * Used for reliable maintenance ↔ deadline synchronization (Step 2+).
   */
  generatedDeadlineIds: string[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Fleet list row: performed work + resolved next-due from open deadlines
 * (next due is derived, not stored twice on the record).
 */
export interface MaintenanceListItem {
  id: string;
  vehicleId: string;
  vehicleBrand: string;
  vehicleModel: string;
  licensePlate: string;
  category: MaintenanceCategory;
  status: MaintenanceStatus;
  workshop: string;
  completedDate: string;
  mileage: number;
  labourCost: number;
  totalCost: number;
  /** Open follow-up deadline id, if any. */
  openDeadlineId: string | null;
  nextDueDate: string | null;
  nextDueMileage: number | null;
  triggerType: MaintenanceTriggerType;
}

export interface MaintenanceFormData {
  vehicleId: string;
  category: MaintenanceCategory;
  status: MaintenanceStatus;
  description: string;
  workshop: string;
  completedDate: string;
  mileage: number | "";
  labourCost: number | "";
  totalCost: number | "";
  notes: string;
  invoicePdfUrl: string | null;
  invoicePdfName: string | null;
  tireDetails: TireDetails | null;
  recurrence: MaintenanceRecurrence;
  tireRotationReminder: TireRotationReminder;
}

export interface MaintenanceKPIs {
  vehiclesRequiringAttention: number;
  upcomingMaintenance: number;
  overdueDeadlines: number;
  monthlyMaintenanceCosts: number;
}

export type MaintenanceAlertType =
  | "insurance"
  | "road_tax"
  | "vehicle_inspection"
  | "ncc_license"
  | "maintenance";

export interface MaintenanceAlert {
  vehicleId: string;
  licensePlate: string;
  type: MaintenanceAlertType;
  label: string;
  message: string;
  urgency: DeadlineUrgency;
  dueDate?: string;
  targetMileage?: number;
  daysRemaining?: number;
  remainingKm?: number;
}

export interface MaintenanceFilters {
  search?: string;
  brand?: string;
  category?: MaintenanceCategory | "all";
  dateFrom?: string;
  dateTo?: string;
}
