/**
 * 向阳历 · SolarBazi — 前端交互、可视化与本地持久化控制器
 */
(function () {
  'use strict';

  const Cal = window.SolarBazi.Calendar;
  const Cities = window.SolarBazi.Cities;
  const Bazi = window.SolarBazi.Bazi;
  const Fortune = window.SolarBazi.Fortune;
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
    aiContext: 'single',     // 'single' | 'pair'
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
    hostedAi: { enabled: false, needCode: false, defaultModel: 'deepseek-chat' }
  };

  // DOM 缓存
  const $ = (id) => document.getElementById(id);
  const el = {
    tabModeSingle: $('tabModeSingle'),
    tabModePair: $('tabModePair'),
    singleView: $('singleView'),
    pairView: $('pairView'),
    btnAiCtxSingle: $('btnAiCtxSingle'),
    btnAiCtxPair: $('btnAiCtxPair'),
    aiWorkbenchTitle: $('aiWorkbenchTitle'),
    aiWorkbench: $('aiWorkbench'),
    resultRoot: $('resultRoot'),
    singleEmptyState: $('singleEmptyState'),
    btnResetSingle: $('btnResetSingle'),
    pairEmptyState: $('pairEmptyState'),
    pairResultRoot: $('pairResultRoot'),
    btnResetPairB: $('btnResetPairB'),
    journeyStepper: $('journeyStepper'),
    ritualOverlay: $('ritualOverlay'),
    ritualSubtext: $('ritualSubtext'),
    sectionQuickNav: $('sectionQuickNav'),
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
    btnCopyPromptTop: $('btnCopyPromptTop'),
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

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast('已复制完整结构化 Prompt，可直接粘贴给 AI ☀'),
        () => fallbackCopy(text)
      );
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast('已复制完整结构化 Prompt ☀');
    } catch (e) {
      showToast('复制失败，请手动选中下方文本框复制');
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
    const optionsB = ['<option value="">导入已存档案…</option>'];
    list.forEach((p, idx) => {
      const label = `${escapeHtml(p.name)}（${p.calendarType === 'lunar' ? '农历' : '公历'} ${p.year}.${p.month}.${p.day}）`;
      options.push(`<option value="${idx}">${label}</option>`);
      optionsB.push(`<option value="${idx}">${label}</option>`);
    });
    el.savedProfileSelect.innerHTML = options.join('');
    if (el.pairSavedBSelect) {
      el.pairSavedBSelect.innerHTML = optionsB.join('');
    }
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

    state.calendarType = nextType;
    el.btnCalLunar.classList.toggle('active', nextType === 'lunar');
    el.btnCalSolar.classList.toggle('active', nextType === 'solar');
    updateLeapControl();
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
      name: (el.inputName.value || '').trim() || '我的命盘',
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

  function updateJourneyStepper() {
    if (!el.journeyStepper) return;
    const hasChart = state.appMode === 'pair'
      ? Boolean(state.currentPair)
      : Boolean(state.currentChart && state.currentYearReport);
    const activeStep = !hasChart ? 1 : (state.hasAskedOnce ? 3 : 2);
    el.journeyStepper.querySelectorAll('.journey-step').forEach((btn) => {
      const s = Number(btn.dataset.step);
      btn.classList.toggle('is-active', s === activeStep);
      btn.classList.toggle('is-done', s < activeStep);
    });
  }

  function updateVisibilityStates() {
    const hasSingle = Boolean(state.currentChart && state.currentYearReport);
    const hasPair = Boolean(state.currentPair);

    el.singleEmptyState.classList.toggle('hidden', hasSingle);
    el.resultRoot.classList.toggle('hidden', !hasSingle);
    if (!hasSingle) {
      el.boundaryBanner.classList.add('hidden');
    }

    el.pairEmptyState.classList.toggle('hidden', hasPair);
    el.pairResultRoot.classList.toggle('hidden', !hasPair);

    const showAi = (state.appMode === 'single' && hasSingle) || (state.appMode === 'pair' && hasPair);
    el.aiWorkbench.classList.toggle('hidden', !showAi);
    updateJourneyStepper();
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
    updateLeapControl();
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

  function renderAll(chart, yearReport) {
    renderBoundaryBanner(chart);
    renderFourPillars(chart);
    renderTopicRadar(chart, yearReport);
    renderElementsAndRelations(chart);
    renderInsights(chart);
    renderDayun(chart, yearReport);
    renderFortune(chart, yearReport);
    renderAIPrompt(chart, yearReport);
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
      el.aiModeBadge.textContent = `✨ 自定义大模型：${cfg.model}`;
      el.aiModeBadge.classList.add('is-llm');
      el.accessCodeBar.classList.add('hidden');
      if (el.llmGentleHint) el.llmGentleHint.classList.add('hidden');
    } else if (state.hostedAi.enabled) {
      el.aiModeBadge.textContent = `✨ 向阳 AI 已就绪（${state.hostedAi.defaultModel} · 免配置）`;
      el.aiModeBadge.classList.add('is-llm');
      el.accessCodeBar.classList.toggle('hidden', !state.hostedAi.needCode);
      if (el.llmGentleHint) el.llmGentleHint.classList.add('hidden');
    } else {
      el.aiModeBadge.textContent = '☀ 内置专项顾问（免费离线）';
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
            <span class="chat-meta">${isUser ? '你' : escapeHtml(msg.source || '☀ 向阳顾问')}</span>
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
          source: hasAI ? `✨ ${activeModel} · 向阳合盘顾问` : '💞 向阳合盘顾问',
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
        source: hasAI ? `✨ ${activeModel} · 向阳顾问` : '☀ 向阳顾问',
        content: hasAI
          ? `你好！已连接 **${activeModel}**，并加载好你的精准命盘 **${chart.fourPillarsText}**（${chart.analysis.patternName} · ${chart.analysis.strengthLevel}）与 **${report.year} ${report.ganZhi}年** 12 流月数据。\n\n你可以把任意细致具体的现实问题直接告诉我（比如职业抉择、感情细节、两个选项对比、具体某月安排），我会结合命盘一对一深度拆解 ☀`
          : `你好！我已经精准算好你的 **${chart.fourPillarsText}**（${chart.analysis.patternName} · ${chart.analysis.strengthLevel}）与 **${report.year} ${report.ganZhi}年** 12 流月数据。\n\n直接点上方快捷问题或输入你想问的领域即可获取分析；若需超细致长文深度追问，也可点右上角「⚙ 连接真实大模型」接入 DeepSeek ☀`
      }
    ];
    renderChatMessages();
  }

  function refreshPromptPreview(q) {
    const topicCtx = getActiveTopicContext();
    if (state.aiContext === 'pair' && state.currentPair) {
      el.aiPromptPreview.textContent = Synastry.buildPairSystemPrompt(state.currentPair, topicCtx) + (q ? `\n\n【用户提问】\n${q}` : '');
    } else if (state.currentChart && state.currentYearReport) {
      el.aiPromptPreview.textContent = Fortune.buildAIPrompt(state.currentChart, state.currentYearReport, q, topicCtx);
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
    updateJourneyStepper();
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
      if (useExternalLLM) {
        const systemPrompt = isPairCtx
          ? Synastry.buildPairSystemPrompt(state.currentPair, topicCtx)
          : Fortune.buildSystemPrompt(state.currentChart, state.currentYearReport, topicCtx);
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
          source: isPairCtx ? '💞 内置合盘顾问（未配置大模型 Key）' : '☀ 内置专项顾问（免费版）',
          content: isPairCtx
            ? Synastry.answerPairLocally(state.currentPair, q, topicCtx)
            : Fortune.answerQuestionLocally(state.currentChart, state.currentYearReport, q, topicCtx),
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
        const fallbackAnswer = isPairCtx
          ? Synastry.answerPairLocally(state.currentPair, q, topicCtx)
          : Fortune.answerQuestionLocally(state.currentChart, state.currentYearReport, q, topicCtx);
        state.chatHistory[thinkingIdx] = {
          role: 'assistant',
          source: '☀ 内置专项顾问（连接异常已兜底）',
          content: `> 连接大模型失败：**${err.message}**。\n> 常见排查：① 确认 API Key 未多复制空格且账户有余额；② 若在本地双击 HTML 遇浏览器跨域拦截，打开在线版或双击 \`启动向阳历.bat\` 即可解决。\n\n以下先由内置专项顾问为你提供参考：\n\n${fallbackAnswer}`,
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

  // ---------------- 双人向阳合盘：录入、计算、可视化与分享卡 ----------------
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
  }

  function renderCityDropdownB(keyword) {
    el.cityBDropdown.innerHTML = buildCityDropdownHtml(keyword);
    el.cityBDropdown.classList.remove('hidden');
  }

  function renderPersonASummary(chart) {
    if (!chart) {
      el.pairPersonASummary.innerHTML = `
        <div style="font-size:14px;color:#545C68;padding:18px 0;">
          尚未填写甲方出生信息。<br/>请先在「个人命盘与流年」页填写你的生辰并生成星图，甲方信息会自动同步到这里。
        </div>
      `;
      return;
    }
    const p = chart.pillars;
    el.pairPersonASummary.innerHTML = `
      <div class="person-a-name">${escapeHtml(chart.input.name)} · ${chart.genderLabel}</div>
      <div style="font-size:12.5px;color:#6E5245;">
        ${chart.lunarText}<br/>真太阳时：<strong>${chart.tstInfo.tstTimeOnly}</strong> · ${chart.analysis.patternName}
      </div>
      <div class="mini-pillars-row">
        ${[p.year, p.month, p.day, p.hour]
          .map((x) => `<div class="mini-pillar"><small>${x.name}</small><strong>${x.text}</strong></div>`)
          .join('')}
      </div>
      <div class="fav-row" style="margin-top:auto;">
        <span style="font-size:12px;font-weight:700;color:#6E5245;">喜用：</span>
        ${chart.analysis.favorable.map((f) => `<span class="fav-tag good">${f}</span>`).join('')}
        <span style="font-size:12px;color:#9C7D6E;margin-left:auto;">${chart.analysis.strengthLevel}</span>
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
    state.appMode = mode;
    el.tabModeSingle.classList.toggle('active', mode === 'single');
    el.tabModePair.classList.toggle('active', mode === 'pair');
    el.singleView.classList.toggle('hidden', mode !== 'single');
    el.pairView.classList.toggle('hidden', mode !== 'pair');
    if (mode === 'pair') {
      renderPersonASummary(state.currentChart);
      el.inputPairYear.value = state.targetYear;
      if (state.currentPair) {
        switchAiContext('pair');
      }
    } else if (state.currentChart) {
      switchAiContext('single');
    }
    updateVisibilityStates();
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
    ctx.fillStyle = '#1668B2';
    ctx.font = '700 18px "PingFang SC", sans-serif';
    ctx.fillText(`喜用：${chart.analysis.favorable.join(' / ')}  ｜  高光月：${bestStr}`, 70, 948);

    ctx.fillStyle = '#545C68';
    ctx.font = '600 17px "Helvetica Neue", "PingFang SC", sans-serif';
    ctx.fillText('SolarBazi · 向阳历', 70, 990);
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
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.city-combo')) {
        el.cityDropdown.classList.add('hidden');
        el.cityBDropdown.classList.add('hidden');
      }
    });

    // 表单提交排盘（带沉浸式展开仪式感） & 一键清空
    el.form.addEventListener('submit', (e) => {
      e.preventDefault();
      const previewInput = readFormInput();
      const errMsg = validateBirthFields(previewInput, '');
      if (errMsg) {
        showToast(errMsg);
        return;
      }
      playRitualReveal(`按 ${previewInput.cityName} 校准真太阳时 · 推演 ${el.inputTargetYear.value || 2027} 年红鸾/驿马与 12 流月…`, () => {
        if (runCalculation(false)) {
          showToast('星图已展开 ☀ 下方可直接深问具体问题');
          const target = document.getElementById('sectionQuickNav') || el.resultRoot;
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });
    el.btnResetSingle.addEventListener('click', resetSingleForm);
    el.btnResetPairB.addEventListener('click', resetPairFormB);

    // 三步引导进度条点击平滑定位
    if (el.journeyStepper) {
      el.journeyStepper.addEventListener('click', (e) => {
        const btn = e.target.closest('.journey-step[data-step]');
        if (!btn) return;
        const step = Number(btn.dataset.step);
        if (step === 1) {
          const inp = document.getElementById('secInput') || el.form;
          if (inp) inp.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (step === 2) {
          if (!state.currentChart) {
            showToast('请先在上方填入出生信息并点亮星图 ☀');
            el.inputYear.focus();
            return;
          }
          const chartEl = document.getElementById('secChart') || el.resultRoot;
          if (chartEl) chartEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (step === 3) {
          if (!state.currentChart) {
            showToast('填好生辰展开星图后，即可解锁专项深问 ☀');
            el.inputYear.focus();
            return;
          }
          el.aiWorkbench.scrollIntoView({ behavior: 'smooth', block: 'start' });
          el.inputAiQuestion.focus();
        }
      });
    }

    // 空白开屏 3 张情景引导卡点击：预设专题并平滑引导录入
    if (el.singleEmptyState) {
      el.singleEmptyState.addEventListener('click', (e) => {
        const card = e.target.closest('[data-starter-topic]');
        if (!card) return;
        const t = card.dataset.starterTopic;
        if (t === 'pair') {
          switchAppMode('pair');
          window.scrollTo({ top: 0, behavior: 'smooth' });
          showToast('已切到双人合盘 💞 先在个人盘填你的生辰，再填对方信息即可合看婚期');
          return;
        }
        selectGuidedTopic(t, true);
        const inp = document.getElementById('secInput');
        if (inp) inp.scrollIntoView({ behavior: 'smooth', block: 'start' });
        el.inputYear.focus();
        showToast(`已锁定【${TOPIC_CONFIG[t].label}】专题，填好生辰马上为你拆解 ☀`);
      });
    }

    // 结果页快捷章节导航
    if (el.sectionQuickNav) {
      el.sectionQuickNav.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-jump-sec]');
        if (!btn) return;
        el.sectionQuickNav.querySelectorAll('.sec-nav-pill').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        const target = document.getElementById(btn.dataset.jumpSec);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    // 年度专项信号灯「带着信号去深问 →」
    if (el.topicRadarGrid) {
      el.topicRadarGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-ask-topic]');
        if (!btn) return;
        const topic = btn.dataset.askTopic;
        if (state.aiContext !== 'single') switchAiContext('single');
        selectGuidedTopic(topic, true);
        el.aiWorkbench.scrollIntoView({ behavior: 'smooth', block: 'start' });
        showToast(`已切至【${TOPIC_CONFIG[topic].label}】专题，选一下现实状态或直接点下方问题即可解答`);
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
        switchAppMode('pair');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        showToast('已切到双人向阳合盘 💞 填入对方生日即可同步核验双方婚期');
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

    // 大运卡片点击跳转年份
    el.dayunTrack.addEventListener('click', (e) => {
      const card = e.target.closest('[data-jump-year]');
      if (!card) return;
      const y = Number(card.dataset.jumpYear);
      el.inputTargetYear.value = y;
      runCalculation(true);
      el.fortuneTitle.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // 流年快捷切换
    el.yearQuickPills.addEventListener('click', (e) => {
      const pill = e.target.closest('[data-year]');
      if (!pill) return;
      el.inputTargetYear.value = Number(pill.dataset.year);
      runCalculation(true);
    });

    // SVG 月份点点击跳转对应流月卡片
    el.monthlyChartSvg.addEventListener('click', (e) => {
      const g = e.target.closest('[data-jump-month]');
      if (!g) return;
      const card = document.getElementById(`monthCard-${g.dataset.jumpMonth}`);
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

    // 主功能模式切换 & AI 上下文切换
    el.tabModeSingle.addEventListener('click', () => switchAppMode('single'));
    el.tabModePair.addEventListener('click', () => switchAppMode('pair'));
    el.btnAiCtxSingle.addEventListener('click', () => switchAiContext('single'));
    el.btnAiCtxPair.addEventListener('click', () => switchAiContext('pair'));
    el.btnEditPersonA.addEventListener('click', () => {
      switchAppMode('single');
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
      runPairCalculation(false);
    });

    // 合盘英雄卡内部 CTA（深度解合盘 / 导出合盘分享卡）
    el.pairHeroCard.addEventListener('click', (e) => {
      if (e.target.closest('#btnAskAiPair')) {
        switchAiContext('pair');
        el.aiWorkbench.scrollIntoView({ behavior: 'smooth', block: 'start' });
        el.inputAiQuestion.focus();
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
      showToast(el.apiKey.value.trim() ? '大模型 API 已启用，现在可以开始深度对话 ✨' : '未填写 Key，将继续使用内置向阳顾问');
    });

    el.btnClearApiConfig.addEventListener('click', () => {
      saveAiConfig({ baseUrl: '', model: '', apiKey: '' });
      updateAiModeUI();
      el.apiConfigDrawer.classList.add('hidden');
      if (state.currentChart && state.currentYearReport) {
        resetWelcomeChat(state.currentChart, state.currentYearReport);
      }
      showToast('已切回免费内置向阳顾问 ☀');
    });

    const handleCopy = () => {
      if (!state.currentChart) {
        showToast('请先填写出生信息并生成星图');
        return;
      }
      copyText(el.aiPromptPreview.textContent);
    };
    el.btnCopyPromptTop.addEventListener('click', handleCopy);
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

    el.savedProfileSelect.addEventListener('change', () => {
      const idx = el.savedProfileSelect.value;
      if (idx === '') return;
      const list = loadProfiles();
      const p = list[Number(idx)];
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
      runCalculation(false);
      showToast(`已载入档案「${p.name}」`);
    });

    // 邀请码本地记忆
    el.inputAccessCode.addEventListener('input', () => {
      try {
        localStorage.setItem(STORAGE_ACCESS_CODE_KEY, el.inputAccessCode.value.trim());
      } catch (e) {}
    });

    // 复制分享链接给微信好友
    el.btnShareLink.addEventListener('click', () => {
      const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
      if (!isHttp) {
        showToast('本地文件模式请按《发给朋友测试指南》部署成网址或直接发送单文件 HTML');
        return;
      }
      const shareUrl = state.appMode === 'pair'
        ? `${window.location.origin}${window.location.pathname}?mode=pair`
        : `${window.location.origin}${window.location.pathname}`;
      const inviteMsg = state.appMode === 'pair'
        ? `💞 我在做一款「向阳历」双人合盘小工具，支持全国县级真太阳时和 2027 运势曲线，点进来测测看帮我提提意见：${shareUrl}`
        : `☀ 我在做一款「向阳历」东方节气星图与流年运势工具（支持全国3251县级真太阳时 + AI解盘），点开测测你的 2027 运势，帮我提提建议：${shareUrl}`;
      copyText(inviteMsg);
      showToast('已复制邀请文案与链接，直接粘贴发微信好友 ☀');
    });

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
        link.download = `向阳历_合盘_${state.currentPair.chartA.input.name}_${state.currentPair.chartB.input.name}.png`;
      } else {
        link.download = `向阳历_${state.currentChart.input.name}_${state.currentYearReport.year}运势卡.png`;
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

  // ---------------- 初始化（默认干净空状态，等待用户填写） ----------------
  function init() {
    updateLeapControl();
    updateLeapControlB();
    renderProfileSelect();
    updateAiModeUI();
    bindEvents();
    initMascotEyes();
    renderPersonASummary(null);
    updateVisibilityStates();
    // 支持 ?mode=pair 直达合盘页 & 内测欢迎条关闭
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mode') === 'pair') {
        switchAppMode('pair');
      }
    } catch (e) {}
    const noticeEl = document.getElementById('welcomeNotice');
    const closeNoticeBtn = document.getElementById('btnCloseNotice');
    if (noticeEl && closeNoticeBtn) {
      closeNoticeBtn.addEventListener('click', () => noticeEl.classList.add('hidden'));
    }
    detectHostedAi();
  }

  init();
})();
