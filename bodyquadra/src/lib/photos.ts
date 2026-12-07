// Photos de bilan : stockées uniquement sur l'appareil (IndexedDB).
const DB = 'bodyquadra-photos'
const STORE = 'photos'

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise((res, rej) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE))
    req.onsuccess = () => res(req.result)
    req.onerror = () => rej(req.error)
  })
}
export const savePhoto = async (blob: Blob) => {
  const key = 'p_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
  await tx('readwrite', (s) => s.put(blob, key))
  return key
}
export const getPhoto = (key: string) => tx<Blob | undefined>('readonly', (s) => s.get(key))
export const deletePhoto = (key: string) => tx('readwrite', (s) => s.delete(key)).catch(() => {})

/** Redimensionne une photo (côté max 1000 px) en JPEG. */
export async function shrink(file: Blob, max = 1000): Promise<Blob> {
  let img: ImageBitmap | HTMLImageElement
  try { img = await createImageBitmap(file) } catch {
    img = await new Promise<HTMLImageElement>((ok, ko) => {
      const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(file)
    })
  }
  const k = Math.min(1, max / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('image'))), 'image/jpeg', 0.82))
}

export const toBase64 = (b: Blob) => new Promise<string>((ok, ko) => {
  const r = new FileReader()
  r.onload = () => ok(String(r.result).split(',')[1] || '')
  r.onerror = ko
  r.readAsDataURL(b)
})
