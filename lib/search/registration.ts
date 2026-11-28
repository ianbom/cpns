import type { ListingRow } from "../data/schema";
import type { RegistrationState } from "./state";

type RegistrationRow = Pick<ListingRow, "registration_start" | "registration_end" | "timezone">;
const formatters = new Map<string, Intl.DateTimeFormat>();
const zoneAliases: Record<string, string> = { WIB: "Asia/Jakarta", WITA: "Asia/Makassar", WIT: "Asia/Jayapura" };

export function registrationDate(now: Date, timezone: string | null) {
  const requested = timezone?.trim() || "Asia/Jakarta";
  const zone = zoneAliases[requested.toUpperCase()] ?? requested;
  let format = formatters.get(zone);
  if (!format) {
    try {
      format = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: zone });
    } catch {
      return registrationDate(now, null);
    }
    formatters.set(zone, format);
  }
  const parts = format.formatToParts(now);
  return ["year", "month", "day"].map((type) => parts.find((part) => part.type === type)?.value).join("-");
}

export function registrationStatus(row: RegistrationRow, today: string): RegistrationState {
  const { registration_start: start, registration_end: end } = row;
  if (end && end < today) return "closed";
  if (start && start > today) return "scheduled";
  if (!start || !end) return "unknown";
  const days = (Date.parse(end) - Date.parse(today)) / 86_400_000;
  return days <= 3 ? "closing" : "open";
}

