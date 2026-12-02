import { describe, expect, it } from 'vitest'
import { payDatesBetween, projectPaycheck, projectPaychecks, round2 } from '@/core/money/paychecks'
import {
  allocate,
  allocateAll,
  balanceClearedOn,
  steadyMonthlySlack,
  summarize,
  type Obligation,
} from '@/core/money/allocation'
import { ENTITLEMENTS, TAX, TIMELINE } from '@/core/money/rates'
import {
  CAR_LOAN_BALANCE,
  LATE_PAYMENTS_BALANCE,
  MORTGAGE_ARREARS_BALANCE,
  MORTGAGE_PAYMENT,
  MORTGAGE_CATCHUP_LAST,
  OBLIGATIONS,
  ONE_OFFS,
  PLAN_START,
} from '@/core/money/obligations'
import { OBSERVED_NET_MONTHLY } from '@/core/money/rates'

describe('pay dates', () => {
  it('lands on the 1st and the 15th', () => {
    expect(payDatesBetween('2026-09-01', '2026-10-15')).toEqual([
      '2026-09-01',
      '2026-09-15',
      '2026-10-01',
      '2026-10-15',
    ])
  })

  it('shifts a weekend payday back to Friday', () => {
    // 2026-11-15 is a Sunday.
    expect(projectPaycheck('2026-11-15').payDate).toBe('2026-11-13')
    // 2026-08-15 is a Saturday.
    expect(projectPaycheck('2026-08-15').payDate).toBe('2026-08-14')
    // The scheduled date is kept so it still reconciles against an LES.
    expect(projectPaycheck('2026-11-15').scheduledDate).toBe('2026-11-15')
  })

  it('pays the second half of the prior month on the 1st', () => {
    const p = projectPaycheck('2026-10-01')
    expect(p.periodStart).toBe('2026-09-16')
    expect(p.periodEnd).toBe('2026-09-30')
  })

  it('handles the January 1st rollover into December', () => {
    const p = projectPaycheck('2027-01-01')
    expect(p.periodStart).toBe('2026-12-16')
    expect(p.periodEnd).toBe('2026-12-31')
  })
})

describe('entitlement timeline', () => {
  it('pays only base, BAH and BAS before the deployment', () => {
    const keys = projectPaycheck('2026-08-15').lines.map((l) => l.key)
    expect(keys).toEqual(['base_pay', 'bah', 'bas'])
  })

  it('adds IDP once in theater', () => {
    const keys = projectPaycheck('2026-10-01').lines.map((l) => l.key)
    expect(keys).toContain('idp')
  })

  it('adds FSA only after its start date, not before', () => {
    // FSA starts 2026-08-30 (30 days from pre-mob). The cheque covering 08-01..08-15
    // is too early; the one covering 08-16..08-31 catches it.
    expect(projectPaycheck('2026-08-15').lines.map((l) => l.key)).not.toContain('fsa')
    expect(projectPaycheck('2026-09-01').lines.map((l) => l.key)).toContain('fsa')
  })

  it('adds ODP last', () => {
    // ODP starts 2026-09-29 (60 days from pre-mob).
    expect(projectPaycheck('2026-09-15').lines.map((l) => l.key)).not.toContain('odp')
    expect(projectPaycheck('2026-10-01').lines.map((l) => l.key)).toContain('odp')
  })

  it('has every entitlement running by the time ODP starts', () => {
    const keys = projectPaycheck('2026-10-01').lines.map((l) => l.key)
    expect(keys.sort()).toEqual(['bah', 'bas', 'base_pay', 'fsa', 'idp', 'odp'])
  })

  it('pays half a month per cheque', () => {
    const base = ENTITLEMENTS.find((e) => e.key === 'base_pay')!
    const line = projectPaycheck('2026-08-15').lines.find((l) => l.key === 'base_pay')!
    expect(line.amount).toBe(base.monthlyAmount / 2)
  })
})

describe('CZTE', () => {
  it('is off before the zone and on after', () => {
    expect(projectPaycheck('2026-09-01').czte).toBe(false)
    expect(projectPaycheck('2026-10-01').czte).toBe(true)
  })

  it('zeroes federal income tax but never touches FICA', () => {
    const before = projectPaycheck('2026-09-01')
    const after = projectPaycheck('2026-10-01')

    expect(before.federalTax).toBeGreaterThan(0)
    expect(after.federalTax).toBe(0)

    // FICA is on base pay and keeps coming out either way.
    const expectedFica =
      Math.round((ENTITLEMENTS.find((e) => e.key === 'base_pay')!.monthlyAmount / 2) * TAX.ficaRate * 100) / 100
    expect(before.fica).toBe(expectedFica)
    expect(after.fica).toBe(expectedFica)
  })

  it('raises net without raising gross for the same entitlement set', () => {
    // Same entitlements either side of the boundary, so the only mover is tax.
    const only = ENTITLEMENTS.filter((e) => ['base_pay', 'bah', 'bas'].includes(e.key))
    const before = projectPaycheck('2026-09-01', only)
    const after = projectPaycheck('2026-10-01', only)

    expect(after.gross).toBe(before.gross)
    expect(after.net).toBeGreaterThan(before.net)
  })

  it('never taxes allowances, CZTE or not', () => {
    const p = projectPaycheck('2026-08-15')
    const allowances = p.lines.filter((l) => ['bah', 'bas'].includes(l.key))
    expect(allowances.every((l) => !l.taxable)).toBe(true)
    expect(p.taxableGross).toBe(p.lines.find((l) => l.key === 'base_pay')!.amount)
  })
})

describe('allocation', () => {
  const rent: Obligation = {
    key: 'rent',
    label: 'Rent',
    amountPerPaycheck: 1000,
    payDays: 'both',
    activeFrom: null,
    activeTo: null,
    priority: 10,
    kind: 'secured_recurring',
  }

  it('pays in strict priority order and reports the shortfall out loud', () => {
    const paycheck = projectPaycheck('2026-08-15')
    const big: Obligation = { ...rent, key: 'big', label: 'Big', amountPerPaycheck: 99_999, priority: 1 }
    const result = allocate(paycheck, [big, rent])

    expect(result.lines[0]?.key).toBe('big')
    expect(result.lines[0]?.allocated).toBe(paycheck.net)
    // The lower-priority item is not silently dropped — it is reported unpaid.
    expect(result.lines[1]?.key).toBe('rent')
    expect(result.lines[1]?.allocated).toBe(0)
    expect(result.lines[1]?.shortfall).toBe(1000)
    expect(result.remainder).toBe(0)
  })

  it('never allocates more than the payday actually has in hand', () => {
    // Not "more than the paycheck" — a payday can spend last payday's leftover too.
    // What it can never do is spend money that does not exist.
    for (const a of allocateAll(projectPaychecks('2026-08-01', '2027-06-01'), OBLIGATIONS)) {
      expect(a.totalAllocated).toBeLessThanOrEqual(a.paycheck.net + a.openingBuffer + 0.001)
      expect(a.remainder).toBeGreaterThanOrEqual(0)
    }
  })

  it('carries the leftover forward instead of dropping it on the floor', () => {
    const all = allocateAll(projectPaychecks('2026-08-01', '2027-06-01'), OBLIGATIONS)
    expect(all[0]?.openingBuffer).toBe(0)
    for (let i = 1; i < all.length; i++) {
      expect(all[i]!.openingBuffer).toBe(all[i - 1]!.remainder)
    }
  })

  /**
   * The 1st carries the mortgage and the truck; the 15th carries comparatively little.
   * Allocating each payday in isolation made the 1st look insolvent while the 15th
   * handed its surplus to the arrears gauge — a fake shortfall paid for with real money.
   */
  it('does not drain the gauge past the point where a later payday comes up short', () => {
    const all = allocateAll(projectPaychecks('2026-08-01', '2027-06-01'), OBLIGATIONS)
    for (const a of all) {
      const gauge = a.lines.find((l) => l.kind === 'arrears_catchup')
      if (!gauge || gauge.allocated === 0) continue
      // Anything the gauge took was genuinely spare: no committed line went unpaid here.
      const committedShort = a.lines
        .filter((l) => l.kind !== 'arrears_catchup')
        .reduce((s, l) => s + l.shortfall, 0)
      expect(committedShort).toBe(0)
    }
  })

  it('respects which payday an obligation falls on', () => {
    const firstOnly: Obligation = { ...rent, key: 'first_only', payDays: 'first' }
    expect(allocate(projectPaycheck('2026-09-01'), [firstOnly]).lines).toHaveLength(1)
    expect(allocate(projectPaycheck('2026-09-15'), [firstOnly]).lines).toHaveLength(0)
  })

  it('prorates a mid-period start, and only that period', () => {
    const nanny: Obligation = {
      ...rent,
      key: 'nanny',
      label: 'Nanny',
      amountPerPaycheck: 750,
      activeFrom: '2026-08-09',
      prorate: true,
    }

    // Period 08-01..08-15 is 15 days; the nanny runs 08-09..08-15, so 7 of them.
    const partial = allocate(projectPaycheck('2026-08-15'), [nanny]).lines[0]!
    expect(partial.requested).toBe(round2((750 * 7) / 15))
    expect(partial.requested).toBe(350)
    expect(partial.proratedFrom).toBe(750)

    // The next period is fully covered, so it charges in full and says nothing about proration.
    const full = allocate(projectPaycheck('2026-09-01'), [nanny]).lines[0]!
    expect(full.requested).toBe(750)
    expect(full.proratedFrom).toBeUndefined()
  })

  it('leaves un-prorated obligations at their flat amount regardless of period length', () => {
    // February's second half is 13 days, August's is 16. A flat obligation ignores that.
    const feb = allocate(projectPaycheck('2027-03-01'), [rent]).lines[0]!
    const aug = allocate(projectPaycheck('2026-09-01'), [rent]).lines[0]!
    expect(feb.requested).toBe(1000)
    expect(aug.requested).toBe(1000)
  })

  it('respects the active window', () => {
    const window: Obligation = { ...rent, key: 'w', activeFrom: '2026-10-01', activeTo: '2026-10-31' }
    expect(allocate(projectPaycheck('2026-09-15'), [window]).lines).toHaveLength(0)
    expect(allocate(projectPaycheck('2026-10-15'), [window]).lines).toHaveLength(1)
    expect(allocate(projectPaycheck('2026-11-13'), [window]).lines).toHaveLength(0)
  })
})

describe('the real plan', () => {
  // Re-based 2026-11-11. The August scenario these tests used to pin is in git history.
  const allocations = allocateAll(
    projectPaychecks(PLAN_START, TIMELINE.lastPayday),
    OBLIGATIONS,
    ONE_OFFS,
  )
  const summary = summarize(allocations)
  const cleared = balanceClearedOn(allocations, OBLIGATIONS)

  it('always pays the current mortgage in full — missing it is what creates arrears', () => {
    for (const a of allocations) {
      const line = a.lines.find((l) => l.key === 'mortgage_current')
      if (line) expect(line.shortfall).toBe(0)
    }
  })

  it('bills the car monthly, from the cheque that lands when Westlake drafts', () => {
    // $355 a MONTH, drafted around the 1st (statements: 1 Nov) — the 1st cheque, which
    // is also the larger of the two.
    for (const a of allocations) {
      const line = a.lines.find((l) => l.key === 'car_payoff')
      if (line) expect(a.paycheck.scheduledDate.slice(8, 10)).toBe('01')
    }
  })

  it('pays the car off to its balance and then stops billing', () => {
    expect(cleared.car_payoff?.paid).toBe(CAR_LOAN_BALANCE)
    // "Pay off car asap": the 15 Nov cheque sends ~$848 (December's Nth is skipped to
    // make room) and the 1 Dec scheduled payment takes the last couple of dollars.
    expect(cleared.car_payoff?.clearedOn).toBe('2026-11-13')
    const nov = allocations.find((a) => a.paycheck.scheduledDate === '2026-11-15')!
    expect(nov.lines.find((l) => l.key === 'car_payoff_now')!.allocated).toBe(799.21)

    const after = allocations.filter((a) => a.paycheck.payDate > '2026-11-13')
    expect(after.every((a) => !a.lines.some((l) => l.key === 'car_payoff'))).toBe(true)
  })

  /**
   * Your call, 2026-11-11: the catch-up ends in January. Whole payments — the servicer
   * counts missed payments, so two full ones beat the same money spread as partials.
   */
  it('finishes the mortgage catch-up with two whole payments, 15 Jan and 1 Mar', () => {
    // 2 Dec: the $700 car emergency leaves the 15 Dec cheque short of a whole payment, so
    // it is held (never a partial) and made whole on 1 Mar with the tax refund.
    expect(MORTGAGE_CATCHUP_LAST <= '2027-01-15').toBe(true)
    expect(cleared.mortgage_arrears?.clearedOn).toBe('2027-03-01')
    const catchups = allocations.flatMap((a) =>
      a.lines
        .filter((l) => (l.capGroup ?? l.key) === 'mortgage_arrears' && l.allocated > 0)
        .map((l) => ({ on: a.paycheck.scheduledDate, amount: l.allocated })),
    )
    expect(catchups).toEqual([
      { on: '2027-01-15', amount: MORTGAGE_PAYMENT },
      { on: '2027-03-01', amount: MORTGAGE_PAYMENT },
    ])
  })

  /**
   * At the first re-base, on the August household estimates, this plan was ~$4,090 short.
   * Reconciled against Monarch actuals and the $1,000-per-payday transfer home, every
   * bill is covered. If that ever stops being true the page must say so line by line.
   */
  it('covers every bill, the catch-up included — all but part of Christmas (the known gap)', () => {
    // Christmas on 15 Dec; on 1 Feb the over-budget subscriptions + NordVPN show their own gap.
    // The 15 Dec catch-up held whole (2 Dec) is late, not unpaid: it is paid on 1 Mar.
    const gaps = allocations.flatMap((a) => a.lines.filter((l) => l.shortfall > 0 && !l.heldWhole).map((l) => l.key))
    expect(gaps.every((k) => ['christmas', 'subscriptions', 'subscriptions_mid', 'nordvpn'].includes(k))).toBe(true)
    // Christmas ranks above the catch-up since 2 Dec (never the give): paid in full.
    expect(allocations.find((a) => a.paycheck.scheduledDate === '2026-12-15')!.lines.find((l) => l.key === 'christmas')!.shortfall).toBe(0)
  })

  it('asks for a second FULL mortgage payment on the 15th, and only until current', () => {
    for (const a of allocations) {
      const line = a.lines.find((l) => l.key === 'arrears_catchup_payment')
      if (!line) continue
      expect(a.paycheck.scheduledDate.endsWith('-15')).toBe(true)
      expect(line.capGroup).toBe('mortgage_arrears')
      expect(line.swept).toBeUndefined()
    }
    // Never more than the missed payments, however many paydays it takes.
    expect(cleared.mortgage_arrears!.paid).toBeLessThanOrEqual(MORTGAGE_ARREARS_BALANCE + 0.005)
  })

  /**
   * Regression. A card is attacked from two directions — the minimum you must pay and
   * whatever the sweep adds — and both reduce the same balance. `paidSoFar` only
   * advances between paydays, so within one payday both lines read the same stale
   * figure and together overshot the cap by $62.63. A balance cannot be overpaid.
   */
  it('never pays more than a shared balance actually holds', () => {
    for (const key of ['open_cards', 'closed_cards']) {
      const pool = cleared[key]
      if (!pool) continue
      expect(pool.paid).toBeLessThanOrEqual(pool.cap + 0.005)
    }
    // Avant is the case that broke this: a $250.02 past-due line and a $210/mo
    // instalment share one $4,928.97 balance, each capping itself at what IT may pay.
    // Reading the pool size off the first contributor reported $2,770 against $250.
    expect(cleared.avant?.cap).toBeCloseTo(4509, 2)
    expect(cleared.avant!.paid).toBeLessThanOrEqual(cleared.avant!.cap)
  })

  it('pays a card minimum as a bill and the sweep as acceleration, onto one balance', () => {
    // Both lines exist, both are unsecured debt, and only one of them is discretionary.
    // Run without the assumed emergencies: at plan they leave no slack for the sweep.
    const calm = allocateAll(
      projectPaychecks(PLAN_START, TIMELINE.lastPayday),
      OBLIGATIONS,
      ONE_OFFS.filter((o) => !o.drawsFrom),
    )
    const withBoth = calm.find(
      (a) =>
        a.lines.some((l) => l.key === 'card_minimums_open' && l.allocated > 0) &&
        a.lines.some((l) => l.key === 'debt_paydown_open' && l.allocated > 0),
    )
    expect(withBoth).toBeDefined()
    const min = withBoth!.lines.find((l) => l.key === 'card_minimums_open')!
    const sweep = withBoth!.lines.find((l) => l.key === 'debt_paydown_open')!
    expect(min.capGroup).toBe('open_cards')
    expect(sweep.capGroup).toBe('open_cards')
    // The minimum is a bill: it cannot be squeezed by the forward reserve.
    expect(min.swept).toBeUndefined()
    expect(sweep.swept).toBe(true)
  })

  it('reports no phantom shortfall below the bills', () => {
    expect(summary.targetShortfall).toBe(0)
    for (const a of allocations) {
      for (const l of a.lines.filter((x) => x.swept)) {
        expect(l.shortfall).toBe(0)
      }
    }
    // Every shortfall left is a genuine bill going unpaid, or a whole payment held and paid later.
    const held = allocations.reduce((t, a) => t + a.lines.filter((l) => l.heldWhole).reduce((u, l) => u + l.shortfall, 0), 0)
    expect(summary.totalShortfall).toBeCloseTo(summary.bindingShortfall + held, 2)
  })

  /**
   * Regression. The forward reserve once throttled only the gauge, leaving the savings
   * targets free to drain the buffer, so ranking the arrears above them changed nothing
   * at all — the plan looked like it was answering a question it was quietly ignoring.
   */
  it('lets the order between the waterfall lines actually decide who gets the slack', () => {
    const pays = projectPaychecks(PLAN_START, TIMELINE.lastPayday)
    // Demote the cash buffer below the open cards: the cards get the slack instead.
    const bufferLast = OBLIGATIONS.map((o) =>
      o.key === 'emergency_starter' ? { ...o, priority: 80 } : o,
    )
    const demoted = balanceClearedOn(allocateAll(pays, bufferLast, ONE_OFFS), bufferLast)

    // Both now clear the open cards before home (28 Nov: no planned emergency): demoting
    // the buffer clears them no later, and the buffer gets less.
    expect(demoted.open_cards!.clearedOn! <= cleared.open_cards!.clearedOn!).toBe(true)
    const starter = (run: ReturnType<typeof allocateAll>) =>
      run.reduce((t, a) => t + (a.lines.find((l) => l.key === 'emergency_starter')?.allocated ?? 0), 0)
    expect(starter(allocateAll(pays, bufferLast, ONE_OFFS))).toBeLessThan(starter(allocations))
  })

  it('measures the pot the waterfall competes for, excluding the waterfall itself', () => {
    const slack = steadyMonthlySlack(allocations)
    // Real, positive, and far smaller than the balances queued behind it.
    expect(slack).toBeGreaterThan(0)
    expect(slack).toBeLessThan(OBSERVED_NET_MONTHLY)
  })

  /**
   * Each line takes everything until its balance is cleared, then vanishes and hands the
   * whole flow to the next. The clearance dates are measurements, not targets: they fall
   * out of the plan and move whenever anything upstream does.
   */
  it('runs the waterfall one balance at a time, in the order chosen', () => {
    // Arrears are a scheduled bill now, so the waterfall runs beside them, in order:
    // car payoff, the student loan's past due, tolls, a $1,000 cash buffer, the open
    // cards, the boat, then the SDP while its window is open.
    // 2026-11-13: car on the 15 Nov cheque; the student loan is current by forbearance (no
    // cure payment); the mortgage extra on 15 Dec; the last ~$400 of tolls on 15 Jan.
    expect(cleared.car_payoff?.clearedOn).toBe('2026-11-13')
    expect(cleared.student_loan_past_due).toBeUndefined()
    // Caine & Weiner: 15 Feb, behind the second catch-up.
    expect(cleared.late_payments?.clearedOn).toBe('2027-02-15')
    // The starter buffer gets ~$400+ (phone pass, then the MAcc course). Since the $75/mo international pass (18 Nov)
    // it no longer reaches the full $1,000 before homecoming.
    expect(
      allocations.reduce((t, a) => t + (a.lines.find((l) => l.key === 'emergency_starter')?.allocated ?? 0), 0),
    ).toBeGreaterThanOrEqual(50)
    // The BACKSTOP case — student loan cured from cash, no deferment — after Christmas,
    // two emergencies and insurance: the open cards are reached but not cleared before
    // homecoming, and nothing is left for the boat or the SDP. The deferment move is what
    // changes this; see briefing.test.ts.
    // With the mortgage one payment behind rather than two, the open cards now clear
    // before homecoming even on this backstop path.
    // Since 2026-11-13 (nanny $2,400/mo, Nth untouchable) the open cards are reached
    // but not cleared before homecoming at plan — only their minimums plus a little.
    // 28 Nov: no planned June emergency, and your half of the 2026 tax refund (a guess,
    // ~$1,125 late Feb): the open cards clear mid-May, before home.
    expect(cleared.open_cards?.clearedOn).toBe('2027-05-14')
    // The rest of the reserve and the closed balances wait until you are home — the SDP
    // payout funds them then. Closed-card minimums are still paid as bills throughout.
    expect(cleared.closed_cards?.clearedOn).toBe(null)
    expect(cleared.closed_cards!.paid).toBeGreaterThan(0)
  })

  it('pays a full mortgage payment as a bill on every 1st', () => {
    for (const a of allocations.filter((x) => x.paycheck.scheduledDate.endsWith('-01'))) {
      const line = a.lines.find((l) => l.key === 'mortgage_current')!
      expect(line.allocated).toBe(MORTGAGE_PAYMENT)
      expect(line.shortfall).toBe(0)
    }
  })

  it('counts the one-off payment against the arrears balance, not on top of it', () => {
    const paid = allocations.reduce(
      (t, a) =>
        t +
        a.lines
          .filter((l) => (l.capGroup ?? l.key) === 'mortgage_arrears')
          .reduce((u, l) => u + l.allocated, 0),
      0,
    )
    expect(paid).toBeCloseTo(MORTGAGE_ARREARS_BALANCE, 2)
    expect(cleared.mortgage_arrears?.paid).toBeCloseTo(MORTGAGE_ARREARS_BALANCE, 2)
  })

  it('never lets the waterfall cost a scheduled catch-up payment', () => {
    for (const a of allocations) {
      // Held whole (never partial) when it cannot be paid whole — not cut by the waterfall.
      const line = a.lines.find((l) => l.key === 'arrears_catchup_payment')
      if (line && line.shortfall > 0) expect(line.heldWhole && line.allocated === 0).toBe(true)
      if (line && line.shortfall > 0) expect(a.lines.filter((l) => l.swept || l.target).every((l) => l.allocated === 0)).toBe(true)
    }
  })

  it('never lets a waterfall line start before the one above it has cleared', () => {
    // Line key -> the balance pool it draws down. They differ wherever a minimum
    // payment and a sweep share one balance.
    const ORDER: { line: string; pool: string }[] = [
      { line: 'mortgage_arrears', pool: 'mortgage_arrears' },
      { line: 'debt_paydown_open', pool: 'open_cards' },
      { line: 'sdp', pool: 'sdp' },
      { line: 'emergency_fund', pool: 'emergency_fund' },
      { line: 'debt_paydown_closed', pool: 'closed_cards' },
    ]
    for (let i = 1; i < ORDER.length; i++) {
      const above = cleared[ORDER[i - 1]!.pool]
      for (const a of allocations) {
        const line = a.lines.find((l) => l.key === ORDER[i]!.line)
        if (!line || line.allocated === 0) continue
        // A line whose window has closed (the SDP, once you leave theatre) cannot be
        // filled any more, so the next one may take the slack.
        const aboveDef = OBLIGATIONS.find((o) => o.key === ORDER[i - 1]!.line)
        if (aboveDef?.activeTo && a.paycheck.periodEnd > aboveDef.activeTo) continue
        // Something reached line i on this payday, so line i-1 must be settled.
        expect(above!.paid).toBeGreaterThanOrEqual(above!.cap - 0.005)
      }
    }
  })

  it('cuts strictly from the bottom of the priority order', () => {
    // A whole payment held back (heldWhole) is not a cut; it leaves the money in checking.
    for (const a of allocations.filter((x) => x.lines.some((l) => l.shortfall > 0 && !l.heldWhole))) {
      const ls = a.lines.filter((l) => !l.heldWhole)
      const lastPaidInFull = ls.findLastIndex((l) => l.shortfall === 0)
      const firstShorted = ls.findIndex((l) => l.shortfall > 0)
      expect(lastPaidInFull).toBeLessThan(firstShorted)
    }
  })

  it('never shorts the house, the truck, or childcare', () => {
    for (const a of allocations) {
      for (const line of a.lines.filter((l) =>
        ['mortgage_current', 'car_payoff', 'childcare'].includes(l.key),
      )) {
        expect(line.shortfall).toBe(0)
      }
    }
  })

  it('starts the debt paydown and emergency fund with the deployment pay', () => {
    const early = allocations.find((a) => a.paycheck.scheduledDate === PLAN_START)!
    expect(early.lines.map((l) => l.key)).not.toContain('debt_paydown')
    expect(TIMELINE.czteStart).toBe('2026-09-04')
  })
})

describe('deductions', () => {
  it('keeps the meal collection on file but does not take it', () => {
    // Your actual take-home only reconciles without it. Switched off, not deleted, until
    // an LES settles it — see rates.ts.
    const during = projectPaycheck('2026-10-01')
    expect(during.deductions.map((d) => d.key)).toEqual(['sglv', 'tsp'])
  })

  it('takes 5% of base pay for TSP, the rate that earns the full match', () => {
    const p = projectPaycheck('2026-12-01')
    const base = ENTITLEMENTS.find((e) => e.key === 'base_pay')!.monthlyAmount
    const tsp = p.deductions.find((d) => d.key === 'tsp')!
    expect(tsp.amount).toBeCloseTo((base * 0.05) / 2, 1)
  })

  /**
   * Declared vs demonstrated (D1): the model is checked against what actually lands,
   * not forced to it. A drift beyond 2% means a rate or a deduction is wrong.
   */
  it('nets within 2% of the take-home you actually receive', () => {
    const modelled = projectPaycheck('2026-12-01').net + projectPaycheck('2026-12-15').net
    expect(Math.abs(modelled - OBSERVED_NET_MONTHLY) / OBSERVED_NET_MONTHLY).toBeLessThan(0.02)
  })

  it('keeps BAS in gross rather than netting it away', () => {
    // It is still an entitlement on the LES; it is simply collected. Removing it from
    // gross would understate gross and corrupt the taxable-pay arithmetic.
    const during = projectPaycheck('2026-10-01')
    expect(during.lines.map((l) => l.key)).toContain('bas')
    expect(during.gross).toBeGreaterThan(during.net)
  })

  it('subtracts deductions from net, alongside tax', () => {
    const p = projectPaycheck('2026-10-01')
    expect(p.net).toBeCloseTo(
      p.gross - p.federalTax - p.fica - p.deductionsTotal + p.splitAdjustment,
      2,
    )
  })

  it('takes SGLI in every paycheck, deployed or not', () => {
    // Unlike the meal collection, this never switches off.
    for (const p of projectPaychecks('2026-08-15', TIMELINE.lastPayday)) {
      expect(p.deductions.some((d) => d.key === 'sglv')).toBe(true)
    }
  })

  it('leaves taxable gross untouched — a collection is not a tax break', () => {
    const p = projectPaycheck('2026-10-01')
    expect(p.taxableGross).toBe(
      p.lines.filter((l) => l.taxable).reduce((s, l) => s + l.amount, 0),
    )
  })
})

describe('Expedition liability insurance', () => {
  const all = allocateAll(projectPaychecks(PLAN_START, TIMELINE.lastPayday), OBLIGATIONS, ONE_OFFS)
  it('starts the month after the car is paid off, never alongside the loan', () => {
    const paidOff = balanceClearedOn(all, OBLIGATIONS).car_payoff!.clearedOn!
    for (const a of all) {
      const ins = a.lines.find((l) => l.key === 'auto_liability')
      if (ins) {
        expect(a.paycheck.scheduledDate > paidOff).toBe(true)
        expect(ins.shortfall).toBe(0)
      }
    }
    expect(all.some((a) => a.lines.some((l) => l.key === 'auto_liability'))).toBe(true)
  })
})

describe('clearance-first order (2026-11-12 rewrite)', () => {
  const all = allocateAll(projectPaychecks(PLAN_START, TIMELINE.lastPayday), OBLIGATIONS, ONE_OFFS)
  const c = balanceClearedOn(all, OBLIGATIONS)
  it('needs no cash to make the federal loan current — forbearance did it — and pays nothing until Feb', () => {
    expect(c.student_loan_past_due).toBeUndefined()
    for (const a of all.filter((x) => x.paycheck.scheduledDate < '2027-02-01')) {
      expect(a.lines.some((l) => l.key.startsWith('student_loan'))).toBe(false)
    }
  })
  it('pays the car off, and the Caine & Weiner collection right after the catch-up', () => {
    expect(c.car_payoff!.clearedOn! <= '2026-11-15').toBe(true)
    expect(c.late_payments!.clearedOn! <= '2027-02-15').toBe(true)
  })
  it('brings the mortgage current on 1 Mar with every bill paid, and Nth is never skipped', () => {
    // 15 Jan until the $700 car emergency (2 Dec); the 15 Dec catch-up is held whole to 1 Mar.
    expect(c.mortgage_arrears!.clearedOn).toBe('2027-03-01')
    const firsts = all.filter((a) => a.paycheck.scheduledDate.endsWith('-01'))
    for (const a of firsts) expect(a.lines.some((l) => l.key === 'nth_investments' && l.shortfall === 0)).toBe(true)
    expect(all.every((a) => a.lines.filter((l) => !l.swept && !l.target && l.kind !== 'arrears_catchup' && !l.heldWhole && !['christmas', 'subscriptions', 'subscriptions_mid', 'nordvpn'].includes(l.key)).every((l) => l.shortfall === 0))).toBe(true)
  })
})
