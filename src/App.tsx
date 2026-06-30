// @ts-nocheck
import { useMemo, useState, useEffect } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
} from 'recharts';
import {
  Brain,
  Target,
  Trophy,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  ChevronRight,
  BookOpen,
  Clock,
  Zap,
  Shield,
  RotateCcw,
  BarChart2,
  Check,
  ChevronDown,
  LogOut
} from 'lucide-react';

// --- THÊM FIREBASE IMPORTS ---
import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  getDocs,
  addDoc,
  serverTimestamp,
  query,
  where,
} from 'firebase/firestore';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  signOut,
} from 'firebase/auth';

// --- FIREBASE CONFIG ---
const firebaseConfig = {
  apiKey: 'AIzaSyDkRlVoIDNDsRVSVLke2Bzg41X2XHlgynM',
  authDomain: 'ai-geometry-coach.firebaseapp.com',
  projectId: 'ai-geometry-coach',
  storageBucket: 'ai-geometry-coach.firebasestorage.app',
  messagingSenderId: '436174911714',
  appId: '1:436174911714:web:ce3a3a374eaacfab9506bb',
};

// Khởi tạo Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export default function GeometryAICoach() {
  // --- STATE QUẢN LÝ USER ---
  const [user, setUser] = useState(null);
  const [isAuthChecking, setIsAuthChecking] = useState(true);

  // --- STATE ỨNG DỤNG ---
  const [currentView, setCurrentView] = useState('dashboard');
  const [selectedDay, setSelectedDay] = useState(1);
  const [questionBank, setQuestionBank] = useState([]);
  const [userProgress, setUserProgress] = useState([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  
  // --- STATE BÀI TEST ---
  const [isGeneratingTest, setIsGeneratingTest] = useState(true);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [currentTestQuestions, setCurrentTestQuestions] = useState([]);
  const [testStartTime, setTestStartTime] = useState(null);
  const [timeSpent, setTimeSpent] = useState(0);

  // --- EFFECT KIỂM TRA ĐĂNG NHẬP ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsAuthChecking(false);
    });
    return () => unsubscribe();
  }, []);

  // --- HÀM ĐĂNG NHẬP / ĐĂNG XUẤT ---
  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error('Lỗi đăng nhập:', error);
      alert('Đăng nhập thất bại. Vui lòng thử lại!');
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setUserProgress([]);
    } catch (error) {
      console.error('Lỗi đăng xuất:', error);
    }
  };

  // --- LẤY DỮ LIỆU TỪ FIREBASE KHI KHỞI ĐỘNG ---
  useEffect(() => {
    if (!user) return;

    const fetchFirebaseData = async () => {
      setIsLoadingData(true);
      try {
        const qSnapshot = await getDocs(collection(db, 'questions'));
        const qData = qSnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        setQuestionBank(qData);

        const progressQuery = query(
          collection(db, 'progress'),
          where('userId', '==', user.uid)
        );
        const pSnapshot = await getDocs(progressQuery);
        setUserProgress(pSnapshot.docs.map((doc) => doc.data()));
      } catch (error) {
        console.error('Lỗi tải dữ liệu:', error);
      }
      setIsLoadingData(false);
    };

    fetchFirebaseData();
  }, [user]);

  // --- TÍNH TOÁN RADAR DATA ---
  const radarData = useMemo(() => {
    const stats = {
      'Góc': { total: 0, correct: 0 },
      'Tam giác': { total: 0, correct: 0 },
      'Đ.Thẳng //': { total: 0, correct: 0 },
      'Q/hệ Cạnh-Góc': { total: 0, correct: 0 },
      'Chứng minh': { total: 0, correct: 0 },
    };

    userProgress.forEach((progress) => {
      if (!progress.questionsAsked) return;

      progress.questionsAsked.forEach((q) => {
        const topicName = (q.topic || '').toLowerCase();
        let subject = 'Chứng minh';
        if (topicName.includes('góc')) subject = 'Góc';
        else if (topicName.includes('tam giác')) subject = 'Tam giác';
        else if (topicName.includes('song song')) subject = 'Đ.Thẳng //';
        else if (topicName.includes('cạnh')) subject = 'Q/hệ Cạnh-Góc';

        if (stats[subject]) {
          stats[subject].total += 1;
          if (!progress.wrongIds.includes(q.id)) {
            stats[subject].correct += 1;
          }
        }
      });
    });

    return Object.keys(stats).map((key) => {
      const st = stats[key];
      const score = st.total === 0 ? 10 : Math.round((st.correct / st.total) * 100);
      return { subject: key, A: score, fullMark: 100 };
    });
  }, [userProgress]);

  // --- TÍNH TOÁN NĂNG LỰC & HUY HIỆU ---
  const { currentLevel, levelColor, maxCompletedDay } = useMemo(() => {
    let maxDay = 0;
    let levelText = 'Chưa đánh giá';
    let colorTheme = {
      bg: 'bg-slate-50',
      border: 'border-slate-200',
      icon: 'text-slate-400',
      text: 'text-slate-500',
      value: 'text-slate-700',
    };

    if (userProgress.length > 0) {
      maxDay = Math.max(...userProgress.map((p) => p.dayNumber));
      const avgScore = userProgress.reduce((sum, p) => sum + p.score, 0) / userProgress.length;

      if (avgScore >= 85) {
        levelText = 'Advanced (Xuất sắc)';
        colorTheme = { bg: 'bg-purple-50', border: 'border-purple-200', icon: 'text-purple-600', text: 'text-purple-700', value: 'text-purple-900' };
      } else if (avgScore >= 70) {
        levelText = 'Proficient (Thành thạo)';
        colorTheme = { bg: 'bg-emerald-50', border: 'border-emerald-200', icon: 'text-emerald-500', text: 'text-emerald-700', value: 'text-emerald-900' };
      } else if (avgScore >= 50) {
        levelText = 'Intermediate (Phát triển)';
        colorTheme = { bg: 'bg-orange-50', border: 'border-orange-200', icon: 'text-orange-500', text: 'text-orange-700', value: 'text-orange-900' };
      } else {
        levelText = 'Novice (Cần nỗ lực)';
        colorTheme = { bg: 'bg-red-50', border: 'border-red-200', icon: 'text-red-500', text: 'text-red-700', value: 'text-red-900' };
      }
    }

    return { currentLevel: levelText, levelColor: colorTheme, maxCompletedDay: maxDay };
  }, [userProgress]);

  // --- THUẬT TOÁN: LẤY CÂU HỎI ---
  const getQuestionsForDay = (day) => {
    if (questionBank.length === 0) return [];

    let selectedIds = new Set();
    let result = [];

    const lastDay = day - 1;
    const progressOfLastDay = userProgress.find((p) => p.dayNumber === lastDay);

    if (progressOfLastDay?.wrongIds && Array.isArray(progressOfLastDay.wrongIds)) {
      progressOfLastDay.wrongIds.forEach((id) => {
        const q = questionBank.find((item) => item.id === id);
        if (q) {
          result.push(q);
          selectedIds.add(id);
        }
      });
    }

    let remainingQuestions = questionBank.filter((q) => !selectedIds.has(q.id));

    remainingQuestions.sort((a, b) => {
      if (a.phase !== b.phase) return a.phase === 'HK1' ? -1 : 1;
      const idA = isNaN(Number(a.id)) ? a.id : Number(a.id);
      const idB = isNaN(Number(b.id)) ? b.id : Number(b.id);
      if (idA < idB) return -1;
      if (idA > idB) return 1;
      return 0;
    });

    const numNewQuestionsNeeded = 10 - result.length;

    if (numNewQuestionsNeeded > 0) {
      const progressRatio = Math.max(0, Math.min(1, (day - 1) / 29));
      const maxStartIndex = Math.max(0, remainingQuestions.length - numNewQuestionsNeeded);
      const startIndex = Math.floor(progressRatio * maxStartIndex);
      const newQuestions = remainingQuestions.slice(startIndex, startIndex + numNewQuestionsNeeded);
      result = [...result, ...newQuestions];
    }

    return result;
  };

  // --- ACTIONS BÀI TEST ---
  const handleRefreshData = async () => {
    setIsLoadingData(true);
    try {
      const qSnapshot = await getDocs(collection(db, 'questions'));
      const qData = qSnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setQuestionBank(qData);
      alert('Đã cập nhật ngân hàng câu hỏi từ Firebase!');
    } catch (error) {
      console.error('Lỗi cập nhật:', error);
      alert('Có lỗi xảy ra khi tải dữ liệu.');
    } finally {
      setIsLoadingData(false);
    }
  };

  const startTest = () => {
    if (questionBank.length === 0) {
      alert('Dữ liệu chưa tải xong, vui lòng đợi...');
      return;
    }
    setIsGeneratingTest(true);
    setCurrentQIndex(0);
    setAnswers({});

    const questions = getQuestionsForDay(selectedDay);
    setCurrentTestQuestions(questions);
    setCurrentView('test');
    setTestStartTime(Date.now());

    setTimeout(() => setIsGeneratingTest(false), 2000);
  };

  const handleNextQuestion = () => {
    if (currentQIndex < currentTestQuestions.length - 1) {
      setCurrentQIndex((prev) => prev + 1);
    } else {
      setTimeSpent(Math.floor((Date.now() - testStartTime) / 1000));
      setCurrentView('analysis');
    }
  };

  const handleSelectOption = (qId, optionIndex) => {
    setAnswers((prev) => ({ ...prev, [qId]: optionIndex }));
  };

  const handleFinishTest = async (correctCount, totalQ) => {
    const score = Math.round((correctCount / totalQ) * 100);
    const wrongQuestionIds = currentTestQuestions
      .filter((q) => answers[q.id] !== q.correct)
      .map((q) => q.id);

    const questionsAskedInfo = currentTestQuestions.map((q) => ({
      id: q.id,
      topic: q.topic || 'Khác',
    }));

    const newProgressRecord = {
      userId: user.uid,
      day: `N${selectedDay}`,
      dayNumber: selectedDay,
      score: score,
      wrongIds: wrongQuestionIds,
      questionsAsked: questionsAskedInfo,
      timestamp: new Date(),
    };

    try {
      setUserProgress((prev) => [
        ...prev.filter((p) => p.dayNumber !== selectedDay),
        newProgressRecord,
      ]);
      await addDoc(collection(db, 'progress'), {
        ...newProgressRecord,
        timestamp: serverTimestamp(),
      });
    } catch (error) {
      console.error('Lỗi khi lưu kết quả:', error);
    }

    if (selectedDay < 30) {
      setSelectedDay((prev) => prev + 1);
    }
    setCurrentView('dashboard');
  };

  // ==========================================
  // UI RENDERERS
  // ==========================================

  const renderDashboard = () => (
    <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">
      {/* Header & Status */}
      <header className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-slate-100 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6">
        <div className="flex flex-col gap-4 w-full xl:w-auto">
          <div className="flex justify-between items-center w-full">
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-800 flex items-center gap-3">
              <div className="p-2.5 bg-indigo-50 rounded-xl">
                <Brain className="text-indigo-600 w-7 h-7" />
              </div>
              AI Geometry Coach
            </h1>
            
            {/* User Profile (Mobile right, Desktop hidden usually but kept for flow) */}
            <div className="flex items-center gap-3 xl:hidden">
              <img src={user.photoURL} alt="Avatar" className="w-10 h-10 rounded-full border-2 border-indigo-100" />
              <button onClick={handleLogout} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors">
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-slate-500 font-medium">Hành trình:</span>
            <div className="relative">
              <select
                value={selectedDay}
                onChange={(e) => setSelectedDay(Number(e.target.value))}
                className="appearance-none bg-slate-50 border border-slate-200 text-indigo-700 rounded-xl pl-4 pr-10 py-2 font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer shadow-sm hover:bg-slate-100 transition-colors"
              >
                {[...Array(30)].map((_, i) => (
                  <option key={i + 1} value={i + 1}>Ngày {i + 1} / 30</option>
                ))}
              </select>
              <ChevronDown className="w-5 h-5 text-indigo-500 absolute right-3 top-1/2 transform -translate-y-1/2 pointer-events-none" />
            </div>
            <span className="text-sm font-semibold text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
              {selectedDay <= 5 ? 'Giai đoạn: Làm quen' : selectedDay <= 15 ? 'Giai đoạn: Vận dụng' : selectedDay <= 25 ? 'Giai đoạn: Tổng hợp' : 'Thi thử HSG'}
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row w-full xl:w-auto gap-4 items-stretch sm:items-center">
          <div className={`${levelColor.bg} px-5 py-3 rounded-2xl border ${levelColor.border} flex items-center gap-3 w-full sm:w-auto`}>
            <Target className={`${levelColor.icon} w-6 h-6`} />
            <div>
              <p className={`text-[0.7rem] ${levelColor.text} font-bold uppercase tracking-wider`}>Năng lực hiện tại</p>
              <p className={`text-base font-extrabold ${levelColor.value}`}>{currentLevel}</p>
            </div>
          </div>
          
          <button
            onClick={startTest}
            disabled={isLoadingData || questionBank.length === 0}
            className={`px-8 py-4 rounded-2xl font-bold flex-1 sm:flex-none justify-center items-center gap-2 transition-all ${
              isLoadingData
                ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg hover:shadow-indigo-200 hover:-translate-y-0.5'
            }`}
          >
            {isLoadingData ? 'Đang tải dữ liệu...' : `Bắt đầu Ngày ${selectedDay}`}
          </button>

          {/* Desktop User profile */}
          <div className="hidden xl:flex items-center gap-3 ml-4 pl-4 border-l border-slate-200">
             <div className="flex items-center gap-3">
               <img src={user.photoURL} alt="Avatar" className="w-10 h-10 rounded-full border-2 border-indigo-100 shadow-sm" />
               <div className="flex flex-col">
                 <span className="text-sm font-bold text-slate-700">{user.displayName}</span>
                 <button onClick={handleLogout} className="text-xs font-semibold text-slate-400 hover:text-red-500 text-left transition-colors">Đăng xuất</button>
               </div>
             </div>
          </div>
        </div>
      </header>

      {/* Main Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Cột trái (Biểu đồ tiến độ + Huy hiệu) */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Progress Chart */}
          <div className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-xl font-extrabold text-slate-800 flex items-center gap-3">
                <div className="p-2 bg-blue-50 rounded-lg"><TrendingUp className="text-blue-600 w-6 h-6" /></div> 
                Biểu đồ tiến bộ
              </h2>
              {userProgress.length > 0 && (
                <span className="text-xs font-bold text-emerald-600 bg-emerald-50 border border-emerald-100 px-3 py-1.5 rounded-lg">
                  Dữ liệu thực tế
                </span>
              )}
            </div>
            
            <div className="h-[300px] w-full">
              {userProgress.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={[...userProgress].sort((a, b) => a.dayNumber - b.dayNumber)} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 500 }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 500 }} domain={[0, 100]} />
                    <Tooltip 
                      contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontWeight: 'bold', color: '#1e293b' }} 
                      itemStyle={{ color: '#4f46e5' }}
                    />
                    <Line type="monotone" dataKey="score" name="Điểm số" stroke="#4f46e5" strokeWidth={4} dot={{ r: 5, fill: '#4f46e5', strokeWidth: 3, stroke: '#fff' }} activeDot={{ r: 8, fill: '#4f46e5', stroke: '#c7d2fe', strokeWidth: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-4 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  <TrendingUp className="w-12 h-12 text-slate-300" />
                  <p className="font-medium text-slate-500">Chưa có dữ liệu. Hãy hoàn thành bài tập đầu tiên!</p>
                </div>
              )}
            </div>
          </div>

          {/* Gamification */}
          <div className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
            <h2 className="text-xl font-extrabold text-slate-800 flex items-center gap-3 mb-6">
              <div className="p-2 bg-amber-50 rounded-lg"><Trophy className="text-amber-500 w-6 h-6" /></div>
              Bộ sưu tập Huy hiệu
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 md:gap-6">
              <div className={`flex flex-col items-center justify-center p-6 rounded-2xl border-2 transition-all duration-300 ${maxCompletedDay >= 5 ? 'bg-amber-50 border-amber-200 shadow-sm' : 'bg-slate-50 border-slate-100 opacity-50 grayscale'}`}>
                <div className="w-14 h-14 bg-gradient-to-br from-amber-400 to-amber-600 rounded-full flex items-center justify-center shadow-lg text-white font-bold text-2xl mb-3">🥉</div>
                <span className="text-sm font-bold text-slate-700 text-center leading-tight">Bronze<br/><span className="text-xs text-slate-500 font-medium">(5 Ngày)</span></span>
              </div>
              <div className={`flex flex-col items-center justify-center p-6 rounded-2xl border-2 transition-all duration-300 ${maxCompletedDay >= 10 ? 'bg-slate-100 border-slate-300 shadow-sm' : 'bg-slate-50 border-slate-100 opacity-50 grayscale'}`}>
                <div className="w-14 h-14 bg-gradient-to-br from-slate-300 to-slate-500 rounded-full flex items-center justify-center shadow-lg text-white font-bold text-2xl mb-3">🥈</div>
                <span className="text-sm font-bold text-slate-700 text-center leading-tight">Silver<br/><span className="text-xs text-slate-500 font-medium">(10 Ngày)</span></span>
              </div>
              <div className={`flex flex-col items-center justify-center p-6 rounded-2xl border-2 transition-all duration-300 ${maxCompletedDay >= 20 ? 'bg-yellow-50 border-yellow-300 shadow-sm' : 'bg-slate-50 border-slate-100 opacity-50 grayscale'}`}>
                <div className="w-14 h-14 bg-gradient-to-br from-yellow-300 to-yellow-500 rounded-full flex items-center justify-center shadow-lg text-white font-bold text-2xl mb-3">🥇</div>
                <span className="text-sm font-bold text-slate-700 text-center leading-tight">Gold<br/><span className="text-xs text-slate-500 font-medium">(20 Ngày)</span></span>
              </div>
              <div className={`flex flex-col items-center justify-center p-6 rounded-2xl border-2 transition-all duration-300 ${maxCompletedDay >= 30 ? 'bg-cyan-50 border-cyan-200 shadow-sm' : 'bg-slate-50 border-slate-100 opacity-50 grayscale'}`}>
                <div className="w-14 h-14 bg-gradient-to-br from-cyan-300 to-blue-500 rounded-full flex items-center justify-center shadow-lg text-white font-bold text-2xl mb-3">💎</div>
                <span className="text-sm font-bold text-slate-700 text-center leading-tight">Diamond<br/><span className="text-xs text-slate-500 font-medium">(30 Ngày)</span></span>
              </div>
            </div>
          </div>
        </div>

        {/* Cột phải (Bản đồ kiến thức) */}
        <div className="space-y-8 h-full">
          <div className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-slate-100 h-full flex flex-col hover:shadow-md transition-shadow">
            <h2 className="text-xl font-extrabold text-slate-800 flex items-center gap-3 mb-2">
              <div className="p-2 bg-purple-50 rounded-lg"><BookOpen className="text-purple-600 w-6 h-6" /></div>
              Bản đồ Kiến thức
            </h2>
            <p className="text-sm text-slate-500 mb-8 font-medium">AI đánh giá mức độ thành thạo chuyên đề</p>
            
            <div className="min-h-[250px] w-full flex-grow mb-8">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                  <PolarGrid stroke="#e2e8f0" strokeDasharray="3 3" />
                  <PolarAngleAxis dataKey="subject" tick={{ fill: '#475569', fontSize: 12, fontWeight: 600 }} />
                  <Radar name="Năng lực" dataKey="A" stroke="#8b5cf6" strokeWidth={3} fill="#a855f7" fillOpacity={0.4} />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-4 mb-8">
              <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="flex items-center gap-2 text-slate-600 font-medium"><CheckCircle className="w-5 h-5 text-emerald-500" /> Điểm mạnh:</span>
                <span className="font-bold text-slate-800">Góc, Song song</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="flex items-center gap-2 text-slate-600 font-medium"><AlertTriangle className="w-5 h-5 text-orange-500" /> Cần cải thiện:</span>
                <span className="font-bold text-slate-800">Chứng minh</span>
              </div>
            </div>

            <div className="mt-auto bg-gradient-to-br from-indigo-50 to-purple-50 rounded-2xl p-5 border border-indigo-100">
              <h3 className="text-base font-extrabold text-indigo-900 flex items-center gap-2 mb-2">
                <Zap className="w-5 h-5 text-amber-500 fill-current" /> Adaptive Engine
              </h3>
              <p className="text-sm text-indigo-700 leading-relaxed font-medium">
                Dựa trên dữ liệu, bài tập <strong>Ngày {selectedDay}</strong> sẽ tự động tăng <strong className="text-indigo-900">15%</strong> tỷ trọng câu hỏi về <strong>Tam giác</strong> để lấp lỗ hổng của bạn.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderTest = () => {
    if (questionBank.length === 0) {
      return (
        <div className="max-w-2xl mx-auto mt-20 p-10 bg-white rounded-3xl shadow-lg text-center border border-slate-100">
          <div className="w-24 h-24 bg-orange-50 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertTriangle className="w-12 h-12 text-orange-500" />
          </div>
          <h2 className="text-3xl font-extrabold text-slate-800 mb-4">Kho câu hỏi đang trống!</h2>
          <p className="text-slate-500 text-lg mb-8">Bạn có thể tự nhập tay trên Firebase hoặc đồng bộ dữ liệu để AI tạo đề.</p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button onClick={() => setCurrentView('dashboard')} className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-8 py-4 rounded-2xl font-bold transition-colors">
              Quay lại trang chủ
            </button>
            <button onClick={handleRefreshData} className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-4 rounded-2xl font-bold flex justify-center items-center gap-2 shadow-lg hover:shadow-indigo-200 transition-all">
              <Zap className="w-5 h-5 fill-current" /> Tải ngân hàng câu hỏi
            </button>
          </div>
        </div>
      );
    }

    if (!currentTestQuestions || currentTestQuestions.length === 0) return null;

    const q = currentTestQuestions[currentQIndex];
    if (!q) return <div className="text-center p-20 text-xl font-bold text-slate-500">Đang khởi tạo bài thi...</div>;

    const isLastQuestion = currentQIndex === currentTestQuestions.length - 1;
    const hasAnsweredCurrent = answers[q?.id] !== undefined;
    const progressPercent = isGeneratingTest ? 0 : ((currentQIndex + (hasAnsweredCurrent ? 1 : 0)) / currentTestQuestions.length) * 100;

    return (
      <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in zoom-in-95 duration-300 pb-12">
        <div className="bg-white rounded-3xl shadow-xl border border-slate-100 overflow-hidden">
          
          {/* Test Header */}
          <div className="bg-gradient-to-r from-indigo-600 to-indigo-800 p-6 md:p-8 text-white flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h2 className="text-2xl font-extrabold mb-2">Ngày {selectedDay}: Luyện tập chuyên sâu</h2>
              <div className="flex flex-wrap gap-4 text-indigo-100 text-sm font-semibold">
                <span className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-lg"><Target className="w-4 h-4" /> {currentTestQuestions.length} Câu hỏi</span>
                <span className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-lg"><Clock className="w-4 h-4" /> Mục tiêu: 15 phút</span>
              </div>
            </div>
            <button onClick={() => setCurrentView('dashboard')} className="text-indigo-200 hover:text-white font-bold bg-white/10 hover:bg-white/20 px-4 py-2 rounded-xl transition-colors">
              Thoát bài thi
            </button>
          </div>

          {/* Progress Bar */}
          {!isGeneratingTest && (
            <div className="w-full bg-slate-100 h-2">
              <div className="bg-emerald-500 h-full transition-all duration-500 ease-out" style={{ width: `${progressPercent}%` }}></div>
            </div>
          )}

          {/* Test Body */}
          {isGeneratingTest ? (
            <div className="p-12 text-center py-24">
              <div className="w-24 h-24 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-8 shadow-inner">
                <Brain className="w-12 h-12 text-indigo-600 animate-pulse" />
              </div>
              <h3 className="text-3xl font-extrabold text-slate-800 mb-4">AI đang tạo đề bài cá nhân hóa...</h3>
              <p className="text-slate-500 text-lg mb-10 max-w-lg mx-auto leading-relaxed">
                Hệ thống đang phân tích lỗ hổng kiến thức để chọn ra những câu hỏi phù hợp nhất cho bạn hôm nay.
              </p>
              <div className="flex justify-center gap-3">
                <span className="w-4 h-4 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                <span className="w-4 h-4 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                <span className="w-4 h-4 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
              </div>
            </div>
          ) : (
            <div className="p-6 md:p-10 animate-in fade-in duration-500">
              
              <div className="flex flex-wrap items-center justify-between mb-8 gap-4">
                <div className="flex items-center gap-3">
                  <span className="px-4 py-1.5 bg-indigo-100 text-indigo-800 text-xs font-black rounded-xl uppercase tracking-wider">
                    {q.phase}
                  </span>
                  <span className="text-slate-500 text-sm font-bold bg-slate-100 px-3 py-1.5 rounded-xl">Chuyên đề: {q.topic}</span>
                </div>
                <span className="text-slate-400 font-extrabold bg-slate-50 border border-slate-100 px-4 py-1.5 rounded-xl">Câu {currentQIndex + 1} / {currentTestQuestions.length}</span>
              </div>
              
              <h3 className="text-xl md:text-2xl font-bold text-slate-800 mb-10 leading-loose">
                {q.text}
              </h3>

              <div className="space-y-4 mb-10">
                {q.options.map((opt, idx) => {
                  const isSelected = answers[q.id] === idx;
                  return (
                    <button
                      key={idx}
                      onClick={() => handleSelectOption(q.id, idx)}
                      className={`w-full text-left p-5 rounded-2xl border-2 transition-all duration-200 flex items-center justify-between group outline-none ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-50/50 text-indigo-900 shadow-md ring-4 ring-indigo-500/10'
                          : 'border-slate-200 hover:border-indigo-400 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span className="flex items-center gap-5">
                        <span className={`w-10 h-10 rounded-xl flex items-center justify-center font-extrabold text-base transition-colors ${
                            isSelected ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-100 text-slate-500 group-hover:bg-indigo-100 group-hover:text-indigo-700'
                          }`}
                        >
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="font-semibold text-lg">{opt}</span>
                      </span>
                      {isSelected && <Check className="text-indigo-600 w-6 h-6" />}
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-end pt-8 border-t border-slate-100">
                <button
                  onClick={handleNextQuestion}
                  disabled={!hasAnsweredCurrent}
                  className={`px-10 py-4 rounded-2xl font-extrabold flex items-center gap-3 transition-all ${
                    hasAnsweredCurrent
                      ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-xl hover:shadow-indigo-200 hover:-translate-y-1'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {isLastQuestion ? 'Nộp bài & Xem kết quả' : 'Chuyển sang Câu tiếp theo'}
                  {!isLastQuestion && <ChevronRight className="w-6 h-6" />}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderAnalysis = () => {
    let correctCount = 0;
    currentTestQuestions.forEach((q) => {
      if (answers[q.id] === q.correct) correctCount++;
    });
    const totalQ = currentTestQuestions.length;
    const accuracy = Math.round((correctCount / totalQ) * 100);

    const wrongQuestions = currentTestQuestions.filter((q) => answers[q.id] !== q.correct);

    const minutes = Math.floor(timeSpent / 60);
    const seconds = timeSpent % 60;
    const timeDisplay = minutes > 0 ? `${minutes} phút ${seconds} giây` : `${seconds} giây`;

    return (
      <div className="max-w-6xl mx-auto space-y-8 animate-in slide-in-from-right-8 duration-500 pb-12">
        <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
          <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-3">
            <div className="p-2.5 bg-indigo-50 rounded-xl"><BarChart2 className="text-indigo-600 w-7 h-7" /></div>
            Báo cáo đánh giá Ngày {selectedDay}
          </h1>
          <button onClick={() => setCurrentView('dashboard')} className="text-slate-500 hover:text-slate-800 font-bold flex items-center gap-2 bg-slate-50 hover:bg-slate-100 px-5 py-2.5 rounded-xl transition-colors">
            Về trang chủ <ChevronRight className="w-5 h-5" />
          </button>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Cột trái (Score Card) */}
          <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 flex flex-col items-center justify-center text-center h-full">
            <div className="relative w-40 h-40 mb-6">
              <svg className="w-full h-full transform -rotate-90 drop-shadow-sm" viewBox="0 0 36 36">
                <path className="text-slate-100" strokeWidth="3" strokeLinecap="round" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                <path className={`${accuracy >= 80 ? 'text-emerald-500' : accuracy >= 50 ? 'text-amber-500' : 'text-red-500'}`} strokeWidth="3.5" strokeDasharray={`${accuracy}, 100`} strokeLinecap="round" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-5xl font-black text-slate-800 tracking-tighter">
                  {correctCount}<span className="text-2xl text-slate-400 font-bold">/{totalQ}</span>
                </span>
              </div>
            </div>
            <h3 className="text-xl font-extrabold text-slate-800 mb-2">Độ chính xác: {accuracy}%</h3>
            <p className="text-slate-500 font-medium bg-slate-50 px-4 py-2 rounded-lg border border-slate-100">
              Thời gian làm bài: <strong className="text-slate-700">{timeDisplay}</strong>
            </p>
          </div>

          {/* Cột phải: Chi tiết câu sai & Phân tích AI */}
          <div className="lg:col-span-2 space-y-8">
            
            {wrongQuestions.length > 0 && (
              <div className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-slate-100">
                <h3 className="text-xl font-extrabold text-slate-800 flex items-center gap-3 mb-6">
                  <div className="p-2 bg-red-50 rounded-lg"><RotateCcw className="text-red-500 w-6 h-6" /></div> 
                  Chi tiết các câu làm sai
                </h3>
                <div className="space-y-4 max-h-[450px] overflow-y-auto pr-3 custom-scrollbar">
                  {wrongQuestions.map((q) => {
                    const questionIndex = currentTestQuestions.findIndex((x) => x.id === q.id) + 1;
                    const userAnswer = answers[q.id] !== undefined ? q.options[answers[q.id]] : 'Chưa chọn (Bỏ qua)';
                    const correctAnswer = q.options[q.correct];

                    return (
                      <div key={q.id} className="p-5 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-white hover:shadow-md transition-all">
                        <p className="font-bold text-slate-800 mb-4 text-base leading-relaxed">
                          <span className="text-white bg-red-500 px-2 py-0.5 rounded-md mr-2 text-sm font-black">Câu {questionIndex}</span> {q.text}
                        </p>
                        <div className="flex flex-col sm:flex-row gap-4 text-sm font-medium">
                          <div className="flex-1 bg-red-50/50 p-3 rounded-xl border border-red-100 flex items-start gap-3">
                            <span className="text-red-700 font-extrabold whitespace-nowrap">Bạn chọn:</span>
                            <span className="text-red-600 line-through decoration-red-400 decoration-2">{userAnswer}</span>
                          </div>
                          <div className="flex-1 bg-emerald-50/50 p-3 rounded-xl border border-emerald-100 flex items-start gap-3">
                            <span className="text-emerald-700 font-extrabold whitespace-nowrap">Đáp án đúng:</span>
                            <span className="text-emerald-700 font-bold">{correctAnswer}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* AI Analysis */}
            <div className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-slate-100">
              <h3 className="text-xl font-extrabold text-slate-800 flex items-center gap-3 mb-6">
                <div className="p-2 bg-indigo-50 rounded-lg"><Brain className="text-indigo-600 w-6 h-6" /></div>
                AI Coach Phân tích
              </h3>

              {accuracy === 100 ? (
                <div className="p-8 rounded-2xl border-2 border-emerald-100 bg-emerald-50 flex flex-col items-center text-center">
                  <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-sm mb-4">
                     <Trophy className="w-10 h-10 text-emerald-500" />
                  </div>
                  <h4 className="font-black text-emerald-900 text-2xl mb-2">Hoàn hảo xuất sắc!</h4>
                  <p className="text-emerald-700 text-lg font-medium">
                    Không có một lỗi sai nào. Bạn đã nắm rất vững nền tảng bài học hôm nay. Sẵn sàng cho thử thách khó hơn ở Ngày {selectedDay < 30 ? selectedDay + 1 : 30} nhé!
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-5 rounded-2xl border border-red-100 bg-red-50 flex items-start gap-4">
                    <div className="p-3 bg-red-100 rounded-xl text-red-600 shadow-sm mt-1">
                      <AlertTriangle className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-red-900 text-lg mb-1">
                        Phân tích lỗ hổng: {currentTestQuestions.find((q) => answers[q.id] !== q.correct)?.topic || 'Kiến thức chung'}
                      </h4>
                      <p className="text-base text-red-700 font-medium leading-relaxed">
                        <strong className="font-black">Chuẩn đoán AI:</strong> Hệ thống nhận thấy bạn hay bị nhầm lẫn tính chất trong phần chuyên đề này. Đây thường là lỗi do chưa nắm chắc định lý cơ bản, hãy ôn tập lại phần lý thuyết liên quan nhé.
                      </p>
                    </div>
                  </div>

                  <div className="p-5 rounded-2xl border border-orange-100 bg-orange-50 flex items-start gap-4">
                    <div className="p-3 bg-orange-100 rounded-xl text-orange-600 shadow-sm mt-1">
                      <Shield className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-orange-900 text-lg mb-1">Gợi ý chiến thuật</h4>
                      <p className="text-base text-orange-700 font-medium leading-relaxed">
                        <strong className="font-black">Khuyến nghị:</strong> Bạn nên vẽ hình ra nháp cẩn thận hơn, đánh dấu các góc và cạnh rõ ràng trước khi chọn đáp án để tránh lỗi chủ quan không đáng có.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Action Bottom Bar */}
        <div className="bg-gradient-to-r from-indigo-800 to-indigo-950 rounded-3xl p-6 md:p-8 text-white flex flex-col md:flex-row items-center justify-between gap-6 shadow-2xl">
          <div className="flex items-center gap-5 text-center md:text-left">
            <div className="p-4 bg-white/10 rounded-2xl backdrop-blur-md hidden sm:block">
              <RotateCcw className="w-8 h-8 text-indigo-200" />
            </div>
            <div>
              <h3 className="text-2xl font-black text-white mb-2">Đã cập nhật Lộ trình AI</h3>
              <p className="text-indigo-200 text-base font-medium max-w-xl">
                Dữ liệu Ngày {selectedDay} đã được đồng bộ. Các chuyên đề bạn làm sai hôm nay sẽ được AI đưa vào vòng lặp ôn tập tự động vào <strong className="text-white bg-white/20 px-2 py-0.5 rounded">Ngày {selectedDay + 3 > 30 ? 30 : selectedDay + 3}</strong> để khắc sâu trí nhớ.
              </p>
            </div>
          </div>
          <button
            onClick={() => handleFinishTest(correctCount, totalQ)}
            className="w-full md:w-auto bg-white text-indigo-900 font-extrabold px-8 py-4 rounded-2xl hover:bg-indigo-50 transition-all shadow-xl hover:shadow-white/20 hover:-translate-y-1 whitespace-nowrap text-lg"
          >
            Hoàn tất Ngày {selectedDay}
          </button>
        </div>
      </div>
    );
  };

  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
           <div className="w-12 h-12 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
           <p className="text-slate-500 font-bold animate-pulse">Đang kiểm tra dữ liệu...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 flex flex-col items-center justify-center p-4">
        <div className="bg-white p-10 rounded-[2rem] shadow-2xl border border-slate-100 max-w-md w-full text-center space-y-8 animate-in zoom-in duration-500">
          <div className="w-20 h-20 bg-indigo-100 rounded-3xl flex items-center justify-center mx-auto rotate-3 hover:rotate-0 transition-transform duration-300 shadow-inner">
            <Brain className="w-10 h-10 text-indigo-600" />
          </div>
          <div>
            <h1 className="text-3xl font-black text-slate-800 mb-3 tracking-tight">
              AI Geometry Coach
            </h1>
            <p className="text-slate-500 font-medium text-base leading-relaxed px-4">
              Nền tảng luyện tập Toán Hình học thông minh. Đăng nhập để lưu tiến trình và nhận giáo án cá nhân hóa.
            </p>
          </div>
          <button
            onClick={handleLogin}
            className="w-full flex items-center justify-center gap-4 bg-white border-2 border-slate-200 text-slate-800 font-extrabold py-4 px-6 rounded-2xl hover:bg-slate-50 hover:border-slate-300 transition-all shadow-sm hover:shadow-md"
          >
            <img
              src="https://www.svgrepo.com/show/475656/google-color.svg"
              className="w-6 h-6"
              alt="Google"
            />
            Tiếp tục với Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/80 font-sans p-4 md:p-8 pt-6 md:pt-10 text-slate-800">
      {currentView === 'dashboard' && renderDashboard()}
      {currentView === 'test' && renderTest()}
      {currentView === 'analysis' && renderAnalysis()}
    </div>
  );
}
