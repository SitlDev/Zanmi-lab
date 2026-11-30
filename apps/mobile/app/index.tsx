import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type WebViewNavigation } from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';
import { APP_VERSION, COLORS, START_PATH, ZANMI_URL } from '../src/config';
import { appUserAgentSuffix, decideNavigation, surfaceCookieScript } from '../src/navigation-policy';

const PLATFORM: 'ios' | 'android' = Platform.OS === 'android' ? 'android' : 'ios';

/**
 * The Zanmi store app: zanmi.app in a WebView, marked as the store app so the server runs store-safe mode
 * (companion/friend/confidant, no explicit content). Purchases stay in the app; other sites open outside it.
 */
export default function ZanmiApp() {
    const webRef = useRef<WebView>(null);
    const [canGoBack, setCanGoBack] = useState(false);
    const [firstLoadDone, setFirstLoadDone] = useState(false);
    const [failed, setFailed] = useState(false);

    // Android hardware back: go back inside the web app first.
    useEffect(() => {
        if (Platform.OS !== 'android') return;
        const sub = BackHandler.addEventListener('hardwareBackPress', () => {
            if (canGoBack) {
                webRef.current?.goBack();
                return true;
            }
            return false;
        });
        return () => sub.remove();
    }, [canGoBack]);

    const onShouldStart = useCallback((req: ShouldStartLoadRequest) => {
        // Sub-frames (embeds, payment iframes inside pages) aren't steered.
        if (req.isTopFrame === false) return true;
        const decision = decideNavigation(req.url, ZANMI_URL);
        if (decision === 'allow') return true;
        if (decision === 'purchase') {
            Alert.alert('Zanmi+', 'Memberships in the app are coming soon. Your current plan keeps working here.');
            return false;
        }
        Linking.openURL(req.url).catch(() => {});
        return false;
    }, []);

    const onNav = useCallback((nav: WebViewNavigation) => setCanGoBack(nav.canGoBack), []);

    const retry = () => {
        setFailed(false);
        webRef.current?.reload();
    };

    return (
        <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
            <WebView
                ref={webRef}
                source={{ uri: `${ZANMI_URL}${START_PATH}`, headers: { 'x-zanmi-surface': PLATFORM } }}
                applicationNameForUserAgent={appUserAgentSuffix(APP_VERSION, PLATFORM)}
                injectedJavaScriptBeforeContentLoaded={surfaceCookieScript(PLATFORM)}
                onShouldStartLoadWithRequest={onShouldStart}
                onNavigationStateChange={onNav}
                onLoadEnd={() => setFirstLoadDone(true)}
                onError={() => setFailed(true)}
                onHttpError={(e) => { if (e.nativeEvent.statusCode >= 500) setFailed(true); }}
                // Sessions, voice calls, camera/photo uploads
                sharedCookiesEnabled
                thirdPartyCookiesEnabled
                domStorageEnabled
                javaScriptEnabled
                allowsInlineMediaPlayback
                mediaPlaybackRequiresUserAction={false}
                mediaCapturePermissionGrantType="grantIfSameHostElsePrompt"
                allowsBackForwardNavigationGestures
                pullToRefreshEnabled
                setSupportMultipleWindows={false}
                decelerationRate="normal"
                style={styles.web}
            />

            {!firstLoadDone && !failed && (
                <View style={styles.overlay} pointerEvents="none">
                    <Text style={styles.brand}>Zanmi</Text>
                    <ActivityIndicator color={COLORS.accent} />
                </View>
            )}

            {failed && (
                <View style={styles.overlay}>
                    <Text style={styles.brand}>Zanmi</Text>
                    <Text style={styles.message}>We couldn't connect. Check your internet and try again.</Text>
                    <Pressable onPress={retry} style={styles.button} accessibilityRole="button">
                        <Text style={styles.buttonText}>Try again</Text>
                    </Pressable>
                </View>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: COLORS.background },
    web: { flex: 1, backgroundColor: COLORS.background },
    overlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: COLORS.background,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
        padding: 32,
    },
    brand: { color: COLORS.text, fontSize: 34, fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }) },
    message: { color: COLORS.muted, fontSize: 15, textAlign: 'center' },
    button: { backgroundColor: COLORS.accent, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 999 },
    buttonText: { color: '#fff', fontWeight: '600', fontSize: 15 },
});
