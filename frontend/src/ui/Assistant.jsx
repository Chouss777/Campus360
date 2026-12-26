import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { Icon } from "./Icons.jsx";

const WELCOME =
  "Salam ! Je suis l’assistant Campus360. Demandez-moi les événements à venir, les clubs qui vous correspondent ou vos inscriptions.";

// Renders the model's text safely: only [label](#/...) links become anchors, everything else stays plain text.
function Rich({ text }) {
  const parts = text.replace(/\*\*/g, "").split(/(\[[^\]]+\]\(#\/[^)\s]+\))/g);
  return parts.map((part, index) => {
    const link = part.match(/^\[([^\]]+)\]\((#\/[^)\s]+)\)$/);
    return link ? (
      <a key={index} href={link[2]}>
        {link[1]}
      </a>
    ) : (
      <span key={index}>{part}</span>
    );
  });
}

const STARTERS = ["Qu’est-ce qu’il y a cette semaine ?", "Un événement pour trouver un stage ?", "Quel club me correspond ?"];

// inline : le panneau fait partie de la page (tableau de bord) au lieu de flotter.
export function Assistant({ inline = false }) {
  const [open, setOpen] = useState(inline);
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const end = useRef(null);

  // Scroll only the message list: scrollIntoView also scrolled the page shell on desktop and blanked it.
  useEffect(() => {
    if (end.current) end.current.scrollTop = end.current.scrollHeight;
  }, [messages, busy, open]);

  function send(event) {
    event.preventDefault();
    const field = event.currentTarget.elements.question;
    const question = field.value.trim();
    if (!question || busy) return;
    field.value = "";
    ask(question);
  }

  async function ask(question) {
    const next = [...messages, { role: "user", content: question }];
    setMessages(next);
    setBusy(true);
    setError("");
    try {
      const { reponse } = await api("/assistant", { method: "POST", body: { messages: next } });
      setMessages([...next, { role: "assistant", content: reponse || "…" }]);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={inline ? "assistant assistant-inline" : "assistant"}>
      {open && (
        <section className="assistant-panel" aria-label="Assistant Campus360">
          <header>
            <strong>Assistant Campus360</strong>
            <small>Répond avec les données de la plateforme</small>
            {!inline && (
              <button type="button" onClick={() => setOpen(false)} aria-label="Fermer l’assistant">
                ×
              </button>
            )}
          </header>
          <div className="assistant-messages" aria-live="polite" ref={end}>
            <p className="assistant-bubble">{WELCOME}</p>
            {messages.map((message, index) => (
              <p key={index} className={`assistant-bubble ${message.role === "user" ? "is-user" : ""}`}>
                <Rich text={message.content} />
              </p>
            ))}
            {busy && <p className="assistant-bubble is-typing">L’assistant réfléchit…</p>}
            {error && (
              <p className="assistant-error" role="alert">
                {error}
              </p>
            )}
          </div>
          {messages.length === 0 && (
            <div className="assistant-starters">
              {STARTERS.map((question) => (
                <button key={question} type="button" onClick={() => ask(question)}>
                  {question}
                </button>
              ))}
            </div>
          )}
          <form onSubmit={send}>
            <input name="question" maxLength={1000} placeholder="Ex. : Achno kayn had s-simana ?" autoComplete="off" aria-label="Votre question" />
            <button type="submit" className="button" disabled={busy}>
              Envoyer
            </button>
          </form>
        </section>
      )}
      {!inline && (
        <button type="button" className="assistant-toggle" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? "Fermer l’assistant" : "Ouvrir l’assistant IA"} title="Assistant IA">
          <Icon name={open ? "close" : "spark"} size={24} />
        </button>
      )}
    </div>
  );
}
