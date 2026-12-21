// Shrinks a base64 image before it is kept in state / localStorage
export const compressImage = (dataUrl, maxSize = 800, quality = 0.7) =>
  new Promise((resolve) => {
    if (!dataUrl) return resolve(dataUrl);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });

const trySet = (key, value) => {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (error) {
    return false;
  }
};

const stripImages = (json) => {
  try {
    return JSON.stringify(JSON.parse(json), (k, v) =>
      k === "imagePreview" || k === "product_image" ? null : v
    );
  } catch (error) {
    return json;
  }
};

// Same arguments as localStorage.setItem, but never throws
export const safeSetItem = (key, value) => {
  const text = String(value);
  if (trySet(key, text)) return true;

  // Storage is full: remove images from other saved drafts (their other data stays)
  Object.keys(localStorage)
    .filter((k) => k !== key && /^(saleFormData|repairDetails)_/.test(k))
    .forEach((k) => trySet(k, stripImages(localStorage.getItem(k))));

  if (trySet(key, text) || trySet(key, stripImages(text))) return true;

  console.warn(`Could not save ${key}: storage is full.`);
  return false;
};