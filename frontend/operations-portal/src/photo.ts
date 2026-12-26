import { fitWithin } from './input';

const MAX_SIDE = 1600;

/**
 * Redraws a photo as a smaller JPEG. Besides saving data for customers, this drops
 * what a phone hides in the file, such as where the photo was taken.
 */
export async function preparePhoto(file: File): Promise<Blob> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new Error('Không mở được ảnh này. Dùng ảnh JPEG, PNG hoặc WebP; ảnh HEIC của iPhone cần chuyển sang JPEG trước.');
  }
  const canvas = document.createElement('canvas');
  Object.assign(canvas, fitWithin(image.width, image.height, MAX_SIDE));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Trình duyệt này không xử lý được ảnh.');
  // JPEG has no transparency; without this it turns black.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const photo = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
  if (!photo) throw new Error('Trình duyệt này không xử lý được ảnh.');
  return photo;
}
