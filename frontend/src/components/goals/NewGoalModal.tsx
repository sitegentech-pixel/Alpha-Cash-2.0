"use client";

import { useState, useEffect } from "react";
import { 
  X, 
  Target, 
  Plus, 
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
  TrendingUp,
  CreditCard,
  Sparkles,
  ChevronRight
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { goalsApi } from "@/lib/api-logic/goals-service";
import { useAuth } from "@/lib/hooks/use-auth";
import { toast } from "sonner";

interface NewGoalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const AVAILABLE_ICONS = [
  { id: 'Plane', icon: Plane, label: 'Viagem' },
  { id: 'Car', icon: Car, label: 'Carro' },
  { id: 'Home', icon: Home, label: 'Casa' },
  { id: 'ShoppingBag', icon: ShoppingBag, label: 'Compra' },
  { id: 'GraduationCap', icon: GraduationCap, label: 'Estudo' },
  { id: 'Heart', icon: Heart, label: 'Saúde' },
  { id: 'Smartphone', icon: Smartphone, label: 'Tech' },
  { id: 'Baby', icon: Baby, label: 'Família' },
  { id: 'Briefcase', icon: Briefcase, label: 'Trabalho' },
  { id: 'Palmtree', icon: Palmtree, label: 'Lazer' },
  { id: 'Dumbbell', icon: Dumbbell, label: 'Esporte' },
  { id: 'Music', icon: Music, label: 'Música' },
  { id: 'Coffee', icon: Coffee, label: 'Social' },
  { id: 'Gamepad2', icon: Gamepad2, label: 'Jogos' },
  { id: 'Book', icon: Book, label: 'Educação' },
  { id: 'Camera', icon: Camera, label: 'Hobby' },
  { id: 'Bike', icon: Bike, label: 'Veículo' },
  { id: 'Star', icon: Star, label: 'Destaque' },
];

const COLORS = [
  "#8B5CF6", "#10B981", "#EF4444", "#F59E0B", 
  "#3B82F6", "#EC4899", "#14B8A6", "#F97316"
];

const QUICK_SUGGESTIONS = [
  { title: "Viagem dos Sonhos", target: 5000, icon: "Plane" },
  { title: "Reserva de Emergência", target: 10000, icon: "PiggyBank" },
  { title: "Novo Computador", target: 8000, icon: "Smartphone" },
  { title: "Upgrade de Carro", target: 20000, icon: "Car" },
];

export default function NewGoalModal({ isOpen, onClose, onSuccess }: NewGoalModalProps) {
  const { user, token } = useAuth();
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);
  
  const [formData, setFormData] = useState({
    title: "",
    target_amount: "",
    deadline: "",
    icon: "Target",
    color: "#8B5CF6",
  });

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setFormData({
        title: "",
        target_amount: "",
        deadline: "",
        icon: "Target",
        color: "#8B5CF6",
      });
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !token) return;

    if (!formData.title || !formData.target_amount) {
      toast.error("Preencha os campos obrigatórios");
      return;
    }

    try {
      setLoading(true);
      await goalsApi.createGoal(
        user.id,
        {
          title: formData.title,
          target_amount: Number(formData.target_amount),
          current_amount: 0,
          target_date: formData.deadline || undefined,
          icon: formData.icon,
          color: formData.color,
          status: "active",
          type: "savings", // Valor default exigido pela interface
          auto_track: false,
          priority: 1,
          start_date: new Date().toISOString().split('T')[0]
        },
        token
      );

      toast.success("Meta criada com sucesso!");
      onSuccess();
      onClose();
    } catch (error) {
      console.error("Erro ao criar meta:", error);
      toast.error("Não foi possível criar a meta.");
    } finally {
      setLoading(false);
    }
  };

  const applySuggestion = (sug: typeof QUICK_SUGGESTIONS[0]) => {
    setFormData({
      ...formData,
      title: sug.title,
      target_amount: sug.target.toString(),
      icon: sug.icon
    });
    setStep(2);
  };

  const SelectedIcon = AVAILABLE_ICONS.find(i => i.id === formData.icon)?.icon || Target;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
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
        className="relative w-full max-w-lg bg-white rounded-[2.5rem] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-8 pt-8 pb-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#1A1A2E]">Nova Meta Financeira</h2>
            <p className="text-xs text-gray-400">Defina seu objetivo e visualize seu sucesso</p>
          </div>
          <button 
            onClick={onClose}
            className="p-2 bg-gray-50 text-gray-400 hover:text-gray-600 rounded-xl transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-8 pb-8 space-y-6">
          {step === 1 ? (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-6"
            >
              <div className="space-y-3">
                <label className="text-xs font-semibold text-gray-600 block">Sugestões Rápidas</label>
                <div className="grid grid-cols-2 gap-3">
                  {QUICK_SUGGESTIONS.map((sug) => {
                    const SugIcon = AVAILABLE_ICONS.find(i => i.id === sug.icon)?.icon || Target;
                    return (
                      <button
                        key={sug.title}
                        type="button"
                        onClick={() => applySuggestion(sug)}
                        className="flex items-center gap-3 p-3 rounded-2xl border border-gray-100 hover:border-[#8B5CF6] hover:bg-[#EDE9FE] transition-all text-left group"
                      >
                        <div className="p-2 bg-gray-50 rounded-xl text-gray-400 group-hover:text-[#8B5CF6] group-hover:bg-white transition-all">
                          <SugIcon className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold text-gray-500 group-hover:text-[#8B5CF6]">{sug.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1.5 block">NOME DA META</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Viagem para o Japão"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full rounded-xl border-gray-200 px-4 py-3 text-sm focus:ring-2 focus:ring-[#A78BFA]/20 focus:border-[#A78BFA] transition-all"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1.5 block">VALOR ALVO (R$)</label>
                  <input
                    type="number"
                    required
                    placeholder="0,00"
                    value={formData.target_amount}
                    onChange={(e) => setFormData({ ...formData, target_amount: e.target.value })}
                    className="w-full rounded-xl border-gray-200 px-4 py-3 text-sm focus:ring-2 focus:ring-[#A78BFA]/20 focus:border-[#A78BFA] transition-all font-bold text-[#1A1A2E]"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-full bg-[#8B5CF6] text-white rounded-full py-3.5 font-bold shadow-[0_4px_14px_rgba(139,92,246,0.3)] hover:bg-[#7C3AED] transition-all flex items-center justify-center gap-2"
              >
                Próximo Passo
                <ChevronRight className="w-5 h-5" />
              </button>
            </motion.div>
          ) : (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-6"
            >
              <div className="flex items-center gap-6 p-6 bg-[#F5F5F7] rounded-[2rem]">
                <div 
                  className="w-20 h-20 rounded-[1.5rem] shadow-sm flex items-center justify-center transition-all duration-300"
                  style={{ backgroundColor: `${formData.color}20`, color: formData.color, border: `2px solid ${formData.color}40` }}
                >
                  <SelectedIcon className="w-10 h-10" />
                </div>
                <div className="flex-1">
                  <h4 className="font-bold text-[#1A1A2E] truncate">{formData.title || "Meta Sem Nome"}</h4>
                  <p className="text-sm font-bold opacity-70" style={{ color: formData.color }}>
                    {formData.target_amount ? `R$ ${Number(formData.target_amount).toLocaleString()}` : "R$ 0"}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <label className="text-xs font-semibold text-gray-600 block uppercase tracking-wider">Escolha um Ícone</label>
                <div className="grid grid-cols-6 gap-2 max-h-40 overflow-y-auto pr-2 custom-scrollbar">
                  {AVAILABLE_ICONS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setFormData({ ...formData, icon: item.id })}
                      className={`p-3 rounded-xl flex items-center justify-center transition-all ${
                        formData.icon === item.id 
                          ? "bg-[#EDE9FE] text-[#8B5CF6] border-2 border-[#8B5CF6]" 
                          : "bg-gray-50 text-gray-400 border-2 border-transparent hover:border-gray-200"
                      }`}
                    >
                      <item.icon className="w-5 h-5" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <label className="text-xs font-semibold text-gray-600 block uppercase tracking-wider">Cor de Acento</label>
                <div className="flex items-center justify-between px-2">
                  {COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setFormData({ ...formData, color })}
                      className={`w-8 h-8 rounded-full border-2 border-white transition-all ${
                        formData.color === color ? "ring-2 ring-offset-2 scale-110 shadow-lg" : "hover:scale-110"
                      }`}
                      style={{ backgroundColor: color, ringColor: color }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1.5 block">DATA LIMITE (OPCIONAL)</label>
                <input
                  type="date"
                  value={formData.deadline}
                  onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                  className="w-full rounded-xl border-gray-200 px-4 py-3 text-sm focus:ring-2 focus:ring-[#A78BFA]/20 focus:border-[#A78BFA] transition-all"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-6 py-3.5 text-sm font-bold text-gray-400 hover:text-gray-600 transition-all"
                >
                  Voltar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 bg-[#1A1A2E] text-white rounded-full py-3.5 font-bold shadow-xl hover:bg-black transition-all disabled:opacity-50"
                >
                  {loading ? "Criando..." : "Criar Meta"}
                </button>
              </div>
            </motion.div>
          )}
        </form>
      </motion.div>
    </div>
  );
}
