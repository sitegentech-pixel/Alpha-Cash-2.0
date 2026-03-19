'use client';

import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Star } from 'lucide-react';

export interface Feedback {
    id: string;
    name: string;
    email: string;
    rating: number;
    message: string;
    created_at: string;
}

interface FeedbackTableProps {
    feedbacks: Feedback[];
}

function StarRating({ rating }: { rating: number }) {
    return (
        <div className="flex items-center gap-0.5">
            {Array.from({ length: 5 }).map((_, i) => (
                <Star
                    key={i}
                    size={14}
                    className={
                        i < rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-200 fill-gray-200'
                    }
                />
            ))}
        </div>
    );
}

export default function FeedbackTable({ feedbacks }: FeedbackTableProps) {
    if (feedbacks.length === 0) {
        return (
            <div className="py-16 text-center text-gray-400 font-medium">
                Nenhum feedback recebido ainda
            </div>
        );
    }

    return (
        <div className="divide-y divide-gray-100">
            {feedbacks.map((feedback) => (
                <div key={feedback.id} className="p-6 hover:bg-gray-50 transition-colors">
                    <div className="flex items-start justify-between gap-4">
                        {/* Avatar + Info */}
                        <div className="flex items-start gap-3 min-w-0">
                            <div className="w-9 h-9 bg-indigo-100 rounded-full flex items-center justify-center shrink-0 mt-0.5">
                                <span className="text-indigo-600 font-black text-sm">
                                    {feedback.name.charAt(0).toUpperCase()}
                                </span>
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <p className="font-bold text-gray-900 text-sm">{feedback.name}</p>
                                    <p className="text-xs text-gray-500">{feedback.email}</p>
                                </div>
                                <StarRating rating={feedback.rating} />
                                <p className="text-sm text-gray-600 mt-2 leading-relaxed">
                                    {feedback.message}
                                </p>
                            </div>
                        </div>

                        {/* Date */}
                        <p className="text-xs text-gray-400 font-medium shrink-0">
                            {formatDistanceToNow(new Date(feedback.created_at), {
                                addSuffix: true,
                                locale: ptBR,
                            })}
                        </p>
                    </div>
                </div>
            ))}
        </div>
    );
}
