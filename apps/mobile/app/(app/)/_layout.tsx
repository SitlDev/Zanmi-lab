import { Tabs } from 'expo-router';
import { MessageSquare, Mail, History, User } from 'lucide-react-native';

export default function AppLayout() {
    const tintColor = '#c4626a'; // Romantic Dark accent (default)

    return (
        <Tabs screenOptions={{
            tabBarActiveTintColor: tintColor,
            tabBarInactiveTintColor: '#6b5d54',
            tabBarStyle: {
                backgroundColor: '#140c0c',
                borderTopColor: '#2c2420',
            },
            headerStyle: {
                backgroundColor: '#0f0a0a',
            },
            headerTitleStyle: {
                fontFamily: 'Georgia', // If loaded
                color: '#faf6f0',
            }
        }}>
            <Tabs.Screen
                name="chat"
                options={{
                    title: 'Chat',
                    tabBarIcon: ({ color }) => <MessageSquare size={24} color={color} />,
                }}
            />
            <Tabs.Screen
                name="letters"
                options={{
                    title: 'Letters',
                    tabBarIcon: ({ color }) => <Mail size={24} color={color} />,
                    tabBarBadge: 1,
                }}
            />
            <Tabs.Screen
                name="timeline"
                options={{
                    title: 'Timeline',
                    tabBarIcon: ({ color }) => <History size={24} color={color} />,
                }}
            />
            <Tabs.Screen
                name="profile"
                options={{
                    title: 'Profile',
                    tabBarIcon: ({ color }) => <User size={24} color={color} />,
                }}
            />
        </Tabs>
    );
}
