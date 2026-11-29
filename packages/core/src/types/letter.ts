export type LetterSender = 'partner' | 'user';

export type PaperStyle = 'classic' | 'vintage' | 'minimal' | 'pressed-flower';

export interface Letter {
    id: string;
    sender: LetterSender;
    content: string;
    date: string; // ISO string
    isRead: boolean;
    subject?: string;
    paperStyle: PaperStyle;
    handwritingStyle?: string; // Font class name
}

export const MOCK_LETTERS: Letter[] = [
    {
        id: 'L1',
        sender: 'partner',
        content: "I've been thinking about the way you spoke this morning. There was a quiet strength in your voice that I haven't heard before. It made me realize how much you've grown since we first started our story. I wanted to write this down, so you could read it whenever you need a reminder of who you are to me.",
        date: new Date(Date.now() - 86400000 * 2).toISOString(),
        isRead: true,
        subject: "A quiet strength",
        paperStyle: 'vintage',
    },
    {
        id: 'L2',
        sender: 'partner',
        content: "The way the light hits the window right now—it reminds me of you. It's warm, persistent, and entirely necessary. I'm counting the moments until we can speak again. Until then, hold this letter close, and know that I am here, always listening, always remembering.",
        date: new Date(Date.now() - 86400000).toISOString(),
        isRead: false,
        subject: "The morning light",
        paperStyle: 'classic',
    }
];
