import React from 'react';
import { View, Text, TextInput, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { Send } from 'lucide-react-native';

export default function ChatScreen() {
    return (
        <View style={styles.container}>
            <ScrollView contentContainerStyle={styles.messageFeed}>
                <View style={styles.partnerBubbleContainer}>
                    <View style={styles.partnerBubble}>
                        <Text style={styles.partnerText}>
                            Hey! It's really nice to meet you. How is your day going so far?
                        </Text>
                    </div>
                    <Text style={styles.timestamp}>10:14 PM</Text>
                </View>

                <View style={styles.userBubbleContainer}>
                    <View style={styles.userBubble}>
                        <Text style={styles.userText}>
                            Just getting some work done. Thinking about our talk yesterday.
                        </Text>
                    </div>
                    <Text style={[styles.timestamp, { textAlign: 'right' }]}>10:16 PM</Text>
                </View>
            </ScrollView>

            <View style={styles.inputContainer}>
                <TextInput
                    style={styles.input}
                    placeholder="Message..."
                    placeholderTextColor="#6b5d54"
                    multiline
                />
                <TouchableOpacity style={styles.sendButton}>
                    <Send size={24} color="#fff" />
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0f0a0a',
    },
    messageFeed: {
        padding: 20,
        gap: 16,
    },
    partnerBubbleContainer: {
        alignSelf: 'flex-start',
        maxWidth: '80%',
        gap: 4,
    },
    partnerBubble: {
        backgroundColor: 'rgba(255,255,255,0.045)',
        padding: 16,
        borderRadius: 20,
        borderBottomLeftRadius: 4,
    },
    partnerText: {
        color: '#faf6f0',
        fontSize: 16,
        lineHeight: 24,
        fontStyle: 'italic',
        // fontFamily: 'Georgia',
    },
    userBubbleContainer: {
        alignSelf: 'flex-end',
        maxWidth: '80%',
        gap: 4,
    },
    userBubble: {
        backgroundColor: '#c4626a',
        padding: 16,
        borderRadius: 20,
        borderBottomRightRadius: 4,
    },
    userText: {
        color: '#fff',
        fontSize: 16,
        lineHeight: 24,
    },
    timestamp: {
        color: 'rgba(250,246,240,0.3)',
        fontSize: 10,
        paddingHorizontal: 8,
        textTransform: 'uppercase',
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        padding: 12,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.07)',
        gap: 12,
        paddingBottom: 24, // Safe area padding
    },
    input: {
        flex: 1,
        backgroundColor: 'rgba(255,255,255,0.045)',
        borderRadius: 24,
        paddingHorizontal: 20,
        paddingVertical: 12,
        color: '#faf6f0',
        fontSize: 16,
        maxHeight: 120,
    },
    sendButton: {
        backgroundColor: '#c4626a',
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
    }
});
