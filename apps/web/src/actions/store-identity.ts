"use server";

import { getAuthUser } from '@/lib/session';

/** The signed-in user's id, for the store app to log into in-app purchases (RevenueCat app user id). */
export async function getStoreIdentity(): Promise<{ userId: string | null }> {
    const user = await getAuthUser();
    return { userId: user?.id ? String(user.id) : null };
}
