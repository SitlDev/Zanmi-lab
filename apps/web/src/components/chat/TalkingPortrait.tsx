'use client';

import React, { useEffect, useRef } from 'react';

interface TalkingPortraitProps {
    imageUrl?: string | null;
    partnerName?: string;
    audioAnalyser?: AnalyserNode | null;
    isSpeaking?: boolean;
    className?: string;
    size?: number;
}

export function TalkingPortrait({
    imageUrl,
    partnerName = 'Companion',
    audioAnalyser,
    isSpeaking = false,
    className = 'w-28 h-28',
    size = 112,
}: TalkingPortraitProps) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const imgRef = useRef<HTMLImageElement | null>(null);
    const animFrameRef = useRef<number>(0);

    // Smooth state interpolated per frame
    const jawOpenRef = useRef(0);
    const lipWidthRef = useRef(0);
    const blinkProgressRef = useRef(0);
    const nextBlinkTimeRef = useRef(Date.now() + 3000);
    const floatTimeRef = useRef(0);

    useEffect(() => {
        if (!imageUrl) return;

        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = imageUrl;
        img.onload = () => {
            imgRef.current = img;
        };

        return () => {
            imgRef.current = null;
        };
    }, [imageUrl]);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const freqData = new Uint8Array(audioAnalyser ? audioAnalyser.frequencyBinCount : 64);

        const render = () => {
            const width = canvas.width;
            const height = canvas.height;

            ctx.clearRect(0, 0, width, height);

            const img = imgRef.current;
            if (!img) {
                // Render fallback gradient if image not loaded yet
                const grad = ctx.createLinearGradient(0, 0, width, height);
                grad.addColorStop(0, '#9333ea');
                grad.addColorStop(0.5, '#ec4899');
                grad.addColorStop(1, '#4f46e5');
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, width, height);
                animFrameRef.current = requestAnimationFrame(render);
                return;
            }

            // 1. Audio Frequency Analysis
            let targetJawOpen = 0;
            let targetLipWidth = 0;

            if (audioAnalyser && isSpeaking) {
                audioAnalyser.getByteFrequencyData(freqData);

                // Lower frequencies (100Hz - 800Hz) correlate with open jaw vowels (A, O)
                let lowSum = 0;
                for (let i = 1; i < 12; i++) {
                    lowSum += freqData[i] || 0;
                }
                const lowAvg = lowSum / 11;
                targetJawOpen = Math.min(1, Math.max(0, (lowAvg - 25) / 120));

                // Mid/High frequencies (800Hz - 2500Hz) correlate with wider/puckered lips (E, I, U)
                let highSum = 0;
                for (let i = 12; i < 30; i++) {
                    highSum += freqData[i] || 0;
                }
                const highAvg = highSum / 18;
                targetLipWidth = Math.min(1, Math.max(0, (highAvg - 20) / 110));
            }

            // Smooth interpolation (dampening)
            jawOpenRef.current += (targetJawOpen - jawOpenRef.current) * 0.35;
            lipWidthRef.current += (targetLipWidth - lipWidthRef.current) * 0.35;

            const currentJaw = jawOpenRef.current;
            const currentLipWidth = lipWidthRef.current;

            // 2. Procedural Eye Blink Logic
            const now = Date.now();
            if (now > nextBlinkTimeRef.current) {
                blinkProgressRef.current += 0.2;
                if (blinkProgressRef.current >= 1) {
                    blinkProgressRef.current = 0;
                    nextBlinkTimeRef.current = now + 2500 + Math.random() * 3000;
                }
            }
            const blinkFactor = Math.sin(blinkProgressRef.current * Math.PI);

            // 3. Subtle Breathing & Head Float Motion
            floatTimeRef.current += isSpeaking ? 0.04 : 0.015;
            const floatY = Math.sin(floatTimeRef.current) * (isSpeaking ? 1.5 : 0.8);
            const floatAngle = Math.cos(floatTimeRef.current * 0.5) * 0.008;

            ctx.save();
            ctx.translate(width / 2, height / 2 + floatY);
            ctx.rotate(floatAngle);
            ctx.translate(-width / 2, -height / 2);

            // 4. Render Main Base Image Frame
            ctx.drawImage(img, 0, 0, width, height);

            // 5. Render Deformed Lower Lip / Mouth Cavity Opening
            // Mouth region coordinates proportional to portrait
            const mouthY = height * 0.64;
            const mouthH = height * 0.16;
            const mouthW = width * 0.44;
            const mouthX = (width - mouthW) / 2;

            if (currentJaw > 0.05) {
                const openDist = currentJaw * (height * 0.08);

                // Dark Inner Mouth Cavity
                ctx.save();
                ctx.beginPath();
                ctx.ellipse(
                    width / 2,
                    mouthY + mouthH * 0.35,
                    (mouthW / 2) * (0.85 + currentLipWidth * 0.15),
                    openDist * 0.6,
                    0,
                    0,
                    Math.PI * 2
                );
                ctx.fillStyle = '#1e0505';
                ctx.fill();

                // Subtle Pink Tongue Peak
                if (openDist > 3) {
                    ctx.beginPath();
                    ctx.ellipse(
                        width / 2,
                        mouthY + mouthH * 0.35 + openDist * 0.2,
                        (mouthW / 3) * 0.7,
                        openDist * 0.25,
                        0,
                        0,
                        Math.PI
                    );
                    ctx.fillStyle = '#9f3a4b';
                    ctx.fill();
                }
                ctx.restore();

                // Warp Lower Lip & Chin down naturally
                ctx.save();
                ctx.beginPath();
                ctx.rect(0, mouthY + mouthH * 0.3, width, height - (mouthY + mouthH * 0.3));
                ctx.clip();

                ctx.drawImage(
                    img,
                    0,
                    mouthY + mouthH * 0.3,
                    width,
                    height - (mouthY + mouthH * 0.3),
                    0,
                    mouthY + mouthH * 0.3 + openDist,
                    width,
                    height - (mouthY + mouthH * 0.3)
                );
                ctx.restore();
            }

            // 6. Natural Eyelid Blink Overlay
            if (blinkFactor > 0.05) {
                const eyeY = height * 0.38;
                const eyeH = height * 0.06;
                const blinkH = eyeH * blinkFactor;

                ctx.save();
                ctx.fillStyle = 'rgba(30, 20, 25, 0.75)';

                // Left Eye Eyelid
                ctx.beginPath();
                ctx.ellipse(width * 0.36, eyeY + eyeH / 2, width * 0.09, blinkH, 0, 0, Math.PI * 2);
                ctx.fill();

                // Right Eye Eyelid
                ctx.beginPath();
                ctx.ellipse(width * 0.64, eyeY + eyeH / 2, width * 0.09, blinkH, 0, 0, Math.PI * 2);
                ctx.fill();

                ctx.restore();
            }

            ctx.restore();

            animFrameRef.current = requestAnimationFrame(render);
        };

        animFrameRef.current = requestAnimationFrame(render);

        return () => {
            if (animFrameRef.current) {
                cancelAnimationFrame(animFrameRef.current);
            }
        };
    }, [audioAnalyser, isSpeaking]);

    return (
        <div className={`relative rounded-full overflow-hidden border-2 border-white/40 shadow-[0_0_30px_rgba(255,255,255,0.4)] ${className}`}>
            <canvas
                ref={canvasRef}
                width={size}
                height={size}
                className="w-full h-full object-cover block"
            />
        </div>
    );
}
