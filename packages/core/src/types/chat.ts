export interface Message {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
    createdAt?: string;
    type?: 'text' | 'image' | 'action';
    metadata?: {
        isHighIntimacy?: boolean;
        mood?: string;
        imageUrl?: string;
        isGreeting?: boolean;
        isReturn?: boolean;    // true for contextual re-entry greetings
        isFromDB?: boolean;    // true for messages hydrated from Supabase on login
        isGeneratingImage?: boolean;
        vocalized?: boolean;
        imageError?: string;
        isGeneratingVideo?: boolean;
        videoUrl?: string;
        videoError?: string;
        videoLocked?: boolean;
        dbId?: string;
        [key: string]: any;
    };
}
