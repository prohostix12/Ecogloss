import { api } from './api.js'

const GOOD = 50 // metres: no need to keep refining
const SETTLE = 4000 // ms to wait for a better fix after the first one, which is often rough

// Watch the position until it is good enough, and settle for the best one seen
const watch = (options) => new Promise((resolve, reject) => {
  const geo = navigator.geolocation
  let best, timer, id
  const stop = () => { geo.clearWatch(id); clearTimeout(timer) }
  const finish = () => { stop(); resolve(best) }
  id = geo.watchPosition(({ coords }) => {
    if (!best || coords.accuracy < best.accuracy) best = coords
    if (best.accuracy <= GOOD) finish()
    else timer ??= setTimeout(finish, SETTLE)
  }, (e) => { if (!best) { stop(); reject(e) } }, options)
})

// The browser reports "refused" both when this site is blocked and when the whole device has location switched off.
// Only the first is remembered as a decision about the site, so that tells them apart.
async function refusedMessage() {
  const site = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null)
  if (site?.state === 'denied') return 'Location is blocked for this site. Allow it from the icon beside the web address, then try again, or type your address.'
  const ua = navigator.userAgent
  const where = /Windows/.test(ua) ? 'Windows Settings > Privacy & security > Location (also turn on "Let desktop apps access your location")'
    : /iPhone|iPad/.test(ua) ? 'Settings > Privacy & Security > Location Services'
    : /Android/.test(ua) ? "your phone's quick settings"
    : /Mac/.test(ua) ? 'System Settings > Privacy & Security > Location Services' : "your device's settings"
  return `Location is turned off on your device, or wasn't allowed. Turn it on in ${where}, then try again and choose Allow. You can also type your address.`
}

async function position() {
  if (!window.isSecureContext || !navigator.geolocation) throw new Error("Your browser can't share your location here. Please type your address.")
  try {
    return await watch({ enableHighAccuracy: true, timeout: 12000, maximumAge: 0 })
  } catch (e) {
    if (e.code !== 1) {
      try { return await watch({ enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }) } catch (again) { e = again }
    }
    throw new Error(e.code === 1
      ? await refusedMessage()
      : "We couldn't find your location. Check that location is turned on for your device, or type your address.")
  }
}

/** Where the device is: { lat, lng, accuracy } (accuracy in metres; laptops are often a few hundred metres out) */
export async function locate() {
  const { latitude: lat, longitude: lng, accuracy } = await position()
  return { lat, lng, accuracy }
}

/**
 * The address at a point, as delivery fields: { area, city, state, postal_code, source }. Any of them can be empty.
 * The checkout asks for the point the customer has placed the map pin on, so every field can be trusted.
 */
export const addressAt = (lat, lng) => api('/orders/locate/', { method: 'POST', auth: false, body: { lat, lng } })
