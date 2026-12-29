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

// If the app's files are gone because of an update, index.html reloads the page or offers a button.
const start = load => load().then(show).catch(() => window.__whordleStuck())
start(isNew ? loadNew : loadOld)

// Someone who leaves the old version open over New Year gets the new one next time they look at it.
if (!isNew) {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() >= new Date(2027, 0, 1).getTime()) window.location.reload()
  })
}
