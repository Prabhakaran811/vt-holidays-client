export type Role =
  "SUPER_ADMIN" | "ADMIN" | "TRANSPORT_MANAGER" | "VENDOR" | "DRIVER";
export type FuelEntry = {
  id: string;
  fuelEntryId: string;
  createdBy: string;
  fueledAt: string;
  driverName: string;
  vehicleNumber: string;
  vendorName: string;
  managerName?: string;
  managerId?: string;
  odometer: number;
  quantityMl: number;
  pricePaise: number;
  totalPaise: number;
  fuelType: string;
  fullTank: boolean;
  stationName?: string;
  stationAddress?: string;
  receiptNumber?: string;
  remarks?: string;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  paymentMethod?: string;
  paidBy?: string;
  receiptStatus: "MISSING" | "PENDING_UPLOAD" | "ATTACHED";
};
export type FuelSummary = {
  count: number;
  totalPaise: number;
  quantityMl: number;
};
export type FuelVehicleAnalytics = FuelSummary & {
  vehicleId: string;
  vehicleNumber: string;
};
export type FuelStorage = {
  files: number;
  bytes: number;
  averageBytes: number;
  fuelReceiptBytes: number;
  percent: number;
  remainingBytes: number;
  warning: number | null;
};
export type FuelReceipt = {
  url: string;
  expiresIn: number;
  originalFileName: string;
  mimeType: string;
};
export type Account = {
  id: string;
  userCode: string;
  fullName: string;
  username: string;
  phoneNumber: string;
  email?: string | null;
  role: Role;
  roles: Role[];
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt?: string;
  profiles?: {
    managerId: string | null;
    vendorId: string | null;
    driverId: string | null;
  };
};
type Entity = {
  id: string;
  isActive: boolean;
  remarks?: string;
  createdAt?: string;
};
type Person = Pick<
  Account,
  "id" | "fullName" | "username" | "email" | "phoneNumber"
>;
export type Manager = Entity & {
  managerCode: string;
  userId: string;
  joiningDate: string;
  user: Person | null;
};
export type Vendor = Entity & {
  vendorCode: string;
  managerId?: string;
  userId?: string;
  vendorName: string;
  contactPerson: string;
  phoneNumber: string;
  alternatePhone?: string;
  email?: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  gstNumber?: string;
  panNumber?: string;
  manager?: {
    id: string;
    managerCode: string;
    userId: string;
    fullName?: string;
  } | null;
};
export type Driver = Entity & {
  driverCode: string;
  userId: string;
  vendorId: string;
  user: Person | null;
  vendor: Pick<Vendor, "id" | "vendorName" | "vendorCode"> | null;
  dateOfBirth: string;
  address: string;
  drivingLicenseNumber: string;
  licenseType: string;
  licenseExpiryDate: string;
  emergencyContactName: string;
  emergencyContactNumber: string;
  joiningDate: string;
  experienceYears: number;
};
export type Vehicle = Entity & {
  vehicleCode: string;
  registrationNumber: string;
  vendorId: string;
  manufacturer: string;
  model: string;
  manufacturingYear: number;
  vehicleType: string;
  fuelType: string;
  ownershipType: string;
  seatingCapacity: number;
  chassisNumber?: string;
  engineNumber?: string;
  insuranceNumber?: string;
  insuranceExpiryDate: string;
  fitnessExpiryDate: string;
  permitExpiryDate: string;
  pollutionExpiryDate: string;
  currentOdometer: number;
  status: "AVAILABLE" | "ASSIGNED" | "MAINTENANCE" | "INACTIVE";
};
export type Assignment = Entity & {
  assignmentCode: string;
  vendorId: string;
  driverId: string;
  vehicleId: string;
  assignedAt: string;
  unassignedAt?: string;
};
export type Summary = {
  totalVendors?: number;
  activeVendors?: number;
  totalDrivers: number;
  activeDrivers: number;
  totalVehicles: number;
  availableVehicles: number;
  assignedVehicles: number;
  maintenanceVehicles: number;
};
export type Customer = Entity & {
  customerCode: string;
  companyName: string;
  branchName?: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  contactPerson?: string;
  contactNumber?: string;
  email?: string;
  vendorIds: string[];
};
export type DigitalTrip = {
  id: string;
  tripId: string;
  driverId: string;
  customerId: string;
  vehicleId: string;
  vendorId: string;
  driverNameSnapshot: string;
  customerNameSnapshot: string;
  vehicleNumberSnapshot: string;
  status: "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  tripType?: string;
  startTime: string;
  endTime?: string;
  startKm: number;
  endKm?: number;
  totalKm?: number;
  gpsDistanceKm?: number;
  durationSeconds?: number;
  startAddress?: string;
  endAddress?: string;
  startLocation?: { latitude: number; longitude: number };
  endLocation?: { latitude: number; longitude: number };
  startRemarks?: string;
  remarks?: string;
};
export type TripCompanySummary = {
  customerId: string;
  customerName: string;
  totalTrips: number;
  totalKm: number;
};
export type TripDashboardSummary = {
  totalTrips: number;
  totalKm: number;
  totalCompanies: number;
  companies: Page<TripCompanySummary>;
};
export type RoutePosition = {
  id: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  capturedAt: string;
};
export type TripRoutePage = {
  items: RoutePosition[];
  nextCursor: string | null;
  lastCursor: string | null;
};
export type LiveTrip = {
  id: string;
  tripId: string;
  driverNameSnapshot: string;
  vehicleNumberSnapshot: string;
  customerNameSnapshot: string;
  positionSource: "GPS" | "START";
  position: Omit<RoutePosition, "id">;
};
type CapturedTripEvent = {
  time: string;
  km: number;
  location: {
    latitude: number;
    longitude: number;
    accuracy: number;
    capturedAt: string;
    address?: string;
  };
};
export type TripConflict = {
  id: string;
  clientTripId: string;
  stage: string;
  reasonCode: string;
  createdAt: string;
  serverTripId?: string;
  start?: CapturedTripEvent;
  end?: CapturedTripEvent;
};
export type Resources = {
  customers: Customer;
  managers: Manager;
  vendors: Vendor;
  drivers: Driver;
  vehicles: Vehicle;
  "vehicle-assignments": Assignment;
  users: Account;
};
export type Resource = keyof Resources;
export type FleetRecord = Resources[Resource];
export type Page<T> = { items: T[]; nextCursor: string | null };
export type Payload = Record<
  string,
  string | number | boolean | string[] | null
>;
export type Params = Record<string, string | number | boolean | undefined>;
export type Login = { username: string; password: string };
export type Tokens = {
  accessToken: string;
  tokenType: "Bearer";
  sessionExpiresAt: string;
};
export type Success<T> = { success: true; message: string; data: T };
export type Failure = {
  success: false;
  message: string;
  errorCode: string;
  details?: { field: string; message: string }[];
};
