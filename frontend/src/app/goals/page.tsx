"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { 
  Plus, 
  ArrowLeft, 
  Target, 
  TrendingUp, 
  LayoutGrid, 
  List,
  Search,
  Filter
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/lib/hooks/use-auth";
import { goalsApi, Goal } from "@/lib/api-logic/goals-service";
import NewGoalModal from "@/components/goals/NewGoalModal";
import GoalCard from "@/components/goals/GoalCard";
import { toast } from "sonner";

export default function GoalsPage() {
  const router = useRouter();
  const { user, token, loading: authLoading } = useAuth();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [filter, setFilter] = useState<"active" | "completed" | "paused">("active");
  const [searchQuery, setSearchQuery] = useState("");

  const fetchGoals = async () => {
    if (!user || !token) return;
    try {
      setLoading(true);
      const data = await goalsApi.getGoals(user.id, token);
      setGoals(data);
    } catch (error) {
      console.error("Erro ao buscar metas:", error);
      toast.error("Não foi possível carregar suas metas.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && token) {
      fetchGoals();
    }
  }, [user, token]);

  const filteredGoals = goals.filter((goal) => {
    const matchesFilter = 
      filter === "active" ? goal.status === "active" :
      filter === "completed" ? goal.status === "completed" :
      goal.status === "paused";
    
    const matchesSearch = goal.title.toLowerCase().includes(searchQuery.toLowerCase());
    
    return matchesFilter && matchesSearch;
  });

  const totalTarget = goals.reduce((acc, goal) => acc + goal.target_amount, 0);
  const totalSaved = goals.reduce((acc, goal) => acc + goal.current_amount, 0);
  const overallProgress = totalTarget > 0 ? (totalSaved / totalTarget) * 100 : 0;

  return (
    <div className="min-h-screen bg-[#F5F5F7] pb-20">
      {/* Topbar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => router.back()}
              className="p-2 bg-white rounded-full shadow-sm text-gray-400 hover:text-[#8B5CF6] transition-all"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-2xl font-bold text-[#1A1A2E]">Metas Financeiras</h1>
              <p className="text-xs text-gray-400">Transforme seus sonhos em planos executáveis</p>
            </div>
          </div>

          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center justify-center gap-2 bg-[#8B5CF6] text-white rounded-full px-6 py-2.5 font-medium shadow-[0_4px_14px_rgba(139,92,246,0.3)] hover:bg-[#7C3AED] transition-all text-sm md:text-base"
          >
            <Plus className="w-5 h-5" />
            <span className="hidden sm:inline">Nova Meta</span>
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-10">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl shadow-sm p-6 hover:shadow-md transition-all duration-300"
          >
            <div className="flex items-center gap-4 mb-4">
              <div className="p-3 bg-[#EDE9FE] rounded-xl text-[#8B5CF6]">
                <Target className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Progresso Geral</p>
                <p className="text-2xl font-bold text-[#1A1A2E]">{overallProgress.toFixed(1)}%</p>
              </div>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${overallProgress}%` }}
                className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA]"
              />
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white rounded-2xl shadow-sm p-6 hover:shadow-md transition-all duration-300"
          >
            <div className="flex items-center gap-4">
              <div className="p-3 bg-[#D1FAE5] rounded-xl text-[#10B981]">
                <TrendingUp className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Acumulado</p>
                <p className="text-2xl font-bold text-[#10B981]">
                  {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalSaved)}
                </p>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Filters & View Toggle */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-12 bg-white rounded-2xl shadow-sm p-3">
          <div className="flex items-center gap-1 p-1 bg-gray-50 rounded-full">
            {(['active', 'completed', 'paused'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setFilter(t)}
                className={`px-5 py-2 rounded-full text-sm font-medium transition-all ${
                  filter === t 
                    ? "bg-[#8B5CF6] text-white shadow-sm" 
                    : "text-gray-400 hover:text-[#8B5CF6] hover:bg-[#EDE9FE]"
                }`}
              >
                {t === 'active' ? 'Ativas' : t === 'completed' ? 'Concluídas' : 'Pausadas'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input 
                type="text"
                placeholder="Buscar meta..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-4 py-2 bg-gray-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-[#8B5CF6]/10 w-48 sm:w-64"
              />
            </div>
            <div className="flex items-center gap-1 bg-gray-50 p-1 rounded-xl">
              <button 
                onClick={() => setViewMode("grid")}
                className={`p-1.5 rounded-lg transition-all ${viewMode === "grid" ? "bg-white text-[#8B5CF6] shadow-sm" : "text-gray-400 hover:text-gray-600"}`}
              >
                <LayoutGrid className="w-5 h-5" />
              </button>
              <button 
                onClick={() => setViewMode("list")}
                className={`p-1.5 rounded-lg transition-all ${viewMode === "list" ? "bg-white text-[#8B5CF6] shadow-sm" : "text-gray-400 hover:text-gray-600"}`}
              >
                <List className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Goals Grid */}
        <div className={`mt-8 ${viewMode === "grid" ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" : "space-y-4"}`}>
          {loading || authLoading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-white rounded-2xl h-64 animate-pulse shadow-sm" />
            ))
          ) : filteredGoals.length > 0 ? (
            <AnimatePresence mode="popLayout">
              {filteredGoals.map((goal) => (
                <GoalCard 
                  key={goal.id} 
                  goal={goal} 
                  onUpdate={fetchGoals}
                  viewMode={viewMode}
                  token={token}
                />
              ))}
            </AnimatePresence>
          ) : (
            <div className="col-span-full py-20 flex flex-col items-center text-center">
              <div className="p-6 bg-[#EDE9FE] rounded-[2.5rem] text-[#8B5CF6] mb-6">
                <Target className="w-12 h-12" />
              </div>
              <h3 className="text-xl font-bold text-[#1A1A2E]">Nenhuma meta encontrada</h3>
              <p className="text-gray-400 max-w-xs mt-2">
                {searchQuery ? "Nenhuma meta corresponde à sua busca." : "Defina objetivos financeiros e acompanhe seu progresso de forma inteligente."}
              </p>
              {!searchQuery && (
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="mt-8 bg-[#8B5CF6] text-white rounded-full px-8 py-3 font-medium shadow-[0_4px_14px_rgba(139,92,246,0.3)] hover:bg-[#7C3AED] transition-all"
                >
                  Criar minha primeira meta
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <NewGoalModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onSuccess={fetchGoals}
      />
    </div>
  );
}
