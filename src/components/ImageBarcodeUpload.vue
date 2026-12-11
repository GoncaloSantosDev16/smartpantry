<template>
  <div class="flex w-full flex-col items-center gap-4 p-1">
    <div class="text-center">
      <h2 class="m-0 text-lg font-bold text-gray-900">Ler código numa imagem</h2>
      <p class="m-0 mt-1 text-sm text-gray-500">Usa uma foto nítida do código de barras.</p>
    </div>

    <div class="w-full max-w-md rounded-2xl bg-surface p-5 text-center">
      
      <!-- Escondido: O input real do ficheiro -->
      <input 
        type="file" 
        accept="image/*" 
        @change="handleFileUpload" 
        ref="fileInput" 
        data-testid="upload-input" 
        class="hidden" 
      />

      <div v-if="!imagePreview" class="flex flex-col items-center gap-3">
        <svg class="h-10 w-10 text-gray-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3" /><circle cx="9" cy="9.5" r="1.5" /><path d="m20 15-4.5-4.5L6 20" /></svg>
        <p class="m-0 font-medium text-gray-600">Tira uma foto ou escolhe da galeria</p>
        <button 
          @click="triggerFileInput"
          class="btn-primary mt-1"
        >
          Escolher Imagem
        </button>
      </div>

      <!-- Pré-visualização da imagem carregada -->
      <div v-else class="flex flex-col items-center">
        <img :src="imagePreview" ref="imageElement" alt="Imagem escolhida" class="mb-4 max-h-64 rounded-xl object-contain" />
        
        <div class="flex gap-3">
          <button 
            @click="triggerFileInput"
            class="btn-secondary"
          >
            Mudar Imagem
          </button>
          <button 
            @click="scanImage"
            data-testid="btn-scan-image"
            :disabled="isScanning"
            class="btn-primary"
          >
            <span v-if="isScanning" class="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true"></span>
            Ler Código
          </button>
        </div>
      </div>
    </div>

    <!-- Mensagens de Erro (Segue o teu padrão) -->
    <div v-if="erro" class="w-full max-w-md rounded-2xl border border-red-200 bg-red-50 p-4 text-center" role="alert" data-testid="upload-error">
      <h3 class="m-0 mb-2 text-base font-bold text-red-800">{{ erro.titulo }}</h3>
      <p class="text-red-700 mb-1">{{ erro.mensagem }}</p>
      <p class="text-sm text-red-600 opacity-90">{{ erro.comoResolver }}</p>
    </div>
  </div>
</template>

<script setup>
import { ref } from "vue";
import { BarcodeDetector } from "barcode-detector";
// Reutilizamos os teus erros para coerência visual
import { descreverErroLeitor } from "@/services/cameraErrors";

const emit = defineEmits(['scanned']);

const fileInput = ref(null);
const imageElement = ref(null);
const imagePreview = ref(null);
const erro = ref(null);
const isScanning = ref(false);

// Abre o menu nativo do telemóvel/PC
const triggerFileInput = () => {
  fileInput.value.click();
};

// Quando o utilizador escolhe uma foto, mostramos no ecrã
const handleFileUpload = (event) => {
  const file = event.target.files[0];
  if (!file) return;

  erro.value = null; // Limpa erros anteriores
  
  // Cria um URL temporário para mostrar a foto no src da <img>
  imagePreview.value = URL.createObjectURL(file);
};

// Função principal: Lança a API em cima da imagem estática
const scanImage = async () => {
  if (!imageElement.value) return;
  
  erro.value = null;
  isScanning.value = true;

  try {
    const detector = new BarcodeDetector({
      formats: ["ean_13", "ean_8", "code_128", "upc_a", "upc_e", "qr_code"],
    });

    // Ao contrário do vídeo, a imagem é lida apenas uma vez
    const barcodes = await detector.detect(imageElement.value);

    if (barcodes.length > 0) {
      const detectedCode = barcodes[0].rawValue;
      emit('scanned', detectedCode); // A magia acontece aqui!
    } else {
      // Falha natural (não é um erro de sistema, apenas não encontrou código)
      erro.value = {
        titulo: "Nenhum código encontrado",
        mensagem: "A imagem não parece ter um código de barras nítido.",
        comoResolver: "Tenta tirar uma foto mais perto e bem iluminada, ou preenche os dados manualmente em baixo."
      };
    }
  } catch (err) {
    console.error("Erro ao ler imagem estática:", err);
    erro.value = descreverErroLeitor();
  } finally {
    isScanning.value = false;
  }
};
</script>