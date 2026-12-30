import { useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { GlassTabs } from '@/components/liquid-glass/glass-tabs'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import './tracker.css'

// The tracker replaces whole sections with HTML. Each host owns just its control
// and releases React listeners and glass views when the section disappears.
class Control extends HTMLElement {
  private root?: Root

  paint(node: ReactNode) {
    const root = this.root ??= createRoot(this)
    // Legacy forms bind onclick and focus fields immediately after insertion.
    flushSync(() => root.render(node))
  }

  disconnectedCallback() {
    this.root?.unmount()
    this.root = undefined
  }
}

// Move the existing text, SVG and counters once. The tracker can still update
// these nodes, without replacing the glass layer or parsing user input again.
function Label({ source }: { source: HTMLButtonElement }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    ref.current!.replaceChildren(...source.childNodes)
  }, [source])
  return <span ref={ref} className="action-label" />
}

function Action({ source }: { source: HTMLButtonElement }) {
  const classes = source.classList
  const { a, n } = source.dataset
  const icon = classes.contains('ic') || classes.contains('fxx') || source.matches('[data-n]:not([data-a])')
  const primary = source.matches('.pri,.save,.fxbtn,#fxb,.tsu,.on')
  const full = source.matches('.save,.fxbtn,.cat,.debt-option,.up-total,.al')
  const large = source.matches('.save,#fxb,.cat,.fxbtn,.al')
  const compact = icon || source.matches('[data-p],.tsu,.lnk') || !!source.closest('.top,.ta,.cal,.act,.wa,.ur')
  const attrs = Object.fromEntries([...source.attributes]
    .filter(({name}) => /^(id|title|data-.*|aria-.*)$/.test(name))
    .map(({name, value}) => [name, value]))
  if (icon) {
    attrs['aria-label'] ??= source.title || (a === 'cfgmv' ? (n === '-1' ? 'Выше' : 'Ниже')
      : n ? (n === '-1' ? 'Назад' : 'Вперёд') : classes.contains('fxx') ? 'Удалить' : 'Закрыть')
  }
  if (source.matches('.cat,.debt-option')) attrs['aria-pressed'] = String(primary)
  const label = <Label source={source} />
  return (
    <GlassButton {...attrs} disabled={source.disabled} material="tinted"
      size={large ? 'lg' : compact ? 'sm' : 'md'}
      className={[
        'action',
        primary ? 'bg-[#b6e635] text-neutral-950' : 'bg-[var(--in)] text-[var(--ink)]',
        icon ? 'w-8 !px-0' : compact ? '!px-3' : '!px-4',
        full ? 'w-full' : '',
        source.id === 'fxb' ? 'w-12 !px-0 !text-xl' : '',
        classes.contains('fld') ? 'fld rounded-xl' : '',
        classes.contains('debt-choice') ? 'debt-choice' : '',
        classes.contains('cat') ? 'category rounded-2xl' : '',
        classes.contains('al') ? 'alert-row rounded-xl' : '',
        classes.contains('up-total') ? 'accruals rounded-xl' : '',
      ].join(' ')}
      style={{margin: source.style.margin, display: source.style.display === 'none' ? 'none' : undefined}}
      icon={icon ? label : undefined}>
      {icon ? null : label}
    </GlassButton>
  )
}

class ActionHost extends Control {
  connectedCallback() {
    const source = this.querySelector('button')
    if (source && !source.hasAttribute('data-glass-host')) this.paint(<Action source={source} />)
  }
}
customElements.define('tracker-action', ActionHost)
customElements.define('tracker-control', Control)

const mobile = matchMedia('(max-width: 900px)')
function subscribe(update: () => void) {
  mobile.addEventListener('change', update)
  return () => mobile.removeEventListener('change', update)
}

type Option = [value: string, label: string, path?: string, count?: string | number]
type TabsProps = {
  label: string
  options: Option[]
  value: string
  select: (value: string) => void
  navigation?: boolean
}

function Tabs({ label, options, value, select, navigation }: TabsProps) {
  const narrow = useSyncExternalStore(subscribe, () => mobile.matches)
  const vertical = navigation && !narrow
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const row = ref.current!
    const active = row.querySelector('[aria-checked=true]')
    if (!active || vertical) return
    const box = row.getBoundingClientRect(), selected = active.getBoundingClientRect()
    if (selected.left < box.left) row.scrollLeft += selected.left - box.left - 8
    if (selected.right > box.right) row.scrollLeft += selected.right - box.right + 8
  }, [value, vertical])
  return <div ref={ref} className="tab-scroll">
    <GlassTabs aria-label={label} value={value} onValueChange={select}
      size={narrow ? 'sm' : 'md'} orientation={vertical ? 'vertical' : 'horizontal'}
      className={vertical ? 'w-full' : '!touch-auto'}
      highlightClassName="bg-[#b6e635] dark:bg-[#40551a]"
      options={options.map(([value, name, path, count]) => ({
        value,
        icon: path && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
          strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>,
        label: <>{name}{count !== undefined && count !== '' && <small>{count}</small>}</>,
      }))} />
  </div>
}

export function tabs(host: Control, props: TabsProps | null) {
  host.paint(props && <Tabs {...props} />)
}

export function toggle(button: HTMLButtonElement, label: string, checked: boolean, change: (on: boolean) => void) {
  const host = document.createElement('tracker-control') as Control
  button.replaceWith(host)
  const update = (on: boolean) => host.paint(
    <Switch label={label} color="#a9d92d" checked={on} onChange={next => { change(next); update(next) }} size="sm" labelSide="left" />
  )
  update(checked)
  return update
}
