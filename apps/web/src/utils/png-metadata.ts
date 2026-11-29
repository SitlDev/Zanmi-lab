/**
 * PNG metadata extractor for SillyTavern character cards.
 * Cards store base64 JSON under the 'chara' (V1/V2) or 'ccv3' (V3) keyword in tEXt or iTXt chunks.
 * Standard PNG chunks: 4 bytes length, 4 bytes name, data, 4 bytes CRC.
 */

/** base64 -> UTF-8 string (atob alone garbles accents and emoji in names and descriptions). */
function decodeBase64Utf8(b64: string): string {
    const bin = atob(b64.replace(/\s+/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes);
}

function parseCardText(text: string): any {
    const t = text.trim();
    if (t.startsWith('{')) return JSON.parse(t);
    return JSON.parse(decodeBase64Utf8(t));
}

export function extractCharaFromBuffer(arrayBuffer: ArrayBuffer): any {
    const view = new DataView(arrayBuffer);

    // Check PNG signature
    if (view.byteLength < 8 || view.getUint32(0) !== 0x89504E47 || view.getUint32(4) !== 0x0D0A1A0A) {
        throw new Error("Invalid PNG file.");
    }

    const found: Record<string, string> = {};
    let offset = 8;
    while (offset + 8 <= view.byteLength) {
        const length = view.getUint32(offset);
        const type = String.fromCharCode(
            view.getUint8(offset + 4),
            view.getUint8(offset + 5),
            view.getUint8(offset + 6),
            view.getUint8(offset + 7)
        );
        const dataOffset = offset + 8;
        if (dataOffset + length > view.byteLength) break; // truncated / corrupt file

        if (type === 'tEXt' || type === 'iTXt') {
            const data = new Uint8Array(arrayBuffer, dataOffset, length);
            const nul = data.indexOf(0);
            if (nul > 0) {
                const keyword = new TextDecoder('latin1').decode(data.subarray(0, nul));
                if (keyword === 'chara' || keyword === 'ccv3') {
                    if (type === 'tEXt') {
                        found[keyword] = new TextDecoder('latin1').decode(data.subarray(nul + 1));
                    } else {
                        // iTXt: keyword\0 compressionFlag compressionMethod languageTag\0 translatedKeyword\0 text
                        const compressed = data[nul + 1] === 1;
                        let p = nul + 3;
                        const langEnd = data.indexOf(0, p);
                        if (langEnd >= 0) {
                            p = langEnd + 1;
                            const transEnd = data.indexOf(0, p);
                            if (transEnd >= 0 && !compressed) {
                                found[keyword] = new TextDecoder('utf-8').decode(data.subarray(transEnd + 1));
                            }
                        }
                    }
                }
            }
        }

        if (type === 'IEND') break;
        offset += length + 12; // length + type + data + CRC
    }

    // Prefer V2 'chara' (what our importer maps), fall back to V3.
    const text = found.chara ?? found.ccv3;
    if (text === undefined) throw new Error("No character metadata found in PNG.");
    try {
        return parseCardText(text);
    } catch {
        throw new Error("The character data in this PNG could not be read.");
    }
}

export async function extractCharaMetadata(file: File): Promise<any> {
    return extractCharaFromBuffer(await file.arrayBuffer());
}
