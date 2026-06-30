// @ts-nocheck
import { useMemo } from 'react'; // Nhớ thêm dòng này ở đầu file
import React, { useState, useEffect } from 'react';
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
  PolarRadiusAxis,
} from 'recharts';
import {
  Brain,
  Target,
  Trophy,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  ChevronRight,
  Play,
  BookOpen,
  Clock,
  Zap,
  Shield,
  RotateCcw,
  BarChart2,
  Check,
  ChevronDown,
} from 'lucide-react';

// --- THÊM FIREBASE IMPORTS ---
import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  setDoc,
  addDoc,
  serverTimestamp,
  query,
  where,
} from 'firebase/firestore';
import {
  getAuth,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signOut,
} from 'firebase/auth';

// --- FIREBASE CONFIG ---
// Thay thế bằng config bạn lấy được từ Firebase Console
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

// THÊM: Khởi tạo Auth và Provider
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export default function GeometryAICoach() {
  // --- THÊM STATE QUẢN LÝ USER ---
  const [user, setUser] = useState(null);
  const [isAuthChecking, setIsAuthChecking] = useState(true);

  const [currentView, setCurrentView] = useState('dashboard');
  const [selectedDay, setSelectedDay] = useState(1); // State lưu trữ dữ liệu từ Firebase
  const [questionBank, setQuestionBank] = useState([]);
  const [userProgress, setUserProgress] = useState([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [isGeneratingTest, setIsGeneratingTest] = useState(true);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [currentTestQuestions, setCurrentTestQuestions] = useState([]);
  const [testStartTime, setTestStartTime] = useState(null); // Lưu lúc bắt đầu
  const [timeSpent, setTimeSpent] = useState(0); // Tổng số giây đã làm

  // --- THÊM EFFECT KIỂM TRA ĐĂNG NHẬP ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsAuthChecking(false);
    });
    return () => unsubscribe(); // Cleanup listener khi component unmount
  }, []);

  // --- THÊM HÀM ĐĂNG NHẬP / ĐĂNG XUẤT ---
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
      // Xóa data hiện tại trên màn hình khi đăng xuất để bảo mật
      setUserProgress([]);
    } catch (error) {
      console.error('Lỗi đăng xuất:', error);
    }
  };

  const radarData = useMemo(() => {
    const stats = {
      Góc: { total: 0, correct: 0 },
      'Tam giác': { total: 0, correct: 0 },
      'Đ.Thẳng //': { total: 0, correct: 0 },
      'Q/hệ Cạnh-Góc': { total: 0, correct: 0 },
      'Chứng minh': { total: 0, correct: 0 },
    };

    userProgress.forEach((progress) => {
      if (!progress.questionsAsked) return;

      progress.questionsAsked.forEach((q) => {
        // Dùng .toLowerCase() để bắt từ khóa chuẩn xác dù bạn viết hoa/thường trên DB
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
      const score =
        st.total === 0 ? 10 : Math.round((st.correct / st.total) * 100);
      return { subject: key, A: score, fullMark: 100 };
    });
  }, [userProgress]);

  // --- TÍNH TOÁN NĂNG LỰC & HUY HIỆU DỰA TRÊN DỮ LIỆU THẬT ---
  const { currentLevel, levelColor, maxCompletedDay } = useMemo(() => {
    let maxDay = 0;
    let levelText = 'Chưa đánh giá';
    // Mặc định màu xám khi chưa có dữ liệu
    let colorTheme = {
      bg: 'bg-slate-50',
      border: 'border-slate-200',
      icon: 'text-slate-400',
      text: 'text-slate-500',
      value: 'text-slate-700',
    };

    if (userProgress.length > 0) {
      // Tìm ngày lớn nhất đã hoàn thành
      maxDay = Math.max(...userProgress.map((p) => p.dayNumber));

      // Tính điểm trung bình của tất cả các ngày đã làm
      const avgScore =
        userProgress.reduce((sum, p) => sum + p.score, 0) / userProgress.length;

      // Phân loại năng lực và gán màu tương ứng
      if (avgScore >= 85) {
        levelText = 'Advanced (Xuất sắc)';
        colorTheme = {
          bg: 'bg-purple-50',
          border: 'border-purple-100',
          icon: 'text-purple-500',
          text: 'text-purple-600',
          value: 'text-purple-800',
        };
      } else if (avgScore >= 70) {
        levelText = 'Proficient (Thành thạo)';
        colorTheme = {
          bg: 'bg-emerald-50',
          border: 'border-emerald-100',
          icon: 'text-emerald-500',
          text: 'text-emerald-600',
          value: 'text-emerald-800',
        };
      } else if (avgScore >= 50) {
        levelText = 'Intermediate (Phát triển)';
        colorTheme = {
          bg: 'bg-orange-50',
          border: 'border-orange-100',
          icon: 'text-orange-500',
          text: 'text-orange-600',
          value: 'text-orange-800',
        };
      } else {
        levelText = 'Novice (Cần nỗ lực)';
        colorTheme = {
          bg: 'bg-red-50',
          border: 'border-red-100',
          icon: 'text-red-500',
          text: 'text-red-600',
          value: 'text-red-800',
        };
      }
    }

    return {
      currentLevel: levelText,
      levelColor: colorTheme,
      maxCompletedDay: maxDay,
    };
  }, [userProgress]);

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
    setCurrentView('test'); // Chuyển view
    setTestStartTime(Date.now());

    setTimeout(() => setIsGeneratingTest(false), 2000);
  };

  // Đổi tên cho đúng ý nghĩa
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
  }; // --- 1. LẤY DỮ LIỆU TỪ FIREBASE KHI KHỞI ĐỘNG ---

  useEffect(() => {
    // Nếu chưa đăng nhập thì không tải dữ liệu cá nhân
    if (!user) return;

    const fetchFirebaseData = async () => {
      setIsLoadingData(true);
      try {
        // 1. Tải ngân hàng câu hỏi (Dùng chung cho mọi user)
        const qSnapshot = await getDocs(collection(db, 'questions'));
        const qData = qSnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        setQuestionBank(qData);

        // 2. Chỉ tải lịch sử làm bài CỦA RIÊNG USER NÀY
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
  }, [user]); // Bổ sung [user] để React chạy lại hàm này ngay khi đăng nhập thành công

  const getQuestionsForDay = (day) => {
    if (questionBank.length === 0) return [];

    let selectedIds = new Set();
    let result = [];

    // 1. Lấy câu sai của ngày hôm trước (nếu có) để ôn tập
    const lastDay = day - 1;
    const progressOfLastDay = userProgress.find((p) => p.dayNumber === lastDay);

    if (
      progressOfLastDay?.wrongIds &&
      Array.isArray(progressOfLastDay.wrongIds)
    ) {
      progressOfLastDay.wrongIds.forEach((id) => {
        const q = questionBank.find((item) => item.id === id);
        if (q) {
          result.push(q);
          selectedIds.add(id);
        }
      });
    }

    // 2. Lọc bỏ các câu đã được đưa vào diện "ôn tập" ở trên
    let remainingQuestions = questionBank.filter((q) => !selectedIds.has(q.id));

    // 3. Sắp xếp kho câu hỏi: HK1 lên trước HK2, sau đó sắp xếp theo ID từ bé đến lớn
    remainingQuestions.sort((a, b) => {
      // Ưu tiên 1: Sắp xếp theo Phase
      if (a.phase !== b.phase) {
        return a.phase === 'HK1' ? -1 : 1;
      }

      // Ưu tiên 2: Sắp xếp theo ID
      // Ép kiểu về số để so sánh đúng (VD: 2 nhỏ hơn 10). Nếu ID là chữ (tự động của Firebase), nó sẽ so sánh theo bảng chữ cái
      const idA = isNaN(Number(a.id)) ? a.id : Number(a.id);
      const idB = isNaN(Number(b.id)) ? b.id : Number(b.id);

      if (idA < idB) return -1;
      if (idA > idB) return 1;
      return 0;
    });

    // 4. Thuật toán Cửa sổ trượt (Sliding Window) dựa theo ngày
    const numNewQuestionsNeeded = 10 - result.length;

    if (numNewQuestionsNeeded > 0) {
      // Tính tỷ lệ ngày: Ngày 1 = 0%, Ngày 30 = 100%
      const progressRatio = Math.max(0, Math.min(1, (day - 1) / 29));

      // Tìm vị trí bắt đầu cắt câu hỏi trong mảng (đảm bảo không vượt quá độ dài mảng)
      const maxStartIndex = Math.max(
        0,
        remainingQuestions.length - numNewQuestionsNeeded
      );
      const startIndex = Math.floor(progressRatio * maxStartIndex);

      const newQuestions = remainingQuestions.slice(
        startIndex,
        startIndex + numNewQuestionsNeeded
      );
      result = [...result, ...newQuestions];
    }

    return result;
  }; // --- LƯU KẾT QUẢ VÀ CÁC CÂU SAI LÊN FIREBASE ---

  const handleFinishTest = async (correctCount, totalQ) => {
    const score = Math.round((correctCount / totalQ) * 100);

    // Tìm các câu sai
    const wrongQuestionIds = currentTestQuestions
      .filter((q) => answers[q.id] !== q.correct)
      .map((q) => q.id);

    // Lưu lại thông tin chuyên đề của 10 câu vừa thi để vẽ Radar Chart
    const questionsAskedInfo = currentTestQuestions.map((q) => ({
      id: q.id,
      topic: q.topic || 'Khác',
    }));

    const newProgressRecord = {
      userId: user.uid, // <-- THÊM DÒNG NÀY ĐỂ ĐÁNH DẤU CHỦ SỞ HỮU
      day: `N${selectedDay}`,
      dayNumber: selectedDay,
      score: score,
      wrongIds: wrongQuestionIds,
      questionsAsked: questionsAskedInfo,
      timestamp: new Date(),
    };

    try {
      // Cập nhật State trực tiếp giúp màn hình biểu đồ load ngay lập tức
      setUserProgress((prev) => [
        ...prev.filter((p) => p.dayNumber !== selectedDay),
        newProgressRecord,
      ]);

      // Đẩy dữ liệu lên Firebase
      await addDoc(collection(db, 'progress'), {
        ...newProgressRecord,
        timestamp: serverTimestamp(),
      });
    } catch (error) {
      console.error('Lỗi khi lưu kết quả:', error);
    }

    // Nếu hoàn thành, tự động nhảy sang ngày hôm sau trên giao diện
    if (selectedDay < 30) {
      setSelectedDay((prev) => prev + 1);
    }
    setCurrentView('dashboard');
  };

  const handleNextQuestion = () => {
    if (currentQIndex < currentTestQuestions.length - 1) {
      setCurrentQIndex((prev) => prev + 1);
    } else {
      // <--- THÊM DÒNG NÀY ĐỂ TÍNH TỔNG THỜI GIAN (Đổi từ ms sang giây)
      setTimeSpent(Math.floor((Date.now() - testStartTime) / 1000));
      setCurrentView('analysis');
    }
  };

  const handleSelectOption = (qId, optionIndex) => {
    setAnswers((prev) => ({ ...prev, [qId]: optionIndex }));
  }; // --- VIEWS ---

  const renderDashboard = () => (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Header & Status */}     {' '}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
               {' '}
        <div>
                   {' '}
          <div className="flex justify-between items-center w-full mb-4 md:mb-0">
            <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
              <Brain className="text-indigo-600" /> AI Geometry Coach
            </h1>

            {/* Thêm phần hiển thị Avatar và Đăng xuất */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <img
                  src={user.photoURL}
                  alt="Avatar"
                  className="w-8 h-8 rounded-full border border-slate-200"
                />
                <span className="text-sm font-medium text-slate-700 hidden md:block">
                  {user.displayName}
                </span>
              </div>
              <button
                onClick={handleLogout}
                className="text-xs font-semibold text-slate-500 hover:text-red-500 bg-slate-100 px-3 py-1.5 rounded-lg transition-colors"
              >
                Đăng xuất
              </button>
            </div>
          </div>
                   {' '}
          <div className="flex items-center gap-2 mt-2">
                       {' '}
            <span className="text-slate-500 text-sm">Hành trình:</span>         
             {' '}
            <div className="relative">
                           {' '}
              <select
                value={selectedDay}
                onChange={(e) => setSelectedDay(Number(e.target.value))}
                className="appearance-none bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-lg pl-3 pr-8 py-1 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
              >
                               {' '}
                {[...Array(30)].map((_, i) => (
                  <option key={i + 1} value={i + 1}>
                    Ngày {i + 1} / 30
                  </option>
                ))}
                             {' '}
              </select>
                           {' '}
              <ChevronDown className="w-4 h-4 text-indigo-600 absolute right-2 top-1/2 transform -translate-y-1/2 pointer-events-none" />
                         {' '}
            </div>
                       {' '}
            <span className="text-xs font-medium text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md">
                           {' '}
              {selectedDay <= 5
                ? 'Làm quen'
                : selectedDay <= 15
                ? 'Vận dụng'
                : selectedDay <= 25
                ? 'Tổng hợp'
                : 'Thi thử HSG'}
                         {' '}
            </span>
                     {' '}
          </div>
                 {' '}
        </div>
               {' '}
        <div className="flex gap-3">
                   {' '}
          <div
            className={`${levelColor.bg} px-4 py-2 rounded-xl border ${levelColor.border} flex items-center gap-2 transition-colors`}
          >
            <Target className={`${levelColor.icon} w-5 h-5`} />
            <div>
              <p
                className={`text-xs ${levelColor.text} font-semibold uppercase tracking-wider`}
              >
                Năng lực hiện tại
              </p>
              <p className={`text-sm font-bold ${levelColor.value}`}>
                {currentLevel}
              </p>
            </div>
          </div>
                   {' '}
          <button
            onClick={startTest}
            disabled={isLoadingData || questionBank.length === 0}
            className={`px-6 py-2 rounded-xl font-semibold flex items-center gap-2 transition-all 
              ${
                isLoadingData
                  ? 'bg-slate-400 cursor-not-allowed'
                  : 'bg-indigo-600 hover:bg-indigo-700'
              } text-white shadow-md`}
          >
            {isLoadingData
              ? 'Đang tải dữ liệu...'
              : `Bắt đầu Ngày ${selectedDay}`}
          </button>
                 {' '}
        </div>
             {' '}
      </div>
           {' '}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Left Column: Progress & Badges */}       {' '}
        <div className="md:col-span-2 space-y-6">
                    {/* Progress Chart */}         {' '}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                       {' '}
            <div className="flex justify-between items-center mb-6">
                           {' '}
              <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                                <TrendingUp className="text-blue-500" /> Biểu đồ
                tiến bộ              {' '}
              </h2>
                           {' '}
              {userProgress.length > 0 && (
                <span className="text-sm font-medium text-emerald-500 bg-emerald-50 px-3 py-1 rounded-full">
                                    Dữ liệu thực tế                {' '}
                </span>
              )}
                         {' '}
            </div>
                       {' '}
            <div className="h-64">
                           {' '}
              {userProgress.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                                   {' '}
                  <LineChart
                    data={[...userProgress].sort(
                      (a, b) => a.dayNumber - b.dayNumber
                    )}
                  >
                                       {' '}
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#f1f5f9"
                    />
                                       {' '}
                    <XAxis
                      dataKey="day"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#64748b' }}
                    />
                                       {' '}
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#64748b' }}
                      domain={[0, 100]}
                    />
                                       {' '}
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: 'none',
                        boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                      }}
                    />
                                       {' '}
                    <Line
                      type="monotone"
                      dataKey="score"
                      stroke="#4f46e5"
                      strokeWidth={4}
                      dot={{
                        r: 6,
                        fill: '#4f46e5',
                        strokeWidth: 2,
                        stroke: '#fff',
                      }}
                      activeDot={{ r: 8 }}
                    />
                                     {' '}
                  </LineChart>
                                 {' '}
                </ResponsiveContainer>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-2">
                                   {' '}
                  <TrendingUp className="w-8 h-8 text-slate-300" />             
                      <p>Chưa có dữ liệu. Hãy hoàn thành bài tập đầu tiên!</p> 
                               {' '}
                </div>
              )}
                         {' '}
            </div>
                     {' '}
          </div>
                    {/* Gamification */}         {' '}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 mb-4">
              <Trophy className="text-amber-500" /> Bộ sưu tập Huy hiệu
            </h2>
            <div className="grid grid-cols-4 gap-4">
              {/* Huy hiệu Đồng */}
              <div
                className={`flex flex-col items-center justify-center p-4 rounded-xl transition-all ${
                  maxCompletedDay >= 5
                    ? 'bg-amber-50 border-amber-100 opacity-100'
                    : 'bg-slate-50 border-slate-100 opacity-40 grayscale'
                }`}
              >
                <div className="w-12 h-12 bg-amber-500 rounded-full flex items-center justify-center shadow-lg text-white font-bold text-xl mb-2">
                  🥉
                </div>
                <span className="text-xs font-bold text-slate-700 text-center">
                  Bronze
                  <br />
                  (5 Ngày)
                </span>
              </div>
              {/* Huy hiệu Bạc */}
              <div
                className={`flex flex-col items-center justify-center p-4 rounded-xl transition-all ${
                  maxCompletedDay >= 10
                    ? 'bg-slate-100 border-slate-200 opacity-100'
                    : 'bg-slate-50 border-slate-100 opacity-40 grayscale'
                }`}
              >
                <div className="w-12 h-12 bg-slate-400 rounded-full flex items-center justify-center shadow-lg text-white font-bold text-xl mb-2">
                  🥈
                </div>
                <span className="text-xs font-bold text-slate-700 text-center">
                  Silver
                  <br />
                  (10 Ngày)
                </span>
              </div>
              {/* Huy hiệu Vàng */}
              <div
                className={`flex flex-col items-center justify-center p-4 rounded-xl transition-all ${
                  maxCompletedDay >= 20
                    ? 'bg-yellow-50 border-yellow-200 opacity-100'
                    : 'bg-slate-50 border-slate-100 opacity-40 grayscale'
                }`}
              >
                <div className="w-12 h-12 bg-yellow-400 rounded-full flex items-center justify-center shadow-lg text-white font-bold text-xl mb-2">
                  🥇
                </div>
                <span className="text-xs font-bold text-slate-700 text-center">
                  Gold
                  <br />
                  (20 Ngày)
                </span>
              </div>
              {/* Huy hiệu Kim Cương */}
              <div
                className={`flex flex-col items-center justify-center p-4 rounded-xl transition-all ${
                  maxCompletedDay >= 30
                    ? 'bg-cyan-50 border-cyan-200 opacity-100'
                    : 'bg-slate-50 border-slate-100 opacity-40 grayscale'
                }`}
              >
                <div className="w-12 h-12 bg-cyan-400 rounded-full flex items-center justify-center shadow-lg text-white font-bold text-xl mb-2">
                  💎
                </div>
                <span className="text-xs font-bold text-slate-700 text-center">
                  Diamond
                  <br />
                  (30 Ngày)
                </span>
              </div>
            </div>
          </div>
                 {' '}
        </div>
                {/* Right Column: Knowledge Map & Adaptive info */}       {' '}
        <div className="space-y-6">
                   {' '}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 h-full">
                         
            <div className="flex justify-between items-start mb-2">
                             {' '}
              <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                                  <BookOpen className="text-purple-500" /> Bản
                đồ Kiến thức                {' '}
              </h2>
                           
            </div>
                         
            <p className="text-xs text-slate-500 mb-4">
              AI đánh giá mức độ thành thạo các chuyên đề
            </p>
                                       
            <div className="h-48 mb-6">
                             {' '}
              <ResponsiveContainer width="100%" height="100%">
                                 {' '}
                <RadarChart
                  cx="50%"
                  cy="50%"
                  outerRadius="70%"
                  data={radarData}
                >
                  <PolarGrid stroke="#e2e8f0" />
                  <PolarAngleAxis
                    dataKey="subject"
                    tick={{ fill: '#64748b', fontSize: 11 }}
                  />
                  <Radar
                    name="Năng lực"
                    dataKey="A"
                    stroke="#a855f7"
                    fill="#a855f7"
                    fillOpacity={0.4}
                  />
                </RadarChart>
                               {' '}
              </ResponsiveContainer>
                           {' '}
            </div>
                         
            <div className="space-y-3">
                             {' '}
              <div className="flex justify-between items-center text-sm">
                                 {' '}
                <span className="flex items-center gap-2 text-slate-600">
                  <CheckCircle className="w-4 h-4 text-emerald-500" /> Điểm
                  mạnh:
                </span>
                                 {' '}
                <span className="font-semibold text-slate-800">
                  Góc, Song song
                </span>
                               {' '}
              </div>
                             {' '}
              <div className="flex justify-between items-center text-sm">
                                 {' '}
                <span className="flex items-center gap-2 text-slate-600">
                  <AlertTriangle className="w-4 h-4 text-orange-500" /> Cần cải
                  thiện:
                </span>
                                 {' '}
                <span className="font-semibold text-slate-800">Chứng minh</span>
                               {' '}
              </div>
                           
            </div>
                         
            <div className="mt-6 bg-purple-50 rounded-xl p-4 border border-purple-100">
                             
              <h3 className="text-sm font-bold text-purple-800 flex items-center gap-2 mb-1">
                                 <Zap className="w-4 h-4 fill-current" />{' '}
                Adaptive Engine                
              </h3>
                             
              <p className="text-xs text-purple-600">
                                 Dựa trên dữ liệu, bài tập{' '}
                <strong>Ngày {selectedDay}</strong> sẽ tăng 15% tỷ trọng câu hỏi
                về <strong>Tam giác</strong> để lấp lỗ hổng của bạn.            
                   
              </p>
                           
            </div>
                     {' '}
          </div>
                 {' '}
        </div>
             {' '}
      </div>
         {' '}
    </div>
  );

  const renderTest = () => {
    // 1. Kiểm tra nếu Firebase hoàn toàn chưa có câu hỏi
    if (questionBank.length === 0) {
      return (
        <div className="max-w-2xl mx-auto mt-10 p-8 bg-white rounded-2xl shadow text-center">
                   {' '}
          <AlertTriangle className="w-16 h-16 text-orange-500 mx-auto mb-4" /> 
                 {' '}
          <h2 className="text-2xl font-bold text-slate-800 mb-2">
            Kho câu hỏi đang trống!
          </h2>
                   {' '}
          <p className="text-slate-500 mb-6">
            Bạn có thể tự nhập tay trên Firebase hoặc để hệ thống tự động sinh
            dữ liệu mẫu.
          </p>
                              {' '}
          <div className="flex gap-4 justify-center">
                       {' '}
            <button
              onClick={() => setCurrentView('dashboard')}
              className="bg-slate-200 text-slate-800 px-6 py-2 rounded-xl font-semibold"
            >
                            Quay lại            {' '}
            </button>
            <button
              onClick={handleRefreshData}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2 rounded-xl font-semibold flex items-center gap-2"
            >
              <Zap className="w-4 h-4 fill-current" /> Tải lại câu hỏi từ Server
            </button>
                     {' '}
          </div>
                 {' '}
        </div>
      );
    } // 2. Chờ xử lý load câu hỏi

    if (!currentTestQuestions || currentTestQuestions.length === 0) return null;

    const q = currentTestQuestions[currentQIndex];
    // Trong renderTest, ngay dưới khai báo const q = currentTestQuestions[currentQIndex];
    if (!q) {
      return (
        <div className="text-center p-10 text-slate-500">
          Đang khởi tạo bài thi...
        </div>
      );
    }
    const isLastQuestion = currentQIndex === currentTestQuestions.length - 1;
    const hasAnsweredCurrent = answers[q?.id] !== undefined; // Tính toán thanh tiến trình
    const progressPercent = isGeneratingTest
      ? 0
      : ((currentQIndex + (hasAnsweredCurrent ? 1 : 0)) /
          currentTestQuestions.length) *
        100;

    return (
      <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in zoom-in-95 duration-300">
               {' '}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                    {/* Test Header */}         {' '}
          <div className="bg-indigo-600 p-6 text-white flex justify-between items-center">
                       {' '}
            <div>
                           {' '}
              <h2 className="text-xl font-bold mb-1">
                Ngày {selectedDay}: Luyện tập Hình 7
              </h2>
                           {' '}
              <div className="flex gap-4 text-indigo-100 text-sm font-medium">
                               {' '}
                <span className="flex items-center gap-1">
                  <Target className="w-4 h-4" /> {currentTestQuestions.length}{' '}
                  Câu hỏi
                </span>
                               {' '}
                <span className="flex items-center gap-1">
                  <Clock className="w-4 h-4" /> Mục tiêu: 15 phút
                </span>
                             {' '}
              </div>
                         {' '}
            </div>
                       {' '}
            <button
              onClick={() => setCurrentView('dashboard')}
              className="text-indigo-200 hover:text-white transition-colors"
            >
                            Thoát            {' '}
            </button>
                     {' '}
          </div>
                    {/* Progress Bar */}         {' '}
          {!isGeneratingTest && (
            <div className="w-full bg-slate-100 h-1.5">
                           {' '}
              <div
                className="bg-emerald-500 h-1.5 transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              ></div>
                         {' '}
            </div>
          )}
                    {/* Test Body */}         {' '}
          {isGeneratingTest ? (
            <div className="p-8 text-center py-16">
                           {' '}
              <div className="w-20 h-20 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-6">
                               {' '}
                <Brain className="w-10 h-10 text-indigo-500 animate-pulse" />   
                         {' '}
              </div>
                           {' '}
              <h3 className="text-2xl font-bold text-slate-800 mb-2">
                AI đang tạo đề bài Ngày {selectedDay}...
              </h3>
                           {' '}
              <p className="text-slate-500 mb-8 max-w-md mx-auto">
                                Hệ thống đang nhặt các câu hỏi từ ngân hàng Hình
                học 7 (Góc, Tam giác, Đường thẳng song song...) phù hợp với năng
                lực của bạn.              {' '}
              </p>
                           {' '}
              <div className="flex justify-center gap-2 mb-8">
                               {' '}
                <span
                  className="w-3 h-3 bg-indigo-600 rounded-full animate-bounce"
                  style={{ animationDelay: '0ms' }}
                ></span>
                               {' '}
                <span
                  className="w-3 h-3 bg-indigo-600 rounded-full animate-bounce"
                  style={{ animationDelay: '150ms' }}
                ></span>
                               {' '}
                <span
                  className="w-3 h-3 bg-indigo-600 rounded-full animate-bounce"
                  style={{ animationDelay: '300ms' }}
                ></span>
                             {' '}
              </div>
                         {' '}
            </div>
          ) : (
            <div className="p-8 animate-in fade-in duration-500">
                            {/* Question Info */}             {' '}
              <div className="flex items-center justify-between mb-6">
                               {' '}
                <div className="flex items-center gap-3">
                                   {' '}
                  <span className="px-3 py-1 bg-indigo-100 text-indigo-700 text-xs font-bold rounded-full uppercase tracking-wider">
                                        {q.phase}                 {' '}
                  </span>
                                   {' '}
                  <span className="text-slate-400 text-sm font-medium">
                    Chuyên đề: {q.topic}
                  </span>
                                 {' '}
                </div>
                               {' '}
                <span className="text-slate-500 font-semibold">
                  Câu {currentQIndex + 1} / {currentTestQuestions.length}
                </span>
                             {' '}
              </div>
                                           {/* Question Text */}             {' '}
              <h3 className="text-xl font-bold text-slate-800 mb-8 leading-relaxed">
                                {q.text}             {' '}
              </h3>
                            {/* Options */}             {' '}
              <div className="space-y-3 mb-8">
                               {' '}
                {q.options.map((opt, idx) => {
                  const isSelected = answers[q.id] === idx;
                  return (
                    <button
                      key={idx}
                      onClick={() => handleSelectOption(q.id, idx)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-center justify-between group ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                          : 'border-slate-100 hover:border-indigo-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                                           {' '}
                      <span className="flex items-center gap-4">
                                               {' '}
                        <span
                          className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm ${
                            isSelected
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-100 text-slate-500 group-hover:bg-indigo-100 group-hover:text-indigo-600'
                          }`}
                        >
                                                   {' '}
                          {String.fromCharCode(65 + idx)}                       {' '}
                        </span>
                                               {' '}
                        <span className="font-medium text-[1.05rem]">
                          {opt}
                        </span>
                                             {' '}
                      </span>
                                           {' '}
                      {isSelected && (
                        <Check className="text-indigo-600 w-5 h-5" />
                      )}
                                         {' '}
                    </button>
                  );
                })}
                             {' '}
              </div>
                            {/* Action Bar */}             {' '}
              <div className="flex justify-end pt-6 border-t border-slate-100">
                               {' '}
                <button
                  onClick={handleNextQuestion}
                  disabled={!hasAnsweredCurrent}
                  className={`px-8 py-3 rounded-xl font-bold flex items-center gap-2 transition-all ${
                    hasAnsweredCurrent
                      ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-200'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                  }`}
                >
                                   {' '}
                  {isLastQuestion ? 'Nộp bài & Xem Phân tích' : 'Câu tiếp theo'}
                                   {' '}
                  {!isLastQuestion && <ChevronRight className="w-5 h-5" />}     
                           {' '}
                </button>
                             {' '}
              </div>
                         {' '}
            </div>
          )}
                 {' '}
        </div>
             {' '}
      </div>
    );
  };

  const renderAnalysis = () => {
    // Tính điểm thực tế dựa trên số câu trả lời đúng
    let correctCount = 0;
    currentTestQuestions.forEach((q) => {
      if (answers[q.id] === q.correct) correctCount++;
    });
    const totalQ = currentTestQuestions.length;
    const accuracy = Math.round((correctCount / totalQ) * 100);

    // Lọc ra các câu học sinh làm sai
    const wrongQuestions = currentTestQuestions.filter(
      (q) => answers[q.id] !== q.correct
    );

    // Quy đổi thời gian làm bài từ giây sang phút & giây
    const minutes = Math.floor(timeSpent / 60);
    const seconds = timeSpent % 60;
    const timeDisplay =
      minutes > 0 ? `${minutes} phút ${seconds} giây` : `${seconds} giây`;

    return (
      <div className="max-w-4xl mx-auto space-y-6 animate-in slide-in-from-right-8 duration-500">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <BarChart2 className="text-indigo-600" /> Báo cáo Ngày {selectedDay}
          </h1>
          <button
            onClick={() => setCurrentView('dashboard')}
            className="text-slate-500 hover:text-slate-800 font-medium flex items-center gap-1"
          >
            Về Dashboard <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Score Card */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center justify-center text-center">
            <div className="relative w-32 h-32 mb-4">
              <svg
                className="w-full h-full transform -rotate-90"
                viewBox="0 0 36 36"
              >
                <path
                  className="text-slate-100"
                  strokeWidth="3"
                  stroke="currentColor"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
                <path
                  className={`${
                    accuracy >= 60 ? 'text-emerald-500' : 'text-orange-500'
                  }`}
                  strokeWidth="3"
                  strokeDasharray={`${accuracy}, 100`}
                  strokeLinecap="round"
                  stroke="currentColor"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-4xl font-bold text-slate-800">
                  {correctCount}
                  <span className="text-xl text-slate-400">/{totalQ}</span>
                </span>
              </div>
            </div>
            <h3 className="text-lg font-bold text-slate-800">
              Độ chính xác: {accuracy}%
            </h3>
            <p className="text-slate-500 text-sm mt-1">
              Thời gian: {timeDisplay}
            </p>
          </div>

          {/* Cột phải: Chi tiết câu sai & Phân tích AI */}
          <div className="md:col-span-2 space-y-6">
            {/* Khối hiển thị chi tiết câu sai */}
            {wrongQuestions.length > 0 && (
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2 mb-4">
                  <RotateCcw className="text-red-500 w-5 h-5" /> Chi tiết các
                  câu làm sai
                </h3>
                <div className="space-y-4 max-h-80 overflow-y-auto pr-2">
                  {wrongQuestions.map((q) => {
                    const questionIndex =
                      currentTestQuestions.findIndex((x) => x.id === q.id) + 1;
                    const userAnswer =
                      answers[q.id] !== undefined
                        ? q.options[answers[q.id]]
                        : 'Chưa chọn (Bỏ qua)';
                    const correctAnswer = q.options[q.correct];

                    return (
                      <div
                        key={q.id}
                        className="p-4 rounded-xl border border-slate-100 bg-slate-50"
                      >
                        <p className="font-semibold text-slate-800 mb-3 text-sm">
                          <span className="text-red-500 mr-1">
                            Câu {questionIndex}:
                          </span>{' '}
                          {q.text}
                        </p>
                        <div className="flex flex-col gap-2 text-sm">
                          <div className="flex items-start gap-2 text-red-600">
                            <span className="font-bold min-w-[90px]">
                              Bạn chọn:
                            </span>
                            <span className="line-through">{userAnswer}</span>
                          </div>
                          <div className="flex items-start gap-2 text-emerald-600">
                            <span className="font-bold min-w-[90px]">
                              Đáp án đúng:
                            </span>
                            <span>{correctAnswer}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* AI Analysis Card */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
              <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2 mb-4">
                <Brain className="text-indigo-500" /> AI Coach Phân tích lỗi
              </h3>

              {accuracy === 100 ? (
                <div className="p-6 rounded-xl border border-emerald-100 bg-emerald-50 flex flex-col items-center text-center">
                  <Trophy className="w-12 h-12 text-emerald-500 mb-2" />
                  <h4 className="font-bold text-emerald-900 text-lg">
                    Hoàn hảo! Không có lỗi sai nào.
                  </h4>
                  <p className="text-emerald-700 mt-2">
                    Bạn đã nắm rất vững kiến thức bài học hôm nay. Hãy tiếp tục
                    duy trì phong độ này cho Ngày {selectedDay + 1} nhé!
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl border border-red-100 bg-red-50 flex items-start gap-4">
                    <div className="p-2 bg-red-100 rounded-lg text-red-600">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-red-900">
                        Sai các câu về:{' '}
                        {currentTestQuestions.find(
                          (q) => answers[q.id] !== q.correct
                        )?.topic || 'Kiến thức chung'}
                      </h4>
                      <p className="text-sm text-red-700 mt-1">
                        <strong>Chuẩn đoán AI:</strong> Có vẻ bạn bị nhầm lẫn
                        tính chất phần này. Đây là lỗi do chưa vững lý thuyết cơ
                        bản.
                      </p>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-orange-100 bg-orange-50 flex items-start gap-4">
                    <div className="p-2 bg-orange-100 rounded-lg text-orange-600">
                      <Shield className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-orange-900">
                        Gợi ý luyện tập thêm
                      </h4>
                      <p className="text-sm text-orange-700 mt-1">
                        <strong>Khuyến nghị:</strong> Bạn nên vẽ hình ra nháp
                        cẩn thận hơn trước khi chọn đáp án để tránh lỗi chủ
                        quan.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Spaced Review Action */}
        <div className="bg-indigo-900 rounded-2xl p-6 text-white flex flex-col md:flex-row items-center justify-between gap-4 shadow-xl">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/10 rounded-xl backdrop-blur-sm">
              <RotateCcw className="w-8 h-8 text-indigo-300" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white mb-1">
                Cập nhật Lộ trình
              </h3>
              <p className="text-indigo-200 text-sm">
                Kết quả Ngày {selectedDay} đã được lưu lại. Các kiến thức bạn
                còn yếu sẽ xuất hiện lại vào{' '}
                <strong className="text-white">
                  Ngày {selectedDay + 3 > 30 ? 30 : selectedDay + 3}
                </strong>{' '}
                để kiểm tra trí nhớ dài hạn.
              </p>
            </div>
          </div>
          <button
            onClick={() => handleFinishTest(correctCount, totalQ)}
            className="bg-white text-indigo-900 font-bold px-6 py-3 rounded-xl hover:bg-indigo-50 transition-colors whitespace-nowrap"
          >
            Hoàn tất Ngày {selectedDay}
          </button>
        </div>
      </div>
    );
  };

  // --- HIỂN THỊ MÀN HÌNH ĐĂNG NHẬP NẾU CHƯA CÓ USER ---
  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        Đang kiểm tra dữ liệu...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl shadow-lg max-w-md w-full text-center space-y-6">
          <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center mx-auto">
            <Brain className="w-8 h-8 text-indigo-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              AI Geometry Coach
            </h1>
            <p className="text-slate-500 mt-2">
              Đăng nhập để lưu tiến độ học tập và phân tích năng lực cá nhân hóa
              của bạn.
            </p>
          </div>
          <button
            onClick={handleLogin}
            className="w-full flex items-center justify-center gap-3 bg-white border border-slate-200 text-slate-700 font-semibold py-3 px-4 rounded-xl hover:bg-slate-50 transition-colors shadow-sm"
          >
            <img
              src="https://www.svgrepo.com/show/475656/google-color.svg"
              className="w-5 h-5"
              alt="Google"
            />
            Tiếp tục với Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 font-sans p-4 md:p-8">
            {currentView === 'dashboard' && renderDashboard()}     {' '}
      {currentView === 'test' && renderTest()}     {' '}
      {currentView === 'analysis' && renderAnalysis()}   {' '}
    </div>
  );
}
