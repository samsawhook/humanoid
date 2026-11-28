import { describe, expect, it } from 'vitest'
import { runPlan } from '@/core/money/briefing'
import { OBLIGATIONS, ONE_OFFS } from '@/core/money/obligations'
import { setAsideFor } from '@/core/money/setAside'

describe('set aside: what each paycheck holds in checking, and for what', () => {
  const al = runPlan().allocations
  const at = (d: string) => setAsideFor(al, al.findIndex((a) => a.paycheck.scheduledDate === d), OBLIGATIONS, ONE_OFFS)

  it('names only bills after the paycheck, up to the one it has to last to', () => {
    al.forEach((a, i) => {
      const s = setAsideFor(al, i, OBLIGATIONS, ONE_OFFS)
      if (s.spare || !s.until) return
      for (const x of s.items) if (x.date) expect(x.date > a.paycheck.scheduledDate && x.date <= s.until).toBe(true)
    })
    // 1 Dec holds for the 15 Dec catch-up and Christmas.
    expect(at('2026-12-01').items.map((x) => x.label).join(' ')).toMatch(/Mortgage catch-up/)
    void at
  })

  it('the amount is always the paycheck’s own leftover', () => {
    al.forEach((a, i) => expect(setAsideFor(al, i, OBLIGATIONS, ONE_OFFS).amount).toBeCloseTo(Math.max(0, a.remainder), 2))
  })
})
