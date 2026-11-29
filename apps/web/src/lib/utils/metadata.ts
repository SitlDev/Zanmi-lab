/**
 * Normalizes message metadata from various storage formats (JSON strings, JSONB arrays, objects).
 * Fixes PostgreSQL jsonb || concatenation bugs where metadata became stringified arrays.
 */
export function normalizeMessageMetadata(rawMeta: any): Record<string, any> {
    if (!rawMeta) return {};
    
    let result: Record<string, any> = {};

    // Handle array of strings or objects (PostgreSQL || operator concatenation result)
    if (Array.isArray(rawMeta)) {
        for (const item of rawMeta) {
            const parsed = normalizeMessageMetadata(item);
            result = { ...result, ...parsed };
        }
        return result;
    }

    // Handle JSON string
    if (typeof rawMeta === 'string') {
        try {
            const parsed = JSON.parse(rawMeta);
            return normalizeMessageMetadata(parsed);
        } catch (_) {
            return {};
        }
    }

    // Handle plain JS object
    if (typeof rawMeta === 'object' && rawMeta !== null) {
        // Recursively clean object keys if values are stringified JSON
        for (const [key, val] of Object.entries(rawMeta)) {
            if (typeof val === 'string' && (val.startsWith('{') || val.startsWith('['))) {
                try {
                    result[key] = JSON.parse(val);
                } catch (_) {
                    result[key] = val;
                }
            } else {
                result[key] = val;
            }
        }
        return result;
    }

    return {};
}
