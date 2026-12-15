/**
 * The to-do list: things that actually need doing, by a date, each with the one next step.
 *
 * Kept short on purpose. A thing goes here only if it needs you to act (a call, a letter,
 * a form, a screenshot), not if it is simply happening (autopays, the plan's own transfers
 * — those are generated per payday from the allocation, below the list). Pulled from the
 * briefing's attention items and the open questions in the planner. Tick-offs are kept in
 * the browser; when something is done for good, delete it here.
 */

import type { LocalDate } from './types'

export type TodoArea = 'Money' | 'Debt & credit' | 'School' | 'Army & VA' | 'Planner'

export interface Todo {
  id: string
  title: string
  /** The one next step. */
  next: string
  /** Why it matters, in a line. */
  why: string
  due: LocalDate | null
  /** The first day it can actually be done (null: now). The list leads with what can be done today. */
  from?: LocalDate
  area: TodoArea
}

export const TODOS: Todo[] = [
  {
    id: 'wf-schwab-verify',
    title: 'Finish Wells Fargo’s verification of the Schwab account',
    next: 'Find the two small test deposits in Schwab, then enter the amounts in the Wells Fargo app (Transfer & Pay → linked external accounts).',
    why: 'Until it is verified, Wells Fargo will not move money to or from Schwab — and the test deposits expire if left too long.',
    due: '2026-12-05',
    area: 'Money',
  },
  // The Nth money, automatic end to end (your call, 28 Nov): Wells Fargo → Schwab →
  // Falconer → CoOwnerFund → Peter. Each step a monthly automatic transfer, two days after
  // the one before so the money is there when it runs. Peter is due the 10th — arrived
  // (28 Nov) — so the chain starts on the 1st. Falconer → CoOwnerFund is Bank of America
  // to Bank of America, so it lands at once (28 Nov); Peter's send moves up to the 6th,
  // which leaves room for a weekend before the 10th. Replaces the $30 wire.
  {
    id: 'auto-wf-schwab',
    title: 'Auto transfer 1 of 4: Wells Fargo → Schwab, monthly',
    next: 'In the Wells Fargo app, schedule a recurring $500 transfer to Schwab on the 1st of each month (the 1st’s pay is in by then).',
    why: 'Starts the chain. Needs the Schwab verification done first.',
    due: '2026-12-10',
    from: '2026-12-01',
    area: 'Money',
  },
  {
    id: 'auto-schwab-falconer',
    title: 'Auto transfer 2 of 4: Schwab → Falconer, monthly',
    next: 'In Schwab, schedule a recurring $500 transfer to Falconer on the 3rd.',
    why: 'The Nth money reaches Falconer by ACH, not a $30 wire.',
    due: '2026-12-15',
    area: 'Money',
  },
  {
    id: 'auto-falconer-coowner',
    title: 'Auto transfer 3 of 4: Falconer → CoOwnerFund, monthly',
    next: 'In Bank of America, schedule the recurring transfer from Falconer to CoOwnerFund on the 5th.',
    why: 'Bank of America to Bank of America: it lands at once, as soon as Schwab’s money is in Falconer.',
    due: '2026-12-15',
    area: 'Money',
  },
  {
    id: 'auto-coowner-peter',
    title: 'Auto transfer 4 of 4: CoOwnerFund → Peter, monthly',
    next: 'From CoOwnerFund, schedule the recurring payment to Peter on the 6th — it must arrive by the 10th.',
    why: 'The last step, with a weekend’s room before the 10th. Check the first month that it lands in time.',
    due: '2026-12-15',
    area: 'Money',
  },
  {
    id: 'energy-plan',
    title: 'Electric — shop for a fixed plan (Sommer’s TXU account)',
    next: 'powertochoose.org, ZIP 78404: a 12-month fixed plan, no bill credits or tiers, compared at the 2,000 kWh price. Check TXU for an early-termination fee first, and cancel Surge Protect Ultra ($7.95/mo).',
    why: 'She is on TXU’s variable rate, ~16.5¢/kWh energy vs ~9–11¢ fixed: roughly $1,200–1,500 a year. Switch before summer; the average-billing balance is settled when she leaves.',
    due: '2026-12-31',
    area: 'Money',
  },
  {
    id: 'advisor-appt',
    title: 'Schedule the next financial advisor appointment',
    next: 'Book it; bring the planner export (Copy for Claude / CSV) and the to-do list.',
    why: 'A second look at the plan before the course, the tax refund and the move home.',
    due: '2026-12-15',
    area: 'Money',
  },
  {
    id: 'odp-claim',
    title: 'Finance — ODP is missing from your pay',
    next: 'Pull your latest LES (myPay) and look for "ODP" under Entitlements. If it is not there, take your orders to finance / the unit S1: ask them to start Operational Deployment Pay ($240/mo, Army deployments over 60 days) and back-pay it from your theater arrival (4 Sep), the start date in the June 2025 Army G-1 update. Check that DTAS shows 4 Sep: that record sets the start.',
    why: 'A buddy’s LES shows the HDP/ODP line at $50, which is HDP only; with ODP it would be ~$290. $8 a day from 4 Sep is ~$816 owed by 15 Dec, ~$2,180 for the whole tour. The plan counts none of it until it lands.',
    due: '2026-12-31',
    area: 'Army & VA',
  },
  {
    id: 'nelnet-deferment',
    title: 'Call Nelnet — military service deferment',
    next: 'Ask for the deferment and the 0% interest benefit for imminent-danger service.',
    why: 'The plan assumes no $75.83 payments from Feb; forbearance ends 10 Feb.',
    due: '2026-12-15',
    area: 'Debt & credit',
  },
  {
    id: 'ut-loan',
    title: 'Find the UT loan ($9,907) at the Dept of Education',
    next: 'studentaid.gov → My Aid: find its type and servicer (myeddebt.ed.gov if in default).',
    why: 'Then dispute the UT tradeline and ask ED for deferment / Perkins cancellation.',
    due: '2026-12-15',
    area: 'Debt & credit',
  },
  {
    id: 'scra',
    title: 'SCRA 6% interest-cap letters — if not already sent',
    next: 'Orders + one letter each: Avant first, then the open cards. Not Goldman or PSECU.',
    why: 'Interest above 6% since 31 Jul is forgiven, not deferred — every month it slips costs money.',
    due: '2026-12-15',
    area: 'Debt & credit',
  },
  {
    id: 'westlake-title',
    title: 'Westlake — lien release and title',
    next: 'Watch for the title; call Westlake if nothing by mid-December. Keep the payoff letter.',
    why: 'Paid off 18 Nov. The title proves it, and you will sell or trade the Expedition.',
    due: '2026-12-15',
    from: '2026-12-15',
    area: 'Debt & credit',
  },
  {
    id: 'caine-letter',
    title: 'Caine & Weiner — validation and pay-for-delete letter',
    next: 'Write for validation and a letter saying it will be reported paid (ask for deletion).',
    why: 'Pay the $475 on 15 Feb only against that letter.',
    due: '2027-01-31',
    area: 'Debt & credit',
  },
  {
    id: 'nfcu-letter',
    title: 'NFCU — letter confirming the mortgage is current',
    next: 'Once the 1 Mar catch-up posts (the last past-due payment), ask for it in writing.',
    why: 'For the review file. Was 15 Jan; the $700 car emergency (2 Dec) moved the last catch-up to 1 Mar.',
    due: '2027-03-31',
    from: '2027-03-04',
    area: 'Money',
  },
  {
    id: 'macc-course',
    title: 'MAcc catch-up course — Spring II',
    next: 'Register when Spring II opens; $875 on 8 Mar and $875 on 8 Apr. It has to be an A.',
    why: 'Brings the GPA to 3.00 and restores Hazlewood.',
    due: '2027-02-15',
    from: '2027-01-05',
    area: 'School',
  },
  {
    id: 'sdp',
    title: 'Open the SDP account',
    next: 'Through finance while in theatre; nothing needs to go in yet.',
    why: '10% guaranteed — any windfall (back pay, a refund) can earn it until you leave.',
    due: '2027-01-15',
    area: 'Army & VA',
  },
  {
    id: 'prep-taxes',
    title: 'Prepare the 2026 taxes',
    next: 'Gather Sommer’s W-2, your DFAS W-2 (myPay; combat pay is already left out), the drill and AT pay, the Uber 1099 and mileage, the SLRP withholding, and the baby’s Social Security number. Start the return so it is ready to send when e-filing opens.',
    why: 'So the return goes in the day e-filing opens — the refund is what pays for the course.',
    due: '2027-01-15',
    from: '2027-01-05',
    area: 'Money',
  },
  {
    id: 'file-taxes',
    title: 'File the 2026 taxes as soon as e-filing opens',
    next: 'E-file jointly the day it opens (late January), with direct deposit.',
    why: 'The plan counts on ~$2,250 back by late February, split with Sommer (~$1,125 each) — your half covers the course months. Your combat-zone extension lets you file late, but filing early is what gets the money.',
    due: '2027-02-01',
    from: '2027-01-20',
    area: 'Money',
  },
  {
    id: 'reenlist',
    title: 'Re-enlistment bonus — amount and schedule',
    next: 'Ask the retention NCO: how much, and is it lump-sum or half up front?',
    why: 'The planner assumes $10k, paid at once, Sep 2027.',
    due: null,
    area: 'Army & VA',
  },
  {
    id: 'va-claim',
    title: 'VA claim for the new rating',
    next: 'File through BDD — the window opens 180 days before release (~Jan 2027) — so the rating lands soon after you are home.',
    why: 'The planner pays 10% until ~4 months home, then 30% with back pay.',
    due: '2027-03-01',
    from: '2027-01-01',
    area: 'Army & VA',
  },
  {
    id: 'sommer-balances',
    title: 'Send Sommer’s checking and savings balances',
    next: 'Two numbers, roughly.',
    why: 'The Sommer and Combined views assume she starts at $0.',
    due: null,
    area: 'Planner',
  },
  {
    id: 'screenshots',
    title: 'Bank screenshot after each payday',
    next: 'Joint checking, the pending and posted list.',
    why: 'Keeps the paycheck cards tied to the bank.',
    due: null,
    from: '2026-11-27',
    area: 'Planner',
  },
]
