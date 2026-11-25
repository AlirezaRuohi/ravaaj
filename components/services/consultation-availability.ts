export type ConsultationSlot = { id: string; day: string; time: string; startsAt: string; endsAt: string };

type Availability = {
  mode?: "automatic" | "managed";
  availableDays?: string[];
  suggestedDay?: string;
  slots?: ConsultationSlot[];
  message?: string;
};

export async function fetchConsultationAvailability(signal: AbortSignal): Promise<Availability> {
  const response = await fetch("/api/services/slots", { cache: "no-store", signal });
  const availability = await response.json() as Availability;
  if (!response.ok) throw new Error(availability.message || "دریافت زمان‌ها ناموفق بود.");
  return availability;
}
