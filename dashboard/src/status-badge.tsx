import type { ProcessingEvent, Ticket } from "./api";
import { Badge } from "./components/ui/badge";

type Status = ProcessingEvent["status"] | Ticket["status"];

export function StatusBadge({ status }: { status: Status }) {
  return <Badge variant="secondary" className={`status status-${status}`}>{status}</Badge>;
}
