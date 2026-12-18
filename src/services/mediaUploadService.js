import { hasFirebase, uploadFile } from "./firebaseStore.js";

const ALLOWED_TYPES = /^image\/(jpeg|jpg|png|webp)$/i;

export function compressImageFile(file, { maxSide = 960, quality = 0.74 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file || !ALLOWED_TYPES.test(file.type || "")) {
      reject(new Error("Usa una imagen JPG, PNG o WebP."));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error("La imagen no debe superar 10 MB."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("El archivo no es una imagen válida."));
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        canvas.toBlob(
          (blob) => {
            resolve({ blob, dataUrl });
          },
          "image/jpeg",
          quality
        );
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadMediaImage(folder, file, namePrefix = "img") {
  const { blob, dataUrl } = await compressImageFile(file);
  const safeFolder = String(folder || "uploads").replace(/[^a-z0-9_-]/gi, "");
  const safePrefix = String(namePrefix || "img").replace(/[^a-z0-9_-]/gi, "").slice(0, 40);
  const rand = Math.random().toString(36).slice(2, 7);
  const storagePath = `${safeFolder}/${safePrefix}-${Date.now()}-${rand}.jpg`;

  if (hasFirebase() && blob) {
    try {
      const url = await uploadFile(storagePath, blob);
      if (url) {
        return { url, preview: dataUrl, storageUploaded: true };
      }
    } catch {
      // Fallback to compressed data URL if Storage rules reject client upload
    }
  }
  return { url: dataUrl, preview: dataUrl, storageUploaded: false };
}
