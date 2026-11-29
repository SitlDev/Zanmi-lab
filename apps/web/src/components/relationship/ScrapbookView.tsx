"use client";

import React, { useState, useEffect } from 'react';
import { Camera, Loader2 } from 'lucide-react';
import Image from 'next/image';
import { getScrapbookItems } from '@/actions/memoir';

export function ScrapbookView() {
    const [items, setItems] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        getScrapbookItems().then((res) => {
            if (res.success) {
                setItems(res.items || []);
            }
            setLoading(false);
        });
    }, []);

    if (loading) {
        return (
            <div className="py-20 flex justify-center items-center">
                <Loader2 className="animate-spin text-accent-primary" size={32} />
            </div>
        );
    }

    return (
        <div className="space-y-8 pb-16">
            {items.length === 0 ? (
                <div className="py-20 text-center space-y-4 opacity-60">
                    <Camera size={32} className="mx-auto text-text-muted" />
                    <p className="text-xs font-black uppercase tracking-wider text-text-muted">Scrapbook is empty</p>
                </div>
            ) : (
                <div className="space-y-6 text-left">
                    {items.map((item: any) => (
                        <div key={item.id} className="p-6 rounded-3xl bg-surface/30 border border-border/10 space-y-4 hover:border-accent-primary/30 transition-all">
                            <div className="flex justify-between items-center text-[9px] font-black uppercase text-text-muted font-bold">
                                <span>{new Date(item.date).toLocaleDateString()}</span>
                                <span>{item.type === 'photo' ? 'PHOTO' : 'MEMOIR'}</span>
                            </div>
                            
                            {item.type === 'photo' ? (
                                <div className="space-y-2">
                                    <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-black/20">
                                        <Image
                                            src={item.image_url}
                                            alt="Memory Moment"
                                            fill
                                            className="object-cover"
                                            unoptimized
                                        />
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    <h5 className="font-display font-bold italic text-text-primary text-sm">{item.title || "Diary Entry"}</h5>
                                    <p className="text-xs leading-relaxed text-text-secondary whitespace-pre-wrap font-serif">"{item.description}"</p>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
