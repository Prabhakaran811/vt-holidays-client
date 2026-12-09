import { z } from "zod";
import type { FleetRecord, Resource, Role } from "../../api/types";

export type Field = {
  key: string;
  label: string;
  type?:
    | "date"
    | "number"
    | "password"
    | "email"
    | "select"
    | "roles"
    | "vendor-grants"
    | "record"
    | "textarea";
  optional?: boolean;
  createOnly?: boolean;
  options?: readonly string[];
  lookup?: Resource;
  query?: Record<string, string | boolean>;
  format?: RegExp;
  hint?: string;
  min?: number;
  integer?: boolean;
  initial?: string;
  adminOnly?: boolean;
};
type Section = { title: string; fields: Field[] };
export type Module = {
  title: string;
  singular: string;
  description: string;
  primary: string;
  code: string;
  sections: Section[];
};
export const statuses = [
  "AVAILABLE",
  "ASSIGNED",
  "MAINTENANCE",
  "INACTIVE",
] as const;
export const vehicleTypes = [
  "HATCHBACK",
  "SEDAN",
  "SUV",
  "MUV",
  "VAN",
  "TEMPO_TRAVELLER",
  "BUS",
  "OTHER",
] as const;
export const allRoles = [
  "SUPER_ADMIN",
  "ADMIN",
  "TRANSPORT_MANAGER",
  "VENDOR",
  "DRIVER",
] as const;
const phone = /^\+?\d{7,15}$/;
const id = /^[a-f0-9]{24}$/i;
const notes: Field = {
  key: "remarks",
  label: "Remarks",
  type: "textarea",
  optional: true,
};
const vendor: Field = {
  key: "vendorId",
  label: "Vendor",
  type: "record",
  lookup: "vendors",
  query: { isActive: true },
};
const date = (key: string, label: string): Field => ({
  key,
  label,
  type: "date",
});
const linked = (role: Role, optional = false): Field => ({
  key: "userId",
  label: optional ? "Vendor representative" : "User account",
  type: "record",
  lookup: "users",
  query: { role },
  optional,
  createOnly: !optional,
  adminOnly: optional,
});
export const catalog: Record<Resource, Module> = {
  customers: {
    title: "Company Master",
    singular: "Customer",
    description:
      "Add company sites and grant vendors access so their drivers can select them when starting trips.",
    primary: "companyName",
    code: "customerCode",
    sections: [
      {
        title: "Company information",
        fields: [
          { key: "companyName", label: "Company name" },
          { key: "branchName", label: "Site or branch name", optional: true },
          {
            key: "address",
            label: "Site location / address",
            type: "textarea",
          },
          { key: "city", label: "City" },
          { key: "state", label: "State" },
          { key: "pincode", label: "PIN code", format: /^\d{6}$/ },
        ],
      },
      {
        title: "Contact and operations",
        fields: [
          { key: "contactPerson", label: "Contact person", optional: true },
          {
            key: "contactNumber",
            label: "Contact person number",
            format: phone,
            optional: true,
          },
          { key: "email", label: "Email", type: "email", optional: true },
          {
            key: "vendorIds",
            label: "Authorized vendors",
            type: "vendor-grants",
          },
        ],
      },
    ],
  },
  managers: {
    title: "Managers",
    singular: "Manager",
    description: "Manage operational leads and their vendor portfolios.",
    primary: "user",
    code: "managerCode",
    sections: [
      {
        title: "Management profile",
        fields: [
          linked("TRANSPORT_MANAGER"),
          date("joiningDate", "Joining date"),
          notes,
        ],
      },
    ],
  },
  vendors: {
    title: "Vendors",
    singular: "Vendor",
    description:
      "Manage vendor records, representatives and fleet relationships.",
    primary: "vendorName",
    code: "vendorCode",
    sections: [
      {
        title: "Business details",
        fields: [
          { key: "vendorName", label: "Vendor name" },
          {
            key: "managerId",
            label: "Manager",
            type: "record",
            lookup: "managers",
            query: { isActive: true },
          },
          linked("VENDOR", true),
        ],
      },
      {
        title: "Contact and address",
        fields: [
          { key: "contactPerson", label: "Contact person" },
          { key: "phoneNumber", label: "Phone number", format: phone },
          {
            key: "alternatePhone",
            label: "Alternate phone",
            format: phone,
            optional: true,
          },
          { key: "email", label: "Email", type: "email", optional: true },
          { key: "address", label: "Street address", type: "textarea" },
          { key: "city", label: "City" },
          { key: "state", label: "State" },
          { key: "pincode", label: "Pincode", format: /^\d{6}$/ },
        ],
      },
      {
        title: "Registration",
        fields: [
          {
            key: "gstNumber",
            label: "GST number",
            format: /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/i,
            optional: true,
          },
          {
            key: "panNumber",
            label: "PAN number",
            format: /^[A-Z]{5}\d{4}[A-Z]$/i,
            optional: true,
          },
          notes,
        ],
      },
    ],
  },
  drivers: {
    title: "Drivers",
    singular: "Driver",
    description:
      "Manage driver profiles, licences and eligibility for assignments.",
    primary: "user",
    code: "driverCode",
    sections: [
      {
        title: "Account and personal details",
        fields: [
          linked("DRIVER"),
          date("dateOfBirth", "Date of birth"),
          date("joiningDate", "Joining date"),
          {
            key: "experienceYears",
            label: "Years of experience",
            type: "number",
            min: 0,
          },
        ],
      },
      { title: "Vendor relationship", fields: [vendor] },
      {
        title: "Driving licence",
        fields: [
          {
            key: "drivingLicenseNumber",
            label: "Licence number",
            format: /^[a-z0-9 -]{5,48}$/i,
          },
          { key: "licenseType", label: "Licence type" },
          date("licenseExpiryDate", "Licence expiry"),
        ],
      },
      {
        title: "Emergency contact and address",
        fields: [
          { key: "emergencyContactName", label: "Emergency contact name" },
          {
            key: "emergencyContactNumber",
            label: "Emergency contact phone",
            format: phone,
          },
          { key: "address", label: "Address", type: "textarea" },
          notes,
        ],
      },
    ],
  },
  vehicles: {
    title: "Vehicles",
    singular: "Vehicle",
    description:
      "Track fleet availability, ownership and document expiry dates.",
    primary: "registrationNumber",
    code: "vehicleCode",
    sections: [
      {
        title: "Basic vehicle information",
        fields: [
          { key: "manufacturer", label: "Manufacturer" },
          { key: "model", label: "Model" },
          {
            key: "manufacturingYear",
            label: "Manufacturing year",
            type: "number",
            min: 1,
            integer: true,
          },
          {
            key: "vehicleType",
            label: "Vehicle type",
            type: "select",
            options: vehicleTypes,
          },
          {
            key: "fuelType",
            label: "Fuel type",
            type: "select",
            options: ["PETROL", "DIESEL", "CNG", "ELECTRIC", "HYBRID", "OTHER"],
          },
          {
            key: "seatingCapacity",
            label: "Seating capacity",
            type: "number",
            min: 1,
            integer: true,
          },
        ],
      },
      {
        title: "Registration, ownership and vendor",
        fields: [
          {
            key: "registrationNumber",
            label: "Registration number",
            format: /^[a-z0-9 -]{5,48}$/i,
          },
          {
            key: "ownershipType",
            label: "Ownership type",
            type: "select",
            options: ["OWNED", "ATTACHED", "LEASED"],
          },
          vendor,
          { key: "chassisNumber", label: "Chassis number", optional: true },
          { key: "engineNumber", label: "Engine number", optional: true },
        ],
      },
      {
        title: "Insurance and compliance",
        fields: [
          { key: "insuranceNumber", label: "Insurance number", optional: true },
          date("insuranceExpiryDate", "Insurance expiry"),
          date("fitnessExpiryDate", "Fitness expiry"),
          date("permitExpiryDate", "Permit expiry"),
          date("pollutionExpiryDate", "Pollution expiry"),
        ],
      },
      {
        title: "Odometer and operational status",
        fields: [
          {
            key: "currentOdometer",
            label: "Current odometer",
            type: "number",
            min: 0,
          },
          {
            key: "status",
            label: "Status",
            type: "select",
            options: ["AVAILABLE", "MAINTENANCE", "INACTIVE"],
            initial: "AVAILABLE",
          },
          notes,
        ],
      },
    ],
  },
  "vehicle-assignments": {
    title: "Vehicle Assignments",
    singular: "Vehicle assignment",
    description:
      "Assign available vehicles and review current and historical allocations.",
    primary: "assignmentCode",
    code: "assignmentCode",
    sections: [
      {
        title: "Assignment details",
        fields: [
          vendor,
          {
            key: "driverId",
            label: "Driver",
            type: "record",
            lookup: "drivers",
            query: { isActive: true },
          },
          {
            key: "vehicleId",
            label: "Vehicle",
            type: "record",
            lookup: "vehicles",
            query: { status: "AVAILABLE", isActive: true },
          },
          notes,
        ],
      },
    ],
  },
  users: {
    title: "User Management",
    singular: "User",
    description: "Manage account access, roles and password resets.",
    primary: "fullName",
    code: "username",
    sections: [
      {
        title: "Account",
        fields: [
          { key: "fullName", label: "Full name" },
          {
            key: "username",
            label: "Username",
            format: /^[a-z0-9._-]{3,64}$/i,
          },
          { key: "phoneNumber", label: "Phone number", format: phone },
          { key: "email", label: "Email", type: "email", optional: true },
          { key: "roles", label: "Roles", type: "roles" },
          {
            key: "temporaryPassword",
            label: "Temporary password",
            type: "password",
            createOnly: true,
          },
        ],
      },
    ],
  },
};
export const fieldValue = (record: FleetRecord, key: string): unknown =>
  (record as unknown as Record<string, unknown>)[key];
export function recordLabel(resource: Resource, record: FleetRecord) {
  const value = fieldValue(record, catalog[resource].primary);
  if (
    value &&
    typeof value === "object" &&
    "fullName" in value &&
    typeof value.fullName === "string"
  )
    return value.fullName;
  return typeof value === "string"
    ? value
    : String(fieldValue(record, catalog[resource].code) ?? record.id);
}
export const passwordRule = z
  .string()
  .refine(
    (value) =>
      [...value].length >= 12 && new TextEncoder().encode(value).length <= 72,
    "Use at least 12 characters and at most 72 UTF-8 bytes.",
  );
export function fieldSchema(field: Field) {
  if (field.type === "vendor-grants")
    return z.array(z.string().regex(id)).max(500);
  if (field.type === "roles")
    return z
      .array(z.enum(allRoles))
      .refine(
        (roles) =>
          roles.length === 1 ||
          (roles.length === 2 &&
            roles.includes("DRIVER") &&
            (roles.includes("TRANSPORT_MANAGER") || roles.includes("VENDOR"))),
        "Select one role, or combine Driver with Transport Manager or Vendor.",
      );
  if (field.type === "password") return passwordRule;
  if (field.type === "date") return z.iso.date("Enter a valid date.");
  if (field.type === "record") return z.string().regex(id, "Select a record.");
  if (field.type === "email") return z.email("Enter a valid email address.");
  if (field.type === "number")
    return z
      .string()
      .trim()
      .min(1, "Enter a value.")
      .refine((value) => {
        const number = Number(value);
        return (
          Number.isFinite(number) &&
          number >= (field.min ?? 0) &&
          (!field.integer || Number.isInteger(number)) &&
          (field.key !== "manufacturingYear" ||
            number <= new Date().getFullYear())
        );
      }, "Enter a valid number.");
  if (field.type === "select")
    return z
      .string()
      .refine((value) => field.options?.includes(value), "Select an option.");
  return z
    .string()
    .trim()
    .min(1, "Enter a value.")
    .max(field.type === "textarea" ? 1000 : 120)
    .refine(
      (value) => !field.format || field.format.test(value),
      "Enter a value in the required format.",
    );
}
