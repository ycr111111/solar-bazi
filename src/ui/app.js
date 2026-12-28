/**
 * 和光日日签 — 前端交互、可视化与本地持久化控制器
 */
(function () {
  'use strict';

  const Cal = window.SolarBazi.Calendar;
  const Cities = window.SolarBazi.Cities;
  const Bazi = window.SolarBazi.Bazi;
  const Fortune = window.SolarBazi.Fortune;
  const IChing = window.SolarBazi.IChing;
  const ZiWei = window.SolarBazi.ZiWei;
  const Synastry = window.SolarBazi.Synastry;

  const STORAGE_PROFILES_KEY = 'solarbazi_profiles_v1';
  const STORAGE_JOURNAL_KEY = 'solarbazi_journals_v1';
  const STORAGE_AI_CONFIG_KEY = 'solarbazi_ai_config_v1';
  const STORAGE_ACCESS_CODE_KEY = 'solarbazi_access_code_v1';

  const API_PRESETS = {
    deepseek: { label: 'DeepSeek-V3', baseUrl: 'https://api.deepseek.com/chat/completions', model: 'deepseek-chat' },
    deepseek_r1: { label: 'DeepSeek-R1 深度思考', baseUrl: 'https://api.deepseek.com/chat/completions', model: 'deepseek-reasoner' },
    siliconflow: { label: '硅基流动', baseUrl: 'https://api.siliconflow.cn/v1/chat/completions', model: 'deepseek-ai/DeepSeek-V3' },
    qwen: { label: '通义千问', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions', model: 'qwen-plus' },
    gemini: { label: 'Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', model: 'gemini-2.5-flash' }
  };

  const TOPIC_CONFIG = {
    marriage: {
      id: 'marriage',
      label: '感情婚姻',
      realityOptions: ['目前单身', '暧昧 / 刚接触', '恋爱中', '已在谈婚论嫁', '已婚磨合'],
      buildChips: (y, reality) => {
        if (/单身/.test(reality)) {
          return [
            `我目前单身，${y}年脱单或遇到正缘的概率大吗？哪几个月机会最高？`,
            `${y}年我的红鸾/桃花位在哪里？更容易通过什么场景遇到合适对象？`,
            `从我原局夫妻宫看，我适合找什么性格与年龄特征的伴侣？`,
            `${y}年感情上有哪些容易踩坑的月份？`
          ];
        }
        if (/谈婚论嫁|恋爱/.test(reality)) {
          return [
            `我现在${reality}，${y}年能不能结婚？最适合哪几个月订婚或领证？`,
            `${y}年谈婚论嫁过程里最容易因为什么细节起摩擦，怎么提前化解？`,
            `我原局夫妻宫和流年互动看，什么时候见家长、定大事最顺？`,
            `结合我的大运节奏，${y}年结婚还是等下一年更稳妥？`
          ];
        }
        if (/已婚/.test(reality)) {
          return [
            `我目前已婚，${y}年亲密关系和家庭沟通最需要注意哪几个月？`,
            `${y}年感情容易因为现实琐事或金钱压力起摩擦吗？怎么降温？`,
            `这一年家里有添丁、买房或共同大规划的好窗口吗？`,
            `怎么借我的喜用神改善伴侣之间的相处氛围？`
          ];
        }
        return [
          `我${y}年能不能结婚？最适合哪几个月定下来？`,
          `${y}年我的红鸾天喜和桃花窗口分别在哪几个公历月？`,
          `我感情上反复卡住或容易内耗的根源是什么？`,
          `${y}年感情最容易吵架或变动的避坑月份是哪几个？`
        ];
      }
    },
    career: {
      id: 'career',
      label: '事业跳槽',
      realityOptions: ['在职观望', '准备跳槽', '想创业 / 做副业', '求职面试中', '考公 / 考证进修'],
      buildChips: (y, reality) => [
        `我目前${reality || '在考虑职业方向'}，${y}年适合跳槽换赛道，还是先稳住深耕？`,
        `${y}年哪几个月最适合面试、谈薪、晋升或启动新项目？`,
        `结合我的格局和喜用神，我最容易做大、变现顺的赛道方向是什么？`,
        `${y}年职场最容易踩坑或与上级起冲突的是哪几个月？`
      ]
    },
    wealth: {
      id: 'wealth',
      label: '财运置业',
      realityOptions: ['想提升主业/副业收入', '考虑买房 / 大额置业', '关注投资理财风险', '准备合伙谈分账'],
      buildChips: (y, reality) => [
        `我目前${reality || '重点关注财务规划'}，${y}年整体财运和现金流怎么样？`,
        `${y}年适合买房、大额支出或做重资产配置吗？最佳窗口在哪几个月？`,
        `从我原局财星结构看，靠专业溢价、副业还是合作赚钱更稳？`,
        `${y}年哪几个月最容易破财或陷入资金拉扯，需要严防？`
      ]
    },
    general: {
      id: 'general',
      label: '综合流年',
      realityOptions: ['想看全年整体节奏', '正处迷茫转折期', '想重点查某几个月'],
      buildChips: (y, reality, report) => [
        report && report.isSwitchYear
          ? `${y}年正逢十年换大运，换运前后半年我最该提前做哪 3 件事？`
          : `${y}年全年最重要的 2 个机会窗口和 2 个避坑月分别是什么？`,
        `结合我的喜用神，日常怎么调整作息、环境和人际能最快提运？`,
        `我近三年的大运与流年走势里，哪一年是最值得全力冲刺的高峰？`,
        `${y}年我的身心健康与情绪压力最该在几月重点养护？`
      ]
    }
  };

  // 应用状态
  const state = {
    appMode: 'single',       // 'single' | 'pair'
    activePage: 'dao',       // 'dao' | 'iching' | 'letter' | 'pro'
    letterScene: 'marriage', // 'marriage' | 'career' | 'pair'
    letterReality: '',       // 决策信内勾选的现实状态
    letterPlainText: '',     // 最近一封决策信的纯文本（供一键复制/追问）
    ichingLetterPlainText: '', // 易经64卦页命卦决策信纯文本
    isStreamingLetter: false,
    almanacExpanded: false,
    baziSubTab: 'core',      // 'core' | 'fortune' | 'dayun' | 'ziwei'
    isEditingIntake: true,
    aiContext: 'single',     // 'single' | 'pair'
    chartView: 'simple',     // 'simple' | 'detail'
    selectedDetailMonthIdx: 0, // 0..11 对应流年 12 流月索引
    selectedDetailDay: null,   // 可从万年历带入的流日对象
    almanacYear: new Date().getFullYear(),
    almanacMonth: new Date().getMonth() + 1,
    almanacGoal: 'overall',    // 'overall' | 'marriage' | 'career' | 'move'
    selectedAlmanacDateKey: '',
    currentHexagram: null,     // { hex, syncTag, syncSummary, promptBlock }
    currentZiWei: null,
    selectedZiWeiBranch: null,
    activeTopic: 'marriage', // 'marriage' | 'career' | 'wealth' | 'general'
    realityStatus: '',       // 用户勾选的现实状态
    hasAskedOnce: false,
    calendarType: 'lunar',
    tzMeridian: 120,
    overrideHourBranch: null,
    targetYear: 2027,
    currentChart: null,
    currentYearReport: null,
    pairScene: 'love',
    calendarTypeB: 'lunar',
    tzMeridianB: 120,
    currentPair: null,
    chatHistory: [],
    isSendingAi: false,
    abortController: null,
    pickerTarget: 'A',
    pickerCal: 'lunar',
    hostedAi: { enabled: false, needCode: false, defaultModel: 'deepseek-chat' }
  };

  // DOM 缓存
  const $ = (id) => document.getElementById(id);
  const el = {
    intakeStage: $('intakeStage'),
    workspaceStage: $('workspaceStage'),
    btnCancelEdit: $('btnCancelEdit'),
    btnEditProfile: $('btnEditProfile'),
    btnMobileEditProfile: $('btnMobileEditProfile'),
    btnTimeUnknown: $('btnTimeUnknown'),
    btnOpenBirthPicker: $('btnOpenBirthPicker'),
    birthTimeDisplay: $('birthTimeDisplay'),
    intakeSavedSelect: $('intakeSavedSelect'),
    intakeTstPreview: $('intakeTstPreview'),
    intakeLonPreview: $('intakeLonPreview'),
    chkAutoSaveProfile: $('chkAutoSaveProfile'),
    btnOpenPairBirthPicker: $('btnOpenPairBirthPicker'),
    pairBirthTimeDisplay: $('pairBirthTimeDisplay'),
    birthPickerModal: $('birthPickerModal'),
    birthPickerTitle: $('birthPickerTitle'),
    btnConfirmBirthPicker: $('btnConfirmBirthPicker'),
    pickerCalSolar: $('pickerCalSolar'),
    pickerCalLunar: $('pickerCalLunar'),
    pickerPreviewBanner: $('pickerPreviewBanner'),
    pickYear: $('pickYear'),
    pickMonth: $('pickMonth'),
    pickDay: $('pickDay'),
    pickHour: $('pickHour'),
    pickMinute: $('pickMinute'),
    daoFrontKicker: $('daoFrontKicker'),
    summaryName: $('summaryName'),
    summaryPillars: $('summaryPillars'),
    summaryMeta: $('summaryMeta'),
    primaryNav: $('primaryNav'),
    pageDao: $('pageDao'),
    pageIching: $('pageIching'),
    pageLetter: $('pageLetter'),
    pagePro: $('pagePro'),
    ichingLetterCard: $('ichingLetterCard'),
    ichingLetterSalutation: $('ichingLetterSalutation'),
    ichingLetterEvidenceStrip: $('ichingLetterEvidenceStrip'),
    ichingLetterSourceBadge: $('ichingLetterSourceBadge'),
    btnGenIchingLetterLocal: $('btnGenIchingLetterLocal'),
    btnUpgradeIchingLetterAI: $('btnUpgradeIchingLetterAI'),
    ichingLetterBody: $('ichingLetterBody'),
    btnCopyIchingLetter: $('btnCopyIchingLetter'),
    btnIchingLetterContinueAi: $('btnIchingLetterContinueAi'),
    baziSubTabs: $('baziSubTabs'),
    baziSubCore: $('baziSubCore'),
    baziSubFortune: $('baziSubFortune'),
    baziSubDayun: $('baziSubDayun'),
    baziSubZiwei: $('baziSubZiwei'),
    painPointGrid: $('painPointGrid'),
    painBadgeMarriage: $('painBadgeMarriage'),
    painDescMarriage: $('painDescMarriage'),
    painBadgeCareer: $('painBadgeCareer'),
    painDescCareer: $('painDescCareer'),
    painBadgePair: $('painBadgePair'),
    painDescPair: $('painDescPair'),
    painBadgeIching: $('painBadgeIching'),
    painDescIching: $('painDescIching'),
    almanacCollapseToggle: $('almanacCollapseToggle'),
    btnToggleAlmanacLabel: $('btnToggleAlmanacLabel'),
    almanacBodyWrap: $('almanacBodyWrap'),
    letterSceneTabs: $('letterSceneTabs'),
    letterStandardSetup: $('letterStandardSetup'),
    letterRealityOptions: $('letterRealityOptions'),
    inputLetterFocus: $('inputLetterFocus'),
    btnGenLetterLocal: $('btnGenLetterLocal'),
    btnGenLetterDeepSeek: $('btnGenLetterDeepSeek'),
    letterPairWrap: $('letterPairWrap'),
    decisionLetterCard: $('decisionLetterCard'),
    letterSalutation: $('letterSalutation'),
    letterEvidenceStrip: $('letterEvidenceStrip'),
    letterSourceBadge: $('letterSourceBadge'),
    btnUpgradeLetterAI: $('btnUpgradeLetterAI'),
    letterBody: $('letterBody'),
    btnCopyLetter: $('btnCopyLetter'),
    btnLetterContinueAi: $('btnLetterContinueAi'),
    btnBaziAskAi: $('btnBaziAskAi'),
    btnZiweiShare: $('btnZiweiShare'),
    aiFab: $('aiFab'),
    aiFabBadge: $('aiFabBadge'),
    aiDrawerBackdrop: $('aiDrawerBackdrop'),
    btnCloseAiDrawer: $('btnCloseAiDrawer'),
    pairView: $('pairView'),
    btnAiCtxSingle: $('btnAiCtxSingle'),
    btnAiCtxPair: $('btnAiCtxPair'),
    aiWorkbenchTitle: $('aiWorkbenchTitle'),
    aiWorkbench: $('aiWorkbench'),
    btnResetSingle: $('btnResetSingle'),
    pairEmptyState: $('pairEmptyState'),
    pairResultRoot: $('pairResultRoot'),
    btnResetPairB: $('btnResetPairB'),
    ritualOverlay: $('ritualOverlay'),
    ritualSubtext: $('ritualSubtext'),
    topicRadarTitle: $('topicRadarTitle'),
    topicRadarYearBadge: $('topicRadarYearBadge'),
    topicRadarGrid: $('topicRadarGrid'),
    guidedAskPanel: $('guidedAskPanel'),
    topicTabs: $('topicTabs'),
    realityContextWrap: $('realityContextWrap'),
    realityOptions: $('realityOptions'),
    btnJumpPairFromAi: $('btnJumpPairFromAi'),
    llmGentleHint: $('llmGentleHint'),
    btnQuickDeepSeek: $('btnQuickDeepSeek'),
    chartViewSwitch: $('chartViewSwitch'),
    detailChartWrap: $('detailChartWrap'),
    detailChartTable: $('detailChartTable'),
    detailLiveStrip: $('detailLiveStrip'),
    detailDayunRow: $('detailDayunRow'),
    detailYearRow: $('detailYearRow'),
    detailMonthRow: $('detailMonthRow'),
    almanacGoalTabs: $('almanacGoalTabs'),
    btnAlmPrevMonth: $('btnAlmPrevMonth'),
    btnAlmNextMonth: $('btnAlmNextMonth'),
    btnAlmToday: $('btnAlmToday'),
    btnAlmJumpBest: $('btnAlmJumpBest'),
    almanacMonthTitle: $('almanacMonthTitle'),
    almanacTopPicks: $('almanacTopPicks'),
    almanacGrid: $('almanacGrid'),
    dailySignCard: $('dailySignCard'),
    ichingForm: $('ichingForm'),
    inputHexQuestion: $('inputHexQuestion'),
    inputHexNum1: $('inputHexNum1'),
    inputHexNum2: $('inputHexNum2'),
    btnCastHex: $('btnCastHex'),
    btnClearHex: $('btnClearHex'),
    ichingResultBox: $('ichingResultBox'),
    attachedHexBar: $('attachedHexBar'),
    attachedHexText: $('attachedHexText'),
    btnDetachHex: $('btnDetachHex'),
    daoFrontTitle: $('daoFrontTitle'),
    daoFrontMeta: $('daoFrontMeta'),
    daoFrontBody: $('daoFrontBody'),
    ziweiHeadline: $('ziweiHeadline'),
    ziweiMetaBadges: $('ziweiMetaBadges'),
    ziweiBoard: $('ziweiBoard'),
    ziweiSelectedDetail: $('ziweiSelectedDetail'),
    ziweiSihuaStrip: $('ziweiSihuaStrip'),
    ziweiCardsGrid: $('ziweiCardsGrid'),
    sharedViewBanner: $('sharedViewBanner'),
    sharedViewTitle: $('sharedViewTitle'),
    sharedViewSub: $('sharedViewSub'),
    btnTryMyOwn: $('btnTryMyOwn'),
    btnQuickShareResult: $('btnQuickShareResult'),
    shareResultModal: $('shareResultModal'),
    inputShareNick: $('inputShareNick'),
    chkShareIncludeHex: $('chkShareIncludeHex'),
    shareHexToggleWrap: $('shareHexToggleWrap'),
    outputShareUrl: $('outputShareUrl'),
    outputShareText: $('outputShareText'),
    btnCopyResultUrl: $('btnCopyResultUrl'),
    btnCopyResultText: $('btnCopyResultText'),
    btnOpenPosterFromShare: $('btnOpenPosterFromShare'),
    btnCopyBlankInvite: $('btnCopyBlankInvite'),
    form: $('baziForm'),
    btnCalLunar: $('btnCalLunar'),
    btnCalSolar: $('btnCalSolar'),
    inputName: $('inputName'),
    inputYear: $('inputYear'),
    inputMonth: $('inputMonth'),
    inputDay: $('inputDay'),
    inputLeap: $('inputLeap'),
    leapWrap: $('leapWrap'),
    inputHour: $('inputHour'),
    inputMinute: $('inputMinute'),
    inputCity: $('inputCity'),
    cityDropdown: $('cityDropdown'),
    inputLon: $('inputLon'),
    inputUseTST: $('inputUseTST'),
    inputTargetYear: $('inputTargetYear'),
    savedProfileSelect: $('savedProfileSelect'),
    btnSaveProfile: $('btnSaveProfile'),
    btnShareLink: $('btnShareLink'),
    btnExportCard: $('btnExportCard'),
    btnCopyPrompt: $('btnCopyPrompt'),
    aiModeBadge: $('aiModeBadge'),
    btnToggleApiConfig: $('btnToggleApiConfig'),
    btnTogglePromptDrawer: $('btnTogglePromptDrawer'),
    apiConfigDrawer: $('apiConfigDrawer'),
    apiBaseUrl: $('apiBaseUrl'),
    apiModel: $('apiModel'),
    apiKey: $('apiKey'),
    btnClearApiConfig: $('btnClearApiConfig'),
    btnTestApiConfig: $('btnTestApiConfig'),
    btnSaveApiConfig: $('btnSaveApiConfig'),
    accessCodeBar: $('accessCodeBar'),
    inputAccessCode: $('inputAccessCode'),
    quickAskRow: $('quickAskRow'),
    chatMessages: $('chatMessages'),
    aiAskForm: $('aiAskForm'),
    btnSendAi: $('btnSendAi'),
    btnStopAi: $('btnStopAi'),
    btnClearChat: $('btnClearChat'),
    promptDrawer: $('promptDrawer'),
    inputAiQuestion: $('inputAiQuestion'),
    aiPromptPreview: $('aiPromptPreview'),
    boundaryBanner: $('boundaryBanner'),
    chartHeadline: $('chartHeadline'),
    chartMetaBadges: $('chartMetaBadges'),
    pillarsGrid: $('pillarsGrid'),
    calendarMetaStrip: $('calendarMetaStrip'),
    strengthChip: $('strengthChip'),
    elementsBars: $('elementsBars'),
    favorableBox: $('favorableBox'),
    relationsList: $('relationsList'),
    climateNote: $('climateNote'),
    insightsGrid: $('insightsGrid'),
    dayunMeta: $('dayunMeta'),
    dayunTrack: $('dayunTrack'),
    fortuneTitle: $('fortuneTitle'),
    yearQuickPills: $('yearQuickPills'),
    switchYearAlert: $('switchYearAlert'),
    fortuneSummaryBox: $('fortuneSummaryBox'),
    monthlyChartSvg: $('monthlyChartSvg'),
    yearAspectsGrid: $('yearAspectsGrid'),
    monthsGrid: $('monthsGrid'),
    shareModal: $('shareModal'),
    shareCanvas: $('shareCanvas'),
    sharePreviewImg: $('sharePreviewImg'),
    btnDownloadCard: $('btnDownloadCard'),
    toast: $('toast'),
    // 双人合盘 DOM
    pairSceneSwitch: $('pairSceneSwitch'),
    btnEditPersonA: $('btnEditPersonA'),
    pairPersonASummary: $('pairPersonASummary'),
    pairForm: $('pairForm'),
    pairSavedBSelect: $('pairSavedBSelect'),
    btnBCalLunar: $('btnBCalLunar'),
    btnBCalSolar: $('btnBCalSolar'),
    inputBName: $('inputBName'),
    inputBYear: $('inputBYear'),
    inputBMonth: $('inputBMonth'),
    inputBDay: $('inputBDay'),
    inputBLeap: $('inputBLeap'),
    leapBWrap: $('leapBWrap'),
    inputBHour: $('inputBHour'),
    inputBMinute: $('inputBMinute'),
    inputBCity: $('inputBCity'),
    cityBDropdown: $('cityBDropdown'),
    inputBLon: $('inputBLon'),
    inputBUseTST: $('inputBUseTST'),
    inputPairYear: $('inputPairYear'),
    btnSaveProfileB: $('btnSaveProfileB'),
    pairHeroCard: $('pairHeroCard'),
    pairDimensionsBox: $('pairDimensionsBox'),
    pairCompTag: $('pairCompTag'),
    pairComplementBox: $('pairComplementBox'),
    pairCrossList: $('pairCrossList'),
    pairRolesBox: $('pairRolesBox'),
    pairAdviceGrid: $('pairAdviceGrid'),
    pairTimingTitle: $('pairTimingTitle'),
    pairTimingLegend: $('pairTimingLegend'),
    pairTimingSvg: $('pairTimingSvg'),
    pairMonthsStrip: $('pairMonthsStrip')
  };

  // ---------------- 工具函数 ----------------
  let toastTimer = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.add('hidden');
    }, 2400);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function copyText(text, customMsg) {
    const okMsg = customMsg || '已复制完整结构化 Prompt，可直接粘贴给 AI ☀';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(okMsg),
        () => fallbackCopy(text, okMsg)
      );
    } else {
      fallbackCopy(text, okMsg);
    }
  }

  function fallbackCopy(text, okMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(okMsg || '已复制内容 ☀');
    } catch (e) {
      showToast('复制失败，请手动选中文本框复制');
    }
    document.body.removeChild(ta);
  }

  function getSelectedGender() {
    const checked = document.querySelector('input[name="gender"]:checked');
    return checked ? checked.value : 'female';
  }

  function setSelectedGender(val) {
    const radio = document.querySelector(`input[name="gender"][value="${val}"]`);
    if (radio) radio.checked = true;
  }

  // ---------------- 本地档案 & 复盘存储 ----------------
  function loadProfiles() {
    try {
      const raw = localStorage.getItem(STORAGE_PROFILES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveProfiles(list) {
    try {
      localStorage.setItem(STORAGE_PROFILES_KEY, JSON.stringify(list));
    } catch (e) {
      // 忽略隐身模式配额异常
    }
  }

  function loadJournals() {
    try {
      const raw = localStorage.getItem(STORAGE_JOURNAL_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveJournals(map) {
    try {
      localStorage.setItem(STORAGE_JOURNAL_KEY, JSON.stringify(map));
    } catch (e) {
      // 忽略
    }
  }

  function getChartKey(chart) {
    return `${chart.gender}_${chart.fourPillarsText.replace(/\s+/g, '')}`;
  }

  function renderProfileSelect() {
    const list = loadProfiles();
    const options = ['<option value="">切换已存档案…</option>'];
    const optionsIntake = ['<option value="">新建 / 切换已存</option>'];
    const optionsB = ['<option value="">导入已存档案…</option>'];
    list.forEach((p, idx) => {
      const dateLabel = p.calendarType === 'lunar'
        ? `农历 ${Cal.formatLunarDate(p.year, p.month, p.day, p.isLeap)}`
        : `公历 ${p.year}-${Cal.pad2(p.month)}-${Cal.pad2(p.day)}`;
      const label = `${escapeHtml(p.name)}（${dateLabel}）`;
      options.push(`<option value="${idx}">${label}</option>`);
      optionsIntake.push(`<option value="${idx}">${label}</option>`);
      optionsB.push(`<option value="${idx}">${label}</option>`);
    });
    el.savedProfileSelect.innerHTML = options.join('');
    if (el.intakeSavedSelect) {
      el.intakeSavedSelect.innerHTML = optionsIntake.join('');
    }
    if (el.pairSavedBSelect) {
      el.pairSavedBSelect.innerHTML = optionsB.join('');
    }
  }

  // ---------------- 参考图风格出生时间格式化、真太阳时预览与滚轮选择器 ----------------
  function formatBirthDisplay(calType, year, month, day, isLeap, hour, minute) {
    if (!year || !month || !day) return '';
    const hh = Cal.pad2(hour === '' || hour === undefined || isNaN(hour) ? 12 : Number(hour));
    const mm = Cal.pad2(minute === '' || minute === undefined || isNaN(minute) ? 0 : Number(minute));
    if (calType === 'lunar') {
      return `${Cal.formatLunarDate(Number(year), Number(month), Number(day), Boolean(isLeap))} ${hh}:${mm}`;
    }
    return `${year}-${Cal.pad2(Number(month))}-${Cal.pad2(Number(day))} ${hh}:${mm}`;
  }

  function updateBirthSummaryUI(which) {
    const isB = which === 'B';
    const y = Number(isB ? el.inputBYear.value : el.inputYear.value);
    const m = Number(isB ? el.inputBMonth.value : el.inputMonth.value);
    const d = Number(isB ? el.inputBDay.value : el.inputDay.value);
    const lp = isB ? el.inputBLeap.checked : el.inputLeap.checked;
    const hVal = isB ? el.inputBHour.value : el.inputHour.value;
    const miVal = isB ? el.inputBMinute.value : el.inputMinute.value;
    const cal = isB ? state.calendarTypeB : state.calendarType;
    const formatted = formatBirthDisplay(cal, y, m, d, lp, hVal, miVal);

    const dispEl = isB ? el.pairBirthTimeDisplay : el.birthTimeDisplay;
    if (dispEl) {
      if (formatted) {
        dispEl.textContent = formatted;
        dispEl.classList.remove('is-placeholder');
      } else {
        dispEl.textContent = isB ? '点击选择 TA 的出生日期与时间' : '请选择出生时间';
        dispEl.classList.add('is-placeholder');
      }
    }

    if (!isB) {
      const lonNum = parseFloat(el.inputLon.value);
      const lonFinal = isNaN(lonNum) ? 120.0 : lonNum;
      if (el.intakeLonPreview) {
        el.intakeLonPreview.textContent = lonFinal >= 0 ? `东经 ${lonFinal.toFixed(2)}°` : `西经 ${Math.abs(lonFinal).toFixed(2)}°`;
      }
      if (el.intakeTstPreview) {
        if (y >= 1901 && y <= 2099 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
          try {
            const hh = hVal === '' ? 12 : Number(hVal);
            const mm = miVal === '' ? 0 : Number(miVal);
            const solarObj = cal === 'lunar' ? Cal.lunarToSolar(y, m, d, lp) : { year: y, month: m, day: d };
            const tst = Cal.calcTrueSolarTime(
              { year: solarObj.year, month: solarObj.month, day: solarObj.day, hour: hh, minute: mm, second: 0 },
              lonFinal,
              state.tzMeridian || 120
            );
            el.intakeTstPreview.textContent = tst.tstFormatted;
          } catch (e) {
            el.intakeTstPreview.textContent = '选好时间与地区后自动校准';
          }
        } else {
          el.intakeTstPreview.textContent = '选好时间与地区后自动校准';
        }
      }
    }
  }

  function populatePickerStatic() {
    if (!el.pickYear || el.pickYear.options.length > 0) return;
    const yOpts = [];
    for (let y = 1901; y <= 2099; y++) {
      yOpts.push(`<option value="${y}">${y}年</option>`);
    }
    el.pickYear.innerHTML = yOpts.join('');

    const hOpts = [];
    for (let h = 0; h <= 23; h++) {
      hOpts.push(`<option value="${h}">${Cal.pad2(h)}点</option>`);
    }
    el.pickHour.innerHTML = hOpts.join('');

    const mOpts = [];
    for (let m = 0; m <= 59; m++) {
      mOpts.push(`<option value="${m}">${Cal.pad2(m)}分</option>`);
    }
    el.pickMinute.innerHTML = mOpts.join('');
  }

  function populatePickerMonths(year, cal, selectedVal) {
    const opts = [];
    if (cal === 'lunar') {
      const leapM = Cal.getLeapMonth(year);
      for (let m = 1; m <= 12; m++) {
        opts.push(`<option value="${m}">${m}月</option>`);
        if (leapM === m) {
          opts.push(`<option value="L${m}">闰${m}月</option>`);
        }
      }
    } else {
      for (let m = 1; m <= 12; m++) {
        opts.push(`<option value="${m}">${m}月</option>`);
      }
    }
    el.pickMonth.innerHTML = opts.join('');
    const hasVal = Array.from(el.pickMonth.options).some((o) => o.value === String(selectedVal));
    el.pickMonth.value = hasVal ? String(selectedVal) : '1';
  }

  function populatePickerDays(year, monthVal, cal, selectedDay) {
    let maxDays = 30;
    if (cal === 'lunar') {
      const isLeap = String(monthVal).startsWith('L');
      const mNum = parseInt(String(monthVal).replace('L', ''), 10) || 1;
      maxDays = isLeap ? Cal.getLeapMonthDays(year) : Cal.getLunarMonthDays(year, mNum);
    } else {
      const mNum = parseInt(String(monthVal), 10) || 1;
      maxDays = new Date(year, mNum, 0).getDate();
    }
    const opts = [];
    for (let d = 1; d <= maxDays; d++) {
      const label = cal === 'lunar' ? (Cal.LUNAR_DAY_NAMES[d] || `${d}日`) : `${d}日`;
      opts.push(`<option value="${d}">${label}</option>`);
    }
    el.pickDay.innerHTML = opts.join('');
    const clamped = Math.max(1, Math.min(maxDays, Number(selectedDay) || 1));
    el.pickDay.value = String(clamped);
  }

  function refreshPickerPreview() {
    if (!el.pickerPreviewBanner) return;
    const y = Number(el.pickYear.value);
    const mStr = String(el.pickMonth.value);
    const isLeap = state.pickerCal === 'lunar' && mStr.startsWith('L');
    const m = parseInt(mStr.replace('L', ''), 10) || 1;
    const d = Number(el.pickDay.value) || 1;
    const h = Number(el.pickHour.value) || 0;
    const mi = Number(el.pickMinute.value) || 0;
    const prefix = state.pickerCal === 'lunar' ? '农历 ' : '公历 ';
    el.pickerPreviewBanner.textContent = prefix + formatBirthDisplay(state.pickerCal, y, m, d, isLeap, h, mi);
  }

  function syncPickerCalButtons() {
    if (el.pickerCalLunar) el.pickerCalLunar.classList.toggle('active', state.pickerCal === 'lunar');
    if (el.pickerCalSolar) el.pickerCalSolar.classList.toggle('active', state.pickerCal === 'solar');
  }

  function openBirthPicker(which) {
    populatePickerStatic();
    const isB = which === 'B';
    state.pickerTarget = isB ? 'B' : 'A';
    state.pickerCal = isB ? state.calendarTypeB : state.calendarType;
    if (el.birthPickerTitle) {
      el.birthPickerTitle.textContent = isB ? '选择 TA 的出生时间' : '选择你的出生时间';
    }
    syncPickerCalButtons();

    const y = parseInt(isB ? el.inputBYear.value : el.inputYear.value, 10) || 1996;
    const m = parseInt(isB ? el.inputBMonth.value : el.inputMonth.value, 10) || 5;
    const d = parseInt(isB ? el.inputBDay.value : el.inputDay.value, 10) || 8;
    const lp = isB ? el.inputBLeap.checked : el.inputLeap.checked;
    const hRaw = isB ? el.inputBHour.value : el.inputHour.value;
    const miRaw = isB ? el.inputBMinute.value : el.inputMinute.value;
    const h = hRaw === '' ? 12 : parseInt(hRaw, 10);
    const mi = miRaw === '' ? 0 : parseInt(miRaw, 10);

    el.pickYear.value = String(Math.max(1901, Math.min(2099, y)));
    const mVal = (state.pickerCal === 'lunar' && lp) ? `L${m}` : String(m);
    populatePickerMonths(Number(el.pickYear.value), state.pickerCal, mVal);
    populatePickerDays(Number(el.pickYear.value), el.pickMonth.value, state.pickerCal, d);
    el.pickHour.value = String(Math.max(0, Math.min(23, isNaN(h) ? 12 : h)));
    el.pickMinute.value = String(Math.max(0, Math.min(59, isNaN(mi) ? 0 : mi)));
    refreshPickerPreview();
    if (el.birthPickerModal) el.birthPickerModal.classList.remove('hidden');
  }

  function closeBirthPicker() {
    if (el.birthPickerModal) el.birthPickerModal.classList.add('hidden');
  }

  function switchPickerCalendar(nextCal) {
    if (state.pickerCal === nextCal) return;
    const y = Number(el.pickYear.value);
    const mStr = String(el.pickMonth.value);
    const isLeap = state.pickerCal === 'lunar' && mStr.startsWith('L');
    const m = parseInt(mStr.replace('L', ''), 10) || 1;
    const d = Number(el.pickDay.value) || 1;
    let ny = y;
    let nm = m;
    let nd = d;
    let nLeap = false;
    try {
      if (nextCal === 'solar') {
        const s = Cal.lunarToSolar(y, m, d, isLeap);
        ny = s.year; nm = s.month; nd = s.day;
      } else {
        const l = Cal.solarToLunar(y, m, d);
        ny = l.year; nm = l.month; nd = l.day; nLeap = Boolean(l.isLeap);
      }
    } catch (e) {}
    state.pickerCal = nextCal;
    syncPickerCalButtons();
    el.pickYear.value = String(Math.max(1901, Math.min(2099, ny)));
    populatePickerMonths(Number(el.pickYear.value), nextCal, nLeap ? `L${nm}` : String(nm));
    populatePickerDays(Number(el.pickYear.value), el.pickMonth.value, nextCal, nd);
    refreshPickerPreview();
  }

  function confirmBirthPicker() {
    const isB = state.pickerTarget === 'B';
    const y = Number(el.pickYear.value);
    const mStr = String(el.pickMonth.value);
    const isLeap = state.pickerCal === 'lunar' && mStr.startsWith('L');
    const m = parseInt(mStr.replace('L', ''), 10) || 1;
    const d = Number(el.pickDay.value) || 1;
    const h = Number(el.pickHour.value) || 0;
    const mi = Number(el.pickMinute.value) || 0;

    if (isB) {
      state.calendarTypeB = state.pickerCal;
      el.btnBCalLunar.classList.toggle('active', state.calendarTypeB === 'lunar');
      el.btnBCalSolar.classList.toggle('active', state.calendarTypeB === 'solar');
      el.inputBYear.value = y;
      el.inputBMonth.value = m;
      el.inputBDay.value = d;
      el.inputBLeap.checked = isLeap;
      el.inputBHour.value = h;
      el.inputBMinute.value = mi;
      updateLeapControlB();
      updateBirthSummaryUI('B');
    } else {
      state.calendarType = state.pickerCal;
      el.btnCalLunar.classList.toggle('active', state.calendarType === 'lunar');
      el.btnCalSolar.classList.toggle('active', state.calendarType === 'solar');
      el.inputYear.value = y;
      el.inputMonth.value = m;
      el.inputDay.value = d;
      el.inputLeap.checked = isLeap;
      el.inputHour.value = h;
      el.inputMinute.value = mi;
      updateLeapControl();
      updateBirthSummaryUI('A');
    }
    closeBirthPicker();
  }

  // ---------------- 闰月可用状态 & 历法切换 ----------------
  function updateLeapControl() {
    if (state.calendarType === 'solar') {
      el.leapWrap.classList.add('disabled');
      el.inputLeap.checked = false;
      return;
    }
    const y = Number(el.inputYear.value);
    const m = Number(el.inputMonth.value);
    const lm = Cal.getLeapMonth(y);
    if (lm > 0 && lm === m) {
      el.leapWrap.classList.remove('disabled');
    } else {
      el.leapWrap.classList.add('disabled');
      el.inputLeap.checked = false;
    }
  }

  function switchCalendarType(nextType) {
    if (state.calendarType === nextType) return;
    const y = Number(el.inputYear.value);
    const m = Number(el.inputMonth.value);
    const d = Number(el.inputDay.value);
    const isLeap = el.inputLeap.checked;

    if (y && m && d) {
      try {
        if (nextType === 'solar') {
          const s = Cal.lunarToSolar(y, m, d, isLeap);
          el.inputYear.value = s.year;
          el.inputMonth.value = s.month;
          el.inputDay.value = s.day;
        } else {
          const l = Cal.solarToLunar(y, m, d);
          el.inputYear.value = l.year;
          el.inputMonth.value = l.month;
          el.inputDay.value = l.day;
          state.calendarType = 'lunar';
          updateLeapControl();
          el.inputLeap.checked = l.isLeap;
        }
      } catch (e) {
        // 日期暂不合法时仅切模式
      }
    }

    state.calendarType = nextType;
    el.btnCalLunar.classList.toggle('active', nextType === 'lunar');
    el.btnCalSolar.classList.toggle('active', nextType === 'solar');
    updateLeapControl();
    updateBirthSummaryUI('A');
  }

  // ---------------- 城市搜索联想（全量 3200+ 县级以上行政区） ----------------
  function buildCityDropdownHtml(keyword) {
    const q = (keyword || '').trim();
    const hits = Cities.search(q, 35);
    const head = `<div class="city-dropdown-head">已收录全国 ${Cities.TOTAL_COUNT} 个县级以上地区 · ${q ? `匹配到 ${hits.length}${hits.length >= 35 ? '+' : ''} 项` : '热门地区（直接输入省/市/县名搜索）'}</div>`;
    if (!hits.length) {
      return head + '<div class="city-item"><span>未匹配到该地名，可尝试只输县名（如"义乌"）或在右侧手填经度</span></div>';
    }
    return head + hits
      .map(
        (c) => `
        <div class="city-item" data-label="${escapeHtml(c.label)}" data-lon="${c.lon}" data-tz="${c.tzMeridian}">
          <span>${escapeHtml(c.label)}</span>
          <span class="city-item-lon">${c.lon >= 0 ? c.lon.toFixed(2) + '°E' : Math.abs(c.lon).toFixed(2) + '°W'}</span>
        </div>`
      )
      .join('');
  }

  function renderCityDropdown(keyword) {
    el.cityDropdown.innerHTML = buildCityDropdownHtml(keyword);
    el.cityDropdown.classList.remove('hidden');
  }

  // ---------------- 核心排盘与渲染（含空值校验与城市自动补经度） ----------------
  function readFormInput() {
    const cityText = (el.inputCity.value || '').trim();
    let lon = parseFloat(el.inputLon.value);
    let tzMeridian = state.tzMeridian;
    if (isNaN(lon) && cityText) {
      const matched = Cities.findByName(cityText);
      if (matched) {
        lon = matched.lon;
        tzMeridian = matched.tzMeridian || 120;
        el.inputCity.value = matched.label;
        el.inputLon.value = matched.lon.toFixed(2);
        state.tzMeridian = tzMeridian;
      }
    }
    return {
      name: (el.inputName.value || '').trim() || '我',
      calendarType: state.calendarType,
      year: parseInt(el.inputYear.value, 10),
      month: parseInt(el.inputMonth.value, 10),
      day: parseInt(el.inputDay.value, 10),
      isLeap: state.calendarType === 'lunar' && el.inputLeap.checked,
      hour: el.inputHour.value === '' ? 12 : parseInt(el.inputHour.value, 10),
      minute: el.inputMinute.value === '' ? 0 : parseInt(el.inputMinute.value, 10),
      gender: getSelectedGender(),
      cityName: cityText || '东经 120° 标准时',
      longitude: isNaN(lon) ? 120.0 : lon,
      tzMeridian: tzMeridian,
      useTrueSolarTime: el.inputUseTST.checked,
      overrideHourBranch: state.overrideHourBranch
    };
  }

  function validateBirthFields(input, labelPrefix) {
    const pre = labelPrefix || '';
    if (!input.year || input.year < 1901 || input.year > 2099) {
      return `请填写有效的${pre}出生年份（1901 - 2099）`;
    }
    if (!input.month || input.month < 1 || input.month > 12) {
      return `请填写有效的${pre}出生月份（1 - 12）`;
    }
    if (!input.day || input.day < 1 || input.day > 31) {
      return `请填写有效的${pre}出生日期（1 - 31）`;
    }
    return '';
  }

  function openAiDrawer(preferredCtx) {
    if (!state.currentChart) {
      showToast('请先填入生辰信息生成星图，再开启专属 AI 顾问 ☀');
      return;
    }
    if (preferredCtx && state.aiContext !== preferredCtx) {
      switchAiContext(preferredCtx);
    }
    if (el.aiDrawerBackdrop) el.aiDrawerBackdrop.classList.remove('hidden');
    if (el.aiWorkbench) el.aiWorkbench.classList.remove('hidden');
    setTimeout(() => {
      if (el.inputAiQuestion) el.inputAiQuestion.focus();
    }, 120);
  }

  function closeAiDrawer() {
    if (el.aiDrawerBackdrop) el.aiDrawerBackdrop.classList.add('hidden');
    if (el.aiWorkbench) el.aiWorkbench.classList.add('hidden');
  }

  function toggleAlmanacDrawer(forceOpen) {
    const next = typeof forceOpen === 'boolean' ? forceOpen : !state.almanacExpanded;
    state.almanacExpanded = next;
    if (el.almanacBodyWrap) el.almanacBodyWrap.classList.toggle('hidden', !next);
    if (el.almanacCollapseToggle) el.almanacCollapseToggle.setAttribute('aria-expanded', next ? 'true' : 'false');
    if (el.btnToggleAlmanacLabel) el.btnToggleAlmanacLabel.textContent = next ? '收起 ▴' : '展开 ▾';
  }

  function switchMainPage(pageId) {
    // 旗舰四栏架构（dao / iching / letter / pro），同时兼容旧路由别名
    let target = pageId;
    if (pageId === 'pair') {
      target = 'letter';
      state.letterScene = 'pair';
    } else if (pageId === 'bazi') {
      target = 'pro';
    } else if (pageId === 'ziwei') {
      target = 'pro';
      state.baziSubTab = 'ziwei';
    }
    const validPages = ['dao', 'iching', 'letter', 'pro'];
    if (!validPages.includes(target)) return;
    state.activePage = target;
    state.appMode = (target === 'letter' && state.letterScene === 'pair') ? 'pair' : 'single';

    if (el.primaryNav) {
      el.primaryNav.querySelectorAll('.primary-nav-tab').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.page === target);
      });
    }
    const pageMap = {
      dao: el.pageDao,
      iching: el.pageIching,
      letter: el.pageLetter,
      pro: el.pagePro
    };
    Object.keys(pageMap).forEach((k) => {
      if (pageMap[k]) pageMap[k].classList.toggle('hidden', k !== target);
    });

    if (target === 'iching') {
      renderIchingDecisionLetter();
      if (state.currentChart && state.aiContext === 'pair') switchAiContext('single');
    } else if (target === 'letter') {
      switchLetterScene(state.letterScene || 'marriage');
    } else if (target === 'pro') {
      switchBaziSubTab(state.baziSubTab || 'core');
    } else if (state.currentChart && state.aiContext === 'pair') {
      switchAiContext('single');
    }
    updateVisibilityStates();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function switchBaziSubTab(subId) {
    if (!['core', 'fortune', 'dayun', 'ziwei'].includes(subId)) return;
    state.baziSubTab = subId;
    if (el.baziSubTabs) {
      el.baziSubTabs.querySelectorAll('.bazi-subtab').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.bazisub === subId);
      });
    }
    if (el.baziSubCore) el.baziSubCore.classList.toggle('hidden', subId !== 'core');
    if (el.baziSubFortune) el.baziSubFortune.classList.toggle('hidden', subId !== 'fortune');
    if (el.baziSubDayun) el.baziSubDayun.classList.toggle('hidden', subId !== 'dayun');
    if (el.baziSubZiwei) el.baziSubZiwei.classList.toggle('hidden', subId !== 'ziwei');
  }

  const LETTER_REALITY_MAP = {
    marriage: ['目前单身', '暧昧 / 刚接触', '恋爱稳定中', '已在谈婚论嫁', '已婚磨合'],
    career: ['在职想跳槽', '考虑转行 / 副业', '冲晋升谈薪', '求职面试中', '有点职业倦怠']
  };

  // 去术语化翻译词典：把五行喜用翻成普通人一看就懂的日常充电方式
  const ELEMENT_RECHARGE_PLAIN = {
    木: '亲近绿植与公园、穿清爽浅绿、多出门散步',
    火: '多晒早间太阳、吃温热食物、大胆表达想法',
    土: '整理房间规律作息、把大事拆小一步步来',
    金: '断舍离清理杂物、列清待办果断做减法',
    水: '多喝温水泡脚放松、听舒缓音乐留独处空间'
  };

  function getRechargePlainText(favorableArr) {
    const list = (favorableArr || []).slice(0, 2).map((k) => ELEMENT_RECHARGE_PLAIN[k]).filter(Boolean);
    return list.length ? list.join('；') : '规律作息、多喝温水、出门晒晒太阳';
  }

  function formatSolarMonthsPlain(monthsArr, maxCount) {
    const nums = [];
    (monthsArr || []).slice(0, maxCount || 2).forEach((m) => {
      const range = m && m.solarRange ? String(m.solarRange) : '';
      const firstMonth = parseInt(range.split('.')[0], 10);
      if (!isNaN(firstMonth) && !nums.includes(firstMonth)) nums.push(firstMonth);
    });
    return nums.length ? `公历 ${nums.map((n) => `${n}月`).join('、')}` : '顺风月份';
  }

  function getPlainHexAction(tiYong) {
    const rel = tiYong ? tiYong.relation : '';
    if (rel === '用生体' || rel === '体用比和') return { badge: '🟢 顺风信号 · 放心往前推', short: '顺风可推' };
    if (rel === '体克用') return { badge: '🔵 主动可成 · 谈清条件再出手', short: '主动争取可成' };
    if (rel === '体生用') return { badge: '🟡 付出偏多 · 小步试水别梭哈', short: '量力小步试水' };
    return { badge: '🟠 先缓一拍 · 别急着硬碰硬', short: '先缓一拍观察' };
  }

  function renderPainPointCards() {
    const chart = state.currentChart;
    const rep = state.currentYearReport;
    if (!chart || !rep) return;
    const ts = rep.topicSignals || Fortune.computeTopicSignals(chart, rep);
    const bestMarSolar = formatSolarMonthsPlain(ts.marriage.bestMonths, 2);
    const bestCarSolar = formatSolarMonthsPlain(rep.bestMonths, 2);

    if (el.painBadgeMarriage) el.painBadgeMarriage.textContent = `婚运 ${ts.marriage.score} 分`;
    if (el.painDescMarriage) {
      el.painDescMarriage.textContent = `最佳推进在${bestMarSolar}，点开看能不能定下来。`;
    }
    if (el.painBadgeCareer) {
      el.painBadgeCareer.textContent = rep.isSwitchYear ? '转折升级年' : `年度 ${rep.eval.score} 分`;
    }
    if (el.painDescCareer) {
      el.painDescCareer.textContent = `最顺窗口在${bestCarSolar}，看跳槽还是稳守。`;
    }
    if (el.painBadgePair) {
      el.painBadgePair.textContent = state.currentPair
        ? `默契 ${state.currentPair.totalScore} 分`
        : '测双人默契';
    }
    if (el.painBadgeIching) {
      el.painBadgeIching.textContent = (state.currentHexagram && state.currentHexagram.hex)
        ? getPlainHexAction(state.currentHexagram.hex.tiYong).short
        : '3 秒给答案';
    }
  }

  function renderLetterRealityPills(scene) {
    if (!el.letterRealityOptions) return;
    const opts = LETTER_REALITY_MAP[scene] || [];
    el.letterRealityOptions.innerHTML = opts
      .map((item) => `<button type="button" class="reality-pill ${state.letterReality === item ? 'active' : ''}" data-lreality="${escapeHtml(item)}">${escapeHtml(item)}</button>`)
      .join('');
  }

  function switchLetterScene(sceneId) {
    if (sceneId === 'iching') {
      switchMainPage('iching');
      return;
    }
    const valid = ['marriage', 'career', 'pair'];
    const scene = valid.includes(sceneId) ? sceneId : 'marriage';
    if (state.letterScene !== scene) {
      state.letterReality = '';
    }
    state.letterScene = scene;
    state.appMode = scene === 'pair' ? 'pair' : 'single';

    if (el.letterSceneTabs) {
      el.letterSceneTabs.querySelectorAll('.bazi-subtab').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.letterScene === scene);
      });
    }

    const isStd = scene === 'marriage' || scene === 'career';
    if (el.letterStandardSetup) el.letterStandardSetup.classList.toggle('hidden', !isStd);
    if (el.letterPairWrap) el.letterPairWrap.classList.toggle('hidden', scene !== 'pair');
    if (el.pairResultRoot) el.pairResultRoot.classList.toggle('hidden', !(scene === 'pair' && state.currentPair));

    if (isStd) {
      renderLetterRealityPills(scene);
      if (el.inputLetterFocus) {
        el.inputLetterFocus.placeholder = scene === 'marriage'
          ? `补充一句你最想弄清的感情细节（选填），如：${state.targetYear}年我能不能结婚？`
          : `补充一句你的事业纠结（选填），如：${state.targetYear}年适合跳槽还是先做副业？`;
      }
    }
    if (scene === 'pair') {
      renderPersonASummary(state.currentChart);
      if (el.inputPairYear) el.inputPairYear.value = state.targetYear;
      if (state.currentPair) switchAiContext('pair');
    } else if (state.currentChart && state.aiContext === 'pair') {
      switchAiContext('single');
    }

    renderDecisionLetter();
  }

  function composeLocalDecisionLetter(scene) {
    const chart = state.currentChart;
    const rep = state.currentYearReport;
    const zw = state.currentZiWei;
    if (!chart || !rep) return null;

    const ts = rep.topicSignals || Fortune.computeTopicSignals(chart, rep);
    const name = chart.input.name || '你';
    const year = rep.year;
    const reality = state.letterReality;
    const customQ = el.inputLetterFocus ? el.inputLetterFocus.value.trim() : '';
    const favText = chart.analysis.favorable.join('、');
    const bestM = rep.bestMonths.map((m) => `${m.lunarName}（公历 ${m.solarRange}）`).join('、');
    const warnM = rep.cautionMonths.map((m) => `${m.lunarName}（公历 ${m.solarRange}）`).join('、');
    const bestMSolar = formatSolarMonthsPlain(rep.bestMonths, 2);
    const warnMSolar = formatSolarMonthsPlain(rep.cautionMonths, 2);

    if (scene === 'pair') {
      const pair = state.currentPair;
      if (!pair) {
        return {
          salutation: `${name} · 双人合盘建议`,
          evidence: [`${year} 年关系参考`],
          summary: null,
          sections: [
            {
              title: '先在上方填一下 TA 的生日',
              body: `填好 TA 的出生日期和城市后点「测测我们合不合」，这里会立刻用大白话告诉你：你们的默契分、谁更滋养谁，以及 ${year} 年最甜蜜和最容易拌嘴的月份。`
            }
          ],
          plainText: ''
        };
      }
      const tsA = pair.timing.repA.topicSignals;
      const tsB = pair.timing.repB.topicSignals;
      const bestS = pair.timing.bestShared.map((m) => `${m.lunarName}（${m.solarRange}）`).join('、');
      const warnS = pair.timing.warnShared.map((m) => `${m.lunarName}（${m.solarRange}）`).join('、');
      const bestSSolar = formatSolarMonthsPlain(pair.timing.bestShared, 2);
      const warnSSolar = formatSolarMonthsPlain(pair.timing.warnShared, 2);
      const pairTitle = `${pair.chartA.input.name} × ${pair.chartB.input.name} · ${pair.scene.name}建议`;
      const pairEv = [`默契 ${pair.totalScore} 分`, `${pair.year} 年`];
      const bothHigh = tsA && tsB && tsA.marriage.score >= 68 && tsB.marriage.score >= 68;
      const examplePair = pair.complement.aToB >= pair.complement.bToA
        ? `像两个人一起自驾游：${pair.chartA.input.name}擅长稳住大方向，${pair.chartB.input.name}擅长把日常过得热乎——别试图改造对方，把各自擅长的那一半坦荡分工最舒服。`
        : `像两个人一起旅行：${pair.chartB.input.name}自带稳住节奏的安全感，能帮${pair.chartA.input.name}少掉很多内耗——彼此多给正向反馈，感情会越处越顺。`;
      const actionPair = '挑一件最近卡住的小事（比如花钱、假期或沟通方式），用“我希望……”代替“你怎么总是……”，温和聊透一次。';
      const s1 = `你们在【${pair.scene.name}】里的综合默契度为 **${pair.totalScore} 分（${pair.levelTitle}）**。${pair.levelSubtitle}`;
      const s2 = `${pair.complement.summary} ${pair.roles.aRoleText} ${pair.roles.bRoleText} **打个比方**：${examplePair}`;
      const s3 = `${pair.year} 年你们最适合推进大事（见家长、领证、旅行或签合作）的**最顺月份**在【${bestS}】；最容易因为小事拌嘴的**防吵月份**在【${warnS}】。${pair.scene.id === 'love' && tsA && tsB ? `（同年婚运：${pair.chartA.input.name} ${tsA.marriage.score} 分 vs ${pair.chartB.input.name} ${tsB.marriage.score} 分，${bothHigh ? '两人刚好在同一条起跑线上，顺势推进很省力' : '一人偏快、一人偏稳，先对齐现实期待再定日期最稳'}。）` : ''}`;
      const s4 = `好的关系是互相照亮，而不是互相消耗。**今天就能做的一件小事**：${actionPair}`;
      const sections = [
        { title: '一、给你们的定心结论', body: s1 },
        { title: '二、相处化学反应（生活例子）', body: s2 },
        { title: `三、${pair.year} 年顺风月份与防吵提醒`, body: s3 },
        { title: '四、今天就能做的 1 件小事', body: s4 }
      ];
      return {
        salutation: pairTitle,
        evidence: pairEv,
        summary: {
          headline: `你们的默契度是 **${pair.totalScore} 分**（${pair.levelTitle.split('·')[0].trim()}）——${pair.levelSubtitle}`,
          kpis: [
            { label: '综合默契分', value: `${pair.totalScore} 分` },
            { label: `${pair.year} 最同频月份`, value: bestSSolar },
            { label: '容易拌嘴月份', value: `${warnSSolar}（多体谅）`, warn: true }
          ],
          example: examplePair,
          actionToday: actionPair
        },
        sections,
        plainText: `${pairTitle}\n\n${sections.map((s) => `【${s.title}】\n${s.body.replace(/\*\*/g, '')}`).join('\n\n')}`
      };
    }

    if (scene === 'iching') {
      const bundle = state.currentHexagram;
      if (!bundle || !bundle.hex) {
        return {
          salutation: `${name} · 解卦建议`,
          evidence: ['易经 64 卦'],
          summary: null,
          sections: [
            {
              title: '先在上方静心起一卦',
              body: '写下你此刻拿不准的一件事，点「静心起一卦」，立刻用大白话告诉你眼下该进还是该缓。'
            }
          ],
          plainText: ''
        };
      }
      const h = bundle.hex;
      const act = getPlainHexAction(h.tiYong);
      const sal = `给你的一封解卦建议${h.question ? ` · 「${h.question.slice(0, 14)}${h.question.length > 14 ? '…' : ''}」` : ''}`;
      const ev = [act.short, `${h.ben.name} → ${h.bian.name}`];
      const actionHex = '把这件事拆成“最小试水动作”（比如先约一次 20 分钟沟通、或先低成本试一周），用真实反馈代替反复内耗。';
      const s1 = `关于你所问的${h.question ? `「${h.question}」` : '这件事'}，结论很明确：**${act.short}**。${h.ben.plainMeaning}`;
      const s2 = `**打个生活里的比方**：${h.ben.vividExample} 往后事情的发展趋势会走向「${h.bian.headline}」——${h.bian.plainMeaning}（${h.bian.vividExample}）`;
      const s3 = `如果要在 ${year} 年做重要拍板或签约，优先挑你的顺风月份【${bestMSolar}】出手最省力；遇到低谷波动月【${warnMSolar}】则先小步试水、不急着一次押满。`;
      const s4 = `${h.ben.daoQuote} **现在就能做的一件小事**：${actionHex}`;
      const sections = [
        { title: '一、先给你的定心结论', body: s1 },
        { title: '二、翻译成生活里的画面', body: s2 },
        { title: '三、进退节奏与出手时间', body: s3 },
        { title: '四、稳心提醒 & 最小行动步', body: s4 }
      ];
      return {
        salutation: sal,
        evidence: ev,
        summary: {
          headline: `结论：**${act.short}** — ${h.ben.plainMeaning}`,
          kpis: [
            { label: '眼下动作建议', value: act.short },
            { label: '后续趋势走向', value: h.bian.headline.split('·')[0].trim() },
            { label: `${year} 顺风出手月`, value: bestMSolar }
          ],
          example: h.ben.vividExample,
          actionToday: actionHex
        },
        sections,
        plainText: `${sal}\n\n${sections.map((s) => `【${s.title}】\n${s.body.replace(/\*\*/g, '')}`).join('\n\n')}`
      };
    }

    if (scene === 'career') {
      const zwCar = zw && zw.cards && zw.cards[2] ? zw.cards[2].body.replace(/\*\*/g, '') : '';
      const yiMaM = ts.career.yiMaMonths.join('、') || bestM;
      const guiRenM = ts.noble.guiRenMonths.join('、') || bestM;
      const sal = `${year} 年事业与跳槽建议${reality ? ` · ${reality}` : ''}`;
      const headlineCar = rep.isSwitchYear
        ? `**${year} 年是你换跑道、做升级的转折年**——想变动很正常，但别情绪裸辞，**骑驴找马、卡准顺风月切入最稳。**`
        : `**${year} 年适合把拿手本事做成高议价招牌**——不用盲目折腾，挑准 2 个顺风月集中谈薪、推代表作，回报最高。`;
      const exampleCar = rep.isSwitchYear
        ? '像高速路上准备换道：先打转向灯看清后视镜（更新简历、聊内推、副业先跑通第一单），路况清楚了一脚油门切过去，既潇洒又零风险。'
        : '像冲浪高手不会全程瞎划水，而是在浪头起来的那两三个月集中面试、谈薪、拿大结果，其他月份安静磨刀攒口碑。';
      const actionCar = '打开手机备忘录，写下你过去一年最拿得出手的 3 件真实成果（带具体数字），这就是你下次谈薪或跳槽最硬的底牌。';
      const s1 = rep.isSwitchYear
        ? `先给你一句定心话：**${year} 年正值你十年大节奏的切换转折年，心里想换环境、想升级赛道完全正常！** 适合顺势布局，但切忌一时上头裸辞，骑驴找马最稳妥。`
        : `先给你一句定心话：**${year} 年你的年度节奏偏务实积累（${rep.eval.score} 分），核心是「${rep.theme.headline}」。** ${reality ? `结合你目前处于「${reality}」，` : ''}抓准顺风月集中发力，少做无谓内耗。`;
      const s2 = `${chart.insights.career} ${zwCar} **生活里的例子**：${exampleCar}${customQ ? `（针对你关心的「${customQ}」，点「✨ DeepSeek 深度写信」可以一对一展开细聊。）` : ''}`;
      const s3 = `**最适合面试 / 谈薪 / 签约的顺风月**：【${bestM}】；变动活跃月：【${yiMaM}】；贵人相助月：【${guiRenM}】。**切忌冲动裸辞或大额盲投的稳守月**：【${warnM}】——守住现金流就是赢。`;
      const s4 = `你的专属日常充电法：${getRechargePlainText(chart.analysis.favorable)}。**今天就能做的一件小事**：${actionCar}`;
      const sections = [
        { title: '一、先给你的定心结论', body: s1 },
        { title: '二、为什么这样选（生活例子）', body: s2 },
        { title: `三、${year} 年最佳发力月与稳守月`, body: s3 },
        { title: '四、稳心提醒 & 今天就能做的小事', body: s4 }
      ];
      return {
        salutation: sal,
        evidence: [`${year} 年`, rep.isSwitchYear ? '转折升级年' : `节奏 ${rep.eval.score} 分`],
        summary: {
          headline: headlineCar,
          kpis: [
            { label: `${year} 事业节奏`, value: rep.isSwitchYear ? '转折升级 · 骑驴找马' : `务实上升（${rep.eval.score}分）` },
            { label: '最佳面试 / 涨薪月', value: bestMSolar },
            { label: '忌冲动裸辞月', value: `${warnMSolar}（先稳住）`, warn: true }
          ],
          example: exampleCar,
          actionToday: actionCar
        },
        sections,
        plainText: `${sal}\n\n${sections.map((s) => `【${s.title}】\n${s.body.replace(/\*\*/g, '')}`).join('\n\n')}`
      };
    }

    // 默认 scene === 'marriage'
    const zwLove = zw && zw.cards && zw.cards[1] ? zw.cards[1].body.replace(/\*\*/g, '') : '';
    const bestMar = ts.marriage.bestMonths.map((m) => `${m.lunarName}（公历 ${m.solarRange}）`).join('、');
    const warnMar = ts.marriage.cautionMonths.map((m) => `${m.lunarName}（公历 ${m.solarRange}）`).join('、');
    const bestMarSolar = formatSolarMonthsPlain(ts.marriage.bestMonths, 2);
    const warnMarSolar = formatSolarMonthsPlain(ts.marriage.cautionMonths, 2);
    const sal = `${year} 年感情与婚期建议${reality ? ` · ${reality}` : ''}`;
    const shortVerdict = ts.marriage.score >= 76
      ? `**${year} 年感情推进机会很强（${ts.marriage.score} 分）**——有伴侣的非常适合顺势定下来，单身的也容易遇见务实靠谱的人。`
      : ts.marriage.score >= 68
        ? `**${year} 年有明确推进窗口（${ts.marriage.score} 分），但重在提前聊透现实细节**——先把沟通理顺，再挑顺风月推进最稳。`
        : `**${year} 年偏沉淀与筛选（${ts.marriage.score} 分）**——适合慢慢了解、舒服相处，不必为了赶年份仓促做决定。`;
    const exampleMar = ts.marriage.blockers.length > 0
      ? '就像两个本来很合适的人一起装修新家：大方向没错，但容易在预算、细节、谁先让步上突然上火。提前心平气和把底线摊开聊，比冷战猜心思管用十倍！'
      : '就像一路绿灯的顺风期：有伴侣的适合把见家长、拍婚纱照或领证放进高光月份；单身的别总宅家里刷手机，多去兴趣局或朋友小聚，更容易遇到聊得来的靠谱人。';
    const actionMar = '把你在一段长期关系里最看重的 3 条硬标准（比如情绪稳定、消费观合拍、遇事不冷战）清晰写下来，心里有尺就不慌。';
    const s1 = `${shortVerdict}${reality ? ` 结合你当下正处于「${reality}」，` : ''}核心不是赶时间，而是卡准高光窗口、把彼此期待温柔聊透。`;
    const s2 = `感情底色提示：${zwLove || '重长期踏实与情绪稳定。'} **举个生活里的例子**：${exampleMar}${customQ ? `（针对你特别想问的「${customQ}」，点「✨ DeepSeek 深度写信」就能一对一展开细聊。）` : ''}`;
    const s3 = `**${year} 年最适合告白 / 见家长 / 领证的顺风窗口**：【${bestMar}】；**最容易嘴硬翻旧账、务必先冷静 10 分钟的防吵避坑月**：【${warnMar}】。`;
    const s4 = `在亲密关系里，最迷人的力量不是赢了争吵，而是既清楚底线、又愿意温和表达需要。**今天就能做的一件小事**：${actionMar}`;
    const sections = [
      { title: '一、先给你的定心结论', body: s1 },
      { title: '二、为什么会这样（生活例子）', body: s2 },
      { title: `三、${year} 年推进窗口与防吵月`, body: s3 },
      { title: '四、稳心提醒 & 今天就能做的小事', body: s4 }
    ];
    return {
      salutation: sal,
      evidence: [`${year} 年`, `婚运 ${ts.marriage.score} 分`],
      summary: {
        headline: shortVerdict,
        kpis: [
          { label: `${year} 婚运参考`, value: `${ts.marriage.score} 分` },
          { label: '最佳推进 / 领证月', value: bestMarSolar },
          { label: '容易拌嘴避坑月', value: `${warnMarSolar}（先冷静）`, warn: true }
        ],
        example: exampleMar,
        actionToday: actionMar
      },
      sections,
      plainText: `${sal}\n\n${sections.map((s) => `【${s.title}】\n${s.body.replace(/\*\*/g, '')}`).join('\n\n')}`
    };
  }

  function renderLetterCardHtml(data) {
    const sectionsHtml = data.sections
      .map(
        (sec) => `
        <div class="letter-section">
          <h4 class="letter-sec-title">${escapeHtml(sec.title)}</h4>
          <div class="letter-sec-text">${formatMarkdownLite(sec.body)}</div>
        </div>`
      )
      .join('');

    if (!data.summary) {
      return sectionsHtml;
    }

    const s = data.summary;
    return `
      <div class="letter-hero-verdict">${formatMarkdownLite(s.headline)}</div>
      <div class="letter-kpi-grid">
        ${s.kpis
          .map(
            (k) => `
            <div class="letter-kpi-card ${k.warn ? 'is-warn' : ''}">
              <span>${escapeHtml(k.label)}</span>
              <strong>${escapeHtml(k.value)}</strong>
            </div>`
          )
          .join('')}
      </div>
      <div class="letter-quick-notes">
        <div class="letter-quick-note"><strong>💡 打个生活比方：</strong>${escapeHtml(s.example)}</div>
        <div class="letter-quick-note"><strong>✅ 今天就能做的一件小事：</strong>${escapeHtml(s.actionToday)}</div>
      </div>
      <details class="pro-fold-box">
        <summary>📄 展开看完整四段详析 ▾</summary>
        <div class="pro-fold-inner">${sectionsHtml}</div>
      </details>
    `;
  }

  function renderDecisionLetter() {
    if (!el.letterBody || !state.currentChart) return;
    const data = composeLocalDecisionLetter(state.letterScene || 'marriage');
    if (!data) return;
    state.letterPlainText = data.plainText || '';
    if (el.letterSalutation) el.letterSalutation.textContent = data.salutation;
    if (el.letterEvidenceStrip) {
      el.letterEvidenceStrip.innerHTML = data.evidence
        .map((p) => `<span class="letter-ev-pill">${escapeHtml(p)}</span>`)
        .join('');
    }
    if (el.letterSourceBadge) {
      el.letterSourceBadge.textContent = '☀ 基础解读';
      el.letterSourceBadge.classList.remove('is-llm');
    }
    el.letterBody.innerHTML = renderLetterCardHtml(data);
  }

  function renderIchingDecisionLetter() {
    if (!el.ichingLetterCard || !el.ichingLetterBody) return;
    const hasHex = Boolean(state.currentHexagram && state.currentHexagram.hex);
    if (!hasHex || !state.currentChart || !state.currentYearReport) {
      el.ichingLetterCard.classList.add('hidden');
      state.ichingLetterPlainText = '';
      return;
    }
    const data = composeLocalDecisionLetter('iching');
    if (!data) {
      el.ichingLetterCard.classList.add('hidden');
      return;
    }
    el.ichingLetterCard.classList.remove('hidden');
    state.ichingLetterPlainText = data.plainText || '';
    if (el.ichingLetterSalutation) el.ichingLetterSalutation.textContent = data.salutation;
    if (el.ichingLetterEvidenceStrip) {
      el.ichingLetterEvidenceStrip.innerHTML = data.evidence
        .map((p) => `<span class="letter-ev-pill">${escapeHtml(p)}</span>`)
        .join('');
    }
    if (el.ichingLetterSourceBadge) {
      el.ichingLetterSourceBadge.textContent = '☀ 基础解读';
      el.ichingLetterSourceBadge.classList.remove('is-llm');
    }
    el.ichingLetterBody.innerHTML = renderLetterCardHtml(data);
  }

  async function upgradeDecisionLetterWithAI(forcedScene) {
    if (!state.currentChart || !state.currentYearReport || state.isStreamingLetter) return;
    const scene = (typeof forcedScene === 'string' && forcedScene) ? forcedScene : (state.letterScene || 'marriage');
    const isIching = scene === 'iching';
    if (scene === 'pair' && !state.currentPair) {
      showToast('请先在上方填写乙方生辰并生成双人合盘，再由 DeepSeek 精写决策信');
      return;
    }
    if (isIching && !(state.currentHexagram && state.currentHexagram.hex)) {
      showToast('请先在上方静心起一卦，再由 DeepSeek 精写命卦合参决策信');
      return;
    }

    const cfg = loadAiConfig();
    const hasCustomKey = Boolean(cfg.apiKey && cfg.baseUrl && cfg.model);
    const useHostedServer = !hasCustomKey && state.hostedAi.enabled;
    if (!hasCustomKey && !useHostedServer) {
      openAiDrawer(scene === 'pair' ? 'pair' : 'single');
      if (el.apiConfigDrawer) el.apiConfigDrawer.classList.remove('hidden');
      showToast('请先在右侧填入你的 DeepSeek Key（或在云端版输入邀请码）即可深度精写这封信 ✨');
      return;
    }
    if (useHostedServer && state.hostedAi.needCode) {
      const code = el.inputAccessCode ? el.inputAccessCode.value.trim() : '';
      if (!code) {
        const entered = window.prompt('请输入好友测试邀请码（如站长提供的口令）以启用云端 DeepSeek 深度精写：', '');
        if (!entered || !entered.trim()) {
          showToast('未输入邀请码，已保留本地四维决策信');
          return;
        }
        if (el.inputAccessCode) el.inputAccessCode.value = entered.trim();
        try { localStorage.setItem(STORAGE_ACCESS_CODE_KEY, entered.trim()); } catch (e) {}
      }
    }

    const activeModel = hasCustomKey ? cfg.model.trim() : (state.hostedAi.defaultModel || 'deepseek-chat');
    const customQ = isIching
      ? ((state.currentHexagram && state.currentHexagram.hex && state.currentHexagram.hex.question) || '')
      : (el.inputLetterFocus ? el.inputLetterFocus.value.trim() : '');
    const sceneLabelMap = { marriage: '感情与婚期决策', career: '事业跳槽与财务规划', pair: '双人关系与合盘决策', iching: '眼前二选一与命卦合参' };
    const topicCtx = {
      topicId: scene === 'career' ? 'career' : scene === 'marriage' ? 'marriage' : 'general',
      topicLabel: sceneLabelMap[scene] || '个人核心决策',
      realityStatus: isIching ? '' : (state.letterReality || '')
    };
    const isPair = scene === 'pair';
    const systemPrompt = isPair
      ? Synastry.buildPairSystemPrompt(state.currentPair, topicCtx, state.currentHexagram)
      : Fortune.buildSystemPrompt(state.currentChart, state.currentYearReport, topicCtx, state.currentHexagram, state.currentZiWei);

    const userPrompt = [
      `请以“致 ${state.currentChart.input.name} 的《${state.targetYear}年${sceneLabelMap[scene]}专属决策信》”的形式，给我写一封温暖清醒、不端架子、一看就懂的长信（约 800–1200 字）。`,
      !isIching && state.letterReality ? `我目前的真实处境是：【${state.letterReality}】。` : '',
      customQ ? `我此刻最想弄清的具体问题是：【${customQ}】。` : '',
      `请严格按四段结构输出：`,
      `1. **一、先给你的定心结论**（直给判断，不和稀泥）`,
      `2. **二、为什么会这样（附 2 个极其鲜明的日常生活例子）**（结合八字/紫微/卦象或合盘数据翻译成大白话）`,
      `3. **三、精确到公历月份的时间窗**（明确点出顺风推进月与务必稳守的避坑月）`,
      `4. **四、道家稳心心法 & 今天就能做的 1 件具体小事**`
    ].filter(Boolean).join('\n');

    const targetBody = isIching ? el.ichingLetterBody : el.letterBody;
    const targetBadge = isIching ? el.ichingLetterSourceBadge : el.letterSourceBadge;
    const targetSal = isIching ? el.ichingLetterSalutation : el.letterSalutation;
    if (isIching && el.ichingLetterCard) el.ichingLetterCard.classList.remove('hidden');

    state.isStreamingLetter = true;
    if (el.btnUpgradeLetterAI) el.btnUpgradeLetterAI.disabled = true;
    if (el.btnGenLetterDeepSeek) el.btnGenLetterDeepSeek.disabled = true;
    if (el.btnUpgradeIchingLetterAI) el.btnUpgradeIchingLetterAI.disabled = true;
    if (targetBadge) {
      targetBadge.textContent = `✨ ${activeModel} 正在为你亲笔撰写决策信…`;
      targetBadge.classList.add('is-llm');
    }
    targetBody.innerHTML = `<div class="letter-ai-stream">正在结合你的真太阳时星图、紫微宫位${isIching ? '与当下 64 卦象' : '与流月数据'}为你逐字撰写，请稍候…</div>`;

    const controller = new AbortController();
    let accContent = '';
    let accReasoning = '';
    try {
      const payload = {
        model: activeModel,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        stream: true
      };
      if (!activeModel.toLowerCase().includes('reasoner')) payload.temperature = 0.7;

      let rafPending = false;
      const paintStream = () => {
        const reasonHtml = accReasoning
          ? `<details class="letter-reasoning"><summary>🧠 查看 ${escapeHtml(activeModel)} 推演思考过程</summary><div>${formatMarkdownLite(accReasoning)}</div></details>`
          : '';
        targetBody.innerHTML = `${reasonHtml}<div class="letter-ai-stream">${formatMarkdownLite(accContent || '正在落笔…')}</div>`;
      };

      await callLLMStream(cfg, payload, controller.signal, (cDelta, rDelta) => {
        if (rDelta) accReasoning += rDelta;
        if (cDelta) accContent += cDelta;
        if (!rafPending) {
          rafPending = true;
          requestAnimationFrame(() => {
            rafPending = false;
            paintStream();
          });
        }
      }, useHostedServer);

      paintStream();
      const finalPlain = `${targetSal ? targetSal.textContent : ''}\n\n${accContent}`;
      if (isIching) state.ichingLetterPlainText = finalPlain;
      else state.letterPlainText = finalPlain;
      if (targetBadge) {
        targetBadge.textContent = `✨ 已由 ${activeModel} 深度精写完成`;
      }
      showToast('《专属决策信》已由 DeepSeek 精写完成 ✉');
    } catch (err) {
      showToast(`精写未完成（${err.message || '请检查邀请码或网络'}），已为你保留本地决策信`);
      if (isIching) renderIchingDecisionLetter();
      else renderDecisionLetter();
    } finally {
      state.isStreamingLetter = false;
      if (el.btnUpgradeLetterAI) el.btnUpgradeLetterAI.disabled = false;
      if (el.btnGenLetterDeepSeek) el.btnGenLetterDeepSeek.disabled = false;
      if (el.btnUpgradeIchingLetterAI) el.btnUpgradeIchingLetterAI.disabled = false;
    }
  }

  function updateVisibilityStates() {
    const hasSingle = Boolean(state.currentChart && state.currentYearReport);
    const hasPair = Boolean(state.currentPair);
    const showWorkspace = hasSingle && !state.isEditingIntake;

    if (el.intakeStage) el.intakeStage.classList.toggle('hidden', showWorkspace);
    if (el.workspaceStage) el.workspaceStage.classList.toggle('hidden', !showWorkspace);
    if (el.btnCancelEdit) el.btnCancelEdit.classList.toggle('hidden', !hasSingle);
    if (el.btnMobileEditProfile) el.btnMobileEditProfile.classList.toggle('hidden', !showWorkspace);

    if (!hasSingle) {
      el.boundaryBanner.classList.add('hidden');
      closeAiDrawer();
    }

    if (el.pairEmptyState) el.pairEmptyState.classList.toggle('hidden', hasPair);
    if (el.pairResultRoot) el.pairResultRoot.classList.toggle('hidden', !(hasPair && state.letterScene === 'pair'));

    if (el.aiFab) el.aiFab.classList.toggle('hidden', !showWorkspace);
    if (el.aiFabBadge) {
      el.aiFabBadge.classList.toggle('hidden', !(state.currentHexagram && state.currentHexagram.hex));
    }
  }

  function playRitualReveal(subText, onDone) {
    if (!el.ritualOverlay) {
      if (onDone) onDone();
      return;
    }
    if (el.ritualSubtext && subText) {
      el.ritualSubtext.textContent = subText;
    }
    el.ritualOverlay.classList.remove('hidden');
    setTimeout(() => {
      el.ritualOverlay.classList.add('hidden');
      if (onDone) onDone();
    }, 480);
  }

  function resetSingleForm() {
    el.inputName.value = '';
    el.inputYear.value = '';
    el.inputMonth.value = '';
    el.inputDay.value = '';
    el.inputLeap.checked = false;
    el.inputHour.value = '';
    el.inputMinute.value = '';
    el.inputCity.value = '';
    el.inputLon.value = '';
    state.overrideHourBranch = null;
    state.currentChart = null;
    state.currentYearReport = null;
    state.currentPair = null;
    state.chatHistory = [];
    state.hasAskedOnce = false;
    state.realityStatus = '';
    state.selectedDetailDay = null;
    state.selectedAlmanacDateKey = '';
    state.currentHexagram = null;
    state.currentZiWei = null;
    state.selectedZiWeiBranch = null;
    state.isEditingIntake = true;
    if (el.ichingResultBox) el.ichingResultBox.classList.add('hidden');
    if (el.ichingLetterCard) el.ichingLetterCard.classList.add('hidden');
    if (el.btnClearHex) el.btnClearHex.classList.add('hidden');
    if (el.sharedViewBanner) el.sharedViewBanner.classList.add('hidden');
    updateAttachedHexUI();
    renderFrontDaoCard(null);
    updateLeapControl();
    updateBirthSummaryUI('A');
    renderPersonASummary(null);
    updateVisibilityStates();
    showToast('已清空，可以重新填写出生信息');
  }

  function resetPairFormB() {
    el.inputBName.value = '';
    el.inputBYear.value = '';
    el.inputBMonth.value = '';
    el.inputBDay.value = '';
    el.inputBLeap.checked = false;
    el.inputBHour.value = '';
    el.inputBMinute.value = '';
    el.inputBCity.value = '';
    el.inputBLon.value = '';
    state.currentPair = null;
    updateLeapControlB();
    updateBirthSummaryUI('B');
    updateVisibilityStates();
    showToast('已清空对方信息');
  }

  function runCalculation(keepOverride) {
    if (!keepOverride) {
      state.overrideHourBranch = null;
    }
    const input = readFormInput();
    const errMsg = validateBirthFields(input, '');
    if (errMsg) {
      showToast(errMsg);
      return false;
    }
    state.targetYear = Number(el.inputTargetYear.value) || 2027;

    try {
      const chart = Bazi.calculateChart(input);
      const yearReport = Fortune.analyzeYear(chart, state.targetYear);
      state.currentChart = chart;
      state.currentYearReport = yearReport;
      state.isEditingIntake = false;
      renderProfileSummaryBar(chart, yearReport);
      renderAll(chart, yearReport);
      renderPersonASummary(chart);
      if (state.currentPair) {
        runPairCalculation(true);
      }
      updateVisibilityStates();
      return true;
    } catch (err) {
      showToast('日期或参数有误：' + err.message);
      return false;
    }
  }

  function renderProfileSummaryBar(chart, yearReport) {
    if (!el.summaryName || !chart) return;
    const sexPlain = chart.input.gender === 'male' ? '男生' : '女生';
    el.summaryName.textContent = `${chart.input.name} · ${sexPlain}`;
    el.summaryPillars.textContent = chart.fourPillarsText;
    el.summaryMeta.textContent = `农历 ${chart.lunarText} · 重点看 ${yearReport.year} 年`;
  }

  function renderAll(chart, yearReport) {
    renderFrontDaoCard(chart);
    // 若用户排盘前已先起过一卦，自动将其升级为「八字 × 易经」命卦合参
    if (state.currentHexagram && state.currentHexagram.hex && IChing) {
      const upgraded = IChing.combineWithBazi(chart, yearReport, state.currentHexagram.hex);
      state.currentHexagram = Object.assign({ hex: state.currentHexagram.hex }, upgraded);
      renderIChingResult();
    }
    renderBoundaryBanner(chart);
    renderFourPillars(chart);
    renderDetailChart(chart, yearReport);
    renderTopicRadar(chart, yearReport);
    renderElementsAndRelations(chart);
    renderInsights(chart);
    renderDayun(chart, yearReport);
    renderFortune(chart, yearReport);
    renderAlmanacSection(chart, yearReport);
    renderZiWeiSection(chart);
    renderPainPointCards();
    renderDecisionLetter();
    renderIchingDecisionLetter();
    renderAIPrompt(chart, yearReport);
  }

  // ---------------- 紫微斗数 12 宫回字盘面 + 三方四正联动 + 白话解读 ----------------
  function renderZiWeiSection(chart) {
    if (!el.ziweiBoard || !ZiWei || !chart) return;
    const zw = ZiWei.calculateZiWei(chart);
    state.currentZiWei = zw;
    if (state.selectedZiWeiBranch === null || state.selectedZiWeiBranch === undefined) {
      state.selectedZiWeiBranch = zw.mingIdx;
    }

    el.ziweiHeadline.textContent = `${chart.input.name} · 紫微斗数十二宫（${zw.ju.name} · 命宫${zw.mingStarsLabel}）`;
    el.ziweiMetaBadges.innerHTML = `
      <span class="meta-badge">五行局：<strong>${zw.ju.name}</strong></span>
      <span class="meta-badge">命宫：<strong>${zw.mingPalace.gzText}</strong></span>
      <span class="meta-badge">身宫：<strong>${zw.shenPalace.name}</strong></span>
      <span class="meta-badge">大限：<strong>${zw.forward ? '顺行' : '逆行'}</strong></span>
    `;

    // 4x4 经典回字方位网格映射（branch 0子..11亥）
    const gridPos = {
      5: [1, 1], 6: [1, 2], 7: [1, 3], 8: [1, 4],
      4: [2, 1],                       9: [2, 4],
      3: [3, 1],                       10: [3, 4],
      2: [4, 1], 1: [4, 2], 0: [4, 3], 11: [4, 4]
    };

    const selDetail = zw.getPalaceDetail(state.selectedZiWeiBranch);
    const sanFangSet = new Set(selDetail ? selDetail.sanFang : []);

    const cellsHtml = zw.palaces
      .map((pal) => {
        const [r, c] = gridPos[pal.branch];
        const cls = ['zw-cell'];
        if (pal.isMing) cls.push('is-ming');
        if (pal.branch === state.selectedZiWeiBranch) cls.push('is-selected');
        else if (sanFangSet.has(pal.branch)) cls.push('is-sanfang');

        const majorsHtml = pal.majorStars.length
          ? pal.majorStars
              .map((s) => `<span class="zw-major-star">${s.name}${s.sihua ? `<span class="zw-sihua-tag">${s.sihua}</span>` : ''}</span>`)
              .join('')
          : '<span class="zw-aux-row" style="opacity:.65;">空宫(借对宫)</span>';

        const auxHtml = pal.auxStars.length
          ? `<div class="zw-aux-row">${pal.auxStars.map((s) => `<span>${s.name}${s.sihua ? `(${s.sihua})` : ''}</span>`).join('')}</div>`
          : '';

        return `
          <button type="button" class="${cls.join(' ')}" style="grid-row:${r};grid-column:${c};" data-zw-branch="${pal.branch}">
            <div class="zw-stars-top">
              <div class="zw-major-row">${majorsHtml}</div>
              ${auxHtml}
            </div>
            <div class="zw-cell-foot">
              <div>
                <span class="zw-palace-name">${pal.name}</span>
                ${pal.isShen ? '<span class="zw-shen-tag">身宫</span>' : ''}
              </div>
              <div class="zw-gz-dx">
                <div>${pal.gzText}</div>
                <div>${pal.daxianRange}</div>
              </div>
            </div>
          </button>`;
      })
      .join('');

    const hubHtml = `
      <div class="zw-center-hub">
        <h4>${zw.ju.name} · ${zw.mingArchetype}</h4>
        <p>${chart.input.name}（${chart.genderLabel}）<br/>农历 ${chart.lunarText}<br/>真太阳时：${chart.tstInfo.tstTimeOnly}</p>
        <div class="zw-center-pills">
          <span>命主主星：${zw.mingStarsLabel}</span>
          <span>夫妻宫：${zw.loveStarsLabel}</span>
        </div>
        <p style="font-size:11.5px;color:var(--ink-muted);">点击任意宫位，高亮其「三方四正」并查看白话解读</p>
      </div>
    `;

    el.ziweiBoard.innerHTML = cellsHtml + hubHtml;

    if (selDetail) {
      const sfNames = selDetail.sanFang.slice(1).map((b) => zw.palaces[b].name).join('、');
      el.ziweiSelectedDetail.innerHTML = `
        <strong>✦ 当前选中【${selDetail.palace.name}（${selDetail.palace.gzText} · 大限 ${selDetail.palace.daxianRange}）】— ${selDetail.starsLabel}（${selDetail.archetype}）</strong><br/>
        ${selDetail.plain} <strong>鲜明例子：</strong>${selDetail.example}<br/>
        <span style="font-size:12px;color:var(--ink-muted);">已为你高亮该宫的「三方四正」联动宫位：${sfNames}（浅蓝底色）。</span>
      `;
    }

    el.ziweiSihuaStrip.innerHTML = zw.sihuaLocations
      .map((s) => `<div class="sihua-pill-card"><strong>${s.star}${s.type} → ${s.palaceName}</strong><span>${s.meaning}</span></div>`)
      .join('');

    el.ziweiCardsGrid.innerHTML = zw.cards
      .map((card) => `
        <div class="insight-tile">
          <h4><span>✦</span>${card.title} <small style="margin-left:auto;font-weight:700;color:var(--ink-muted);">${card.tag}</small></h4>
          <p>${card.body.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</p>
        </div>`)
      .join('');
  }

  // ---------------- 首屏前置：今日道家心法 · 顺时养气（未排盘显示公共节气心法，排盘后自动升级为个人专属） ----------------
  function renderFrontDaoCard(chart) {
    if (!el.daoFrontBody) return;
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    const d = now.getDate();

    if (chart) {
      const today = Fortune.analyzeDay(chart, y, m, d);
      const weekday = ['日', '一', '二', '三', '四', '五', '六'][now.getDay()];
      const bigVerdict = today.score >= 76
        ? '今天顺风，放手推进重要事'
        : today.score >= 62
          ? '今天节奏平稳，踏实把手头事做好'
          : '今天适合慢半拍，先把情绪照顾好';
      if (el.daoFrontKicker) el.daoFrontKicker.textContent = `${m}月${d}日 星期${weekday} · 专属日签`;
      el.daoFrontTitle.textContent = `${chart.input.name}，今天这么过最顺`;
      el.daoFrontMeta.innerHTML = '';
      el.daoFrontBody.innerHTML = `
        <div class="daily-hero-v2">
          <div class="daily-headline-box">
            <div class="daily-headline-top">
              <span class="daily-stage-pill">${escapeHtml(today.stage || '顺势期')}</span>
              <span class="daily-score-chip">${today.score} 分</span>
            </div>
            <div class="daily-big-verdict">${bigVerdict}</div>
            <div class="daily-soft-quote">${escapeHtml(today.daoQuote)}</div>
          </div>
          <div class="daily-action-trio">
            <div class="daily-mini-tile is-blue">
              <span>✅ 今天适合</span>
              <strong>${escapeHtml((today.suitable && today.suitable[0]) || '推进一件重要小事')}</strong>
            </div>
            <div class="daily-mini-tile is-warn">
              <span>🛡 今天避坑</span>
              <strong>${escapeHtml((today.avoid && today.avoid[0]) || '别在情绪上头时急着做决定')}</strong>
            </div>
            <div class="daily-mini-tile">
              <span>🔋 专属充电</span>
              <strong>${escapeHtml(getRechargePlainText(chart.analysis.favorable))}</strong>
            </div>
          </div>
          <div class="daily-card-links">
            <button type="button" class="btn btn-sun-outline btn-sm" id="btnFrontExportPoster">🖼 生成今日海报</button>
            <button type="button" class="btn btn-soft btn-sm" id="btnFrontToAlmanac">📅 挑本月好日子</button>
          </div>
        </div>
      `;
      return;
    }

    // 尚未填写生辰：按今日真实公历/农历/日干支渲染通用道家顺时心法
    const lunar = Cal.solarToLunar(y, m, d);
    const dayIdx = Cal.getDayGanZhiIndex(y, m, d);
    const dayGZText = Cal.STEMS[dayIdx % 10] + Cal.BRANCHES[dayIdx % 12];
    const weekday = ['日', '一', '二', '三', '四', '五', '六'][now.getDay()];
    const publicWisdom = [
      {
        quote: '《道德经》：“躁胜寒，静胜热，清静为天下正。”',
        plain: '越是心里着急、外界催促的时候，越要主动慢半拍。比如遇到让人心烦的消息，先深呼吸 5 秒再回复，往往能避免一整天的内耗。',
        practice: '🌿 今日 1 分钟顺时养气：放下手头杂事，用鼻子慢吸气 4 秒、呼气 6 秒重复 5 次，把紧绷的肩膀松下来。'
      },
      {
        quote: '《道德经》：“上善若水，水善利万物而不争。”',
        plain: '遇到卡住的事不用硬碰硬，像水流绕过石头那样换个沟通方式或退半步，局面反而自己就松动了。',
        practice: '💧 今日 1 分钟顺时养气：喝一杯温热白水，今晚睡前温水泡脚 10 分钟，把白天的思虑放回身体里。'
      },
      {
        quote: '《道德经》：“合抱之木，生于毫末；九层之台，起于累土。”',
        plain: '不必一次想清未来五年的所有答案，把今天最关键的一件小事稳稳做完，好运都是这样一点点攒出来的。',
        practice: '☀ 今日 1 分钟顺时养气：整理一下眼前桌面，把今天只必须做的 2 件事写下来，其余的安心放手。'
      }
    ];
    const item = publicWisdom[(d + dayIdx) % publicWisdom.length];
    el.daoFrontTitle.textContent = '今日道家心法 · 顺时养气';
    el.daoFrontMeta.innerHTML = `
      <span class="meta-badge">${y}年${m}月${d}日 星期${weekday}</span>
      <span class="meta-badge">农历 ${lunar.year}年${lunar.monthStr} ${lunar.dayStr} · <strong>${dayGZText}日</strong></span>
    `;
    el.daoFrontBody.innerHTML = `
      <div class="dao-quote-panel">
        <div class="dao-quote-main">${item.quote}</div>
        <div class="dao-quote-sub"><strong>大白话：</strong>${item.plain}</div>
      </div>
      <div class="dao-practice-panel">
        <div>
          <strong>顺时养气 · 今日小功法</strong>
          <p style="margin-top:6px;">${item.practice}</p>
        </div>
        <div class="dao-front-foot">
          <button type="button" class="btn btn-sun-outline btn-sm" id="btnFrontToInput">填 15 秒生辰，升级个人专属养气签 ↓</button>
        </div>
      </div>
    `;
  }

  // ---------------- 问真风专业细盘（原局四柱 + 大运/流年/流月/流日动态联动） ----------------
  function applyChartViewMode() {
    if (!el.chartViewSwitch) return;
    const isDetail = state.chartView === 'detail';
    el.chartViewSwitch.querySelectorAll('.switch-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.chartview === state.chartView);
    });
    el.pillarsGrid.classList.toggle('hidden', isDetail);
    if (el.detailChartWrap) {
      el.detailChartWrap.classList.toggle('hidden', !isDetail);
    }
  }

  function renderDetailChart(chart, yearReport) {
    applyChartViewMode();
    if (!el.detailChartTable || !chart || !yearReport) return;

    // 确保选中的流月索引合法，默认选中当前年份的高光月或首月
    if (state.selectedDetailMonthIdx < 0 || state.selectedDetailMonthIdx >= yearReport.months.length) {
      state.selectedDetailMonthIdx = 0;
    }
    const activeMonth = yearReport.months[state.selectedDetailMonthIdx] || yearReport.months[0];
    const activeDayun = yearReport.activeDayun;

    const detail = Fortune.buildDetailedColumns(chart, {
      dayun: activeDayun,
      yearReport,
      monthObj: activeMonth,
      dayObj: state.selectedDetailDay
    });

    const cols = detail.columns;
    const gridTemplate = `66px repeat(${cols.length}, minmax(76px, 1fr))`;

    const colClass = (c, idx) => {
      const cls = ['detail-cell'];
      if (c.kind === 'day') cls.push('is-day-col');
      if (c.kind === 'luck') cls.push('is-luck-col');
      if (idx === 4) cls.push('is-luck-start');
      return cls.join(' ');
    };

    const makeRow = (rowLabel, cellHtmlFn, extraRowClass) => `
      <div class="detail-row ${extraRowClass || ''}" style="grid-template-columns:${gridTemplate}">
        <div class="detail-cell is-row-head">${rowLabel}</div>
        ${cols.map((c, idx) => `<div class="${colClass(c, idx)}">${cellHtmlFn(c, idx)}</div>`).join('')}
      </div>
    `;

    el.detailChartTable.innerHTML = [
      makeRow('柱位', (c) => `<span class="detail-col-title">${c.label}</span><span class="detail-col-sub">${c.subLabel}</span>`, 'detail-head-row'),
      makeRow('主星', (c) => `<span class="detail-main-star">${c.mainStar}</span>`),
      makeRow('天干', (c) => `<span class="detail-gz-big ${c.kind === 'day' || c.kind === 'luck' ? 'is-blue' : ''}">${c.stemText}</span><span class="detail-gz-el">${c.stemElement}</span>`),
      makeRow('地支', (c) => `<span class="detail-gz-big ${c.kind === 'day' ? 'is-blue' : ''}">${c.branchText}</span><span class="detail-gz-el">${c.branchElement}</span>`),
      makeRow('藏干', (c) => c.hidden.map((h) => `<span class="detail-hidden-item"><b>${h.text}</b>${h.tenGod}</span>`).join('')),
      makeRow('星运', (c) => `<span>${c.starLuck}</span>`),
      makeRow('自坐', (c) => `<span>${c.selfSeat}</span>`),
      makeRow('空亡', (c) => `<span>${c.xunKong}</span>`),
      makeRow('纳音', (c) => `<span>${c.naYin}</span>`),
      makeRow('神煞', (c) => c.shenSha.length
        ? `<div class="detail-sha-wrap">${c.shenSha.map((s) => `<span class="detail-sha-chip ${['红鸾', '天喜', '天乙贵人', '文昌'].includes(s) ? 'is-star' : ''}">${s}</span>`).join('')}</div>`
        : '<span style="opacity:.45">—</span>')
    ].join('');

    // 实时引动关系带
    const starPills = detail.liveStars.map((s) => `<span class="live-rel-pill is-good">✦ ${s.label}</span>`);
    const relPills = detail.liveRelations.map((r) => {
      const toneCls = r.level === 'positive' ? 'is-good' : (r.level === 'alert' || r.level === 'warn' ? 'is-warn' : '');
      return `<span class="live-rel-pill ${toneCls}" title="${escapeHtml(r.detail)}">${escapeHtml(r.title)} · ${escapeHtml(r.detail)}</span>`;
    });
    const clearDayBtn = state.selectedDetailDay
      ? `<button type="button" class="detail-day-clear" id="btnClearDetailDay">已叠加流日 ${state.selectedDetailDay.solarMonth}.${state.selectedDetailDay.solarDay}(${state.selectedDetailDay.dayGZ.text}) ×</button>`
      : '';
    el.detailLiveStrip.innerHTML = `
      <span class="live-strip-label">实时引动：</span>
      ${starPills.concat(relPills).join('') || '<span class="live-rel-pill">当前选中岁运与原局气场平和相安</span>'}
      ${clearDayBtn}
    `;

    // 三层快速联动点选带：大运 / 流年 / 流月
    el.detailDayunRow.innerHTML = chart.dayun.list
      .map((d) => {
        const active = activeDayun && activeDayun.index === d.index;
        return `<button type="button" class="drill-chip ${active ? 'active' : ''}" data-drill-dayun="${d.startYear}">
          <span>${d.text}</span><small>${d.startYear}</small>
        </button>`;
      })
      .join('');

    const spanStart = activeDayun ? activeDayun.startYear : (yearReport.year - 4);
    const spanEnd = activeDayun ? activeDayun.endYear : (yearReport.year + 5);
    const yearsHtml = [];
    for (let yy = spanStart; yy <= spanEnd; yy++) {
      const ygz = Cal.getYearGanZhi(yy);
      yearsHtml.push(`<button type="button" class="drill-chip ${yy === yearReport.year ? 'active' : ''}" data-drill-year="${yy}">
        <span>${ygz.text}</span><small>${yy}</small>
      </button>`);
    }
    el.detailYearRow.innerHTML = yearsHtml.join('');

    el.detailMonthRow.innerHTML = yearReport.months
      .map((m, idx) => `<button type="button" class="drill-chip ${idx === state.selectedDetailMonthIdx ? 'active' : ''}" data-drill-month="${idx}">
        <span>${m.text}</span><small>${m.lunarName}</small>
      </button>`)
      .join('');
  }

  // ---------------- 万年历风：个人专属向阳日历 & 择吉挑好日子 ----------------
  function renderAlmanacSection(chart, yearReport) {
    if (!el.almanacGrid || !chart) return;
    // 首次进入若尚未选过日期，自动定位到今天（或若查看未来流年，可通过按钮一键跳）
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${Cal.pad2(now.getMonth() + 1)}-${Cal.pad2(now.getDate())}`;
    if (!state.selectedAlmanacDateKey) {
      state.almanacYear = now.getFullYear();
      state.almanacMonth = now.getMonth() + 1;
      state.selectedAlmanacDateKey = todayKey;
    }

    if (el.almanacGoalTabs) {
      el.almanacGoalTabs.querySelectorAll('[data-goal]').forEach((b) => {
        b.classList.toggle('active', b.dataset.goal === state.almanacGoal);
      });
    }

    const monthData = Fortune.analyzeCalendarMonth(chart, state.almanacYear, state.almanacMonth, state.almanacGoal);
    el.almanacMonthTitle.textContent = `${monthData.solarYear} 年 ${monthData.solarMonth} 月`;

    // 确保当前月有选中日
    let selectedDay = monthData.days.find((d) => d.dateKey === state.selectedAlmanacDateKey);
    if (!selectedDay) {
      selectedDay = monthData.topDays[0] || monthData.days[0];
      state.selectedAlmanacDateKey = selectedDay.dateKey;
    }

    // 推荐吉日快捷条
    const goalNames = { overall: '综合向阳吉日', marriage: '领证 / 订婚吉日', career: '面试 / 签约吉日', move: '搬家 / 置业吉日' };
    if (monthData.topDays.length) {
      el.almanacTopPicks.innerHTML = `
        <strong>本月${goalNames[state.almanacGoal]}：</strong>
        ${monthData.topDays
          .map((d) => `<button type="button" class="top-pick-btn ${d.dateKey === selectedDay.dateKey ? 'active' : ''}" data-pick-date="${d.dateKey}">${d.solarMonth}月${d.solarDay}日（${d.dayGZ.text} · ${d.activeGoalScore}分）</button>`)
          .join('')}
      `;
    } else {
      el.almanacTopPicks.innerHTML = `<strong>本月${goalNames[state.almanacGoal]}：</strong><span>本月以平稳日常为主，可点按下方日期查看专属吉时，或翻到高光月份择吉。</span>`;
    }

    // 更新“跳到流年高光月”按钮文案
    if (el.btnAlmJumpBest && yearReport && yearReport.bestMonths && yearReport.bestMonths[0]) {
      const bm = yearReport.bestMonths[0];
      const startM = Number(bm.solarRange.split('.')[0]) || 1;
      el.btnAlmJumpBest.textContent = `跳到 ${yearReport.year}年${startM}月（高光月）`;
      el.btnAlmJumpBest.dataset.jumpY = bm.startYear || yearReport.year;
      el.btnAlmJumpBest.dataset.jumpM = startM;
    }

    // 渲染整月 7 列格子
    const blanks = Array(monthData.leadingBlanks).fill('<div class="alm-cell-empty"></div>').join('');
    const cells = monthData.days
      .map((d) => {
        const cls = ['alm-day-cell'];
        if (d.isTopPick) cls.push('is-top');
        else if (d.activeGoalScore <= 55) cls.push('is-low');
        if (d.dateKey === selectedDay.dateKey) cls.push('is-selected');
        return `
          <button type="button" class="${cls.join(' ')}" data-pick-date="${d.dateKey}">
            ${d.topBadge ? `<span class="alm-day-badge">${d.topBadge}</span>` : ''}
            <span class="alm-day-num">${d.solarDay}</span>
            <span class="alm-day-lunar ${d.exactTermName ? 'is-term' : ''}">${d.lunarShort}</span>
            <span class="alm-day-gz">${d.dayGZ.text}·${d.jianChu}</span>
          </button>`;
      })
      .join('');
    el.almanacGrid.innerHTML = blanks + cells;

    renderDailySignCard(selectedDay);
  }

  function renderDailySignCard(day) {
    if (!el.dailySignCard || !day) return;
    const goalScore = day.goalScores[state.almanacGoal] || day.score;
    const goalScoreLabel = {
      overall: `日运 ${day.score} 分`,
      marriage: `婚喜 ${goalScore} 分`,
      career: `事业 ${goalScore} 分`,
      move: `置业 ${goalScore} 分`
    }[state.almanacGoal];

    el.dailySignCard.innerHTML = `
      <div class="sign-hero">
        <div style="display:flex;align-items:center;gap:14px;">
          <div class="sign-date-big">${Cal.pad2(day.solarDay)}</div>
          <div class="sign-date-meta">
            <span>${day.solarYear}年${day.solarMonth}月 · 星期${day.weekday}${day.exactTermName ? ` · ${day.exactTermName}` : ''}</span>
            <strong>农历 ${day.lunar.year}年${day.lunar.monthStr} ${day.lunar.dayStr} · ${day.jianChu}日</strong>
          </div>
        </div>
        <div class="sign-score-box">
          <span class="sign-score-pill">${goalScoreLabel}</span>
          <span class="sign-level-tag">${day.levelLabel}</span>
        </div>
      </div>

      <div class="sign-body">
        <div class="sign-gz-strip">
          <span>${day.yearGZ.text}年</span>
          <span>${day.monthGZ.text}月</span>
          <span class="is-accent">${day.dayGZ.text}日（${day.tenGod}）</span>
          ${day.shenSha.slice(0, 3).map((s) => `<span class="is-accent">✦ ${s}</span>`).join('')}
        </div>

        <p class="sign-summary">${day.summary}</p>

        <div class="sign-yiji-grid">
          <div class="sign-yiji-box is-yi">
            <div class="sign-yiji-title">☀ 专属今日宜</div>
            <div class="sign-yiji-list">
              ${day.suitable.map((x) => `<span>· ${x}</span>`).join('')}
            </div>
          </div>
          <div class="sign-yiji-box is-ji">
            <div class="sign-yiji-title">🛡 专属今日忌</div>
            <div class="sign-yiji-list">
              ${day.avoid.map((x) => `<span>· ${x}</span>`).join('')}
            </div>
          </div>
        </div>

        <div class="sign-hours-wrap">
          <div class="sign-hours-title">⏰ 今日 3 个专属向阳吉时</div>
          <div class="sign-hours-row">
            ${day.bestHours
              .map((h) => `<div class="sign-hour-chip"><strong>${h.branchText}时 (${h.gzText})</strong><small>${h.clockRange}</small><small>${h.reason}</small></div>`)
              .join('')}
          </div>
        </div>

        <div class="sign-dao-box">
          <div class="sign-dao-head">
            <span>🌿 今日道家心法 · 顺时养气</span>
            <span class="sign-stage-badge">${day.stage || '顺势期'}</span>
          </div>
          <div class="sign-dao-quote">${day.daoQuote || ''}</div>
          <div class="sign-dao-practice">${day.daoPractice || ''}</div>
        </div>

        <div class="sign-actions">
          <button type="button" class="btn btn-sun-outline btn-sm" id="btnDayToDetail" data-date-key="${day.dateKey}">代入专业细盘看联动 →</button>
          <button type="button" class="btn btn-sun btn-sm" id="btnDayAskAi" data-date-key="${day.dateKey}">问 AI 这一天适合办大事吗</button>
        </div>
      </div>
    `;
  }

  // ---------------- 易经六十四卦 · 命卦合参渲染 ----------------
  function renderHexLinesHtml(lines, movingLine) {
    // 视觉从上爻(index 5)画到初爻(index 0)
    const rows = [];
    for (let i = 5; i >= 0; i--) {
      const isYang = lines[i] === 1;
      const isMoving = movingLine && (i + 1 === movingLine);
      rows.push(`
        <div class="hex-line-row ${isMoving ? 'is-moving' : ''}">
          ${isYang ? '<span class="hex-bar-yang"></span>' : '<span class="hex-bar-yin"></span><span class="hex-bar-yin"></span>'}
          ${isMoving ? '<span class="hex-moving-dot" title="动爻变化处"></span>' : ''}
        </div>
      `);
    }
    return `<div class="hex-lines-box">${rows.join('')}</div>`;
  }

  function updateAttachedHexUI() {
    if (el.aiFabBadge) {
      el.aiFabBadge.classList.toggle('hidden', !(state.currentHexagram && state.currentHexagram.hex));
    }
    if (!el.attachedHexBar) return;
    if (state.currentHexagram && state.currentHexagram.hex) {
      const h = state.currentHexagram.hex;
      el.attachedHexText.textContent = `☯ 已挂载当下卦象：【${h.ben.name}】→ 变【${h.bian.name}】（${state.currentHexagram.syncTag}），提问将自动四维合参`;
      el.attachedHexBar.classList.remove('hidden');
    } else {
      el.attachedHexBar.classList.add('hidden');
    }
  }

  function renderIChingResult() {
    if (!el.ichingResultBox) return;
    updateAttachedHexUI();
    if (!state.currentHexagram || !state.currentHexagram.hex) {
      el.ichingResultBox.classList.add('hidden');
      if (el.btnClearHex) el.btnClearHex.classList.add('hidden');
      renderPainPointCards();
      renderIchingDecisionLetter();
      return;
    }
    const bundle = state.currentHexagram;
    const h = bundle.hex;
    if (el.btnClearHex) el.btnClearHex.classList.remove('hidden');
    el.ichingResultBox.classList.remove('hidden');
    renderPainPointCards();
    renderIchingDecisionLetter();

    const act = getPlainHexAction(h.tiYong);
    el.ichingResultBox.innerHTML = `
      <div class="hex-plain-hero">
        <div class="hex-verdict-row">
          <span class="hex-action-pill">${act.badge}</span>
          <span class="meta-badge">${h.ben.name} → ${h.bian.name}</span>
        </div>
        <div class="hex-plain-headline">${h.ben.headline} → 趋势走向「${h.bian.headline.split('·')[0].trim()}」</div>
        <div class="hex-bullet-list">
          <div class="hex-bullet-item"><strong>👀 眼下局面：</strong>${h.ben.plainMeaning}</div>
          <div class="hex-bullet-item"><strong>💡 生活例子：</strong>${h.ben.vividExample}</div>
          <div class="hex-bullet-item"><strong>🌿 定心提醒：</strong>${h.ben.daoQuote}</div>
        </div>
        <div class="hex-cta-bar" style="padding:10px 0 0;background:transparent;">
          <div style="display:flex;gap:8px;flex-wrap:wrap;width:100%;">
            ${state.currentChart
              ? `<button type="button" class="btn btn-sun btn-sm" style="flex:1;" id="btnCastToDeepSeekLetter">✨ 让 DeepSeek 深度解读这一卦</button>
                 <button type="button" class="btn btn-sun-outline btn-sm" id="btnAskAiWithHex">💬 继续追问 AI</button>`
              : `<button type="button" class="btn btn-sun-outline btn-sm" id="btnHexToInput">填一下生日，结合个人情况更准 ↓</button>`}
          </div>
        </div>
      </div>

      <details class="pro-fold-box">
        <summary>📖 展开看专业卦象依据（本卦 ${h.ben.name} · 互卦 ${h.hu.name} · 变卦 ${h.bian.name}） ▾</summary>
        <div class="pro-fold-inner">
          <div class="hex-trio-grid">
            <div class="hex-visual-card is-primary">
              <span class="hex-role-tag">本卦 · 眼下现状</span>
              ${renderHexLinesHtml(h.ben.lines, h.movingLine)}
              <div class="hex-name">${h.ben.name}</div>
              <div class="hex-sub">${h.ben.upper.nature}${h.ben.lower.nature} · ${h.ben.headline}</div>
              <small style="color:var(--ink-muted);font-size:11.5px;">第 ${h.movingLine} 爻发动（${h.movingLineName}）</small>
            </div>
            <div class="hex-visual-card">
              <span class="hex-role-tag">互卦 · 暗线过程</span>
              ${renderHexLinesHtml(h.hu.lines, 0)}
              <div class="hex-name">${h.hu.name}</div>
              <div class="hex-sub">${h.hu.headline}</div>
              <small style="color:var(--ink-muted);font-size:11.5px;">中途容易出现的隐藏细节</small>
            </div>
            <div class="hex-visual-card">
              <span class="hex-role-tag">变卦 · 趋势结局</span>
              ${renderHexLinesHtml(h.bian.lines, 0)}
              <div class="hex-name">${h.bian.name}</div>
              <div class="hex-sub">${h.bian.headline}</div>
              <small style="color:var(--ink-muted);font-size:11.5px;">结局体变：${h.endRelation.relation}（${h.endRelation.verdict}）</small>
            </div>
          </div>

          <div class="hex-explain-grid">
            <div class="hex-explain-tile is-highlight">
              <h4>🎯 体用生克（${h.tiYong.relation} · ${h.tiYong.verdict}）</h4>
              <p>${h.tiYong.explain}</p>
            </div>
            <div class="hex-explain-tile is-highlight">
              <h4>☀ 命卦合参：${bundle.syncTag}</h4>
              <p>${bundle.syncSummary.replace(/\*\*/g, '')}</p>
            </div>
          </div>
          <div style="font-size:12px;color:var(--ink-muted);">起卦方式：${h.methodLabel}${h.question ? ` ｜ 所问：${escapeHtml(h.question)}` : ''}</div>
        </div>
      </details>
    `;
  }

  function renderTopicRadar(chart, yearReport) {
    if (!el.topicRadarGrid) return;
    const ts = yearReport.topicSignals || Fortune.computeTopicSignals(chart, yearReport);
    const y = yearReport.year;
    el.topicRadarTitle.textContent = `${y} ${yearReport.ganZhi}年 · 婚运、事业、财运与贵人核心信号`;
    el.topicRadarYearBadge.textContent = `红鸾【${ts.stars.hongLuanText}】· 天喜【${ts.stars.tianXiText}】· 驿马【${ts.stars.yiMaText}】`;

    const loveWin = ts.marriage.bestMonths.slice(0, 2).map((m) => `${m.lunarName}(${m.solarRange})`).join('、');
    const careerHint = ts.career.signals[0] || '';
    const yiMaStr = ts.career.yiMaMonths.length ? `驿马变动月：${ts.career.yiMaMonths.slice(0, 2).join('、')}` : `驿马星落【${ts.stars.yiMaText}】`;
    const wealthHint = ts.wealth.signals[1] || ts.wealth.signals[0] || '';
    const nobleStr = ts.noble.guiRenMonths.length
      ? `天乙贵人月：${ts.noble.guiRenMonths.slice(0, 2).join('、')}`
      : `天乙贵人落【${ts.stars.guiRenText}】`;
    const wcStr = ts.noble.wenChangMonths.length
      ? `；文昌考证月：${ts.noble.wenChangMonths[0]}`
      : `；文昌星落【${ts.stars.wenChangText}】`;

    const tiles = [
      {
        topic: 'marriage',
        featured: true,
        title: '💍 感情与婚运',
        badge: `动婚 ${ts.marriage.score} 分`,
        stars: `红鸾${ts.stars.hongLuanText} · 天喜${ts.stars.tianXiText} · 桃花${ts.stars.peachText}`,
        desc: `${ts.marriage.verdict} 高光窗口：${loveWin}。`,
        cta: `深问 ${y} 年婚运 →`
      },
      {
        topic: 'career',
        featured: false,
        title: '💼 事业与转型',
        badge: yearReport.isSwitchYear ? '换运破局年' : `${yearReport.eval.tenGod}主线`,
        stars: yiMaStr,
        desc: careerHint,
        cta: '深问跳槽与赛道 →'
      },
      {
        topic: 'wealth',
        featured: false,
        title: '💰 财富与置业',
        badge: ts.wealth.isWealthYear ? '财星显动' : '稳健筑基',
        stars: `原局财星占比 ${ts.wealth.pct}%`,
        desc: wealthHint,
        cta: '深问财运与买房 →'
      },
      {
        topic: 'general',
        featured: false,
        title: '✦ 贵人与学业',
        badge: `全年 ${yearReport.eval.score} 分`,
        stars: `贵人${ts.stars.guiRenText} · 文昌${ts.stars.wenChangText}`,
        desc: `${nobleStr}${wcStr}，遇关键节点善借外力事半功倍。`,
        cta: '深问全年提运 →'
      }
    ];

    el.topicRadarGrid.innerHTML = tiles
      .map(
        (t) => `
        <div class="radar-tile ${t.featured ? 'is-featured' : ''}">
          <div class="radar-tile-head">
            <span class="radar-tile-title">${t.title}</span>
            <span class="radar-score-pill">${t.badge}</span>
          </div>
          <div class="radar-tile-stars">${t.stars}</div>
          <p class="radar-tile-desc">${t.desc}</p>
          <button type="button" class="radar-tile-action" data-ask-topic="${t.topic}">${t.cta}</button>
        </div>`
      )
      .join('');
  }

  function renderBoundaryBanner(chart) {
    const bc = chart.boundaryCompare;
    if (!bc) {
      el.boundaryBanner.classList.add('hidden');
      return;
    }
    const signStr = chart.tstInfo.totalOffsetMin >= 0
      ? `+${chart.tstInfo.totalOffsetMin.toFixed(1)}分钟`
      : `${chart.tstInfo.totalOffsetMin.toFixed(1)}分钟`;

    el.boundaryBanner.classList.remove('hidden');
    el.boundaryBanner.innerHTML = `
      <div class="boundary-info">
        <h3>☀ 临界时辰守护提醒：真太阳时 ${chart.tstInfo.tstTimeOnly}（距 ${Cal.pad2(bc.boundaryHour)}:00 交界仅 ${bc.distanceMin} 分钟）</h3>
        <p>
          按出生地经度 ${chart.input.longitude.toFixed(2)}° 与当日均时差合计修正 <strong>${signStr}</strong>。
          若实际出生位置偏东/偏西或记表有 1~2 分钟误差，可能跨入相邻时柱。你可以一键切换双盘实时对比：
        </p>
      </div>
      <div class="boundary-actions">
        <button type="button" class="hour-toggle-btn ${!bc.isOverridden ? 'active' : ''}" data-hour-branch="${bc.defaultHourBranch}">
          默认：${bc.defaultHourText}时
        </button>
        <button type="button" class="hour-toggle-btn ${bc.isOverridden ? 'active' : ''}" data-hour-branch="${bc.altHourBranch}">
          对比：${bc.altHourText}时（${bc.altTenGod}）
        </button>
      </div>
    `;
  }

  function renderFourPillars(chart) {
    const p = chart.pillars;
    el.chartHeadline.textContent = `${chart.input.name} · ${chart.genderLabel}`;
    el.chartMetaBadges.innerHTML = `
      <span class="meta-badge">格局：<strong>${chart.analysis.patternName}</strong></span>
      <span class="meta-badge">日主：<strong>${p.day.stemText}${p.day.stemElement}</strong></span>
      <span class="meta-badge">旬空：<strong>${chart.dayXunKong.join(' ')}</strong></span>
    `;

    const list = [p.year, p.month, p.day, p.hour];
    el.pillarsGrid.innerHTML = list
      .map((item, idx) => {
        const isDay = idx === 2;
        return `
          <div class="pillar-box ${isDay ? 'is-day' : ''}">
            <div class="pillar-head">
              <span class="pillar-label">${item.name}</span>
              <span class="pillar-god">${item.tenGod}</span>
            </div>
            <div class="pillar-chars">
              <div class="gz-char el-${item.stemElement}">
                ${item.stemText}
                <span class="gz-el-tag">${item.stemElement}</span>
              </div>
              <div class="gz-char el-${item.branchElement}">
                ${item.branchText}
                <span class="gz-el-tag">${item.branchElement}</span>
              </div>
            </div>
            <div class="hidden-stems">
              ${item.hidden
                .map((h) => `<span class="hidden-chip">${h.text}·${h.shortGod}</span>`)
                .join('')}
            </div>
            <div class="pillar-footer">
              <span>纳音 <strong>${item.naYin}</strong></span>
              <span>长生 <strong>${item.lifeStage}</strong></span>
            </div>
          </div>
        `;
      })
      .join('');

    const offStr = chart.tstInfo.totalOffsetMin >= 0
      ? `+${chart.tstInfo.totalOffsetMin.toFixed(1)}分`
      : `${chart.tstInfo.totalOffsetMin.toFixed(1)}分`;

    el.calendarMetaStrip.innerHTML = `
      <span>公历：<strong>${chart.solarText}</strong></span>
      <span>农历：<strong>${chart.lunarText}</strong></span>
      <span>当令节气：<strong>${chart.curJie.name}</strong>（${chart.curJie.formatted}）</span>
      <span>真太阳时：<strong>${chart.tstInfo.tstFormatted}</strong>（经度+均时差 ${offStr}）</span>
    `;
  }

  function renderElementsAndRelations(chart) {
    const a = chart.analysis;
    el.strengthChip.textContent = `${a.strengthLevel} · 同党 ${a.supportPercent}%`;

    el.elementsBars.innerHTML = a.elements
      .map(
        (item) => `
        <div class="el-bar-row">
          <div class="el-bar-label" style="color:${item.color}">
            <span>${item.name}</span>
            <small style="opacity:.75;font-weight:700">${item.role}</small>
          </div>
          <div class="el-bar-track">
            <div class="el-bar-fill" style="width:${Math.min(100, Math.round(item.percent * 1.8))}%;background:${item.color}"></div>
          </div>
          <div class="el-bar-pct">${item.percent}%</div>
        </div>`
      )
      .join('');

    el.favorableBox.innerHTML = `
      <div class="fav-row">
        <strong>优先喜用：</strong>
        ${a.favorable.map((f) => `<span class="fav-tag good">${f}（提运赋能）</span>`).join('')}
      </div>
      <div class="fav-row">
        <strong>需防过亢：</strong>
        ${a.caution.map((c) => `<span class="fav-tag warn">${c}（易增压力）</span>`).join('')}
      </div>
      ${a.neutralNote ? `<div style="font-size:12.5px;color:#6E5245;">💡 ${a.neutralNote}</div>` : ''}
    `;

    if (chart.relations.length === 0) {
      el.relationsList.innerHTML = `<div class="rel-item"><span class="rel-badge rel-positive">平和</span><span>原局干支安静，无显著刑冲克害，气场相对纯粹平稳。</span></div>`;
    } else {
      el.relationsList.innerHTML = chart.relations
        .map(
          (r) => `
          <div class="rel-item">
            <span class="rel-badge rel-${r.level}">${r.type}</span>
            <div>
              <strong>${r.title}</strong>
              <span style="color:#7A5B4C;margin-left:6px;">${r.detail}</span>
            </div>
          </div>`
        )
        .join('');
    }
    el.climateNote.innerHTML = `<strong>🌤 节气调候参考：</strong>${a.climateNote}`;
  }

  function renderInsights(chart) {
    const ins = chart.insights;
    const tiles = [
      { icon: '✨', title: '性格底色', text: ins.personality },
      { icon: '🚀', title: '事业与财富抓手', text: ins.career },
      { icon: '💛', title: '感情与人际相处', text: ins.relationship },
      { icon: '🌿', title: '身心能量养护', text: ins.health }
    ];
    el.insightsGrid.innerHTML = tiles
      .map(
        (t) => `
        <div class="insight-tile">
          <h4><span>${t.icon}</span>${t.title}</h4>
          <p>${t.text}</p>
        </div>`
      )
      .join('');
  }

  function renderDayun(chart, yearReport) {
    const dy = chart.dayun;
    el.dayunMeta.textContent = `${dy.direction} · ${dy.startDesc}（约 ${dy.startDate.formatted} 交运，参考${dy.refJieName}）`;

    el.dayunTrack.innerHTML = dy.list
      .map((item) => {
        const isActive = yearReport.activeDayun && yearReport.activeDayun.index === item.index;
        const isSwitchHere = isActive && yearReport.isSwitchYear;
        return `
          <div class="dayun-item ${isActive ? 'is-active' : ''}" data-jump-year="${item.startYear}" title="点击查看 ${item.startYear} 年流年运势">
            ${isSwitchHere ? `<span class="dayun-switch-tag">★ ${yearReport.year} 换运</span>` : ''}
            <div class="dayun-gz">${item.text}</div>
            <div class="dayun-god">${item.tenGod} · ${item.lifeStage}</div>
            <div class="dayun-years">${item.startYear}-${item.endYear}</div>
            <div class="dayun-age">${item.startAge}岁起</div>
          </div>
        `;
      })
      .join('');
  }

  function renderFortune(chart, report) {
    el.fortuneTitle.textContent = `${report.year} ${report.ganZhi}年（${report.zodiac}年 · ${report.naYin}）详细运势`;

    // 年份快捷按钮
    const baseYears = [2025, 2026, 2027, 2028, 2029];
    if (!baseYears.includes(report.year)) baseYears.push(report.year);
    baseYears.sort((a, b) => a - b);
    el.yearQuickPills.innerHTML = baseYears
      .map(
        (y) => `<button type="button" class="year-pill ${y === report.year ? 'active' : ''}" data-year="${y}">${y}年</button>`
      )
      .join('');

    // 换运年提示
    if (report.isSwitchYear && report.switchInfo) {
      el.switchYearAlert.classList.remove('hidden');
      el.switchYearAlert.innerHTML = `✨ <strong>十年大运交脱提示：</strong>${report.switchInfo.desc}`;
    } else {
      el.switchYearAlert.classList.add('hidden');
    }

    // 年度总结卡
    const bestNames = report.bestMonths.map((m) => `${m.lunarName}(${m.text})`).join('、');
    const warnNames = report.cautionMonths.map((m) => `${m.lunarName}(${m.text})`).join('、');
    el.fortuneSummaryBox.innerHTML = `
      <div class="year-score-row">
        <div>
          <div style="font-size:12px;font-weight:800;color:#FFF2D8;opacity:.92;margin-bottom:4px;">
            当年大运：${report.activeDayun ? report.activeDayun.text + '（' + report.activeDayun.tenGod + '）' : '童限'}
          </div>
          <div class="year-theme-title">${report.theme.headline}</div>
        </div>
        <div class="year-score-badge">${report.eval.score}<span style="font-size:14px;font-weight:900;margin-left:3px;">PT</span></div>
      </div>
      <p class="year-summary-text">${report.theme.summary}</p>
      <div class="year-highlights-bar">
        <span class="m-tag m-tag-good">☀ 高光顺风：${bestNames}</span>
        <span class="m-tag m-tag-alert">🛡 重点稳守：${warnNames}</span>
      </div>
    `;

    // 绘制 12 流月 SVG 平滑折线面积图
    renderMonthlySvgChart(report.months);

    // 四维行动建议
    const asp = report.aspects;
    el.yearAspectsGrid.innerHTML = [
      { title: '💼 事业节奏', text: asp.career },
      { title: '💰 财务策略', text: asp.wealth },
      { title: '💛 感情人际', text: asp.love },
      { title: '🌿 身心养护', text: asp.health }
    ]
      .map((a) => `<div class="aspect-card"><h4>${a.title}</h4><p>${a.text}</p></div>`)
      .join('');

    // 12 流月卡片（带本地复盘打卡）
    const journals = loadJournals();
    const chartKey = getChartKey(chart);

    el.monthsGrid.innerHTML = report.months
      .map((m) => {
        const tier = m.score >= 76 ? 'tier-high' : m.score <= 56 ? 'tier-low' : 'tier-mid';
        const starsStr = '☀'.repeat(m.stars) + '·'.repeat(5 - m.stars);
        const jKey = `${chartKey}_${report.year}_${m.index}`;
        const jData = journals[jKey] || { rate: '', note: '' };
        const hasNote = Boolean(jData.note);

        return `
          <article class="month-card ${tier}" id="monthCard-${m.index}">
            <div class="month-top">
              <div>
                <div class="month-name-line">
                  <span class="month-lunar">${m.lunarName}</span>
                  <span class="month-gz">${m.text} · ${m.tenGod}</span>
                </div>
                <div class="month-range">${m.jieName}起 · 公历 ${m.solarRange}</div>
              </div>
              <div class="month-score-col">
                <div class="month-score">${m.score}</div>
                <div class="month-stars" title="${m.stars}星能量">${starsStr}</div>
              </div>
            </div>

            <div class="month-tags">
              ${m.isSwitchMonth ? '<span class="m-tag m-tag-switch">★ 换运节点</span>' : ''}
              ${m.tags.map((t) => `<span class="m-tag m-tag-${t.tone}">${t.text}</span>`).join('')}
            </div>

            <p class="month-advice">${m.advice}</p>

            <div class="journal-bar" data-jkey="${jKey}">
              <div class="journal-row">
                <div class="journal-ratings">
                  ${['准', '一般', '偏了']
                    .map(
                      (r) => `<button type="button" class="rate-btn ${jData.rate === r ? 'active' : ''}" data-rate="${r}">${r}</button>`
                    )
                    .join('')}
                </div>
                <button type="button" class="journal-toggle" data-toggle-note="${m.index}">
                  ${hasNote ? '已写复盘 ✎' : '记录复盘 +'}
                </button>
              </div>
              <textarea class="journal-input ${hasNote ? '' : 'hidden'}" data-note-input="${jKey}" placeholder="记下这个月发生的真实事或心情，方便后续复盘规律…">${escapeHtml(jData.note)}</textarea>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderMonthlySvgChart(months) {
    const W = 560;
    const H = 175;
    const padL = 28;
    const padR = 22;
    const padT = 24;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const pts = months.map((m, i) => {
      const x = padL + (i / (months.length - 1)) * plotW;
      const norm = (m.score - 20) / 80; // 20..100 映射
      const y = padT + (1 - Math.max(0, Math.min(1, norm))) * plotH;
      const color = m.score >= 76 ? '#1668B2' : m.score <= 56 ? '#848B96' : '#5A96CE';
      return { x, y, m, color };
    });

    // 柔和流畅的圆润贝塞尔曲线
    let lineD = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const cx = ((pts[i].x + pts[i + 1].x) / 2).toFixed(1);
      lineD += ` C ${cx} ${pts[i].y.toFixed(1)}, ${cx} ${pts[i + 1].y.toFixed(1)}, ${pts[i + 1].x.toFixed(1)} ${pts[i + 1].y.toFixed(1)}`;
    }
    const areaD = `${lineD} L ${pts[pts.length - 1].x.toFixed(1)} ${(H - padB).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(H - padB).toFixed(1)} Z`;

    const gridLines = [80, 60, 40]
      .map((val) => {
        const y = padT + (1 - (val - 20) / 80) * plotH;
        return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#E4DAC8" stroke-dasharray="4 4" />
                <text x="4" y="${(y + 3).toFixed(1)}" font-size="10" font-weight="600" fill="#848B96">${val}</text>`;
      })
      .join('');

    const dots = pts
      .map(
        (p) => `
        <g class="svg-point" data-jump-month="${p.m.index}" style="cursor:pointer">
          <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5" fill="#FFFDF9" stroke="${p.color}" stroke-width="2.6" />
          <text x="${p.x.toFixed(1)}" y="${(p.y - 10).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${p.color}">${p.m.score}</text>
          <text x="${p.x.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#232A34">${p.m.text}</text>
          <text x="${p.x.toFixed(1)}" y="${H - 1}" text-anchor="middle" font-size="9" fill="#848B96">${p.m.index}月</text>
        </g>`
      )
      .join('');

    el.monthlyChartSvg.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="12流月能量趋势图">
        <defs>
          <linearGradient id="softBlueArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1668B2" stop-opacity="0.16" />
            <stop offset="100%" stop-color="#1668B2" stop-opacity="0.01" />
          </linearGradient>
        </defs>
        ${gridLines}
        <path d="${areaD}" fill="url(#softBlueArea)" />
        <path d="${lineD}" fill="none" stroke="#1668B2" stroke-width="2.6" stroke-linecap="round" />
        ${dots}
      </svg>
    `;
  }

  function loadAiConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_AI_CONFIG_KEY);
      return raw ? JSON.parse(raw) : { baseUrl: '', model: '', apiKey: '' };
    } catch (e) {
      return { baseUrl: '', model: '', apiKey: '' };
    }
  }

  function saveAiConfig(cfg) {
    try {
      localStorage.setItem(STORAGE_AI_CONFIG_KEY, JSON.stringify(cfg));
    } catch (e) {
      // 忽略
    }
  }

  function updateAiModeUI() {
    const cfg = loadAiConfig();
    el.apiBaseUrl.value = cfg.baseUrl || API_PRESETS.deepseek.baseUrl;
    el.apiModel.value = cfg.model || state.hostedAi.defaultModel || API_PRESETS.deepseek.model;
    el.apiKey.value = cfg.apiKey || '';

    if (cfg.apiKey && cfg.baseUrl && cfg.model) {
      el.aiModeBadge.textContent = `✨ 已连大模型：${cfg.model}`;
      el.aiModeBadge.classList.add('is-llm');
      el.accessCodeBar.classList.add('hidden');
      if (el.llmGentleHint) el.llmGentleHint.classList.add('hidden');
    } else if (state.hostedAi.enabled) {
      el.aiModeBadge.textContent = `✨ 云端 DeepSeek 已就绪`;
      el.aiModeBadge.classList.add('is-llm');
      el.accessCodeBar.classList.toggle('hidden', !state.hostedAi.needCode);
      if (el.llmGentleHint) el.llmGentleHint.classList.add('hidden');
    } else {
      el.aiModeBadge.textContent = '☀ 和光基础问答';
      el.aiModeBadge.classList.remove('is-llm');
      el.accessCodeBar.classList.add('hidden');
      if (el.llmGentleHint) el.llmGentleHint.classList.remove('hidden');
    }
  }

  async function detectHostedAi() {
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;
    try {
      const resp = await fetch('/api/health', { cache: 'no-store' });
      if (!resp.ok) return;
      const data = await resp.json();
      if (data && data.hostedAi) {
        state.hostedAi = {
          enabled: true,
          needCode: Boolean(data.needCode),
          defaultModel: data.defaultModel || 'deepseek-chat'
        };
        try {
          el.inputAccessCode.value = localStorage.getItem(STORAGE_ACCESS_CODE_KEY) || '';
        } catch (e) {}
        updateAiModeUI();
        if (state.currentChart && state.currentYearReport) {
          resetWelcomeChat(state.currentChart, state.currentYearReport);
        }
      }
    } catch (e) {
      // 纯静态站点无 /api/health，安静忽略
    }
  }

  function formatMarkdownLite(text) {
    const safe = escapeHtml(text);
    const lines = safe.split('\n');
    let html = '';
    let listType = null; // 'ul' | 'ol'

    function closeList() {
      if (listType) {
        html += `</${listType}>`;
        listType = null;
      }
    }

    function inlineFmt(str) {
      return str
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    }

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        closeList();
        continue;
      }
      if (/^#{1,4}\s+/.test(line)) {
        closeList();
        html += `<h4>${inlineFmt(line.replace(/^#{1,4}\s+/, ''))}</h4>`;
      } else if (/^[-*•]\s+/.test(line)) {
        if (listType !== 'ul') {
          closeList();
          html += '<ul>';
          listType = 'ul';
        }
        html += `<li>${inlineFmt(line.replace(/^[-*•]\s+/, ''))}</li>`;
      } else if (/^\d+\.\s+/.test(line)) {
        if (listType !== 'ol') {
          closeList();
          html += '<ol>';
          listType = 'ol';
        }
        html += `<li>${inlineFmt(line.replace(/^\d+\.\s+/, ''))}</li>`;
      } else if (line.startsWith('&gt; ')) {
        closeList();
        html += `<blockquote>${inlineFmt(line.slice(5))}</blockquote>`;
      } else {
        closeList();
        html += `<p>${inlineFmt(line)}</p>`;
      }
    }
    closeList();
    return html;
  }

  function getActiveTopicContext() {
    const tCfg = TOPIC_CONFIG[state.activeTopic] || TOPIC_CONFIG.marriage;
    return {
      topicId: tCfg.id,
      topicLabel: tCfg.label,
      realityStatus: state.realityStatus || ''
    };
  }

  function renderGuidedTopicPanel() {
    if (!el.topicTabs || !el.realityOptions) return;
    const isPair = state.aiContext === 'pair' && Boolean(state.currentPair);
    if (el.guidedAskPanel) {
      el.guidedAskPanel.classList.toggle('is-pair-ctx', isPair);
    }
    el.topicTabs.querySelectorAll('.topic-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.topic === state.activeTopic);
    });

    if (isPair) {
      const pairStatusByScene = {
        love: ['刚认识 / 暧昧期', '稳定恋爱中', '已在谈婚论嫁', '已婚伴侣'],
        business: ['筹备合伙考察中', '已合伙起步', '合作遇分歧磨合'],
        friend: ['日常挚友', '家人亲友', '职场搭档']
      };
      const opts = pairStatusByScene[state.currentPair.scene.id] || pairStatusByScene.love;
      el.realityOptions.innerHTML = opts
        .map((opt) => `<button type="button" class="reality-chip ${state.realityStatus === opt ? 'active' : ''}" data-reality="${escapeHtml(opt)}">${escapeHtml(opt)}</button>`)
        .join('');
      if (el.btnJumpPairFromAi) el.btnJumpPairFromAi.classList.add('hidden');
      return;
    }

    const tCfg = TOPIC_CONFIG[state.activeTopic] || TOPIC_CONFIG.marriage;
    el.realityOptions.innerHTML = tCfg.realityOptions
      .map((opt) => `<button type="button" class="reality-chip ${state.realityStatus === opt ? 'active' : ''}" data-reality="${escapeHtml(opt)}">${escapeHtml(opt)}</button>`)
      .join('');
    if (el.btnJumpPairFromAi) {
      el.btnJumpPairFromAi.classList.toggle('hidden', state.activeTopic !== 'marriage');
    }
  }

  function selectGuidedTopic(topicId, resetReality) {
    if (!TOPIC_CONFIG[topicId]) return;
    state.activeTopic = topicId;
    if (resetReality) state.realityStatus = '';
    renderGuidedTopicPanel();
    if (state.currentYearReport) {
      renderQuickAskChips(state.currentYearReport);
      refreshPromptPreview(el.inputAiQuestion.value);
    }
  }

  function renderQuickAskChips(report) {
    renderGuidedTopicPanel();
    if (state.aiContext === 'pair' && state.currentPair) {
      const p = state.currentPair;
      const y = p.year;
      const chipsByScene = {
        love: [
          `我们俩${y}年能不能结婚？哪几个月最适合见家长、订婚或领证？`,
          `我们俩感情最容易卡在哪里，吵架时怎么快速化解？`,
          `我们之间谁付出更多？怎么相处能让感情越处越甜？`,
          `双方的消费观和原生家庭观念合拍吗？`
        ],
        business: [
          `我们合伙做项目，具体怎么分工和分配拍板权最稳？`,
          `${y}年哪几个月适合启动新业务或签大单，哪几个月要控风险？`,
          `合伙过程中最容易在哪些环节产生分歧或利益摩擦？`,
          `我们两个人的命盘组合最适合切入什么赛道赚钱？`
        ],
        friend: [
          `我们俩相处最舒服的模式和边界感是什么？`,
          `${y}年我们一起合作或出游，哪几个月最顺心？`,
          `对方最在乎什么情绪价值，怎么沟通更走心？`,
          `我们互相能给对方带来哪方面的贵人助力？`
        ]
      };
      const chips = chipsByScene[p.scene.id] || chipsByScene.love;
      el.quickAskRow.innerHTML = chips
        .map((q) => `<button type="button" class="quick-chip" data-quick-q="${escapeHtml(q)}">${escapeHtml(q)}</button>`)
        .join('');
      return;
    }

    const y = report.year;
    const tCfg = TOPIC_CONFIG[state.activeTopic] || TOPIC_CONFIG.marriage;
    const chips = tCfg.buildChips(y, state.realityStatus, report);
    el.quickAskRow.innerHTML = chips
      .map((q) => `<button type="button" class="quick-chip" data-quick-q="${escapeHtml(q)}">${escapeHtml(q)}</button>`)
      .join('');
  }

  function renderChatMessages() {
    el.chatMessages.innerHTML = state.chatHistory
      .map((msg) => {
        const isUser = msg.role === 'user';
        let bodyHtml = '';
        if (isUser) {
          bodyHtml = escapeHtml(msg.content);
        } else {
          if (msg.reasoning) {
            bodyHtml += `<details class="reasoning-details" ${msg.streaming && !msg.content ? 'open' : ''}>
              <summary>💭 深度推演过程（点击展开/收起）</summary>
              <div class="reasoning-body">${escapeHtml(msg.reasoning)}</div>
            </details>`;
          }
          bodyHtml += msg.content
            ? formatMarkdownLite(msg.content)
            : `<p style="color:#9C7D6E;">${msg.reasoning ? '正在整理最终解答…' : '正在连接大模型并推演你的命盘…'}</p>`;
          if (msg.streaming) {
            bodyHtml += '<span class="typing-cursor"></span>';
          }
        }
        return `
          <div class="chat-msg ${isUser ? 'is-user' : 'is-ai'}">
            <span class="chat-meta">${isUser ? '你' : escapeHtml(msg.source || '☀ 和光顾问')}</span>
            <div class="chat-bubble">${bodyHtml}</div>
          </div>`;
      })
      .join('');
    el.chatMessages.scrollTop = el.chatMessages.scrollHeight;
  }

  function resetWelcomeChat(chart, report) {
    const cfg = loadAiConfig();
    const hasCustomKey = Boolean(cfg.apiKey && cfg.baseUrl && cfg.model);
    const hasAI = hasCustomKey || state.hostedAi.enabled;
    const activeModel = hasCustomKey ? cfg.model : state.hostedAi.defaultModel;

    if (state.aiContext === 'pair' && state.currentPair) {
      const p = state.currentPair;
      el.aiWorkbenchTitle.textContent = `双人合盘深度问答 · ${p.chartA.input.name} ⇄ ${p.chartB.input.name}（${p.scene.name}）`;
      el.inputAiQuestion.placeholder = `直接问关于两人的细致问题，例如：我们${p.year}年适合领证/合伙吗？平时因为性格差异怎么磨合？`;
      state.chatHistory = [
        {
          role: 'assistant',
          source: hasAI ? `✨ ${activeModel} · 和光合盘顾问` : '💞 和光合盘顾问',
          content: hasAI
            ? `你好！已连接 **${activeModel}**，并加载好 **${p.chartA.input.name}（${p.chartA.fourPillarsText}）** 与 **${p.chartB.input.name}（${p.chartB.fourPillarsText}）** 的【${p.scene.name}】合盘（契合分 **${p.totalScore} 分**）及 **${p.year}年** 双人 12 流月同频数据。\n\n把你们在现实中遇到的具体细节告诉我，我来为你们做一对一深度合盘推演 ☀`
            : `已加载好 **${p.chartA.input.name}** 与 **${p.chartB.input.name}** 的【${p.scene.name}】精准合盘（综合 **${p.totalScore} 分**）。\n\n点上方快捷问题即可获得合盘参考，也可点右上角「⚙ 连接真实大模型」接入 DeepSeek 深度追问 ☀`
        }
      ];
      renderChatMessages();
      return;
    }

    el.aiWorkbenchTitle.textContent = `基于精准命盘直接提问 · 即时定制解答`;
    el.inputAiQuestion.placeholder = `直接输入细致问题，例如：${report.year}年我想边上班边做副业/在两个城市间纠结，怎么选更好？`;
    state.chatHistory = [
      {
        role: 'assistant',
        source: hasAI ? `✨ ${activeModel} · 和光顾问` : '☀ 和光顾问',
        content: hasAI
          ? `你好！已连接 **${activeModel}**，并加载好你的精准命盘 **${chart.fourPillarsText}**（${chart.analysis.patternName} · ${chart.analysis.strengthLevel}）与 **${report.year} ${report.ganZhi}年** 12 流月数据。\n\n你可以把任意细致具体的现实问题直接告诉我（比如职业抉择、感情细节、两个选项对比、具体某月安排），我会结合命盘一对一深度拆解 ☀`
          : `你好！我已经精准算好你的 **${chart.fourPillarsText}**（${chart.analysis.patternName} · ${chart.analysis.strengthLevel}）与 **${report.year} ${report.ganZhi}年** 12 流月数据。\n\n直接点上方快捷问题或输入你想问的领域即可获取分析；若需超细致长文深度追问，也可点右上角「⚙ 连接真实大模型」接入 DeepSeek ☀`
      }
    ];
    renderChatMessages();
  }

  function refreshPromptPreview(q) {
    const topicCtx = getActiveTopicContext();
    const hexInfo = state.currentHexagram;
    const zwInfo = state.currentZiWei;
    if (state.aiContext === 'pair' && state.currentPair) {
      el.aiPromptPreview.textContent = Synastry.buildPairSystemPrompt(state.currentPair, topicCtx, hexInfo) + (q ? `\n\n【用户提问】\n${q}` : '');
    } else if (state.currentChart && state.currentYearReport) {
      el.aiPromptPreview.textContent = Fortune.buildAIPrompt(state.currentChart, state.currentYearReport, q, topicCtx, hexInfo, zwInfo);
    }
  }

  function switchAiContext(ctx) {
    if (ctx === 'pair' && !state.currentPair) {
      runPairCalculation(true);
    }
    state.aiContext = ctx;
    el.btnAiCtxSingle.classList.toggle('active', ctx === 'single');
    el.btnAiCtxPair.classList.toggle('active', ctx === 'pair');
    if (state.currentChart && state.currentYearReport) {
      refreshPromptPreview(el.inputAiQuestion.value);
      renderQuickAskChips(state.currentYearReport);
      resetWelcomeChat(state.currentChart, state.currentYearReport);
    }
  }

  // 发送 LLM 请求（支持：1. 站长托管服务端 /api/chat 免 Key 流式透传；2. 用户自带 Key 浏览器直连 + 代理兜底）
  async function callLLMStream(cfg, payload, signal, onChunk, useHostedServer) {
    const isHttpOrigin = window.location.protocol === 'http:' || window.location.protocol === 'https:';

    async function doFetch(url, headers, bodyObj) {
      const resp = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(bodyObj),
        signal
      });
      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        throw new Error(`HTTP ${resp.status} ${errText.slice(0, 180)}`);
      }
      return resp;
    }

    let resp;
    if (useHostedServer) {
      resp = await doFetch(
        '/api/chat',
        { 'Content-Type': 'application/json' },
        {
          useHosted: true,
          accessCode: (el.inputAccessCode && el.inputAccessCode.value ? el.inputAccessCode.value.trim() : ''),
          payload
        }
      );
    } else {
      try {
        resp = await doFetch(
          cfg.baseUrl.trim(),
          {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cfg.apiKey.trim()}`
          },
          payload
        );
      } catch (directErr) {
        if (isHttpOrigin && directErr.name !== 'AbortError') {
          resp = await doFetch(
            '/api/chat',
            { 'Content-Type': 'application/json' },
            { targetUrl: cfg.baseUrl.trim(), apiKey: cfg.apiKey.trim(), payload: Object.assign({}, payload, { stream: false }) }
          );
        } else {
          throw directErr;
        }
      }
    }

    const contentType = (resp.headers.get('content-type') || '').toLowerCase();
    // 流式 SSE 响应解析
    if (contentType.includes('text/event-stream') && resp.body && resp.body.getReader) {
      const reader = resp.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line || !line.startsWith('data:')) continue;
          const dataStr = line.slice(5).trim();
          if (dataStr === '[DONE]') return;
          try {
            const json = JSON.parse(dataStr);
            const delta = json.choices && json.choices[0] && json.choices[0].delta;
            if (delta) {
              onChunk(delta.content || '', delta.reasoning_content || '');
            }
          } catch (e) {
            // 忽略半包
          }
        }
      }
      return;
    }

    // 非流式 JSON 兼容解析
    const data = await resp.json();
    const msg = data && data.choices && data.choices[0] && data.choices[0].message;
    if (!msg) throw new Error('接口返回格式异常');
    onChunk(msg.content || '', msg.reasoning_content || '');
  }

  async function submitAiQuestion(questionText) {
    const q = (questionText || '').trim();
    if (!q || !state.currentChart || !state.currentYearReport || state.isSendingAi) return;

    state.isSendingAi = true;
    state.hasAskedOnce = true;
    el.btnSendAi.classList.add('hidden');
    el.btnStopAi.classList.remove('hidden');
    el.inputAiQuestion.value = '';

    // 同步更新结构化 Prompt 抽屉
    refreshPromptPreview(q);

    const topicCtx = getActiveTopicContext();
    const displayQ = (topicCtx.realityStatus && !q.includes(topicCtx.realityStatus))
      ? `【${topicCtx.realityStatus}】${q}`
      : q;
    state.chatHistory.push({ role: 'user', content: displayQ });
    const cfg = loadAiConfig();
    const hasCustomKey = Boolean(cfg.apiKey && cfg.baseUrl && cfg.model);
    const useHostedServer = !hasCustomKey && state.hostedAi.enabled;
    const useExternalLLM = hasCustomKey || useHostedServer;
    const activeModel = hasCustomKey ? cfg.model.trim() : (state.hostedAi.defaultModel || 'deepseek-chat');
    const isPairCtx = state.aiContext === 'pair' && Boolean(state.currentPair);

    const thinkingIdx = state.chatHistory.length;
    state.chatHistory.push({
      role: 'assistant',
      source: useExternalLLM ? `✨ ${activeModel}${isPairCtx ? ' · 合盘' : ''}` : (isPairCtx ? '💞 内置合盘顾问' : '☀ 内置专项顾问'),
      content: '',
      reasoning: '',
      streaming: true
    });
    renderChatMessages();

    const controller = new AbortController();
    state.abortController = controller;

    try {
      const hexInfo = state.currentHexagram;
      if (useExternalLLM) {
        const systemPrompt = isPairCtx
          ? Synastry.buildPairSystemPrompt(state.currentPair, topicCtx, hexInfo)
          : Fortune.buildSystemPrompt(state.currentChart, state.currentYearReport, topicCtx, hexInfo, state.currentZiWei);
        // 携带最近 8 条真实多轮对话（跳过索引0欢迎语）
        const recentMsgs = state.chatHistory
          .slice(1, thinkingIdx)
          .slice(-8)
          .map((m) => ({ role: m.role, content: m.content }));

        const isReasoner = activeModel.toLowerCase().includes('reasoner');
        const payload = {
          model: activeModel,
          messages: [
            { role: 'system', content: systemPrompt },
            ...recentMsgs
          ],
          stream: true
        };
        if (!isReasoner) {
          payload.temperature = 0.7;
        }

        let rafPending = false;
        const scheduleRender = () => {
          if (rafPending) return;
          rafPending = true;
          requestAnimationFrame(() => {
            rafPending = false;
            renderChatMessages();
          });
        };

        await callLLMStream(cfg, payload, controller.signal, (contentDelta, reasonDelta) => {
          if (reasonDelta) state.chatHistory[thinkingIdx].reasoning += reasonDelta;
          if (contentDelta) state.chatHistory[thinkingIdx].content += contentDelta;
          scheduleRender();
        }, useHostedServer);

        state.chatHistory[thinkingIdx].streaming = false;
        if (!state.chatHistory[thinkingIdx].content) {
          state.chatHistory[thinkingIdx].content = '（模型未返回内容，请检查模型名称或余额后重试）';
        }
      } else {
        await new Promise((r) => setTimeout(r, 200));
        state.chatHistory[thinkingIdx] = {
          role: 'assistant',
          source: isPairCtx ? '💞 内置合盘顾问（未配置大模型 Key）' : '☀ 内置专项顾问（八字×易经×道家）',
          content: isPairCtx
            ? Synastry.answerPairLocally(state.currentPair, q, topicCtx, hexInfo)
            : Fortune.answerQuestionLocally(state.currentChart, state.currentYearReport, q, topicCtx, hexInfo),
          streaming: false
        };
      }
    } catch (err) {
      state.chatHistory[thinkingIdx].streaming = false;
      if (err.name === 'AbortError') {
        if (!state.chatHistory[thinkingIdx].content) {
          state.chatHistory[thinkingIdx].content = '已停止本次生成。';
        }
      } else {
        const hexInfo = state.currentHexagram;
        const fallbackAnswer = isPairCtx
          ? Synastry.answerPairLocally(state.currentPair, q, topicCtx, hexInfo)
          : Fortune.answerQuestionLocally(state.currentChart, state.currentYearReport, q, topicCtx, hexInfo);
        state.chatHistory[thinkingIdx] = {
          role: 'assistant',
          source: '☀ 内置专项顾问（连接异常已兜底）',
          content: `> 连接大模型失败：**${err.message}**。\n> 常见排查：① 确认 API Key 未多复制空格且账户有余额；② 若在本地双击 HTML 遇浏览器跨域拦截，打开在线版或双击 \`启动和光日日签.bat\` 即可解决。\n\n以下先由内置专项顾问为你提供参考：\n\n${fallbackAnswer}`,
          streaming: false
        };
      }
    } finally {
      state.isSendingAi = false;
      state.abortController = null;
      el.btnSendAi.classList.remove('hidden');
      el.btnStopAi.classList.add('hidden');
      renderChatMessages();
    }
  }

  function renderAIPrompt(chart, report) {
    refreshPromptPreview(el.inputAiQuestion.value);
    renderQuickAskChips(report);
    resetWelcomeChat(chart, report);
  }

  // ---------------- 双人和光合盘：录入、计算、可视化与分享卡 ----------------
  function getSelectedGenderB() {
    const checked = document.querySelector('input[name="genderB"]:checked');
    return checked ? checked.value : 'male';
  }

  function setSelectedGenderB(val) {
    const radio = document.querySelector(`input[name="genderB"][value="${val}"]`);
    if (radio) radio.checked = true;
  }

  function updateLeapControlB() {
    if (state.calendarTypeB === 'solar') {
      el.leapBWrap.classList.add('disabled');
      el.inputBLeap.checked = false;
      return;
    }
    const y = Number(el.inputBYear.value);
    const m = Number(el.inputBMonth.value);
    const lm = Cal.getLeapMonth(y);
    if (lm > 0 && lm === m) {
      el.leapBWrap.classList.remove('disabled');
    } else {
      el.leapBWrap.classList.add('disabled');
      el.inputBLeap.checked = false;
    }
  }

  function switchCalendarTypeB(nextType) {
    if (state.calendarTypeB === nextType) return;
    const y = Number(el.inputBYear.value);
    const m = Number(el.inputBMonth.value);
    const d = Number(el.inputBDay.value);
    const isLeap = el.inputBLeap.checked;

    try {
      if (nextType === 'solar') {
        const s = Cal.lunarToSolar(y, m, d, isLeap);
        el.inputBYear.value = s.year;
        el.inputBMonth.value = s.month;
        el.inputBDay.value = s.day;
      } else {
        const l = Cal.solarToLunar(y, m, d);
        el.inputBYear.value = l.year;
        el.inputBMonth.value = l.month;
        el.inputBDay.value = l.day;
        state.calendarTypeB = 'lunar';
        updateLeapControlB();
        el.inputBLeap.checked = l.isLeap;
      }
    } catch (e) {
      // 忽略暂未合法日期
    }
    state.calendarTypeB = nextType;
    el.btnBCalLunar.classList.toggle('active', nextType === 'lunar');
    el.btnBCalSolar.classList.toggle('active', nextType === 'solar');
    updateLeapControlB();
    updateBirthSummaryUI('B');
  }

  function renderCityDropdownB(keyword) {
    el.cityBDropdown.innerHTML = buildCityDropdownHtml(keyword);
    el.cityBDropdown.classList.remove('hidden');
  }

  function renderPersonASummary(chart) {
    if (!chart) {
      el.pairPersonASummary.innerHTML = `
        <div style="font-size:13.5px;color:var(--ink-sub);padding:12px 0;">
          请先填写你的出生信息，系统会自动同步到这里。
        </div>
      `;
      return;
    }
    const sexPlain = chart.input.gender === 'male' ? '男生' : '女生';
    el.pairPersonASummary.innerHTML = `
      <div class="person-a-name">${escapeHtml(chart.input.name)} · ${sexPlain}</div>
      <div style="font-size:13px;color:var(--ink-sub);line-height:1.65;">
        农历 ${escapeHtml(chart.lunarText)}<br/>
        出生地：${escapeHtml(chart.input.cityName)}
      </div>
      <div style="font-size:12.5px;color:var(--blue-main);background:var(--blue-mist);padding:9px 12px;border-radius:12px;margin-top:6px;">
        🔋 你的日常充电法：${escapeHtml(getRechargePlainText(chart.analysis.favorable))}
      </div>
    `;
  }

  function readPairInputB() {
    const cityText = (el.inputBCity.value || '').trim();
    let lon = parseFloat(el.inputBLon.value);
    let tzMeridian = state.tzMeridianB;
    if (isNaN(lon) && cityText) {
      const matched = Cities.findByName(cityText);
      if (matched) {
        lon = matched.lon;
        tzMeridian = matched.tzMeridian || 120;
        el.inputBCity.value = matched.label;
        el.inputBLon.value = matched.lon.toFixed(2);
        state.tzMeridianB = tzMeridian;
      }
    }
    return {
      name: (el.inputBName.value || '').trim() || '对方',
      calendarType: state.calendarTypeB,
      year: parseInt(el.inputBYear.value, 10),
      month: parseInt(el.inputBMonth.value, 10),
      day: parseInt(el.inputBDay.value, 10),
      isLeap: state.calendarTypeB === 'lunar' && el.inputBLeap.checked,
      hour: el.inputBHour.value === '' ? 12 : parseInt(el.inputBHour.value, 10),
      minute: el.inputBMinute.value === '' ? 0 : parseInt(el.inputBMinute.value, 10),
      gender: getSelectedGenderB(),
      cityName: cityText || '东经 120° 标准时',
      longitude: isNaN(lon) ? 120.0 : lon,
      tzMeridian: tzMeridian,
      useTrueSolarTime: el.inputBUseTST.checked
    };
  }

  function runPairCalculation(silent) {
    if (!state.currentChart) {
      if (!silent) showToast('请先在「个人命盘」页填入甲方出生信息');
      return;
    }
    const inputB = readPairInputB();
    const errB = validateBirthFields(inputB, '对方');
    if (errB) {
      if (!silent) showToast(errB);
      return;
    }
    const pairYear = Number(el.inputPairYear.value) || state.targetYear || 2027;
    try {
      const chartB = Bazi.calculateChart(inputB);
      const pair = Synastry.analyzePair(state.currentChart, chartB, state.pairScene, pairYear);
      state.currentPair = pair;
      renderPairAll(pair);
      renderPainPointCards();
      if (state.letterScene === 'pair') renderDecisionLetter();
      updateVisibilityStates();
      if (state.aiContext === 'pair') {
        refreshPromptPreview(el.inputAiQuestion.value);
        renderQuickAskChips(state.currentYearReport);
        resetWelcomeChat(state.currentChart, state.currentYearReport);
      }
      if (!silent) {
        showToast(`合盘完成！综合契合分 ${pair.totalScore} 分`);
      }
    } catch (err) {
      if (!silent) showToast('对方生辰日期有误：' + err.message);
    }
  }

  function renderPairAll(pair) {
    const a = pair.chartA;
    const b = pair.chartB;

    const renderMiniSide = (chart, cls, tagText) => {
      const p = chart.pillars;
      return `
        <div class="hero-side-card ${cls}">
          <span class="person-tag ${cls === 'side-a' ? 'tag-a' : 'tag-b'}">${tagText}</span>
          <div class="hero-side-name">
            <span>${escapeHtml(chart.input.name)}</span>
            <small style="font-size:12px;color:#8A6B5C;font-weight:700;">${chart.genderLabel}</small>
          </div>
          <div class="mini-pillars-row">
            ${[p.year, p.month, p.day, p.hour]
              .map(
                (x, i) => `
                <div class="mini-pillar" style="${i === 2 ? 'background:#EBF3FA;border-color:#0062AD;' : ''}">
                  <small>${x.tenGod}</small>
                  <strong style="color:${Bazi.ELEMENT_COLORS[x.stemElement]}">${x.stemText}</strong><strong style="color:${Bazi.ELEMENT_COLORS[x.branchElement]}">${x.branchText}</strong>
                </div>`
              )
              .join('')}
          </div>
          <div class="hero-side-meta">
            <span>格局：<strong>${chart.analysis.patternName}</strong></span>
            <span>喜用：<strong>${chart.analysis.favorable.join('、')}</strong></span>
          </div>
        </div>
      `;
    };

    // 1. 英雄卡
    el.pairHeroCard.innerHTML = `
      <div class="pair-hero-grid">
        ${renderMiniSide(a, 'side-a', '甲方')}
        <div class="hero-center-score">
          <span class="pill pill-coral">${pair.scene.badge}</span>
          <div class="score-orb">
            <strong>${pair.totalScore}</strong>
            <span>综合契合分</span>
          </div>
          <div class="hero-level-title">${pair.levelTitle}</div>
          <p class="hero-level-sub">${pair.levelSubtitle}</p>
          <div class="hero-cta-row">
            <button type="button" class="btn btn-sun" id="btnAskAiPair">✨ 让 AI 深度解合盘</button>
            <button type="button" class="btn btn-sun-outline" id="btnExportPairCard">🖼 生成合盘分享卡</button>
          </div>
        </div>
        ${renderMiniSide(b, 'side-b', '乙方')}
      </div>
    `;

    // 2. 五维量化进度条
    el.pairDimensionsBox.innerHTML = pair.dimensions
      .map(
        (d) => `
        <div class="el-bar-row" style="grid-template-columns:126px 1fr 48px;">
          <div class="el-bar-label" style="color:var(--text-main);font-size:13px;">${d.label}</div>
          <div class="el-bar-track">
            <div class="el-bar-fill" style="width:${d.score}%;background:${d.color};"></div>
          </div>
          <div class="el-bar-pct" style="color:#0A0A0A;font-weight:900;">${d.score}分</div>
        </div>`
      )
      .join('');

    // 3. 五行双向滋养
    const comp = pair.complement;
    el.pairCompTag.textContent = comp.tag;
    el.pairComplementBox.innerHTML = `
      <div class="comp-flow-grid">
        <div class="comp-flow-tile">
          <div class="comp-flow-title">${escapeHtml(a.input.name)} ➔ 滋养 ${escapeHtml(b.input.name)}</div>
          <div class="comp-flow-score">${comp.aToB}<span style="font-size:13px;margin-left:2px;">分</span></div>
          <div class="comp-flow-desc">乙方喜【${comp.bFav.join('、')}】，甲方命局占比约 ${comp.aHasBFavPct}%</div>
        </div>
        <div class="comp-flow-tile">
          <div class="comp-flow-title">${escapeHtml(b.input.name)} ➔ 滋养 ${escapeHtml(a.input.name)}</div>
          <div class="comp-flow-score" style="color:#545C68;">${comp.bToA}<span style="font-size:13px;margin-left:2px;">分</span></div>
          <div class="comp-flow-desc">甲方喜【${comp.aFav.join('、')}】，乙方命局占比约 ${comp.bHasAFavPct}%</div>
        </div>
      </div>
      <div class="comp-summary-box">${comp.summary}</div>
    `;

    // 4. 日柱感应与四柱交叉关系
    const combinedSignals = [
      ...pair.dayPillar.signals.map((s) => ({
        badge: '日柱',
        level: s.tone === 'good' ? 'positive' : s.tone === 'info' ? 'highlight' : s.tone,
        title: s.label,
        desc: s.desc
      })),
      ...pair.crossRel.list.map((r) => ({
        badge: r.scope.slice(0, 4),
        level: r.level,
        title: r.title,
        desc: r.desc
      }))
    ];
    el.pairCrossList.innerHTML = combinedSignals
      .slice(0, 7)
      .map(
        (item) => `
        <div class="rel-item">
          <span class="rel-badge rel-${item.level}">${item.badge}</span>
          <div><strong>${item.title}</strong><span style="color:#6E5245;margin-left:6px;">${item.desc}</span></div>
        </div>`
      )
      .join('');

    // 5. 十神分工
    const r = pair.roles;
    el.pairRolesBox.innerHTML = `
      <div class="roles-stack">
        <div class="role-pill-card">🧡 ${r.aRoleText}</div>
        <div class="role-pill-card">💙 ${r.bRoleText}</div>
        <div class="comp-summary-box"><strong>💡 协作与相处建议：</strong>${r.advice}</div>
      </div>
    `;

    // 6. 闪光点与避坑指南（柔和三色）
    el.pairAdviceGrid.innerHTML = `
      <div class="insight-tile" style="background:#F3F8FC;">
        <h4 style="color:#1668B2;">☀ 关系三大闪光点</h4>
        <ul style="padding-left:18px;font-size:13.2px;color:#4E5866;display:flex;flex-direction:column;gap:6px;">
          ${pair.highlights.map((h) => `<li>${h}</li>`).join('')}
        </ul>
      </div>
      <div class="insight-tile" style="background:#FBF6EC;">
        <h4 style="color:#232A34;">🛡 磨合雷区与化解指南</h4>
        <ul style="padding-left:18px;font-size:13.2px;color:#545C68;display:flex;flex-direction:column;gap:6px;">
          ${pair.cautions.map((c) => `<li>${c}</li>`).join('')}
        </ul>
      </div>
    `;

    // 7. 双人同频 12 流月叠加曲线（钴蓝 × 柔炭墨双曲线）
    const tm = pair.timing;
    el.pairTimingTitle.textContent = `${tm.year} ${tm.ganZhi}年 · 双人 12 流月能量叠加曲线`;
    el.pairTimingLegend.innerHTML = `
      <span><i class="dot" style="background:#1668B2"></i>${escapeHtml(a.input.name)}</span>
      <span><i class="dot" style="background:#4B5563"></i>${escapeHtml(b.input.name)}</span>
    `;
    renderPairTimingSvg(tm.pairedMonths);

    el.pairMonthsStrip.innerHTML = tm.pairedMonths
      .map(
        (m) => `
        <div class="pair-m-chip is-${m.status}">
          <strong>${m.lunarName} ${m.text}</strong>
          <div style="font-size:10.5px;color:#848B96;">${m.solarRange}</div>
          <div class="pair-m-scores">
            <span style="color:#1668B2;">甲 ${m.scoreA}</span> · <span style="color:#4B5563;">乙 ${m.scoreB}</span>
          </div>
          <div class="pair-m-status">${m.statusLabel}</div>
        </div>`
      )
      .join('');
  }

  function renderPairTimingSvg(pairedMonths) {
    const W = 920;
    const H = 200;
    const padL = 36;
    const padR = 26;
    const padT = 22;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const toPt = (score, i) => ({
      x: padL + (i / (pairedMonths.length - 1)) * plotW,
      y: padT + (1 - Math.max(0, Math.min(1, (score - 20) / 80))) * plotH
    });

    const ptsA = pairedMonths.map((m, i) => ({ ...toPt(m.scoreA, i), m }));
    const ptsB = pairedMonths.map((m, i) => ({ ...toPt(m.scoreB, i), m }));

    const buildPath = (pts) => {
      let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const cx = ((pts[i].x + pts[i + 1].x) / 2).toFixed(1);
        d += ` C ${cx} ${pts[i].y.toFixed(1)}, ${cx} ${pts[i + 1].y.toFixed(1)}, ${pts[i + 1].x.toFixed(1)} ${pts[i + 1].y.toFixed(1)}`;
      }
      return d;
    };

    const grid = [80, 60, 40]
      .map((val) => {
        const y = padT + (1 - (val - 20) / 80) * plotH;
        return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#E4DAC8" stroke-dasharray="4 4" />
                <text x="6" y="${(y + 4).toFixed(1)}" font-size="11" font-weight="600" fill="#848B96">${val}</text>`;
      })
      .join('');

    const peakBands = pairedMonths
      .map((m, i) => {
        if (m.status !== 'peak') return '';
        const x = padL + (i / (pairedMonths.length - 1)) * plotW;
        return `<rect x="${(x - 16).toFixed(1)}" y="${padT}" width="32" height="${plotH}" rx="10" fill="#1668B2" fill-opacity="0.09" />`;
      })
      .join('');

    const dotsA = ptsA
      .map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="#FFFDF9" stroke="#1668B2" stroke-width="2.5" />`)
      .join('');
    const dotsB = ptsB
      .map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="#FFFDF9" stroke="#4B5563" stroke-width="2.5" />`)
      .join('');

    const xLabels = pairedMonths
      .map((m, i) => {
        const x = padL + (i / (pairedMonths.length - 1)) * plotW;
        return `<text x="${x.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#545C68">${m.lunarName}(${m.text})</text>`;
      })
      .join('');

    el.pairTimingSvg.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="双人12流月叠加趋势图">
        ${peakBands}
        ${grid}
        <path d="${buildPath(ptsA)}" fill="none" stroke="#1668B2" stroke-width="2.6" stroke-linecap="round" />
        <path d="${buildPath(ptsB)}" fill="none" stroke="#4B5563" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="6 4" />
        ${dotsA}
        ${dotsB}
        ${xLabels}
      </svg>
    `;
  }

  // ---------------- 柔和三色色卡海报：双人合盘 PNG（仅奶油 + 钴蓝 + 柔炭墨） ----------------
  function drawPairShareCard(pair) {
    const canvas = el.shareCanvas;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;

    ctx.fillStyle = '#1668B2';
    ctx.fillRect(0, 0, W, H);

    roundRect(ctx, 40, 40, W - 80, H - 80, 26);
    ctx.fillStyle = '#FAF2E3';
    ctx.fill();

    // 顶部钴蓝圆角画幅 + 标志性灵动大眼（严格三色）
    roundRect(ctx, 70, 70, W - 140, 310, 20);
    ctx.fillStyle = '#1668B2';
    ctx.fill();

    ctx.fillStyle = '#FAF2E3';
    ctx.beginPath(); ctx.arc(W / 2 - 92, 224, 90, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W / 2 + 92, 228, 90, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#202630';
    ctx.beginPath(); ctx.arc(W / 2 - 64, 200, 35, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W / 2 + 118, 206, 35, 0, Math.PI * 2); ctx.fill();

    // 标本大号字标
    ctx.fillStyle = '#202630';
    ctx.font = '900 54px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(`#1668B2 · ${pair.totalScore}分`, 70, 464);

    ctx.font = '700 26px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`${pair.chartA.input.name} × ${pair.chartB.input.name} · ${pair.levelTitle}`, 70, 510);

    // 双方四柱柔和圆角卡片
    const drawSoftSwatch = (chart, x, y, bgColor, txtColor, label) => {
      roundRect(ctx, x, y, 294, 126, 16);
      ctx.fillStyle = bgColor;
      ctx.fill();
      ctx.fillStyle = txtColor;
      ctx.font = 'bold 17px "PingFang SC", sans-serif';
      ctx.fillText(`${label} · ${chart.input.name}`, x + 18, y + 34);
      ctx.font = '800 28px "PingFang SC", sans-serif';
      ctx.fillText(chart.fourPillarsText, x + 18, y + 78);
      ctx.font = '600 16px "PingFang SC", sans-serif';
      ctx.fillText(`${chart.analysis.patternName} · 喜${chart.analysis.favorable.join('/')}`, x + 18, y + 108);
    };
    drawSoftSwatch(pair.chartA, 70, 540, '#1668B2', '#FFFDF9', '甲方');
    drawSoftSwatch(pair.chartB, 386, 540, '#2B333E', '#FFFDF9', '乙方');

    // 五维柔条（纯蓝阶梯）
    pair.dimensions.forEach((d, i) => {
      const yy = 700 + i * 38;
      ctx.fillStyle = '#232A34';
      ctx.font = '600 17px "PingFang SC", sans-serif';
      ctx.fillText(d.label, 70, yy + 15);
      roundRect(ctx, 238, yy + 4, 340, 12, 6);
      ctx.fillStyle = '#ECE4D5';
      ctx.fill();
      roundRect(ctx, 238, yy + 4, Math.max(16, (340 * d.score) / 100), 12, 6);
      ctx.fillStyle = d.color;
      ctx.fill();
      ctx.fillStyle = '#545C68';
      ctx.font = '700 17px "Helvetica Neue", Arial, sans-serif';
      ctx.fillText(`${d.score}`, 594, yy + 15);
    });

    const bestStr = pair.timing.bestShared.map((m) => `${m.lunarName}(${m.solarRange})`).join(' · ');
    ctx.fillStyle = '#1668B2';
    ctx.font = '700 18px "PingFang SC", sans-serif';
    ctx.fillText(`${pair.year} 共振高光月：${bestStr}`, 70, 930);

    ctx.fillStyle = '#545C68';
    ctx.font = '600 17px "Helvetica Neue", "PingFang SC", sans-serif';
    ctx.fillText(`SolarBazi · ${pair.scene.name}`, 70, 984);
  }

  function switchAppMode(mode) {
    if (mode === 'pair') {
      switchMainPage('pair');
    } else {
      switchMainPage(state.activePage === 'pair' ? 'dao' : state.activePage);
    }
  }

  // ---------------- Canvas 生成柔和三色色卡个人海报 PNG（仅钴蓝 + 奶油 + 柔炭墨） ----------------
  function drawShareCard(chart, report) {
    const canvas = el.shareCanvas;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;

    // 严格三色：#1668B2 钴蓝 + #FAF2E3 奶油 + #202630 柔炭黑
    ctx.fillStyle = '#1668B2';
    ctx.fillRect(0, 0, W, H);

    roundRect(ctx, 40, 40, W - 80, H - 80, 26);
    ctx.fillStyle = '#FAF2E3';
    ctx.fill();

    // 上半区圆角钴蓝画幅 + 俏皮大眼（完美呼应参考图三色气质）
    roundRect(ctx, 70, 70, W - 140, 366, 20);
    ctx.fillStyle = '#1668B2';
    ctx.fill();

    ctx.fillStyle = '#FAF2E3';
    ctx.beginPath(); ctx.arc(W / 2 - 104, 250, 102, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W / 2 + 104, 254, 102, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#202630';
    ctx.beginPath(); ctx.arc(W / 2 - 72, 222, 40, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W / 2 + 134, 228, 40, 0, Math.PI * 2); ctx.fill();

    // 右上角奶油柔胶囊分值
    roundRect(ctx, W - 224, 92, 132, 42, 21);
    ctx.fillStyle = '#FAF2E3';
    ctx.fill();
    ctx.fillStyle = '#1668B2';
    ctx.font = '800 20px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(`${report.year} · ${report.eval.score}分`, W - 208, 120);

    // 标本大号字标
    ctx.fillStyle = '#202630';
    ctx.font = '900 62px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('#1668B2', 70, 522);

    ctx.font = '700 28px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`${chart.input.name} · ${chart.pillars.day.text}日主 · ${chart.analysis.patternName}`, 70, 568);

    ctx.fillStyle = '#545C68';
    ctx.font = '600 20px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`${report.year} ${report.ganZhi}年：${report.theme.headline}${report.isSwitchYear ? ' · 十年换运年' : ''}`, 70, 606);

    // 四柱柔和圆角条（三色阶梯）
    const pList = [chart.pillars.year, chart.pillars.month, chart.pillars.day, chart.pillars.hour];
    pList.forEach((p, idx) => {
      const bx = 70 + idx * 156;
      const by = 636;
      roundRect(ctx, bx, by, 142, 112, 16);
      ctx.fillStyle = idx === 2 ? '#1668B2' : '#FFFDF9';
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = idx === 2 ? '#E9F2FA' : '#848B96';
      ctx.font = '600 16px "PingFang SC", sans-serif';
      ctx.fillText(`${p.name} · ${p.tenGod}`, bx + 71, by + 30);
      ctx.fillStyle = idx === 2 ? '#FFFDF9' : '#232A34';
      ctx.font = '800 42px "PingFang SC", sans-serif';
      ctx.fillText(p.text, bx + 71, by + 86);
    });
    ctx.textAlign = 'left';

    // 12流月极简三色圆角柱图
    const barBaseY = 886;
    report.months.forEach((m, i) => {
      const x = 74 + i * 50.5;
      const h = Math.max(18, Math.round(((m.score - 20) / 80) * 86));
      roundRect(ctx, x, barBaseY - h, 34, h, 8);
      ctx.fillStyle = m.score >= 76 ? '#1668B2' : m.score <= 56 ? '#C9C2B6' : '#7BAAD4';
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#545C68';
      ctx.font = '600 14px "Helvetica Neue", sans-serif';
      ctx.fillText(`${m.index}月`, x + 17, barBaseY + 22);
    });
    ctx.textAlign = 'left';

    const bestStr = report.bestMonths.map((m) => `${m.lunarName}(${m.solarRange})`).join(' · ');
    const zwLine = state.currentZiWei ? `紫微${state.currentZiWei.ju.name} · 命宫${state.currentZiWei.mingStarsLabel}` : '';
    const hexLine = state.currentHexagram && state.currentHexagram.hex ? `易经【${state.currentHexagram.hex.ben.name}→${state.currentHexagram.hex.bian.name}】` : '';
    ctx.fillStyle = '#1668B2';
    ctx.font = '700 17px "PingFang SC", sans-serif';
    ctx.fillText(`喜用：${chart.analysis.favorable.join('/')}  ｜  高光月：${bestStr}`, 70, 938);

    if (zwLine || hexLine) {
      ctx.fillStyle = '#232A34';
      ctx.font = '600 15.5px "PingFang SC", sans-serif';
      ctx.fillText([zwLine, hexLine].filter(Boolean).join('  ｜  '), 70, 968);
    }

    ctx.fillStyle = '#545C68';
    ctx.font = '600 16px "Helvetica Neue", "PingFang SC", sans-serif';
    ctx.fillText('SolarBazi · 和光日日签（道家 · 易经 · 八字 · 紫微）', 70, 998);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ---------------- 事件绑定 ----------------
  function bindEvents() {
    el.btnCalLunar.addEventListener('click', () => switchCalendarType('lunar'));
    el.btnCalSolar.addEventListener('click', () => switchCalendarType('solar'));

    el.inputYear.addEventListener('input', updateLeapControl);
    el.inputMonth.addEventListener('input', updateLeapControl);

    // 城市搜索联想（点击自动全选方便直接重新输入，失焦按输入内容自动匹配）
    el.inputCity.addEventListener('focus', () => {
      el.inputCity.select();
      renderCityDropdown('');
    });
    el.inputCity.addEventListener('input', () => renderCityDropdown(el.inputCity.value));
    el.cityDropdown.addEventListener('click', (e) => {
      const item = e.target.closest('.city-item[data-lon]');
      if (!item) return;
      el.inputCity.value = item.dataset.label;
      el.inputLon.value = Number(item.dataset.lon).toFixed(2);
      state.tzMeridian = Number(item.dataset.tz) || 120;
      el.cityDropdown.classList.add('hidden');
      updateBirthSummaryUI('A');
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.city-combo')) {
        el.cityDropdown.classList.add('hidden');
        el.cityBDropdown.classList.add('hidden');
      }
    });

    // 出生时间优雅选择器（支持个人与合盘乙方，农历精确显示 ****年**月 初**）
    if (el.btnOpenBirthPicker) {
      el.btnOpenBirthPicker.addEventListener('click', () => openBirthPicker('A'));
    }
    if (el.btnOpenPairBirthPicker) {
      el.btnOpenPairBirthPicker.addEventListener('click', () => openBirthPicker('B'));
    }
    if (el.birthPickerModal) {
      el.birthPickerModal.addEventListener('click', (e) => {
        if (e.target.dataset.closePicker === 'true') closeBirthPicker();
      });
    }
    if (el.pickerCalLunar) el.pickerCalLunar.addEventListener('click', () => switchPickerCalendar('lunar'));
    if (el.pickerCalSolar) el.pickerCalSolar.addEventListener('click', () => switchPickerCalendar('solar'));
    if (el.pickYear) {
      el.pickYear.addEventListener('change', () => {
        const y = Number(el.pickYear.value);
        populatePickerMonths(y, state.pickerCal, el.pickMonth.value);
        populatePickerDays(y, el.pickMonth.value, state.pickerCal, el.pickDay.value);
        refreshPickerPreview();
      });
    }
    if (el.pickMonth) {
      el.pickMonth.addEventListener('change', () => {
        populatePickerDays(Number(el.pickYear.value), el.pickMonth.value, state.pickerCal, el.pickDay.value);
        refreshPickerPreview();
      });
    }
    if (el.pickDay) el.pickDay.addEventListener('change', refreshPickerPreview);
    if (el.pickHour) el.pickHour.addEventListener('change', refreshPickerPreview);
    if (el.pickMinute) el.pickMinute.addEventListener('change', refreshPickerPreview);
    if (el.btnConfirmBirthPicker) el.btnConfirmBirthPicker.addEventListener('click', confirmBirthPicker);

    // 表单提交排盘（按保存开关自动本机归档，并平滑展开顶部 4 栏工作区）
    el.form.addEventListener('submit', (e) => {
      e.preventDefault();
      const previewInput = readFormInput();
      const errMsg = validateBirthFields(previewInput, '');
      if (errMsg) {
        showToast('请先点「出生时间」选好你的出生日期 ☀');
        openBirthPicker('A');
        return;
      }
      if (el.chkAutoSaveProfile && el.chkAutoSaveProfile.checked) {
        const list = loadProfiles();
        const existingIdx = list.findIndex((p) => p.name === previewInput.name);
        if (existingIdx >= 0) list[existingIdx] = previewInput;
        else list.unshift(previewInput);
        saveProfiles(list);
        renderProfileSelect();
      }
      playRitualReveal(`按 ${previewInput.cityName} 自动校准时间 · 正在为你生成今日和光…`, () => {
        if (runCalculation(false)) {
          switchMainPage('dao');
          switchBaziSubTab('core');
          showToast('已生成你的今日和光 ☀ 顶部可随时切换四个页面');
        }
      });
    });
    el.btnResetSingle.addEventListener('click', resetSingleForm);
    el.btnResetPairB.addEventListener('click', resetPairFormB);

    const openEditIntake = () => {
      state.isEditingIntake = true;
      closeAiDrawer();
      updateBirthSummaryUI('A');
      updateVisibilityStates();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    if (el.btnEditProfile) el.btnEditProfile.addEventListener('click', openEditIntake);
    if (el.btnMobileEditProfile) el.btnMobileEditProfile.addEventListener('click', openEditIntake);
    if (el.btnTimeUnknown) {
      el.btnTimeUnknown.addEventListener('click', () => {
        if (el.pickHour) el.pickHour.value = '12';
        if (el.pickMinute) el.pickMinute.value = '0';
        refreshPickerPreview();
        showToast('已按中午 12:00 估算，点右上角「确定」即可 ☀');
      });
    }
    if (el.btnCancelEdit) {
      el.btnCancelEdit.addEventListener('click', () => {
        if (!state.currentChart) return;
        state.isEditingIntake = false;
        updateVisibilityStates();
      });
    }

    // 主导航 5 大独立分页切换 & 每页底部“下一幕 →”引导按钮
    if (el.primaryNav) {
      el.primaryNav.addEventListener('click', (e) => {
        const tab = e.target.closest('.primary-nav-tab[data-page]');
        if (!tab) return;
        switchMainPage(tab.dataset.page);
      });
    }
    if (el.workspaceStage) {
      el.workspaceStage.addEventListener('click', (e) => {
        const nextBtn = e.target.closest('[data-goto-page]');
        if (!nextBtn) return;
        switchMainPage(nextBtn.dataset.gotoPage);
      });
    }

    // 八字命盘内部 3 个清晰子页切换
    if (el.baziSubTabs) {
      el.baziSubTabs.addEventListener('click', (e) => {
        const tab = e.target.closest('.bazi-subtab[data-bazisub]');
        if (!tab) return;
        switchBaziSubTab(tab.dataset.bazisub);
      });
    }
    if (el.btnBaziAskAi) {
      el.btnBaziAskAi.addEventListener('click', () => openAiDrawer('single'));
    }

    // 右下角悬浮 AI 按钮 & 侧滑抽屉开关
    if (el.aiFab) {
      el.aiFab.addEventListener('click', () => openAiDrawer(state.activePage === 'letter' && state.letterScene === 'pair' && state.currentPair ? 'pair' : 'single'));
    }
    if (el.aiDrawerBackdrop) {
      el.aiDrawerBackdrop.addEventListener('click', closeAiDrawer);
    }
    if (el.btnCloseAiDrawer) {
      el.btnCloseAiDrawer.addEventListener('click', closeAiDrawer);
    }

    // 紫微斗数十二宫点选联动高亮三方四正
    if (el.ziweiBoard) {
      el.ziweiBoard.addEventListener('click', (e) => {
        const cell = e.target.closest('[data-zw-branch]');
        if (!cell || !state.currentChart) return;
        state.selectedZiWeiBranch = Number(cell.dataset.zwBranch);
        renderZiWeiSection(state.currentChart);
      });
    }

    // 首屏四大痛点决策卡片点击直达对应页面（眼前起卦直达第 2 栏易经 64 卦，其余直达第 3 栏专属决策信）
    if (el.painPointGrid) {
      el.painPointGrid.addEventListener('click', (e) => {
        const tile = e.target.closest('[data-open-letter]');
        if (!tile) return;
        const targetScene = tile.dataset.openLetter;
        if (targetScene === 'iching') {
          switchMainPage('iching');
          return;
        }
        state.letterScene = targetScene;
        switchMainPage('letter');
      });
    }

    // 整月万年历折叠/展开开关
    if (el.almanacCollapseToggle) {
      el.almanacCollapseToggle.addEventListener('click', () => toggleAlmanacDrawer());
      el.almanacCollapseToggle.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleAlmanacDrawer();
        }
      });
    }

    // 第二层《专属决策信》四大场景切换、现实状态勾选、本地生成与 DeepSeek 深度精写
    if (el.letterSceneTabs) {
      el.letterSceneTabs.addEventListener('click', (e) => {
        const tab = e.target.closest('[data-letter-scene]');
        if (!tab) return;
        switchLetterScene(tab.dataset.letterScene);
      });
    }
    if (el.letterRealityOptions) {
      el.letterRealityOptions.addEventListener('click', (e) => {
        const pill = e.target.closest('[data-lreality]');
        if (!pill) return;
        const val = pill.dataset.lreality;
        state.letterReality = state.letterReality === val ? '' : val;
        renderLetterRealityPills(state.letterScene);
        renderDecisionLetter();
      });
    }
    if (el.btnGenLetterLocal) {
      el.btnGenLetterLocal.addEventListener('click', () => {
        renderDecisionLetter();
        showToast('已更新你的《专属决策信》 ✉');
      });
    }
    if (el.btnGenLetterDeepSeek) {
      el.btnGenLetterDeepSeek.addEventListener('click', () => upgradeDecisionLetterWithAI());
    }
    if (el.btnUpgradeLetterAI) {
      el.btnUpgradeLetterAI.addEventListener('click', () => upgradeDecisionLetterWithAI());
    }
    if (el.btnGenIchingLetterLocal) {
      el.btnGenIchingLetterLocal.addEventListener('click', () => {
        renderIchingDecisionLetter();
        showToast('已刷新本地《命卦合参决策信》 ✉');
      });
    }
    if (el.btnUpgradeIchingLetterAI) {
      el.btnUpgradeIchingLetterAI.addEventListener('click', () => upgradeDecisionLetterWithAI('iching'));
    }
    if (el.btnCopyIchingLetter) {
      el.btnCopyIchingLetter.addEventListener('click', () => {
        if (!state.ichingLetterPlainText) {
          showToast('当前还没有可复制的命卦决策信');
          return;
        }
        copyText(state.ichingLetterPlainText, '整封《命卦合参决策信》已复制 📋');
      });
    }
    if (el.btnIchingLetterContinueAi) {
      el.btnIchingLetterContinueAi.addEventListener('click', () => {
        if (!state.currentHexagram || !state.currentChart) return;
        const h = state.currentHexagram.hex;
        const askText = h.question
          ? `我刚静心起了一卦，得【${h.ben.name}】变【${h.bian.name}】，请结合我的八字和大运流年，用大白话和鲜明例子详细帮我解答：${h.question}`
          : `我刚静心起了一卦，得【${h.ben.name}】（第${h.movingLine}爻动）变【${h.bian.name}】，请结合我的八字与 ${state.currentYearReport.year} 年运势做「命卦合参」，用大白话和生活例子告诉我眼下该进还是该守？`;
        openAiDrawer('single');
        submitAiQuestion(askText);
      });
    }
    if (el.btnCopyLetter) {
      el.btnCopyLetter.addEventListener('click', () => {
        if (!state.letterPlainText) {
          showToast('当前还没有可复制的决策信内容');
          return;
        }
        copyText(state.letterPlainText, '整封《专属决策信》已复制 📋');
      });
    }
    if (el.btnLetterContinueAi) {
      el.btnLetterContinueAi.addEventListener('click', () => {
        const sc = state.letterScene;
        if (sc === 'pair' && state.currentPair) {
          openAiDrawer('pair');
        } else {
          if (sc === 'marriage' || sc === 'career') {
            selectGuidedTopic(sc, false);
            if (state.letterReality) state.realityStatus = state.letterReality;
          }
          openAiDrawer('single');
        }
        const focusText = el.inputLetterFocus ? el.inputLetterFocus.value.trim() : '';
        if (focusText && el.inputAiQuestion) {
          el.inputAiQuestion.value = focusText;
        }
      });
    }

    // 首屏日签卡内部快捷跳转（生成日签海报 / 展开挑好日子）
    if (el.daoFrontBody) {
      el.daoFrontBody.addEventListener('click', (e) => {
        if (e.target.closest('#btnFrontToInput')) {
          state.isEditingIntake = true;
          updateVisibilityStates();
          el.inputYear.focus();
        } else if (e.target.closest('#btnFrontExportPoster')) {
          if (el.btnExportCard) el.btnExportCard.click();
        } else if (e.target.closest('#btnFrontToAlmanac')) {
          toggleAlmanacDrawer(true);
          const alm = document.getElementById('secAlmanac');
          if (alm) alm.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }

    // 年度专项信号灯「带着信号去深问 →」直接呼出侧滑 AI 抽屉
    if (el.topicRadarGrid) {
      el.topicRadarGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-ask-topic]');
        if (!btn) return;
        const topic = btn.dataset.askTopic;
        selectGuidedTopic(topic, true);
        openAiDrawer('single');
        showToast(`已切至【${TOPIC_CONFIG[topic].label}】专题，选一下现状或直接点下方问题即可解答`);
      });
    }

    // AI 专项咨询台：选专题 + 勾选现实状态 + 跳转双人合盘 + 一键配 DeepSeek-R1
    if (el.topicTabs) {
      el.topicTabs.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-topic]');
        if (!btn) return;
        if (state.aiContext === 'pair') {
          switchAiContext('single');
        }
        selectGuidedTopic(btn.dataset.topic, true);
      });
    }

    if (el.realityOptions) {
      el.realityOptions.addEventListener('click', (e) => {
        const chip = e.target.closest('[data-reality]');
        if (!chip) return;
        const val = chip.dataset.reality;
        state.realityStatus = state.realityStatus === val ? '' : val;
        if (state.currentYearReport) {
          renderQuickAskChips(state.currentYearReport);
          refreshPromptPreview(el.inputAiQuestion.value);
        }
        showToast(state.realityStatus ? `已结合现状「${state.realityStatus}」定制问题与提示词` : '已取消现状筛选');
      });
    }

    if (el.btnJumpPairFromAi) {
      el.btnJumpPairFromAi.addEventListener('click', () => {
        closeAiDrawer();
        switchMainPage('pair');
        showToast('已切到双人合盘 💞 填入对方生日即可同步核验双方婚期');
      });
    }

    if (el.btnQuickDeepSeek) {
      el.btnQuickDeepSeek.addEventListener('click', () => {
        el.apiConfigDrawer.classList.remove('hidden');
        el.apiBaseUrl.value = API_PRESETS.deepseek_r1.baseUrl;
        el.apiModel.value = API_PRESETS.deepseek_r1.model;
        el.apiKey.focus();
        showToast('已预设 DeepSeek-R1 深度推理，贴入你的 sk-... Key 保存即可 ✨');
      });
    }

    // 临界时辰双盘一键切换
    el.boundaryBanner.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-hour-branch]');
      if (!btn) return;
      state.overrideHourBranch = Number(btn.dataset.hourBranch);
      runCalculation(true);
      showToast(`已切换至 ${state.currentChart.pillars.hour.text}时 对比查看`);
    });

    // 大运卡片点击跳转年份并切至“年度信号 & 12流月”子页
    el.dayunTrack.addEventListener('click', (e) => {
      const card = e.target.closest('[data-jump-year]');
      if (!card) return;
      const y = Number(card.dataset.jumpYear);
      el.inputTargetYear.value = y;
      runCalculation(true);
      switchMainPage('bazi');
      switchBaziSubTab('fortune');
    });

    // 流年快捷切换
    el.yearQuickPills.addEventListener('click', (e) => {
      const pill = e.target.closest('[data-year]');
      if (!pill) return;
      el.inputTargetYear.value = Number(pill.dataset.year);
      runCalculation(true);
    });

    // 问真风专业细盘：视图切换 & 大运/流年/流月联动点选
    if (el.chartViewSwitch) {
      el.chartViewSwitch.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-chartview]');
        if (!btn) return;
        state.chartView = btn.dataset.chartview;
        applyChartViewMode();
        if (state.chartView === 'detail' && state.currentChart && state.currentYearReport) {
          renderDetailChart(state.currentChart, state.currentYearReport);
        }
      });
    }

    if (el.detailChartWrap) {
      el.detailChartWrap.addEventListener('click', (e) => {
        if (e.target.closest('#btnClearDetailDay')) {
          state.selectedDetailDay = null;
          renderDetailChart(state.currentChart, state.currentYearReport);
          showToast('已移除细盘中的流日列');
          return;
        }
        const dyBtn = e.target.closest('[data-drill-dayun]');
        if (dyBtn) {
          el.inputTargetYear.value = Number(dyBtn.dataset.drillDayun);
          state.selectedDetailMonthIdx = 0;
          state.selectedDetailDay = null;
          runCalculation(true);
          return;
        }
        const yBtn = e.target.closest('[data-drill-year]');
        if (yBtn) {
          el.inputTargetYear.value = Number(yBtn.dataset.drillYear);
          state.selectedDetailDay = null;
          runCalculation(true);
          return;
        }
        const mBtn = e.target.closest('[data-drill-month]');
        if (mBtn) {
          state.selectedDetailMonthIdx = Number(mBtn.dataset.drillMonth);
          state.selectedDetailDay = null;
          renderDetailChart(state.currentChart, state.currentYearReport);
        }
      });
    }

    // 万年历风：择吉场景切换、上下月翻页、日期点选与联动细盘/AI
    if (el.almanacGoalTabs) {
      el.almanacGoalTabs.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-goal]');
        if (!btn || !state.currentChart) return;
        state.almanacGoal = btn.dataset.goal;
        renderAlmanacSection(state.currentChart, state.currentYearReport);
      });
    }

    const shiftAlmanacMonth = (delta) => {
      if (!state.currentChart) return;
      let y = state.almanacYear;
      let m = state.almanacMonth + delta;
      if (m < 1) { m = 12; y -= 1; }
      if (m > 12) { m = 1; y += 1; }
      if (y < 1902 || y > 2099) return;
      state.almanacYear = y;
      state.almanacMonth = m;
      state.selectedAlmanacDateKey = `${y}-${Cal.pad2(m)}-01`;
      renderAlmanacSection(state.currentChart, state.currentYearReport);
    };

    if (el.btnAlmPrevMonth) el.btnAlmPrevMonth.addEventListener('click', () => shiftAlmanacMonth(-1));
    if (el.btnAlmNextMonth) el.btnAlmNextMonth.addEventListener('click', () => shiftAlmanacMonth(1));

    if (el.btnAlmToday) {
      el.btnAlmToday.addEventListener('click', () => {
        if (!state.currentChart) return;
        const now = new Date();
        state.almanacYear = now.getFullYear();
        state.almanacMonth = now.getMonth() + 1;
        state.selectedAlmanacDateKey = `${now.getFullYear()}-${Cal.pad2(now.getMonth() + 1)}-${Cal.pad2(now.getDate())}`;
        renderAlmanacSection(state.currentChart, state.currentYearReport);
      });
    }

    if (el.btnAlmJumpBest) {
      el.btnAlmJumpBest.addEventListener('click', () => {
        if (!state.currentChart) return;
        const jy = Number(el.btnAlmJumpBest.dataset.jumpY) || state.targetYear;
        const jm = Number(el.btnAlmJumpBest.dataset.jumpM) || 1;
        state.almanacYear = jy;
        state.almanacMonth = jm;
        state.selectedAlmanacDateKey = `${jy}-${Cal.pad2(jm)}-01`;
        renderAlmanacSection(state.currentChart, state.currentYearReport);
        showToast(`已定位到 ${jy}年${jm}月，挑一个高分向阳吉日吧 ☀`);
      });
    }

    const handlePickAlmanacDate = (e) => {
      const btn = e.target.closest('[data-pick-date]');
      if (!btn || !state.currentChart) return;
      state.selectedAlmanacDateKey = btn.dataset.pickDate;
      renderAlmanacSection(state.currentChart, state.currentYearReport);
    };
    if (el.almanacGrid) el.almanacGrid.addEventListener('click', handlePickAlmanacDate);
    if (el.almanacTopPicks) el.almanacTopPicks.addEventListener('click', handlePickAlmanacDate);

    if (el.dailySignCard) {
      el.dailySignCard.addEventListener('click', (e) => {
        const toDetail = e.target.closest('#btnDayToDetail');
        if (toDetail && state.currentChart) {
          const parts = toDetail.dataset.dateKey.split('-').map(Number);
          const dayObj = Fortune.analyzeDay(state.currentChart, parts[0], parts[1], parts[2]);
          state.selectedDetailDay = dayObj;
          state.chartView = 'detail';
          el.inputTargetYear.value = dayObj.baziYear;
          runCalculation(true);
          if (state.currentYearReport) {
            const mIdx = state.currentYearReport.months.findIndex((m) => m.branch === dayObj.monthGZ.branch);
            if (mIdx >= 0) state.selectedDetailMonthIdx = mIdx;
            renderDetailChart(state.currentChart, state.currentYearReport);
          }
          switchMainPage('bazi');
          switchBaziSubTab('core');
          showToast(`已将 ${parts[0]}.${parts[1]}.${parts[2]}（${dayObj.dayGZ.text}日）代入八字专业细盘联动 ☀`);
          return;
        }

        const askAi = e.target.closest('#btnDayAskAi');
        if (askAi && state.currentChart) {
          const parts = askAi.dataset.dateKey.split('-').map(Number);
          const dayObj = Fortune.analyzeDay(state.currentChart, parts[0], parts[1], parts[2]);
          const goalAskMap = {
            overall: `我挑中了公历 ${parts[0]}年${parts[1]}月${parts[2]}日（农历 ${dayObj.lunar.year}年${dayObj.lunar.monthStr} ${dayObj.lunar.dayStr}，${dayObj.yearGZ.text}年 ${dayObj.monthGZ.text}月 ${dayObj.dayGZ.text}日，${dayObj.jianChu}日），结合我的八字帮我看看这一天整体运势和适合安排什么重要事情？`,
            marriage: `我想在公历 ${parts[0]}年${parts[1]}月${parts[2]}日（${dayObj.monthGZ.text}月 ${dayObj.dayGZ.text}日，${dayObj.jianChu}日）订婚、领证或见家长，结合我的八字夫妻宫和红鸾天喜看看这天吉不吉利，哪个时辰最好？`,
            career: `我计划在公历 ${parts[0]}年${parts[1]}月${parts[2]}日（${dayObj.monthGZ.text}月 ${dayObj.dayGZ.text}日，${dayObj.jianChu}日）面试、谈薪或签重要合同，结合我的八字看看这天顺不顺？`,
            move: `我计划在公历 ${parts[0]}年${parts[1]}月${parts[2]}日（${dayObj.monthGZ.text}月 ${dayObj.dayGZ.text}日，${dayObj.jianChu}日）搬家、买房签约或处理大额资金，结合我的八字帮我把把关！`
          };
          const topicMap = { overall: 'general', marriage: 'marriage', career: 'career', move: 'wealth' };
          selectGuidedTopic(topicMap[state.almanacGoal] || 'general', false);
          openAiDrawer('single');
          submitAiQuestion(goalAskMap[state.almanacGoal] || goalAskMap.overall);
        }
      });
    }

    // 易经六十四卦：免排盘也可即时静心起卦；排盘后自动升级命卦合参并直通 AI 顾问
    if (el.ichingForm && IChing) {
      el.ichingForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = (el.inputHexQuestion.value || '').trim();
        const n1 = el.inputHexNum1.value;
        const n2 = el.inputHexNum2.value;
        const ritualText = state.currentChart
          ? '静心感应当下气机 · 推演易经六十四卦并与八字合参…'
          : '静心感应当下气机 · 推演易经六十四卦与道家稳心解卦…';
        playRitualReveal(ritualText, () => {
          const hex = IChing.castHexagram({ question: q, num1: n1, num2: n2 });
          const combined = IChing.combineWithBazi(state.currentChart, state.currentYearReport, hex);
          state.currentHexagram = Object.assign({ hex }, combined);
          renderIChingResult();
          if (state.currentChart && state.currentYearReport) {
            refreshPromptPreview(el.inputAiQuestion.value);
            showToast(`得卦【${hex.ben.name}】→ 变【${hex.bian.name}】，已自动挂载到 AI 命卦合参 ☯`);
          } else {
            showToast(`得卦【${hex.ben.name}】→ 变【${hex.bian.name}】☯ 填完下方生辰可解锁命卦合参`);
          }
        });
      });
    }

    const clearAttachedHex = () => {
      state.currentHexagram = null;
      renderIChingResult();
      refreshPromptPreview(el.inputAiQuestion.value);
      showToast('已清除当前挂载的卦象');
    };
    if (el.btnClearHex) el.btnClearHex.addEventListener('click', clearAttachedHex);
    if (el.btnDetachHex) el.btnDetachHex.addEventListener('click', clearAttachedHex);

    if (el.ichingResultBox) {
      el.ichingResultBox.addEventListener('click', (e) => {
        if (e.target.closest('#btnHexToInput')) {
          const inp = document.getElementById('secInput');
          if (inp) inp.scrollIntoView({ behavior: 'smooth', block: 'start' });
          el.inputYear.focus();
          showToast('填完生辰点击生成后，这一卦会自动升级为「八字 × 易经」命卦合参 ☀');
          return;
        }
        if (e.target.closest('#btnScrollIchingLetter')) {
          renderIchingDecisionLetter();
          if (el.ichingLetterCard) el.ichingLetterCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
        if (e.target.closest('#btnCastToDeepSeekLetter')) {
          if (el.ichingLetterCard) el.ichingLetterCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
          upgradeDecisionLetterWithAI('iching');
          return;
        }
        if (!e.target.closest('#btnAskAiWithHex') || !state.currentHexagram || !state.currentChart) return;
        const h = state.currentHexagram.hex;
        const askText = h.question
          ? `我刚静心起了一卦，得【${h.ben.name}】变【${h.bian.name}】，请结合我的八字和大运流年，用大白话和鲜明例子详细帮我解答：${h.question}`
          : `我刚静心起了一卦，得【${h.ben.name}】（第${h.movingLine}爻动）变【${h.bian.name}】，请结合我的八字与 ${state.currentYearReport.year} 年运势做「命卦合参」，用大白话和生活例子告诉我眼下该进还是该守？`;
        openAiDrawer('single');
        submitAiQuestion(askText);
      });
    }

    // SVG 月份点点击跳转对应流月卡片（并同步细盘流月）
    el.monthlyChartSvg.addEventListener('click', (e) => {
      const g = e.target.closest('[data-jump-month]');
      if (!g) return;
      const mNum = Number(g.dataset.jumpMonth);
      state.selectedDetailMonthIdx = Math.max(0, mNum - 1);
      if (state.currentChart && state.currentYearReport) {
        renderDetailChart(state.currentChart, state.currentYearReport);
      }
      const card = document.getElementById(`monthCard-${mNum}`);
      if (!card) return;
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card.classList.add('is-pulse');
      setTimeout(() => card.classList.remove('is-pulse'), 1400);
    });

    // 流月复盘打分与笔记保存
    el.monthsGrid.addEventListener('click', (e) => {
      const rateBtn = e.target.closest('[data-rate]');
      if (rateBtn) {
        const bar = rateBtn.closest('.journal-bar');
        const jKey = bar.dataset.jkey;
        const rate = rateBtn.dataset.rate;
        const journals = loadJournals();
        journals[jKey] = journals[jKey] || { rate: '', note: '' };
        journals[jKey].rate = journals[jKey].rate === rate ? '' : rate;
        saveJournals(journals);
        bar.querySelectorAll('.rate-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.rate === journals[jKey].rate);
        });
        showToast(journals[jKey].rate ? `已标记本月复盘：${journals[jKey].rate}` : '已取消标记');
        return;
      }

      const toggleBtn = e.target.closest('[data-toggle-note]');
      if (toggleBtn) {
        const bar = toggleBtn.closest('.journal-bar');
        const ta = bar.querySelector('.journal-input');
        ta.classList.toggle('hidden');
        if (!ta.classList.contains('hidden')) ta.focus();
      }
    });

    el.monthsGrid.addEventListener('input', (e) => {
      const ta = e.target.closest('[data-note-input]');
      if (!ta) return;
      const jKey = ta.dataset.noteInput;
      const journals = loadJournals();
      journals[jKey] = journals[jKey] || { rate: '', note: '' };
      journals[jKey].note = ta.value;
      saveJournals(journals);
    });

    // AI 上下文切换 & 修改甲方生辰
    el.btnAiCtxSingle.addEventListener('click', () => switchAiContext('single'));
    el.btnAiCtxPair.addEventListener('click', () => switchAiContext('pair'));
    el.btnEditPersonA.addEventListener('click', () => {
      state.isEditingIntake = true;
      updateBirthSummaryUI('A');
      updateVisibilityStates();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // 合盘场景切换
    el.pairSceneSwitch.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-scene]');
      if (!btn) return;
      state.pairScene = btn.dataset.scene;
      el.pairSceneSwitch.querySelectorAll('.switch-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.scene === state.pairScene);
      });
      if (state.currentPair) {
        runPairCalculation(false);
      }
    });

    // 乙方历法、闰月、城市搜索与保存档案
    el.btnBCalLunar.addEventListener('click', () => switchCalendarTypeB('lunar'));
    el.btnBCalSolar.addEventListener('click', () => switchCalendarTypeB('solar'));
    el.inputBYear.addEventListener('input', updateLeapControlB);
    el.inputBMonth.addEventListener('input', updateLeapControlB);

    el.inputBCity.addEventListener('focus', () => {
      el.inputBCity.select();
      renderCityDropdownB('');
    });
    el.inputBCity.addEventListener('input', () => renderCityDropdownB(el.inputBCity.value));
    el.cityBDropdown.addEventListener('click', (e) => {
      const item = e.target.closest('.city-item[data-lon]');
      if (!item) return;
      el.inputBCity.value = item.dataset.label;
      el.inputBLon.value = Number(item.dataset.lon).toFixed(2);
      state.tzMeridianB = Number(item.dataset.tz) || 120;
      el.cityBDropdown.classList.add('hidden');
    });

    el.pairForm.addEventListener('submit', (e) => {
      e.preventDefault();
      runPairCalculation(false);
    });

    el.btnSaveProfileB.addEventListener('click', () => {
      const input = readPairInputB();
      const errB = validateBirthFields(input, '对方');
      if (errB) {
        showToast(errB);
        return;
      }
      const list = loadProfiles();
      const existingIdx = list.findIndex((p) => p.name === input.name);
      if (existingIdx >= 0) list[existingIdx] = input;
      else list.unshift(input);
      saveProfiles(list);
      renderProfileSelect();
      showToast(`已保存对方档案「${input.name}」到本地`);
    });

    el.pairSavedBSelect.addEventListener('change', () => {
      const idx = el.pairSavedBSelect.value;
      if (idx === '') return;
      const list = loadProfiles();
      const p = list[Number(idx)];
      if (!p) return;
      state.calendarTypeB = p.calendarType || 'lunar';
      el.btnBCalLunar.classList.toggle('active', state.calendarTypeB === 'lunar');
      el.btnBCalSolar.classList.toggle('active', state.calendarTypeB === 'solar');
      el.inputBName.value = p.name || '';
      el.inputBYear.value = p.year;
      el.inputBMonth.value = p.month;
      el.inputBDay.value = p.day;
      updateLeapControlB();
      el.inputBLeap.checked = !!p.isLeap;
      el.inputBHour.value = p.hour;
      el.inputBMinute.value = p.minute;
      setSelectedGenderB(p.gender || 'male');
      el.inputBCity.value = p.cityName || '';
      el.inputBLon.value = p.longitude;
      state.tzMeridianB = p.tzMeridian || 120;
      el.inputBUseTST.checked = p.useTrueSolarTime !== false;
      updateBirthSummaryUI('B');
      runPairCalculation(false);
    });

    // 合盘英雄卡内部 CTA（深度解合盘 / 导出合盘分享卡）
    el.pairHeroCard.addEventListener('click', (e) => {
      if (e.target.closest('#btnAskAiPair')) {
        openAiDrawer('pair');
      } else if (e.target.closest('#btnExportPairCard')) {
        if (!state.currentPair) return;
        drawPairShareCard(state.currentPair);
        openShareModalWithCanvas();
      }
    });

    // AI 对话提问、快捷提问与外部大模型配置
    el.inputAiQuestion.addEventListener('input', () => {
      refreshPromptPreview(el.inputAiQuestion.value);
    });

    el.aiAskForm.addEventListener('submit', (e) => {
      e.preventDefault();
      submitAiQuestion(el.inputAiQuestion.value);
    });

    el.btnStopAi.addEventListener('click', () => {
      if (state.abortController) {
        state.abortController.abort();
      }
    });

    el.quickAskRow.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-quick-q]');
      if (!chip) return;
      submitAiQuestion(chip.dataset.quickQ);
    });

    el.btnClearChat.addEventListener('click', () => {
      if (state.currentChart && state.currentYearReport) {
        resetWelcomeChat(state.currentChart, state.currentYearReport);
        showToast('已清空当前对话');
      }
    });

    el.btnTogglePromptDrawer.addEventListener('click', () => {
      el.promptDrawer.classList.toggle('hidden');
    });

    el.btnToggleApiConfig.addEventListener('click', () => {
      el.apiConfigDrawer.classList.toggle('hidden');
    });

    el.apiConfigDrawer.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-preset]');
      if (!btn) return;
      const preset = API_PRESETS[btn.dataset.preset];
      if (!preset) return;
      el.apiBaseUrl.value = preset.baseUrl;
      el.apiModel.value = preset.model;
      showToast(`已填入 ${preset.label} 模板，粘贴你的 API Key 保存即可`);
    });

    el.btnTestApiConfig.addEventListener('click', async () => {
      const cfg = {
        baseUrl: el.apiBaseUrl.value.trim(),
        model: el.apiModel.value.trim(),
        apiKey: el.apiKey.value.trim()
      };
      if (!cfg.apiKey || !cfg.baseUrl || !cfg.model) {
        showToast('请先填写完整的接口地址、模型名和 API Key');
        return;
      }
      el.btnTestApiConfig.disabled = true;
      el.btnTestApiConfig.textContent = '测试中…';
      try {
        let got = '';
        await callLLMStream(
          cfg,
          { model: cfg.model, messages: [{ role: 'user', content: '请只回复两个字：正常' }], max_tokens: 16, stream: false },
          undefined,
          (c) => { got += c; }
        );
        showToast(`✅ 连接成功！模型回应：${(got || '正常').slice(0, 12)}`);
      } catch (err) {
        showToast(`连接失败：${err.message.slice(0, 48)}`);
      } finally {
        el.btnTestApiConfig.disabled = false;
        el.btnTestApiConfig.textContent = '测试连接';
      }
    });

    el.btnSaveApiConfig.addEventListener('click', () => {
      saveAiConfig({
        baseUrl: el.apiBaseUrl.value.trim(),
        model: el.apiModel.value.trim(),
        apiKey: el.apiKey.value.trim()
      });
      updateAiModeUI();
      el.apiConfigDrawer.classList.add('hidden');
      if (state.currentChart && state.currentYearReport) {
        resetWelcomeChat(state.currentChart, state.currentYearReport);
      }
      showToast(el.apiKey.value.trim() ? '大模型 API 已启用，现在可以开始深度对话 ✨' : '未填写 Key，将继续使用内置和光顾问');
    });

    el.btnClearApiConfig.addEventListener('click', () => {
      saveAiConfig({ baseUrl: '', model: '', apiKey: '' });
      updateAiModeUI();
      el.apiConfigDrawer.classList.add('hidden');
      if (state.currentChart && state.currentYearReport) {
        resetWelcomeChat(state.currentChart, state.currentYearReport);
      }
      showToast('已切回免费内置和光顾问 ☀');
    });

    const handleCopy = () => {
      if (!state.currentChart) {
        showToast('请先填写出生信息并生成星图');
        return;
      }
      copyText(el.aiPromptPreview.textContent);
    };
    el.btnCopyPrompt.addEventListener('click', handleCopy);

    // 保存与切换档案
    el.btnSaveProfile.addEventListener('click', () => {
      const input = readFormInput();
      const errMsg = validateBirthFields(input, '');
      if (errMsg) {
        showToast(errMsg);
        return;
      }
      const list = loadProfiles();
      const existingIdx = list.findIndex((p) => p.name === input.name);
      if (existingIdx >= 0) {
        list[existingIdx] = input;
      } else {
        list.unshift(input);
      }
      saveProfiles(list);
      renderProfileSelect();
      showToast(`已保存档案「${input.name}」到本地`);
    });

    const applySavedProfileByIdx = (idxVal) => {
      if (idxVal === '') return;
      const list = loadProfiles();
      const p = list[Number(idxVal)];
      if (!p) return;
      state.calendarType = p.calendarType || 'lunar';
      el.btnCalLunar.classList.toggle('active', state.calendarType === 'lunar');
      el.btnCalSolar.classList.toggle('active', state.calendarType === 'solar');
      el.inputName.value = p.name || '';
      el.inputYear.value = p.year;
      el.inputMonth.value = p.month;
      el.inputDay.value = p.day;
      updateLeapControl();
      el.inputLeap.checked = !!p.isLeap;
      el.inputHour.value = p.hour;
      el.inputMinute.value = p.minute;
      setSelectedGender(p.gender || 'female');
      el.inputCity.value = p.cityName || '';
      el.inputLon.value = p.longitude;
      state.tzMeridian = p.tzMeridian || 120;
      el.inputUseTST.checked = p.useTrueSolarTime !== false;
      updateBirthSummaryUI('A');
      if (runCalculation(false)) {
        switchMainPage('dao');
        switchBaziSubTab('core');
        showToast(`已载入档案「${p.name}」`);
      }
    };

    el.savedProfileSelect.addEventListener('change', () => applySavedProfileByIdx(el.savedProfileSelect.value));
    if (el.intakeSavedSelect) {
      el.intakeSavedSelect.addEventListener('change', () => applySavedProfileByIdx(el.intakeSavedSelect.value));
    }

    // 邀请码本地记忆
    el.inputAccessCode.addEventListener('input', () => {
      try {
        localStorage.setItem(STORAGE_ACCESS_CODE_KEY, el.inputAccessCode.value.trim());
      } catch (e) {}
    });

    // ---------------- 分享我的专属结果（专属结果链接 + 微信文字战报 + 高清海报） ----------------
    function utf8ToBase64Url(str) {
      const bytes = new TextEncoder().encode(str);
      let bin = '';
      bytes.forEach((b) => { bin += String.fromCharCode(b); });
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    function base64UrlToUtf8(b64u) {
      let b64 = b64u.replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    }

    function buildSharePayload(customNick, includeHex) {
      const nick = (customNick || '').trim() || (state.currentChart ? state.currentChart.input.name : '好友');
      const aIn = state.currentChart ? state.currentChart.input : null;
      const obj = {
        v: 1,
        m: state.appMode === 'pair' && state.currentPair ? 'pair' : 'single',
        ty: state.targetYear || 2027
      };
      if (aIn) {
        obj.a = {
          n: nick,
          c: aIn.calendarType,
          y: aIn.year,
          mo: aIn.month,
          d: aIn.day,
          lp: aIn.isLeap ? 1 : 0,
          h: aIn.hour,
          mi: aIn.minute,
          g: aIn.gender,
          ct: aIn.cityName,
          ln: Number(aIn.longitude.toFixed(2)),
          tz: aIn.tzMeridian || 120,
          tst: aIn.useTrueSolarTime !== false ? 1 : 0,
          ov: state.overrideHourBranch
        };
      }
      if (obj.m === 'pair' && state.currentPair) {
        const bIn = state.currentPair.chartB.input;
        obj.sc = state.pairScene;
        obj.py = state.currentPair.year;
        obj.b = {
          n: bIn.name,
          c: bIn.calendarType,
          y: bIn.year,
          mo: bIn.month,
          d: bIn.day,
          lp: bIn.isLeap ? 1 : 0,
          h: bIn.hour,
          mi: bIn.minute,
          g: bIn.gender,
          ct: bIn.cityName,
          ln: Number(bIn.longitude.toFixed(2)),
          tz: bIn.tzMeridian || 120,
          tst: bIn.useTrueSolarTime !== false ? 1 : 0
        };
      }
      if (includeHex && state.currentHexagram && state.currentHexagram.hex) {
        const hx = state.currentHexagram.hex;
        obj.hx = {
          u: hx.ben.upper.id,
          l: hx.ben.lower.id,
          mv: hx.movingLine,
          q: (hx.question || '').slice(0, 60)
        };
      }
      return obj;
    }

    function refreshShareModalOutputs() {
      const nick = (el.inputShareNick && el.inputShareNick.value.trim()) || (state.currentChart ? state.currentChart.input.name : '我');
      const includeHex = el.chkShareIncludeHex ? el.chkShareIncludeHex.checked : false;
      const baseHref = `${window.location.origin}${window.location.pathname}`;
      const payload = buildSharePayload(nick, includeHex);
      const token = utf8ToBase64Url(JSON.stringify(payload));
      const shareUrl = `${baseHref}#share=${token}`;
      if (el.outputShareUrl) el.outputShareUrl.value = shareUrl;

      const lines = [];
      if (payload.m === 'pair' && state.currentPair) {
        const p = state.currentPair;
        lines.push(`💞 【${nick} ⇄ ${p.chartB.input.name}】的向阳双人合盘（${p.scene.name}）`);
        lines.push(`✨ 综合契合：${p.totalScore} 分 · ${p.levelTitle}`);
        lines.push(`☀ 五行互补：${p.complement.tag}`);
        lines.push(`🗓 ${p.year}年共振高光月：${p.timing.bestShared.map((m) => `${m.lunarName}(${m.solarRange})`).join('、')}`);
      } else if (state.currentChart && state.currentYearReport) {
        const ch = state.currentChart;
        const rep = state.currentYearReport;
        const zw = state.currentZiWei;
        const today = Fortune.analyzeDay(ch, new Date().getFullYear(), new Date().getMonth() + 1, new Date().getDate());
        lines.push(`☀ 【${nick}】的和光日日签专属星图分享`);
        lines.push(`🌿 今日道家养气签：${today.stage}（${today.score}分）— ${today.daoQuote}`);
        if (includeHex && state.currentHexagram && state.currentHexagram.hex) {
          const h = state.currentHexagram.hex;
          lines.push(`☯ 易经起卦：【${h.ben.name}】→ 变【${h.bian.name}】（${state.currentHexagram.syncTag}）`);
        }
        lines.push(`📜 八字四柱：${ch.fourPillarsText}（${ch.analysis.patternName} · 喜用【${ch.analysis.favorable.join('、')}】）`);
        if (zw) {
          lines.push(`✦ 紫微斗数：${zw.ju.name} · 命宫【${zw.mingStarsLabel}】· 夫妻宫【${zw.loveStarsLabel}】`);
        }
        lines.push(`🗓 ${rep.year}年高光顺风月：${rep.bestMonths.map((m) => `${m.lunarName}(${m.solarRange})`).join('、')}`);
      } else if (includeHex && state.currentHexagram && state.currentHexagram.hex) {
        const h = state.currentHexagram.hex;
        lines.push(`☯ 【${nick}】的和光日日签易经起卦分享`);
        lines.push(`卦象：【${h.ben.name}】→ 变【${h.bian.name}】（${h.tiYong.verdict}）`);
        lines.push(`大白话：${h.ben.plainMeaning}`);
      }
      lines.push(`👇 点开直接看我的完整星图，也能免费测测你的：`);
      lines.push(shareUrl);
      if (el.outputShareText) el.outputShareText.value = lines.join('\n');
    }

    function openShareResultModal() {
      const hasAnyResult = Boolean(state.currentChart || (state.currentHexagram && state.currentHexagram.hex));
      if (!hasAnyResult) {
        const blankUrl = `${window.location.origin}${window.location.pathname}`;
        copyText(`☀ 推荐你测测「和光日日签」（道家心法 · 易经64卦 · 八字 · 紫微斗数一站式体验）：${blankUrl}`);
        showToast('你还没生成个人结果，已先帮你复制空白首页分享链接 ☀');
        return;
      }
      if (el.inputShareNick) {
        el.inputShareNick.value = state.currentChart ? state.currentChart.input.name : '我自己';
      }
      const hasHex = Boolean(state.currentHexagram && state.currentHexagram.hex);
      if (el.shareHexToggleWrap) el.shareHexToggleWrap.classList.toggle('hidden', !hasHex);
      if (el.chkShareIncludeHex) el.chkShareIncludeHex.checked = hasHex;
      refreshShareModalOutputs();
      el.shareResultModal.classList.remove('hidden');
    }

    el.btnShareLink.addEventListener('click', openShareResultModal);
    if (el.btnQuickShareResult) el.btnQuickShareResult.addEventListener('click', openShareResultModal);
    if (el.btnZiweiShare) el.btnZiweiShare.addEventListener('click', openShareResultModal);
    if (el.inputShareNick) el.inputShareNick.addEventListener('input', refreshShareModalOutputs);
    if (el.chkShareIncludeHex) el.chkShareIncludeHex.addEventListener('change', refreshShareModalOutputs);
    if (el.btnCopyResultUrl) {
      el.btnCopyResultUrl.addEventListener('click', () => {
        copyText(el.outputShareUrl.value);
        showToast('专属结果直达链接已复制，发微信给朋友就能直接看到你的星图 📤');
      });
    }
    if (el.btnCopyResultText) {
      el.btnCopyResultText.addEventListener('click', () => {
        copyText(el.outputShareText.value);
        showToast('微信文字战报已复制，直接粘贴发送即可 ✨');
      });
    }
    if (el.btnCopyBlankInvite) {
      el.btnCopyBlankInvite.addEventListener('click', () => {
        const blankUrl = `${window.location.origin}${window.location.pathname}`;
        copyText(`☀ 推荐你测测「和光日日签」（道家心法 · 易经64卦 · 八字 · 紫微斗数）：${blankUrl}`);
        showToast('已复制空白主页邀请链接');
      });
    }
    if (el.btnOpenPosterFromShare) {
      el.btnOpenPosterFromShare.addEventListener('click', () => {
        el.shareResultModal.classList.add('hidden');
        el.btnExportCard.click();
      });
    }
    if (el.shareResultModal) {
      el.shareResultModal.addEventListener('click', (e) => {
        if (e.target.dataset.closeShare === 'true') {
          el.shareResultModal.classList.add('hidden');
        }
      });
    }
    if (el.btnTryMyOwn) {
      el.btnTryMyOwn.addEventListener('click', () => {
        try { history.replaceState(null, '', window.location.pathname); } catch (e) {}
        resetSingleForm();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        el.inputYear.focus();
        showToast('已切换为全新空白页，填上你的生辰测测吧 ☀');
      });
    }

    function openShareModalWithCanvas() {
      if (el.sharePreviewImg) {
        el.sharePreviewImg.src = el.shareCanvas.toDataURL('image/png');
      }
      el.shareModal.classList.remove('hidden');
    }

    // 分享卡片弹窗与下载（按当前模式自动出单人卡或双人合盘卡）
    el.btnExportCard.addEventListener('click', () => {
      if (state.appMode === 'pair') {
        if (!state.currentPair) {
          showToast('请先填写双方信息并生成合盘报告');
          return;
        }
        drawPairShareCard(state.currentPair);
        openShareModalWithCanvas();
        return;
      }
      if (!state.currentChart || !state.currentYearReport) {
        showToast('请先填写出生信息并生成星图');
        return;
      }
      drawShareCard(state.currentChart, state.currentYearReport);
      openShareModalWithCanvas();
    });

    el.shareModal.addEventListener('click', (e) => {
      if (e.target.dataset.closeModal === 'true') {
        el.shareModal.classList.add('hidden');
      }
    });

    el.btnDownloadCard.addEventListener('click', () => {
      const link = document.createElement('a');
      if (state.appMode === 'pair' && state.currentPair) {
        link.download = `和光日日签_合盘_${state.currentPair.chartA.input.name}_${state.currentPair.chartB.input.name}.png`;
      } else {
        link.download = `和光日日签_${state.currentChart.input.name}_${state.currentYearReport.year}运势卡.png`;
      }
      link.href = el.shareCanvas.toDataURL('image/png');
      link.click();
      showToast('高清分享卡已开始下载 ☀');
    });
  }

  // 品牌大眼微交互（桌面端眼神随鼠标轻柔转动）
  function initMascotEyes() {
    const logo = document.getElementById('brandMascot');
    if (!logo) return;
    const pupils = logo.querySelectorAll('.mascot-pupil');
    if (!pupils.length) return;
    let raf = false;
    let lastEvt = null;
    document.addEventListener('mousemove', (e) => {
      lastEvt = e;
      if (raf) return;
      raf = true;
      requestAnimationFrame(() => {
        raf = false;
        const rect = logo.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const angle = Math.atan2(lastEvt.clientY - cy, lastEvt.clientX - cx);
        const dx = Math.cos(angle) * 3.8;
        const dy = Math.sin(angle) * 3.8;
        pupils.forEach((p) => {
          const baseX = Number(p.dataset.cx) - 4;
          const baseY = Number(p.dataset.cy) + 5;
          p.setAttribute('cx', (baseX + dx).toFixed(1));
          p.setAttribute('cy', (baseY + dy).toFixed(1));
        });
      });
    }, { passive: true });
  }

  // 从 #share=... 自动还原好友分享的完整结果（个人星图 / 易经卦象 / 紫微斗数 / 双人合盘）
  function restoreFromShareHash() {
    const hash = window.location.hash || '';
    if (!hash.startsWith('#share=')) return false;
    try {
      const raw = hash.slice(7);
      let b64 = raw.replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const data = JSON.parse(new TextDecoder().decode(bytes));
      if (!data || data.v !== 1) return false;

      if (data.a) {
        const a = data.a;
        state.calendarType = a.c || 'lunar';
        el.btnCalLunar.classList.toggle('active', state.calendarType === 'lunar');
        el.btnCalSolar.classList.toggle('active', state.calendarType === 'solar');
        el.inputName.value = a.n || '好友';
        el.inputYear.value = a.y || '';
        el.inputMonth.value = a.mo || '';
        el.inputDay.value = a.d || '';
        updateLeapControl();
        el.inputLeap.checked = Boolean(a.lp);
        el.inputHour.value = a.h !== undefined ? a.h : 12;
        el.inputMinute.value = a.mi !== undefined ? a.mi : 0;
        setSelectedGender(a.g || 'female');
        el.inputCity.value = a.ct || '';
        el.inputLon.value = a.ln !== undefined ? a.ln : '';
        state.tzMeridian = a.tz || 120;
        el.inputUseTST.checked = a.tst !== 0;
        if (data.ty) el.inputTargetYear.value = data.ty;
        state.overrideHourBranch = (a.ov !== undefined && a.ov !== null) ? Number(a.ov) : null;
        updateBirthSummaryUI('A');
        runCalculation(state.overrideHourBranch !== null);
      }

      if (data.hx && IChing && IChing.restoreHexagram && data.hx.u && data.hx.l && data.hx.mv) {
        const restoredHex = IChing.restoreHexagram(data.hx.u, data.hx.l, data.hx.mv, data.hx.q || '');
        const combined = IChing.combineWithBazi(state.currentChart, state.currentYearReport, restoredHex);
        state.currentHexagram = Object.assign({ hex: restoredHex }, combined);
        renderIChingResult();
        if (state.currentChart) refreshPromptPreview('');
      }

      if (data.m === 'pair' && data.b && state.currentChart) {
        const b = data.b;
        state.pairScene = data.sc || 'love';
        el.pairSceneSwitch.querySelectorAll('.switch-btn').forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.scene === state.pairScene);
        });
        state.calendarTypeB = b.c || 'lunar';
        el.btnBCalLunar.classList.toggle('active', state.calendarTypeB === 'lunar');
        el.btnBCalSolar.classList.toggle('active', state.calendarTypeB === 'solar');
        el.inputBName.value = b.n || '对方';
        el.inputBYear.value = b.y || '';
        el.inputBMonth.value = b.mo || '';
        el.inputBDay.value = b.d || '';
        updateLeapControlB();
        el.inputBLeap.checked = Boolean(b.lp);
        el.inputBHour.value = b.h !== undefined ? b.h : 12;
        el.inputBMinute.value = b.mi !== undefined ? b.mi : 0;
        setSelectedGenderB(b.g || 'male');
        el.inputBCity.value = b.ct || '';
        el.inputBLon.value = b.ln !== undefined ? b.ln : '';
        state.tzMeridianB = b.tz || 120;
        el.inputBUseTST.checked = b.tst !== 0;
        if (data.py) el.inputPairYear.value = data.py;
        updateBirthSummaryUI('B');
        switchAppMode('pair');
        runPairCalculation(true);
      } else if (state.currentChart) {
        switchMainPage('dao');
        switchBaziSubTab('core');
      }

      if (el.sharedViewBanner) {
        const who = (data.a && data.a.n) || '好友';
        el.sharedViewTitle.textContent = data.m === 'pair'
          ? `💞 正在查看【${who}】分享的双人和光合盘结果`
          : `☀ 正在查看【${who}】分享的专属和光星图结果`;
        el.sharedViewSub.textContent = '已自动还原当日道家心法、易经卦象、八字命盘与紫微斗数，看完可一键测测你自己的星图';
        el.sharedViewBanner.classList.remove('hidden');
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  // ---------------- 初始化（默认干净空状态；若携带 #share=... 自动还原好友分享结果） ----------------
  function init() {
    updateLeapControl();
    updateLeapControlB();
    updateBirthSummaryUI('A');
    updateBirthSummaryUI('B');
    renderProfileSelect();
    updateAiModeUI();
    bindEvents();
    initMascotEyes();
    renderFrontDaoCard(null);
    renderPersonASummary(null);
    updateVisibilityStates();
    const restored = restoreFromShareHash();
    if (!restored) {
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.get('mode') === 'pair') {
          switchAppMode('pair');
        }
      } catch (e) {}
    }
    detectHostedAi();
  }

  init();
})();
