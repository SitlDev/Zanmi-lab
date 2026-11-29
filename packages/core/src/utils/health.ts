export interface HealthInputs {
    daysSinceLastActivity: number;
    recentMessageVolume: number;
    unreadLettersCount: number;
    relationshipAgeDays: number;
    isDisagreementActive: boolean;
}

export const calculateHealthScore = (inputs: HealthInputs): number => {
    let score = 60; // Base score

    // Relationship Age Bonus
    score += Math.min(inputs.relationshipAgeDays * 0.2, 20);

    // Recency Penalty
    if (inputs.daysSinceLastActivity > 3) {
        score -= (inputs.daysSinceLastActivity - 3) * 5;
    }

    // Volume Bonus
    score += Math.min(inputs.recentMessageVolume * 0.5, 15);

    // Unread Letters Penalty
    score -= inputs.unreadLettersCount * 3;

    // Disagreement Penalty
    if (inputs.isDisagreementActive) {
        score -= 25;
    }

    // Clamping
    return Math.max(0, Math.min(100, Math.round(score)));
};

export const getHealthLabel = (score: number) => {
    if (score >= 80) return { label: 'Strong', color: 'success' };
    if (score >= 40) return { label: 'Growing', color: 'warning' };
    return { label: 'Needs attention', color: 'danger' };
};
