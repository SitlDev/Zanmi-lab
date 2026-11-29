CREATE TABLE IF NOT EXISTS promo_codes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code text UNIQUE NOT NULL,
    reward_type text NOT NULL CHECK (reward_type IN ('credits', 'plan_upgrade')),
    reward_value integer NOT NULL, -- number of credits, or duration in days for plan upgrade
    max_uses integer,
    current_uses integer DEFAULT 0,
    expires_at timestamptz,
    created_at timestamptz DEFAULT now()
);

-- For tracking which user redeemed which code
CREATE TABLE IF NOT EXISTS user_redemptions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text REFERENCES users(id) ON DELETE CASCADE,
    promo_code_id uuid REFERENCES promo_codes(id) ON DELETE CASCADE,
    created_at timestamptz DEFAULT now(),
    UNIQUE(user_id, promo_code_id)
);
