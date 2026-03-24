import React, { useState, useEffect } from 'react';
import { 
  DndContext, 
  closestCenter, 
  KeyboardSensor, 
  PointerSensor, 
  useSensor, 
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverlay
} from '@dnd-kit/core';
import { 
  arrayMove, 
  SortableContext, 
  sortableKeyboardCoordinates, 
  rectSortingStrategy 
} from '@dnd-kit/sortable';
import { restrictToWindowEdges } from '@dnd-kit/modifiers';

import { SortableBankCard } from './SortableBankCard';
import { BankCard } from '@/components/BankCard';
import { ImportButton } from '@/components/ImportButton';
import { BANK_DISPLAY_NAME, type SupportedBank } from '@/lib/api-logic/detect-bank';

interface BankCardsContainerProps {
  bankSummaries: any;
  wallets: any[];
  onDeleteRequest: (walletId: string | undefined, name: string, txCount: number) => void;
  loading: boolean;
  onAddWallet: () => void;
  onImport: () => void;
}

export function BankCardsContainer({ bankSummaries, wallets, onDeleteRequest, loading, onAddWallet, onImport }: BankCardsContainerProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [items, setItems] = useState<string[]>([]);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const isDesktop = window.matchMedia('(min-width: 1024px)').matches;
    setIsMobile(!isDesktop);

    const handleResize = () => setIsMobile(!window.matchMedia('(min-width: 1024px)').matches);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Initialize sortable items from summaries and wallets
  useEffect(() => {
    if (loading) return;
    
    const bankNames = bankSummaries ? Object.keys(bankSummaries) : [];
    const emptyWallets = wallets.filter(w => !bankNames.some(b => b.toLowerCase() === w.name.toLowerCase())).map(w => w.name);
    
    // Only set initial items if empty or if there are new items
    setItems(prev => {
        const allCurrentNames = [...bankNames, ...emptyWallets];
        
        // If it's the first load, just use the array
        if (prev.length === 0) return allCurrentNames;
        
        // Retain current order, append new ones, remove deleted ones
        const keptItems = prev.filter(id => allCurrentNames.includes(id));
        const newItems = allCurrentNames.filter(id => !prev.includes(id));
        return [...keptItems, ...newItems];
    });
  }, [bankSummaries, wallets, loading]);


  const sensors = useSensors(
    useSensor(PointerSensor, {
        activationConstraint: {
            distance: 5, // Require 5px movement before drag starts (prevent accidental clicks)
        }
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    if (isMobile) return; // Disable DnD on mobile
    setActiveId(event.active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    if (isMobile) return; 

    const { active, over } = event;

    if (over && active.id !== over.id) {
      setItems((items) => {
        const oldIndex = items.indexOf(active.id as string);
        const newIndex = items.indexOf(over.id as string);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };


  const renderChild = (id: string, isOverlay = false) => {
    const sum = bankSummaries?.[id] || { totalAmount: 0, credits: 0, debits: 0, transactionCount: 0, monthlyBreakdown: {} };
    const matchedWallet = wallets.find(w => w.name.toLowerCase() === id.toLowerCase());
    
    const bankNameSlug = id.toLowerCase();
    const bankType = (['nubank', 'picpay', 'inter', 'pluxee', 'bb', 'caixa', 'bradesco'] as const).includes(bankNameSlug as any)
        ? bankNameSlug as 'nubank' | 'picpay' | 'inter' | 'pluxee' | 'bb' | 'caixa' | 'bradesco'
        : 'custom';

    // Usa BANK_DISPLAY_NAME para bancos conhecidos (incluindo OFX); fallback para o id bruto
    const accountNameFormatted = BANK_DISPLAY_NAME[bankNameSlug as SupportedBank] ?? id;

    return (
        <BankCard
            bankType={bankType}
            accountName={accountNameFormatted}
            summary={sum}
            customColor={matchedWallet?.color}
            walletId={matchedWallet?.id}
            // Sempre passa o slug bruto (ex: "itau") — não o nome formatado (ex: "Itaú")
            // para garantir que handleDeleteRequest normalize corretamente para a API
            onDelete={(walletId, _displayName, txCount) =>
                onDeleteRequest(walletId, bankNameSlug, txCount)
            }
        />
    );
  };

  if (loading && !bankSummaries) {
      return (
        <div className="flex overflow-x-auto snap-x snap-mandatory lg:grid lg:grid-cols-4 gap-4 lg:gap-6 pb-4 lg:pb-0 custom-scrollbar -mx-4 px-4 lg:mx-0 lg:px-0">
             {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="min-w-[85vw] sm:min-w-[300px] lg:min-w-0 snap-center shrink-0 h-52 bg-gray-100 animate-pulse rounded-3xl" />
             ))}
        </div>
      );
  }

  // Mobile rendering (No Drag and Drop Context wrapper needed to keep native smooth scroll and snap)
  if (isMobile) {
      return (
         <div className="flex overflow-x-auto snap-x snap-mandatory lg:grid lg:grid-cols-4 gap-4 lg:gap-6 pb-4 lg:pb-0 custom-scrollbar -mx-4 px-4 lg:mx-0 lg:px-0">
              {items.map(id => (
                  <div key={id} className="min-w-[85vw] sm:min-w-[300px] lg:min-w-0 snap-center shrink-0 h-full drop-shadow-sm">
                      {renderChild(id)}
                  </div>
              ))}

              <div className="min-w-[85vw] sm:min-w-[300px] lg:min-w-0 snap-center shrink-0 h-52 flex items-stretch">
                  <ImportButton onSuccess={onImport} />
              </div>

              <div className="min-w-[85vw] sm:min-w-[300px] lg:min-w-0 snap-center shrink-0 h-full flex items-stretch">
                  <button onClick={onAddWallet} className="h-52 flex flex-col items-center justify-center bg-gray-50/50 rounded-3xl border-2 border-dashed border-gray-200 hover:border-indigo-200 hover:bg-indigo-50/10 transition-colors group cursor-pointer w-full">
                      <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center shadow-sm mb-3 group-hover:scale-110 transition-transform">
                          <span className="text-2xl text-gray-300 group-hover:text-indigo-400">+</span>
                      </div>
                      <span className="text-sm font-medium text-gray-400 group-hover:text-indigo-500">Adicionar Banco</span>
                  </button>
              </div>
         </div>
      );
  }


  // Desktop Rendering (With Drag and Drop)
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      modifiers={[restrictToWindowEdges]}
    >
        <div className="flex overflow-x-auto snap-x snap-mandatory lg:grid lg:grid-cols-4 gap-4 lg:gap-6 pb-4 lg:pb-0 custom-scrollbar -mx-4 px-4 lg:mx-0 lg:px-0">
          <SortableContext items={items} strategy={rectSortingStrategy}>
            {items.map((id) => (
              <SortableBankCard key={id} id={id} isDragging={activeId === id}>
                  {renderChild(id)}
              </SortableBankCard>
            ))}
          </SortableContext>
          
          <div className="min-w-[85vw] sm:min-w-[300px] lg:min-w-0 snap-center shrink-0 h-52 flex items-stretch">
              <ImportButton onSuccess={onImport} />
          </div>

          <div className="min-w-[85vw] sm:min-w-[300px] lg:min-w-0 snap-center shrink-0 h-full flex items-stretch">
              <button
                  onClick={onAddWallet}
                  className="h-52 flex flex-col items-center justify-center bg-gray-50/50 rounded-3xl border-2 border-dashed border-gray-200 hover:border-indigo-200 hover:bg-indigo-50/10 transition-colors group cursor-pointer w-full"
              >
                  <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center shadow-sm mb-3 group-hover:scale-110 transition-transform">
                      <span className="text-2xl text-gray-300 group-hover:text-indigo-400">+</span>
                  </div>
                  <span className="text-sm font-medium text-gray-400 group-hover:text-indigo-500">Adicionar Banco</span>
              </button>
          </div>
        </div>

        <DragOverlay>
            {activeId ? (
                <div className="scale-105 shadow-2xl opacity-90 rounded-3xl transition-transform duration-200 cursor-grabbing">
                    {renderChild(activeId, true)}
                </div>
            ) : null}
        </DragOverlay>
    </DndContext>
  );
}
