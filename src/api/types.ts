export type Role =
  "SUPER_ADMIN" | "ADMIN" | "TRANSPORT_MANAGER" | "VENDOR" | "DRIVER";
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
export type Resources = {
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
