// Formatos únicos de presentación (enunciado Avance 2, 4.3). Toda pantalla usa estas funciones:
// fechas dd/mm/aaaa, montos en colones con separador de miles y unidades visibles.
// Solo dan formato: los cálculos (costos, porcentajes, días) los hace la API.

const SIN_DATO = '—'

const numero = new Intl.NumberFormat('es-CR', { maximumFractionDigits: 0 })
const unDecimal = new Intl.NumberFormat('es-CR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const colones = new Intl.NumberFormat('es-CR', { style: 'currency', currency: 'CRC', maximumFractionDigits: 0 })
const dosDigitos = (n) => String(n).padStart(2, '0')

const vacio = (valor) => valor === null || valor === undefined || valor === ''

// La API manda las fechas en ISO sin zona ("2026-11-16T08:00:00"): se leen como hora local de Costa Rica
function aFecha(valor) {
  const fecha = valor instanceof Date ? valor : new Date(valor)
  return Number.isNaN(fecha.getTime()) ? null : fecha
}

// 16/11/2026
export function formatFecha(valor) {
  const f = !vacio(valor) && aFecha(valor)
  if (!f) return SIN_DATO
  return `${dosDigitos(f.getDate())}/${dosDigitos(f.getMonth() + 1)}/${f.getFullYear()}`
}

// 16/11, para espacios angostos donde el año se sobreentiende (pasos ya recorridos de la ruta)
export function formatFechaCorta(valor) {
  const f = !vacio(valor) && aFecha(valor)
  if (!f) return SIN_DATO
  return `${dosDigitos(f.getDate())}/${dosDigitos(f.getMonth() + 1)}`
}

// Tiempo transcurrido desde una fecha, en años cumplidos: "3 años", "1 año", "Menos de 1 año"
// (antigüedad de una certificación, enunciado Avance 2, 5.2)
export function formatAntiguedad(valor, hoy = new Date()) {
  const f = !vacio(valor) && aFecha(valor)
  if (!f) return SIN_DATO
  let anios = hoy.getFullYear() - f.getFullYear()
  if (hoy.getMonth() < f.getMonth() || (hoy.getMonth() === f.getMonth() && hoy.getDate() < f.getDate())) anios -= 1
  if (anios < 1) return 'Menos de 1 año'
  return anios === 1 ? '1 año' : `${anios} años`
}

// 2026-11-16, el valor que espera un <input type="date"> y la API
export function aFechaIso(valor = new Date()) {
  const f = aFecha(valor)
  return `${f.getFullYear()}-${dosDigitos(f.getMonth() + 1)}-${dosDigitos(f.getDate())}`
}

// 16/11/2026 08:00, para el historial
export function formatFechaHora(valor) {
  const f = !vacio(valor) && aFecha(valor)
  if (!f) return SIN_DATO
  return `${formatFecha(f)} ${dosDigitos(f.getHours())}:${dosDigitos(f.getMinutes())}`
}

// ₡171 500
export function formatColones(valor) {
  return vacio(valor) ? SIN_DATO : colones.format(Number(valor))
}

// 412 800
export function formatNumero(valor) {
  return vacio(valor) ? SIN_DATO : numero.format(Number(valor))
}

// 412 800 km (la unidad puede venir de la API, como la de la variable de control)
export function formatKm(valor, unidad = 'km') {
  return vacio(valor) ? SIN_DATO : `${numero.format(Number(valor))} ${unidad}`
}

// 6,0 h
export function formatHoras(valor) {
  return vacio(valor) ? SIN_DATO : `${unDecimal.format(Number(valor))} h`
}

// 94,0 %
export function formatPorcentaje(valor) {
  return vacio(valor) ? SIN_DATO : `${unDecimal.format(Number(valor))} %`
}

// La API devuelve la URL completa de Cloudinary. Una base sembrada antes de Cloudinary puede traer todavía una ruta
// relativa a su origen ("imagenes/demo/PKP-0001.jpg"): el navegador la buscaría en el puerto de Vite, así que se
// completa con el origen de la API
const ORIGEN_API = new URL(import.meta.env?.VITE_API_URL ?? 'http://localhost').origin

// Transformaciones de Cloudinary: la miniatura del listado se pide recortada a 96 × 72 (el doble de lo que ocupa, para
// pantallas de alta densidad), en el formato y la calidad que mejor le sirvan al navegador. Pesa unos pocos KB.
export const MINIATURA = 'c_fill,w_96,h_72,f_auto,q_auto'

export function urlImagen(ruta, transformacion) {
  if (!ruta) return null
  if (/^https?:\/\//i.test(ruta)) {
    // Solo se transforman las URL de Cloudinary; cualquier otra va tal cual
    return transformacion && /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//i.test(ruta)
      ? ruta.replace('/image/upload/', `/image/upload/${transformacion}/`)
      : ruta
  }
  return `${ORIGEN_API}/${ruta.replace(/^\/+/, '')}`
}
