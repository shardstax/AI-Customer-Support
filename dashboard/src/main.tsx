import { useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { api, type Entry, type Message, type ProcessingEvent, type Ticket } from "./api";
import { StatusBadge } from "./status-badge";
import "./style.css";

const sections = [
  ["tickets", "Tickets"],
  ["events", "Events"],
  ["knowledge-base", "Knowledge base"],
] as const;

type Page = (typeof sections)[number][0];
type View =
  | { page: "tickets"; records: Ticket[] }
  | { page: "events"; records: ProcessingEvent[] }
  | { page: "knowledge-base"; records: Entry[] };

function Dashboard() {
  const [view, setView] = useState<View | null>(null);
  const [messages, setMessages] = useState<{ ticket: number; items: Message[] } | null>(null);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setFeedback("");
    try {
      await action();
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  async function load(section: Page) {
    switch (section) {
      case "tickets":
        setView({ page: section, records: await api<Ticket[]>(section) });
        break;
      case "events":
        setView({ page: section, records: await api<ProcessingEvent[]>(section) });
        break;
      case "knowledge-base":
        setView({ page: section, records: await api<Entry[]>(section) });
        break;
    }
    setMessages(null);
  }

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const credentials = Object.fromEntries(new FormData(event.currentTarget));
    run(async () => {
      await api("login", "POST", credentials);
      await load("tickets");
    });
  }

  return <main>
    <header>
      <h1>Harbor &amp; Pine Support</h1>
      {view && <button disabled={busy} onClick={() => run(async () => {
        await api("logout", "POST");
        setView(null);
        setMessages(null);
      })}>Sign out</button>}
    </header>
    {feedback && <p role="status">{feedback}</p>}
    {!view ? <form onSubmit={signIn} className="login">
      <label>Username<input name="username" autoComplete="username" required /></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
      <button disabled={busy}>Sign in</button>
    </form> : <>
      <nav aria-label="Dashboard">
        {sections.map(([id, label]) => <button key={id} disabled={busy}
          aria-pressed={view.page === id} onClick={() => run(() => load(id))}>{label}</button>)}
        <button disabled={busy} onClick={() => run(async () => {
          const { count } = await api<{ count: number }>("poll", "POST");
          await load(view.page);
          setFeedback(`Inbox check finished. Messages picked up: ${count}.`);
        })}>Check inbox</button>
      </nav>
      <h2>{sections.find(([id]) => id === view.page)?.[1]}</h2>
      {view.records.length === 0 && <p>No records yet.</p>}
      {view.page === "tickets" && view.records.map((ticket) => <article key={ticket.id}>
        <h3>{ticket.subject || "(No subject)"}</h3>
        <p>{ticket.customer_email} · <StatusBadge status={ticket.status} /></p>
        {ticket.proposed_action && <p>Proposed action: {ticket.proposed_action}</p>}
        <button disabled={busy} onClick={() => run(async () => {
          setMessages({ ticket: ticket.id, items: await api<Message[]>(`tickets/${ticket.id}/messages`) });
        })}>View messages</button>
        {messages?.ticket === ticket.id && messages.items.map((message) => <section key={message.id}>
          <h4>{message.from_address}</h4>
          <p className="message">{message.body}</p>
        </section>)}
      </article>)}
      {view.page === "events" && view.records.map((event) => <article key={event.id}>
        <h3><StatusBadge status={event.status} /> {event.gmail_message_id}</h3>
        <p>Attempts: {event.attempts} · {new Date(event.created_at).toLocaleString()}</p>
        {event.error && <p>{event.error}</p>}
        {event.result && <pre>{JSON.stringify(event.result, null, 2)}</pre>}
      </article>)}
      {view.page === "knowledge-base" && view.records.map((entry) => <article key={entry.id}>
        <form onSubmit={(event) => {
          event.preventDefault();
          const entryEdit = Object.fromEntries(new FormData(event.currentTarget));
          run(async () => {
            const updated = await api<Entry>(`knowledge-base/${entry.id}`, "PATCH", entryEdit);
            setView((current) => {
              if (current?.page !== "knowledge-base") return current;
              return { ...current, records: current.records.map((row) => row.id === updated.id ? updated : row) };
            });
            setFeedback(`Saved ${updated.title}.`);
          });
        }}>
          <p>{entry.section}</p>
          <label>Title<input name="title" defaultValue={entry.title} required /></label>
          <label>Content<textarea name="content" defaultValue={entry.content} rows={6} required /></label>
          <button disabled={busy}>Save entry</button>
        </form>
      </article>)}
    </>}
  </main>;
}

const root = document.getElementById("root");
if (root) createRoot(root).render(<Dashboard />);
