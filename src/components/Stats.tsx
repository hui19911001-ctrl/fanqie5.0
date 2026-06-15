import { useState, useEffect } from 'react';
import { Award, Flame, Zap, RefreshCw, Calendar, CheckSquare, BarChart2, Edit2, Trash2, Check, X, Plus } from 'lucide-react';
import { motion } from 'motion/react';
import { DailyStats, Task, PomodoroSettings, FocusLogEntry } from '../types';
import { playClick } from '../utils/audio';

interface StatsProps {
  stats: DailyStats;
  tasks: Task[];
  onResetStats: () => void;
  soundVolume: number;
  settings: PomodoroSettings;
  focusHistory: Record<string, number>;
  view?: 'summary' | 'charts' | 'all';
  focusLogs?: FocusLogEntry[];
  onUpdateDayMinutes?: (dateStr: string, minutes: number) => void;
  onAddManualTaskLog?: (taskTitle: string, minutes: number) => void;
  onUpdateTaskLogMinutes?: (taskTitle: string, minutes: number) => void;
  onResetChartsData?: () => void;
}

const formatDateStr = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getCurrentWeekDates = () => {
  const today = new Date();
  const day = today.getDay(); // 0 is Sunday, 1 is Monday, ..., 6 is Saturday
  const distanceToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(today);
  monday.setDate(today.getDate() + distanceToMonday);

  const dates = [];
  const dayLabels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    dates.push({
      dateStr: formatDateStr(d),
      label: dayLabels[i],
      isWeekend: i >= 5
    });
  }
  return dates;
};

export default function Stats({
  stats,
  tasks,
  onResetStats,
  soundVolume,
  settings,
  focusHistory = {},
  view = 'all',
  focusLogs = [],
  onUpdateDayMinutes,
  onAddManualTaskLog,
  onUpdateTaskLogMinutes,
  onResetChartsData,
}: StatsProps) {
  const [isResetConfirmingSummary, setIsResetConfirmingSummary] = useState(false);
  const [isResetConfirmingDashboard, setIsResetConfirmingDashboard] = useState(false);

  useEffect(() => {
    if (isResetConfirmingSummary) {
      const timer = setTimeout(() => setIsResetConfirmingSummary(false), 4000);
      return () => clearTimeout(timer);
    }
  }, [isResetConfirmingSummary]);

  useEffect(() => {
    if (isResetConfirmingDashboard) {
      const timer = setTimeout(() => setIsResetConfirmingDashboard(false), 4000);
      return () => clearTimeout(timer);
    }
  }, [isResetConfirmingDashboard]);

  const [editingDayStr, setEditingDayStr] = useState<string | null>(null);
  const [editingDayMinutes, setEditingDayMinutes] = useState<string>('');
  const [editingTaskTitle, setEditingTaskTitle] = useState<string | null>(null);
  const [editingTaskMinutes, setEditingTaskMinutes] = useState<string>('');
  const [deletingTaskTitle, setDeletingTaskTitle] = useState<string | null>(null);
  
  const [isAddingManualLog, setIsAddingManualLog] = useState<boolean>(false);
  const [manualTaskTitle, setManualTaskTitle] = useState<string>('');
  const [manualMinutes, setManualMinutes] = useState<string>('25');
  const [isResetConfirmingCharts, setIsResetConfirmingCharts] = useState<boolean>(false);

  useEffect(() => {
    if (deletingTaskTitle) {
      const timer = setTimeout(() => setDeletingTaskTitle(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [deletingTaskTitle]);

  useEffect(() => {
    if (isResetConfirmingCharts) {
      const timer = setTimeout(() => setIsResetConfirmingCharts(false), 4000);
      return () => clearTimeout(timer);
    }
  }, [isResetConfirmingCharts]);

  const todayStr = formatDateStr(new Date());
  const todayTasks = tasks.filter(task => !task.scheduledDate || task.scheduledDate <= todayStr);

  const todayFocusedMinutes = stats.totalFocusMinutes;
  const todayFocusedHours = parseFloat((todayFocusedMinutes / 60).toFixed(1));

  // Weekdates calculation (Monday to Sunday)
  const weekDates = getCurrentWeekDates();

  // Calculate weekly total focus time
  const totalWeekMinutes = weekDates.reduce((sum, item) => {
    const dayMinutes = item.dateStr === todayStr ? todayFocusedMinutes : (focusHistory[item.dateStr] || 0);
    return sum + dayMinutes;
  }, 0);
  const totalWeekHours = parseFloat((totalWeekMinutes / 60).toFixed(1));

  // Calculate daily average focus time based only on days in this week that have data
  const activeDaysCount = weekDates.filter(item => {
    const dayMinutes = item.dateStr === todayStr ? todayFocusedMinutes : (focusHistory[item.dateStr] || 0);
    return dayMinutes > 0;
  }).length;

  const elapsedDays = activeDaysCount > 0 ? activeDaysCount : 1;
  const averageDailyHours = activeDaysCount > 0
    ? parseFloat(((totalWeekMinutes / activeDaysCount) / 60).toFixed(1))
    : 0;

  // Determine standard daily focus target (derived from today's tasks or fallback of 4 Pomodoros)
  const todayTargetMinutes = todayTasks.reduce((sum, task) => {
    if (task.estimatedMinutes !== undefined && task.estimatedMinutes !== null) {
      return sum + task.estimatedMinutes;
    }
    return sum + (task.estimatedPoms * settings.focusTime);
  }, 0);
  const targetFocusMinutes = todayTargetMinutes > 0 ? todayTargetMinutes : (4 * settings.focusTime);
  const targetFocusHours = parseFloat((targetFocusMinutes / 60).toFixed(1));
  const remainingFocusHours = Math.max(0, parseFloat((targetFocusHours - todayFocusedHours).toFixed(1)));
  const percentCompleted = targetFocusMinutes > 0 ? Math.min(100, Math.round((todayFocusedMinutes / targetFocusMinutes) * 100)) : (todayFocusedMinutes > 0 ? 100 : 0);

  // For chart scaling: get max daily minutes of the entire week, default to 60 as standard
  const weeklyDailyMinutes = weekDates.map(item => {
    return item.dateStr === todayStr ? todayFocusedMinutes : (focusHistory[item.dateStr] || 0);
  });
  const maxWeeklyDailyMinutes = Math.max(60, ...weeklyDailyMinutes);

  // Dynamic remaining hours left in the calendar day, updated reactively
  const [dayRemainingHours, setDayRemainingHours] = useState(() => {
    const now = new Date();
    return parseFloat((24 - (now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600)).toFixed(1));
  });

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setDayRemainingHours(parseFloat((24 - (now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600)).toFixed(1)));
    };
    updateTime();
    const interval = setInterval(updateTime, 10000);
    return () => clearInterval(interval);
  }, []);

  // Set of week date strings for matching
  const weekDateStrings = new Set(weekDates.map(item => item.dateStr));

  // Aggregate weekly statistics from focusLogs as the primary source of truth, fall back to matching live tasks
  interface AggregatedTaskObj {
    title: string;
    focusedMinutes: number;
    completed: boolean;
    completionCount: number;
  }

  const aggregatedTasksMap: Record<string, AggregatedTaskObj> = {};

  // 1. Accumulate log entry stats
  const weeklyLogs = (focusLogs || []).filter(log => weekDateStrings.has(log.dateStr));
  
  // Track all task IDs already accounted for in focusLogs
  const loggedTaskIds = new Set(
    weeklyLogs.map(log => log.taskId).filter((id): id is string => !!id)
  );

  weeklyLogs.forEach(log => {
    const titleKey = log.taskTitle.trim();
    const mins = log.focusedMinutes || 0;
    if (mins <= 0) return;

    if (!aggregatedTasksMap[titleKey]) {
      aggregatedTasksMap[titleKey] = {
        title: log.taskTitle.trim(),
        focusedMinutes: 0,
        completed: log.completed,
        completionCount: 0,
      };
    }
    aggregatedTasksMap[titleKey].focusedMinutes += mins;
    if (!log.completed) {
      aggregatedTasksMap[titleKey].completed = false;
    }
    const completedPoms = log.completed 
      ? Math.max(1, Math.round(mins / settings.focusTime)) 
      : Math.round(mins / settings.focusTime);
    aggregatedTasksMap[titleKey].completionCount += completedPoms;
  });

  // 2. Safely merge current live tasks to catch in-progress work
  tasks.forEach(task => {
    // If the task's minutes are already accounted for in focusLogs, skip to avoid double counting!
    if (loggedTaskIds.has(task.id)) {
      return;
    }

    const taskDate = task.scheduledDate || todayStr;

    // Check if there is already a focus log entry for this exact task title on the scheduled date
    const hasExistingLogForTitle = weeklyLogs.some(
      log => log.taskTitle.toLowerCase().trim() === task.title.toLowerCase().trim() && log.dateStr === taskDate
    );
    if (hasExistingLogForTitle) {
      return;
    }

    const isThisWeek = task.scheduledDate && weekDateStrings.has(task.scheduledDate);
    const taskMins = task.focusedMinutes || (task.completedPoms * settings.focusTime) || 0;
    if (taskMins > 0 && (isThisWeek || !task.completed)) {
      const titleKey = task.title.trim();
      const comps = task.completedPoms > 0 
        ? task.completedPoms 
        : (task.completed ? Math.max(1, Math.round(taskMins / settings.focusTime)) : 0);

      if (!aggregatedTasksMap[titleKey]) {
        aggregatedTasksMap[titleKey] = {
          title: task.title.trim(),
          focusedMinutes: taskMins,
          completed: task.completed,
          completionCount: comps,
        };
      } else {
        aggregatedTasksMap[titleKey].focusedMinutes += taskMins;
        aggregatedTasksMap[titleKey].completionCount += comps;
      }
    }
  });

  // Safeguard: make sure we have at least 1 focus count if positive minutes are logged
  Object.values(aggregatedTasksMap).forEach(task => {
    if (task.focusedMinutes > 0 && task.completionCount <= 0) {
      task.completionCount = 1;
    }
  });

  const aggregatedWeeklyTasks = Object.values(aggregatedTasksMap).sort((a, b) => {
    return b.focusedMinutes - a.focusedMinutes; // Sort descending
  });

  // Format Helper definitions
  const formatMinutesToHoursAndMins = (totalMinutes: number) => {
    const cleanedMinutes = parseFloat(totalMinutes.toFixed(1));
    if (cleanedMinutes === 0) return '0 分钟';
    if (cleanedMinutes < 60) return `${cleanedMinutes} 分钟`;
    const hours = Math.floor(cleanedMinutes / 60);
    const minutes = Math.round(cleanedMinutes % 60);
    return minutes > 0 ? `${hours} 小时 ${minutes} 分钟` : `${hours} 小时`;
  };

  if (view === 'summary') {
    return (
      <div id="stats-summary-card" className="bg-white rounded-3xl p-6 border border-morandi-sand shadow-sm transition-all-custom flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-morandi-sand/40">
            <div>
              <h3 className="font-serif text-sm font-semibold tracking-tight text-morandi-charcoal flex items-center space-x-2">
                <span>今日与本周专注</span>
              </h3>
            </div>
            <button
              id="reset-stats-btn"
              onClick={() => {
                if (isResetConfirmingSummary) {
                  playClick(soundVolume);
                  onResetStats();
                  setIsResetConfirmingSummary(false);
                } else {
                  playClick(soundVolume);
                  setIsResetConfirmingSummary(true);
                }
              }}
              title="重置今日统计"
              className={`p-1 rounded transition-all text-[10px] flex items-center space-x-1 px-2 py-1 select-none ${
                isResetConfirmingSummary 
                  ? 'bg-morandi-rose text-white hover:bg-morandi-rose/90 font-medium scale-105' 
                  : 'bg-morandi-sand-light hover:bg-morandi-sand text-morandi-charcoal/50 hover:text-morandi-charcoal'
              }`}
            >
              <RefreshCw className={`w-2.5 h-2.5 ${isResetConfirmingSummary ? 'animate-spin' : ''}`} />
              <span>{isResetConfirmingSummary ? '确认重置？' : '重置今日'}</span>
            </button>
          </div>

          {/* Bento Grid Stats items */}
          <div className="grid grid-cols-3 gap-2 mb-4">
            {/* Card 1: Today Focus Hours */}
            <div className="bg-morandi-sage-light/30 p-2.5 rounded-xl border border-morandi-sage/10 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-morandi-slate font-semibold">今日已专注</span>
                <span className="text-sm">⏳</span>
              </div>
              <div className="mt-2.5 flex items-baseline space-x-0.5">
                <span className="text-lg font-mono font-bold text-morandi-slate">{todayFocusedHours}</span>
                <span className="text-[9px] text-morandi-slate/60 font-medium ml-0.5">小时</span>
              </div>
            </div>

            {/* Card 2: Today's Goal */}
            <div className="bg-amber-500/5 p-2.5 rounded-xl border border-amber-600/10 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-amber-700 font-semibold">今日目标</span>
                <span className="text-sm">🎯</span>
              </div>
              <div className="mt-2.5 flex items-baseline space-x-0.5">
                <span className="text-lg font-mono font-bold text-amber-700 leading-tight">{targetFocusHours}</span>
                <span className="text-[9px] text-amber-700/60 font-medium ml-0.5">小时</span>
              </div>
            </div>

            {/* Card 3: Remaining Focus */}
            <div className="bg-[#FAF2F2]/60 p-2.5 rounded-xl border border-morandi-rose/20 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-morandi-rose font-semibold">还需专注</span>
                <span className="text-sm">⏳</span>
              </div>
              <div className="mt-2.5 flex items-baseline space-x-0.5">
                <span className="text-lg font-mono font-bold text-[#E07A5F] leading-tight">
                  {remainingFocusHours}
                </span>
                <span className="text-[9px] text-[#E07A5F]/60 font-medium ml-0.5">小时</span>
              </div>
            </div>
          </div>

          {/* Remaining Focus Requirement */}
          <div className="bg-morandi-sand-light/20 p-4 rounded-2xl border border-morandi-sand/30 flex items-center justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="space-y-1 text-[11px]">
                <div className="flex items-center justify-between text-morandi-charcoal/80">
                  <span>今日剩余:</span>
                  <span className="font-mono font-bold text-morandi-charcoal/70">{dayRemainingHours} 小时</span>
                </div>
                
                <div className="flex items-center justify-between text-morandi-charcoal/80 pt-1 border-t border-morandi-sand/35">
                  <span>日均专注:</span>
                  <span className="font-mono font-bold text-morandi-charcoal">{averageDailyHours} 小时</span>
                </div>

                <div className="flex items-center justify-between text-morandi-rose font-medium pt-1">
                  <span>本周累计:</span>
                  <span className="font-mono font-bold">{totalWeekHours} 小时</span>
                </div>
              </div>
            </div>

            {/* Premium SVG Doughnut/Pie Chart */}
            <div className="relative flex-shrink-0 flex flex-col items-center justify-center p-1.5 bg-white rounded-xl shadow-sm border border-morandi-sand/20">
              <svg width="60" height="60" viewBox="0 0 68 68" className="transform -rotate-90">
                {/* Background track circle */}
                <circle
                  cx="34"
                  cy="34"
                  r="26"
                  className="fill-none stroke-morandi-sand/30"
                  strokeWidth="12"
                />
                {/* Foreground indicator circle */}
                <motion.circle
                  cx="34"
                  cy="34"
                  r="26"
                  className="fill-none stroke-morandi-sage"
                  strokeWidth="12"
                  strokeDasharray={163.4} // 2 * Math.PI * 26 = 163.36
                  animate={{
                    strokeDashoffset: 163.4 - (163.4 * percentCompleted) / 100
                  }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                  strokeLinecap="round"
                />
              </svg>
              {/* Central absolute text for completed ratio */}
              <div className="absolute inset-0 flex flex-col items-center justify-center select-none pt-1 pointer-events-none">
                <span className="text-[12px] font-mono font-black text-morandi-charcoal leading-none">
                  {percentCompleted}%
                </span>
                <span className="text-[7px] text-morandi-charcoal/40 scale-90 mt-0.5">已完成</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'charts') {
    return (
      <div id="stats-charts-card" className="bg-white rounded-3xl p-5 md:p-6 border border-morandi-sand shadow-sm transition-all-custom flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-morandi-sand/40 border-dashed">
            <div>
              <h3 className="font-serif text-sm font-semibold tracking-tight text-morandi-charcoal flex items-center space-x-2">
                <span>本周专注分析</span>
              </h3>
            </div>
            {onResetChartsData && (
              <button
                id="reset-charts-btn"
                onClick={() => {
                  playClick(soundVolume);
                  if (isResetConfirmingCharts) {
                    onResetChartsData();
                    setIsResetConfirmingCharts(false);
                    setEditingDayStr(null);
                    setEditingTaskTitle(null);
                  } else {
                    setIsResetConfirmingCharts(true);
                  }
                }}
                className={`p-1 rounded transition-all text-[10px] flex items-center space-x-1 px-2 py-1 select-none cursor-pointer ${
                  isResetConfirmingCharts 
                    ? 'bg-morandi-rose text-white hover:bg-morandi-rose/90 font-medium scale-105' 
                    : 'bg-morandi-sand-light hover:bg-morandi-sand text-morandi-charcoal/50 hover:text-morandi-charcoal'
                }`}
              >
                <RefreshCw className={`w-2.5 h-2.5 ${isResetConfirmingCharts ? 'animate-spin' : ''}`} />
                <span>{isResetConfirmingCharts ? '确认重置？' : '一键重置'}</span>
              </button>
            )}
          </div>

          {/* Weekly Monday to Sunday chart display */}
          <div id="weekly-chart" className="space-y-2 mb-4 bg-[#F6F4F0]/30 p-3.5 rounded-2xl border border-morandi-sand/35">
            <div className="flex items-center justify-between text-[11px] font-semibold text-morandi-charcoal mb-2">
              <span className="flex items-center space-x-1">
                <BarChart2 className="w-3.5 h-3.5 text-morandi-sage" />
                <span>周一至周日每日专注 (小时)</span>
              </span>
            </div>

            <div className="space-y-1.5">
              {weekDates.map((dayItem) => {
                const dayMinutes = dayItem.dateStr === todayStr ? todayFocusedMinutes : (focusHistory[dayItem.dateStr] || 0);
                const isToday = dayItem.dateStr === todayStr;
                const barWidth = Math.max(1.5, Math.min(100, Math.round((dayMinutes / maxWeeklyDailyMinutes) * 100)));
                const isEditingThisDay = editingDayStr === dayItem.dateStr;

                return (
                  <div 
                    key={dayItem.dateStr} 
                    className={`flex items-center justify-between text-xs py-1 px-1.5 rounded-lg transition-all relative z-10 group ${
                      isToday ? 'bg-morandi-sage-light/40 font-semibold shadow-3xs' : 'hover:bg-morandi-sand-light/20'
                    }`}
                  >
                    {/* Label with dynamic active highlighted marker */}
                    <div className="w-10 text-morandi-charcoal/70 flex items-center space-x-1 text-left select-none shrink-0">
                      {isToday && (
                        <span className="w-1.5 h-1.5 rounded-full bg-morandi-sage shrink-0 animate-pulse" />
                      )}
                      <span className={isToday ? 'text-morandi-sage font-bold' : ''}>
                        {dayItem.label}
                      </span>
                    </div>

                    {/* Horizontal visual chart gauge or editing input */}
                    {isEditingThisDay ? (
                      <div className="flex-1 mx-2 flex items-center space-x-1 bg-white px-2 py-0.5 rounded-lg border border-morandi-sand shadow-3xs">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={editingDayMinutes}
                          onChange={(e) => setEditingDayMinutes(e.target.value)}
                          className="w-full bg-transparent focus:outline-none text-[11px] font-mono text-morandi-charcoal text-center"
                          placeholder="分钟"
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              const mins = parseFloat(editingDayMinutes);
                              if (!isNaN(mins) && mins >= 0) {
                                playClick(soundVolume);
                                onUpdateDayMinutes?.(dayItem.dateStr, parseFloat(mins.toFixed(1)));
                                setEditingDayStr(null);
                              }
                            } else if (e.key === 'Escape') {
                              setEditingDayStr(null);
                            }
                          }}
                        />
                        <span className="text-[9px] text-morandi-charcoal/40 shrink-0 select-none">分</span>
                        <button
                          onClick={() => {
                            const mins = parseFloat(editingDayMinutes);
                            if (!isNaN(mins) && mins >= 0) {
                              playClick(soundVolume);
                              onUpdateDayMinutes?.(dayItem.dateStr, parseFloat(mins.toFixed(1)));
                              setEditingDayStr(null);
                            }
                          }}
                          className="text-emerald-600 hover:text-emerald-700 p-0.5 cursor-pointer"
                        >
                          <Check className="w-2.5 h-2.5" />
                        </button>
                        <button
                          onClick={() => setEditingDayStr(null)}
                          className="text-morandi-rose hover:text-morandi-rose/80 p-0.5 cursor-pointer"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        {/* Horizontal visual chart gauge */}
                        <div className="flex-1 mx-3 bg-morandi-sand-light/60 h-2 rounded-full overflow-hidden border border-morandi-sand/10 relative">
                          <motion.div
                             className={`h-full rounded-full ${
                              isToday ? 'bg-morandi-sage' : 'bg-morandi-sage/55'
                            }`}
                            initial={{ width: 0 }}
                            animate={{ width: `${barWidth}%` }}
                            transition={{ type: 'spring', damping: 15 }}
                          />
                        </div>

                        {/* Logged focus minutes count */}
                        <div className="text-right font-mono text-[10px] text-morandi-charcoal/50 select-none flex items-center space-x-1.5 shrink-0">
                          <div className="flex flex-col items-end">
                            {dayMinutes > 0 ? (
                              <span className={isToday ? 'text-morandi-sage font-bold' : ''}>
                                {parseFloat((dayMinutes / 60).toFixed(1))} 小时
                              </span>
                            ) : (
                              <span className="opacity-25">—</span>
                            )}
                          </div>
                          
                          {onUpdateDayMinutes && (
                            <div className="flex items-center transition-all duration-150 opacity-0 group-hover:opacity-100">
                              <button
                                onClick={() => {
                                  playClick(soundVolume);
                                  setEditingDayStr(dayItem.dateStr);
                                  setEditingDayMinutes(dayMinutes.toString());
                                }}
                                type="button"
                                title="手动修改此日专注时间"
                                className="p-0.5 text-morandi-charcoal/30 hover:text-morandi-sage transition-all duration-150 cursor-pointer"
                              >
                                <Edit2 className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Weekly Task-by-Task Focus Breakdown */}
          <div id="weekly-tasks-breakdown" className="bg-[#F6F4F0]/30 p-3.5 rounded-2xl border border-morandi-sand/35">
            <div className="flex items-center justify-between text-[11px] font-semibold text-morandi-charcoal mb-2 select-none">
              <span className="flex items-center space-x-1">
                <CheckSquare className="w-3.5 h-3.5 text-morandi-sage" />
                <span>本周各任务累计专注</span>
              </span>
            </div>

            {aggregatedWeeklyTasks.length === 0 ? (
              <div className="text-center py-4 text-[10px] text-morandi-charcoal/40 font-sans">
                本周尚无任何任务专注记录 🌱
              </div>
            ) : (
              <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-0.5 custom-scrollbar">
                {aggregatedWeeklyTasks.map((task, index) => {
                  const taskMins = task.focusedMinutes;
                  const formattedHours = parseFloat((taskMins / 60).toFixed(1));
                  const contributionPercent = Math.max(1, Math.min(100, Math.round((taskMins / (totalWeekMinutes || 1)) * 100)));
                  const isEditingThisTask = editingTaskTitle === task.title;

                  return (
                    <div key={index} className="flex flex-col py-1 px-1.5 rounded-lg hover:bg-morandi-sand-light/40 transition-all group">
                      {isEditingThisTask ? (
                        <div className="flex items-center space-x-1 bg-white px-2 py-1 rounded-lg border border-morandi-sand shadow-3xs w-full">
                          <span className="text-[10px] text-morandi-charcoal/70 truncate flex-1 font-medium">{task.title}</span>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            value={editingTaskMinutes}
                            onChange={(e) => setEditingTaskMinutes(e.target.value)}
                            className="w-14 bg-morandi-sand-light/30 border border-morandi-sand/30 rounded focus:outline-none text-[11px] font-mono text-morandi-charcoal text-center py-0.5"
                            placeholder="分钟"
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                const mins = parseFloat(editingTaskMinutes);
                                if (!isNaN(mins) && mins >= 0) {
                                  playClick(soundVolume);
                                  onUpdateTaskLogMinutes?.(task.title, parseFloat(mins.toFixed(1)));
                                  setEditingTaskTitle(null);
                                }
                              } else if (e.key === 'Escape') {
                                setEditingTaskTitle(null);
                              }
                            }}
                          />
                          <span className="text-[9px] text-morandi-charcoal/40 shrink-0 select-none">分</span>
                          <button
                            onClick={() => {
                              const mins = parseFloat(editingTaskMinutes);
                              if (!isNaN(mins) && mins >= 0) {
                                playClick(soundVolume);
                                onUpdateTaskLogMinutes?.(task.title, parseFloat(mins.toFixed(1)));
                                setEditingTaskTitle(null);
                              }
                            }}
                            title="保存修改"
                            className="text-emerald-700 hover:text-emerald-800 p-0.5 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              playClick(soundVolume);
                              onUpdateTaskLogMinutes?.(task.title, 0);
                              setEditingTaskTitle(null);
                            }}
                            title="清除此任务专注记录"
                            className="text-morandi-rose hover:text-morandi-rose/85 p-0.5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setEditingTaskTitle(null)}
                            title="取消"
                            className="text-morandi-charcoal/40 hover:text-morandi-charcoal/60 p-0.5 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between text-xs">
                            <div className="flex items-center space-x-2 min-w-0 flex-1">
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${task.completed ? 'bg-morandi-sage' : 'bg-morandi-rose'}`} />
                              <span className={`truncate text-morandi-charcoal/85 font-medium ${task.completed ? 'line-through text-morandi-charcoal/40 font-light' : ''}`}>
                                {task.title}
                              </span>
                            </div>
                            <div className="ml-2 font-mono text-[10px] text-morandi-charcoal/60 shrink-0 font-semibold text-right flex items-center space-x-1.5">
                              <div className="flex flex-col items-end">
                                <span className="leading-none">{formattedHours} 小时</span>
                                <span className="text-[8.5px] text-morandi-charcoal/45 font-normal tracking-wide mt-0.5 whitespace-nowrap">
                                  完成 {task.completionCount} 次
                                  {task.completionCount >= 2 && ` · 日均 ${parseFloat(((taskMins / elapsedDays) / 60).toFixed(1))} 小时`}
                                </span>
                              </div>
                              {onUpdateTaskLogMinutes && (
                                <div className={`flex items-center space-x-1 transition-all duration-150 ${
                                  deletingTaskTitle === task.title ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                                }`}>
                                  <button
                                    onClick={() => {
                                      playClick(soundVolume);
                                      setEditingTaskTitle(task.title);
                                      setEditingTaskMinutes(taskMins.toString());
                                    }}
                                    type="button"
                                    title="修改此任务累计专注时间"
                                    className="p-0.5 text-morandi-charcoal/30 hover:text-morandi-sage transition-all duration-150 cursor-pointer"
                                  >
                                    <Edit2 className="w-2.5 h-2.5" />
                                  </button>
                                  <button
                                    onClick={() => {
                                      playClick(soundVolume);
                                      if (deletingTaskTitle === task.title) {
                                        onUpdateTaskLogMinutes(task.title, 0);
                                        setDeletingTaskTitle(null);
                                      } else {
                                        setDeletingTaskTitle(task.title);
                                      }
                                    }}
                                    type="button"
                                    title={deletingTaskTitle === task.title ? "再次点击以删除此记录" : "删除此任务专注记录"}
                                    className={`p-0.5 transition-all duration-150 cursor-pointer ${
                                      deletingTaskTitle === task.title 
                                        ? 'text-morandi-rose scale-110 animate-bounce' 
                                        : 'text-morandi-charcoal/30 hover:text-morandi-rose'
                                    }`}
                                  >
                                    <Trash2 className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                          {/* Tiny representation bar showing task focus share */}
                          <div className="w-full bg-morandi-sand-light/50 h-1 rounded-full overflow-hidden mt-1 relative">
                            <div 
                              className={`h-full rounded-full ${task.completed ? 'bg-morandi-sage/70' : 'bg-morandi-rose/70'}`}
                              style={{ width: `${contributionPercent}%` }}
                            />
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Manual Entry Form ("补录专注时间") */}
          {onAddManualTaskLog && (
            <div className="mt-3">
              {isAddingManualLog ? (
                <div className="bg-[#FAF2F2]/40 rounded-2xl border border-morandi-rose/10 p-3 flex flex-col space-y-2 mt-2">
                  <span className="text-[10px] font-semibold text-morandi-charcoal/60">🌱 手动补录完成的一次专注</span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      className="text-[11px] bg-white border border-morandi-sand rounded-xl px-2.5 py-1.5 focus:outline-none focus:border-morandi-sage text-morandi-charcoal placeholder-morandi-charcoal/30"
                      placeholder="任务名称，如：阅读、写代码"
                      value={manualTaskTitle}
                      onChange={(e) => setManualTaskTitle(e.target.value)}
                    />
                    <div className="flex items-center space-x-1.5 bg-white border border-morandi-sand rounded-xl px-2 py-0.5">
                      <input
                        type="number"
                        min="1"
                        max="240"
                        className="w-full font-mono text-[11px] bg-transparent text-center focus:outline-none text-morandi-charcoal"
                        placeholder="分钟"
                        value={manualMinutes}
                        onChange={(e) => setManualMinutes(e.target.value)}
                      />
                      <span className="text-[9px] text-morandi-charcoal/40 shrink-0 select-none">分钟</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-end space-x-2">
                    <button
                      type="button"
                      onClick={() => setIsAddingManualLog(false)}
                      className="text-[10px] text-morandi-charcoal/50 hover:text-morandi-charcoal px-2.5 py-1 rounded bg-morandi-sand-light/50 cursor-pointer"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = manualTaskTitle.trim();
                        const parsedMins = parseFloat(manualMinutes);
                        if (!trimmed) return;
                        if (isNaN(parsedMins) || parsedMins <= 0) return;
                        playClick(soundVolume);
                        onAddManualTaskLog(trimmed, parsedMins);
                        setManualTaskTitle('');
                        setManualMinutes('25');
                        setIsAddingManualLog(false);
                      }}
                      className="text-[10px] font-medium text-white bg-morandi-rose hover:bg-morandi-rose/90 px-3 py-1 rounded shadow-3xs cursor-pointer"
                    >
                      保存补录
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => {
                    playClick(soundVolume);
                    setIsAddingManualLog(true);
                  }}
                  className="w-full mt-2.5 py-1.5 bg-morandi-sand-light/35 hover:bg-morandi-sand-light/60 text-morandi-charcoal/60 hover:text-morandi-charcoal text-[10px] font-semibold border border-dashed border-morandi-sand/65 rounded-xl transition-all flex items-center justify-center space-x-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>手动补录完成的专注时间</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Decorative Brand footer */}
        <div className="mt-4 pt-3 border-t border-morandi-sand/30 flex items-center justify-between text-[10px] text-morandi-charcoal/30 select-none">
          <span className="flex items-center space-x-1 bg-transparent">
            <Flame className="w-3 h-3 text-morandi-rose animate-pulse" />
            <span>本周专注分析</span>
          </span>
          <span className="font-mono">VER 1.3</span>
        </div>
      </div>
    );
  }

  return (
    <div id="stats-dashboard-card" className="bg-white rounded-3xl p-6 border border-morandi-sand shadow-sm transition-all-custom h-full flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-morandi-sand/40">
          <div>
            <h3 className="font-serif text-lg tracking-tight text-morandi-charcoal flex items-center space-x-2">
              <span>今日与本周专注</span>
            </h3>
          </div>
          <button
            id="reset-stats-btn"
            onClick={() => {
              if (isResetConfirmingDashboard) {
                playClick(soundVolume);
                onResetStats();
                setIsResetConfirmingDashboard(false);
              } else {
                playClick(soundVolume);
                setIsResetConfirmingDashboard(true);
              }
            }}
            title="重置今日统计"
            className={`p-1 rounded transition-all text-[10px] flex items-center space-x-1 px-2 py-1 select-none ${
              isResetConfirmingDashboard 
                ? 'bg-morandi-rose text-white hover:bg-morandi-rose/90 font-medium scale-105' 
                : 'bg-morandi-sand-light hover:bg-morandi-sand text-morandi-charcoal/50 hover:text-morandi-charcoal'
            }`}
          >
            <RefreshCw className={`w-2.5 h-2.5 ${isResetConfirmingDashboard ? 'animate-spin' : ''}`} />
            <span>{isResetConfirmingDashboard ? '确认重置？' : '重置今日'}</span>
          </button>
        </div>

        {/* Bento Grid Stats items */}
        <div className="grid grid-cols-3 gap-2 mb-5">
          {/* Card 1: Today Focus Hours */}
          <div className="bg-morandi-sage-light/30 p-2.5 rounded-xl border border-morandi-sage/10 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-morandi-slate font-semibold">今日已专注</span>
              <span className="text-sm">⏳</span>
            </div>
            <div className="mt-2.5 flex items-baseline space-x-0.5">
              <span className="text-lg font-mono font-bold text-morandi-slate">{todayFocusedHours}</span>
              <span className="text-[9px] text-morandi-slate/60 font-medium ml-0.5">小时</span>
            </div>
          </div>

          {/* Card 2: Today's Goal */}
          <div className="bg-amber-500/5 p-2.5 rounded-xl border border-amber-600/10 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-amber-700 font-semibold">今日目标</span>
              <span className="text-sm">🎯</span>
            </div>
            <div className="mt-2.5 flex items-baseline space-x-0.5">
              <span className="text-lg font-mono font-bold text-amber-700 leading-tight">{targetFocusHours}</span>
              <span className="text-[9px] text-amber-700/60 font-medium ml-0.5">小时</span>
            </div>
          </div>

          {/* Card 3: Remaining Focus */}
          <div className="bg-[#FAF2F2]/60 p-2.5 rounded-xl border border-morandi-rose/20 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-morandi-rose font-semibold">还需专注</span>
              <span className="text-sm">⏳</span>
            </div>
            <div className="mt-2.5 flex items-baseline space-x-0.5">
              <span className="text-lg font-mono font-bold text-[#E07A5F] leading-tight">
                {remainingFocusHours}
              </span>
              <span className="text-[9px] text-[#E07A5F]/60 font-medium ml-0.5">小时</span>
            </div>
          </div>
        </div>

        {/* Remaining Focus Requirement */}
        <div className="bg-morandi-sand-light/20 p-4 rounded-2xl border border-morandi-sand/30 mb-5 flex items-center justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="space-y-1 text-[11px]">
              <div className="flex items-center justify-between text-morandi-charcoal/80">
                <span>今日剩余:</span>
                <span className="font-mono font-bold text-morandi-charcoal/70">{dayRemainingHours} 小时</span>
              </div>
              
              <div className="flex items-center justify-between text-morandi-charcoal/80 pt-1 border-t border-morandi-sand/35">
                <span>日均专注:</span>
                <span className="font-mono font-bold text-morandi-charcoal">{averageDailyHours} 小时</span>
              </div>

              <div className="flex items-center justify-between text-morandi-rose font-medium pt-1">
                <span>本周累计:</span>
                <span className="font-mono font-bold">{totalWeekHours} 小时</span>
              </div>
            </div>
          </div>

          {/* Premium SVG Doughnut/Pie Chart */}
          <div className="relative flex-shrink-0 flex flex-col items-center justify-center p-1.5 bg-white rounded-xl shadow-sm border border-morandi-sand/20">
            <svg width="60" height="60" viewBox="0 0 68 68" className="transform -rotate-90">
              {/* Background track circle */}
              <circle
                cx="34"
                cy="34"
                r="26"
                className="fill-none stroke-morandi-sand/30"
                strokeWidth="12"
              />
              {/* Foreground indicator circle */}
              <motion.circle
                cx="34"
                cy="34"
                r="26"
                className="fill-none stroke-morandi-sage"
                strokeWidth="12"
                strokeDasharray={163.4} // 2 * Math.PI * 26 = 163.36
                animate={{
                  strokeDashoffset: 163.4 - (163.4 * percentCompleted) / 100
                }}
                transition={{ duration: 0.8, ease: "easeOut" }}
                strokeLinecap="round"
              />
            </svg>
            {/* Central absolute text for completed ratio */}
            <div className="absolute inset-0 flex flex-col items-center justify-center select-none pt-1 pointer-events-none">
              <span className="text-[12px] font-mono font-black text-morandi-charcoal leading-none">
                {percentCompleted}%
              </span>
              <span className="text-[7px] text-morandi-charcoal/40 scale-90 mt-0.5">已完成</span>
            </div>
          </div>
        </div>

        {/* Weekly Monday to Sunday chart display */}
        <div id="weekly-chart" className="space-y-2 mb-2 bg-[#F6F4F0]/30 p-3.5 rounded-2xl border border-morandi-sand/35">
          <div className="flex items-center justify-between text-[11px] font-semibold text-morandi-charcoal mb-2">
            <span className="flex items-center space-x-1">
              <BarChart2 className="w-3.5 h-3.5 text-morandi-sage" />
              <span>周一至周日每日专注 (小时)</span>
            </span>
          </div>

          <div className="space-y-1.5">
            {weekDates.map((dayItem) => {
              const dayMinutes = dayItem.dateStr === todayStr ? todayFocusedMinutes : (focusHistory[dayItem.dateStr] || 0);
              const isToday = dayItem.dateStr === todayStr;
              const barWidth = Math.max(1.5, Math.min(100, Math.round((dayMinutes / maxWeeklyDailyMinutes) * 100)));
              const isEditingThisDay = editingDayStr === dayItem.dateStr;

              return (
                <div 
                  key={dayItem.dateStr} 
                  className={`flex items-center justify-between text-xs py-1 px-1.5 rounded-lg transition-all relative z-10 group ${
                    isToday ? 'bg-morandi-sage-light/40 font-semibold shadow-3xs' : 'hover:bg-morandi-sand-light/20'
                  }`}
                >
                  {/* Label with dynamic active highlighted marker */}
                  <div className="w-10 text-morandi-charcoal/70 flex items-center space-x-1 text-left select-none shrink-0">
                    {isToday && (
                      <span className="w-1.5 h-1.5 rounded-full bg-morandi-sage shrink-0 animate-pulse" />
                    )}
                    <span className={isToday ? 'text-morandi-sage font-bold' : ''}>
                      {dayItem.label}
                    </span>
                  </div>

                  {/* Horizontal visual chart gauge or editing input */}
                  {isEditingThisDay ? (
                    <div className="flex-1 mx-2 flex items-center space-x-1 bg-white px-2 py-0.5 rounded-lg border border-morandi-sand shadow-3xs">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={editingDayMinutes}
                        onChange={(e) => setEditingDayMinutes(e.target.value)}
                        className="w-full bg-transparent focus:outline-none text-[11px] font-mono text-morandi-charcoal text-center"
                        placeholder="分钟"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            const mins = parseFloat(editingDayMinutes);
                            if (!isNaN(mins) && mins >= 0) {
                              playClick(soundVolume);
                              onUpdateDayMinutes?.(dayItem.dateStr, parseFloat(mins.toFixed(1)));
                              setEditingDayStr(null);
                            }
                          } else if (e.key === 'Escape') {
                            setEditingDayStr(null);
                          }
                        }}
                      />
                      <span className="text-[9px] text-morandi-charcoal/40 shrink-0 select-none">分</span>
                      <button
                        onClick={() => {
                          const mins = parseFloat(editingDayMinutes);
                          if (!isNaN(mins) && mins >= 0) {
                            playClick(soundVolume);
                            onUpdateDayMinutes?.(dayItem.dateStr, parseFloat(mins.toFixed(1)));
                            setEditingDayStr(null);
                          }
                        }}
                        className="text-emerald-600 hover:text-emerald-700 p-0.5 cursor-pointer"
                      >
                        <Check className="w-2.5 h-2.5" />
                      </button>
                      <button
                        onClick={() => setEditingDayStr(null)}
                        className="text-morandi-rose hover:text-morandi-rose/80 p-0.5 cursor-pointer"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Horizontal visual chart gauge */}
                      <div className="flex-1 mx-3 bg-morandi-sand-light/60 h-2 rounded-full overflow-hidden border border-morandi-sand/10 relative">
                        <motion.div
                          className={`h-full rounded-full ${
                            isToday ? 'bg-morandi-sage' : 'bg-morandi-sage/55'
                          }`}
                          initial={{ width: 0 }}
                          animate={{ width: `${barWidth}%` }}
                          transition={{ type: 'spring', damping: 15 }}
                        />
                      </div>

                      {/* Logged focus minutes count */}
                      <div className="text-right font-mono text-[10px] text-morandi-charcoal/50 select-none flex items-center space-x-1.5 shrink-0">
                        <div className="flex flex-col items-end">
                          {dayMinutes > 0 ? (
                            <span className={isToday ? 'text-morandi-sage font-bold' : ''}>
                              {parseFloat((dayMinutes / 60).toFixed(1))} 小时
                            </span>
                          ) : (
                            <span className="opacity-25">—</span>
                          )}
                        </div>
                        
                        {onUpdateDayMinutes && (
                          <div className="flex items-center transition-all duration-150 opacity-0 group-hover:opacity-100">
                            <button
                              onClick={() => {
                                playClick(soundVolume);
                                setEditingDayStr(dayItem.dateStr);
                                setEditingDayMinutes(dayMinutes.toString());
                              }}
                              type="button"
                              title="手动修改此日专注时间"
                              className="p-0.5 text-morandi-charcoal/30 hover:text-morandi-sage transition-all duration-150 cursor-pointer"
                            >
                              <Edit2 className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Weekly Task-by-Task Focus Breakdown */}
        <div id="weekly-tasks-breakdown" className="mt-4 bg-[#F6F4F0]/30 p-3.5 rounded-2xl border border-morandi-sand/35">
          <div className="flex items-center justify-between text-[11px] font-semibold text-morandi-charcoal mb-2 select-none">
            <span className="flex items-center space-x-1">
              <CheckSquare className="w-3.5 h-3.5 text-morandi-sage" />
              <span>本周各任务累计专注</span>
            </span>
          </div>

          {aggregatedWeeklyTasks.length === 0 ? (
            <div className="text-center py-4 text-[10px] text-morandi-charcoal/40 font-sans">
              本周尚无任何任务专注记录 🌱
            </div>
          ) : (
            <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-0.5 custom-scrollbar">
              {aggregatedWeeklyTasks.map((task, index) => {
                const taskMins = task.focusedMinutes;
                const formattedHours = parseFloat((taskMins / 60).toFixed(1));
                const contributionPercent = Math.max(1, Math.min(100, Math.round((taskMins / (totalWeekMinutes || 1)) * 100)));

                return (
                  <div key={index} className="flex flex-col py-1 px-1.5 rounded-lg hover:bg-morandi-sand-light/40 transition-all">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center space-x-2 min-w-0 flex-1">
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${task.completed ? 'bg-morandi-sage' : 'bg-morandi-rose'}`} />
                        <span className={`truncate text-morandi-charcoal/85 font-medium ${task.completed ? 'line-through text-morandi-charcoal/40 font-light' : ''}`}>
                          {task.title}
                        </span>
                      </div>
                      <div className="ml-2 font-mono text-[10px] text-morandi-charcoal/60 shrink-0 font-semibold text-right flex flex-col items-end">
                        <span className="leading-none">{formattedHours} 小时</span>
                        <span className="text-[8.5px] text-morandi-charcoal/45 font-normal tracking-wide mt-0.5 whitespace-nowrap">
                          完成 {task.completionCount} 次
                          {task.completionCount >= 2 && ` · 日均 ${parseFloat(((taskMins / elapsedDays) / 60).toFixed(1))} 小时`}
                        </span>
                      </div>
                    </div>
                    {/* Tiny representation bar showing task focus share */}
                    <div className="w-full bg-morandi-sand-light/50 h-1 rounded-full overflow-hidden mt-1 relative">
                      <div 
                        className={`h-full rounded-full ${task.completed ? 'bg-morandi-sage/70' : 'bg-morandi-rose/70'}`}
                        style={{ width: `${contributionPercent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Decorative Brand footer */}
      <div className="mt-4 pt-3 border-t border-morandi-sand/30 flex items-center justify-between text-[10px] text-morandi-charcoal/30 select-none">
        <span className="flex items-center space-x-1 bg-transparent">
          <Flame className="w-3 h-3 text-morandi-rose animate-pulse" />
          <span>慢专注工作法 · 莫兰迪简静白噪音</span>
        </span>
        <span className="font-mono">VER 1.3 · LOCAL STORAGE</span>
      </div>
    </div>
  );
}
