"use client";

import { useState } from "react";
import { 
  X, 
  ArrowRight,
  Plane, Car, Home, ShoppingBag, GraduationCap, Heart, 
  Smartphone, Baby, Briefcase, Palmtree, Dumbbell, Music, 
  Coffee, Gamepad2, Book, Camera, Bike, Star,
  PiggyBank, TrendingUp, CreditCard, Sparkles,
  Target
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Goal, goalsApi } from "@/lib/api-logic/goals-service";
import { useAuth } from "@/lib/hooks/use-auth";
import { toast } from "sonner";

interface ContributeModalProps {
  isOpen: boolean;
  onClose: () => void;
  goal: Goal;
  onSuccess: () => void;
}

const iconMap: Record<string, any> = {
  Plane, Car, Home, ShoppingBag, GraduationCap, Heart, 
  Smartphone, Baby, Briefcase, Palmtree, Dumbbell, Music, 
  Coffee, Gamepad2, Book, Camera, Bike, Star,
  PiggyBank, TrendingUp, CreditCard, Sparkles
};

export default function ContributeModal({ isOpen, onClose, goal, onSuccess }: ContributeModalProps) {
  const { token } = useAuth();
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) {
      toast.error("Insira um valor válido");
      return;
    }

    if (!token) return;

    try {
      setLoading(true);
      await goalsApi.contribute(goal.id, Number(amount), "Contribuição via painel de metas", token);
      toast.success("Contribuição realizada com sucesso!");
      onSuccess();
      onClose();
      setAmount("");
    } catch (error) {
      console.error("Erro ao contribuir:", error);
      toast.error("Não foi possível realizar a contribuição.");
    } finally {
      setLoading(false);
    }
  };

  const IconComponent = iconMap[goal.icon] || Target;
  const accentColor = goal.color || "#8B5CF6";

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-[#1A1A2E]/60 backdrop-blur-sm"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative w-full max-w-sm bg-white rounded-[2.5rem] shadow-2xl overflow-hidden p-8"
      >
        <button 
          onClick={onClose}
          className="absolute top-6 right-6 p-2 bg-gray-50 text-gray-400 hover:text-gray-600 rounded-xl transition-all"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center text-center">
          <div 
            className="w-20 h-20 rounded-3xl flex items-center justify-center mb-6 shadow-sm"
            style={{ backgroundColor: `${accentColor}15`, color: accentColor }}
          >
            <IconComponent className="w-10 h-10" />
          </div>
          
          <h2 className="text-xl font-bold text-[#1A1A2E] mb-1">Contribuir para Meta</h2>
          <p className="text-sm text-gray-400 mb-8">{goal.title}</p>

          <form onSubmit={handleSubmit} className="w-full space-y-6">
            <div className="relative group">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-bold text-gray-300 group-focus-within:text-[#8B5CF6] transition-colors">R$</span>
              <input
                autoFocus
                type="number"
                step="0.01"
                placeholder="0,00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full bg-gray-50 border-2 border-transparent rounded-2xl pl-12 pr-4 py-4 text-2xl font-bold text-[#1A1A2E] placeholder:text-gray-200 focus:bg-white focus:border-[#8B5CF6] focus:ring-4 focus:ring-[#8B5CF6]/5 outline-none transition-all text-center"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[50, 100, 500].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmount(val.toString())}
                  className="py-2.5 rounded-xl border border-gray-100 text-xs font-bold text-gray-400 hover:border-[#8B5CF6] hover:text-[#8B5CF6] hover:bg-[#EDE9FE] transition-all"
                >
                  + R$ {val}
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#8B5CF6] text-white rounded-full py-4 font-bold shadow-[0_8px_20px_rgba(139,92,246,0.3)] hover:bg-[#7C3AED] hover:shadow-[0_8px_25px_rgba(139,92,246,0.4)] transition-all flex items-center justify-center gap-2 group disabled:opacity-50"
            >
              <span>{loading ? "Processando..." : "Confirmar Depósito"}</span>
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
