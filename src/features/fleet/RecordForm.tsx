import { useEffect, useState, type ReactNode } from "react";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormHelperText,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { skipToken } from "@reduxjs/toolkit/query";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { api, errorMessage, failure } from "../../api/api";
import type { FleetRecord, Params, Payload, Resource } from "../../api/types";
import { isAdmin, roleLabel } from "../../api/session";
import { useWorkspace } from "../../ui/Shell";
import {
  allRoles,
  catalog,
  fieldSchema,
  fieldValue,
  recordLabel,
  type Field,
} from "./catalog";

function useDebounced(value: string) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), 280);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}
export { useDebounced };

export function SearchableSelect({
  label,
  resource,
  value,
  onChange,
  params,
  disabled,
  error,
  size = "medium",
  eligibleDrivers = false,
}: {
  label: string;
  resource: Resource;
  value: string;
  onChange: (value: string) => void;
  params?: Params;
  disabled?: boolean;
  error?: string;
  size?: "small" | "medium";
  eligibleDrivers?: boolean;
}) {
  const [input, setInput] = useState("");
  const [cached, setCached] = useState<FleetRecord | null>(null);
  const [currentCursor, setCursor] = useState<string>();
  const search = useDebounced(input);
  const [cursorSearch, setCursorSearch] = useState("");
  const cursor = search === cursorSearch ? currentCursor : undefined;
  const list = api.useListQuery(
    disabled || eligibleDrivers
      ? skipToken
      : {
          resource,
          params: { ...params, limit: 15, cursor, search: search || undefined },
        },
  );
  const eligible = api.useEligibleDriversQuery(
    !eligibleDrivers || disabled || typeof params?.vendorId !== "string"
      ? skipToken
      : { vendorId: params.vendorId, search: search || undefined, cursor },
  );
  const result = eligibleDrivers ? eligible : list;
  const rows: FleetRecord[] = result.currentData?.items ?? [];
  const selected =
    rows.find((row) => row.id === value) ??
    (cached?.id === value ? cached : null);
  const existing = api.useRecordQuery(
    value && !selected && !disabled
      ? { resource, path: "/" + resource + "/" + value }
      : skipToken,
  );
  const actual =
    selected ??
    (existing.currentData?.id === value ? existing.currentData : undefined);
  const options: Array<FleetRecord | string> = [...rows];
  if (actual && !rows.some((row) => row.id === actual.id))
    options.unshift(actual);
  if (result.currentData?.nextCursor) options.push("@more");
  return (
    <Autocomplete
      size={size}
      options={options}
      disabled={disabled}
      loading={result.isFetching}
      value={actual ?? (value ? value : null)}
      onInputChange={(_e, next, reason) => {
        if (reason === "input" || reason === "clear") {
          setInput(next);
          setCursor(undefined);
        }
      }}
      filterOptions={(choices) => choices}
      onChange={(_e, item) => {
        if (item === "@more") {
          setCursorSearch(search);
          setCursor(result.currentData?.nextCursor ?? undefined);
          return;
        }
        if (item && typeof item === "object") {
          setCached(item);
          onChange(item.id);
        } else {
          setCached(null);
          onChange("");
        }
        setInput("");
        setCursor(undefined);
      }}
      isOptionEqualToValue={(a, b) =>
        (typeof a === "string" ? a : a.id) ===
        (typeof b === "string" ? b : b.id)
      }
      getOptionLabel={(option) =>
        typeof option === "string"
          ? option === "@more"
            ? "Next results"
            : option
          : recordLabel(resource, option)
      }
      noOptionsText={
        result.error ? "Could not load options" : "No matching records"
      }
      renderInput={(p) => (
        <TextField
          {...p}
          label={label}
          error={!!error || !!result.error}
          helperText={
            error ?? (result.error ? errorMessage(result.error) : undefined)
          }
        />
      )}
    />
  );
}

function GrantChip({ id, remove }: { id: string; remove: () => void }) {
  const vendor = api.useRecordQuery({
    resource: "vendors",
    path: "/vendors/" + id,
  });
  return (
    <Chip
      label={
        vendor.currentData ? recordLabel("vendors", vendor.currentData) : id
      }
      onDelete={remove}
    />
  );
}
type Values = Record<string, string | string[]>;
function changedFields(
  fields: Field[],
  values: Values,
  original: FleetRecord | undefined,
  resource: Resource,
) {
  const body: Payload = {};
  for (const spec of fields) {
    const value = values[spec.key];
    if (
      value === undefined ||
      (resource === "vehicle-assignments" && spec.key === "vendorId")
    )
      continue;
    if (value === "") {
      if (
        original &&
        ((spec.key === "email" && resource === "users") ||
          (spec.key === "userId" && resource === "vendors")) &&
        fieldValue(original, spec.key)
      )
        body[spec.key] = null;
      else if (
        original &&
        spec.optional &&
        fieldValue(original, spec.key) &&
        spec.type === "textarea"
      )
        body[spec.key] = "";
      continue;
    }
    const normalized =
      spec.type === "number"
        ? Number(value)
        : typeof value === "string" && spec.type !== "password"
          ? value.trim()
          : value;
    const old = original ? fieldValue(original, spec.key) : undefined;
    if (
      Array.isArray(normalized) &&
      Array.isArray(old) &&
      normalized.length === old.length &&
      normalized.every((role) => old.includes(role))
    )
      continue;
    if (
      spec.type === "date" &&
      typeof old === "string" &&
      old.slice(0, 10) === normalized
    )
      continue;
    if (
      old === normalized ||
      (original && spec.key === "status" && old === "ASSIGNED")
    )
      continue;
    body[spec.key] = normalized;
  }
  return body;
}
export function FormSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <Box component="section">
      <Typography variant="subtitle1" fontWeight={720} sx={{ mb: 1.8 }}>
        {title}
      </Typography>
      <div className="form-grid">{children}</div>
    </Box>
  );
}

export function RecordForm({
  resource,
  record,
  onClose,
  defaultVendor,
}: {
  resource: Resource;
  record?: FleetRecord;
  onClose: () => void;
  defaultVendor?: string;
}) {
  const { account, workspace } = useWorkspace();
  const config = catalog[resource];
  const admin = isAdmin(account) && workspace === "management";
  const sections = config.sections.map((section) => ({
    ...section,
    fields: section.fields.filter(
      (field) =>
        !(record && field.createOnly) &&
        !(field.adminOnly && !admin) &&
        !(
          resource === "vendors" &&
          field.key === "managerId" &&
          !admin &&
          record
        ),
    ),
  }));
  const fields = sections.flatMap((section) => section.fields);
  const values: Values = {};
  for (const field of fields) {
    const existing = record && fieldValue(record, field.key);
    values[field.key] = Array.isArray(existing)
      ? existing.filter((item): item is string => typeof item === "string")
      : typeof existing === "string"
        ? field.type === "date"
          ? existing.slice(0, 10)
          : existing
        : typeof existing === "number"
          ? String(existing)
          : field.type === "roles" || field.type === "vendor-grants"
            ? []
            : (field.initial ?? "");
  }
  if (
    !record &&
    defaultVendor &&
    fields.some((field) => field.key === "vendorId")
  )
    values.vendorId = defaultVendor;
  if (
    resource === "vendors" &&
    !admin &&
    !record &&
    account.profiles?.managerId
  )
    values.managerId = account.profiles.managerId;
  if (
    resource === "drivers" &&
    !admin &&
    !record &&
    account.roles?.includes("DRIVER")
  )
    values.userId = account.id;
  const {
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors },
  } = useForm<Values>({ defaultValues: values });
  const selectedVendor = useWatch({ control, name: "vendorId" });
  const [save, state] = api.useSaveMutation();
  const [message, setMessage] = useState("");
  const submit = handleSubmit(async (submitted) => {
    setMessage("");
    let valid = true;
    for (const field of fields) {
      const value = submitted[field.key];
      if (
        field.key === "status" &&
        record &&
        fieldValue(record, "status") === "ASSIGNED"
      )
        continue;
      if ((value === "" || value === undefined) && field.optional) continue;
      const parsed = fieldSchema(field).safeParse(value);
      if (!parsed.success) {
        setError(field.key, {
          message: parsed.error.issues[0]?.message ?? "Check this field.",
        });
        valid = false;
      }
    }
    if (!valid) return;
    const body = changedFields(fields, submitted, record, resource);
    if (!Object.keys(body).length) {
      setMessage("There are no changes to save.");
      return;
    }
    try {
      await save({
        path: "/" + resource + (record ? "/" + record.id : ""),
        method: record ? "PATCH" : "POST",
        body,
      }).unwrap();
      toast.success(
        record ? config.singular + " updated" : config.singular + " created",
      );
      onClose();
    } catch (error) {
      for (const detail of failure(error).details ?? []) {
        const key = detail.field.replace("body.", "");
        if (fields.some((field) => field.key === key))
          setError(key, { message: detail.message });
      }
      setMessage(errorMessage(error));
    }
  });
  return (
    <Dialog
      open
      fullWidth
      maxWidth="md"
      onClose={state.isLoading ? undefined : onClose}
      aria-labelledby="record-title"
    >
      <DialogTitle id="record-title">
        {record ? "Edit " : "Create "}
        {config.singular.toLowerCase()}
      </DialogTitle>
      <Box component="form" noValidate onSubmit={submit}>
        <DialogContent dividers>
          <Stack spacing={2.5}>
            {message && <Alert severity="error">{message}</Alert>}
            {resource === "drivers" && !record && (
              <Alert severity="info">
                Link an existing Driver user. Create the account in User
                Management first if needed, then return here to link it.
              </Alert>
            )}
            {sections
              .filter((section) => section.fields.length)
              .map((section, index) => (
                <div key={section.title}>
                  {index > 0 && <Divider sx={{ mb: 2.4 }} />}
                  <FormSection title={section.title}>
                    {section.fields.map((spec) => (
                      <Controller
                        key={spec.key}
                        name={spec.key}
                        control={control}
                        render={({ field }) => {
                          const value =
                            typeof field.value === "string" ? field.value : "";
                          const error = errors[spec.key]?.message;
                          const disabled =
                            state.isLoading ||
                            (spec.key === "status" &&
                              !!record &&
                              fieldValue(record, "status") === "ASSIGNED");
                          if (
                            spec.type === "record" &&
                            spec.lookup &&
                            !(spec.lookup === "users" && !admin)
                          ) {
                            if (
                              resource === "vendors" &&
                              spec.key === "managerId" &&
                              !admin &&
                              !record
                            )
                              return (
                                <TextField
                                  label="Manager"
                                  value={account.fullName}
                                  disabled
                                />
                              );
                            const linkedToVendor =
                              resource === "vehicle-assignments" &&
                              spec.key !== "vendorId";
                            return (
                              <SearchableSelect
                                key={
                                  linkedToVendor
                                    ? spec.key + ":" + selectedVendor
                                    : spec.key
                                }
                                label={spec.label}
                                resource={spec.lookup}
                                value={value}
                                params={{
                                  ...spec.query,
                                  ...(linkedToVendor && {
                                    vendorId:
                                      typeof selectedVendor === "string"
                                        ? selectedVendor
                                        : undefined,
                                  }),
                                }}
                                disabled={
                                  disabled ||
                                  (linkedToVendor && !selectedVendor)
                                }
                                eligibleDrivers={
                                  resource === "vehicle-assignments" &&
                                  spec.key === "driverId"
                                }
                                error={error}
                                onChange={(next) => {
                                  field.onChange(next);
                                  if (
                                    resource === "vehicle-assignments" &&
                                    spec.key === "vendorId"
                                  ) {
                                    setValue("driverId", "");
                                    setValue("vehicleId", "");
                                  }
                                }}
                              />
                            );
                          }
                          if (spec.type === "vendor-grants") {
                            const selected = Array.isArray(field.value)
                              ? field.value
                              : [];
                            return (
                              <div className="form-wide">
                                <SearchableSelect
                                  label="Add an authorized vendor"
                                  resource="vendors"
                                  value=""
                                  disabled={disabled}
                                  error={error}
                                  onChange={(id) => {
                                    if (id && !selected.includes(id))
                                      field.onChange([...selected, id]);
                                  }}
                                />
                                <Stack
                                  direction="row"
                                  gap={1}
                                  flexWrap="wrap"
                                  sx={{ mt: 1 }}
                                >
                                  {selected.map((id) => (
                                    <GrantChip
                                      key={id}
                                      id={id}
                                      remove={() =>
                                        field.onChange(
                                          selected.filter(
                                            (value) => value !== id,
                                          ),
                                        )
                                      }
                                    />
                                  ))}
                                </Stack>
                              </div>
                            );
                          }
                          if (spec.type === "roles") {
                            const selected = Array.isArray(field.value)
                              ? field.value
                              : [];
                            const options = account.roles?.includes(
                              "SUPER_ADMIN",
                            )
                              ? allRoles
                              : allRoles.filter(
                                  (role) =>
                                    role !== "ADMIN" && role !== "SUPER_ADMIN",
                                );
                            return (
                              <FormControl error={!!error}>
                                <InputLabel id="role-selection">
                                  Roles
                                </InputLabel>
                                <Select
                                  labelId="role-selection"
                                  label="Roles"
                                  multiple
                                  value={selected}
                                  onChange={field.onChange}
                                  disabled={disabled}
                                  renderValue={(items) =>
                                    items.map(roleLabel).join(", ")
                                  }
                                >
                                  {options.map((role) => (
                                    <MenuItem key={role} value={role}>
                                      <Checkbox
                                        checked={selected.includes(role)}
                                      />
                                      {roleLabel(role)}
                                    </MenuItem>
                                  ))}
                                </Select>
                                {error && (
                                  <FormHelperText>{error}</FormHelperText>
                                )}
                              </FormControl>
                            );
                          }
                          if (spec.type === "select")
                            return (
                              <TextField
                                select
                                label={spec.label}
                                value={value}
                                onChange={field.onChange}
                                disabled={disabled}
                                error={!!error}
                                helperText={error}
                              >
                                {[
                                  ...(disabled && value === "ASSIGNED"
                                    ? ["ASSIGNED"]
                                    : []),
                                  ...(spec.options ?? []),
                                ].map((option) => (
                                  <MenuItem key={option} value={option}>
                                    {roleLabel(option)}
                                  </MenuItem>
                                ))}
                              </TextField>
                            );
                          return (
                            <TextField
                              className={
                                spec.type === "textarea"
                                  ? "form-wide"
                                  : undefined
                              }
                              label={spec.label}
                              value={value}
                              onChange={field.onChange}
                              onBlur={field.onBlur}
                              inputRef={field.ref}
                              disabled={disabled}
                              type={
                                spec.type === "date" ||
                                spec.type === "email" ||
                                spec.type === "password" ||
                                spec.type === "number"
                                  ? spec.type
                                  : "text"
                              }
                              autoComplete={
                                spec.type === "password"
                                  ? "new-password"
                                  : undefined
                              }
                              multiline={spec.type === "textarea"}
                              minRows={spec.type === "textarea" ? 2 : undefined}
                              slotProps={
                                spec.type === "date"
                                  ? { inputLabel: { shrink: true } }
                                  : undefined
                              }
                              error={!!error}
                              helperText={error ?? spec.hint}
                            />
                          );
                        }}
                      />
                    ))}
                  </FormSection>
                </div>
              ))}
            {resource === "vehicle-assignments" && (
              <Alert severity="info">
                Review the selected driver and vehicle before confirming.
                Availability is checked again when you submit.
              </Alert>
            )}
            {resource === "users" && !record && (
              <Typography variant="body2" color="text.secondary">
                The user must change their temporary password after signing in.
              </Typography>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={onClose} disabled={state.isLoading}>
            Cancel
          </Button>
          <Button variant="contained" type="submit" disabled={state.isLoading}>
            {state.isLoading
              ? "Saving…"
              : resource === "vehicle-assignments"
                ? "Confirm assignment"
                : "Save changes"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
export function RoleChips({ roles }: { roles: readonly string[] }) {
  return (
    <Stack direction="row" gap={0.7} flexWrap="wrap">
      {roles.map((role) => (
        <Chip
          size="small"
          variant="outlined"
          key={role}
          label={roleLabel(role)}
        />
      ))}
    </Stack>
  );
}
