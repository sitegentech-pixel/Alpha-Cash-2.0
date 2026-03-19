import { ReactNode } from 'react';

interface TrendProps {
    value: number;
    isPositive: boolean;
}

interface MetricsCardProps {
    title: string;
    value: string | number;
    icon: ReactNode;
    iconBg?: string;
    trend?: TrendProps;
    subtitle?: string;
}

export default function MetricsCard({
    title,
    value,
    icon,
    iconBg = 'bg-indigo-50',
    trend,
    subtitle,
}: MetricsCardProps) {
    return (
        <div className="bg-white border border-gray-200 rounded-2xl p-6 hover:shadow-md transition-all">
            <div className="flex items-start justify-between mb-4">
                <div className={`p-3 ${iconBg} rounded-xl`}>{icon}</div>
                {trend && (
                    <span
                        className={`text-xs font-bold px-2 py-1 rounded-full ${
                            trend.isPositive
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                        }`}
                    >
                        {trend.isPositive ? '↑' : '↓'} {Math.abs(trend.value)}%
                    </span>
                )}
            </div>

            <p className="text-sm font-semibold text-gray-500 mb-1">{title}</p>
            <p className="text-3xl font-black text-gray-900">
                {typeof value === 'number' ? value.toLocaleString('pt-BR') : value}
            </p>
            {subtitle && (
                <p className="text-xs text-gray-400 mt-2 font-medium">{subtitle}</p>
            )}
        </div>
    );
}
