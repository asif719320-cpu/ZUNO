const DB_NAME = 'zuno_media_db';
const DB_VERSION = 1;
const STORE_NAME = 'videos';

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB open failed'));
  });
}

export async function saveVideoBlob(id: string, blob: Blob): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(blob, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to save video'));
    });
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export async function getVideoBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openMediaDb();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => resolve((req.result as Blob | undefined) || null);
      req.onerror = () => reject(req.error || new Error('Failed to read video'));
    });
  } catch {
    return null;
  }
}

export async function deleteVideoBlob(id: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to delete video'));
    });
  } catch {
    // Ignore cleanup errors
  }
}

export async function getMediaCacheStats(): Promise<{
  count: number;
  totalBytes: number;
}> {
  try {
    const db = await openMediaDb();
    return await new Promise<{ count: number; totalBytes: number }>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.openCursor();
      let count = 0;
      let totalBytes = 0;
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          resolve({ count, totalBytes });
          return;
        }
        const val = cursor.value as Blob | undefined;
        count += 1;
        totalBytes += val?.size || 0;
        cursor.continue();
      };
      req.onerror = () => resolve({ count, totalBytes });
    });
  } catch {
    return { count: 0, totalBytes: 0 };
  }
}

export async function clearCachedVideoBlobs(
  protectedIds?: Set<string>
): Promise<{ removedCount: number; freedBytes: number }> {
  try {
    const db = await openMediaDb();
    return await new Promise<{ removedCount: number; freedBytes: number }>(
      (resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.openCursor();
        let removedCount = 0;
        let freedBytes = 0;
        req.onsuccess = () => {
          const cursor = req.result;
          if (!cursor) return;
          const key = String(cursor.key);
          if (!protectedIds || !protectedIds.has(key)) {
            const val = cursor.value as Blob | undefined;
            removedCount += 1;
            freedBytes += val?.size || 0;
            cursor.delete();
          }
          cursor.continue();
        };
        tx.oncomplete = () => resolve({ removedCount, freedBytes });
        tx.onerror = () => resolve({ removedCount, freedBytes });
      }
    );
  } catch {
    return { removedCount: 0, freedBytes: 0 };
  }
}

export function captureVideoElementPoster(
  videoEl: HTMLVideoElement | null,
  mirror = false,
  cssFilter = '',
  tintColor?: string,
  tintOpacity = 0
): string | null {
  if (!videoEl || videoEl.videoWidth === 0 || videoEl.videoHeight === 0) {
    return null;
  }
  try {
    const maxWidth = 480;
    const scale = Math.min(1, maxWidth / videoEl.videoWidth);
    const width = Math.max(1, Math.round(videoEl.videoWidth * scale));
    const height = Math.max(1, Math.round(videoEl.videoHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.save();
    if (mirror) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    if (cssFilter && 'filter' in ctx) {
      ctx.filter = cssFilter;
    }
    ctx.drawImage(videoEl, 0, 0, width, height);
    ctx.restore();
    if (tintColor && tintOpacity > 0) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, tintOpacity));
      ctx.fillStyle = tintColor;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
    return canvas.toDataURL('image/jpeg', 0.72);
  } catch {
    return null;
  }
}

export async function extractThumbnailFromVideoUrl(
  url: string
): Promise<string | null> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = url;

    let settled = false;
    const finish = (result: string | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      video.removeAttribute('src');
      video.load();
      resolve(result);
    };

    const timeoutId = window.setTimeout(() => {
      finish(captureVideoElementPoster(video));
    }, 2500);

    video.onloadeddata = () => {
      const targetTime =
        Number.isFinite(video.duration) && video.duration > 0.3
          ? Math.min(0.25, video.duration / 4)
          : 0;
      if (targetTime > 0 && video.currentTime === 0) {
        try {
          video.currentTime = targetTime;
          return;
        } catch {
          // Fall back to current frame immediately
        }
      }
      finish(captureVideoElementPoster(video));
    };

    video.onseeked = () => {
      finish(captureVideoElementPoster(video));
    };

    video.onerror = () => finish(null);
  });
}

export async function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawDataUrl) {
        resolve(URL.createObjectURL(file));
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 720;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.72));
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    };
    reader.onerror = () => resolve(URL.createObjectURL(file));
    reader.readAsDataURL(file);
  });
}

export async function shrinkThumbnailForFirestore(
  dataUrl: string,
  maxLength = 220_000
): Promise<string> {
  if (!dataUrl || dataUrl.length <= maxLength) return dataUrl;
  if (!dataUrl.startsWith('data:image/')) {
    return dataUrl.slice(0, maxLength);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scales = [480, 360, 260];
        const qualities = [0.65, 0.5, 0.35];
        for (let i = 0; i < scales.length; i++) {
          const maxDim = scales[i];
          const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * ratio));
          canvas.height = Math.max(1, Math.round(img.height * ratio));
          const ctx = canvas.getContext('2d');
          if (!ctx) break;
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const candidate = canvas.toDataURL('image/jpeg', qualities[i]);
          if (candidate.length <= maxLength) {
            resolve(candidate);
            return;
          }
        }
        resolve('');
      } catch {
        resolve('');
      }
    };
    img.onerror = () => resolve('');
    img.src = dataUrl;
  });
}

