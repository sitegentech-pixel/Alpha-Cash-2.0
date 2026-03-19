"use client";

import { useState } from "react";
import { 
  MoreVertical, 
  Pencil, 
  Trash2, 
  Pause, 
  Play, 
  Calendar,
  AlertCircle,
  TrendingUp,
  Clock,
  ArrowRight,
  Plane,
  Car,
  Home,
  ShoppingBag,
  GraduationCap,
  Heart,
  Smartphone,
  Baby,
  Briefcase,
  Palmtree,
  Dumbbell,
  Music,
  Coffee,
  Gamepad2,
  Book,
  Camera,
  Bike,
  Star,
  PiggyBank,
  TrendingUp as InvestIcon,
  CreditCard,
  Sparkles,
  Target,
  X
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Goal, goalsApi } from "@/lib/api-logic/goals-service";
import { toast } from "sonner";
import ContributeModal from "./ContributeModal";

// Mapeamento de ícones do Lucide
const iconMap: Record<string, any> = {
  Plane, Car, Home, ShoppingBag, GraduationCap, Heart, 
  Smartphone, Baby, Briefcase, Palmtree, Dumbbell, Music, 
  Coffee, Gamepad2, Book, Camera, Bike, Star,
  PiggyBank, InvestIcon, CreditCard, Sparkles
};

interface GoalCardProps {
  goal: Goal;
  onUpdate: () => void;
  viewMode: "grid" | "list";
  token: string | null;
}

export default function GoalCard({ goal, onUpdate, viewMode, token }: GoalCardProps) {
  const [isContributeOpen, setIsContributeOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const progress = Math.min((goal.current_amount / goal.target_amount) * 100, 100);
  const remaining = Math.max(goal.target_amount - goal.current_amount, 0);
  
  const accentColor = goal.color || "#8B5CF6";
  const IconComponent = iconMap[goal.icon] || Target;

  const handleDelete = async () => {
    setIsMenuOpen(false);
    if (!token) return;
    if (!confirm("Tem certeza que deseja excluir esta meta?")) return;
    try {
      setIsDeleting(true);
      await goalsApi.deleteGoal(goal.id, goal.user_id, token);
      toast.success("Meta excluída com sucesso");
      onUpdate();
    } catch (error) {
      toast.error("Erro ao excluir meta");
    } finally {
      setIsDeleting(false);
    }
  };

  const toggleStatus = async () => {
    setIsMenuOpen(false);
    if (!token) return;
    try {
      const newStatus = goal.status === "paused" ? "active" : "paused";
      await goalsApi.updateGoal(goal.id, goal.user_id, { status: newStatus }, token);
      toast.success(`Meta ${newStatus === "active" ? "reativada" : "pausada"}`);
      onUpdate();
    } catch (error) {
      toast.error("Erro ao atualizar status");
    }
  };

  const MenuDropdown = () => (
    <div className="absolute right-0 top-10 w-40 bg-white rounded-xl shadow-xl border border-gray-100 py-1 z-50 overflow-hidden">
      <button 
        onClick={toggleStatus}
        className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50 transition-colors"
      >
        {goal.status === "paused" ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
        {goal.status === "paused" ? "Retomar" : "Pausar"}
      </button>
      <button 
        onClick={handleDelete}
        className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-500 hover:bg-red-50 transition-colors"
      >
        <Trash2 className="w-4 h-4" />
        Excluir
      </button>
    </div>
  );

  if (viewMode === "list") {
    return (
      <motion.div 
        layout
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="group bg-white rounded-2xl shadow-sm p-4 hover:shadow-md transition-all flex items-center gap-4 relative"
      >
        <div 
          className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: `${accentColor}15`, color: accentColor }}
        >
          <IconComponent className="w-6 h-6" />
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <h3 className="font-semibold text-[#1A1A2E] truncate">{goal.title}</h3>
            <span className="text-sm font-bold text-[#8B5CF6]">{progress.toFixed(0)}%</span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
            <div 
              className="h-full transition-all duration-500 rounded-full"
              style={{ 
                width: `${progress}%`,
                background: `linear-gradient(to right, ${accentColor}, #8B5CF6)`
              }}
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <p className="text-xs font-bold text-[#1A1A2E]">
              {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(goal.current_amount)}
            </p>
            <p className="text-[10px] text-gray-400">de {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(goal.target_amount)}</p>
          </div>
          <button 
            onClick={() => setIsContributeOpen(true)}
            className="bg-[#8B5CF6] text-white rounded-full px-4 py-1.5 text-xs font-medium hover:bg-[#7C3AED] shadow-sm transition-all"
          >
            Contribuir
          </button>
          
          <div className="relative">
            <button 
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-50 transition-colors"
            >
              {isMenuOpen ? <X className="w-4 h-4" /> : <MoreVertical className="w-4 h-4" />}
            </button>
            <AnimatePresence>
              {isMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: -10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -10 }}
                >
                  <MenuDropdown />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
        
        <ContributeModal 
          isOpen={isContributeOpen} 
          onClose={() => setIsContributeOpen(false)} 
          goal={goal} 
          onSuccess={onUpdate}
        />
      </motion.div>
    );
  }

  return (
    <motion.div 
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="group bg-white rounded-2xl shadow-sm p-5 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 relative"
    >
      <div className="flex justify-between items-start mb-6 uppercase">
        <div 
          className="w-12 h-12 rounded-xl flex items-center justify-center"
          style={{ backgroundColor: `${accentColor}15`, color: accentColor }}
        >
          <IconComponent className="w-6 h-6" />
        </div>
        
        <div className="relative">
          <button 
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-50 transition-colors"
          >
            {isMenuOpen ? <X className="w-5 h-5" /> : <MoreVertical className="w-5 h-5" />}
          </button>
          <AnimatePresence>
            {isMenuOpen && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: -10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -10 }}
              >
                <MenuDropdown />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="space-y-1 mb-4">
        <h3 className="font-bold text-[#1A1A2E] text-lg leading-tight truncate">{goal.title}</h3>
        <p className="text-sm">
          <span className="text-[#8B5CF6] font-bold">
            {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(goal.current_amount)}
          </span>
          <span className="text-gray-400 ml-1">
            de {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(goal.target_amount)}
          </span>
        </p>
      </div>

      <div className="w-full bg-gray-100 rounded-full h-2 mb-4 overflow-hidden relative">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          className="h-full transition-all duration-700 rounded-full"
          style={{ 
            background: `linear-gradient(to right, ${accentColor}, #8B5CF6)`
          }}
        />
      </div>

      <div className="flex items-center justify-between mb-6">
        <div className="flex flex-col">
          <span className="text-xs font-bold text-gray-400 uppercase tracking-tighter">{progress.toFixed(0)}% concluído</span>
          <span className="text-[11px] text-gray-500 font-medium">
            Faltam {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(remaining)}
          </span>
        </div>
        
        {goal.deadline && (
          <div className="flex items-center gap-1.5 text-[#8B5CF6] bg-[#EDE9FE] px-2 py-0.5 rounded-md">
            <Clock className="w-3 h-3" />
            <span className="text-[10px] font-bold uppercase">Meta em breve</span>
          </div>
        )}
      </div>

      <button 
        onClick={() => setIsContributeOpen(true)}
        className="w-full bg-[#8B5CF6] text-white rounded-full py-2.5 text-sm font-semibold hover:bg-[#7C3AED] shadow-[0_4px_12px_rgba(139,92,246,0.2)] transition-all flex items-center justify-center gap-2 group-hover:gap-3"
      >
        <span>Contribuir Agora</span>
        <ArrowRight className="w-4 h-4" />
      </button>

      <ContributeModal 
        isOpen={isContributeOpen} 
        onClose={() => setIsContributeOpen(false)} 
        goal={goal} 
        onSuccess={onUpdate}
      />
    </motion.div>
  );
}
