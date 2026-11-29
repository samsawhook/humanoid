import { PLAN_ONE_OFFS } from '@/core/money/bankTie'
import { TIMELINE } from '@/core/money/rates'
import { projectPaychecks } from '@/core/money/paychecks'
import { allocateAll, paydayActions, type Allocation } from '@/core/money/allocation'
import { OBLIGATIONS, ONE_OFFS, PLAN_START, CLOSED_CARD_MINIMUMS } from '@/core/money/obligations'
import { ACTUALS, spentOn } from '@/core/money/actuals'
import { DEBTS, minimumPayment } from '@/core/money/debts'
import { TODOS } from '@/core/todos'
import type { LocalDate } from '@/core/types'
import { TodoList, type DebtTask, type ExtraTask, type PaydayTask } from './TodoList'

export const dynamic = 'force-dynamic'

function todayInTexas(): LocalDate {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }) as LocalDate
}

/** Two business days before the pay date, as DFAS releases it. */
function spendable(payDate: string): string {
  const d = new Date(payDate + 'T12:00:00Z')
  let n = 2
  while (n > 0) {
    d.setUTCDate(d.getUTCDate() - 1)
    const w = d.getUTCDay()
    if (w !== 0 && w !== 6) n--
  }
  return d.toISOString().slice(0, 10)
}

const r2 = (n: number) => Math.round(n * 100) / 100
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const dayMon = (d: string) => `${Number(d.slice(8))} ${MON[Number(d.slice(5, 7)) - 1]}`

/**
 * The to-do list follows the same plan and the same bank updates as the paycheck cards:
 * a payment already in ACTUALS (actuals.ts) for that payday comes off its to-do, and a
 * to-do whose payments are all made drops off on its own.
 */
export default function TodoPage() {
  const today = todayInTexas()
  const allocations = allocateAll(projectPaychecks(PLAN_START, TIMELINE.lastPayday), OBLIGATIONS, PLAN_ONE_OFFS)
  const kindOf = new Map(OBLIGATIONS.map((o) => [o.key, o.kind]))
  const isDebt = (key: string) => {
    const k = kindOf.get(key)
    return k === 'unsecured_debt' || k === 'arrears_catchup' || key === 'arrears_catchup_payment' || key === 'car_payoff_now'
  }
  /** What is still to send on a line, after what the bank shows already went. */
  const left = (a: Allocation, key: string, amount: number) => r2(amount - spentOn(a.paycheck.scheduledDate as LocalDate, key, ACTUALS))
  const actions = (a: Allocation) =>
    paydayActions(a)
      .map((x) => ({ ...x, amount: left(a, x.key, x.amount) }))
      .filter((x) => x.amount > 0.5)

  // Citi, Capital One and Chase are each their own to-do (29 Nov): confirm with each who
  // is paying and set autopay, with that account's next payments listed under it.
  const CREDITOR: Record<string, { line: string; share: number; title: string; next: string; why: string }> = {
    citi: {
      line: 'card_minimums_closed',
      share: minimumPayment(DEBTS.find((d) => d.key === 'citi')!) / CLOSED_CARD_MINIMUMS,
      title: 'Citi (closed card) — confirm and autopay the minimum',
      next: 'Log in or call: is a minimum going out, and is the account current? Then set autopay for the minimum from Joint Checking.',
      why: 'Closed to new charges, but the balance still bills every month. Four months of statements showed no payment.',
    },
    capital_one: {
      line: 'card_minimums_closed',
      share: minimumPayment(DEBTS.find((d) => d.key === 'capital_one')!) / CLOSED_CARD_MINIMUMS,
      title: 'Capital One (closed card) — confirm and autopay the minimum',
      next: 'Log in or call: is a minimum going out, and is the account current? Then set autopay for the minimum from Joint Checking.',
      why: 'Closed to new charges, but the balance still bills every month. Four months of statements showed no payment.',
    },
    chase: {
      line: 'debt_agreements',
      share: 1,
      title: 'Chase — confirm the $110 payment agreement is live',
      next: 'Call Chase: is the agreement still in place, and is the $110 drafting? If it lapsed, ask to reinstate it (SCRA: mention the deployment) and set it to draft from Joint Checking.',
      why: 'No payment showed in four months of statements; a lapsed agreement goes back to collections.',
    },
  }
  const creditorLines = new Set(Object.values(CREDITOR).map((c) => c.line))

  const upcoming = allocations.filter((a) => a.paycheck.payDate >= today)
  const horizon = new Date(Date.parse(today) + 95 * 86400000).toISOString().slice(0, 10)
  const inHorizon = upcoming.filter((a) => a.paycheck.payDate <= horizon)

  // Debt payments that are not on autopay: each one its own to-do, three months ahead.
  const debts: DebtTask[] = inHorizon.flatMap((a) =>
    actions(a)
      .filter((x) => isDebt(x.key) && !creditorLines.has(x.key))
      .map((x) => ({
        id: `debt-${a.paycheck.scheduledDate}-${x.key}`,
        payday: a.paycheck.scheduledDate,
        spendable: spendable(a.paycheck.payDate),
        label: x.label,
        amount: x.amount,
        howTo: x.howTo,
        short: x.shortfall,
      })),
  )

  const creditors: ExtraTask[] = Object.entries(CREDITOR).map(([key, c]) => {
    const pays = inHorizon.flatMap((a) =>
      paydayActions(a)
        .filter((x) => x.key === c.line)
        .map((x) => ({ a, amount: r2(left(a, c.line, x.amount) * c.share) }))
        .filter((p) => p.amount > 0.5),
    )
    return {
      id: `creditor-${key}`,
      title: c.title,
      next: c.next,
      why: c.why,
      due: pays[0] ? spendable(pays[0].a.paycheck.payDate) : '2026-12-05',
      area: 'Debt & credit',
      detail: pays.length ? pays.map((p) => ({ label: `${dayMon(p.a.paycheck.scheduledDate)} pay — by hand until autopay is on`, amount: p.amount, short: 0 })) : null,
    }
  })

  // The next two paydays' other by-hand payments (the nanny, the lawn, Christmas).
  const paydays: PaydayTask[] = upcoming
    .slice(0, 2)
    .map((a) => ({
      id: `payday-${a.paycheck.scheduledDate}`,
      payday: a.paycheck.scheduledDate,
      spendable: spendable(a.paycheck.payDate),
      lines: actions(a)
        .filter((x) => !isDebt(x.key))
        .map((x) => ({ label: x.label, amount: x.amount, howTo: x.howTo, short: x.shortfall })),
    }))
    .filter((p) => p.lines.length > 0)
  return (
    <>
      <h1>To-do</h1>
      <p className="sub">
        What you can do today, soonest deadline first: a call, a letter, a form. Payments come off as your bank updates show them sent. Things
        that can&rsquo;t be done yet wait below until their day. Ticks are kept in this browser.
      </p>
      <TodoList todos={TODOS} today={today} paydays={paydays} debts={debts} extra={creditors} />
    </>
  )
}
