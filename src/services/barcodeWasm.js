// O leitor de códigos (barcode-detector / zxing-wasm) descarrega o .wasm de um CDN por omissão.
// Servimo-lo a partir da própria app para funcionar offline (fica na cache do service worker).
import { prepareZXingModule } from 'barcode-detector'
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'

export function prepararLeitorOffline() {
  prepareZXingModule({
    overrides: {
      locateFile: (path, prefix) => (path.endsWith('.wasm') ? wasmUrl : prefix + path),
    },
  })
}
