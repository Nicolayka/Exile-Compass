type PixelImage = Pick<ImageData, 'width' | 'height' | 'data'>;

/** Local luminance normalization for recognition only. The captured image is untouched. */
export function trialContrast(image: PixelImage): Float32Array {
  const { width, height, data } = image;
  const stride = width + 1;
  const sum = new Float64Array(stride * (height + 1));
  const squares = new Float64Array(sum.length);
  const result = new Float32Array(width * height);
  const raw = new Float32Array(width * height);
  for (let i = 0; i < raw.length; i++) raw[i] = data[i * 4]! * 0.299 + data[i * 4 + 1]! * 0.587 + data[i * 4 + 2]! * 0.114;
  for (let y = 0; y < height; y++) {
    let row = 0, rowSquares = 0;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      let value = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        value += raw[Math.max(0, Math.min(height - 1, y + dy)) * width + Math.max(0, Math.min(width - 1, x + dx))]!
          * (dx === 0 ? 2 : 1) * (dy === 0 ? 2 : 1) / 16;
      }
      result[i] = value; row += value; rowSquares += value * value;
      const at = (y + 1) * stride + x + 1;
      sum[at] = sum[at - stride]! + row;
      squares[at] = squares[at - stride]! + rowSquares;
    }
  }
  const radius = Math.max(12, Math.round(Math.min(width, height) / 10));
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const left = Math.max(0, x - radius), right = Math.min(width, x + radius + 1);
    const top = Math.max(0, y - radius), bottom = Math.min(height, y + radius + 1);
    const count = (right - left) * (bottom - top);
    const area = (table: Float64Array) => table[bottom * stride + right]! - table[top * stride + right]!
      - table[bottom * stride + left]! + table[top * stride + left]!;
    const mean = area(sum) / count;
    const deviation = Math.sqrt(Math.max(0, area(squares) / count - mean * mean));
    // Flat backgrounds stay flat. Limit the gain instead of amplifying tiny texture/noise.
    const gain = deviation < 4 ? 1 : Math.max(0.8, Math.min(2.4, 28 / deviation));
    result[y * width + x] = Math.max(0, Math.min(255, 96 + (result[y * width + x]! - mean) * gain));
  }
  return result;
}
