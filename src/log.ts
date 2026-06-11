// Fire-and-forget submission of her final answers to Web3Forms.
// No backend: this POSTs straight from the browser. The access key is public-safe
// (it only routes to your inbox and stores no secret), so it's fine to ship in client JS.

const ENDPOINT = 'https://api.web3forms.com/submit'
const ACCESS_KEY = import.meta.env.VITE_WEB3FORMS_KEY // typed via "types": ["vite/client"]

let sent = false

export type FinalAnswer = {
  date: string // formatted, e.g. "Saturday, June 20th"
  time: string // formatted, e.g. "6:30 PM"
  food: string
  activity: string
}

// Sends once per page load. No-op when unconfigured (e.g. local dev without a key),
// so the experience is identical whether or not logging is wired up.
export function logFinalAnswer(a: FinalAnswer): void {
  if (sent || !ACCESS_KEY) return
  sent = true

  const body = {
    access_key: ACCESS_KEY,
    subject: 'She said YES 💛 — the date is on!',
    from_name: 'Beneath Our Constellation',
    'She said': 'YES 🎉',
    Date: a.date,
    Time: a.time,
    Food: a.food,
    'After dinner': a.activity,
    botcheck: '', // Web3Forms honeypot — leave empty
  }

  // Fire-and-forget: logging must never block or break the experience.
  void fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
    keepalive: true, // allow completion even if the tab is closing
  }).catch(() => {
    /* swallow network errors — logging is silent by design */
  })
}
