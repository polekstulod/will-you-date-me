// App state: the screen flow + the choices she makes, plus date/time formatting.

export type ScreenId =
  | 'ask'
  | 'joy-yes'
  | 'date'
  | 'joy-date'
  | 'time'
  | 'joy-time'
  | 'food'
  | 'joy-food'
  | 'activity'
  | 'joy-activity'
  | 'confirm'

export type Choices = {
  date: string | null // ISO yyyy-mm-dd
  time: string | null // HH:MM (24h)
  food: string | null // label, e.g. "Cozy ramen & neon nights"
  activity: string | null // label
}

export const FLOW: ScreenId[] = [
  'ask',
  'joy-yes',
  'date',
  'joy-date',
  'time',
  'joy-time',
  'food',
  'joy-food',
  'activity',
  'joy-activity',
  'confirm',
]

export const choices: Choices = { date: null, time: null, food: null, activity: null }

export function nextScreen(id: ScreenId): ScreenId | null {
  const i = FLOW.indexOf(id)
  return i >= 0 && i < FLOW.length - 1 ? FLOW[i + 1] : null
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

function pad2(n: number): string {
  return n < 10 ? '0' + n : String(n)
}

export function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

export function todayISO(): string {
  return toISO(new Date())
}

export function parseISO(iso: string): Date {
  const parts = iso.split('-').map(Number)
  return new Date(parts[0], parts[1] - 1, parts[2])
}

// "Saturday, June 20th"
export function formatDateLong(iso: string): string {
  const d = parseISO(iso)
  return `${WEEKDAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${ordinal(d.getDate())}`
}

// "Saturday, the 20th"
export function formatDateShort(iso: string): string {
  const d = parseISO(iso)
  return `${WEEKDAYS[d.getDay()]}, the ${ordinal(d.getDate())}`
}

// "6:30 PM"
export function formatTime(hhmm: string): string {
  const parts = hhmm.split(':').map(Number)
  const h = parts[0]
  const m = parts[1]
  const period = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${pad2(m)} ${period}`
}

// The next upcoming Friday / Saturday / Sunday, as quick-pick chips.
export function weekendChips(): { iso: string; label: string }[] {
  const targets = [
    { day: 5, name: 'Fri' },
    { day: 6, name: 'Sat' },
    { day: 0, name: 'Sun' },
  ]
  return targets.map((t) => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    const diff = (t.day - d.getDay() + 7) % 7 || 7 // strictly upcoming, never today
    d.setDate(d.getDate() + diff)
    return { iso: toISO(d), label: `${t.name} ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}` }
  })
}
