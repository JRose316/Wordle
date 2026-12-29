import React from 'react'
import ReactDOM from 'react-dom/client'

// index.html decides which version this visit gets (see the note there).
const isNew = window.__WHORDLE_NEW__
function show({ default: App }) {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  )
}

// Keep these as two separate imports. Joined into one ?: expression, the build drops the new app's styles.
const loadNew = () => import('./App.jsx')
const loadOld = () => import('./legacy/LegacyApp.jsx')

// Right after an update, a phone can hold the old page while its files are already gone. Without this the
// screen stays blank. Reload to get the new page (at most once a minute), and otherwise offer a button.
const start = load => load().then(show).catch(() => {
  let last = 0
  try { last = +sessionStorage.getItem('whordle-reload') || 0; sessionStorage.setItem('whordle-reload', Date.now()) } catch { last = Date.now() }
  if (Date.now() - last > 60000) return window.location.reload()
  document.getElementById('root').innerHTML = '<p style="font:700 18px/1.4 sans-serif;text-align:center;padding:30vh 24px 0;color:' + (document.documentElement.dataset.theme === 'dark' ? '#fff' : '#000') + '">Whordle didn’t load.<br><button style="font:inherit;margin-top:16px;padding:12px 20px" onclick="location.reload()">Try again</button></p>'
})
start(isNew ? loadNew : loadOld)

// Someone who leaves the old version open over New Year gets the new one next time they look at it.
if (!isNew) {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() >= new Date(2027, 0, 1).getTime()) window.location.reload()
  })
}
