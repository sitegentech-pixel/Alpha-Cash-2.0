import React from 'react';
import { Check } from 'lucide-react';
import { Personality } from '@/lib/ai-personalities';

interface PersonalityCardProps {
    personality: Personality;
    isSelected: boolean;
    onSelect: (id: string) => void;
}

export const PersonalityCard: React.FC<PersonalityCardProps> = ({ personality, isSelected, onSelect }) => {
    return (
        <button
            onClick={() => onSelect(personality.id)}
            className={`text-left p-6 border-2 transition-all duration-300 relative rounded-2xl group ${isSelected
                    ? 'border-indigo-600 bg-indigo-50/10 shadow-md ring-1 ring-indigo-500/10'
                    : 'border-gray-100 bg-white hover:border-gray-200 hover:shadow-lg'
                }`}
        >
            <div className="flex items-start gap-4">
                <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl transition-transform duration-300 group-hover:scale-110 shadow-sm"
                    style={{ backgroundColor: `${personality.color}15`, color: personality.color }}
                >
                    {personality.icon}
                </div>

                <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                        <h3 className="font-bold text-[17px] text-gray-900 group-hover:text-indigo-900 transition-colors">
                            {personality.name}
                        </h3>
                    </div>
                    <p className="text-[13px] text-gray-500 leading-relaxed font-medium line-clamp-2">
                        {personality.description}
                    </p>
                </div>
            </div>

            <div
                className={`absolute top-4 right-4 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${isSelected
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                        : 'border-gray-200 bg-transparent group-hover:border-indigo-300'
                    }`}
            >
                {isSelected && <Check size={12} strokeWidth={3} />}
            </div>
        </button>
    );
};
