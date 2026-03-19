import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';

interface SortableBankCardProps {
  id: string;
  isDragging?: boolean;
  children: React.ReactNode;
}

export function SortableBankCard({ id, children, isDragging }: SortableBankCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isOver
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 1,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div 
        ref={setNodeRef} 
        style={style} 
        className={`relative group touch-none min-w-[85vw] sm:min-w-[300px] lg:min-w-0 snap-center shrink-0 h-full ${!isDragging ? 'drop-shadow-sm transition-shadow hover:drop-shadow-md' : ''}`}
    >
        {/* Drag Handle Overlay */}
        <div 
            {...attributes} 
            {...listeners}
            className="absolute top-2 left-1/2 -translate-x-1/2 mt-1 w-10 h-6 flex justify-center items-center z-20 cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 transition-opacity"
        >
            <div className="bg-white/40 backdrop-blur-md rounded-full px-2 py-0.5 shadow-sm border border-white/20">
               <GripVertical size={14} className="text-white drop-shadow-sm" />
            </div>
        </div>
        
        {/* Child Card Content (BankCard) */}
        <div className={`transition-transform duration-200 ${isDragging ? 'scale-95' : ''}`}>
           {children}
        </div>
    </div>
  );
}
