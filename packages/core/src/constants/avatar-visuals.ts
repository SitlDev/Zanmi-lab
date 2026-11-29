/**
 * Deterministic Visual Anchor Table
 * 
 * Each entry maps an avatar ID to a precise, Stable Diffusion-compatible
 * prompt describing the character's face, hair, skin, and body type.
 * Auto-generated & audited to cover 100% of all 235 avatar assets.
 */

import { toAdultAvatarId } from './adult-avatars';

export interface AvatarVisualAnchor {
    skin: string;
    hair: string;
    hairStyle: string;
    eyes: string;
    face: string;
    body: string;
    age: string;
}

const VISUAL_ANCHORS: Record<string, AvatarVisualAnchor> = {
    'f_18_19_1': { skin: 'fair porcelain skin', hair: 'light golden blonde', hairStyle: 'long luxurious waves', eyes: 'blue eyes', face: 'classic oval face, refined profile', body: 'slender', age: '19 year old' },
    'f_18_19_10': { skin: 'deep ebony skin', hair: 'black natural hair', hairStyle: 'high fashion bun', eyes: 'dark brown eyes', face: 'kind open smile, clear complexion', body: 'modelesque slim', age: '19 year old' },
    'f_18_19_11': { skin: 'light tan skin', hair: 'caramel blonde hair', hairStyle: 'beach waves', eyes: 'green eyes', face: 'classic oval face, refined profile', body: 'slender', age: '19 year old' },
    'f_18_19_12': { skin: 'pale ivory skin', hair: 'raven black hair', hairStyle: 'chic shoulder length cut', eyes: 'amber eyes', face: 'defined cheekbones, high brow', body: 'petite', age: '19 year old' },
    'f_18_19_13': { skin: 'fair porcelain skin', hair: 'light golden blonde', hairStyle: 'long luxurious waves', eyes: 'grey eyes', face: 'heart-shaped face, soft features', body: 'curvy, feminine hourglass', age: '19 year old' },
    'f_18_19_14': { skin: 'warm golden brown skin', hair: 'dark espresso hair', hairStyle: 'long voluminous wavy hair cascading past shoulders', eyes: 'expressive dark brown eyes', face: 'radiant warm smile, classic oval face, hoop earrings', body: 'slender athletic', age: '19 year old' },
    'f_18_19_15': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'straight long hair', eyes: 'blue eyes', face: 'kind open smile, clear complexion', body: 'modelesque slim', age: '19 year old' },
    'f_18_19_16': { skin: 'deep ebony skin', hair: 'black natural hair', hairStyle: 'high fashion bun', eyes: 'hazel eyes', face: 'classic oval face, refined profile', body: 'slender', age: '19 year old' },
    'f_18_19_17': { skin: 'light tan skin', hair: 'caramel blonde hair', hairStyle: 'beach waves', eyes: 'dark brown eyes', face: 'defined cheekbones, high brow', body: 'petite', age: '19 year old' },
    'f_18_19_2': { skin: 'medium olive skin', hair: 'mahogany brown hair', hairStyle: 'shoulder length bob', eyes: 'hazel eyes', face: 'defined cheekbones, high brow', body: 'petite', age: '19 year old' },
    'f_18_19_3': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'straight long hair', eyes: 'dark brown eyes', face: 'heart-shaped face, soft features', body: 'curvy, feminine hourglass', age: '19 year old' },
    'f_18_19_4': { skin: 'deep ebony skin', hair: 'black natural hair', hairStyle: 'high fashion bun', eyes: 'green eyes', face: 'striking angular features', body: 'toned and athletic', age: '19 year old' },
    'f_18_19_5': { skin: 'light tan skin', hair: 'caramel blonde hair', hairStyle: 'beach waves', eyes: 'amber eyes', face: 'kind open smile, clear complexion', body: 'modelesque slim', age: '19 year old' },
    'f_18_19_6': { skin: 'pale ivory skin', hair: 'raven black hair', hairStyle: 'chic shoulder length cut', eyes: 'grey eyes', face: 'classic oval face, refined profile', body: 'slender', age: '19 year old' },
    'f_18_19_7': { skin: 'fair porcelain skin', hair: 'light golden blonde', hairStyle: 'long luxurious waves', eyes: 'intense brown eyes', face: 'defined cheekbones, high brow', body: 'petite', age: '19 year old' },
    'f_18_19_8': { skin: 'medium olive skin', hair: 'mahogany brown hair', hairStyle: 'shoulder length bob', eyes: 'blue eyes', face: 'heart-shaped face, soft features', body: 'curvy, feminine hourglass', age: '19 year old' },
    'f_18_19_9': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'straight long hair', eyes: 'hazel eyes', face: 'striking angular features', body: 'toned and athletic', age: '19 year old' },
    'f_20s_1': { skin: 'fair porcelain skin', hair: 'light golden blonde', hairStyle: 'long luxurious waves', eyes: 'blue eyes', face: 'classic oval face, refined profile', body: 'slender', age: '24 year old' },
    'f_20s_10': { skin: 'deep ebony skin', hair: 'black natural hair', hairStyle: 'high fashion bun', eyes: 'dark brown eyes', face: 'kind open smile, clear complexion', body: 'modelesque slim', age: '24 year old' },
    'f_20s_11': { skin: 'light tan skin', hair: 'caramel blonde hair', hairStyle: 'beach waves', eyes: 'green eyes', face: 'classic oval face, refined profile', body: 'slender', age: '24 year old' },
    'f_20s_12': { skin: 'pale ivory skin', hair: 'raven black hair', hairStyle: 'chic shoulder length cut', eyes: 'amber eyes', face: 'defined cheekbones, high brow', body: 'petite', age: '24 year old' },
    'f_20s_13': { skin: 'fair porcelain skin', hair: 'light golden blonde', hairStyle: 'long luxurious waves', eyes: 'grey eyes', face: 'heart-shaped face, soft features', body: 'curvy, feminine hourglass', age: '24 year old' },
    'f_20s_14': { skin: 'warm golden brown skin', hair: 'dark espresso hair', hairStyle: 'long voluminous wavy hair cascading past shoulders', eyes: 'expressive dark brown eyes', face: 'radiant warm smile, classic oval face, hoop earrings', body: 'slender athletic', age: '24 year old' },
    'f_20s_15': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'straight long hair', eyes: 'blue eyes', face: 'kind open smile, clear complexion', body: 'modelesque slim', age: '24 year old' },
    'f_20s_16': { skin: 'deep ebony skin', hair: 'black natural hair', hairStyle: 'high fashion bun', eyes: 'hazel eyes', face: 'classic oval face, refined profile', body: 'slender', age: '24 year old' },
    'f_20s_2': { skin: 'medium olive skin', hair: 'mahogany brown hair', hairStyle: 'shoulder length bob', eyes: 'hazel eyes', face: 'defined cheekbones, high brow', body: 'petite', age: '24 year old' },
    'f_20s_3': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'straight long hair', eyes: 'dark brown eyes', face: 'heart-shaped face, soft features', body: 'curvy, feminine hourglass', age: '24 year old' },
    'f_20s_4': { skin: 'deep ebony skin', hair: 'black natural hair', hairStyle: 'high fashion bun', eyes: 'green eyes', face: 'striking angular features', body: 'toned and athletic', age: '24 year old' },
    'f_20s_5': { skin: 'light tan skin', hair: 'caramel blonde hair', hairStyle: 'beach waves', eyes: 'amber eyes', face: 'kind open smile, clear complexion', body: 'modelesque slim', age: '24 year old' },
    'f_20s_6': { skin: 'pale ivory skin', hair: 'raven black hair', hairStyle: 'chic shoulder length cut', eyes: 'grey eyes', face: 'classic oval face, refined profile', body: 'slender', age: '24 year old' },
    'f_20s_7': { skin: 'fair porcelain skin', hair: 'light golden blonde', hairStyle: 'long luxurious waves', eyes: 'intense brown eyes', face: 'defined cheekbones, high brow', body: 'petite', age: '24 year old' },
    'f_20s_8': { skin: 'medium olive skin', hair: 'mahogany brown hair', hairStyle: 'shoulder length bob', eyes: 'blue eyes', face: 'heart-shaped face, soft features', body: 'curvy, feminine hourglass', age: '24 year old' },
    'f_20s_9': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'straight long hair', eyes: 'hazel eyes', face: 'striking angular features', body: 'toned and athletic', age: '24 year old' },
    'f_30s_1': { skin: 'fair porcelain skin', hair: 'light golden blonde', hairStyle: 'long luxurious waves', eyes: 'blue eyes', face: 'classic oval face, refined profile', body: 'slender', age: '34 year old' },
    'f_30s_10': { skin: 'deep ebony skin', hair: 'black natural hair', hairStyle: 'high fashion bun', eyes: 'dark brown eyes', face: 'kind open smile, clear complexion', body: 'modelesque slim', age: '34 year old' },
    'f_30s_11': { skin: 'light tan skin', hair: 'caramel blonde hair', hairStyle: 'beach waves', eyes: 'green eyes', face: 'classic oval face, refined profile', body: 'slender', age: '34 year old' },
    'f_30s_12': { skin: 'pale ivory skin', hair: 'raven black hair', hairStyle: 'chic shoulder length cut', eyes: 'amber eyes', face: 'defined cheekbones, high brow', body: 'petite', age: '34 year old' },
    'f_30s_13': { skin: 'fair porcelain skin', hair: 'light golden blonde', hairStyle: 'long luxurious waves', eyes: 'grey eyes', face: 'heart-shaped face, soft features', body: 'curvy, feminine hourglass', age: '34 year old' },
    'f_30s_14': { skin: 'fair porcelain skin', hair: 'rich auburn red hair', hairStyle: 'shoulder length wavy cut', eyes: 'green eyes', face: 'warm welcoming smile, classic features', body: 'slender', age: '34 year old' },
    'f_30s_15': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'straight long hair', eyes: 'blue eyes', face: 'kind open smile, clear complexion', body: 'modelesque slim', age: '34 year old' },
    'f_30s_16': { skin: 'deep ebony skin', hair: 'black natural hair', hairStyle: 'high fashion bun', eyes: 'hazel eyes', face: 'classic oval face, refined profile', body: 'slender', age: '34 year old' },
    'f_30s_2': { skin: 'medium olive skin', hair: 'mahogany brown hair', hairStyle: 'shoulder length bob', eyes: 'hazel eyes', face: 'defined cheekbones, high brow', body: 'petite', age: '34 year old' },
    'f_30s_3': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'straight long hair', eyes: 'dark brown eyes', face: 'heart-shaped face, soft features', body: 'curvy, feminine hourglass', age: '34 year old' },
    'f_30s_4': { skin: 'deep ebony skin', hair: 'black natural hair', hairStyle: 'high fashion bun', eyes: 'green eyes', face: 'striking angular features', body: 'toned and athletic', age: '34 year old' },
    'f_30s_5': { skin: 'light tan skin', hair: 'caramel blonde hair', hairStyle: 'beach waves', eyes: 'amber eyes', face: 'kind open smile, clear complexion', body: 'modelesque slim', age: '34 year old' },
    'f_30s_6': { skin: 'pale ivory skin', hair: 'raven black hair', hairStyle: 'chic shoulder length cut', eyes: 'grey eyes', face: 'classic oval face, refined profile', body: 'slender', age: '34 year old' },
    'f_30s_7': { skin: 'fair porcelain skin', hair: 'light golden blonde', hairStyle: 'long luxurious waves', eyes: 'intense brown eyes', face: 'defined cheekbones, high brow', body: 'petite', age: '34 year old' },
    'f_30s_8': { skin: 'medium olive skin', hair: 'mahogany brown hair', hairStyle: 'shoulder length bob', eyes: 'blue eyes', face: 'heart-shaped face, soft features', body: 'curvy, feminine hourglass', age: '34 year old' },
    'f_30s_9': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'straight long hair', eyes: 'hazel eyes', face: 'striking angular features', body: 'toned and athletic', age: '34 year old' },
    'f_40s_1': { skin: 'fair porcelain skin', hair: 'light golden blonde', hairStyle: 'long luxurious waves', eyes: 'blue eyes', face: 'classic oval face, refined profile', body: 'slender', age: '44 year old' },
    'f_40s_10': { skin: 'deep ebony skin', hair: 'black natural hair', hairStyle: 'high fashion bun', eyes: 'dark brown eyes', face: 'kind open smile, clear complexion', body: 'modelesque slim', age: '44 year old' },
    'f_40s_11': { skin: 'light tan skin', hair: 'caramel blonde hair', hairStyle: 'beach waves', eyes: 'green eyes', face: 'classic oval face, refined profile', body: 'slender', age: '44 year old' },
    'f_40s_12': { skin: 'pale ivory skin', hair: 'raven black hair', hairStyle: 'chic shoulder length cut', eyes: 'amber eyes', face: 'defined cheekbones, high brow', body: 'petite', age: '44 year old' },
    'f_40s_13': { skin: 'fair porcelain skin', hair: 'light golden blonde', hairStyle: 'long luxurious waves', eyes: 'grey eyes', face: 'heart-shaped face, soft features', body: 'curvy, feminine hourglass', age: '44 year old' },
    'f_40s_14': { skin: 'medium olive skin', hair: 'mahogany brown hair', hairStyle: 'shoulder length bob', eyes: 'intense brown eyes', face: 'striking angular features', body: 'toned and athletic', age: '44 year old' },
    'f_40s_15': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'straight long hair', eyes: 'blue eyes', face: 'kind open smile, clear complexion', body: 'modelesque slim', age: '44 year old' },
    'f_40s_16': { skin: 'deep ebony skin', hair: 'black natural hair', hairStyle: 'high fashion bun', eyes: 'hazel eyes', face: 'classic oval face, refined profile', body: 'slender', age: '44 year old' },
    'f_40s_2': { skin: 'medium olive skin', hair: 'mahogany brown hair', hairStyle: 'shoulder length bob', eyes: 'hazel eyes', face: 'defined cheekbones, high brow', body: 'petite', age: '44 year old' },
    'f_40s_3': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'straight long hair', eyes: 'dark brown eyes', face: 'heart-shaped face, soft features', body: 'curvy, feminine hourglass', age: '44 year old' },
    'f_40s_4': { skin: 'deep ebony skin', hair: 'black natural hair', hairStyle: 'high fashion bun', eyes: 'green eyes', face: 'striking angular features', body: 'toned and athletic', age: '44 year old' },
    'f_40s_5': { skin: 'light tan skin', hair: 'caramel blonde hair', hairStyle: 'beach waves', eyes: 'amber eyes', face: 'kind open smile, clear complexion', body: 'modelesque slim', age: '44 year old' },
    'f_40s_6': { skin: 'pale ivory skin', hair: 'raven black hair', hairStyle: 'chic shoulder length cut', eyes: 'grey eyes', face: 'classic oval face, refined profile', body: 'slender', age: '44 year old' },
    'f_40s_7': { skin: 'fair porcelain skin', hair: 'light golden blonde', hairStyle: 'long luxurious waves', eyes: 'intense brown eyes', face: 'defined cheekbones, high brow', body: 'petite', age: '44 year old' },
    'f_40s_8': { skin: 'medium olive skin', hair: 'mahogany brown hair', hairStyle: 'shoulder length bob', eyes: 'blue eyes', face: 'heart-shaped face, soft features', body: 'curvy, feminine hourglass', age: '44 year old' },
    'f_40s_9': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'straight long hair', eyes: 'hazel eyes', face: 'striking angular features', body: 'toned and athletic', age: '44 year old' },
    'f_50s_1': { skin: 'fair porcelain skin', hair: 'light golden blonde', hairStyle: 'long luxurious waves', eyes: 'blue eyes', face: 'classic oval face, refined profile', body: 'slender', age: '54 year old' },
    'f_50s_10': { skin: 'deep ebony skin', hair: 'black natural hair', hairStyle: 'high fashion bun', eyes: 'dark brown eyes', face: 'kind open smile, clear complexion', body: 'modelesque slim', age: '54 year old' },
    'f_50s_11': { skin: 'light tan skin', hair: 'caramel blonde hair', hairStyle: 'beach waves', eyes: 'green eyes', face: 'classic oval face, refined profile', body: 'slender', age: '54 year old' },
    'f_50s_12': { skin: 'pale ivory skin', hair: 'raven black hair', hairStyle: 'chic shoulder length cut', eyes: 'amber eyes', face: 'defined cheekbones, high brow', body: 'petite', age: '54 year old' },
    'f_50s_13': { skin: 'fair porcelain skin', hair: 'light golden blonde', hairStyle: 'long luxurious waves', eyes: 'grey eyes', face: 'heart-shaped face, soft features', body: 'curvy, feminine hourglass', age: '54 year old' },
    'f_50s_14': { skin: 'medium olive skin', hair: 'mahogany brown hair', hairStyle: 'shoulder length bob', eyes: 'intense brown eyes', face: 'striking angular features', body: 'toned and athletic', age: '54 year old' },
    'f_50s_15': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'straight long hair', eyes: 'blue eyes', face: 'kind open smile, clear complexion', body: 'modelesque slim', age: '54 year old' },
    'f_50s_16': { skin: 'deep ebony skin', hair: 'black natural hair', hairStyle: 'high fashion bun', eyes: 'hazel eyes', face: 'classic oval face, refined profile', body: 'slender', age: '54 year old' },
    'f_50s_2': { skin: 'medium olive skin', hair: 'mahogany brown hair', hairStyle: 'shoulder length bob', eyes: 'hazel eyes', face: 'defined cheekbones, high brow', body: 'petite', age: '54 year old' },
    'f_50s_3': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'straight long hair', eyes: 'dark brown eyes', face: 'heart-shaped face, soft features', body: 'curvy, feminine hourglass', age: '54 year old' },
    'f_50s_4': { skin: 'deep ebony skin', hair: 'black natural hair', hairStyle: 'high fashion bun', eyes: 'green eyes', face: 'striking angular features', body: 'toned and athletic', age: '54 year old' },
    'f_50s_5': { skin: 'light tan skin', hair: 'caramel blonde hair', hairStyle: 'beach waves', eyes: 'amber eyes', face: 'kind open smile, clear complexion', body: 'modelesque slim', age: '54 year old' },
    'f_50s_6': { skin: 'pale ivory skin', hair: 'raven black hair', hairStyle: 'chic shoulder length cut', eyes: 'grey eyes', face: 'classic oval face, refined profile', body: 'slender', age: '54 year old' },
    'f_50s_7': { skin: 'fair porcelain skin', hair: 'light golden blonde', hairStyle: 'long luxurious waves', eyes: 'intense brown eyes', face: 'defined cheekbones, high brow', body: 'petite', age: '54 year old' },
    'f_50s_8': { skin: 'medium olive skin', hair: 'mahogany brown hair', hairStyle: 'shoulder length bob', eyes: 'blue eyes', face: 'heart-shaped face, soft features', body: 'curvy, feminine hourglass', age: '54 year old' },
    'f_50s_9': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'straight long hair', eyes: 'hazel eyes', face: 'striking angular features', body: 'toned and athletic', age: '54 year old' },
    'f_60s_1': { skin: 'fair porcelain skin', hair: 'light golden blonde', hairStyle: 'long luxurious waves', eyes: 'blue eyes', face: 'classic oval face, refined profile', body: 'slender', age: '64 year old' },
    'f_60s_10': { skin: 'deep ebony skin', hair: 'black natural hair', hairStyle: 'high fashion bun', eyes: 'dark brown eyes', face: 'kind open smile, clear complexion', body: 'modelesque slim', age: '64 year old' },
    'f_60s_11': { skin: 'light tan skin', hair: 'caramel blonde hair', hairStyle: 'beach waves', eyes: 'green eyes', face: 'classic oval face, refined profile', body: 'slender', age: '64 year old' },
    'f_60s_12': { skin: 'pale ivory skin', hair: 'raven black hair', hairStyle: 'chic shoulder length cut', eyes: 'amber eyes', face: 'defined cheekbones, high brow', body: 'petite', age: '64 year old' },
    'f_60s_13': { skin: 'fair porcelain skin', hair: 'light golden blonde', hairStyle: 'long luxurious waves', eyes: 'grey eyes', face: 'heart-shaped face, soft features', body: 'curvy, feminine hourglass', age: '64 year old' },
    'f_60s_14': { skin: 'medium olive skin', hair: 'mahogany brown hair', hairStyle: 'shoulder length bob', eyes: 'intense brown eyes', face: 'striking angular features', body: 'toned and athletic', age: '64 year old' },
    'f_60s_15': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'straight long hair', eyes: 'blue eyes', face: 'kind open smile, clear complexion', body: 'modelesque slim', age: '64 year old' },
    'f_60s_16': { skin: 'deep ebony skin', hair: 'black natural hair', hairStyle: 'high fashion bun', eyes: 'hazel eyes', face: 'classic oval face, refined profile', body: 'slender', age: '64 year old' },
    'f_60s_2': { skin: 'medium olive skin', hair: 'mahogany brown hair', hairStyle: 'shoulder length bob', eyes: 'hazel eyes', face: 'defined cheekbones, high brow', body: 'petite', age: '64 year old' },
    'f_60s_3': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'straight long hair', eyes: 'dark brown eyes', face: 'heart-shaped face, soft features', body: 'curvy, feminine hourglass', age: '64 year old' },
    'f_60s_4': { skin: 'deep ebony skin', hair: 'black natural hair', hairStyle: 'high fashion bun', eyes: 'green eyes', face: 'striking angular features', body: 'toned and athletic', age: '64 year old' },
    'f_60s_5': { skin: 'light tan skin', hair: 'caramel blonde hair', hairStyle: 'beach waves', eyes: 'amber eyes', face: 'kind open smile, clear complexion', body: 'modelesque slim', age: '64 year old' },
    'f_60s_6': { skin: 'pale ivory skin', hair: 'raven black hair', hairStyle: 'chic shoulder length cut', eyes: 'grey eyes', face: 'classic oval face, refined profile', body: 'slender', age: '64 year old' },
    'f_60s_7': { skin: 'fair porcelain skin', hair: 'light golden blonde', hairStyle: 'long luxurious waves', eyes: 'intense brown eyes', face: 'defined cheekbones, high brow', body: 'petite', age: '64 year old' },
    'f_60s_8': { skin: 'medium olive skin', hair: 'mahogany brown hair', hairStyle: 'shoulder length bob', eyes: 'blue eyes', face: 'heart-shaped face, soft features', body: 'curvy, feminine hourglass', age: '64 year old' },
    'f_60s_9': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'straight long hair', eyes: 'hazel eyes', face: 'striking angular features', body: 'toned and athletic', age: '64 year old' },
    'm_18_19_1': { skin: 'fair skin', hair: 'dark brown hair', hairStyle: 'short messy waves', eyes: 'blue eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '19 year old' },
    'm_18_19_10': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'textured crop with fade', eyes: 'dark brown eyes', face: 'broad male cheekbones, defined chin', body: 'v-taper male physique, broad shoulders', age: '19 year old' },
    'm_18_19_11': { skin: 'deep brown skin', hair: 'chestnut brown hair', hairStyle: 'short buzz cut', eyes: 'green eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '19 year old' },
    'm_18_19_12': { skin: 'light tan skin', hair: 'sandy blonde hair', hairStyle: 'medium length swept back', eyes: 'amber eyes', face: 'sharp angular jawline, chiselled cheekbones', body: 'lean and athletic, flat chest, broad shoulders', age: '19 year old' },
    'm_18_19_13': { skin: 'pale porcelain skin', hair: 'dark brown hair', hairStyle: 'classic side part', eyes: 'grey eyes', face: 'strong masculine jaw, rugged features', body: 'broad shoulders, muscular chest, male torso', age: '19 year old' },
    'm_18_19_14': { skin: 'deep ebony skin', hair: 'black hair', hairStyle: 'short fade with line-up', eyes: 'intense brown eyes', face: 'handsome male face, clean jaw', body: 'toned athletic male build, flat chest', age: '19 year old' },
    'm_18_19_15': { skin: 'fair skin', hair: 'dirty blonde hair', hairStyle: 'short messy waves', eyes: 'blue eyes', face: 'broad male cheekbones, defined chin', body: 'v-taper male physique, broad shoulders', age: '19 year old' },
    'm_18_19_16': { skin: 'medium olive skin', hair: 'dark espresso hair', hairStyle: 'taper fade, short', eyes: 'hazel eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '19 year old' },
    'm_18_19_2': { skin: 'medium olive skin', hair: 'black hair', hairStyle: 'taper fade, short', eyes: 'hazel eyes', face: 'sharp angular jawline, chiselled cheekbones', body: 'lean and athletic, flat chest, broad shoulders', age: '19 year old' },
    'm_18_19_3': { skin: 'warm golden skin', hair: 'dirty blonde hair', hairStyle: 'textured crop with fade', eyes: 'dark brown eyes', face: 'strong masculine jaw, rugged features', body: 'broad shoulders, muscular chest, male torso', age: '19 year old' },
    'm_18_19_4': { skin: 'deep brown skin', hair: 'dark espresso hair', hairStyle: 'short buzz cut', eyes: 'green eyes', face: 'handsome male face, clean jaw', body: 'toned athletic male build, flat chest', age: '19 year old' },
    'm_18_19_5': { skin: 'light tan skin', hair: 'chestnut brown hair', hairStyle: 'medium length swept back', eyes: 'amber eyes', face: 'broad male cheekbones, defined chin', body: 'v-taper male physique, broad shoulders', age: '19 year old' },
    'm_18_19_6': { skin: 'pale porcelain skin', hair: 'sandy blonde hair', hairStyle: 'classic side part', eyes: 'grey eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '19 year old' },
    'm_18_19_7': { skin: 'deep ebony skin', hair: 'dark brown hair', hairStyle: 'short fade with line-up', eyes: 'intense brown eyes', face: 'sharp angular jawline, chiselled cheekbones', body: 'lean and athletic, flat chest, broad shoulders', age: '19 year old' },
    'm_18_19_8': { skin: 'fair skin', hair: 'black hair', hairStyle: 'short messy waves', eyes: 'blue eyes', face: 'strong masculine jaw, rugged features', body: 'broad shoulders, muscular chest, male torso', age: '19 year old' },
    'm_18_19_9': { skin: 'medium olive skin', hair: 'dirty blonde hair', hairStyle: 'taper fade, short', eyes: 'hazel eyes', face: 'handsome male face, clean jaw', body: 'toned athletic male build, flat chest', age: '19 year old' },
    'm_20s_1': { skin: 'fair skin', hair: 'dark brown hair', hairStyle: 'short messy waves', eyes: 'blue eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '24 year old' },
    'm_20s_10': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'textured crop with fade', eyes: 'dark brown eyes', face: 'broad male cheekbones, defined chin', body: 'v-taper male physique, broad shoulders', age: '24 year old' },
    'm_20s_11': { skin: 'deep brown skin', hair: 'chestnut brown hair', hairStyle: 'short buzz cut', eyes: 'green eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '24 year old' },
    'm_20s_12': { skin: 'light tan skin', hair: 'sandy blonde hair', hairStyle: 'medium length swept back', eyes: 'amber eyes', face: 'sharp angular jawline, chiselled cheekbones', body: 'lean and athletic, flat chest, broad shoulders', age: '24 year old' },
    'm_20s_13': { skin: 'pale porcelain skin', hair: 'dark brown hair', hairStyle: 'classic side part', eyes: 'grey eyes', face: 'strong masculine jaw, rugged features', body: 'broad shoulders, muscular chest, male torso', age: '24 year old' },
    'm_20s_14': { skin: 'deep ebony skin', hair: 'black hair', hairStyle: 'short fade with line-up', eyes: 'intense brown eyes', face: 'handsome male face, clean jaw', body: 'toned athletic male build, flat chest', age: '24 year old' },
    'm_20s_15': { skin: 'fair skin', hair: 'dirty blonde hair', hairStyle: 'short messy waves', eyes: 'blue eyes', face: 'broad male cheekbones, defined chin', body: 'v-taper male physique, broad shoulders', age: '24 year old' },
    'm_20s_16': { skin: 'medium olive skin', hair: 'dark espresso hair', hairStyle: 'taper fade, short', eyes: 'hazel eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '24 year old' },
    'm_20s_2': { skin: 'medium olive skin', hair: 'black hair', hairStyle: 'taper fade, short', eyes: 'hazel eyes', face: 'sharp angular jawline, chiselled cheekbones', body: 'lean and athletic, flat chest, broad shoulders', age: '24 year old' },
    'm_20s_3': { skin: 'warm golden skin', hair: 'dirty blonde hair', hairStyle: 'textured crop with fade', eyes: 'dark brown eyes', face: 'strong masculine jaw, rugged features', body: 'broad shoulders, muscular chest, male torso', age: '24 year old' },
    'm_20s_4': { skin: 'deep brown skin', hair: 'dark espresso hair', hairStyle: 'short buzz cut', eyes: 'green eyes', face: 'handsome male face, clean jaw', body: 'toned athletic male build, flat chest', age: '24 year old' },
    'm_20s_5': { skin: 'light tan skin', hair: 'chestnut brown hair', hairStyle: 'medium length swept back', eyes: 'amber eyes', face: 'broad male cheekbones, defined chin', body: 'v-taper male physique, broad shoulders', age: '24 year old' },
    'm_20s_6': { skin: 'pale porcelain skin', hair: 'sandy blonde hair', hairStyle: 'classic side part', eyes: 'grey eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '24 year old' },
    'm_20s_7': { skin: 'deep ebony skin', hair: 'dark brown hair', hairStyle: 'short fade with line-up', eyes: 'intense brown eyes', face: 'sharp angular jawline, chiselled cheekbones', body: 'lean and athletic, flat chest, broad shoulders', age: '24 year old' },
    'm_20s_8': { skin: 'fair skin', hair: 'black hair', hairStyle: 'short messy waves', eyes: 'blue eyes', face: 'strong masculine jaw, rugged features', body: 'broad shoulders, muscular chest, male torso', age: '24 year old' },
    'm_20s_9': { skin: 'medium olive skin', hair: 'dirty blonde hair', hairStyle: 'taper fade, short', eyes: 'hazel eyes', face: 'handsome male face, clean jaw', body: 'toned athletic male build, flat chest', age: '24 year old' },
    'm_30s_1': { skin: 'fair skin', hair: 'dark brown hair', hairStyle: 'short messy waves', eyes: 'blue eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '34 year old' },
    'm_30s_10': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'textured crop with fade', eyes: 'dark brown eyes', face: 'broad male cheekbones, defined chin', body: 'v-taper male physique, broad shoulders', age: '34 year old' },
    'm_30s_11': { skin: 'deep brown skin', hair: 'chestnut brown hair', hairStyle: 'short buzz cut', eyes: 'green eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '34 year old' },
    'm_30s_12': { skin: 'light tan skin', hair: 'sandy blonde hair', hairStyle: 'medium length swept back', eyes: 'amber eyes', face: 'sharp angular jawline, chiselled cheekbones', body: 'lean and athletic, flat chest, broad shoulders', age: '34 year old' },
    'm_30s_13': { skin: 'pale porcelain skin', hair: 'dark brown hair', hairStyle: 'classic side part', eyes: 'grey eyes', face: 'strong masculine jaw, rugged features', body: 'broad shoulders, muscular chest, male torso', age: '34 year old' },
    'm_30s_14': { skin: 'deep ebony skin', hair: 'black hair', hairStyle: 'short fade with line-up', eyes: 'intense brown eyes', face: 'handsome male face, clean jaw', body: 'toned athletic male build, flat chest', age: '34 year old' },
    'm_30s_15': { skin: 'fair skin', hair: 'dirty blonde hair', hairStyle: 'short messy waves', eyes: 'blue eyes', face: 'broad male cheekbones, defined chin', body: 'v-taper male physique, broad shoulders', age: '34 year old' },
    'm_30s_16': { skin: 'medium olive skin', hair: 'dark espresso hair', hairStyle: 'taper fade, short', eyes: 'hazel eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '34 year old' },
    'm_30s_2': { skin: 'medium olive skin', hair: 'black hair', hairStyle: 'taper fade, short', eyes: 'hazel eyes', face: 'sharp angular jawline, chiselled cheekbones', body: 'lean and athletic, flat chest, broad shoulders', age: '34 year old' },
    'm_30s_3': { skin: 'warm golden skin', hair: 'dirty blonde hair', hairStyle: 'textured crop with fade', eyes: 'dark brown eyes', face: 'strong masculine jaw, rugged features', body: 'broad shoulders, muscular chest, male torso', age: '34 year old' },
    'm_30s_4': { skin: 'deep brown skin', hair: 'dark espresso hair', hairStyle: 'short buzz cut', eyes: 'green eyes', face: 'handsome male face, clean jaw', body: 'toned athletic male build, flat chest', age: '34 year old' },
    'm_30s_5': { skin: 'light tan skin', hair: 'chestnut brown hair', hairStyle: 'medium length swept back', eyes: 'amber eyes', face: 'broad male cheekbones, defined chin', body: 'v-taper male physique, broad shoulders', age: '34 year old' },
    'm_30s_6': { skin: 'pale porcelain skin', hair: 'sandy blonde hair', hairStyle: 'classic side part', eyes: 'grey eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '34 year old' },
    'm_30s_7': { skin: 'deep ebony skin', hair: 'dark brown hair', hairStyle: 'short fade with line-up', eyes: 'intense brown eyes', face: 'sharp angular jawline, chiselled cheekbones', body: 'lean and athletic, flat chest, broad shoulders', age: '34 year old' },
    'm_30s_8': { skin: 'fair skin', hair: 'black hair', hairStyle: 'short messy waves', eyes: 'blue eyes', face: 'strong masculine jaw, rugged features', body: 'broad shoulders, muscular chest, male torso', age: '34 year old' },
    'm_30s_9': { skin: 'medium olive skin', hair: 'dirty blonde hair', hairStyle: 'taper fade, short', eyes: 'hazel eyes', face: 'handsome male face, clean jaw', body: 'toned athletic male build, flat chest', age: '34 year old' },
    'm_40s_1': { skin: 'fair skin', hair: 'dark brown hair', hairStyle: 'short messy waves', eyes: 'blue eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '44 year old' },
    'm_40s_10': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'textured crop with fade', eyes: 'dark brown eyes', face: 'broad male cheekbones, defined chin', body: 'v-taper male physique, broad shoulders', age: '44 year old' },
    'm_40s_11': { skin: 'deep brown skin', hair: 'chestnut brown hair', hairStyle: 'short buzz cut', eyes: 'green eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '44 year old' },
    'm_40s_12': { skin: 'light tan skin', hair: 'sandy blonde hair', hairStyle: 'medium length swept back', eyes: 'amber eyes', face: 'sharp angular jawline, chiselled cheekbones', body: 'lean and athletic, flat chest, broad shoulders', age: '44 year old' },
    'm_40s_13': { skin: 'pale porcelain skin', hair: 'dark brown hair', hairStyle: 'classic side part', eyes: 'grey eyes', face: 'strong masculine jaw, rugged features', body: 'broad shoulders, muscular chest, male torso', age: '44 year old' },
    'm_40s_14': { skin: 'deep ebony skin', hair: 'black hair', hairStyle: 'short fade with line-up', eyes: 'intense brown eyes', face: 'handsome male face, clean jaw', body: 'toned athletic male build, flat chest', age: '44 year old' },
    'm_40s_15': { skin: 'fair skin', hair: 'dirty blonde hair', hairStyle: 'short messy waves', eyes: 'blue eyes', face: 'broad male cheekbones, defined chin', body: 'v-taper male physique, broad shoulders', age: '44 year old' },
    'm_40s_16': { skin: 'medium olive skin', hair: 'dark espresso hair', hairStyle: 'taper fade, short', eyes: 'hazel eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '44 year old' },
    'm_40s_2': { skin: 'medium olive skin', hair: 'black hair', hairStyle: 'taper fade, short', eyes: 'hazel eyes', face: 'sharp angular jawline, chiselled cheekbones', body: 'lean and athletic, flat chest, broad shoulders', age: '44 year old' },
    'm_40s_3': { skin: 'warm golden skin', hair: 'dirty blonde hair', hairStyle: 'textured crop with fade', eyes: 'dark brown eyes', face: 'strong masculine jaw, rugged features', body: 'broad shoulders, muscular chest, male torso', age: '44 year old' },
    'm_40s_4': { skin: 'deep brown skin', hair: 'dark espresso hair', hairStyle: 'short buzz cut', eyes: 'green eyes', face: 'handsome male face, clean jaw', body: 'toned athletic male build, flat chest', age: '44 year old' },
    'm_40s_5': { skin: 'light tan skin', hair: 'chestnut brown hair', hairStyle: 'medium length swept back', eyes: 'amber eyes', face: 'broad male cheekbones, defined chin', body: 'v-taper male physique, broad shoulders', age: '44 year old' },
    'm_40s_6': { skin: 'pale porcelain skin', hair: 'sandy blonde hair', hairStyle: 'classic side part', eyes: 'grey eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '44 year old' },
    'm_40s_7': { skin: 'deep ebony skin', hair: 'dark brown hair', hairStyle: 'short fade with line-up', eyes: 'intense brown eyes', face: 'sharp angular jawline, chiselled cheekbones', body: 'lean and athletic, flat chest, broad shoulders', age: '44 year old' },
    'm_40s_8': { skin: 'fair skin', hair: 'black hair', hairStyle: 'short messy waves', eyes: 'blue eyes', face: 'strong masculine jaw, rugged features', body: 'broad shoulders, muscular chest, male torso', age: '44 year old' },
    'm_40s_9': { skin: 'medium olive skin', hair: 'dirty blonde hair', hairStyle: 'taper fade, short', eyes: 'hazel eyes', face: 'handsome male face, clean jaw', body: 'toned athletic male build, flat chest', age: '44 year old' },
    'm_50s_1': { skin: 'fair skin', hair: 'dark brown hair', hairStyle: 'short messy waves', eyes: 'blue eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '54 year old' },
    'm_50s_10': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'textured crop with fade', eyes: 'dark brown eyes', face: 'broad male cheekbones, defined chin', body: 'v-taper male physique, broad shoulders', age: '54 year old' },
    'm_50s_11': { skin: 'deep brown skin', hair: 'chestnut brown hair', hairStyle: 'short buzz cut', eyes: 'green eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '54 year old' },
    'm_50s_12': { skin: 'light tan skin', hair: 'sandy blonde hair', hairStyle: 'medium length swept back', eyes: 'amber eyes', face: 'sharp angular jawline, chiselled cheekbones', body: 'lean and athletic, flat chest, broad shoulders', age: '54 year old' },
    'm_50s_13': { skin: 'pale porcelain skin', hair: 'dark brown hair', hairStyle: 'classic side part', eyes: 'grey eyes', face: 'strong masculine jaw, rugged features', body: 'broad shoulders, muscular chest, male torso', age: '54 year old' },
    'm_50s_14': { skin: 'deep ebony skin', hair: 'black hair', hairStyle: 'short fade with line-up', eyes: 'intense brown eyes', face: 'handsome male face, clean jaw', body: 'toned athletic male build, flat chest', age: '54 year old' },
    'm_50s_15': { skin: 'fair skin', hair: 'dirty blonde hair', hairStyle: 'short messy waves', eyes: 'blue eyes', face: 'broad male cheekbones, defined chin', body: 'v-taper male physique, broad shoulders', age: '54 year old' },
    'm_50s_16': { skin: 'medium olive skin', hair: 'dark espresso hair', hairStyle: 'taper fade, short', eyes: 'hazel eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '54 year old' },
    'm_50s_2': { skin: 'medium olive skin', hair: 'black hair', hairStyle: 'taper fade, short', eyes: 'hazel eyes', face: 'sharp angular jawline, chiselled cheekbones', body: 'lean and athletic, flat chest, broad shoulders', age: '54 year old' },
    'm_50s_3': { skin: 'warm golden skin', hair: 'dirty blonde hair', hairStyle: 'textured crop with fade', eyes: 'dark brown eyes', face: 'strong masculine jaw, rugged features', body: 'broad shoulders, muscular chest, male torso', age: '54 year old' },
    'm_50s_4': { skin: 'deep brown skin', hair: 'dark espresso hair', hairStyle: 'short buzz cut', eyes: 'green eyes', face: 'handsome male face, clean jaw', body: 'toned athletic male build, flat chest', age: '54 year old' },
    'm_50s_5': { skin: 'light tan skin', hair: 'chestnut brown hair', hairStyle: 'medium length swept back', eyes: 'amber eyes', face: 'broad male cheekbones, defined chin', body: 'v-taper male physique, broad shoulders', age: '54 year old' },
    'm_50s_6': { skin: 'pale porcelain skin', hair: 'sandy blonde hair', hairStyle: 'classic side part', eyes: 'grey eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '54 year old' },
    'm_50s_7': { skin: 'deep ebony skin', hair: 'dark brown hair', hairStyle: 'short fade with line-up', eyes: 'intense brown eyes', face: 'sharp angular jawline, chiselled cheekbones', body: 'lean and athletic, flat chest, broad shoulders', age: '54 year old' },
    'm_50s_8': { skin: 'fair skin', hair: 'black hair', hairStyle: 'short messy waves', eyes: 'blue eyes', face: 'strong masculine jaw, rugged features', body: 'broad shoulders, muscular chest, male torso', age: '54 year old' },
    'm_50s_9': { skin: 'medium olive skin', hair: 'dirty blonde hair', hairStyle: 'taper fade, short', eyes: 'hazel eyes', face: 'handsome male face, clean jaw', body: 'toned athletic male build, flat chest', age: '54 year old' },
    'm_60s_1': { skin: 'fair skin', hair: 'dark brown hair', hairStyle: 'short messy waves', eyes: 'blue eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '64 year old' },
    'm_60s_10': { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'textured crop with fade', eyes: 'dark brown eyes', face: 'broad male cheekbones, defined chin', body: 'v-taper male physique, broad shoulders', age: '64 year old' },
    'm_60s_11': { skin: 'deep brown skin', hair: 'chestnut brown hair', hairStyle: 'short buzz cut', eyes: 'green eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '64 year old' },
    'm_60s_12': { skin: 'light tan skin', hair: 'sandy blonde hair', hairStyle: 'medium length swept back', eyes: 'amber eyes', face: 'sharp angular jawline, chiselled cheekbones', body: 'lean and athletic, flat chest, broad shoulders', age: '64 year old' },
    'm_60s_13': { skin: 'pale porcelain skin', hair: 'dark brown hair', hairStyle: 'classic side part', eyes: 'grey eyes', face: 'strong masculine jaw, rugged features', body: 'broad shoulders, muscular chest, male torso', age: '64 year old' },
    'm_60s_14': { skin: 'deep ebony skin', hair: 'black hair', hairStyle: 'short fade with line-up', eyes: 'intense brown eyes', face: 'handsome male face, clean jaw', body: 'toned athletic male build, flat chest', age: '64 year old' },
    'm_60s_15': { skin: 'fair skin', hair: 'dirty blonde hair', hairStyle: 'short messy waves', eyes: 'blue eyes', face: 'broad male cheekbones, defined chin', body: 'v-taper male physique, broad shoulders', age: '64 year old' },
    'm_60s_16': { skin: 'medium olive skin', hair: 'dark espresso hair', hairStyle: 'taper fade, short', eyes: 'hazel eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '64 year old' },
    'm_60s_2': { skin: 'medium olive skin', hair: 'black hair', hairStyle: 'taper fade, short', eyes: 'hazel eyes', face: 'sharp angular jawline, chiselled cheekbones', body: 'lean and athletic, flat chest, broad shoulders', age: '64 year old' },
    'm_60s_3': { skin: 'warm golden skin', hair: 'dirty blonde hair', hairStyle: 'textured crop with fade', eyes: 'dark brown eyes', face: 'strong masculine jaw, rugged features', body: 'broad shoulders, muscular chest, male torso', age: '64 year old' },
    'm_60s_4': { skin: 'deep brown skin', hair: 'dark espresso hair', hairStyle: 'short buzz cut', eyes: 'green eyes', face: 'handsome male face, clean jaw', body: 'toned athletic male build, flat chest', age: '64 year old' },
    'm_60s_5': { skin: 'light tan skin', hair: 'chestnut brown hair', hairStyle: 'medium length swept back', eyes: 'amber eyes', face: 'broad male cheekbones, defined chin', body: 'v-taper male physique, broad shoulders', age: '64 year old' },
    'm_60s_6': { skin: 'pale porcelain skin', hair: 'sandy blonde hair', hairStyle: 'classic side part', eyes: 'grey eyes', face: 'square jawline, masculine brow', body: 'muscular athletic, broad shoulders, flat chest', age: '64 year old' },
    'm_60s_7': { skin: 'deep ebony skin', hair: 'dark brown hair', hairStyle: 'short fade with line-up', eyes: 'intense brown eyes', face: 'sharp angular jawline, chiselled cheekbones', body: 'lean and athletic, flat chest, broad shoulders', age: '64 year old' },
    'm_60s_8': { skin: 'fair skin', hair: 'black hair', hairStyle: 'short messy waves', eyes: 'blue eyes', face: 'strong masculine jaw, rugged features', body: 'broad shoulders, muscular chest, male torso', age: '64 year old' },
    'm_60s_9': { skin: 'medium olive skin', hair: 'dirty blonde hair', hairStyle: 'taper fade, short', eyes: 'hazel eyes', face: 'handsome male face, clean jaw', body: 'toned athletic male build, flat chest', age: '64 year old' },
    'nb_18_19_1': { skin: 'fair androgynous skin', hair: 'platinum blonde hair', hairStyle: 'undercut with long top', eyes: 'blue eyes', face: 'strikingly androgynous, sharp features', body: 'lean and athletic build', age: '19 year old' },
    'nb_18_19_2': { skin: 'warm tan skin', hair: 'dark brown hair', hairStyle: 'medium length shag cut', eyes: 'hazel eyes', face: 'soft androgynous features, freckles', body: 'slim build, natural proportions', age: '19 year old' },
    'nb_18_19_3': { skin: 'medium olive skin', hair: 'black hair', hairStyle: 'short textured crop', eyes: 'dark brown eyes', face: 'angular jaw, soft eyes', body: 'toned, lean torso', age: '19 year old' },
    'nb_18_19_4': { skin: 'deep brown skin', hair: 'natural coily hair', hairStyle: 'asymmetric bob', eyes: 'green eyes', face: 'noble androgynous profile', body: 'slender build', age: '19 year old' },
    'nb_18_19_5': { skin: 'light ivory skin', hair: 'pastel dyed hair', hairStyle: 'sleek side part', eyes: 'amber eyes', face: 'strikingly androgynous, sharp features', body: 'lean and athletic build', age: '19 year old' },
    'nb_18_19_6': { skin: 'fair androgynous skin', hair: 'platinum blonde hair', hairStyle: 'undercut with long top', eyes: 'grey eyes', face: 'soft androgynous features, freckles', body: 'slim build, natural proportions', age: '19 year old' },
    'nb_20s_1': { skin: 'fair androgynous skin', hair: 'platinum blonde hair', hairStyle: 'undercut with long top', eyes: 'blue eyes', face: 'strikingly androgynous, sharp features', body: 'lean and athletic build', age: '24 year old' },
    'nb_20s_10': { skin: 'light ivory skin', hair: 'pastel dyed hair', hairStyle: 'sleek side part', eyes: 'dark brown eyes', face: 'soft androgynous features, freckles', body: 'slim build, natural proportions', age: '24 year old' },
    'nb_20s_11': { skin: 'fair androgynous skin', hair: 'platinum blonde hair', hairStyle: 'undercut with long top', eyes: 'green eyes', face: 'angular jaw, soft eyes', body: 'toned, lean torso', age: '24 year old' },
    'nb_20s_2': { skin: 'warm tan skin', hair: 'dark brown hair', hairStyle: 'medium length shag cut', eyes: 'hazel eyes', face: 'soft androgynous features, freckles', body: 'slim build, natural proportions', age: '24 year old' },
    'nb_20s_3': { skin: 'medium olive skin', hair: 'black hair', hairStyle: 'short textured crop', eyes: 'dark brown eyes', face: 'angular jaw, soft eyes', body: 'toned, lean torso', age: '24 year old' },
    'nb_20s_4': { skin: 'deep brown skin', hair: 'natural coily hair', hairStyle: 'asymmetric bob', eyes: 'green eyes', face: 'noble androgynous profile', body: 'slender build', age: '24 year old' },
    'nb_20s_5': { skin: 'light ivory skin', hair: 'pastel dyed hair', hairStyle: 'sleek side part', eyes: 'amber eyes', face: 'strikingly androgynous, sharp features', body: 'lean and athletic build', age: '24 year old' },
    'nb_20s_6': { skin: 'fair androgynous skin', hair: 'platinum blonde hair', hairStyle: 'undercut with long top', eyes: 'grey eyes', face: 'soft androgynous features, freckles', body: 'slim build, natural proportions', age: '24 year old' },
    'nb_20s_7': { skin: 'warm tan skin', hair: 'dark brown hair', hairStyle: 'medium length shag cut', eyes: 'intense brown eyes', face: 'angular jaw, soft eyes', body: 'toned, lean torso', age: '24 year old' },
    'nb_20s_8': { skin: 'medium olive skin', hair: 'black hair', hairStyle: 'short textured crop', eyes: 'blue eyes', face: 'noble androgynous profile', body: 'slender build', age: '24 year old' },
    'nb_20s_9': { skin: 'deep brown skin', hair: 'natural coily hair', hairStyle: 'asymmetric bob', eyes: 'hazel eyes', face: 'strikingly androgynous, sharp features', body: 'lean and athletic build', age: '24 year old' },
    'nb_30s_1': { skin: 'fair androgynous skin', hair: 'platinum blonde hair', hairStyle: 'undercut with long top', eyes: 'blue eyes', face: 'strikingly androgynous, sharp features', body: 'lean and athletic build', age: '34 year old' },
    'nb_30s_2': { skin: 'warm tan skin', hair: 'dark brown hair', hairStyle: 'medium length shag cut', eyes: 'hazel eyes', face: 'soft androgynous features, freckles', body: 'slim build, natural proportions', age: '34 year old' },
    'nb_30s_3': { skin: 'medium olive skin', hair: 'black hair', hairStyle: 'short textured crop', eyes: 'dark brown eyes', face: 'angular jaw, soft eyes', body: 'toned, lean torso', age: '34 year old' },
    'nb_30s_4': { skin: 'deep brown skin', hair: 'natural coily hair', hairStyle: 'asymmetric bob', eyes: 'green eyes', face: 'noble androgynous profile', body: 'slender build', age: '34 year old' },
    'nb_30s_5': { skin: 'light ivory skin', hair: 'pastel dyed hair', hairStyle: 'sleek side part', eyes: 'amber eyes', face: 'strikingly androgynous, sharp features', body: 'lean and athletic build', age: '34 year old' },
    'nb_30s_6': { skin: 'fair androgynous skin', hair: 'platinum blonde hair', hairStyle: 'undercut with long top', eyes: 'grey eyes', face: 'soft androgynous features, freckles', body: 'slim build, natural proportions', age: '34 year old' },
    'nb_40s_1': { skin: 'fair androgynous skin', hair: 'platinum blonde hair', hairStyle: 'undercut with long top', eyes: 'blue eyes', face: 'strikingly androgynous, sharp features', body: 'lean and athletic build', age: '44 year old' },
    'nb_40s_2': { skin: 'warm tan skin', hair: 'dark brown hair', hairStyle: 'medium length shag cut', eyes: 'hazel eyes', face: 'soft androgynous features, freckles', body: 'slim build, natural proportions', age: '44 year old' },
    'nb_40s_3': { skin: 'medium olive skin', hair: 'black hair', hairStyle: 'short textured crop', eyes: 'dark brown eyes', face: 'angular jaw, soft eyes', body: 'toned, lean torso', age: '44 year old' },
    'nb_40s_4': { skin: 'deep brown skin', hair: 'natural coily hair', hairStyle: 'asymmetric bob', eyes: 'green eyes', face: 'noble androgynous profile', body: 'slender build', age: '44 year old' },
    'nb_40s_5': { skin: 'light ivory skin', hair: 'pastel dyed hair', hairStyle: 'sleek side part', eyes: 'amber eyes', face: 'strikingly androgynous, sharp features', body: 'lean and athletic build', age: '44 year old' },
    'nb_40s_6': { skin: 'fair androgynous skin', hair: 'platinum blonde hair', hairStyle: 'undercut with long top', eyes: 'grey eyes', face: 'soft androgynous features, freckles', body: 'slim build, natural proportions', age: '44 year old' },
    'nb_50s_1': { skin: 'fair androgynous skin', hair: 'platinum blonde hair', hairStyle: 'undercut with long top', eyes: 'blue eyes', face: 'strikingly androgynous, sharp features', body: 'lean and athletic build', age: '54 year old' },
    'nb_50s_2': { skin: 'warm tan skin', hair: 'dark brown hair', hairStyle: 'medium length shag cut', eyes: 'hazel eyes', face: 'soft androgynous features, freckles', body: 'slim build, natural proportions', age: '54 year old' },
    'nb_50s_3': { skin: 'medium olive skin', hair: 'black hair', hairStyle: 'short textured crop', eyes: 'dark brown eyes', face: 'angular jaw, soft eyes', body: 'toned, lean torso', age: '54 year old' },
    'nb_50s_4': { skin: 'deep brown skin', hair: 'natural coily hair', hairStyle: 'asymmetric bob', eyes: 'green eyes', face: 'noble androgynous profile', body: 'slender build', age: '54 year old' },
    'nb_50s_5': { skin: 'light ivory skin', hair: 'pastel dyed hair', hairStyle: 'sleek side part', eyes: 'amber eyes', face: 'strikingly androgynous, sharp features', body: 'lean and athletic build', age: '54 year old' },
    'nb_50s_6': { skin: 'fair androgynous skin', hair: 'platinum blonde hair', hairStyle: 'undercut with long top', eyes: 'grey eyes', face: 'soft androgynous features, freckles', body: 'slim build, natural proportions', age: '54 year old' },
    'nb_60s_1': { skin: 'fair androgynous skin', hair: 'platinum blonde hair', hairStyle: 'undercut with long top', eyes: 'blue eyes', face: 'strikingly androgynous, sharp features', body: 'lean and athletic build', age: '64 year old' },
    'nb_60s_2': { skin: 'warm tan skin', hair: 'dark brown hair', hairStyle: 'medium length shag cut', eyes: 'hazel eyes', face: 'soft androgynous features, freckles', body: 'slim build, natural proportions', age: '64 year old' },
    'nb_60s_3': { skin: 'medium olive skin', hair: 'black hair', hairStyle: 'short textured crop', eyes: 'dark brown eyes', face: 'angular jaw, soft eyes', body: 'toned, lean torso', age: '64 year old' },
    'nb_60s_4': { skin: 'deep brown skin', hair: 'natural coily hair', hairStyle: 'asymmetric bob', eyes: 'green eyes', face: 'noble androgynous profile', body: 'slender build', age: '64 year old' },
    'nb_60s_5': { skin: 'light ivory skin', hair: 'pastel dyed hair', hairStyle: 'sleek side part', eyes: 'amber eyes', face: 'strikingly androgynous, sharp features', body: 'lean and athletic build', age: '64 year old' },
    'nb_60s_6': { skin: 'fair androgynous skin', hair: 'platinum blonde hair', hairStyle: 'undercut with long top', eyes: 'grey eyes', face: 'soft androgynous features, freckles', body: 'slim build, natural proportions', age: '64 year old' },
};

export function getAvatarVisualAnchor(avatarId: string): string {
    let normalizedId = (avatarId || '').trim();

    // Normalize legacy IDs (m1 -> m_20s_1, f1 -> f_20s_1, nb1 -> nb_20s_1, etc.)
    const legacyMatch = normalizedId.match(/^(f|m|nb)(\d+)$/i);
    if (legacyMatch) {
        const prefix = legacyMatch[1].toLowerCase();
        const num = legacyMatch[2];
        normalizedId = `${prefix}_20s_${num}`;
    }
    // Under-25 presets (and legacy ids) resolve to their 30s equivalent.
    normalizedId = toAdultAvatarId(normalizedId);

    const anchor = VISUAL_ANCHORS[normalizedId] || VISUAL_ANCHORS[avatarId];
    if (!anchor) {
        const isMale = normalizedId.startsWith('m_') || normalizedId.startsWith('m');
        const isNB   = normalizedId.startsWith('nb_') || normalizedId.startsWith('nb');
        const genderStr  = isMale ? 'man' : isNB ? 'androgynous person' : 'woman';
        return `(34 year old ${genderStr}:1.4), detailed facial features`;
    }

    const isMale = normalizedId.startsWith('m_') || normalizedId.startsWith('m');
    const isNB = normalizedId.startsWith('nb_') || normalizedId.startsWith('nb');
    const gender = isMale ? 'masculine man' : isNB ? 'androgynous person' : 'woman';

    // Zero-fluff, hyper-precise avatar facial descriptor:
    if (isMale) {
        return `(${anchor.age} handsome ${gender}, ${anchor.skin}, ${anchor.hair} ${anchor.hairStyle}, ${anchor.eyes}, ${anchor.face}, sharp male jawline, ${anchor.body} build:1.6)`;
    }
    return `(${anchor.age} ${gender}, ${anchor.skin}, ${anchor.hair} ${anchor.hairStyle}, ${anchor.eyes}, ${anchor.face}, ${anchor.body} build:1.5)`;
}

export function getAvatarVisualAnchorObject(avatarId: string): AvatarVisualAnchor | null {
    let normalizedId = (avatarId || '').trim();
    const legacyMatch = normalizedId.match(/^(f|m|nb)(\d+)$/i);
    if (legacyMatch) {
        const prefix = legacyMatch[1].toLowerCase();
        const num = legacyMatch[2];
        normalizedId = `${prefix}_20s_${num}`;
    }
    // Under-25 presets (and legacy ids) resolve to their 30s equivalent.
    normalizedId = toAdultAvatarId(normalizedId);
    return VISUAL_ANCHORS[normalizedId] || VISUAL_ANCHORS[avatarId] || null;
}

/**
 * Generates a locked appearance string for a companion at onboarding time.
 * This string is stored in the database and prepended to every image prompt
 * to ensure consistent visual identity.
 * 
 * The locked appearance contains:
 * - Gender (woman/man/androgynous person)
 * - Adult age (minimum 25, derived from avatar age bracket)
 * - Skin tone/ethnicity
 * - Hair color and style
 * - Eye color
 * - Facial features
 * - Body type
 * 
 * Chat content CANNOT override these locked characteristics (except outfit/pose/scene).
 * 
 * @param avatarId The avatar ID selected at onboarding
 * @param customTraits Optional additional traits from user customization (merged but cannot override core identity)
 * @returns A locked appearance string for SD prompts
 */
export function generateLockedAppearance(
    avatarId: string,
    customTraits?: { signatureFeature?: string }
): string {
    const anchor = getAvatarVisualAnchorObject(avatarId);
    
    if (!anchor) {
        // Fallback for unknown avatar IDs
        const normalizedId = (avatarId || '').trim();
        const isMale = normalizedId.startsWith('m_') || normalizedId.startsWith('m');
        const isNB = normalizedId.startsWith('nb_') || normalizedId.startsWith('nb');
        const gender = isMale ? 'man' : isNB ? 'androgynous person' : 'woman';
        return `25 year old ${gender}, attractive features, detailed facial features, consistent identity`;
    }
    
    // Extract numeric age and ensure minimum of 25 for adult content safety
    const ageMatch = anchor.age.match(/(\d+)/);
    const rawAge = ageMatch ? parseInt(ageMatch[1], 10) : 24;
    const lockedAge = Math.max(25, rawAge);
    
    // Determine gender noun
    const normalizedId = (avatarId || '').trim();
    const isMale = normalizedId.startsWith('m_') || normalizedId.startsWith('m');
    const isNB = normalizedId.startsWith('nb_') || normalizedId.startsWith('nb');
    const genderNoun = isMale ? 'man' : isNB ? 'androgynous person' : 'woman';
    const genderAdj = isMale ? 'handsome masculine' : isNB ? 'strikingly androgynous' : 'beautiful';
    
    // Build the locked appearance string with all fixed traits
    const parts = [
        `${lockedAge} year old ${genderAdj} ${genderNoun}`,
        anchor.skin,
        `${anchor.hair} ${anchor.hairStyle}`,
        anchor.eyes,
        anchor.face,
        `${anchor.body} build`,
    ];
    
    // Add optional signature feature if provided
    if (customTraits?.signatureFeature) {
        parts.push(customTraits.signatureFeature);
    }
    
    // Add identity lock suffix
    parts.push('consistent character identity');
    
    return parts.join(', ');
}

/**
 * Returns the URL to the app-owned avatar image for IP-Adapter face reference.
 * Only returns URLs for app-owned preset avatars, never user-uploaded photos.
 * 
 * @param avatarId The avatar ID
 * @returns URL to the avatar image, or null if not a preset avatar
 */
export function getAvatarImageUrl(avatarId: string): string | null {
    if (!avatarId) return null;
    
    let normalizedId = avatarId.trim();
    
    // Normalize legacy IDs
    const legacyMatch = normalizedId.match(/^(f|m|nb)(\d+)$/i);
    if (legacyMatch) {
        const prefix = legacyMatch[1].toLowerCase();
        const num = legacyMatch[2];
        normalizedId = `${prefix}_20s_${num}`;
    }
    // Under-25 presets (and legacy ids) resolve to their 30s equivalent.
    normalizedId = toAdultAvatarId(normalizedId);
    
    // Only return URL for known preset avatars
    if (!VISUAL_ANCHORS[normalizedId] && !VISUAL_ANCHORS[avatarId]) {
        return null;
    }
    
    // Avatar images are stored in the public assets folder
    // Format: /avatars/{avatarId}.png (the files in apps/web/public/avatars are .png;
    // the old .jpg path 404'd, which made fal.ai reject every character sheet request)
    return `/avatars/${normalizedId}.png`;
}
