import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

async function api(path, method = "GET", data) {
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

const sections = [
  ["tickets", "Tickets"],
  ["events", "Events"],
  ["knowledge-base", "Knowledge base"],
];

function Dashboard() {
  const [page, setPage] = useState("tickets");
  const [records, setRecords] = useState(null);
  const [messages, setMessages] = useState(null);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(action) {
    setBusy(true);
    setFeedback("");
    try {
      await action();
    } catch (error) {
      setFeedback(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function load(section) {
    setRecords(await api(section));
    setPage(section);
    setMessages(null);
  }

  function signIn(event) {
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
      {records && <button disabled={busy} onClick={() => run(async () => {
        await api("logout", "POST");
        setRecords(null);
        setMessages(null);
      })}>Sign out</button>}
    </header>
    {feedback && <p role="status">{feedback}</p>}
    {!records ? <form onSubmit={signIn} className="login">
      <label>Username<input name="username" autoComplete="username" required /></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
      <button disabled={busy}>Sign in</button>
    </form> : <>
      <nav aria-label="Dashboard">
        {sections.map(([id, label]) => <button key={id} disabled={busy}
          aria-pressed={page === id} onClick={() => run(() => load(id))}>{label}</button>)}
        <button disabled={busy} onClick={() => run(async () => {
          const { count } = await api("poll", "POST");
          await load(page);
          setFeedback(`Inbox check finished. Messages picked up: ${count}.`);
        })}>Check inbox</button>
      </nav>
      <h2>{sections.find(([id]) => id === page)[1]}</h2>
      {records.length === 0 && <p>No records yet.</p>}
      {page === "tickets" && records.map((ticket) => <article key={ticket.id}>
        <h3>{ticket.subject || "(No subject)"}</h3>
        <p>{ticket.customer_email} · {ticket.status}</p>
        {ticket.proposed_action && <p>Proposed action: {ticket.proposed_action}</p>}
        <button disabled={busy} onClick={() => run(async () => {
          setMessages({ ticket: ticket.id, items: await api(`tickets/${ticket.id}/messages`) });
        })}>View messages</button>
        {messages?.ticket === ticket.id && messages.items.map((message) => <section key={message.id}>
          <h4>{message.from_address}</h4>
          <p className="message">{message.body}</p>
        </section>)}
      </article>)}
      {page === "events" && records.map((event) => <article key={event.id}>
        <h3>{event.status} · {event.gmail_message_id}</h3>
        <p>Attempts: {event.attempts} · {new Date(event.created_at).toLocaleString()}</p>
        {event.error && <p>{event.error}</p>}
        {event.result && <pre>{JSON.stringify(event.result, null, 2)}</pre>}
      </article>)}
      {page === "knowledge-base" && records.map((entry) => <article key={entry.id}>
        <form onSubmit={(event) => {
          event.preventDefault();
          const entryEdit = Object.fromEntries(new FormData(event.currentTarget));
          run(async () => {
            const updated = await api(`knowledge-base/${entry.id}`, "PATCH", entryEdit);
            setRecords((current) => current.map((row) => row.id === updated.id ? updated : row));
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

createRoot(document.getElementById("root")).render(<Dashboard />);
