/**
 * Tie the plan to the bank.
 *
 * The plan starts from $0 and assumes every budget is spent as planned. The bank knows
 * better: at each update it shows what is really there. Whatever it holds beyond what the
 * plan expects at that moment (budgets that came in under, a bill smaller than its
 * estimate) is real money the plan should use, not just a bigger "expected end" on a card.
 *
 * So the gap between the bank and the plan at the last update goes back into the plan as a
 * one-off just after the paycheck it was measured on. The allocator then puts it where it is
 * needed first (Christmas, a short month ahead) like any other money. Run again after the
 * one-off, the gap is ~$0 — the cards' cash and the plan agree.
 */

import { allocateAll, type Allocation, type OneOff } from './allocation'
import { ACTUALS, ACTUALS_AS_OF } from './actuals'
import { NOV1 } from './reconstruct'
import { paycheckStatement, type PaycheckStatement } from './statement'
import { OBLIGATIONS, ONE_OFFS, PLAN_START } from './obligations'
import { projectPaychecks } from './paychecks'
import { TIMELINE } from './rates'

const r2 = (n: number) => Math.round(n * 100) / 100

/** What is still to go out of checking on a paycheck: budget not yet seen, plus the savings transfer. */
export function stillToGo(st: PaycheckStatement): number {
  const out = [...st.spending.flatMap((x) => x.lines), ...st.investing.lines.filter((l) => l.key !== 'tsp' && l.key !== 'retirement')].filter(
    (l) => !l.nonCash && l.amount > 0,
  )
  const toSavings = Math.max(0, st.netCash.lines.find((l) => l.key === 'savings')?.amount ?? 0)
  return r2(out.reduce((t, l) => t + Math.max(0, l.amount - (l.spent ?? 0)), 0) + toSavings)
}

/** The paycheck the last bank update was measured on: the latest with payments recorded. */
export function livePayday(): string | undefined {
  return [...new Set(ACTUALS.map((x) => x.payday))].sort().at(-1)
}

/** Checking after paycheck i, in the plan: what the next paycheck opens with, plus the 1 Nov carry-in. */
export function modelAfter(allocations: Allocation[], i: number): number {
  const next = allocations[i + 1]
  return (next ? next.openingBuffer : allocations[i]!.remainder) + NOV1.checkingAfter
}

/** Bank minus plan at the last update, for these allocations. */
export function bankGap(allocations: Allocation[]): { payday: string; gap: number } | null {
  const live = livePayday()
  const i = allocations.findIndex((a) => a.paycheck.scheduledDate === live)
  if (i < 0 || ACTUALS_AS_OF.availableBalance == null) return null
  const st = paycheckStatement(allocations[i]!, allocations[i + 1])
  return { payday: live!, gap: r2(ACTUALS_AS_OF.availableBalance - stillToGo(st) - modelAfter(allocations, i)) }
}

/** The bank's gap as a one-off, dated so it lands on the paycheck it was measured on. */
function gapOneOff(): OneOff[] {
  const al = allocateAll(projectPaychecks(PLAN_START, TIMELINE.lastPayday), OBLIGATIONS, ONE_OFFS)
  const g = bankGap(al)
  if (!g || Math.abs(g.gap) < 1) return []
  const a = al.find((x) => x.paycheck.scheduledDate === g.payday)!
  return [
    {
      key: 'bank_tie',
      label:
        g.gap > 0
          ? `Cash above plan at the ${ACTUALS_AS_OF.date.slice(8)} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(ACTUALS_AS_OF.date.slice(5, 7)) - 1]} bank update`
          : `Cash below plan at the last bank update`,
      // The day after the paycheck it was measured on: it opens the next paycheck, so the
      // plan for paychecks already spent (and the one being spent) does not change — only
      // what comes after uses it.
      date: new Date(Date.parse(a.paycheck.payDate) + 86400000).toISOString().slice(0, 10) as OneOff['date'],
      amount: g.gap,
      note:
        g.gap > 0
          ? 'The bank held this much more than the plan expected (budgets that came in under). It goes back into the plan, first to whatever is short.'
          : 'The bank held this much less than the plan expected (spending over budget, or something not yet recorded). The plan makes it up from what comes next.',
    },
  ]
}

/** The plan's one-offs, tied to the bank. Use this, not ONE_OFFS, for anything shown as the plan. */
export const PLAN_ONE_OFFS: OneOff[] = [...ONE_OFFS, ...gapOneOff()]
