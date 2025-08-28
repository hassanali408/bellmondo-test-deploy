interface MetricCardProps {
  title: string;
  value: string | number;
  icon: string;
  trend?: {
    value: string;
    label: string;
    positive: boolean;
  };
  iconBgColor?: string;
  iconColor?: string;
}

export default function MetricCard({
  title,
  value,
  icon,
  trend,
  iconBgColor = 'bg-blue-100',
  iconColor = 'text-blue-600',
}: MetricCardProps) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <div className="min-w-0 flex-1">
          <p className="text-xs sm:text-sm font-medium text-gray-600 truncate">{title}</p>
          <p className="text-xl sm:text-3xl font-semibold text-gray-900 mt-1 sm:mt-2">{value}</p>
        </div>
        <div className={`w-10 h-10 sm:w-12 sm:h-12 ${iconBgColor} rounded-lg flex items-center justify-center flex-shrink-0 ml-3`}>
          <i className={`${icon} ${iconColor} text-lg sm:text-xl`}></i>
        </div>
      </div>
      {trend && (
        <div className="mt-3 sm:mt-4 flex items-center">
          <span className={`text-xs sm:text-sm font-medium ${trend.positive ? 'text-green-600' : 'text-red-600'}`}>
            {trend.value}
          </span>
          <span className="text-gray-500 text-xs sm:text-sm ml-2">{trend.label}</span>
        </div>
      )}
    </div>
  );
}
