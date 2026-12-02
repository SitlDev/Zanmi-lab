import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { PurchasesPackage } from 'react-native-purchases';
import { COLORS, ZANMI_URL } from './config';
import { buy, loadPackages, purchasesAvailable, restore, signedInUserId, storefrontCountry } from './purchases';
import { canShowWebCheckout, webCheckoutUrl } from './paywall-logic';

const PLATFORM: 'ios' | 'android' = Platform.OS === 'android' ? 'android' : 'ios';
const FEATURES = ['Unlimited messages and photos', 'Real-time voice calls', 'Deeper relationship phases', 'Multiple companions'];

/**
 * Native Zanmi+ paywall: Apple/Google in-app purchase, Restore, and (US App Store only) a link to buy on the web.
 * Includes the subscription disclosures Apple requires (price per period, auto-renewal, Terms and Privacy).
 */
export function Paywall({ visible, onClose, onPurchased }: { visible: boolean; onClose: () => void; onPurchased: () => void }) {
    const [packages, setPackages] = useState<PurchasesPackage[] | null>(null);
    const [country, setCountry] = useState<string | null>(null);
    const [busy, setBusy] = useState<string | null>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!visible) return;
        setError('');
        if (!purchasesAvailable()) { setPackages([]); return; }
        loadPackages().then(setPackages).catch(() => { setPackages([]); setError("Plans couldn't load. Check your connection and try again."); });
        storefrontCountry().then(setCountry);
    }, [visible]);

    const needSignIn = !signedInUserId();
    const webCheckout = canShowWebCheckout(PLATFORM, country);

    const purchase = async (pkg: PurchasesPackage) => {
        if (needSignIn) { setError('Sign in to Zanmi first, then subscribe.'); return; }
        setBusy(pkg.identifier);
        setError('');
        try {
            const r = await buy(pkg);
            if (r.ok) { onPurchased(); onClose(); }
        } catch (e: any) {
            setError(e?.message || 'The purchase didn’t go through.');
        } finally {
            setBusy(null);
        }
    };

    const doRestore = async () => {
        setBusy('restore');
        setError('');
        try {
            if (await restore()) { onPurchased(); onClose(); }
            else Alert.alert('Nothing to restore', 'No active Zanmi+ subscription was found for this Apple ID.');
        } catch (e: any) {
            setError(e?.message || 'Restore failed. Try again.');
        } finally {
            setBusy(null);
        }
    };

    const period = (p: PurchasesPackage) => (p.packageType === 'ANNUAL' ? 'year' : p.packageType === 'MONTHLY' ? 'month' : p.packageType === 'WEEKLY' ? 'week' : '');

    return (
        <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
            <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
                <ScrollView contentContainerStyle={styles.body}>
                    <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
                        <Text style={styles.closeText}>Close</Text>
                    </Pressable>
                    <Text style={styles.title}>Zanmi+</Text>
                    <Text style={styles.subtitle}>More time together, fewer limits.</Text>
                    {FEATURES.map((f) => <Text key={f} style={styles.feature}>✓  {f}</Text>)}

                    {packages === null ? (
                        <ActivityIndicator color={COLORS.accent} style={{ marginTop: 28 }} />
                    ) : packages.length === 0 ? (
                        <Text style={styles.muted}>{purchasesAvailable() ? 'No plans are available right now.' : 'In-app purchases aren’t set up in this build yet.'}</Text>
                    ) : (
                        packages.map((p) => (
                            <Pressable key={p.identifier} onPress={() => purchase(p)} disabled={!!busy} style={[styles.plan, busy ? styles.dim : null]} accessibilityRole="button">
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.planTitle}>{p.product.title || (p.packageType === 'ANNUAL' ? 'Annual' : 'Monthly')}</Text>
                                    <Text style={styles.planPrice}>{p.product.priceString}{period(p) ? ` / ${period(p)}` : ''}</Text>
                                </View>
                                {busy === p.identifier ? <ActivityIndicator color="#fff" /> : <Text style={styles.planCta}>Subscribe</Text>}
                            </Pressable>
                        ))
                    )}

                    {!!error && <Text style={styles.error}>{error}</Text>}

                    {webCheckout && (
                        <Pressable onPress={() => Linking.openURL(webCheckoutUrl(ZANMI_URL, 'annual'))} style={styles.webLink} accessibilityRole="link">
                            <Text style={styles.webLinkText}>Or subscribe on zanmi.app — opens your browser</Text>
                        </Pressable>
                    )}

                    <Pressable onPress={doRestore} disabled={!!busy} style={styles.restore} accessibilityRole="button">
                        <Text style={styles.restoreText}>{busy === 'restore' ? 'Restoring…' : 'Restore purchases'}</Text>
                    </Pressable>

                    <Text style={styles.legal}>
                        Payment is charged to your {PLATFORM === 'ios' ? 'Apple ID' : 'Google Play'} account. The subscription renews automatically
                        at the same price unless cancelled at least 24 hours before the end of the current period. Manage or cancel any time in your
                        {PLATFORM === 'ios' ? ' App Store' : ' Google Play'} account settings.
                    </Text>
                    <View style={styles.links}>
                        <Text style={styles.link} onPress={() => Linking.openURL(`${ZANMI_URL}/terms`)}>Terms of Use</Text>
                        <Text style={styles.link} onPress={() => Linking.openURL(`${ZANMI_URL}/privacy`)}>Privacy Policy</Text>
                    </View>
                </ScrollView>
            </SafeAreaView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: COLORS.background },
    body: { padding: 24, paddingBottom: 48 },
    close: { alignSelf: 'flex-end', padding: 8 },
    closeText: { color: COLORS.muted, fontSize: 15 },
    title: { color: COLORS.text, fontSize: 36, fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }), marginTop: 8 },
    subtitle: { color: COLORS.muted, fontSize: 16, marginTop: 6, marginBottom: 18 },
    feature: { color: COLORS.text, fontSize: 15, marginVertical: 4 },
    plan: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1d1214', borderColor: COLORS.accent, borderWidth: 1, borderRadius: 14, padding: 16, marginTop: 14 },
    dim: { opacity: 0.6 },
    planTitle: { color: COLORS.text, fontSize: 16, fontWeight: '600' },
    planPrice: { color: COLORS.muted, fontSize: 14, marginTop: 2 },
    planCta: { color: '#fff', backgroundColor: COLORS.accent, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, overflow: 'hidden', fontWeight: '600' },
    muted: { color: COLORS.muted, marginTop: 24, textAlign: 'center' },
    error: { color: '#ff8a8a', marginTop: 14, textAlign: 'center' },
    webLink: { marginTop: 18, padding: 12, alignItems: 'center' },
    webLinkText: { color: COLORS.text, textDecorationLine: 'underline', fontSize: 14 },
    restore: { marginTop: 6, padding: 12, alignItems: 'center' },
    restoreText: { color: COLORS.muted, fontSize: 14 },
    legal: { color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: 18, textAlign: 'center' },
    links: { flexDirection: 'row', justifyContent: 'center', gap: 20, marginTop: 10 },
    link: { color: COLORS.text, fontSize: 12, textDecorationLine: 'underline' },
});
