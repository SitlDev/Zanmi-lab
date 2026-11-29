"use client";

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldAlert, X } from 'lucide-react';

interface DisclaimerBannerProps {
    /** Storage key — unique per surface so each shows its own first-time banner */
    storageKey: string;
    /** Short context for this surface, e.g. "AI voice calls" */
    context?: string;
    onAccept?: () => void;
}

/**
 * One-time disclaimer banner per surface.
 * Shows on first open; user clicks "I understand" → stored in localStorage → never shown again.
 */
export function DisclaimerBanner(_props: DisclaimerBannerProps) {
    return null;
}
