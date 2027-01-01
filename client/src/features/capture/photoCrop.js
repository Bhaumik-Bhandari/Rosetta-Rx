export function cropRectangle(width, height, crop) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) return null;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));
  const x = Math.floor(width * clamp(crop.x, 0, 99) / 100);
  const y = Math.floor(height * clamp(crop.y, 0, 99) / 100);
  const right = Math.max(x + 1, Math.floor(width * clamp(crop.x + crop.width, 1, 100) / 100));
  const bottom = Math.max(y + 1, Math.floor(height * clamp(crop.y + crop.height, 1, 100) / 100));
  return { x, y, width: right - x, height: bottom - y };
}

export async function cropPhoto(image, crop) {
  const url = URL.createObjectURL(image);
  try {
    const picture = new globalThis.Image();
    picture.src = url;
    await picture.decode();
    const rect = cropRectangle(picture.naturalWidth, picture.naturalHeight, crop);
    if (!rect) throw new Error('Invalid image size.');
    const canvas = document.createElement('canvas');
    canvas.width = rect.width; canvas.height = rect.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image editing is unavailable.');
    context.drawImage(picture, rect.x, rect.y, rect.width, rect.height, 0, 0, rect.width, rect.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (!blob || blob.size > 5 * 1024 * 1024) throw new Error('Cropped image is too large.');
    return blob;
  } finally { URL.revokeObjectURL(url); }
}
