# Suggestions

People can suggest a change to a place at the bottom of its details, and a new place at the bottom of the search dialog. The feedback button in the header is separate: it is about the app and goes to Slack.

- `src/components/SuggestDialogs.tsx` – The buttons and forms, built on `FormDialog.tsx`.
- `src/lib/suggestions.ts` – The server functions. They check that the text is there and not too long.
- `src/data/suggestions.server.ts` – Calls `feedback.suggest_change` or `feedback.suggest_venue` in the database. The app can't read what has been sent.

Sending needs `DATABASE_URL`. Without it, the form shows an error.

## The review

There is no login, so anyone can send. Every night Claude reads the texts, checks them against sources and asks Joakim when it is unsure, and the next data update carries out what is accepted. The safeguards and how to undo a change are described in `docs/suggestions.md` in the private repository bakom-data.
