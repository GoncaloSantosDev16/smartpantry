<template>
  <div class="flex w-full flex-col items-center gap-4 p-1 text-center">
    <div>
      <h2 class="m-0 text-lg font-bold text-gray-900">Ler código de barras</h2>
      <p class="m-0 mt-1 text-sm text-gray-500">Aponta a câmara para o código do produto.</p>
    </div>

    <div class="w-full max-w-md overflow-hidden rounded-2xl bg-gray-950 shadow-[var(--shadow-float)]" v-show="isScanning">
      <video ref="video" class="w-full block" autoplay playsinline muted></video>
    </div>

    <div class="flex gap-4">
      <button 
        @click="startScanner" 
        v-if="!isScanning"
        data-testid="btn-start-camera"
        class="btn-primary"
      >
        Iniciar Câmara
      </button>
      
      <button 
        @click="stopScanner" 
        v-if="isScanning"
        class="btn-secondary"
      >
        Parar Câmara
      </button>
    </div>

    <div v-if="scanResult" class="w-full max-w-md rounded-2xl border border-green-200 bg-surface p-4 text-center">
      <h3 class="m-0 mb-1 text-sm font-semibold text-green-800">Código lido</h3>
      <p class="tabular m-0 text-lg font-semibold tracking-wider text-gray-900">{{ scanResult }}</p>
    </div>

    <div v-if="erro" class="w-full max-w-md rounded-2xl border border-red-200 bg-red-50 p-4 text-center" role="alert" data-testid="erro-camara">
      <h3 class="m-0 mb-2 text-base font-bold text-red-800">{{ erro.titulo }}</h3>
      <p class="text-red-700 mb-1">{{ erro.mensagem }}</p>
      <p class="text-sm text-red-600 opacity-90 mb-4">{{ erro.comoResolver }}</p>
      
      <button
        v-if="erro.podeTentarDeNovo"
        @click="startScanner"
        data-testid="tentar-de-novo"
        class="h-10 rounded-xl bg-red-600 px-4 font-semibold text-white transition-colors hover:bg-red-500"
      >
        Tentar novamente
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, onUnmounted } from "vue";
import { BarcodeDetector } from "barcode-detector";
import {
  descreverErroCamara,
  descreverErroLeitor,
  verificarAmbiente,
} from "@/services/cameraErrors";

// Declara o evento para enviar o código para o HomeView.vue
const emit = defineEmits(['scanned']);

const video = ref(null);
const scanResult = ref(null);
const erro = ref(null);
const isScanning = ref(false);

let stream = null;
let detectionInterval = null;

// Uma análise pode falhar pontualmente (frame incompleto, por exemplo).
// Só após falhas seguidas se conclui que o leitor está mesmo indisponível.
const MAX_FALHAS_SEGUIDAS = 5;
let falhasSeguidas = 0;

const startScanner = async () => {
  erro.value = null;
  scanResult.value = null;

  // Condições que impedem sequer tentar: sem HTTPS o browser não expõe o
  // mediaDevices, e a chamada rebentaria com um erro que nada tem a ver
  // com permissões.
  const problemaDeAmbiente = verificarAmbiente();
  if (problemaDeAmbiente) {
    erro.value = problemaDeAmbiente;
    return;
  }

  try {
    // Pedir resolução HD (1280x720) para garantir a nitidez das linhas do código
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        facingMode: { ideal: "environment" },
      },
    });
  } catch (err) {
    erro.value = descreverErroCamara(err);
    console.error("Erro ao aceder à câmara:", err);
    return;
  }

  if (!video.value) {
    stopScanner();
    return;
  }

  video.value.srcObject = stream;
  isScanning.value = true;
  falhasSeguidas = 0;

  let detector;
  try {
    detector = new BarcodeDetector({
      formats: ["ean_13", "ean_8", "code_128", "upc_a", "upc_e", "qr_code"],
    });
  } catch (err) {
    // O detetor pode falhar a inicializar (por exemplo, o WebAssembly não
    // carregar). Sem isto, a câmara ficaria ligada sem nunca ler nada.
    console.error("Erro ao iniciar o leitor:", err);
    stopScanner();
    erro.value = descreverErroLeitor();
    return;
  }

  // Leitura mais rápida: verifica a cada 200ms
  detectionInterval = setInterval(async () => {
    if (
      !video.value ||
      video.value.readyState < video.value.HAVE_CURRENT_DATA
    ) {
      return;
    }
    try {
      const barcodes = await detector.detect(video.value);
      falhasSeguidas = 0;
      if (barcodes.length > 0) {
        const detectedCode = barcodes[0].rawValue;
        scanResult.value = detectedCode;
        stopScanner();
        
        // Emite o evento para que o HomeView.vue receba o código e adicione à despensa
        emit('scanned', detectedCode); 
      }
    } catch (err) {
      falhasSeguidas += 1;
      if (falhasSeguidas >= MAX_FALHAS_SEGUIDAS) {
        console.error("Leitor indisponível:", err);
        stopScanner();
        erro.value = descreverErroLeitor();
      }
    }
  }, 200);
};

const stopScanner = () => {
  isScanning.value = false;
  falhasSeguidas = 0;
  if (detectionInterval) {
    clearInterval(detectionInterval);
    detectionInterval = null;
  }
  if (stream) {
    stream.getTracks().forEach((track) => track.stop());
    stream = null;
  }
  if (video.value) {
    video.value.srcObject = null;
  }
};

onUnmounted(() => {
  stopScanner();
});
</script>

