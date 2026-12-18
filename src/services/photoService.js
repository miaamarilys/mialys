import { hasFirebase, listCollection, uploadFile } from "./firebaseStore.js";

const LOCAL_STORAGE_KEY = "mialys_local_photos";

export const DEFAULT_PRODUCT_PHOTOS = {
  ambar: "/productos/natura-avellana-casis.jpg",
  bruma: "/productos/natura-todanoite-lavanda.jpg",
  lino: "/productos/natura-ekos-maracuja.jpg",
  equilibrio: "/productos/natura-ekos-castanha.jpg",
  "set-viaje": "/productos/natura-set-todanoite-desodorante.jpg",
  "set-facial": "/productos/natura-set-cuidado-diario-avellana.jpg",
  "perfume-rosa": "/productos/natura-bodysplash-fresa-vainilla.jpg",
  "deo-roll": "/productos/natura-desodorante-rollon-avellana.jpg",
  "skin-limpiador": "/productos/natura-chronos-agua-micelar.jpg",
  "skin-tonico": "/productos/natura-chronos-desmaquillante-bifasico.jpg",
  "skin-mascarilla": "/productos/natura-chronos-mousse-limpieza.jpg",
  "skin-serum": "/productos/natura-chronos-aceite-limpieza.jpg",
  "set-cinco": "/productos/natura-ekos-murumuru-kit-capilar.jpg",
  "cap-mascarilla": "/productos/natura-ekos-murumuru-kit-capilar.jpg",
  nube: "/carrusel/nube.jpg",
};

function getLocalPhotos() {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    return raw ? JSON.parse(raw) : DEFAULT_PRODUCT_PHOTOS;
  } catch {
    return DEFAULT_PRODUCT_PHOTOS;
  }
}

function saveLocalPhotos(photos) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(photos));
  } catch (err) {
    console.warn("No se pudo persistir en localStorage:", err);
  }
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export async function fetchPhotos() {
  try {
    const res = await fetch("/api/store/photos");
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length) {
        const map = {};
        rows.forEach((item) => {
          if (item.id && item.url) map[item.id] = item.url;
        });
        return { ...getLocalPhotos(), ...map };
      }
    }
  } catch {}
  if (hasFirebase()) {
    try {
      const rows = await listCollection("photos");
      const map = {};
      (rows || []).forEach((item) => {
        if (item.id && item.url) map[item.id] = item.url;
      });
      return { ...getLocalPhotos(), ...map };
    } catch {}
  }
  return getLocalPhotos();
}

export async function uploadPhoto(id, file) {
  if (!id || !file) {
    throw new Error("El archivo y el identificador son obligatorios.");
  }

  const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  if (!allowed.includes(file.type)) {
    throw new Error("Usa una imagen JPG, PNG, WebP o GIF.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("La foto no debe superar 5 MB.");
  }

  let finalUrl = "";
  let fileName = "";
  if (hasFirebase()) {
    try {
      const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
      fileName = `photos/${id}-${Date.now()}.${extension}`;
      finalUrl = await uploadFile(fileName, file);
    } catch (err) {
      console.warn("Fallo subida a Firebase Storage, usando respaldo local:", err);
      finalUrl = await fileToDataUrl(file);
    }
  } else {
    finalUrl = await fileToDataUrl(file);
  }

  await fetch("/api/store/photos", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, url: finalUrl, file_name: fileName }),
  }).catch(() => {});

  const current = getLocalPhotos();
  current[id] = finalUrl;
  saveLocalPhotos(current);
  return { id, url: finalUrl };
}
