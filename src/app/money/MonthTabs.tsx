'use client'

import { useEffect, useRef, useState } from 'react'

/**
 * Phones: a month's paychecks one at a time. The 1st and the 15th sit in a sideways swipe
 * (CSS scroll-snap, see .paymonth in globals.css); these tabs jump between them, and
 * "Month" flips the month's own one-month toggle to show the two summed. Wider screens
 * keep the side-by-side cards and the checkbox; the tabs are hidden there.
 */
export function MonthTabs({ hasSecond, initial }: { hasSecond: boolean; initial: 0 | 1 }) {
  const ref = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState<0 | 1 | 2>(initial)
  const [adv, setAdv] = useState(false)
  const showAdv = (on: boolean) => {
    setAdv(on)
    month()?.classList.toggle('show-adv', on)
  }

  const month = () => ref.current?.closest('.paymonth') as HTMLElement | null
  const toggle = () => month()?.querySelector<HTMLInputElement>('.paymonth-toggle input') ?? null
  /** The swipe row the reader can see (the Sam / Sommer / Combined switch hides the others). */
  const row = () =>
    [...(month()?.querySelectorAll<HTMLElement>('.who-block .pgrid.split') ?? [])].find((el) => el.offsetParent !== null) ?? null

  const go = (t: 0 | 1 | 2, smooth = true) => {
    setTab(t)
    const cb = toggle()
    if (cb && cb.checked !== (t === 2)) cb.checked = t === 2
    if (t === 2) return
    const r = row()
    const card = r?.children[t] as HTMLElement | undefined
    if (r && card) r.scrollTo({ left: card.offsetLeft - r.offsetLeft - 12, behavior: smooth ? 'smooth' : 'auto' })
  }

  useEffect(() => {
    if (initial === 1) requestAnimationFrame(() => go(1, false))
    // Swiping updates the tab.
    const rows = [...(month()?.querySelectorAll<HTMLElement>('.who-block .pgrid.split') ?? [])]
    const onScroll = (e: Event) => {
      const r = e.currentTarget as HTMLElement
      const t = r.scrollLeft > r.clientWidth / 2 ? 1 : 0
      setTab((cur) => (cur === 2 ? cur : t))
    }
    rows.forEach((r) => r.addEventListener('scroll', onScroll, { passive: true }))
    return () => rows.forEach((r) => r.removeEventListener('scroll', onScroll))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const tabs: { t: 0 | 1 | 2; label: string }[] = hasSecond
    ? [
        { t: 0, label: '1st' },
        { t: 1, label: '15th' },
        { t: 2, label: 'Month' },
      ]
    : []
  if (!tabs.length) return null
  return (
    <div className="seg month-tabs" role="tablist" aria-label="Paycheck" ref={ref}>
      {tabs.map((x) => (
        <button key={x.t} role="tab" aria-selected={tab === x.t} className={tab === x.t ? 'on' : ''} onClick={() => go(x.t)}>
          {x.label}
        </button>
      ))}
      {tab === 2 && (
        <button className={`adv-btn ${adv ? 'on' : ''}`} aria-pressed={adv} onClick={() => showAdv(!adv)} title="Advisor benchmarks under each line">
          Advisors
        </button>
      )}
    </div>
  )
}
