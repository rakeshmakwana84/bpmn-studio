import type { ImageMediaType, ProcessImage } from '../../types/api';

export type UploadResult =
  | { kind: 'bpmn'; name: string; xml: string }
  | { kind: 'image'; name: string; image: ProcessImage; previewUrl: string };

export const ACCEPT = '.bpmn,.xml,image/png,image/jpeg,image/webp,image/gif';

const MAX_SIDE = 2000;
const MAX_BASE64 = 6_500_000;

/** Reads a dropped/selected file as either BPMN XML or a (downscaled) image. */
export async function readUpload(file: File): Promise<UploadResult> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.bpmn') || lower.endsWith('.xml') || file.type.includes('xml')) {
    return { kind: 'bpmn', name: file.name, xml: await file.text() };
  }
  if (file.type.startsWith('image/')) {
    const image = await downscale(file);
    return { kind: 'image', name: file.name, image, previewUrl: `data:${image.mediaType};base64,${image.data}` };
  }
  throw new Error('Upload a .bpmn file or an image (PNG, JPEG, WebP).');
}

/** Keeps uploads small: long side at most 2000px, re-encoded if still large. */
async function downscale(file: File): Promise<ProcessImage> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  let mediaType: ImageMediaType = 'image/png';
  let dataUrl = canvas.toDataURL(mediaType);
  if (dataUrl.length > MAX_BASE64) {
    mediaType = 'image/jpeg';
    dataUrl = canvas.toDataURL(mediaType, 0.85);
  }
  return { mediaType, data: dataUrl.slice(dataUrl.indexOf(',') + 1) };
}
