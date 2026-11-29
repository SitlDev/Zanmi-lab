/**
 * ModelsLab community-model (v6 text2img) scheduler mapping.
 *
 * Avatars store an A1111-style sampler name (e.g. "DPM++ 2M Karras", see
 * DEFAULT_SAMPLER in actions/character-sheet.ts). ModelsLab only accepts its
 * own diffusers class names and rejects anything else with:
 *   "choose scheduler from here : https://docs.modelslab.com/..."
 * Valid values (SchedulerEnum): https://docs.modelslab.com/image-generation/community-models/dreambooth-text-to-image
 */
export const MODELSLAB_SCHEDULERS = [
    'DDPMScheduler',
    'DDIMScheduler',
    'PNDMScheduler',
    'LMSDiscreteScheduler',
    'EulerDiscreteScheduler',
    'EulerAncestralDiscreteScheduler',
    'DPMSolverMultistepScheduler',
    'HeunDiscreteScheduler',
    'KDPM2DiscreteScheduler',
    'DPMSolverSinglestepScheduler',
    'KDPM2AncestralDiscreteScheduler',
    'UniPCMultistepScheduler',
    'DDIMInverseScheduler',
    'DEISMultistepScheduler',
    'IPNDMScheduler',
    'KarrasVeScheduler',
    'ScoreSdeVeScheduler',
    'LCMScheduler',
] as const;

export type ModelsLabScheduler = (typeof MODELSLAB_SCHEDULERS)[number];

export const DEFAULT_MODELSLAB_SCHEDULER: ModelsLabScheduler = 'DPMSolverMultistepScheduler';

/**
 * Turn a stored sampler name into ModelsLab `scheduler` (+ `use_karras_sigmas`)
 * fields. Always returns a valid scheduler, falling back to DPM++ 2M.
 */
export function toModelsLabScheduler(sampler: string | null | undefined): {
    scheduler: ModelsLabScheduler;
    use_karras_sigmas: 'yes' | 'no';
} {
    const raw = (sampler || '').trim();
    const exact = MODELSLAB_SCHEDULERS.find((s) => s.toLowerCase() === raw.toLowerCase());
    const s = raw.toLowerCase();
    const karras = s.includes('karras');
    if (exact) return { scheduler: exact, use_karras_sigmas: karras ? 'yes' : 'no' };

    let scheduler: ModelsLabScheduler = DEFAULT_MODELSLAB_SCHEDULER;
    if (/dpm\s*(\+\+|pp)\s*_?\s*2m|dpmpp_2m/.test(s)) scheduler = 'DPMSolverMultistepScheduler';
    else if (/dpm\s*(\+\+|pp)\s*_?\s*(sde|2s)|dpmpp_(sde|2s)/.test(s)) scheduler = 'DPMSolverSinglestepScheduler';
    else if (/dpm\s*2\s*(a\b|ancestral)|dpm2_a/.test(s)) scheduler = 'KDPM2AncestralDiscreteScheduler';
    else if (/dpm\s*2\b|dpm2/.test(s)) scheduler = 'KDPM2DiscreteScheduler';
    else if (/euler\s*(a\b|_a\b|ancestral)/.test(s)) scheduler = 'EulerAncestralDiscreteScheduler';
    else if (s.includes('euler')) scheduler = 'EulerDiscreteScheduler';
    else if (s.includes('ddim')) scheduler = 'DDIMScheduler';
    else if (s.includes('ddpm')) scheduler = 'DDPMScheduler';
    else if (s.includes('plms') || s.includes('pndm')) scheduler = 'PNDMScheduler';
    else if (s.includes('lms')) scheduler = 'LMSDiscreteScheduler';
    else if (s.includes('heun')) scheduler = 'HeunDiscreteScheduler';
    else if (s.includes('unipc')) scheduler = 'UniPCMultistepScheduler';
    else if (s.includes('deis')) scheduler = 'DEISMultistepScheduler';
    else if (s.includes('lcm')) scheduler = 'LCMScheduler';

    return { scheduler, use_karras_sigmas: karras ? 'yes' : 'no' };
}
