/**
 * What has actually been paid, against the plan.
 *
 * Fed by hand from your bank screenshots and from Monarch (Wells Fargo does not reach
 * Monarch's API: those accounts sync through a provider it will not share). Each payment
 * is matched to the plan line or one-off it pays, and to the paycheck whose money it came
 * out of, so the payday cards can show spent-to-date against budget.
 *
 * Privacy: descriptions are generic. No card numbers, and no merchant names that would
 * place you (the deployment location stays out of the repo).
 */

import type { LocalDate } from '../types'

export const ACTUALS_AS_OF = {
  date: '2026-12-06' as LocalDate,
  time: '14:03',
  source: 'Wells Fargo app screenshots (Joint Checking, posted list to 2 Dec)',
  /** Available balance the bank showed at that moment. */
  availableBalance: 13.23,
}

/**
 * Money back from friends — a Venmo or Cash App payment in, or a cash-out from your own
 * Cash App balance — is entered as a NEGATIVE amount on the personal line it pays back
 * (your rule, 19 Nov): it counts against personal spending, not as income, and gets no
 * category of its own.
 */
export interface Actual {
  date: LocalDate
  amount: number
  description: string
  /** The plan line it pays (an obligation key), or… */
  lineKey?: string
  /** …the one-off it is (a ONE_OFFS key). */
  oneOffKey?: string
  /** For "your own spending": software, entertainment, personal_local, fuel. */
  sub?: string
  /** scheduledDate of the paycheck whose money it came out of. */
  payday: LocalDate
  /**
   * Paid toward this paycheck's line before its pay landed, so already out of the balance
   * the card starts from (this month's card minimums, paid 9–10 Nov). Counts against the
   * line's budget; not counted again as going out of checking.
   */
  beforeStart?: boolean
  status: 'posted' | 'pending'
}

export const ACTUALS: Actual[] = [
  // ── From your 14 Nov screenshots (the Nov 15 pay was spendable from 11 Nov) ──
  {
    date: '2026-11-12',
    amount: 1000,
    description: 'Venmo to Sommer — nanny (authorized 11 Nov)',
    lineKey: 'support_home_deployed',
    payday: '2026-11-15',
    status: 'posted',
  },
  {
    date: '2026-11-09',
    amount: 25,
    description: 'Brightway — minimum',
    lineKey: 'card_minimums_open',
    payday: '2026-11-15',
    beforeStart: true,
    status: 'posted',
  },
  {
    date: '2026-11-10',
    amount: 47,
    description: 'WF Platinum — transfer',
    lineKey: 'card_minimums_open',
    payday: '2026-11-15',
    beforeStart: true,
    status: 'posted',
  },
  {
    date: '2026-11-12',
    amount: 80,
    description: 'Lawn service (Cash App)',
    lineKey: 'lawn_2026_11_15',
    payday: '2026-11-15',
    status: 'posted',
  },
  {
    date: '2026-11-12',
    amount: 19.95,
    description: 'HVAC service plan',
    lineKey: 'hvac_plan',
    payday: '2026-11-15',
    status: 'posted',
  },
  {
    date: '2026-11-12',
    amount: 6.54,
    description: 'Local purchase',
    lineKey: 'living_deployed',
    sub: 'personal_local',
    payday: '2026-11-15',
    status: 'posted',
  },
  {
    date: '2026-11-13',
    amount: 35,
    description: 'Cash App transfers ($10 + $25)',
    lineKey: 'living_deployed',
    sub: 'personal_local',
    payday: '2026-11-15',
    status: 'posted',
  },
  {
    date: '2026-11-16',
    amount: 289.16,
    description: 'T-Mobile — October bill, past due',
    lineKey: 'tmobile_past_due',
    payday: '2026-11-15',
    status: 'posted',
  },
  {
    date: '2026-11-16',
    amount: 28,
    description: 'WF Platinum card — autopay',
    lineKey: 'card_minimums_open',
    payday: '2026-11-15',
    status: 'posted',
  },
  {
    date: '2026-11-17',
    amount: 192.06,
    description: 'The Company Store — anniversary robe',
    oneOffKey: 'anniversary_robe',
    payday: '2026-11-15',
    status: 'posted',
  },
  {
    date: '2026-11-18',
    amount: 799.21,
    description: 'Westlake — auto loan payoff',
    lineKey: 'car_payoff_now',
    payday: '2026-11-15',
    status: 'posted',
  },
  {
    date: '2026-11-18',
    amount: 178.62,
    description: 'Florist — anniversary flowers',
    oneOffKey: 'anniversary_flowers',
    payday: '2026-11-15',
    status: 'posted',
  },
  {
    date: '2026-11-18',
    amount: 41.63,
    description: 'AAFES (PX)',
    lineKey: 'living_deployed',
    sub: 'personal_local',
    payday: '2026-11-15',
    status: 'posted',
  },
  {
    date: '2026-11-18',
    amount: 3.06,
    description: 'Local purchase',
    lineKey: 'living_deployed',
    sub: 'personal_local',
    payday: '2026-11-15',
    status: 'posted',
  },
  {
    // Posted 19 Nov. The 18 Nov $74 "hold" was never a second charge: the bank's daily
    // balances (12–19 Nov statement, 21 Nov) show only this one.
    date: '2026-11-19',
    amount: 74.77,
    description: 'GEICO — policy start',
    oneOffKey: 'geico_start',
    payday: '2026-11-15',
    status: 'posted',
  },
  {
    date: '2026-11-20',
    amount: 54.2,
    description: 'Electronics store',
    lineKey: 'living_deployed',
    sub: 'personal_local',
    payday: '2026-11-15',
    status: 'pending',
  },
  {
    date: '2026-11-20',
    amount: 29.96,
    description: 'Barber',
    lineKey: 'living_deployed',
    sub: 'personal_local',
    payday: '2026-11-15',
    status: 'pending',
  },
  {
    date: '2026-11-20',
    amount: 22.88,
    description: 'Five Guys',
    lineKey: 'living_deployed',
    sub: 'personal_local',
    payday: '2026-11-15',
    status: 'pending',
  },
  // ── 23 Nov screenshot: $663.33 − 210.02 − 255.35 = $197.96 available ──
  {
    // Paid by card (the only one that would load) after paying the card $74 first —
    // this transfer (your note and 22:33 screenshot, 23 Nov). $197.96 − 74 = $123.96.
    date: '2026-11-23',
    amount: 74,
    description: 'Texas registration — paid by card, card prepaid by transfer',
    oneOffKey: 'tx_registration',
    payday: '2026-11-15',
    status: 'pending',
  },
  {
    date: '2026-11-23',
    amount: 210.02,
    description: 'Avant — monthly payment (ACH, 20 Nov)',
    lineKey: 'avant_payment',
    payday: '2026-11-15',
    status: 'posted',
  },
  {
    date: '2026-11-23',
    amount: 255.35,
    description: 'T-Mobile — November bill (autopay)',
    lineKey: 'phone_nov',
    payday: '2026-11-15',
    status: 'pending',
  },

  // ── 28 Nov screenshot: $123.96 − 30 − 1,000 − 22 − 20 − 2.99 + 4,005.10 = $3,054.07 ──
  {
    date: '2026-11-24',
    amount: 30,
    description: 'Credit One — autopay',
    lineKey: 'card_minimums_open',
    payday: '2026-11-15',
    status: 'posted',
  },
  {
    // Venmo to a friend: from the 15 Nov cheque's personal money still unspent.
    date: '2026-11-27',
    amount: 20,
    description: 'Venmo to a friend',
    lineKey: 'living_deployed',
    sub: 'personal_local',
    payday: '2026-11-15',
    status: 'pending',
  },
  {
    // Starlink, paid by Venmo (your note, 28 Nov): its own monthly tech line.
    date: '2026-11-27',
    amount: 22,
    description: 'Starlink (via Venmo)',
    lineKey: 'starlink',
    payday: '2026-12-01',
    status: 'pending',
  },
  {
    date: '2026-11-27',
    amount: 1000,
    description: 'Venmo to Sommer — nanny',
    lineKey: 'support_home_deployed',
    payday: '2026-12-01',
    status: 'pending',
  },
  {
    date: '2026-11-27',
    amount: 2.99,
    description: 'Apple — subscription',
    lineKey: 'subscriptions',
    payday: '2026-12-01',
    status: 'pending',
  },
  {
    // The 1 Dec nanny top-up, sent for the car instead (your note, 28 Nov).
    date: '2026-11-28',
    amount: 200,
    description: 'Venmo to Sommer — car repair',
    oneOffKey: 'car_repair_dec',
    payday: '2026-12-01',
    status: 'posted',
  },
  // ── 6 Dec screenshots (posted list 30 Nov – 2 Dec) ──
  // Ties exactly to the 2 Dec $447.94: $3,054.07 − 41 + 50 − 200 − 1,381.79 − 700 − 26.65
  // − 99.79 − 69.72 − 28.14 − 81.15 − 27.89 = $447.94. No Chase draft yet. Then the $416
  // wire and its $30 fee left $1.94; $13.23 on 6 Dec (the −$16.60 since is not on screen).
  { date: '2026-11-30', amount: 41, description: 'Venmo payment', lineKey: 'living_deployed', sub: 'personal_local', payday: '2026-12-01', status: 'posted' },
  { date: '2026-11-30', amount: -50, description: 'Zelle in from a friend', lineKey: 'living_deployed', sub: 'personal_local', payday: '2026-12-01', status: 'posted' },
  { date: '2026-11-30', amount: 1381.79, description: 'NFCU mortgage — December (ACH)', lineKey: 'mortgage_current', payday: '2026-12-01', status: 'posted' },
  {
    date: '2026-12-01',
    amount: 700,
    description: 'Venmo to Sommer — car emergency',
    oneOffKey: 'car_repair_dec_2',
    payday: '2026-12-01',
    status: 'posted',
  },
  { date: '2026-12-01', amount: 26.65, description: 'Squarespace', lineKey: 'subscriptions', payday: '2026-12-01', status: 'posted' },
  { date: '2026-12-01', amount: 99.79, description: 'Hugedomains — sawhook.com', lineKey: 'subscriptions', payday: '2026-12-01', status: 'posted' },
  { date: '2026-12-02', amount: 69.72, description: 'GEICO — auto liability', lineKey: 'auto_liability', payday: '2026-12-01', status: 'posted' },
  { date: '2026-12-02', amount: 28.14, description: 'Google Workspace', lineKey: 'subscriptions', payday: '2026-12-01', status: 'posted' },
  { date: '2026-12-02', amount: 81.15, description: 'Amazon', lineKey: 'living_deployed', sub: 'personal_local', payday: '2026-12-01', status: 'posted' },
  { date: '2026-12-02', amount: 27.89, description: 'DoorDash', lineKey: 'living_deployed', sub: 'personal_local', payday: '2026-12-01', status: 'pending' },
  // The Nth money went by wire after all (the ACH chain is not set up yet): $416, all there
  // was, plus Wells Fargo's $30 wire fee — $446 of the $500 line.
  { date: '2026-12-02', amount: 416, description: 'Nth — wire to Bank of America', lineKey: 'nth_investments', payday: '2026-12-01', status: 'posted' },
  { date: '2026-12-02', amount: 30, description: 'Nth — outgoing wire fee', lineKey: 'nth_investments', payday: '2026-12-01', status: 'posted' },
]

/** Spent so far against one plan line or one-off, on one paycheck. */
export function spentOn(payday: LocalDate, key: string, actuals: Actual[] = ACTUALS): number {
  return (
    Math.round(
      actuals
        .filter((a) => a.payday === payday && (a.lineKey === key || a.oneOffKey === key))
        .reduce((s, a) => s + a.amount, 0) * 100,
    ) / 100
  )
}

/** The transactions behind a line (or one-off) on one paycheck, oldest first. */
export function actualsFor(payday: LocalDate, key: string, actuals: Actual[] = ACTUALS): Actual[] {
  return actuals
    .filter((a) => a.payday === payday && (a.lineKey === key || a.oneOffKey === key))
    .sort((x, y) => (x.date < y.date ? -1 : 1))
}
