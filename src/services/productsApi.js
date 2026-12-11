const BASE_URL = 'https://world.openfoodfacts.org/api/v2/product'

// US-07 — Resposta simulada, SÓ em desenvolvimento (npm run dev); no build de produção
// este código é removido. Os testes Katalon definem antes da leitura:
//   window.__SMARTPANTRY_OFF_MOCK__ = { '5601234567890': { name, brand, quantity, category } }
// Um código que não esteja no objeto (ou com valor null) responde "não encontrado";
// { error: 'offline' } simula a falta de rede. O código pedido fica em .lastBarcode.
function devMock(barcode) {
  if (!import.meta.env.DEV) return null
  const mock = globalThis.__SMARTPANTRY_OFF_MOCK__
  if (!mock || typeof mock !== 'object') return null
  mock.lastBarcode = barcode
  if (mock.error) return { status: 'error', message: String(mock.error) }
  const product = mock[barcode]
  if (!product) return { status: 'not-found' }
  return { status: 'found', product: { barcode, ...product } }
}
 
export async function lookupProduct(barcode, { signal } = {}) {
  const mocked = devMock(barcode)
  if (mocked) return mocked

  const url = `${BASE_URL}/${encodeURIComponent(barcode)}.json?fields=product_name,brands,quantity,categories_tags`
  try {
    const res = await fetch(url, { signal: signal ?? AbortSignal.timeout(8000) })
    if (res.status === 404) return { status: 'not-found' }
    if (!res.ok) return { status: 'error', message: `HTTP ${res.status}` }
 
    const data = await res.json()
    const p = data?.product
    if (data?.status !== 1 || !p?.product_name) return { status: 'not-found' }
 
    return {
      status: 'found',
      product: {
        barcode,
        name: p.product_name,
        brand: typeof p.brands === 'string' ? p.brands.split(',')[0].trim() : undefined,
        quantity: p.quantity || undefined,
        // "en:dairies" -> "dairies"
        category: Array.isArray(p.categories_tags) && p.categories_tags[0]
          ? String(p.categories_tags[0]).replace(/^[a-z]{2}:/, '')
          : undefined,
      },
    }
  } catch (e) {
    return { status: 'error', message: e?.message ?? 'Erro de rede' }
  }
}