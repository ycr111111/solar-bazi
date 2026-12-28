/**
 * 向阳历 · SolarBazi — 子平八字核心排盘与规则推理引擎
 */
(function (root, factory) {
  const Cal = (typeof module === 'object' && module.exports)
    ? require('./calendar.js')
    : (root.SolarBazi && root.SolarBazi.Calendar);
  const api = factory(Cal);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.SolarBazi = root.SolarBazi || {};
  root.SolarBazi.Bazi = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (Cal) {
  'use strict';

  const STEMS = Cal.STEMS;
  const BRANCHES = Cal.BRANCHES;

  // 五行索引：0木 1火 2土 3金 4水（严格三色同调系：钴蓝深浅阶梯 + 柔雾炭墨）
  const ELEMENTS = ['木', '火', '土', '金', '水'];
  const ELEMENT_COLORS = {
    木: '#3E82BE',
    火: '#6B9FD0',
    土: '#8F96A0',
    金: '#4B5563',
    水: '#1668B2'
  };

  // 天干五行
  const STEM_ELEMENT = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
  // 地支五行
  const BRANCH_ELEMENT = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];

  // 地支藏干 [本气, 中气?, 余气?]（天干索引）
  const HIDDEN_STEMS = [
    [9],          // 子: 癸
    [5, 9, 7],    // 丑: 己癸辛
    [0, 2, 4],    // 寅: 甲丙戊
    [1],          // 卯: 乙
    [4, 1, 9],    // 辰: 戊乙癸
    [2, 6, 4],    // 巳: 丙庚戊
    [3, 5],       // 午: 丁己
    [5, 3, 1],    // 未: 己丁乙
    [6, 8, 4],    // 申: 庚壬戊
    [7],          // 酉: 辛
    [4, 7, 3],    // 戌: 戊辛丁
    [8, 0]        // 亥: 壬甲
  ];

  const HIDDEN_WEIGHTS = [
    [1.0],
    [0.6, 0.25, 0.15],
    [0.6, 0.25, 0.15],
    [1.0],
    [0.6, 0.25, 0.15],
    [0.6, 0.25, 0.15],
    [0.7, 0.3],
    [0.6, 0.25, 0.15],
    [0.6, 0.25, 0.15],
    [1.0],
    [0.6, 0.25, 0.15],
    [0.7, 0.3]
  ];

  // 30 对六十甲子纳音
  const NAYIN_PAIRS = [
    '海中金', '炉中火', '大林木', '路旁土', '剑锋金',
    '山头火', '涧下水', '城头土', '白蜡金', '杨柳木',
    '泉中水', '屋上土', '霹雳火', '松柏木', '长流水',
    '砂中金', '山下火', '平地木', '壁上土', '金箔金',
    '覆灯火', '天河水', '大驿土', '钗钏金', '桑柘木',
    '大溪水', '沙中土', '天上火', '石榴木', '大海水'
  ];

  // 十二长生名称与各日干长生起支
  const LIFE_STAGES = ['长生', '沐浴', '冠带', '临官', '帝旺', '衰', '病', '死', '墓', '绝', '胎', '养'];
  // 阳顺阴逆长生起位（地支索引）
  const CHANGSHENG_START = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3];

  function getTenGod(dayStem, targetStem) {
    const dmEl = STEM_ELEMENT[dayStem];
    const tEl = STEM_ELEMENT[targetStem];
    const sameYinYang = (dayStem % 2) === (targetStem % 2);
    const diff = (tEl - dmEl + 5) % 5;
    if (diff === 0) return sameYinYang ? '比肩' : '劫财';
    if (diff === 1) return sameYinYang ? '食神' : '伤官';
    if (diff === 2) return sameYinYang ? '偏财' : '正财';
    if (diff === 3) return sameYinYang ? '七杀' : '正官';
    return sameYinYang ? '偏印' : '正印';
  }

  function getTenGodShort(god) {
    const map = {
      比肩: '比', 劫财: '劫', 食神: '食', 伤官: '伤',
      偏财: '才', 正财: '财', 七杀: '杀', 正官: '官',
      偏印: '枭', 正印: '印', 日主: '主'
    };
    return map[god] || god;
  }

  function getNaYin(stem, branch) {
    // 已知 stem % 2 === branch % 2，求 60 甲子索引
    let idx = -1;
    for (let i = 0; i < 60; i++) {
      if (i % 10 === stem && i % 12 === branch) {
        idx = i;
        break;
      }
    }
    if (idx < 0) return '';
    return NAYIN_PAIRS[Math.floor(idx / 2)];
  }

  function getLifeStage(dayStem, branch) {
    const start = CHANGSHENG_START[dayStem];
    const isYang = dayStem % 2 === 0;
    const offset = isYang
      ? (branch - start + 12) % 12
      : (start - branch + 12) % 12;
    return LIFE_STAGES[offset];
  }

  function getXunKong(stem, branch) {
    const xunBranch = (branch - stem + 12) % 12;
    const k1 = (xunBranch + 10) % 12;
    const k2 = (xunBranch + 11) % 12;
    return [BRANCHES[k1], BRANCHES[k2]];
  }

  // 构建单个柱对象的完整信息
  function buildPillar(name, stem, branch, dayStem, isDayPillar) {
    const hiddens = HIDDEN_STEMS[branch].map((hs, i) => ({
      stem: hs,
      text: STEMS[hs],
      element: ELEMENTS[STEM_ELEMENT[hs]],
      tenGod: getTenGod(dayStem, hs),
      shortGod: getTenGodShort(getTenGod(dayStem, hs)),
      role: i === 0 ? '本气' : (i === 1 ? '中气' : '余气')
    }));
    const tenGod = isDayPillar ? '日主' : getTenGod(dayStem, stem);
    return {
      name,
      stem,
      branch,
      stemText: STEMS[stem],
      branchText: BRANCHES[branch],
      text: STEMS[stem] + BRANCHES[branch],
      stemElement: ELEMENTS[STEM_ELEMENT[stem]],
      branchElement: ELEMENTS[BRANCH_ELEMENT[branch]],
      tenGod,
      shortGod: getTenGodShort(tenGod),
      hidden: hiddens,
      naYin: getNaYin(stem, branch),
      lifeStage: getLifeStage(dayStem, branch),
      xunKong: getXunKong(stem, branch)
    };
  }

  // ---------------- 刑冲合害关系检测 ----------------
  const STEM_COMBINE = [
    [0, 5, '甲己合土'], [1, 6, '乙庚合金'], [2, 7, '丙辛合水'],
    [3, 8, '丁壬合木'], [4, 9, '戊癸合火']
  ];
  const STEM_CLASH = [
    [0, 6, '甲庚相冲'], [1, 7, '乙辛相冲'], [2, 8, '丙壬相冲'], [3, 9, '丁癸相冲']
  ];
  const BRANCH_LIUHE = [
    [0, 1, '子丑合土'], [2, 11, '寅亥合木'], [3, 10, '卯戌合火'],
    [4, 9, '辰酉合金'], [5, 8, '巳申合水'], [6, 7, '午未合土']
  ];
  const BRANCH_CLASH = [
    [0, 6, '子午相冲'], [1, 7, '丑未相冲'], [2, 8, '寅申相冲'],
    [3, 9, '卯酉相冲'], [4, 10, '辰戌相冲'], [5, 11, '巳亥相冲']
  ];
  const BRANCH_HARM = [
    [0, 7, '子未相害'], [1, 6, '丑午相害'], [2, 5, '寅巳相害'],
    [3, 4, '卯辰相害'], [8, 11, '申亥相害'], [9, 10, '酉戌相害']
  ];
  const BRANCH_SANHE = [
    { set: [8, 0, 4], name: '申子辰三合水局', el: '水', half: [[8, 0, '申子半合水'], [0, 4, '子辰半合水']] },
    { set: [11, 3, 7], name: '亥卯未三合木局', el: '木', half: [[11, 3, '亥卯半合木'], [3, 7, '卯未半合木']] },
    { set: [2, 6, 10], name: '寅午戌三合火局', el: '火', half: [[2, 6, '寅午半合火'], [6, 10, '午戌半合火']] },
    { set: [5, 9, 1], name: '巳酉丑三合金局', el: '金', half: [[5, 9, '巳酉半合金'], [9, 1, '酉丑半合金']] }
  ];
  const BRANCH_SANHUI = [
    { set: [2, 3, 4], name: '寅卯辰三会木局', el: '木' },
    { set: [5, 6, 7], name: '巳午未三会火局', el: '火' },
    { set: [8, 9, 10], name: '申酉戌三会金局', el: '金' },
    { set: [11, 0, 1], name: '亥子丑三会水局', el: '水' }
  ];

  function detectRelations(pillars) {
    // pillars: [{label, stem, branch}]
    const relations = [];
    const seen = new Set();

    function addRel(type, title, detail, level) {
      const key = `${type}:${title}:${detail}`;
      if (!seen.has(key)) {
        seen.add(key);
        relations.push({ type, title, detail, level });
      }
    }

    // 两两检测天干 & 地支
    for (let i = 0; i < pillars.length; i++) {
      for (let j = i + 1; j < pillars.length; j++) {
        const p1 = pillars[i];
        const p2 = pillars[j];
        const pairLabel = `${p1.label}与${p2.label}`;
        const adjacent = Math.abs(i - j) === 1;

        for (const [a, b, desc] of STEM_COMBINE) {
          if ((p1.stem === a && p2.stem === b) || (p1.stem === b && p2.stem === a)) {
            addRel('干合', desc, `${pairLabel}${adjacent ? '贴身相合' : '遥合'}`, 'positive');
          }
        }
        for (const [a, b, desc] of STEM_CLASH) {
          if ((p1.stem === a && p2.stem === b) || (p1.stem === b && p2.stem === a)) {
            addRel('干冲', desc, `${pairLabel}${adjacent ? '紧贴相冲' : '隔冲'}`, 'warn');
          }
        }
        for (const [a, b, desc] of BRANCH_LIUHE) {
          if ((p1.branch === a && p2.branch === b) || (p1.branch === b && p2.branch === a)) {
            addRel('六合', desc, `${pairLabel}${adjacent ? '紧贴六合' : '遥合'}`, 'positive');
          }
        }
        for (const [a, b, desc] of BRANCH_CLASH) {
          if ((p1.branch === a && p2.branch === b) || (p1.branch === b && p2.branch === a)) {
            addRel('六冲', desc, `${pairLabel}${adjacent ? '紧贴相冲' : '遥冲'}`, 'alert');
          }
        }
        for (const [a, b, desc] of BRANCH_HARM) {
          if ((p1.branch === a && p2.branch === b) || (p1.branch === b && p2.branch === a)) {
            addRel('六害', desc, `${pairLabel}相穿`, 'warn');
          }
        }
        // 自刑：辰、午、酉、亥
        if (p1.branch === p2.branch && [4, 6, 9, 11].includes(p1.branch)) {
          addRel('自刑', `${BRANCHES[p1.branch]}${BRANCHES[p2.branch]}自刑`, `${pairLabel}自刑，易自我较真内耗`, 'warn');
        }
        // 子卯刑
        if ((p1.branch === 0 && p2.branch === 3) || (p1.branch === 3 && p2.branch === 0)) {
          addRel('相刑', '子卯无礼之刑', `${pairLabel}相刑`, 'warn');
        }
        // 丑未戌两两相刑
        const cwx = [1, 7, 10];
        if (cwx.includes(p1.branch) && cwx.includes(p2.branch) && p1.branch !== p2.branch) {
          addRel('相刑', `${BRANCHES[p1.branch]}${BRANCHES[p2.branch]}相刑`, `${pairLabel}土库相刑${adjacent ? '力强' : '（隔柱力减，遇岁运引动显象）'}`, 'warn');
        }
        // 寅巳申两两相刑
        const yss = [2, 5, 8];
        if (yss.includes(p1.branch) && yss.includes(p2.branch) && p1.branch !== p2.branch) {
          addRel('相刑', `${BRANCHES[p1.branch]}${BRANCHES[p2.branch]}相刑`, `${pairLabel}相刑`, 'warn');
        }
      }
    }

    // 三合与三会检测
    const branchSet = new Set(pillars.map((p) => p.branch));
    for (const sh of BRANCH_SANHE) {
      if (sh.set.every((b) => branchSet.has(b))) {
        addRel('三合', sh.name, `地支聚齐三合${sh.el}局，气势成片`, 'highlight');
      } else {
        for (const [a, b, desc] of sh.half) {
          if (branchSet.has(a) && branchSet.has(b)) {
            addRel('半合', desc, `地支构成半合${sh.el}局`, 'positive');
          }
        }
      }
    }
    for (const hui of BRANCH_SANHUI) {
      if (hui.set.every((b) => branchSet.has(b))) {
        addRel('三会', hui.name, `地支聚齐三会${hui.el}方局，五行气势极盛`, 'highlight');
      }
    }
    // 三刑全齐
    if ([1, 7, 10].every((b) => branchSet.has(b))) {
      addRel('三刑', '丑未戌三刑全齐', '土库三刑全动，注意资金周转与情绪消化', 'alert');
    }
    if ([2, 5, 8].every((b) => branchSet.has(b))) {
      addRel('三刑', '寅巳申三刑全齐', '三刑齐聚，变动奔波大，宜守稳避冲', 'alert');
    }

    return relations;
  }

  // ---------------- 五行量化、旺衰、格局与喜用神 ----------------
  function analyzeStrengthAndElements(pillars, relations) {
    // 权重模型：月支40，日支15，时支14，年支11，天干各10（合计100分基准）
    const stemW = [9, 10, 0, 10]; // 不计日主自身透干以纯看外助，或给日主基准分
    const branchW = [12, 36, 15, 13];
    const scores = [0, 0, 0, 0, 0]; // 木火土金水

    const list = [pillars.year, pillars.month, pillars.day, pillars.hour];
    list.forEach((p, idx) => {
      if (idx !== 2) {
        scores[STEM_ELEMENT[p.stem]] += stemW[idx];
      } else {
        scores[STEM_ELEMENT[p.stem]] += 8; // 日主自身基数
      }
      const hs = HIDDEN_STEMS[p.branch];
      const hw = HIDDEN_WEIGHTS[p.branch];
      hs.forEach((s, hi) => {
        scores[STEM_ELEMENT[s]] += branchW[idx] * hw[hi];
      });
    });

    // 合局与会局加成
    for (const r of relations) {
      if (r.type === '三会') {
        const elIdx = ELEMENTS.findIndex((e) => r.title.includes(e));
        if (elIdx >= 0) scores[elIdx] += 18;
      } else if (r.type === '三合') {
        const elIdx = ELEMENTS.findIndex((e) => r.title.includes(e));
        if (elIdx >= 0) scores[elIdx] += 12;
      } else if (r.type === '六合') {
        if (r.title.includes('合金')) scores[3] += 6;
        if (r.title.includes('合水')) scores[4] += 6;
        if (r.title.includes('合木')) scores[0] += 6;
        if (r.title.includes('合火')) scores[1] += 5;
        if (r.title.includes('合土')) scores[2] += 5;
      }
    }

    const total = scores.reduce((a, b) => a + b, 0) || 1;
    const percentages = scores.map((v) => Math.round((v / total) * 1000) / 10);

    const dmEl = STEM_ELEMENT[pillars.day.stem];
    const sealEl = (dmEl + 4) % 5; // 印星（生我）
    const outEl = (dmEl + 1) % 5;  // 食伤（我生）
    const wealthEl = (dmEl + 2) % 5; // 财星（我克）
    const officerEl = (dmEl + 3) % 5; // 官杀（克我）

    // 自身党（印 + 比劫）占比（扣除日主基数8后看外援，或用总分算同党比）
    const supportScore = scores[dmEl] + scores[sealEl];
    const supportRatio = supportScore / total;

    // 判日主是否得令（月令本气为印或比劫）
    const monthMainEl = STEM_ELEMENT[HIDDEN_STEMS[pillars.month.branch][0]];
    const deLing = monthMainEl === dmEl || monthMainEl === sealEl;

    // 综合旺衰定级
    let strengthLevel = '中和';
    let isStrong = false;
    if (supportRatio >= 0.56 || (deLing && supportRatio >= 0.50)) {
      strengthLevel = supportRatio >= 0.65 ? '身强' : '中和偏强';
      isStrong = true;
    } else if (supportRatio <= 0.44 || (!deLing && supportRatio <= 0.48)) {
      strengthLevel = supportRatio <= 0.34 ? '身弱' : '中和偏弱';
      isStrong = false;
    } else {
      strengthLevel = deLing ? '中和偏强' : '中和偏弱';
      isStrong = deLing;
    }

    // 格局判定（以月令藏干透出优先，否则取月令本气十神）
    const monthHiddens = HIDDEN_STEMS[pillars.month.branch];
    const visibleStems = [pillars.year.stem, pillars.month.stem, pillars.hour.stem];
    let patternGod = getTenGod(pillars.day.stem, monthHiddens[0]);
    for (const hs of monthHiddens) {
      if (visibleStems.includes(hs)) {
        patternGod = getTenGod(pillars.day.stem, hs);
        break;
      }
    }
    const visibleTenGods = [pillars.year.tenGod, pillars.month.tenGod, pillars.hour.tenGod];
    let patternName = `${patternGod}格`;
    if ((patternGod === '正官' || patternGod === '七杀') && (visibleTenGods.includes('正印') || visibleTenGods.includes('偏印'))) {
      patternName = patternGod === '正官' ? '正官格 · 官印相生' : '七杀格 · 杀印相生';
    } else if ((patternGod === '食神' || patternGod === '伤官') && (visibleTenGods.includes('正财') || visibleTenGods.includes('偏财'))) {
      patternName = `${patternGod}格 · 食伤生财`;
    } else if ((patternGod === '正财' || patternGod === '偏财') && visibleTenGods.includes('正官')) {
      patternName = `${patternGod}格 · 财旺生官`;
    } else if (patternGod === '比肩' || patternGod === '劫财') {
      patternName = patternGod === '比肩' ? '建禄格' : '月刃/羊刃格';
    }

    // 喜用神与忌神判定
    let favorable = [];
    let caution = [];
    let neutralNote = '';
    if (!isStrong) {
      // 身弱：官杀旺优先印星化官，财旺优先比劫担财
      if (scores[officerEl] >= scores[wealthEl] * 0.75) {
        favorable = [ELEMENTS[sealEl], ELEMENTS[dmEl]];
      } else {
        favorable = [ELEMENTS[dmEl], ELEMENTS[sealEl]];
      }
      caution = [ELEMENTS[wealthEl], ELEMENTS[officerEl]];
      // 食伤辩证说明
      if (scores[outEl] < scores[wealthEl]) {
        neutralNote = `${ELEMENTS[outEl]}（食伤）属双刃剑：适度可激发才华与变现冲劲，过旺易泄气生财克印或引动口舌。`;
      } else {
        caution.push(ELEMENTS[outEl]);
      }
    } else {
      // 身强：印旺优先财星破印，比劫旺优先官杀/食伤泄秀
      if (scores[sealEl] > scores[dmEl]) {
        favorable = [ELEMENTS[wealthEl], ELEMENTS[outEl]];
        caution = [ELEMENTS[sealEl], ELEMENTS[dmEl]];
      } else {
        favorable = [ELEMENTS[outEl], ELEMENTS[wealthEl], ELEMENTS[officerEl]].slice(0, 2);
        caution = [ELEMENTS[dmEl], ELEMENTS[sealEl]];
      }
      neutralNote = `${ELEMENTS[officerEl]}（官杀）在有财护航时可助事业定型与掌权。`;
    }

    // 调候参考（冬月喜火暖局，夏月喜水润局）
    const mBranch = pillars.month.branch;
    let climateNote = '气候中和，以扶抑通关为主。';
    if ([11, 0, 1].includes(mBranch)) {
      climateNote = '生于冬季寒湿，调候喜见火（丙丁）暖局照拂，忌寒水冰封。';
    } else if ([5, 6, 7].includes(mBranch)) {
      climateNote = '生于夏季炎燥，调候喜见水（壬癸）润泽降温，忌燥土焦枯。';
    } else if ([8, 9, 10].includes(mBranch)) {
      climateNote = '生于秋季金肃，木气渐收，喜水滋养润土、微火调和，忌金土过重过燥。';
    } else {
      climateNote = '生于春季木气生发，喜阳光（火）舒展、适度金土修剪落地。';
    }

    return {
      elements: ELEMENTS.map((el, i) => ({
        name: el,
        score: Math.round(scores[i] * 10) / 10,
        percent: percentages[i],
        color: ELEMENT_COLORS[el],
        role: i === dmEl ? '比劫' : i === sealEl ? '印星' : i === outEl ? '食伤' : i === wealthEl ? '财星' : '官杀'
      })),
      dmElement: ELEMENTS[dmEl],
      supportPercent: Math.round(supportRatio * 100),
      deLing,
      strengthLevel,
      isStrong,
      patternName,
      favorable,
      caution,
      neutralNote,
      climateNote
    };
  }

  // ---------------- 全盘个性化文本总结 ----------------
  function buildProfileInsights(pillars, analysis, relations, gender) {
    const dm = pillars.day.stemText;
    const dmTraits = {
      甲: '直爽有担当、目标感强、渴望向上生长，重骨气与格局',
      乙: '柔韧细腻、适应力强、善于沟通周旋，外柔内韧',
      丙: '热情开朗、感染力强、大方利落，自带阳光能量',
      丁: '敏感敏锐、洞察力佳、外静内热，擅长在细节处发光',
      戊: '沉稳厚道、守信扛事、重安全感与长期价值',
      己: '温和务实、包容心强、思虑周密，善于经营日常与人情',
      庚: '果决干练、讲义气、抗压强，遇事喜欢直奔核心',
      辛: '精致体面、审美在线、自尊心强，追求品质与分寸感',
      壬: '思维活络、视野开阔、包容变化，有很强的破局悟性',
      癸: '温润聪慧、直觉敏锐、共情力强，善以柔克刚'
    };

    const elMap = {};
    analysis.elements.forEach((e) => { elMap[e.role] = e.percent; });

    const personality = [
      `日主为【${dm}${analysis.dmElement}】，底色${dmTraits[dm]}。`,
      `格局成【${analysis.patternName}】，整体属于「${analysis.strengthLevel}」（印比同党约占 ${analysis.supportPercent}%）。`,
      elMap['官杀'] >= 22
        ? '命局官杀力量较突出，自我要求高、重规则体面，面对压力时容易习惯性往自己身上揽责。'
        : elMap['食伤'] >= 22
          ? '食伤灵动，表达欲与创意感强，不喜欢被死板条框束缚，适合靠才华与作品说话。'
          : elMap['财星'] >= 25
            ? '财星气势充沛，骨子里务实重结果，对物质保障和资产积累有敏锐直觉。'
            : '十神分布相对均衡，处事既有原则也留有弹性。'
    ].join('');

    const career = analysis.isStrong
      ? `你属于自带底气的「${analysis.strengthLevel}」盘，适合主动开疆拓土、承担核心结果。优先向喜用五行【${analysis.favorable.join('、')}】对应的赛道倾斜：用专业产出、商业变现或带团队拿结果来放大优势，越敢行动越容易把势能变成实打实的收益。`
      : `你属于「${analysis.strengthLevel}」而外在机会/责任较重的结构，最忌单打独斗硬扛。核心提运策略是善用【${analysis.favorable.join('、')}】的能量——背靠优质平台/大机构、拿硬核资质背书、借助贵人与靠谱团队借势发力，稳扎稳打反而最容易做出高回报。`;

    const hasDayClash = relations.some((r) => r.type === '六冲' && r.detail.includes('日柱'));
    const hasDayCombine = relations.some((r) => r.type === '六合' && r.detail.includes('日柱'));
    const relationship = [
      `婚姻宫落【${pillars.day.branchText}】（藏干主气${pillars.day.hidden[0].tenGod}），`,
      hasDayCombine ? '日支带合，感情往往与工作圈、长辈介绍或现实默契绑定较深，看重细水长流的陪伴；' : '',
      hasDayClash ? '原局日支逢冲，早年感情磨合期偏多，适合心智更成熟后建立长期关系，日常沟通重在多留空间、少翻旧账；' : '婚姻宫基础相对平稳，重在价值观同频与共同成长；',
      gender === 'female' && elMap['官杀'] >= 20
        ? '女生官星旺，容易慕强且对伴侣有较高期待，相处中把“挑剔”换成“正向引导”，感情会顺滑很多。'
        : '把握好边界感与情绪松弛度，亲密关系就能成为你的能量补给站。'
    ].join('');

    // 健康提示（偏弱五行与过旺五行）
    const sorted = [...analysis.elements].sort((a, b) => a.percent - b.percent);
    const weakest = sorted[0].name;
    const strongest = sorted[sorted.length - 1].name;
    const organMap = {
      木: '肝胆、情绪疏泄、颈椎筋骨与睡眠',
      火: '心血管、睡眠节律、眼睛与上火焦虑',
      土: '脾胃消化、代谢吸收与肌肉疲劳',
      金: '呼吸道、皮肤敏感与免疫防线',
      水: '肾气精力、内分泌、泌尿与循环补水'
    };
    const health = `五行中【${strongest}】偏旺、【${weakest}】偏弱。日常保养重点留意：${organMap[weakest]}，同时避免【${strongest}】过亢带来的压力消耗；多在生活中融入【${analysis.favorable.join('、')}】系作息与环境（如规律补水、亲近绿植、适度流汗），身心状态会明显更轻盈。`;

    return { personality, career, relationship, health };
  }

  // ---------------- 大运排布 ----------------
  function calcDaYun(birthUtcMs, birthSolar, yearStem, monthStem, monthBranch, gender, dayStem) {
    const isYangYear = yearStem % 2 === 0;
    // 阳男阴女顺排，阴男阳女逆排
    const forward = (isYangYear && gender === 'male') || (!isYangYear && gender === 'female');
    const { prev, next } = Cal.getSurroundingJie(birthUtcMs, birthSolar.year);
    const refJie = forward ? next : prev;
    const diffDays = Math.abs(refJie.msUTC - birthUtcMs) / 86400000;

    // 传统三天折一岁，一天折四个月，一时辰折十天（一小时折五天）
    const startYearsFloat = diffDays / 3.0;
    const startYears = Math.floor(diffDays / 3.0);
    const remDays = diffDays - startYears * 3.0;
    const startMonths = Math.floor(remDays * 4.0);
    const startDays = Math.round((remDays * 4.0 - startMonths) * 30.0);

    // 精确推算首步大运交运公历日期
    const startMs = birthUtcMs + startYearsFloat * 365.2422 * 86400000 + 8 * 3600000;
    const sd = new Date(startMs);
    const startDate = {
      year: sd.getUTCFullYear(),
      month: sd.getUTCMonth() + 1,
      day: sd.getUTCDate(),
      formatted: `${sd.getUTCFullYear()}年${sd.getUTCMonth() + 1}月${sd.getUTCDate()}日`
    };

    const list = [];
    for (let i = 1; i <= 8; i++) {
      const step = forward ? i : -i;
      const s = ((monthStem + step) % 10 + 10) % 10;
      const b = ((monthBranch + step) % 12 + 12) % 12;
      const sy = startDate.year + (i - 1) * 10;
      const ey = sy + 9;
      const startAge = sy - birthSolar.year; // 交运当年周岁近似
      list.push({
        index: i,
        stem: s,
        branch: b,
        text: STEMS[s] + BRANCHES[b],
        stemElement: ELEMENTS[STEM_ELEMENT[s]],
        branchElement: ELEMENTS[BRANCH_ELEMENT[b]],
        tenGod: getTenGod(dayStem, s),
        branchMainGod: getTenGod(dayStem, HIDDEN_STEMS[b][0]),
        lifeStage: getLifeStage(dayStem, b),
        naYin: getNaYin(s, b),
        startYear: sy,
        endYear: ey,
        startMonth: startDate.month,
        startDay: startDate.day,
        startAge: startAge,
        nominalAge: startAge + 1,
        switchLabel: `${sy}年${startDate.month}月`
      });
    }

    return {
      direction: forward ? '顺排' : '逆排',
      refJieName: refJie.name,
      refJieTime: refJie.formatted,
      diffDays: Math.round(diffDays * 100) / 100,
      startDesc: `${startYears}岁${startMonths}个月${startDays}天起运`,
      startDate,
      list
    };
  }

  // ---------------- 主排盘入口 ----------------
  function calculateChart(input) {
    // input: { calendarType: 'solar'|'lunar', year, month, day, isLeap, hour, minute, gender: 'male'|'female',
    //          cityName, longitude, tzMeridian, useTrueSolarTime: true, overrideHourBranch: null, earlyLateZi: 'standard' }
    let solarDate;
    let lunarDate;
    if (input.calendarType === 'lunar') {
      solarDate = Cal.lunarToSolar(input.year, input.month, input.day, !!input.isLeap);
      lunarDate = Cal.solarToLunar(solarDate.year, solarDate.month, solarDate.day);
    } else {
      solarDate = { year: input.year, month: input.month, day: input.day };
      lunarDate = Cal.solarToLunar(solarDate.year, solarDate.month, solarDate.day);
    }

    const solarFull = {
      year: solarDate.year,
      month: solarDate.month,
      day: solarDate.day,
      hour: Number(input.hour) || 0,
      minute: Number(input.minute) || 0,
      second: 0
    };

    const lon = typeof input.longitude === 'number' && !isNaN(input.longitude) ? input.longitude : 120.0;
    const tzMeridian = typeof input.tzMeridian === 'number' && !isNaN(input.tzMeridian) ? input.tzMeridian : 120.0;
    const tstInfo = Cal.calcTrueSolarTime(solarFull, lon, tzMeridian);

    // 有效排盘时间（真太阳时或钟表时间）
    const useTST = input.useTrueSolarTime !== false;
    const effTime = useTST ? tstInfo.tst : solarFull;
    const effUtcMs = tstInfo.utcMs; // 节气比较使用绝对物理时间（UTC毫秒，无地域差异）

    // 1. 年柱：以当年立春精确时刻为界
    const termsThisYear = Cal.getSolarTermsOfYear(solarDate.year);
    const liChun = termsThisYear.find((t) => t.name === '立春');
    const baziYear = effUtcMs < liChun.msUTC ? solarDate.year - 1 : solarDate.year;
    const yearGZ = Cal.getYearGanZhi(baziYear);

    // 2. 月柱：以最近的上一个“节”决定月支，再用五虎遁推月干
    const { prev: curJie, next: nextJie } = Cal.getSurroundingJie(effUtcMs, solarDate.year);
    const monthBranch = curJie.monthBranch;
    const monthGZ = Cal.getMonthGanZhi(yearGZ.stem, monthBranch);

    // 3. 日柱：23:00-23:59 为晚子时（默认按传统换日进下一日，可切换早晚子时不换日）
    let dayDate = { year: effTime.year, month: effTime.month, day: effTime.day };
    const isLateZi = effTime.hour === 23;
    if (isLateZi && input.earlyLateZi !== 'keepDay') {
      const nextD = new Date(Date.UTC(effTime.year, effTime.month - 1, effTime.day) + 86400000);
      dayDate = { year: nextD.getUTCFullYear(), month: nextD.getUTCMonth() + 1, day: nextD.getUTCDate() };
    }
    const dayIdx = Cal.getDayGanZhiIndex(dayDate.year, dayDate.month, dayDate.day);
    const dayStem = dayIdx % 10;
    const dayBranch = dayIdx % 12;

    // 4. 时柱：支持临界时辰手动切换 overrideHourBranch
    const defaultHourBranch = Math.floor(((effTime.hour + 1) % 24) / 2);
    const hourBranch = typeof input.overrideHourBranch === 'number' ? input.overrideHourBranch : defaultHourBranch;
    // 若晚子时切不换日，仍需按次日干推时干，此处简化以当前 dayStem 推标准五鼠遁
    const hourGZ = Cal.getHourGanZhi(dayStem, hourBranch);

    const pillars = {
      year: buildPillar('年柱', yearGZ.stem, yearGZ.branch, dayStem, false),
      month: buildPillar('月柱', monthGZ.stem, monthGZ.branch, dayStem, false),
      day: buildPillar('日柱', dayStem, dayBranch, dayStem, true),
      hour: buildPillar('时柱', hourGZ.stem, hourGZ.branch, dayStem, false)
    };

    const pillarList = [
      { label: '年柱', stem: pillars.year.stem, branch: pillars.year.branch },
      { label: '月柱', stem: pillars.month.stem, branch: pillars.month.branch },
      { label: '日柱', stem: pillars.day.stem, branch: pillars.day.branch },
      { label: '时柱', stem: pillars.hour.stem, branch: pillars.hour.branch }
    ];

    const relations = detectRelations(pillarList);
    const analysis = analyzeStrengthAndElements(pillars, relations);
    const insights = buildProfileInsights(pillars, analysis, relations, input.gender || 'female');
    const dayun = calcDaYun(effUtcMs, solarDate, yearGZ.stem, monthGZ.stem, monthGZ.branch, input.gender || 'female', dayStem);

    // 若触发临界时辰预警，同时生成备选时柱的预览对比信息
    let boundaryCompare = null;
    if (useTST && tstInfo.boundary.isNear) {
      const altBranch = tstInfo.boundary.altShichenBranch;
      const altIdx = tstInfo.boundary.altShichenIdx;
      const altGZ = Cal.getHourGanZhi(dayStem, altIdx);
      const altGod = getTenGod(dayStem, altGZ.stem);
      boundaryCompare = {
        defaultHourBranch,
        defaultHourText: Cal.getHourGanZhi(dayStem, defaultHourBranch).text,
        altHourBranch: altIdx,
        altHourText: altGZ.text,
        altTenGod: altGod,
        altBranchName: altBranch,
        distanceMin: Math.round(tstInfo.boundary.distanceMin * 10) / 10,
        boundaryHour: tstInfo.boundary.boundaryHour,
        isOverridden: typeof input.overrideHourBranch === 'number' && input.overrideHourBranch !== defaultHourBranch
      };
    }

    return {
      input: Object.assign({}, input, { longitude: lon, tzMeridian }),
      gender: input.gender || 'female',
      genderLabel: (input.gender || 'female') === 'male' ? '乾造（男）' : '坤造（女）',
      solar: solarFull,
      solarText: `${solarFull.year}年${Cal.pad2(solarFull.month)}月${Cal.pad2(solarFull.day)}日 ${Cal.pad2(solarFull.hour)}:${Cal.pad2(solarFull.minute)}`,
      lunar: lunarDate,
      lunarText: `农历 ${lunarDate.year}年${lunarDate.monthStr} ${lunarDate.dayStr}（${lunarDate.zodiac}）`,
      tstInfo,
      useTrueSolarTime: useTST,
      curJie,
      nextJie,
      pillars,
      fourPillarsText: `${pillars.year.text}  ${pillars.month.text}  ${pillars.day.text}  ${pillars.hour.text}`,
      dayXunKong: pillars.day.xunKong,
      relations,
      analysis,
      insights,
      dayun,
      boundaryCompare
    };
  }

  return {
    ELEMENTS,
    ELEMENT_COLORS,
    STEM_ELEMENT,
    BRANCH_ELEMENT,
    HIDDEN_STEMS,
    getTenGod,
    getTenGodShort,
    getNaYin,
    getLifeStage,
    getXunKong,
    detectRelations,
    calculateChart
  };
});
