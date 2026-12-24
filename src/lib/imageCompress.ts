/**
 * Lightweight client-side image compression using HTML5 Canvas.
 * Keeps avatars (~20-35KB) and custom wallpapers (~120-220KB) crisp and fast
 * for instant localStorage persistence and cross-device Supabase Cloud sync.
 */
export async function compressImageToDataUrl(
  file: File,
  options: { maxDim: number; quality?: number; squareCrop?: boolean }
): Promise<string> {
  const { maxDim, quality = 0.84, squareCrop = false } = options;

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Định dạng ảnh không hợp lệ.'));
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Trình duyệt không hỗ trợ xử lý ảnh Canvas.'));
            return;
          }

          if (squareCrop) {
            const side = Math.min(img.width, img.height);
            const sx = Math.floor((img.width - side) / 2);
            const sy = Math.floor((img.height - side) / 2);
            const target = Math.min(maxDim, side);
            canvas.width = target;
            canvas.height = target;
            ctx.drawImage(img, sx, sy, side, side, 0, 0, target, target);
          } else {
            const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
            canvas.width = Math.max(1, Math.round(img.width * ratio));
            canvas.height = Math.max(1, Math.round(img.height * ratio));
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          }

          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(dataUrl);
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Lỗi nén ảnh.'));
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
