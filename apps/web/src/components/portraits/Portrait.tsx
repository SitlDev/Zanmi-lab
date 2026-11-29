import { motion, AnimatePresence } from 'framer-motion';
import { Portrait as PortraitType, SkinTone } from '@zanmi/core/types/portrait';
import { cn } from '@/lib/utils';

interface PortraitProps {
    portrait: PortraitType;
    mood?: 'calm' | 'hurt' | 'vulnerable' | 'intimate' | 'defensive' | 'playful' | 'distant';
    className?: string;
}

const SKIN_COLOR_MAP: Record<SkinTone, string> = {
    fair: '#FFE0BD',
    medium: '#EAC086',
    tan: '#C68642',
    brown: '#8D5524',
    deep: '#3D2B1F',
};

export const Portrait: React.FC<PortraitProps> = ({ portrait, mood = 'calm', className }) => {
    const defaultPortrait: PortraitType = {
        id: 'default',
        gender: 'f',
        skin: 'fair',
        hair: '#4A3728',
        hairStyle: 'short',
        features: 'soft',
    };
    
    const activePortrait = portrait || defaultPortrait;
    const { skin, hair, hairStyle, features } = activePortrait;
    const skinColor = SKIN_COLOR_MAP[skin] || SKIN_COLOR_MAP.fair;

    // Helper to darken skin tone for shadows/gradients
    const darken = (color: string, amount: number) => {
        const hex = color.replace('#', '');
        const r = parseInt(hex.substring(0, 2), 16);
        const g = parseInt(hex.substring(2, 4), 16);
        const b = parseInt(hex.substring(4, 6), 16);
        return `rgb(${Math.max(0, r - amount)}, ${Math.max(0, g - amount)}, ${Math.max(0, b - amount)})`;
    };

    return (
        <div className={cn("relative aspect-square overflow-hidden rounded-full shadow-inner bg-surface/30 group", className)}>
            {activePortrait.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={activePortrait.imageUrl} alt="Partner" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
            ) : (
                <svg viewBox="0 0 200 200" className="w-full h-full drop-shadow-xl transition-transform duration-700 group-hover:scale-105">
                    <defs>
                        <radialGradient id={`skinGrad-${activePortrait.id}`} cx="50%" cy="40%" r="60%">
                            <stop offset="0%" stopColor={skinColor} />
                            <stop offset="100%" stopColor={darken(skinColor, 35)} />
                        </radialGradient>
                        <filter id={`shadowFilter-${activePortrait.id}`}>
                            <feDropShadow dx="0" dy="2" stdDeviation="3" floodOpacity="0.2" />
                        </filter>
                    </defs>

                    {/* Body/Shoulders */}
                    <path
                        d="M40,190 Q40,140 100,140 Q160,140 160,190 L160,200 L40,200 Z"
                        fill="var(--color-surface)"
                        className="opacity-40"
                    />

                    {/* Neck */}
                    <rect x="85" y="130" width="30" height="25" fill={darken(skinColor, 20)} />

                    {/* Face Shape */}
                    <path
                        d={features === 'delicate' || features === 'refined' || features === 'soft'
                            ? "M100,40 Q145,40 145,95 Q145,150 100,150 Q55,150 55,95 Q55,40 100,40"
                            : "M100,40 Q150,40 140,100 Q130,150 100,150 Q70,150 60,100 Q50,40 100,40"}
                        fill={`url(#skinGrad-${activePortrait.id})`}
                    />

                    {/* Eyes - Dynamic */}
                    <g fill="rgba(0,0,0,0.6)">
                        <motion.circle
                            cx="80"
                            cy={mood === 'hurt' ? 96 : 95}
                            r={mood === 'vulnerable' || mood === 'intimate' ? 4 : 3.5}
                            animate={{
                                r: mood === 'vulnerable' || mood === 'intimate' ? 4 : 3.5,
                                cy: mood === 'hurt' ? 96 : 95
                            }}
                        />
                        <motion.circle
                            cx="120"
                            cy={mood === 'hurt' ? 96 : 95}
                            r={mood === 'vulnerable' || mood === 'intimate' ? 4 : 3.5}
                            animate={{
                                r: mood === 'vulnerable' || mood === 'intimate' ? 4 : 3.5,
                                cy: mood === 'hurt' ? 96 : 95
                            }}
                        />
                    </g>

                    {/* Nose */}
                    <path
                        d="M100,105 Q105,115 100,118"
                        fill="none"
                        stroke="rgba(0,0,0,0.15)"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                    />

                    {/* Mouth - Emotional */}
                    <motion.path
                        d={mood === 'playful' || mood === 'calm' || mood === 'intimate'
                            ? "M85,130 Q100,138 115,130"
                            : mood === 'hurt' || mood === 'defensive' || mood === 'distant'
                                ? "M85,134 Q100,128 115,134"
                                : "M88,132 Q100,134 112,132"}
                        animate={{
                            d: mood === 'playful' || mood === 'calm' || mood === 'intimate'
                                ? "M85,130 Q100,138 115,130" // Smile
                                : mood === 'hurt' || mood === 'defensive' || mood === 'distant'
                                    ? "M85,134 Q100,128 115,134" // Frown/Tight
                                    : "M88,132 Q100,134 112,132" // Neutral
                        }}
                        fill="none"
                        stroke="rgba(0,0,0,0.2)"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                    />

                    {/* Blush Overlay */}
                    <AnimatePresence>
                        {(mood === 'vulnerable' || mood === 'intimate') && (
                            <motion.g
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 0.3 }}
                                exit={{ opacity: 0 }}
                                fill="rgba(255,100,100,0.3)"
                            >
                                <circle cx="70" cy="110" r="10" filter="blur(5px)" />
                                <circle cx="130" cy="110" r="10" filter="blur(5px)" />
                            </motion.g>
                        )}
                    </AnimatePresence>

                    {/* Hair */}
                    <path
                        d={getHairPath(hairStyle)}
                        fill={hair}
                        filter={`url(#shadowFilter-${activePortrait.id})`}
                        className="transition-all duration-500"
                    />
                </svg>
            )}
            <div className="absolute inset-0 bg-gradient-to-tr from-accent-primary/5 to-transparent pointer-events-none" />
        </div>
    );
};

function getHairPath(style: string): string {
    switch (style) {
        case 'long': return "M55,95 Q55,30 100,30 Q145,30 145,95 L155,165 Q100,155 45,165 Z";
        case 'short': return "M60,80 Q60,30 100,30 Q140,30 140,80 L140,100 Q100,90 60,100 Z";
        case 'buzz': return "M65,70 Q65,40 100,40 Q135,40 135,70 L130,85 Q100,75 70,85 Z";
        case 'fade': return "M65,70 Q65,30 100,30 Q135,30 135,70 L130,85 Q100,80 70,85 Z";
        case 'bob': return "M55,80 Q55,30 100,30 Q145,30 145,80 L150,135 Q100,125 50,135 Z";
        case 'wavy': return "M50,90 Q50,20 100,20 Q150,20 150,90 L160,155 Q100,165 40,155 Z";
        case 'coils': return "M50,90 Q50,20 100,20 Q150,20 150,90 L160,155 Q100,165 40,155 Z";
        case 'swept': return "M65,70 Q65,30 100,30 Q135,30 135,70 L130,85 Q100,75 70,85 Z";
        default: return "M65,70 Q65,30 100,30 Q135,30 135,70 L130,85 Q100,75 70,85 Z";
    }
}
