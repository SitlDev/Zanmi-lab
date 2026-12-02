import { Platform } from 'react-native';
import Purchases, { LOG_LEVEL, type PurchasesPackage, type CustomerInfo } from 'react-native-purchases';
import { REVENUECAT_ANDROID_KEY, REVENUECAT_IOS_KEY } from './config';
import { hasZanmiPlus } from './paywall-logic';

/**
 * In-app purchases through RevenueCat. RevenueCat tells the Zanmi server (webhook
 * /api/revenuecat/webhook), which sets Zanmi+ on the account — the app never changes the plan itself.
 */
let configured = false;
let currentUserId: string | null = null;

export function purchasesAvailable(): boolean {
    return Boolean(Platform.OS === 'ios' ? REVENUECAT_IOS_KEY : REVENUECAT_ANDROID_KEY);
}

export function configurePurchases() {
    if (configured || !purchasesAvailable()) return;
    if (__DEV__) Purchases.setLogLevel(LOG_LEVEL.DEBUG);
    Purchases.configure({ apiKey: (Platform.OS === 'ios' ? REVENUECAT_IOS_KEY : REVENUECAT_ANDROID_KEY) as string });
    configured = true;
}

/** Ties purchases to the signed-in Zanmi account (or logs out on sign-out). */
export async function identify(userId: string | null) {
    if (!configured || userId === currentUserId) return;
    try {
        if (userId) await Purchases.logIn(userId);
        else if (currentUserId) await Purchases.logOut();
        currentUserId = userId;
    } catch (e) {
        console.warn('[purchases] identify failed', e);
    }
}

export function signedInUserId() {
    return currentUserId;
}

export async function loadPackages(): Promise<PurchasesPackage[]> {
    const offerings = await Purchases.getOfferings();
    return offerings.current?.availablePackages ?? [];
}

export async function storefrontCountry(): Promise<string | null> {
    try {
        return (await Purchases.getStorefront())?.countryCode ?? null;
    } catch {
        return null;
    }
}

export async function buy(pkg: PurchasesPackage): Promise<{ ok: boolean; cancelled?: boolean; info?: CustomerInfo }> {
    try {
        const { customerInfo } = await Purchases.purchasePackage(pkg);
        return { ok: hasZanmiPlus(customerInfo), info: customerInfo };
    } catch (e: any) {
        if (e?.userCancelled) return { ok: false, cancelled: true };
        throw e;
    }
}

export async function restore(): Promise<boolean> {
    return hasZanmiPlus(await Purchases.restorePurchases());
}
