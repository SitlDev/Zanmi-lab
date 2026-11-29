"use client";

import React from 'react';
import {
    REFERENCE_IMAGE_REQUIREMENTS_HEADING,
    REFERENCE_IMAGE_REQUIREMENTS_ITEMS,
} from '@/lib/reference-image-requirements';

export function ReferenceImageRequirements({ compact = false }: { compact?: boolean }) {
    return (
        <div className={compact ? 'space-y-1' : 'space-y-1.5'}>
            <p className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
                {REFERENCE_IMAGE_REQUIREMENTS_HEADING}
            </p>
            <ul className="text-[11px] text-text-muted leading-relaxed list-disc pl-4 space-y-0.5">
                {REFERENCE_IMAGE_REQUIREMENTS_ITEMS.map((item) => (
                    <li key={item}>{item}</li>
                ))}
            </ul>
        </div>
    );
}
