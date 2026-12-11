/*
 * Anti-flash du thème : script classique, bloquant, chargé dans le <head> avant le CSS.
 * Clé localStorage « dwm.theme » : « auto » (défaut), « light » (clair) ou « dark » (sombre).
 * Pose sur <html> : data-theme="light|dark" (thème appliqué) et data-theme-choice="auto|light|dark".
 */
(function () {
  var KEY = 'dwm.theme'
  var root = document.documentElement
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null

  function valid(c) {
    return c === 'auto' || c === 'light' || c === 'dark'
  }
  function read() {
    try {
      var c = localStorage.getItem(KEY)
      return valid(c) ? c : 'auto'
    } catch (e) {
      return 'auto'
    }
  }
  function apply(choice) {
    var theme = choice === 'auto' ? (mq && mq.matches ? 'dark' : 'light') : choice
    root.setAttribute('data-theme', theme)
    root.setAttribute('data-theme-choice', choice)
  }
  function set(choice) {
    if (!valid(choice)) choice = 'auto'
    try {
      if (choice === 'auto') localStorage.removeItem(KEY)
      else localStorage.setItem(KEY, choice)
    } catch (e) {}
    apply(choice)
  }

  apply(read())

  // Mode automatique : suit le thème du système, en direct.
  if (mq) {
    var onChange = function () {
      if (root.getAttribute('data-theme-choice') === 'auto') apply('auto')
    }
    if (mq.addEventListener) mq.addEventListener('change', onChange)
    else if (mq.addListener) mq.addListener(onChange)
  }

  window.dwmTheme = { key: KEY, get: read, set: set }
})()
