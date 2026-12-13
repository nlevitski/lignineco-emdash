import { anchor } from './anchors'

function restoreSection() {
  const key = location.hash.slice(1)
  if (!key || location.pathname !== '/') return
  const id = anchor(key, document.documentElement.lang === 'pl' ? 'pl' : 'en')
  if (id === key) return
  const section = document.getElementById(id)
  if (!section) return
  history.replaceState(history.state, '', location.pathname + location.search + '#' + id)
  section.scrollIntoView({ behavior: 'instant' })
}
window.addEventListener('hashchange', restoreSection)
restoreSection()

const byId = (id: string) => document.getElementById(id)!
const nav = byId('menu'),
  burger = byId('burger'),
  language = byId('language'),
  locales = byId('locales'),
  up = byId('up')
const langButton = language.querySelector('button')!
const mobile = matchMedia('(max-width:960px)')
function menu(open: boolean) {
  nav.classList.toggle(nav.dataset.open!, open)
  nav.setAttribute('aria-hidden', String(mobile.matches && !open))
  burger.setAttribute('aria-expanded', String(open))
  document.body.classList.toggle('no-scroll', open)
}
function languages(open: boolean) {
  langButton.setAttribute('aria-expanded', String(open))
  locales.classList.toggle(locales.dataset.open!, open)
  locales.toggleAttribute('data-expanded', open)
}
menu(false)
burger.onclick = () => menu(burger.getAttribute('aria-expanded') !== 'true')
langButton.onclick = () => languages(!locales.hasAttribute('data-expanded'))
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    languages(false)
    menu(false)
  }
})
document.addEventListener('click', (e) => {
  if (!(e.target instanceof Element)) return
  if (!language.contains(e.target)) languages(false)
  if (e.target.closest('#menu a')) menu(false)
})
let previous = scrollY
function scroll() {
  up.hidden = scrollY <= innerHeight
  const fixed =
    !mobile.matches &&
    scrollY > 174 &&
    (scrollY === previous
      ? nav.hasAttribute('data-fixed')
      : scrollY < previous && (scrollY > innerHeight * 2 || nav.hasAttribute('data-fixed')))
  nav.classList.toggle(nav.dataset.sticky!, fixed)
  nav.toggleAttribute('data-fixed', fixed)
  byId('spacer').hidden = !fixed
  previous = scrollY
}
mobile.addEventListener('change', () => {
  menu(false)
  scroll()
})
window.addEventListener('scroll', scroll, { passive: true })
scroll()
up.onclick = () => window.scrollTo({ top: 0 })
const lazy = new IntersectionObserver(
  (entries) => {
    for (const entry of entries)
      if (entry.isIntersecting) {
        entry.target.setAttribute('data-ready', '')
        lazy.unobserve(entry.target)
      }
  },
  { rootMargin: '400px' },
)
document.querySelectorAll('.section-bg,#feedback-section').forEach((el) => lazy.observe(el))
const layer = document.querySelector<HTMLElement>('[data-hero-video]')
if (layer) {
  const video = layer.querySelector('video')!,
    button = layer.querySelector('button')!
  const media = matchMedia(video.querySelector('source')!.media)
  let paused = false,
    visible = false
  function sync() {
    if (!visible || !media.matches || paused || document.hidden) {
      video.pause()
      return
    }
    if (!video.currentSrc) video.load()
    video.play().catch(() => {})
  }
  function state() {
    const active = !video.paused
    button.textContent = button.dataset[active ? 'pause' : 'play']!
    button.ariaLabel = button.dataset[active ? 'pauseLabel' : 'playLabel']!
  }
  video.muted = true
  video.onplaying = () => {
    layer.toggleAttribute('data-hero-video-visible', true)
    button.hidden = false
    state()
  }
  video.onpause = state
  video.onerror = () => {
    layer.removeAttribute('data-hero-video-visible')
    button.hidden = true
  }
  button.onclick = () => {
    paused = !video.paused
    sync()
  }
  media.addEventListener('change', sync)
  document.addEventListener('visibilitychange', sync)
  new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting
    sync()
  }).observe(video)
  if (!video.paused && video.readyState >= 2) video.dispatchEvent(new Event('playing'))
}
const form = byId('feedback-form') as HTMLFormElement
const t = JSON.parse(form.dataset.messages!)
form.onsubmit = async (e) => {
  e.preventDefault()
  const submit = form.querySelector('button')!,
    alert = form.querySelector('[role=alert]')!
  if (submit.disabled) return
  submit.disabled = true
  alert.textContent = ''
  form.querySelectorAll('[aria-live]').forEach((p) => (p.textContent = ''))
  try {
    const response = await fetch(form.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    })
    if (response.ok) {
      form.hidden = true
      byId('sent').hidden = false
      return
    }
    if (response.status === 400) {
      const { errors } = await response.json()
      for (const [field, code] of Object.entries(errors))
        byId(field + '-error').textContent = t.form[field].errors[String(code)]
      alert.textContent = t.statuses.validationError
    } else alert.textContent = t.statuses.sendingNotificationError
  } catch {
    alert.textContent = t.statuses.networkError
  } finally {
    submit.disabled = false
  }
}
