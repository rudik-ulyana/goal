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

const toolbarPaths: Record<string, string> = {
  quickopen: 'M20 8H5a2 2 0 0 1 0-4h12v4M3 6v12a2 2 0 0 0 2 2h15V8m-8 3v6m-3-3h6',
  syncset: 'M20 4v6h-6M4 20v-6h6M4.6 9a8 8 0 0 1 14.8-1L20 10M4 14l.6 2a8 8 0 0 0 14.8-1',
  pushset: 'M18 9a6 6 0 0 0-12 0c0 5-3 6-3 8h18c0-2-3-3-3-8M10 20a2.4 2.4 0 0 0 4 0',
  exp: 'M12 15V3m-5 5 5-5 5 5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5',
  imp: 'M12 3v12m-5-5 5 5 5-5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5',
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
  const path = a && toolbarPaths[a]
  if (path) {
    attrs['aria-label'] = source.textContent!.replace(/^＋ /, '')
    attrs.title ??= attrs['aria-label']
  }
  const label = <Label source={source} />
  return (
    <GlassButton {...attrs} disabled={source.disabled} material="tinted"
      size={large ? 'lg' : compact ? 'sm' : 'md'}
      className={[
        'action',
        path ? 'toolbar-action' : '',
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
      {path && <svg className="toolbar-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={path} />
      </svg>}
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
  // GlassLens normally converts a drag into a click on the nearest option.
  // Leave native scrolling and taps to the browser on the mobile section strip.
  const gesture = useRef({ x: 0, y: 0, moved: false })
  const tapOnly = navigation && narrow
  return <div ref={ref} className="tab-scroll"
    onPointerDownCapture={tapOnly ? event => {
      event.stopPropagation()
      gesture.current = { x: event.clientX, y: event.clientY, moved: false }
    } : undefined}
    onPointerMoveCapture={tapOnly ? event => {
      const start = gesture.current
      if (event.buttons && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 7) start.moved = true
    } : undefined}
    onPointerCancelCapture={tapOnly ? () => { gesture.current.moved = true } : undefined}
    onClickCapture={tapOnly ? event => {
      if (event.detail && gesture.current.moved) {
        event.preventDefault()
        event.stopPropagation()
      }
    } : undefined}>
    <GlassTabs aria-label={label} value={value} onValueChange={select}
      size={vertical ? 'lg' : narrow ? 'sm' : 'md'} orientation={vertical ? 'vertical' : 'horizontal'}
      className={vertical ? 'w-full' : navigation ? '!touch-pan-x' : '!touch-auto'}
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
