// Accept text sources, or XML containing complete text sources. Never guess
// missing instructions from an unsupported graphical or tokenized network.
export function readSources(filename, text) {
  if (!/\.xml$/i.test(filename)) return [{ filename, source: text }];
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error('XML z encjami lub DTD nie jest obsługiwany.');
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) throw Error('Błąd składni XML.');
  const sources = [];
  for (const node of doc.getElementsByTagName('*')) {
    if (
      !['SCL', 'Source', 'SourceCode', 'StructuredText', 'SCLSource'].includes(node.localName) ||
      node.children.length
    )
      continue;
    const source = node.textContent.trim();
    if (!source) continue;
    const match = source.match(
      /^\s*(?:FUNCTION_BLOCK|ORGANIZATION_BLOCK|FUNCTION|DATA_BLOCK|TYPE)\s+(?:"([^"]+)"|(\w+))/im,
    );
    if (!match) throw Error('XML zawiera niepełny blok. Wyeksportuj źródło SCL.');
    sources.push({ filename: (match[1] || match[2]).replace(/[^\w.-]/g, '_') + '.scl', source });
  }
  if (!sources.length)
    throw Error(
      'Brak źródeł tekstowych SCL w XML. Użyj eksportu .scl. Sieci SimaticML nie są obsługiwane.',
    );
  return sources;
}
export async function decodeFile(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const format =
    bytes[0] === 255 && bytes[1] === 254
      ? 'utf-16le'
      : bytes[0] === 254 && bytes[1] === 255
        ? 'utf-16be'
        : 'utf-8';
  return new TextDecoder(format, { fatal: true }).decode(bytes);
}
