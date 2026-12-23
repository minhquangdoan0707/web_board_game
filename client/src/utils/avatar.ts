import { MAX_AVATAR_DATA_LENGTH } from '@boardgame/shared';

const AVATAR_STORAGE_KEY = 'web-board-game:avatar:v1';
const TARGET_SIZE = 128;

export function readSavedAvatar(): string {
  try {
    const val = window.localStorage.getItem(AVATAR_STORAGE_KEY);
    return val && val.trim() ? val : 'preset:dragon';
  } catch {
    return 'preset:dragon';
  }
}

export function saveAvatar(avatar: string): void {
  try {
    window.localStorage.setItem(AVATAR_STORAGE_KEY, avatar);
  } catch {
    // Ignore storage quota errors
  }
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Không thể đọc file ảnh này.'));
    };
    img.src = objectUrl;
  });
}

/** Center-crops and compresses any uploaded image to a compact 128x128 WebP/JPEG data URL (~5-12 KB). */
export async function compressAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Vui lòng chọn file hình ảnh (JPG, PNG, WebP...).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Ảnh quá lớn (tối đa 15 MB).');
  }

  const img = await loadImageFromFile(file);
  const canvas = document.createElement('canvas');
  canvas.width = TARGET_SIZE;
  canvas.height = TARGET_SIZE;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
  }

  const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const sx = ((img.naturalWidth || img.width) - side) / 2;
  const sy = ((img.naturalHeight || img.height) - side) / 2;

  ctx.drawImage(img, sx, sy, side, side, 0, 0, TARGET_SIZE, TARGET_SIZE);

  let dataUrl = canvas.toDataURL('image/webp', 0.78);
  if (!dataUrl.startsWith('data:image/webp') || dataUrl.length > MAX_AVATAR_DATA_LENGTH) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.76);
  }
  if (dataUrl.length > MAX_AVATAR_DATA_LENGTH) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.55);
  }
  if (dataUrl.length > MAX_AVATAR_DATA_LENGTH) {
    throw new Error('Ảnh sau khi nén vẫn quá nặng, vui lòng chọn ảnh khác.');
  }

  return dataUrl;
}
