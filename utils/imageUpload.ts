const MAX_DATA_URL_LENGTH = 185_000; // ~138 KB binary, safe for multiple photos in a single Firestore doc (1 MB max)

const renderSourceToDataUrl = (
  source: CanvasImageSource,
  naturalWidth: number,
  naturalHeight: number,
  maxDim: number,
  quality: number
): string => {
  const safeW = Math.max(1, naturalWidth || 1);
  const safeH = Math.max(1, naturalHeight || 1);
  const longest = Math.max(safeW, safeH);
  const scale = longest > maxDim ? maxDim / longest : 1;
  const targetW = Math.max(1, Math.round(safeW * scale));
  const targetH = Math.max(1, Math.round(safeH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context tidak tersedia.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(source, 0, 0, targetW, targetH);

  return canvas.toDataURL('image/jpeg', quality);
};

const compressDecodedSource = (
  source: CanvasImageSource,
  naturalWidth: number,
  naturalHeight: number
): string => {
  const attempts: Array<{ maxDim: number; quality: number }> = [
    { maxDim: 880, quality: 0.65 },
    { maxDim: 820, quality: 0.52 },
    { maxDim: 720, quality: 0.42 },
    { maxDim: 600, quality: 0.35 }
  ];

  let result = '';
  for (const { maxDim, quality } of attempts) {
    result = renderSourceToDataUrl(source, naturalWidth, naturalHeight, maxDim, quality);
    if (result.length <= MAX_DATA_URL_LENGTH) {
      return result;
    }
  }
  return result;
};

const loadImageElement = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Format gambar tidak didukung oleh perangkat.'));
    img.src = src;
  });

const readFileAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result;
      if (typeof result === 'string' && result.startsWith('data:')) {
        resolve(result);
      } else {
        reject(new Error('Gagal membaca file gambar dari penyimpanan perangkat.'));
      }
    };
    reader.onerror = () => reject(new Error('Izin akses file atau pembacaan gagal.'));
    reader.readAsDataURL(file);
  });

export const compressImageForUpload = async (file: File): Promise<string> => {
  if (!file) {
    throw new Error('Tidak ada file yang dipilih.');
  }
  if (file.size === 0) {
    throw new Error(`File "${file.name || 'foto'}" kosong (0 byte).`);
  }

  // Strategy 1: createImageBitmap (zero Base64 memory spike on Android camera photos + respects EXIF orientation)
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      try {
        return compressDecodedSource(bitmap, bitmap.width, bitmap.height);
      } finally {
        if (typeof bitmap.close === 'function') {
          bitmap.close();
        }
      }
    } catch {
      // Fall through to objectURL / FileReader
    }
  }

  // Strategy 2: URL.createObjectURL + Image (avoids large FileReader string allocation in WebView)
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    let objectUrl = '';
    try {
      objectUrl = URL.createObjectURL(file);
      const img = await loadImageElement(objectUrl);
      return compressDecodedSource(img, img.naturalWidth || img.width, img.naturalHeight || img.height);
    } catch {
      // Fall through to FileReader
    } finally {
      if (objectUrl && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(objectUrl);
      }
    }
  }

  // Strategy 3: FileReader.readAsDataURL fallback for legacy WebViews / content:// wrappers
  const rawDataUrl = await readFileAsDataUrl(file);
  try {
    const img = await loadImageElement(rawDataUrl);
    return compressDecodedSource(img, img.naturalWidth || img.width, img.naturalHeight || img.height);
  } catch (err) {
    if (rawDataUrl.startsWith('data:image/') && rawDataUrl.length <= MAX_DATA_URL_LENGTH) {
      return rawDataUrl;
    }
    throw err instanceof Error ? err : new Error('Gagal mengompresi foto.');
  }
};

export const compressImagesForUpload = async (files: FileList | File[]): Promise<string[]> => {
  const list = Array.from(files || []);
  if (list.length === 0) return [];

  const results: string[] = [];
  for (const file of list) {
    const compressed = await compressImageForUpload(file);
    results.push(compressed);
  }
  return results;
};
