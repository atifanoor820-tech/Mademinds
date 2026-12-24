/** Server only: a WebP copy at most `width` pixels wide, or null when the original is better left alone. */
export async function shrinkImage(buffer, width) {
  try {
    const { default: sharp } = await import("sharp");
    const image = sharp(buffer, { limitInputPixels: 60_000_000 });
    if ((await image.metadata()).pages > 1) return null; // animated
    const small = await image.rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
    return small.length < buffer.length ? small : null;
  } catch {
    return null; // unreadable file, or no sharp on this machine
  }
}
