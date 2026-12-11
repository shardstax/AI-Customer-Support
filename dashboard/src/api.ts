export type Ticket = {
  id: number;
  subject: string;
  customer_email: string;
  status: "open" | "answered" | "escalated";
  proposed_action: string | null;
};

export type Message = {
  id: number;
  from_address: string;
  body: string;
};

export type ProcessingEvent = {
  id: number;
  gmail_message_id: string;
  status: "processing" | "processed" | "skipped" | "failed";
  attempts: number;
  created_at: string;
  error: string | null;
  result: Record<string, unknown> | null;
};

export type Entry = {
  id: number;
  section: string;
  title: string;
  content: string;
};

export async function api<T>(path: string, method = "GET", data?: object): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(typeof error.detail === "string" ? error.detail : "Request failed");
  }
  return response.json();
}
