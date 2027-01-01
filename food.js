export async function foodRequest(path, options) {
  try {
    const response = await fetch(path, options);
    const result = await response.json();
    return response.ok ? result : { error: result.message || 'The food service is temporarily unavailable.' };
  } catch {
    return { error: 'The food service is temporarily unavailable. You can enter the values manually.' };
  }
}

export async function readBarcode(file) {
  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
    import('@zxing/browser'),
    import('@zxing/library'),
  ]);
  const hints = new Map([
    [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.UPC_A, BarcodeFormat.EAN_8, BarcodeFormat.EAN_13, BarcodeFormat.ITF]],
    [DecodeHintType.TRY_HARDER, true],
  ]);
  const resource = URL.createObjectURL(file);
  try {
    const reader = new BrowserMultiFormatReader(hints);
    return (await reader.decodeFromImageUrl(resource)).getText();
  } finally {
    URL.revokeObjectURL(resource);
  }
}
