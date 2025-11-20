
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Screen, UserProgress, Chapter, MasteryLevel, ReviewTask, Badge } from './types';
import { TAO_CHAPTERS, BADGES } from './constants';
import { BookOpen, Home, Calendar as CalendarIcon, CheckCircle, Play, Brain, ChevronLeft, Mic, Volume2, Eye, EyeOff, Clock, ArrowRight, Sparkles, X, Lock, Info, Loader2, MicOff, RotateCcw } from 'lucide-react';
import { playChapterAudio, getChapterInterpretation, evaluateRecitation, AudioControl, RecitationResult } from './services/geminiService';

// --- Helper Functions ---

// Generate 3-month schedule based on the "Permanent Memory" rule
const generateReviewSchedule = (startDate: Date): ReviewTask[] => {
    const tasks: ReviewTask[] = [];
    const addDays = (date: Date, days: number) => {
        const result = new Date(date);
        result.setDate(result.getDate() + days);
        return result;
    };

    const formatDate = (date: Date) => {
        return date.toISOString().split('T')[0];
    };

    let currentDate = startDate;
    
    // Month 1: Week 1 (Daily) - 7 times
    for (let i = 1; i <= 7; i++) {
        currentDate = addDays(startDate, i);
        tasks.push({ date: formatDate(currentDate), completed: false });
    }

    // Month 1: Week 2 (Every 2 days) - ~3-4 times
    [2, 2, 2].forEach(gap => {
        currentDate = addDays(currentDate, gap);
        tasks.push({ date: formatDate(currentDate), completed: false });
    });

    // Month 1: Week 3 & 4 (Every 3 days) - ~4-5 times
    [3, 3, 3, 3, 3].forEach(gap => {
        currentDate = addDays(currentDate, gap);
        tasks.push({ date: formatDate(currentDate), completed: false });
    });

    // Month 2: Weekly - 4 times
    for (let i = 0; i < 4; i++) {
        currentDate = addDays(currentDate, 7);
        tasks.push({ date: formatDate(currentDate), completed: false });
    }

    // Month 3: Bi-weekly - 2 times
    for (let i = 0; i < 2; i++) {
        currentDate = addDays(currentDate, 14);
        tasks.push({ date: formatDate(currentDate), completed: false });
    }

    return tasks;
};

const calculateBadges = (progress: UserProgress[], streak: number): Badge[] => {
    const masteredCount = progress.filter(p => p.level === MasteryLevel.MASTERED).length;
    const learningCount = progress.filter(p => p.level === MasteryLevel.LEARNING).length;
    const totalStarted = masteredCount + learningCount;

    return BADGES.map(b => {
        let unlocked = false;
        if (b.id === 'novice') unlocked = totalStarted > 0; // Any progress
        if (b.id === 'seeker') unlocked = streak >= 3; // Login streak
        if (b.id === 'sage') unlocked = masteredCount >= 10; // 10 Mastered
        if (b.id === 'master') unlocked = masteredCount >= 81; // All Mastered
        return { ...b, unlocked };
    });
};

const NavButton: React.FC<{ icon: React.ReactNode, label: string, active: boolean, onClick: () => void }> = ({ icon, label, active, onClick }) => (
  <button 
    onClick={onClick}
    className={`flex flex-col items-center justify-center w-full py-3 transition-colors ${active ? 'text-zen-accent' : 'text-zen-gray'}`}
  >
    {React.cloneElement(icon as React.ReactElement<any>, { size: 24, strokeWidth: active ? 2.5 : 2 })}
    <span className="text-xs mt-1 font-serif">{label}</span>
  </button>
);

// --- Screens ---

// 1. Login Screen
const LoginScreen: React.FC<{ onLogin: () => void }> = ({ onLogin }) => (
  <div className="flex flex-col items-center justify-center h-screen bg-zen-bg text-zen-ink p-8 relative overflow-hidden">
    <div className="absolute top-[-100px] right-[-100px] opacity-5 pointer-events-none">
        <svg width="400" height="400" viewBox="0 0 200 200">
            <path fill="currentColor" d="M45.7,-76.8C58.9,-69.3,69.1,-56.6,76.3,-43.1C83.5,-29.6,87.6,-15.2,86.4,-1.2C85.2,12.8,78.6,26.4,69.7,38.4C60.8,50.4,49.5,60.8,37.1,68.5C24.7,76.2,11.2,81.2,-1.4,83.6C-14,86,-26.8,85.8,-38.6,80.1C-50.4,74.4,-61.2,63.2,-70.2,50.6C-79.2,38,-86.4,24,-87.8,9.5C-89.2,-5,-84.8,-20,-76.5,-32.7C-68.2,-45.4,-56,-55.8,-43.1,-63.4C-30.2,-71,-16.6,-75.8,-1.2,-73.8C14.2,-71.7,29.7,-62.8,45.7,-76.8Z" transform="translate(100 100)" />
        </svg>
    </div>
    <h1 className="text-6xl font-calligraphy text-zen-ink mb-4">道心</h1>
    <p className="text-lg font-serif text-zen-gray mb-12 tracking-widest">虚其心，实其腹</p>
    
    <button 
      onClick={onLogin}
      className="bg-[#07c160] text-white px-8 py-3 rounded-full flex items-center gap-2 shadow-lg active:scale-95 transition-transform"
    >
      <span className="font-bold">微信一键登录</span>
    </button>
    
    <p className="absolute bottom-8 text-xs text-zen-gray font-serif opacity-60">
      系统学习 · 科学抗遗忘 · 静心修身
    </p>
  </div>
);

// 2. Dashboard
const Dashboard: React.FC<{ progress: UserProgress[], badges: Badge[], streak: number, onStart: () => void }> = ({ progress, badges, streak, onStart }) => {
  const masteredCount = progress.filter(p => p.level === MasteryLevel.MASTERED).length;
  const learningCount = progress.filter(p => p.level === MasteryLevel.LEARNING).length;
  
  // Daily quote (Simulated)
  const quote = "千里之行，始于足下。";

  return (
    <div className="p-6 space-y-8 animate-fade-in pb-24">
      <header className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-serif font-bold text-zen-ink">早安，悟道者</h2>
          <p className="text-sm text-zen-gray mt-1">今日宜静心诵读</p>
        </div>
        <div className="w-10 h-10 rounded-full bg-zen-paper border border-zen-gray/20 flex items-center justify-center overflow-hidden">
           <img src="https://picsum.photos/100/100" alt="avatar" className="w-full h-full object-cover" />
        </div>
      </header>

      {/* Stats Card */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-zen-gray/10 relative overflow-hidden">
        <div className="absolute right-0 top-0 w-24 h-24 bg-zen-green/10 rounded-bl-full -mr-4 -mt-4"></div>
        <h3 className="text-lg font-serif font-bold mb-4">修行进度</h3>
        <div className="flex justify-around text-center">
          <div>
            <div className="text-3xl font-bold text-zen-accent">{masteredCount}</div>
            <div className="text-xs text-zen-gray mt-1">已悟 (章)</div>
          </div>
          <div>
            <div className="text-3xl font-bold text-zen-green">{learningCount}</div>
            <div className="text-xs text-zen-gray mt-1">在修 (章)</div>
          </div>
          <div>
            <div className="text-3xl font-bold text-zen-ink">{streak}</div>
            <div className="text-xs text-zen-gray mt-1">连续打卡 (天)</div>
          </div>
        </div>
      </div>

      {/* Daily Wisdom */}
      <div className="bg-zen-paper/50 p-6 rounded-2xl border-l-4 border-zen-accent">
        <h3 className="text-sm font-serif text-zen-gray mb-2">今日道语</h3>
        <p className="text-xl font-calligraphy text-zen-ink leading-relaxed">
            {quote}
        </p>
      </div>

      {/* Badges */}
      <div>
        <h3 className="text-lg font-serif font-bold mb-4">徽章墙</h3>
        <div className="grid grid-cols-4 gap-4">
            {badges.map(badge => (
                <div key={badge.id} className={`flex flex-col items-center transition-all duration-500 ${badge.unlocked ? 'opacity-100 scale-105' : 'opacity-40 grayscale scale-100'}`}>
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center text-2xl shadow-sm border mb-2 ${badge.unlocked ? 'bg-yellow-50 border-yellow-200' : 'bg-white border-zen-gray/20'}`}>
                        {badge.icon}
                    </div>
                    <span className="text-[10px] text-zen-ink">{badge.name}</span>
                </div>
            ))}
        </div>
      </div>

      <button onClick={onStart} className="w-full bg-zen-ink text-zen-bg py-4 rounded-xl font-serif text-lg shadow-lg active:scale-95 transition-transform flex items-center justify-center gap-2">
        <BookOpen size={20} />
        继续修行
      </button>
    </div>
  );
};

// 3. Chapter List
const ChapterList: React.FC<{ 
  chapters: Chapter[], 
  progress: UserProgress[], 
  onSelect: (id: number) => void 
}> = ({ chapters, progress, onSelect }) => {
  const [interpretation, setInterpretation] = useState<{ title: string, text: string } | null>(null);
  const [loadingId, setLoadingId] = useState<number | null>(null);

  const handleExplain = async (e: React.MouseEvent, chapter: Chapter) => {
    e.stopPropagation(); // Prevent triggering the row click
    setLoadingId(chapter.id);
    try {
      const text = await getChapterInterpretation(chapter.title, chapter.content.join('\n'));
      setInterpretation({ title: chapter.title, text });
    } catch (error) {
      console.error(error);
      setInterpretation({ title: chapter.title, text: "获取解读失败，请稍后再试。" });
    } finally {
      setLoadingId(null);
    }
  };
  
  const getStatus = (id: number) => {
    const p = progress.find(pr => pr.chapterId === id);
    return p ? p.level : MasteryLevel.NEW;
  };

  return (
    <div className="p-4 pb-24 animate-fade-in relative">
      <h2 className="text-2xl font-serif font-bold text-zen-ink mb-6 px-2">章节选择</h2>
      <div className="grid grid-cols-1 gap-4">
        {chapters.map(chapter => {
          const status = getStatus(chapter.id);
          const isMastered = status === MasteryLevel.MASTERED;
          const isLoading = loadingId === chapter.id;

          return (
            <button 
              key={chapter.id}
              onClick={() => onSelect(chapter.id)}
              className="relative bg-white p-5 rounded-xl text-left border border-zen-gray/10 shadow-sm transition-all active:scale-[0.98] hover:shadow-md w-full group"
            >
              <div className="flex justify-between items-center">
                <div className="flex-1 pr-2">
                    <div className="flex items-center justify-between mb-1">
                        <h3 className="text-lg font-serif font-bold text-zen-ink">{chapter.title}</h3>
                        {/* AI Interpretation Button */}
                        <div 
                            onClick={(e) => handleExplain(e, chapter)}
                            className="p-2 -mr-2 rounded-full hover:bg-zen-paper text-zen-gray hover:text-zen-accent transition-colors z-10"
                         >
                            {isLoading ? (
                                <div className="animate-spin w-4 h-4 border-2 border-zen-accent border-t-transparent rounded-full" />
                            ) : (
                                <div className="flex items-center gap-1 px-2 py-0.5 bg-zen-paper/50 rounded-full border border-zen-gray/5">
                                    <Sparkles size={12} className="text-zen-accent" />
                                    <span className="text-[10px] font-serif text-zen-gray">AI 释义</span>
                                </div>
                            )}
                        </div>
                    </div>
                    <p className="text-sm text-zen-gray truncate max-w-[200px] opacity-80">{chapter.content[0]}</p>
                </div>
                <div className="text-zen-accent pl-4 border-l border-zen-gray/10 ml-2 flex flex-col items-center justify-center">
                    {isMastered ? <CheckCircle size={20} /> : <div className="w-5 h-5 rounded-full border-2 border-zen-gray/30" />}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Interpretation Modal */}
      {interpretation && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-zen-ink/40 backdrop-blur-sm animate-in fade-in duration-200" onClick={() => setInterpretation(null)}>
            <div className="bg-zen-bg w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[70vh]" onClick={e => e.stopPropagation()}>
                <div className="p-4 border-b border-zen-gray/10 flex justify-between items-center bg-white">
                    <h3 className="font-serif font-bold text-lg text-zen-ink">{interpretation.title} · 释义</h3>
                    <button onClick={() => setInterpretation(null)} className="p-1 rounded-full hover:bg-zen-gray/10 transition-colors">
                        <X size={24} className="text-zen-gray" />
                    </button>
                </div>
                <div className="p-6 overflow-y-auto font-serif leading-relaxed text-zen-ink/80 text-justify bg-zen-paper/10">
                    {interpretation.text.split('\n').map((line, i) => (
                        <p key={i} className="mb-3 last:mb-0 indent-8">{line}</p>
                    ))}
                </div>
                <div className="p-3 border-t border-zen-gray/10 bg-white text-center">
                    <span className="text-[10px] text-zen-gray flex items-center justify-center gap-1 opacity-60">
                        <Sparkles size={10} /> 由 Google Gemini 提供智慧解读
                    </span>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

// 4. Intensive Training Mode
const IntensiveTrainingMode: React.FC<{
    chapter: Chapter,
    onBack: () => void,
    onComplete: (elapsedSeconds: number) => void
}> = ({ chapter, onBack, onComplete }) => {
    const [columns, setColumns] = useState<string[][]>([[], [], []]);
    // 0: Initial/Hidden, 1: Needs Review (Orange), 2: Mastered (Green)
    const [columnStates, setColumnStates] = useState<number[]>([0, 0, 0]);
    const [playingIndex, setPlayingIndex] = useState<number | null>(null);
    const [elapsedSeconds, setElapsedSeconds] = useState(0);
    const [showHelp, setShowHelp] = useState(true);
    const audioControlRef = useRef<AudioControl | null>(null);
    const storageKey = `training_progress_ch_${chapter.id}`;

    // Init columns
    useEffect(() => {
        const totalLines = chapter.content.length;
        const chunkSize = Math.ceil(totalLines / 3);
        const cols: string[][] = [[], [], []];
        chapter.content.forEach((line, idx) => {
            const colIndex = Math.min(Math.floor(idx / chunkSize), 2);
            cols[colIndex].push(line);
        });
        setColumns(cols);

        // Restore state if available
        const saved = localStorage.getItem(storageKey);
        if (saved) {
            try {
                const parsed = JSON.parse(saved) as { columnStates: number[], elapsedSeconds: number };
                setColumnStates(parsed.columnStates);
                setElapsedSeconds(parsed.elapsedSeconds);
                setShowHelp(false);
            } catch (e) { console.error(e) }
        }
    }, [chapter.id, chapter.content, storageKey]);

    // Timer
    useEffect(() => {
        const timer = setInterval(() => setElapsedSeconds(p => p + 1), 1000);
        return () => {
            clearInterval(timer);
            if (audioControlRef.current) audioControlRef.current.stop();
        };
    }, []);

    // Persist
    useEffect(() => {
        localStorage.setItem(storageKey, JSON.stringify({ columnStates, elapsedSeconds }));
    }, [columnStates, elapsedSeconds, storageKey]);

    const formatTime = (secs: number) => {
        const m = Math.floor(secs / 60);
        const s = secs % 60;
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    const handleColumnClick = async (colIndex: number) => {
        if (playingIndex === colIndex) return;

        if (playingIndex !== null && audioControlRef.current) {
            audioControlRef.current.stop();
            const prevIndex = playingIndex;
            setColumnStates(prev => {
                const n = [...prev];
                n[prevIndex] = 2; 
                return n;
            });
        }

        setPlayingIndex(colIndex);
        const textToPlay = columns[colIndex].join('，');
        
        try {
            const control = playChapterAudio(textToPlay);
            audioControlRef.current = control;
            const finishedNaturally = await control.promise;
            
            if (finishedNaturally) {
                setColumnStates(prev => {
                    const n = [...prev];
                    n[colIndex] = 1;
                    return n;
                });
            } 
            
        } catch (e) {
            console.error("Playback failed", e);
        } finally {
            setPlayingIndex(current => current === colIndex ? null : current);
            if (playingIndex === colIndex) {
                audioControlRef.current = null;
            }
        }
    };

    const allCompleted = columnStates.every(s => s > 0);

    const handleFinish = () => {
        if (!allCompleted) return;
        localStorage.removeItem(storageKey); 
        
        const m = Math.floor(elapsedSeconds / 60);
        const s = elapsedSeconds % 60;
        const humanTime = m > 0 ? `${m}分${s}秒` : `${s}秒`;
        
        alert(`训练结束！本次耗时 ${humanTime}。`);
        onComplete(elapsedSeconds);
    };

    return (
        <div className="flex flex-col h-screen bg-zen-bg relative select-none">
            {/* Help Modal Overlay */}
            {showHelp && (
                <div className="absolute inset-0 z-50 bg-zen-ink/60 backdrop-blur-[2px] flex items-center justify-center p-6 animate-in fade-in duration-200" onClick={() => setShowHelp(false)}>
                    <div className="bg-white w-full max-w-xs rounded-2xl p-6 shadow-2xl flex flex-col gap-4" onClick={e => e.stopPropagation()}>
                        <h3 className="text-lg font-serif font-bold text-zen-ink text-center">背诵法则</h3>
                        
                        <div className="space-y-4 text-sm">
                            <div className="flex gap-3 items-start">
                                <div className="mt-1 min-w-[24px] h-6 rounded-full bg-zen-paper flex items-center justify-center">
                                    <Play size={12} className="text-zen-ink"/>
                                </div>
                                <div>
                                    <span className="font-bold text-zen-ink block mb-0.5">点击即读</span>
                                    <p className="text-zen-gray leading-relaxed">点击竖栏朗读，跟随声音默背。</p>
                                </div>
                            </div>

                            <div className="flex gap-3 items-start">
                                <div className="mt-1 min-w-[24px] h-6 rounded-full bg-zen-green/20 flex items-center justify-center">
                                    <CheckCircle size={12} className="text-zen-green"/>
                                </div>
                                <div>
                                    <span className="font-bold text-zen-green block mb-0.5">中断 = 已掌握</span>
                                    <p className="text-zen-gray leading-relaxed">在播放结束前<span className="font-bold text-zen-ink">点击其他栏</span>中断，系统将盖章“已诵”。</p>
                                </div>
                            </div>

                            <div className="flex gap-3 items-start">
                                <div className="mt-1 min-w-[24px] h-6 rounded-full bg-orange-100 flex items-center justify-center">
                                    <Eye size={12} className="text-orange-500"/>
                                </div>
                                <div>
                                    <span className="font-bold text-orange-500 block mb-0.5">听完 = 需复习</span>
                                    <p className="text-zen-gray leading-relaxed">若完整听完，视为依赖提示，标记为“需复习”。</p>
                                </div>
                            </div>
                        </div>

                        <button 
                            onClick={() => setShowHelp(false)}
                            className="mt-2 w-full bg-zen-ink text-zen-bg py-3 rounded-xl font-serif font-bold hover:bg-zen-ink/90 transition-colors"
                        >
                            开始修行
                        </button>
                    </div>
                </div>
            )}

            <div className="flex items-center justify-between p-4 border-b border-zen-gray/10 bg-white shadow-sm z-10">
                <div className="flex items-center gap-1">
                    <button onClick={onBack} className="p-2 rounded-full hover:bg-zen-gray/10">
                        <ChevronLeft size={24} className="text-zen-ink" />
                    </button>
                    <button onClick={() => setShowHelp(true)} className="p-2 rounded-full hover:bg-zen-gray/10 text-zen-gray/60 hover:text-zen-ink transition-colors">
                        <Info size={20} />
                    </button>
                </div>
                <div className="flex flex-col items-center">
                    <h1 className="text-lg font-serif font-bold text-zen-ink">{chapter.title}</h1>
                    <div className="flex items-center gap-1 text-xs text-zen-gray font-mono">
                        <Clock size={10} /> {formatTime(elapsedSeconds)}
                    </div>
                </div>
                <button 
                    onClick={handleFinish} 
                    disabled={!allCompleted}
                    className={`px-3 py-1.5 text-xs rounded-full font-serif shadow-md transition-all flex items-center gap-1
                        ${allCompleted 
                            ? 'bg-zen-ink text-white active:scale-95 cursor-pointer' 
                            : 'bg-zen-gray/20 text-zen-gray cursor-not-allowed'}
                    `}
                >
                    {!allCompleted && <Lock size={10} />} 结束训练
                </button>
            </div>
            
            {/* Main Grid Container */}
            <div className="flex-1 flex flex-row bg-[#fcfaf2] relative overflow-hidden">
                {/* Background texture pattern */}
                <div className="absolute inset-0 pointer-events-none z-0 opacity-5" 
                     style={{backgroundImage: `url("data:image/svg+xml,%3Csvg width='20' height='20' viewBox='0 0 20 20' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%232b2b2b' fill-opacity='1' fill-rule='evenodd'%3E%3Ccircle cx='3' cy='3' r='1'/%3E%3Ccircle cx='13' cy='13' r='1'/%3E%3C/g%3E%3C/svg%3E")`}} 
                />

                {columns.map((lines, colIndex) => {
                    const state = columnStates[colIndex];
                    const isPlaying = playingIndex === colIndex;
                    
                    return (
                        <div key={colIndex} 
                             onClick={() => handleColumnClick(colIndex)} 
                             className={`
                                relative flex-1 h-full transition-all duration-500 ease-in-out cursor-pointer
                                border-r border-stone-200 last:border-r-0
                                flex flex-col items-center py-8
                                ${isPlaying ? 'bg-[#f0ebd8] shadow-inner' : 'hover:bg-[#f8f6ee]'}
                             `}
                        >
                             {/* Header Icon */}
                             <div className="h-8 mb-4 z-10 transition-all duration-300">
                                {isPlaying ? (
                                    <Volume2 className="text-zen-accent animate-pulse" size={20}/>
                                ) : state === 2 ? (
                                    <div className="w-2 h-2 bg-zen-green/20 rounded-full mt-2"></div>
                                ) : state === 1 ? (
                                    <Eye className="text-orange-400 opacity-60" size={18}/>
                                ) : (
                                    <div className="w-1 h-1 bg-zen-ink/20 rounded-full mt-2"></div>
                                )}
                            </div>

                            {/* Vertical Text Area */}
                            <div className={`
                                flex-1 w-full flex justify-center items-start overflow-hidden
                                transition-all duration-500
                                ${state === 2 && !isPlaying ? 'opacity-0 blur-sm scale-95' : 'opacity-100 scale-100'}
                            `}>
                                {/* 
                                    [writing-mode:vertical-rl] -> Text flows from Top to Bottom, Lines stack Right to Left.
                                    [text-orientation:upright] -> Characters stand up (correct for Chinese).
                                */}
                                <div className="[writing-mode:vertical-rl] [text-orientation:upright] h-full flex flex-wrap content-center gap-4 py-4 max-w-[90%]">
                                    {lines.map((line, lIdx) => (
                                        <p key={lIdx} className="font-serif text-xl text-zen-ink/90 tracking-[0.3em] leading-loose whitespace-nowrap select-none border-l border-transparent min-h-[1em]">
                                            {line}
                                        </p>
                                    ))}
                                </div>
                            </div>
                            
                            {/* Mastered Seal Overlay */}
                            {state === 2 && !isPlaying && (
                                <div className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none animate-in zoom-in duration-300">
                                    <div className="w-20 h-20 border-[3px] border-red-800/60 rounded-xl flex items-center justify-center transform rotate-[-8deg] opacity-80 mix-blend-multiply bg-red-50/10 backdrop-blur-[1px]">
                                        <div className="flex flex-col items-center justify-center">
                                            <span className="text-red-800 font-calligraphy text-3xl leading-none">已</span>
                                            <span className="text-red-800 font-calligraphy text-3xl leading-none mt-1">诵</span>
                                        </div>
                                    </div>
                                </div>
                            )}
                            
                            {/* Hint Overlay */}
                            {state === 0 && !isPlaying && (
                                <div className="absolute bottom-8 text-zen-gray/30 text-xs font-serif [writing-mode:vertical-rl] tracking-[0.3em] opacity-60">
                                    点击诵读
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

// 5. Check-in Mode (New Interaction with Audio Evaluation)
const CheckInMode: React.FC<{
    chapter: Chapter;
    onBack: () => void;
    onComplete: () => void;
}> = ({ chapter, onBack, onComplete }) => {
    // Step 0: Title Only (Start)
    // Step 1: Title + First Sentence (Opening)
    // Step 2: Full Text (Recite check - Requires Audio)
    const [step, setStep] = useState(0);
    const [isRecording, setIsRecording] = useState(false);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [evaluation, setEvaluation] = useState<RecitationResult | null>(null);
    const [isPeeking, setIsPeeking] = useState(false);
    const [hasPeeked, setHasPeeked] = useState(false);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);

    const passedThreshold = 80;
    const isPassed = evaluation && evaluation.score >= passedThreshold;

    const handleMainClick = () => {
        if (step < 2) {
            setStep(prev => prev + 1);
        } else if (step === 2) {
            // If passed, complete
            if (isPassed) {
                onComplete();
            }
        }
    };

    // Handle Title Click specifically for "Peeking" logic in Step 2
    const handleTitleClick = (e: React.MouseEvent) => {
        if (step === 2 && !isPassed) {
            e.stopPropagation();
            setIsPeeking(prev => {
                const nextState = !prev;
                if (!nextState) {
                    // If we are hiding it (returning to false), mark as having peeked
                    setHasPeeked(true);
                }
                return nextState;
            });
        } else {
            // If step < 2, let it bubble up to handleMainClick (which advances step)
            // or call it directly here if propagation stopped
        }
    };

    const startRecording = async () => {
        if (isRecording || isAnalyzing) return;
        setEvaluation(null);
        
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
            mediaRecorderRef.current = mediaRecorder;
            audioChunksRef.current = [];

            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    audioChunksRef.current.push(event.data);
                }
            };

            mediaRecorder.onstop = async () => {
                setIsAnalyzing(true);
                const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
                
                // Convert blob to base64
                const reader = new FileReader();
                reader.readAsDataURL(audioBlob);
                reader.onloadend = async () => {
                    const base64String = reader.result as string;
                    const base64Data = base64String.split(',')[1]; // Remove prefix

                    const result = await evaluateRecitation(base64Data, chapter.content.join(''));
                    setEvaluation(result);
                    setIsAnalyzing(false);
                };
            };

            mediaRecorder.start();
            setIsRecording(true);
        } catch (err) {
            console.error("Mic error", err);
            alert("无法访问麦克风，请检查权限。");
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            // Stop tracks
            mediaRecorderRef.current.stream.getTracks().forEach(t => t.stop());
        }
    };

    return (
        <div className="flex flex-col h-screen bg-zen-bg relative overflow-hidden" onClick={handleMainClick}>
             {/* Header */}
             <div className="flex items-center justify-between p-4 absolute top-0 w-full z-10" onClick={(e) => e.stopPropagation()}>
                <button onClick={onBack} className="p-2 rounded-full hover:bg-zen-gray/10 bg-white/50 backdrop-blur">
                    <ChevronLeft size={24} className="text-zen-ink" />
                </button>
                <div className="px-3 py-1 bg-zen-paper/80 rounded-full text-xs text-zen-gray font-serif backdrop-blur transition-all duration-300">
                    {step === 0 && "点击屏幕开始打卡"}
                    {step === 1 && "再次点击开始背诵"}
                    {step === 2 && isPeeking && "再次点击标题隐藏经文"}
                    {step === 2 && !isPeeking && !evaluation && "背不出？点击标题查看全文"}
                    {step === 2 && isPassed && "背诵通过，点击完成"}
                </div>
                <div className="w-10"></div> 
            </div>

            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center cursor-pointer select-none">
                <h1 
                    onClick={handleTitleClick}
                    className={`font-calligraphy text-5xl text-zen-ink mb-12 transition-all duration-700 z-20 relative
                        ${step === 0 ? 'scale-110' : 'scale-100'}
                        ${(step === 2 && !isPassed) ? 'hover:text-zen-accent cursor-zoom-in active:scale-95' : ''}
                    `}
                >
                    {chapter.title}
                    {step === 2 && !isPassed && !isPeeking && (
                        <span className="absolute -top-4 -right-4 text-[10px] bg-zen-paper border border-zen-gray/20 px-1.5 rounded text-zen-gray font-sans opacity-60">
                            提示
                        </span>
                    )}
                </h1>

                {/* First Sentence (Visible in Step 1 & 2) */}
                <div className={`transition-opacity duration-700 ${step >= 1 ? 'opacity-100' : 'opacity-0'}`}>
                    <p className="text-2xl font-serif text-zen-ink leading-loose mb-8 relative inline-block">
                        <span className="absolute -left-4 -top-4 text-4xl text-zen-accent/20">“</span>
                        {chapter.content[0]}
                        <span className="absolute -right-4 -bottom-4 text-4xl text-zen-accent/20">”</span>
                    </p>
                </div>

                {/* Rest of Content (Visible ONLY when passed OR Peeking) */}
                <div className={`space-y-4 transition-all duration-700 ${(step === 2 && (isPassed || isPeeking)) ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10 pointer-events-none absolute bottom-0'}`}>
                    {(step === 2 && (isPassed || isPeeking)) && chapter.content.slice(1).map((line, idx) => (
                        <p key={idx} className="text-lg font-serif text-zen-gray/80">{line}</p>
                    ))}
                </div>
            </div>

            {/* Recording Interface - Only visible in Step 2 */}
            {step === 2 && !isPeeking && (
                <div className="absolute bottom-0 left-0 right-0 flex flex-col items-center z-20 pb-12 pt-32 pointer-events-none" onClick={e => e.stopPropagation()}>
                    {/* Gradient Mask */}
                    <div className="absolute inset-0 bg-gradient-to-t from-zen-bg via-zen-bg/95 to-transparent pointer-events-none" />

                    <div className="pointer-events-auto w-full flex flex-col items-center px-4 relative z-10">
                        
                        {/* Score Display & Reason */}
                        {evaluation && !isRecording && !isAnalyzing && (
                            <div className="w-full max-w-xs bg-[#fcfaf2] shadow-[0_8px_30px_rgb(0,0,0,0.12)] rounded-2xl p-5 border border-[#e6e0d0] flex flex-col items-center mb-6 animate-in zoom-in-95 duration-300 relative">
                                {/* Decorative corner */}
                                <div className="absolute top-2 right-2 text-zen-gray/20"><Sparkles size={16}/></div>

                                <div className={`w-20 h-20 rounded-full border-[3px] flex items-center justify-center mb-4 bg-white shadow-sm relative
                                    ${isPassed ? 'border-zen-green text-zen-green' : 'border-zen-accent text-zen-accent'}`}
                                >
                                    <div className="text-center">
                                        <span className="text-3xl font-bold font-serif block leading-none mt-1">{evaluation.score}</span>
                                        <span className="text-[10px] font-serif opacity-80">分</span>
                                    </div>
                                    {/* Status Badge */}
                                    <div className={`absolute -bottom-2 px-2 py-0.5 rounded-full text-[10px] font-bold text-white shadow-sm
                                        ${isPassed ? 'bg-zen-green' : 'bg-zen-accent'}`}>
                                        {isPassed ? '通过' : '未过'}
                                    </div>
                                </div>
                                
                                <div className="w-full text-sm font-serif text-zen-ink/80 text-justify leading-relaxed bg-white/50 p-3 rounded-lg border border-zen-gray/5">
                                    {evaluation.reason}
                                </div>
                            </div>
                        )}

                        {/* Action Button */}
                        {isAnalyzing ? (
                            <div className="w-16 h-16 rounded-full bg-white shadow-lg flex items-center justify-center">
                                <Loader2 className="animate-spin text-zen-gray" size={32} />
                            </div>
                        ) : isPassed ? (
                            <button onClick={onComplete} className="bg-zen-green text-white px-8 py-3 rounded-full font-bold shadow-lg flex items-center gap-2 animate-in zoom-in">
                                <CheckCircle size={20} /> 完成打卡
                            </button>
                        ) : (
                            <button 
                                onClick={isRecording ? stopRecording : startRecording}
                                className={`w-16 h-16 rounded-full shadow-xl flex items-center justify-center transition-all duration-300
                                    ${isRecording 
                                        ? 'bg-zen-accent scale-110 ring-4 ring-zen-accent/30' 
                                        : 'bg-zen-ink text-white hover:bg-zen-ink/90'}
                                `}
                            >
                                {isRecording ? (
                                    <div className="w-6 h-6 bg-white rounded-sm animate-pulse" /> // Stop Icon
                                ) : (hasPeeked || evaluation) ? (
                                    <RotateCcw size={28} /> // Retry icon
                                ) : (
                                    <Mic size={28} />
                                )}
                            </button>
                        )}

                        <p className="mt-4 text-xs text-zen-gray/60">
                            {isRecording 
                                ? "点击停止结束录音" 
                                : isAnalyzing 
                                    ? "AI 正在评分..." 
                                    : isPassed 
                                        ? "" 
                                        : (evaluation && !isPassed) ? `分数不足 ${passedThreshold}，请重试` 
                                        : hasPeeked ? "再试一次" : "点击麦克风开始背诵验证"
                            }
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
};

// 6. Review Plan (Updated)
const ReviewPlan: React.FC<{ 
    progress: UserProgress[], 
    onCheckIn: (chapterId: number, date: string) => void 
}> = ({ progress, onCheckIn }) => {
    const [selectedDate, setSelectedDate] = useState<Date>(new Date());
    
    // Aggregate all tasks from all chapters
    const allTasksMap = new Map<string, { chapterId: number, completed: boolean }[]>();
    progress.forEach(p => {
        p.schedule.forEach(task => {
            const tasks = allTasksMap.get(task.date) || [];
            tasks.push({ chapterId: p.chapterId, completed: task.completed });
            allTasksMap.set(task.date, tasks);
        });
    });

    const formatDateKey = (date: Date) => date.toISOString().split('T')[0];
    const selectedDateKey = formatDateKey(selectedDate);
    const selectedTasks = allTasksMap.get(selectedDateKey) || [];
    
    const weekDays = ['日', '一', '二', '三', '四', '五', '六'];

    // Generate calendar grid for current month (simple view)
    const getCalendarDays = () => {
        const year = selectedDate.getFullYear();
        const month = selectedDate.getMonth();
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        const days = [];
        
        // Pad start
        for(let i=0; i<firstDay.getDay(); i++) days.push(null);
        // Days
        for(let i=1; i<=lastDay.getDate(); i++) days.push(new Date(year, month, i));
        return days;
    };

    return (
        <div className="p-6 pb-24 animate-fade-in space-y-6">
             <h2 className="text-2xl font-serif font-bold text-zen-ink">抗遗忘复习计划</h2>
             
             {/* Permanent Memory Path Info Card */}
             <div className="bg-white p-5 rounded-xl shadow-sm border border-zen-gray/10">
                <div className="flex items-center gap-2 mb-3">
                    <Brain className="text-zen-accent" size={20} />
                    <h3 className="font-bold text-zen-ink text-sm">永久记忆周期 (90天)</h3>
                </div>
                <div className="flex items-center justify-between text-[10px] text-zen-gray relative">
                    {/* Timeline Line */}
                    <div className="absolute top-4 left-4 right-4 h-0.5 bg-zen-gray/20 -z-10"></div>
                    
                    <div className="flex flex-col items-center bg-white px-1 z-10">
                        <div className="w-2 h-2 rounded-full bg-zen-accent mb-1"></div>
                        <span>第1月</span>
                        <span className="text-zen-accent font-bold">密-疏</span>
                    </div>
                    <div className="flex flex-col items-center bg-white px-1 z-10">
                        <div className="w-2 h-2 rounded-full bg-zen-green mb-1"></div>
                        <span>第2月</span>
                        <span className="text-zen-green font-bold">每周</span>
                    </div>
                    <div className="flex flex-col items-center bg-white px-1 z-10">
                        <div className="w-2 h-2 rounded-full bg-zen-ink mb-1"></div>
                        <span>第3月</span>
                        <span className="text-zen-ink font-bold">每2周</span>
                    </div>
                </div>
                <p className="text-xs text-zen-gray mt-3 bg-zen-paper/30 p-2 rounded">
                    系统根据艾宾浩斯遗忘曲线，为您自动生成三个月的科学复习安排，助您将短时记忆转化为永久记忆。
                </p>
             </div>

             {/* Calendar */}
             <div className="bg-white p-4 rounded-xl shadow-sm border border-zen-gray/10">
                <div className="flex justify-between items-center mb-4">
                    <span className="font-bold font-serif text-zen-ink text-lg">{selectedDate.getFullYear()}年{selectedDate.getMonth()+1}月</span>
                    <div className="flex gap-2">
                        <button onClick={() => setSelectedDate(d => { const n = new Date(d); n.setMonth(n.getMonth()-1); return n; })}><ChevronLeft size={20} /></button>
                        <button onClick={() => setSelectedDate(d => { const n = new Date(d); n.setMonth(n.getMonth()+1); return n; })}><ChevronLeft size={20} className="rotate-180" /></button>
                    </div>
                </div>
                <div className="grid grid-cols-7 text-center text-xs font-serif mb-2 text-zen-gray">
                    {weekDays.map(d => <div key={d}>{d}</div>)}
                </div>
                <div className="grid grid-cols-7 text-center gap-y-2">
                    {getCalendarDays().map((day, idx) => {
                        if (!day) return <div key={idx} />;
                        const dKey = formatDateKey(day);
                        const hasTask = allTasksMap.has(dKey);
                        const tasksForDay = allTasksMap.get(dKey);
                        const allDone = tasksForDay?.every(t => t.completed);
                        const isSelected = day.getDate() === selectedDate.getDate() && day.getMonth() === selectedDate.getMonth();

                        return (
                            <button 
                                key={idx} 
                                onClick={() => setSelectedDate(day)}
                                className={`w-8 h-8 mx-auto flex flex-col items-center justify-center rounded-full text-sm relative transition-all
                                    ${isSelected ? 'bg-zen-ink text-white shadow-md' : 'text-zen-ink hover:bg-zen-gray/10'}
                                `}
                            >
                                {day.getDate()}
                                {hasTask && !isSelected && (
                                    <div className={`w-1 h-1 rounded-full absolute bottom-1 ${allDone ? 'bg-zen-green' : 'bg-zen-accent'}`}></div>
                                )}
                            </button>
                        );
                    })}
                </div>
             </div>

             {/* Task List for Selected Date */}
             <div className="space-y-3">
                <h3 className="font-serif font-bold text-zen-ink text-lg">
                    {selectedDate.getDate() === new Date().getDate() ? '今日打卡' : `${selectedDate.getMonth()+1}月${selectedDate.getDate()}日 任务`}
                </h3>
                
                {selectedTasks.length === 0 ? (
                    <div className="text-center py-8 text-zen-gray/60 font-serif">
                        <div className="mb-2 text-2xl">🍵</div>
                        今日无复习任务，静心修养
                    </div>
                ) : (
                    selectedTasks.map((task, idx) => {
                        const chapter = TAO_CHAPTERS.find(c => c.id === task.chapterId);
                        return (
                            <div key={idx} className={`p-4 rounded-xl border flex justify-between items-center transition-all ${task.completed ? 'bg-zen-paper/20 border-zen-gray/10' : 'bg-white border-zen-gray/10 shadow-sm border-l-4 border-l-zen-accent'}`}>
                                <div>
                                    <h4 className={`font-serif font-bold ${task.completed ? 'text-zen-gray line-through' : 'text-zen-ink'}`}>
                                        {chapter?.title}
                                    </h4>
                                    <div className="flex items-center gap-2 mt-1">
                                        <span className="text-xs px-2 py-0.5 bg-zen-bg rounded text-zen-gray border border-zen-gray/10">背诵复习</span>
                                    </div>
                                </div>
                                {task.completed ? (
                                    <div className="text-zen-green flex items-center gap-1 text-xs font-bold">
                                        <CheckCircle size={16} /> 已完成
                                    </div>
                                ) : (
                                    <button 
                                        onClick={() => onCheckIn(task.chapterId, selectedDateKey)}
                                        className="px-4 py-2 bg-zen-ink text-zen-bg rounded-full text-sm font-serif shadow hover:bg-zen-ink/90 flex items-center gap-1"
                                    >
                                        去打卡 <ArrowRight size={14}/>
                                    </button>
                                )}
                            </div>
                        );
                    })
                )}
             </div>
        </div>
    );
};

// --- Main App Container ---

export default function App() {
  const [screen, setScreen] = useState<Screen>(Screen.LOGIN);
  const [activeTab, setActiveTab] = useState<Screen>(Screen.DASHBOARD);
  const [selectedChapterId, setSelectedChapterId] = useState<number | null>(null);
  const [checkInDate, setCheckInDate] = useState<string | null>(null);
  const [loginStreak, setLoginStreak] = useState(3); // Mock streak
  
  // Mock Progress Data
  const [userProgress, setUserProgress] = useState<UserProgress[]>([
    { chapterId: 1, level: MasteryLevel.LEARNING, lastReviewed: null, nextReview: null, consecutiveCorrect: 0, schedule: [] },
    { chapterId: 2, level: MasteryLevel.NEW, lastReviewed: null, nextReview: null, consecutiveCorrect: 0, schedule: [] }
  ]);

  // Derived state for badges
  const [currentBadges, setCurrentBadges] = useState<Badge[]>(BADGES);

  // Initialize some mock schedule data for demo purposes
  useEffect(() => {
      // Create a fake schedule for Chapter 1 starting a few days ago to show history
      const demoStartDate = new Date();
      demoStartDate.setDate(demoStartDate.getDate() - 3);
      
      setUserProgress(prev => prev.map(p => {
          if (p.chapterId === 1 && p.schedule.length === 0) {
              const sched = generateReviewSchedule(demoStartDate);
              // Mark first few as done
              sched[0].completed = true;
              sched[1].completed = true;
              sched[2].completed = true;
              return { ...p, schedule: sched };
          }
          return p;
      }));
  }, []);

  // Update badges when progress changes
  useEffect(() => {
      setCurrentBadges(calculateBadges(userProgress, loginStreak));
  }, [userProgress, loginStreak]);

  const handleLogin = () => setScreen(Screen.DASHBOARD);

  const handleNav = (target: Screen) => {
    setActiveTab(target);
    setScreen(target);
  };

  const handleChapterSelect = (id: number) => {
    setSelectedChapterId(id);
    setScreen(Screen.INTENSIVE_TRAINING); 
  };

  const handleTrainingComplete = (elapsedSeconds: number) => {
    if (selectedChapterId) {
        setUserProgress(prev => {
            const existingIndex = prev.findIndex(p => p.chapterId === selectedChapterId);
            const getSchedule = (currentSchedule: ReviewTask[]) => {
                if (currentSchedule && currentSchedule.length > 0) return currentSchedule;
                return generateReviewSchedule(new Date());
            };

            if (existingIndex >= 0) {
                // Update existing
                const updated = [...prev];
                const p = updated[existingIndex];
                updated[existingIndex] = {
                    ...p,
                    level: MasteryLevel.LEARNING,
                    lastReviewed: new Date().toISOString(),
                    schedule: getSchedule(p.schedule)
                };
                return updated;
            } else {
                // Create new
                const newSchedule = generateReviewSchedule(new Date());
                return [...prev, {
                    chapterId: selectedChapterId,
                    level: MasteryLevel.LEARNING,
                    lastReviewed: new Date().toISOString(),
                    nextReview: null,
                    consecutiveCorrect: 0,
                    schedule: newSchedule
                }];
            }
        });

        alert(`训练结束！已为您生成90天抗遗忘复习计划，请前往“计划”页面查看。`);
        handleNav(Screen.PLAN);
    }
  };

  const handleStartCheckIn = (chapterId: number, date: string) => {
      setSelectedChapterId(chapterId);
      setCheckInDate(date);
      setScreen(Screen.CHECK_IN);
  };

  const handleCheckInComplete = () => {
      if (selectedChapterId && checkInDate) {
          setUserProgress(prev => prev.map(p => {
              if (p.chapterId === selectedChapterId) {
                  const newSchedule = p.schedule.map(task => {
                      if (task.date === checkInDate) {
                          return { ...task, completed: true };
                      }
                      return task;
                  });
                  return { ...p, schedule: newSchedule, lastReviewed: new Date().toISOString() };
              }
              return p;
          }));
          
          alert("打卡完成！记忆已加固。");
          handleNav(Screen.PLAN);
      }
  };

  if (screen === Screen.LOGIN) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  const renderContent = () => {
    if (screen === Screen.INTENSIVE_TRAINING && selectedChapterId) {
        const chapter = TAO_CHAPTERS.find(c => c.id === selectedChapterId);
        if (chapter) return <IntensiveTrainingMode chapter={chapter} onBack={() => setScreen(Screen.CHAPTER_LIST)} onComplete={handleTrainingComplete} />;
    }

    if (screen === Screen.CHECK_IN && selectedChapterId) {
        const chapter = TAO_CHAPTERS.find(c => c.id === selectedChapterId);
        if (chapter) return <CheckInMode chapter={chapter} onBack={() => handleNav(Screen.PLAN)} onComplete={handleCheckInComplete} />;
    }

    switch (activeTab) {
      case Screen.DASHBOARD:
        return <Dashboard progress={userProgress} badges={currentBadges} streak={loginStreak} onStart={() => handleNav(Screen.CHAPTER_LIST)} />;
      case Screen.CHAPTER_LIST:
        return <ChapterList chapters={TAO_CHAPTERS} progress={userProgress} onSelect={handleChapterSelect} />;
      case Screen.PLAN:
        return <ReviewPlan progress={userProgress} onCheckIn={handleStartCheckIn} />;
      default:
        return <Dashboard progress={userProgress} badges={currentBadges} streak={loginStreak} onStart={() => handleNav(Screen.CHAPTER_LIST)} />;
    }
  };

  return (
    <div className="max-w-md mx-auto bg-zen-bg min-h-screen relative shadow-2xl overflow-hidden">
      {renderContent()}

      {screen !== Screen.INTENSIVE_TRAINING && screen !== Screen.CHECK_IN && (
        <nav className="absolute bottom-0 w-full bg-white border-t border-zen-gray/10 pb-safe flex justify-around px-2 shadow-[0_-5px_15px_rgba(0,0,0,0.03)] z-50">
          <NavButton 
            icon={<Home />} 
            label="首页" 
            active={activeTab === Screen.DASHBOARD} 
            onClick={() => handleNav(Screen.DASHBOARD)} 
          />
          <NavButton 
            icon={<BookOpen />} 
            label="修习" 
            active={activeTab === Screen.CHAPTER_LIST} 
            onClick={() => handleNav(Screen.CHAPTER_LIST)} 
          />
          <NavButton 
            icon={<CalendarIcon />} 
            label="计划" 
            active={activeTab === Screen.PLAN} 
            onClick={() => handleNav(Screen.PLAN)} 
          />
        </nav>
      )}
    </div>
  );
}
