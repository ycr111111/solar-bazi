/**
 * 向阳历 · SolarBazi — 流年详析、换运预警、12流月能量日历与 AI Prompt 生成引擎
 */
(function (root, factory) {
  const Cal = (typeof module === 'object' && module.exports)
    ? require('./calendar.js')
    : (root.SolarBazi && root.SolarBazi.Calendar);
  const Bazi = (typeof module === 'object' && module.exports)
    ? require('./bazi.js')
    : (root.SolarBazi && root.SolarBazi.Bazi);
  const api = factory(Cal, Bazi);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.SolarBazi = root.SolarBazi || {};
  root.SolarBazi.Fortune = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (Cal, Bazi) {
  'use strict';

  const STEMS = Cal.STEMS;
  const BRANCHES = Cal.BRANCHES;
  const ELEMENTS = Bazi.ELEMENTS;

  // 评估单个干支（流年或流月）对当前命盘的能量增益/损耗分
  function scoreGanZhiForChart(chart, stem, branch, activeDayun, flowYearGZ) {
    const dmStem = chart.pillars.day.stem;
    const fav = chart.analysis.favorable;
    const caution = chart.analysis.caution;

    const sEl = ELEMENTS[Bazi.STEM_ELEMENT[stem]];
    const bEl = ELEMENTS[Bazi.BRANCH_ELEMENT[branch]];
    const sGod = Bazi.getTenGod(dmStem, stem);
    const bMainStem = Bazi.HIDDEN_STEMS[branch][0];
    const bGod = Bazi.getTenGod(dmStem, bMainStem);

    let score = 68; // 温和基准分（满分100）
    const tags = [];
    const highlights = [];
    const warnings = [];

    // 1. 喜忌五行权重（地支权重高于天干）
    if (fav.includes(sEl)) {
      score += 11;
      tags.push({ text: `${sEl}${sGod}助力`, tone: 'good' });
    } else if (caution.includes(sEl)) {
      score -= 8;
    }

    if (fav.includes(bEl)) {
      score += 15;
      tags.push({ text: `地支${bEl}得气`, tone: 'good' });
    } else if (caution.includes(bEl)) {
      score -= 10;
    }

    // 额外看地支中气是否含喜神（如申藏壬水、辰藏乙癸）
    const hiddenEls = Bazi.HIDDEN_STEMS[branch].slice(1).map((hs) => ELEMENTS[Bazi.STEM_ELEMENT[hs]]);
    if (hiddenEls.some((e) => fav.includes(e))) {
      score += 4;
    }

    // 2. 与原局四柱 + 大运 + 流年的合冲刑害交互
    const basePillars = [
      { label: '年柱', stem: chart.pillars.year.stem, branch: chart.pillars.year.branch },
      { label: '月柱', stem: chart.pillars.month.stem, branch: chart.pillars.month.branch },
      { label: '日柱', stem: chart.pillars.day.stem, branch: chart.pillars.day.branch },
      { label: '时柱', stem: chart.pillars.hour.stem, branch: chart.pillars.hour.branch }
    ];
    if (activeDayun) {
      basePillars.push({ label: '大运', stem: activeDayun.stem, branch: activeDayun.branch });
    }
    if (flowYearGZ) {
      basePillars.push({ label: '流年', stem: flowYearGZ.stem, branch: flowYearGZ.branch });
    }

    const targetLabel = flowYearGZ ? '流月' : '流年';
    const allPillars = [...basePillars, { label: targetLabel, stem, branch }];
    const rels = Bazi.detectRelations(allPillars).filter((r) =>
      r.detail.includes(targetLabel) || r.type === '三会' || r.type === '三合' || r.type === '三刑'
    );

    // 过滤只与本流年/流月真正新产生的三会/三合/三刑
    const baseRelsKeys = new Set(Bazi.detectRelations(basePillars).map((r) => `${r.type}:${r.title}`));
    const freshRels = rels.filter((r) => {
      if (['三会', '三合', '三刑'].includes(r.type)) {
        return !baseRelsKeys.has(`${r.type}:${r.title}`);
      }
      return r.detail.includes(targetLabel);
    });

    // 特殊关键格局交互检测
    const hasOrigZhengGuan = [chart.pillars.year.tenGod, chart.pillars.month.tenGod, chart.pillars.hour.tenGod].includes('正官');
    const hasOrigYin = [chart.pillars.year.tenGod, chart.pillars.month.tenGod, chart.pillars.hour.tenGod].includes('正印');

    // 伤官见官
    if (sGod === '伤官' && hasOrigZhengGuan) {
      score -= hasOrigYin ? 6 : 12;
      warnings.push(hasOrigYin
        ? '透伤官遇原局正官（伤官见官），易生不甘现状或口舌之争，但好在原局有正印制化，保持冷静就能转化为创新变现力。'
        : '伤官见官，情绪和沟通火药味较重，切忌与上级/伴侣硬碰硬或冲动做决定。');
      tags.push({ text: '伤官见官 · 忌冲动', tone: 'warn' });
    }

    // 伏吟检测（与原局或大运某柱干支相同或地支重叠）
    for (const bp of basePillars) {
      if (bp.stem === stem && bp.branch === branch) {
        score -= 7;
        warnings.push(`与${bp.label}【${STEMS[bp.stem]}${BRANCHES[bp.branch]}】伏吟，容易有旧事重提、反复打磨或阶段性情绪拉扯。`);
        tags.push({ text: `伏吟${bp.label}`, tone: 'warn' });
      } else if (bp.branch === branch && bp.label !== '流年' && bp.label !== '大运') {
        if (caution.includes(bEl)) score -= 4;
      }
    }

    // 处理新产生的合冲刑害
    for (const r of freshRels) {
      if (r.type === '六冲') {
        if (r.detail.includes('日柱')) {
          score -= 10;
          warnings.push(`${r.title}引动婚姻宫/自身宫位，行程、心情或关系变动较大，宜主动求变而非被动争执。`);
          tags.push({ text: r.title, tone: 'warn' });
        } else if (r.detail.includes('月柱')) {
          score -= fav.includes(bEl) ? 2 : 7;
          warnings.push(`${r.title}冲动月令事业宫，职场岗位、业务方向或环境易出现调整契机。`);
          tags.push({ text: `${r.title} · 变动`, tone: 'info' });
        } else {
          score -= 4;
          tags.push({ text: r.title, tone: 'warn' });
        }
      } else if (r.type === '三刑') {
        score -= 13;
        warnings.push(`${r.title}，易感琐事纠缠、资金拉扯或身心疲惫，务必放慢节奏、落袋为安。`);
        tags.push({ text: r.title, tone: 'alert' });
      } else if (r.type === '相刑' || r.type === '自刑') {
        score -= 6;
        warnings.push(`${r.title}，注意细节疏漏、合同条款与自我情绪消化。`);
        tags.push({ text: r.title, tone: 'warn' });
      } else if (r.type === '三会' || r.type === '三合') {
        const groupEl = ELEMENTS.find((e) => r.title.includes(e));
        if (fav.includes(groupEl)) {
          score += 12;
          highlights.push(`${r.title}成势且合化为喜用【${groupEl}】，贵人合力极强，是全年高光窗口！`);
          tags.push({ text: r.title, tone: 'good' });
        } else if (caution.includes(groupEl) || groupEl === '火') {
          score -= 12;
          warnings.push(`${r.title}气势过盛，能量偏燥偏猛，防焦虑上火、情绪爆冲与盲目冒进。`);
          tags.push({ text: `${r.title} · 过燥`, tone: 'alert' });
        } else {
          tags.push({ text: r.title, tone: 'info' });
        }
      } else if (r.type === '干合' || r.type === '六合' || r.type === '半合') {
        score += 4;
        highlights.push(`${r.title}（${r.detail}），利于合作洽谈、人际破冰与资源串联。`);
        if (tags.length < 4) tags.push({ text: r.title, tone: 'good' });
      }
    }

    // 限制分数在 [28, 96]
    score = Math.max(28, Math.min(96, Math.round(score)));
    const stars = score >= 82 ? 5 : score >= 72 ? 4 : score >= 58 ? 3 : score >= 45 ? 2 : 1;

    // 现代治愈风行动建议
    const advice = buildModernAdvice(sGod, bGod, score, stars, fav.includes(sEl) || fav.includes(bEl), warnings);

    return {
      stem,
      branch,
      text: STEMS[stem] + BRANCHES[branch],
      stemElement: sEl,
      branchElement: bEl,
      tenGod: sGod,
      branchGod: bGod,
      score,
      stars,
      tags: tags.slice(0, 4),
      relations: freshRels,
      highlights,
      warnings,
      advice
    };
  }

  function buildModernAdvice(sGod, bGod, score, stars, hasFav, warnings) {
    if (stars >= 5) {
      return `高能顺风期！喜用气场到位，思路清透、贵人与助力明显，非常适合推进关键项目、谈合作、做重要规划或主动破局。`;
    }
    if (stars === 4) {
      if (sGod === '正印' || sGod === '偏印' || bGod === '正印') {
        return `稳步上扬期，学习领悟力与贵人缘在线，适合考证复盘、借势上位、梳理节奏，有变动也多指向正向升级。`;
      }
      return `能量偏暖向上，适合把想法落地执行、拓展人脉与洽谈资源，保持专注就能拿到看得见的正反馈。`;
    }
    if (stars === 3) {
      if (sGod === '正财' || sGod === '偏财' || bGod === '正财' || bGod === '偏财') {
        return `务实忙碌期，机会与开销同步增加，适合抓现金流与核心交付，合作分账讲清规则，别因琐事分散精力。`;
      }
      if (sGod === '正官' || sGod === '七杀') {
        return `规则考核与任务密度偏高，属于“先苦后甜、辛苦有得”的节奏，把精力收回到核心指标上，稳住即胜。`;
      }
      return `平稳过渡期，节奏有小波澜但完全可控，宜做好日常沉淀、维护好人际边界，劳逸结合。`;
    }
    // 1~2 星高压预警期
    return `高压休整预警期！外界杂音或情绪躁动感偏强，最忌情绪上头做重大决定（如裸辞、争吵、重仓投资）。主动降速、规律作息、守住钱包与边界，平稳渡过就是大赢。`;
  }

  // ---------------- 计算指定流年的完整分析与 12 流月日历 ----------------
  function analyzeYear(chart, targetYear) {
    const year = Number(targetYear);
    const yGZ = Cal.getYearGanZhi(year);

    // 匹配当年大运，并检测是否为“交脱大运之年（换运年）”
    const dayuns = chart.dayun.list;
    let activeDayun = null;
    let prevDayun = null;
    let isSwitchYear = false;
    let switchInfo = null;

    for (let i = 0; i < dayuns.length; i++) {
      const dy = dayuns[i];
      if (year === dy.startYear) {
        activeDayun = dy;
        prevDayun = i > 0 ? dayuns[i - 1] : null;
        isSwitchYear = true;
        switchInfo = {
          month: dy.startMonth,
          day: dy.startDay,
          fromText: prevDayun ? prevDayun.text : '童限',
          toText: dy.text,
          desc: `约在 ${year}年${dy.startMonth}月${dy.startDay}日 前后，正式由「${prevDayun ? prevDayun.text : '童限'}」交脱换入「${dy.text}」大运！换运前后半年往往伴随赛道、岗位、环境或生活重心的实质性切换。`
        };
        break;
      }
      if (year >= dy.startYear && year <= dy.endYear) {
        activeDayun = dy;
        break;
      }
    }
    if (!activeDayun && dayuns.length > 0) {
      activeDayun = year < dayuns[0].startYear ? null : dayuns[dayuns.length - 1];
    }

    const yearEval = scoreGanZhiForChart(chart, yGZ.stem, yGZ.branch, activeDayun, null);

    // 生成当年 12 个流月（从当年立春 寅月 -> 次年小寒 丑月）
    const termsCur = Cal.getSolarTermsOfYear(year).filter((t) => t.isJie);
    const termsNext = Cal.getSolarTermsOfYear(year + 1).filter((t) => t.isJie);
    // 顺序：当年立春(2), 惊蛰(3), 清明(4), 立夏(5), 芒种(6), 小暑(7), 立秋(8), 白露(9), 寒露(10), 立冬(11), 大雪(0), 次年小寒(1), 次年立春(2用于截止日)
    const curFromLichun = termsCur.filter((t) => t.index >= 2); // 立春..大雪 (11个)
    const nextXiaohan = termsNext.find((t) => t.name === '小寒');
    const nextLichun = termsNext.find((t) => t.name === '立春');
    const monthJies = [...curFromLichun, nextXiaohan];
    const endMarkers = [...curFromLichun.slice(1), nextXiaohan, nextLichun];

    const lunarNames = ['正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '冬月', '腊月'];
    const months = monthJies.map((jie, idx) => {
      const mGZ = Cal.getMonthGanZhi(yGZ.stem, jie.monthBranch);
      // 换运年：按精确交运时间戳判断换运前后的大运归属与换运所在流月
      let monthDayun = activeDayun;
      let isSwitchMonth = false;
      const endJie = endMarkers[idx];
      if (isSwitchYear && switchInfo) {
        const switchMsUTC = Date.UTC(year, switchInfo.month - 1, switchInfo.day) - 8 * 3600000;
        if (endJie.msUTC <= switchMsUTC) {
          monthDayun = prevDayun || activeDayun;
        }
        if (switchMsUTC >= jie.msUTC && switchMsUTC < endJie.msUTC) {
          isSwitchMonth = true;
        }
      }
      const mEval = scoreGanZhiForChart(chart, mGZ.stem, mGZ.branch, monthDayun, yGZ);
      // 截止日为下一个节前一天
      const endDateObj = new Date(endJie.msUTC - 86400000 + 8 * 3600000);
      const startStr = `${jie.bjt.month}.${jie.bjt.day}`;
      const endStr = `${endDateObj.getUTCMonth() + 1}.${endDateObj.getUTCDate()}`;

      return {
        index: idx + 1,
        lunarName: lunarNames[idx],
        jieName: jie.name,
        solarRange: `${startStr} – ${endStr}`,
        startYear: jie.bjt.year,
        isSwitchMonth,
        ...mEval
      };
    });

    // 提炼全年最佳月份与重点避坑月份
    const sortedMonths = [...months].sort((a, b) => b.score - a.score);
    const bestMonths = sortedMonths.slice(0, 3);
    const cautionMonths = [...months].sort((a, b) => a.score - b.score).slice(0, 2);

    // 年度关键词与定调
    const yearTheme = buildYearTheme(yearEval, isSwitchYear, activeDayun, chart);

    // 分项维度建议（事业/财运/感情/身心）
    const aspects = buildYearAspects(chart, yearEval, activeDayun, isSwitchYear, bestMonths, cautionMonths);

    const reportBase = {
      year,
      ganZhi: yGZ.text,
      zodiac: Cal.ZODIACS[(year - 4) % 12],
      naYin: Bazi.getNaYin(yGZ.stem, yGZ.branch),
      activeDayun,
      prevDayun,
      isSwitchYear,
      switchInfo,
      eval: yearEval,
      theme: yearTheme,
      aspects,
      months,
      bestMonths,
      cautionMonths
    };

    // 专项命理特征预计算（婚姻红鸾/夫妻宫/官杀财星、事业驿马、财运财库、文昌贵人）
    reportBase.topicSignals = computeTopicSignals(chart, reportBase);
    return reportBase;
  }

  // ---------------- 专项命理特征预计算引擎（神煞 + 宫位 + 应期） ----------------
  const LIUHE_MAP = { 0: 1, 1: 0, 2: 11, 11: 2, 3: 10, 10: 3, 4: 9, 9: 4, 5: 8, 8: 5, 6: 7, 7: 6 };
  const PEACH_BY_MOD4 = [9, 6, 3, 0]; // 申子辰->酉, 巳酉丑->午, 寅午戌->卯, 亥卯未->子
  const YIMA_BY_MOD4 = [2, 11, 8, 5]; // 申子辰->寅, 巳酉丑->亥, 寅午戌->申, 亥卯未->巳
  const WENCHANG_BY_STEM = [5, 6, 8, 9, 8, 9, 11, 0, 2, 3];
  const GUIREN_BY_STEM = [[1, 7], [0, 8], [11, 9], [11, 9], [1, 7], [0, 8], [1, 7], [2, 6], [3, 5], [3, 5]];

  function computeTopicSignals(chart, report) {
    const p = chart.pillars;
    const dmStem = p.day.stem;
    const yearBranch = p.year.branch;
    const dayBranch = p.day.branch;
    const isFemale = chart.input.gender === 'female';
    const yGZ = Cal.getYearGanZhi(report.year);
    const dy = report.activeDayun;

    // 1. 传统神煞星曜定位
    const hongLuan = (3 - yearBranch + 12) % 12;
    const tianXi = (hongLuan + 6) % 12;
    const peachSet = Array.from(new Set([PEACH_BY_MOD4[yearBranch % 4], PEACH_BY_MOD4[dayBranch % 4]]));
    const yiMaSet = Array.from(new Set([YIMA_BY_MOD4[yearBranch % 4], YIMA_BY_MOD4[dayBranch % 4]]));
    const wenChang = WENCHANG_BY_STEM[dmStem];
    const guiRenSet = GUIREN_BY_STEM[dmStem] || [];

    const stars = {
      hongLuan,
      hongLuanText: BRANCHES[hongLuan],
      tianXi,
      tianXiText: BRANCHES[tianXi],
      peach: peachSet,
      peachText: peachSet.map((b) => BRANCHES[b]).join('、'),
      yiMa: yiMaSet,
      yiMaText: yiMaSet.map((b) => BRANCHES[b]).join('、'),
      wenChang,
      wenChangText: BRANCHES[wenChang],
      guiRen: guiRenSet,
      guiRenText: guiRenSet.map((b) => BRANCHES[b]).join('、')
    };

    // 2. 婚姻与感情专项预计算
    const mainSpouseGod = isFemale ? '正官' : '正财';
    const subSpouseGod = isFemale ? '七杀' : '偏财';
    const spouseGods = [mainSpouseGod, subSpouseGod];
    const spouseStarName = isFemale ? '官杀夫星' : '财星妻星';
    const clashGod = isFemale ? '伤官' : '劫财';

    // 扫描原局配偶星显隐
    const origSpouseHits = [];
    const pillarArr = [
      { key: 'year', name: '年柱', obj: p.year },
      { key: 'month', name: '月柱', obj: p.month },
      { key: 'day', name: '日柱', obj: p.day },
      { key: 'hour', name: '时柱', obj: p.hour }
    ];
    let hasOrigMainSpouse = false;
    let hasOrigSubSpouse = false;
    pillarArr.forEach((item) => {
      if (item.key !== 'day' && spouseGods.includes(item.obj.tenGod)) {
        origSpouseHits.push(`${item.name}透${item.obj.tenGod}(${item.obj.stemText})`);
        if (item.obj.tenGod === mainSpouseGod) hasOrigMainSpouse = true;
        if (item.obj.tenGod === subSpouseGod) hasOrigSubSpouse = true;
      }
      const mainH = item.obj.hidden[0];
      if (mainH && spouseGods.includes(mainH.tenGod)) {
        origSpouseHits.push(`${item.name}地支本气藏${mainH.tenGod}(${item.obj.branchText})`);
        if (mainH.tenGod === mainSpouseGod) hasOrigMainSpouse = true;
        if (mainH.tenGod === subSpouseGod) hasOrigSubSpouse = true;
      }
    });
    const origSpouseMixed = hasOrigMainSpouse && hasOrigSubSpouse;

    // 原局夫妻宫状态
    const dayPalaceRels = chart.relations.filter((r) => r.detail.includes('日柱'));
    const origPalaceHasClash = dayPalaceRels.some((r) => r.type === '六冲');
    const origPalaceHasCombine = dayPalaceRels.some((r) => ['六合', '三合', '半合', '干合'].includes(r.type));
    const dayPalaceDesc = [
      `日支夫妻宫落【${p.day.branchText}】（本气${p.day.hidden[0] ? p.day.hidden[0].tenGod : ''}）`,
      origPalaceHasCombine ? '原局有合入夫妻宫之象，对稳定亲密关系有天然向心力' : '',
      origPalaceHasClash ? '原局带冲夫妻宫，感情易在磨合或现实变动中出现反复拉扯' : ''
    ].filter(Boolean).join('；');

    // 当年大运与流年动婚信号扫描
    const marriageSignals = [];
    const marriageBlockers = [];
    let marriageScore = 58;

    const dyBranch = dy ? dy.branch : -1;
    const dyStem = dy ? dy.stem : -1;
    const dyStemGod = dy ? Bazi.getTenGod(dmStem, dyStem) : '';

    if (dy) {
      if (dyBranch === hongLuan) {
        marriageScore += 14;
        marriageSignals.push(`大运「${dy.text}」地支正踩你的红鸾星【${stars.hongLuanText}】，属于十年级别的强动婚与成家大周期`);
      } else if (dyBranch === tianXi) {
        marriageScore += 11;
        marriageSignals.push(`大运「${dy.text}」地支踩中天喜星【${stars.tianXiText}】，十年周期自带婚喜与家庭升温气场`);
      } else if (peachSet.includes(dyBranch)) {
        marriageScore += 8;
        marriageSignals.push(`大运「${dy.text}」踩中桃花位，异性缘与情感活跃度明显提升`);
      }
      if (Math.abs(dmStem - dyStem) === 5) {
        marriageScore += 8;
        marriageSignals.push(`大运天干与日主成【${STEMS[dmStem]}${STEMS[dyStem]}相合】，关系走向务实定型与责任绑定`);
      }
      if (LIUHE_MAP[dayBranch] === dyBranch) {
        marriageScore += 9;
        marriageSignals.push(`大运地支与夫妻宫成六合，大运期极利于感情落定成家`);
      }
      if (spouseGods.includes(dyStemGod)) {
        marriageScore += 7;
        marriageSignals.push(`大运透出${dyStemGod}（${spouseStarName}），正缘议题贯穿本步大运`);
      }
    }

    // 流年信号
    const yearStemGod = report.eval.tenGod;
    const yearBranchGod = report.eval.branchGod;
    if (yGZ.branch === hongLuan) {
      marriageScore += 16;
      marriageSignals.push(`${report.year}流年地支【${BRANCHES[yGZ.branch]}】正值红鸾星动，是典型的动婚/领证应期年份`);
    } else if (yGZ.branch === tianXi) {
      marriageScore += 14;
      marriageSignals.push(`${report.year}流年地支【${BRANCHES[yGZ.branch]}】正值天喜星动，利订婚、添喜与确定关系`);
    } else if (peachSet.includes(yGZ.branch)) {
      marriageScore += 9;
      marriageSignals.push(`${report.year}流年踩中桃花星【${BRANCHES[yGZ.branch]}】，脱单与感情推进机会多`);
    }

    if (spouseGods.includes(yearStemGod) || spouseGods.includes(yearBranchGod)) {
      marriageScore += 11;
      marriageSignals.push(`流年显动${spouseStarName}（天干${yearStemGod} / 地支${yearBranchGod}），对象议题台面化`);
    }
    if (Math.abs(dmStem - yGZ.stem) === 5) {
      marriageScore += 10;
      marriageSignals.push(`流年天干与日主【${STEMS[dmStem]}${STEMS[yGZ.stem]}五合】，易有定情、同居或领证之象`);
    }
    if (LIUHE_MAP[dayBranch] === yGZ.branch || (dayBranch !== yGZ.branch && (dayBranch % 4) === (yGZ.branch % 4))) {
      marriageScore += 11;
      marriageSignals.push(`流年地支【${BRANCHES[yGZ.branch]}】合入夫妻宫【${p.day.branchText}】，感情向心力强、利于落地`);
    } else if (Math.abs(dayBranch - yGZ.branch) === 6) {
      marriageScore += 4;
      marriageSignals.push(`流年冲动夫妻宫（${p.day.branchText}${BRANCHES[yGZ.branch]}相冲），属于“不进则退”的感情分水岭——谈妥即定型，勉强易生变`);
      marriageBlockers.push(`夫妻宫受流年六冲牵动，沟通极易因现实变化起波澜，切忌冷战或赌气`);
    }

    // 辰戌丑未土库互动牵动夫妻宫
    const tombBranches = [1, 4, 7, 10];
    if (tombBranches.includes(dayBranch) && tombBranches.includes(yGZ.branch) && dayBranch !== yGZ.branch) {
      marriageScore += 5;
      marriageSignals.push(`流年【${BRANCHES[yGZ.branch]}】引动夫妻宫所在四库气场，感情进入务实算账、决定去留的决断期`);
    }

    // 婚姻阻力/卡点检测
    const hasYearShangGuanJianGuan = isFemale && (yearStemGod === '伤官') && (hasOrigMainSpouse || report.eval.tags.some((t) => t.text.includes('伤官见官')));
    if (hasYearShangGuanJianGuan) {
      marriageScore -= 9;
      marriageBlockers.push(`女命流年透伤官遇原局正官（伤官见官），对伴侣挑剔度升高，谈婚论嫁易因房子、彩礼或细节态度突然上火`);
    }
    if (!isFemale && (yearStemGod === '劫财' || yearBranchGod === '劫财')) {
      marriageScore -= 8;
      marriageBlockers.push(`男命流年见劫财，易有感情竞争、大额筹备开销压力或因固执己见引发伴侣不满`);
    }
    if (report.eval.warnings.some((w) => w.includes('三刑') || w.includes('伏吟'))) {
      marriageScore -= 5;
      marriageBlockers.push(`流年带刑或伏吟，筹备婚事或长辈沟通时容易反复拉扯、觉得身心疲惫`);
    }
    if (report.isSwitchYear) {
      marriageSignals.push(`本年正值换运交脱节点（${report.switchInfo.fromText} → ${report.switchInfo.toText}），生活重心与伴侣关系易迎来新阶段切换`);
    }

    marriageScore = Math.max(38, Math.min(96, Math.round(marriageScore)));

    // 扫描 12 流月精准动婚窗口与防吵月
    const marriageMonthScores = report.months.map((m) => {
      let ms = m.score;
      const reasons = [];
      if (m.branch === hongLuan) { ms += 16; reasons.push('红鸾月'); }
      if (m.branch === tianXi) { ms += 14; reasons.push('天喜月'); }
      if (peachSet.includes(m.branch)) { ms += 8; reasons.push('桃花月'); }
      if (spouseGods.includes(m.tenGod)) { ms += 10; reasons.push(`透${m.tenGod}`); }
      if (LIUHE_MAP[dayBranch] === m.branch) { ms += 12; reasons.push('六合夫妻宫'); }
      else if (dayBranch !== m.branch && (dayBranch % 4) === (m.branch % 4)) { ms += 7; reasons.push('半合夫妻宫'); }
      if (Math.abs(dmStem - m.stem) === 5) { ms += 8; reasons.push('日主相合'); }

      let risk = 0;
      const riskReasons = [];
      if (Math.abs(dayBranch - m.branch) === 6) { risk += 12; riskReasons.push('冲夫妻宫'); }
      if (m.tenGod === clashGod) { risk += 9; riskReasons.push(isFemale ? '伤官挑剔' : '劫财争执'); }
      if (m.tags.some((t) => t.text.includes('伤官见官') || t.text.includes('三刑') || t.text.includes('过燥'))) {
        risk += 10;
        riskReasons.push('气场偏燥易吵架');
      }
      if (m.score <= 56) { risk += 8; riskReasons.push('能量低压'); }

      return { month: m, loveScore: ms - risk * 0.5, riskScore: risk + (100 - m.score) * 0.4, reasons, riskReasons };
    });

    const bestMarriageMonths = [...marriageMonthScores]
      .sort((a, b) => b.loveScore - a.loveScore)
      .slice(0, 3)
      .map((x) => ({
        lunarName: x.month.lunarName,
        text: x.month.text,
        solarRange: x.month.solarRange,
        score: x.month.score,
        reasons: x.reasons.length ? x.reasons : ['喜用顺风月']
      }));

    const cautionMarriageMonths = [...marriageMonthScores]
      .sort((a, b) => b.riskScore - a.riskScore)
      .slice(0, 2)
      .map((x) => ({
        lunarName: x.month.lunarName,
        text: x.month.text,
        solarRange: x.month.solarRange,
        score: x.month.score,
        reasons: x.riskReasons.length ? x.riskReasons : ['高压波动月']
      }));

    let marriageVerdict = '';
    if (marriageScore >= 76 && marriageBlockers.length === 0) {
      marriageVerdict = '强动婚/定型顺风年：婚喜信号集中且阻力偏小，非常利于推进订婚、领证或遇见高契合正缘。';
    } else if (marriageScore >= 68) {
      marriageVerdict = '有明确动婚窗口，但带现实磨合考验：适合先稳住沟通、把条件谈透，再卡准高光月份顺势落地。';
    } else {
      marriageVerdict = '偏沉淀与筛选之年：感情更适合顺其自然、加深了解或修复关系，不必为了赶年份仓促做决定。';
    }

    // 3. 事业驿马与转型信号
    const yiMaMonths = report.months.filter((m) => yiMaSet.includes(m.branch));
    const careerMoveSignals = [];
    if (report.isSwitchYear) careerMoveSignals.push(`十年换运年（${report.switchInfo.fromText}→${report.switchInfo.toText}），赛道/岗位切换意愿极强`);
    if (dy && yiMaSet.includes(dyBranch)) careerMoveSignals.push(`大运踩驿马【${BRANCHES[dyBranch]}】，适合跨城、出差、跳槽或拓展外部市场`);
    if (yiMaSet.includes(yGZ.branch)) careerMoveSignals.push(`${report.year}流年踩驿马【${BRANCHES[yGZ.branch]}】，职场变动、外派或新机会活跃`);
    if (careerMoveSignals.length === 0) careerMoveSignals.push(`当年以「${yearStemGod}/${yearBranchGod}」为主线，适合深耕核心交付并在高光月份谈薪晋升`);

    // 4. 财运与置业信号
    const wealthElObj = chart.analysis.elements.find((e) => e.role === '财星');
    const wealthPct = wealthElObj ? wealthElObj.percent : 0;
    const isWealthYear = ['正财', '偏财'].includes(yearStemGod) || ['正财', '偏财'].includes(yearBranchGod);
    const wealthSignals = [
      `原局财星占比约 ${wealthPct}%（${chart.analysis.isStrong ? '身强能任财，利于主动扩大变现' : '以稳健专业溢价与合作分润为佳'}）`,
      isWealthYear ? `${report.year}流年直接显动财星（${yearStemGod}/${yearBranchGod}），赚钱机会与大额开销同步活跃` : `流年以「${yearStemGod}」生发或护航，宜先筑护城河再谈扩张`
    ];

    // 5. 学业/考证/贵人信号
    const guiRenMonths = report.months.filter((m) => guiRenSet.includes(m.branch));
    const wenChangMonths = report.months.filter((m) => m.branch === wenChang);

    return {
      stars,
      marriage: {
        score: marriageScore,
        spouseStarName,
        origSpouseSummary: origSpouseHits.length ? origSpouseHits.join('、') : `原局天干本气${spouseStarName}不显，重在岁运引动与夫妻宫互动`,
        origSpouseMixed,
        dayPalaceDesc,
        verdict: marriageVerdict,
        signals: marriageSignals.length ? marriageSignals : ['本年以平稳互动为主，重在日常用心经营'],
        blockers: marriageBlockers,
        bestMonths: bestMarriageMonths,
        cautionMonths: cautionMarriageMonths
      },
      career: {
        signals: careerMoveSignals,
        yiMaMonths: yiMaMonths.map((m) => `${m.lunarName}(${m.solarRange})`)
      },
      wealth: {
        pct: wealthPct,
        isWealthYear,
        signals: wealthSignals
      },
      noble: {
        guiRenMonths: guiRenMonths.map((m) => `${m.lunarName}(${m.solarRange})`),
        wenChangMonths: wenChangMonths.map((m) => `${m.lunarName}(${m.solarRange})`)
      }
    };
  }

  function buildYearTheme(yearEval, isSwitchYear, activeDayun, chart) {
    const parts = [];
    if (isSwitchYear) parts.push('换运破旧');
    if (yearEval.score >= 76) parts.push('顺势舒展');
    else if (yearEval.score >= 62) parts.push('稳中求进');
    else parts.push('守正避冲');

    if (['正财', '偏财'].includes(yearEval.tenGod) || ['正财', '偏财'].includes(yearEval.branchGod)) {
      parts.push('财动务实');
    } else if (['正印', '偏印'].includes(yearEval.tenGod)) {
      parts.push('贵人赋能');
    } else if (['食神', '伤官'].includes(yearEval.tenGod)) {
      parts.push('创意求变');
    } else if (['正官', '七杀'].includes(yearEval.tenGod)) {
      parts.push('定型进阶');
    } else {
      parts.push('合众聚力');
    }

    const headline = parts.slice(0, 3).join(' · ');
    const summary = [
      isSwitchYear ? `这一年恰逢十年大运切换，外部环境与内在重心都会迎来明显转折。` : `本年行运在【${activeDayun ? activeDayun.text : '原局'}】大运框架下展开。`,
      `流年呈现「${yearEval.tenGod}」透干、「${yearEval.branchGod}」坐支之象，整体能量评分 ${yearEval.score} 分。`,
      yearEval.warnings.length > 0
        ? `核心看点在于“借势而不硬冲”：${yearEval.warnings[0]}`
        : `整体气场较为柔和顺畅，把握好高光月份集中发力，收获感会很明显。`
    ].join('');

    return { headline, summary };
  }

  function buildYearAspects(chart, yearEval, activeDayun, isSwitchYear, bestMonths, cautionMonths) {
    const bestStr = bestMonths.map((m) => `${m.lunarName}(${m.solarRange})`).join('、');
    const warnStr = cautionMonths.map((m) => `${m.lunarName}(${m.solarRange})`).join('、');

    return {
      career: `${isSwitchYear ? '换运之年职场极易出现岗位调整、项目切换或新赛道机会。' : '事业主线围绕巩固优势与务实拿结果展开。'}重要谈判、跳槽或立项优先安排在【${bestStr}】；在【${warnStr}】切忌意气用事硬杠规则。`,
      wealth: `流年财星与合作议题活跃，适合抓稳现金流与专业变现。涉及大额支出、合作分账或投资时务必先算安全垫，高压月份坚决不做高杠杆决策。`,
      love: `关系关键词是“坦诚沟通 + 情绪留白”。单身者在高光水木/喜用月份更容易遇到同频对象；有伴侣者注意别把工作焦躁带回亲密关系里，多聊未来小目标少翻旧账。`,
      health: `重点护好作息与情绪松弛感。遇到【${warnStr}】等能量偏燥或压力偏大的月份，刻意安排轻运动、补水早睡与独处放空，状态就能稳稳托住。`
    };
  }

  // ---------------- 一键生成结构化 AI 深度解盘 Prompt ----------------
  function buildAIPrompt(chart, yearReport, userQuestion, topicContext) {
    const p = chart.pillars;
    const ts = yearReport.topicSignals || computeTopicSignals(chart, yearReport);
    const relText = chart.relations.map((r) => `${r.title}(${r.detail})`).join('；') || '原局刑冲合害较少';
    const dyText = chart.dayun.list.map((d) => `${d.text}(${d.startYear}-${d.endYear})`).join(' → ');
    const monthBrief = yearReport.months.map((m) => `${m.lunarName}${m.text}[${m.solarRange}] ${m.score}分(${m.stars}星)`).join('；');
    const ctxLine = topicContext && (topicContext.topicLabel || topicContext.realityStatus)
      ? `- 咨询场景：${topicContext.topicLabel || '综合咨询'}${topicContext.realityStatus ? ` ｜ 当前现实状态：${topicContext.realityStatus}` : ''}`
      : '';

    return [
      `请你作为一位精通传统子平命理、同时擅长现代心理学与务实决策分析的顾问，基于以下【已经由高精度天文历法引擎核验无误】的命盘与专项特征数据进行深度解读（请勿重新推算干支或神煞，直接以本数据为准）：`,
      ``,
      `【基本信息】`,
      `- 性别：${chart.genderLabel}`,
      `- 公历：${chart.solarText} ｜ 农历：${chart.lunarText}`,
      `- 出生地经度：${chart.input.longitude.toFixed(2)}° ｜ 真太阳时：${chart.tstInfo.tstFormatted}${chart.boundaryCompare ? `（注意：距时辰交界仅 ${chart.boundaryCompare.distanceMin} 分钟，当前采用 ${p.hour.text}，备选临界时柱为 ${chart.boundaryCompare.altHourText}）` : ''}`,
      ctxLine,
      ``,
      `【四柱八字】`,
      `- 年柱：${p.year.text}（${p.year.tenGod}｜藏干：${p.year.hidden.map(h => h.text + h.shortGod).join(' ')}｜纳音：${p.year.naYin}）`,
      `- 月柱：${p.month.text}（${p.month.tenGod}｜藏干：${p.month.hidden.map(h => h.text + h.shortGod).join(' ')}｜纳音：${p.month.naYin}）`,
      `- 日柱：${p.day.text}（日主｜藏干：${p.day.hidden.map(h => h.text + h.shortGod).join(' ')}｜旬空：${chart.dayXunKong.join('')}）`,
      `- 时柱：${p.hour.text}（${p.hour.tenGod}｜藏干：${p.hour.hidden.map(h => h.text + h.shortGod).join(' ')}｜纳音：${p.hour.naYin}）`,
      ``,
      `【格局与作用关系】`,
      `- 格局：${chart.analysis.patternName} ｜ 旺衰：${chart.analysis.strengthLevel}（印比约 ${chart.analysis.supportPercent}%）`,
      `- 喜用参考：${chart.analysis.favorable.join('、')} ｜ 忌神注意：${chart.analysis.caution.join('、')}`,
      `- 原局关系：${relText}`,
      `- 起运与大运：${chart.dayun.startDesc}（约${chart.dayun.startDate.formatted}交运，${chart.dayun.direction}）；${dyText}`,
      ``,
      `【专项命理预计算特征（已精准核验）】`,
      `- 关键星曜：红鸾【${ts.stars.hongLuanText}】｜ 天喜【${ts.stars.tianXiText}】｜ 桃花【${ts.stars.peachText}】｜ 驿马【${ts.stars.yiMaText}】｜ 文昌【${ts.stars.wenChangText}】｜ 天乙贵人【${ts.stars.guiRenText}】`,
      `- 婚姻与夫妻宫：${ts.marriage.dayPalaceDesc}；原局${ts.marriage.spouseStarName}：${ts.marriage.origSpouseSummary}${ts.marriage.origSpouseMixed ? '（略带混杂）' : ''}`,
      `- ${yearReport.year}年动婚信号（指数 ${ts.marriage.score}/100）：${ts.marriage.signals.join('；')}${ts.marriage.blockers.length ? ` ｜ 感情卡点：${ts.marriage.blockers.join('；')}` : ''}`,
      `- ${yearReport.year}年婚喜高光月：${ts.marriage.bestMonths.map((m) => `${m.lunarName}${m.text}[${m.solarRange},${m.reasons.join('/')}]`).join('、')} ｜ 防吵避坑月：${ts.marriage.cautionMonths.map((m) => `${m.lunarName}${m.text}[${m.solarRange},${m.reasons.join('/')}]`).join('、')}`,
      `- 事业驿马与变动：${ts.career.signals.join('；')}${ts.career.yiMaMonths.length ? ` ｜ 驿马月：${ts.career.yiMaMonths.join('、')}` : ''}`,
      `- 财运与贵人：${ts.wealth.signals.join('；')}${ts.noble.guiRenMonths.length ? ` ｜ 贵人月：${ts.noble.guiRenMonths.join('、')}` : ''}`,
      ``,
      `【重点关注年份：${yearReport.year} ${yearReport.ganZhi}年】`,
      `- 当年大运：${yearReport.activeDayun ? yearReport.activeDayun.text : '童限'}${yearReport.isSwitchYear ? `（★本年为换运年：${yearReport.switchInfo.desc}）` : ''}`,
      `- 流年节奏：${yearReport.theme.headline}（综合评分 ${yearReport.eval.score}）`,
      `- 12流月概览：${monthBrief}`,
      ``,
      `【我想重点咨询的问题】`,
      userQuestion && userQuestion.trim() ? userQuestion.trim() : `请结合我的全盘与 ${yearReport.year} 年走势，用温暖、现代、可落地的语言，拆解我在事业转型、财务规划、亲密关系和情绪保养上的核心抓手与避坑建议。`
    ].filter((line, idx, arr) => !(line === '' && arr[idx - 1] === '')).join('\n');
  }

  // ---------------- 内置向阳顾问（零配置专项智能问答引擎） ----------------
  function answerQuestionLocally(chart, report, question, topicContext) {
    const q = (question || '').trim();
    const p = chart.pillars;
    const a = chart.analysis;
    const fav = a.favorable;
    const caution = a.caution;
    const ts = report.topicSignals || computeTopicSignals(chart, report);
    const ctxTopic = (topicContext && topicContext.topicId) || '';
    const reality = (topicContext && topicContext.realityStatus) || '';

    const favLifestyle = {
      木: { color: '森林绿、薄荷青、青碧色', dir: '东方 / 东南方', action: '早睡养肝、亲近公园绿植、多做拉伸或轻有氧，借助团队与成长型学习打开局面' },
      火: { color: '珊瑚橙、暖红、向日葵金', dir: '南方', action: '多晒上午太阳、保持热情表达与作品输出，主动社交展示才华' },
      土: { color: '暖米色、焦糖杏、琥珀黄', dir: '本地居中 / 西南 / 东北', action: '建立稳定作息与储蓄安全垫，深耕长期复利型技能或实体资产' },
      金: { color: '奶白色、香槟金、浅银灰', dir: '西方 / 西北方', action: '做好断舍离与目标聚焦，用规则、复盘和专业壁垒提升议价能力' },
      水: { color: '晴空蓝、深海蓝、墨黑', dir: '北方', action: '规律喝水补水、靠近水景/游泳泡澡放松、通过阅读思考与借力贵人/大平台破局' }
    };

    const bestText = report.bestMonths
      .map((m) => `**${m.lunarName}（${m.text}，公历 ${m.solarRange}，${m.score}分）**`)
      .join('、');
    const warnText = report.cautionMonths
      .map((m) => `**${m.lunarName}（${m.text}，公历 ${m.solarRange}，${m.score}分）**`)
      .join('、');

    // 检查是否问了具体某年某月某日（择吉精准流日拆解）
    const exactDateMatch = q.match(/(19\d{2}|20\d{2})\s*年\s*(1[0-2]|[1-9])\s*月\s*([12]\d|3[01]|[1-9])\s*日/);
    let specificDateBlock = '';
    if (exactDateMatch) {
      try {
        const dInfo = analyzeDay(chart, Number(exactDateMatch[1]), Number(exactDateMatch[2]), Number(exactDateMatch[3]));
        const isMar = /领证|订婚|结婚|家长|约会/.test(q);
        const isCar = /面试|签约|跳槽|合同|谈薪/.test(q);
        const isMov = /搬家|买房|置业|大额/.test(q);
        const sceneScore = isMar ? dInfo.goalScores.marriage : isCar ? dInfo.goalScores.career : isMov ? dInfo.goalScores.move : dInfo.score;
        const sceneName = isMar ? '婚喜/领证适配' : isCar ? '面试/签约适配' : isMov ? '搬家/置业适配' : '综合个人日运';
        specificDateBlock = [
          `📅 **指定日期择吉拆解：${dInfo.solarYear}年${dInfo.solarMonth}月${dInfo.solarDay}日（农历${dInfo.lunar.monthStr}${dInfo.lunar.dayStr} · ${dInfo.dayGZ.text}日 · ${dInfo.jianChu}日）**`,
          `- **${sceneName}**：**${sceneScore} 分**（${dInfo.levelLabel}${dInfo.shenSha.length ? ` · 踩中${dInfo.shenSha.slice(0, 3).join('/')}` : ''}）。`,
          `- **当日结论**：${dInfo.summary}`,
          `- **专属宜**：${dInfo.suitable.join('、')} ｜ **专属忌**：${dInfo.avoid.join('、')}。`,
          `- **推荐黄金吉时**：${dInfo.bestHours.map((h) => `**${h.branchText}时(${h.clockRange} · ${h.reason})**`).join('、')}。`
        ].join('\n');
      } catch (e) {}
    }

    // 检查是否问了特定公历/农历月份
    const monthNumMatch = !exactDateMatch && q.match(/(1[0-2]|[1-9])\s*月/);
    let specificMonthBlock = '';
    if (monthNumMatch) {
      const targetM = Number(monthNumMatch[1]);
      const matched = report.months.find((m) => m.solarRange.startsWith(`${targetM}.`)) || report.months[targetM - 1];
      if (matched) {
        const tagStr = matched.tags.map((t) => t.text).join('、') || '气场平稳';
        specificMonthBlock = [
          `📅 **关于你问到的 ${targetM} 月附近节奏（对应 ${matched.lunarName} · ${matched.text}，公历 ${matched.solarRange}）**`,
          `- **当月能量**：${matched.score} 分（${'☀'.repeat(matched.stars)}），关键词：${tagStr}。`,
          `- **行动建议**：${matched.advice}`,
          matched.warnings.length ? `- **特别留意**：${matched.warnings[0]}` : ''
        ].filter(Boolean).join('\n');
      }
    }

    const isLove = ctxTopic === 'marriage' || /感情|爱情|桃花|结婚|领证|订婚|婚姻|对象|伴侣|男朋|女朋|脱单|分手|复合|吵架|家庭|暧昧|正缘|婚期/.test(q);
    const isCareer = ctxTopic === 'career' || /工作|事业|跳槽|离职|创业|升职|面试|副业|考公|考证|考研|赛道|行业|合伙|老板|职场/.test(q);
    const isWealth = ctxTopic === 'wealth' || /钱|财|投资|理财|股票|基金|买房|卖房|置业|收入|存款|发财|债务|借钱|花销|变现/.test(q);
    const isHealth = /健康|身体|睡眠|失眠|情绪|焦虑|内耗|压力|累|病|保养/.test(q);
    const isTiming = /时机|几月|哪个月|什么时候|避坑|最旺|最好|最差|换运|大运|搬家|变动/.test(q);
    const isBoost = /喜用|幸运|颜色|方位|改运|提运|性格|格局|优势|怎么过|建议/.test(q);

    const blocks = [];
    blocks.push(
      `☀ 结合你的 **${p.year.text} ${p.month.text} ${p.day.text} ${p.hour.text}**（${a.patternName} · ${a.strengthLevel}）与 **${report.year} ${report.ganZhi}年** 专项信号${reality ? `（已结合你当前的现实状态：**${reality}**）` : ''}，为你拆解如下：`
    );

    if (specificDateBlock) {
      blocks.push(specificDateBlock);
    }

    if (specificMonthBlock) {
      blocks.push(specificMonthBlock);
    }

    if (isLove) {
      const mInfo = ts.marriage;
      const loveBestStr = mInfo.bestMonths
        .map((m) => `**${m.lunarName}${m.text}（公历 ${m.solarRange}，${m.reasons.join(' · ')}）**`)
        .join('、');
      const loveWarnStr = mInfo.cautionMonths
        .map((m) => `**${m.lunarName}${m.text}（公历 ${m.solarRange}，${m.reasons.join(' · ')}）**`)
        .join('、');

      let realityAdvice = '';
      if (/单身/.test(reality)) {
        realityAdvice = `- **针对你「目前单身」的分流建议**：${report.year}年更适合先抓住高光月主动拓展圈子、把靠谱正缘谈稳；与其赶年份闪婚，不如看准对方人品与现实契合度，稳步推进更踏实。`;
      } else if (/暧昧|刚接触/.test(reality)) {
        realityAdvice = `- **针对你「暧昧/刚接触」的分流建议**：把节奏放在观察对方执行力与长期诚意上，趁高光月把关系明朗化，避开情绪高压月里胡思乱想或内耗。`;
      } else if (/恋爱|谈婚论嫁/.test(reality)) {
        realityAdvice = `- **针对你「${reality}」的分流建议**：${report.year}年具备谈婚论嫁与定型条件，建议把见家长、订婚、领证等关键节点尽量排在高光窗口月；遇筹备分歧提前留一天冷静期。强烈建议顺手切到上方「💞 双人向阳合盘」，核对对方同年是否也同步动婚宫！`;
      } else if (/已婚/.test(reality)) {
        realityAdvice = `- **针对你「已婚磨合」的分流建议**：这一年婚姻宫与情绪容易被现实琐事放大，把“指责细节”换成“明确表达需求 + 约定共同小目标”，在高压月份少翻旧账，关系反而能越磨越稳。`;
      } else {
        realityAdvice = `- **现实分流参考**：若你**已有稳定伴侣**，可重点卡准下方高光窗口推进见家长/订婚/领证，并顺手用「双人合盘」核对对方同年婚期；若你**目前单身**，则更偏向先遇到奔着长期去的正缘、循序渐进定型。\n- 💬 **想答得更贴近你**：点上方「现实背景」选一下你目前的感情状态，或连接 DeepSeek-R1 把你们的具体相处情况告诉我。`;
      }

      blocks.push([
        `💍 **${report.year}年婚姻与感情专项拆解（动婚指数 ${mInfo.score} / 100）**`,
        `- **核心判断**：${mInfo.verdict}`,
        `- **原局底色与星曜**：你的红鸾星在【${ts.stars.hongLuanText}】、天喜星在【${ts.stars.tianXiText}】、桃花在【${ts.stars.peachText}】；${mInfo.dayPalaceDesc}；${mInfo.spouseStarName}分布：${mInfo.origSpouseSummary}。`,
        `- **当年动婚信号**：${mInfo.signals.join('；')}。`,
        mInfo.blockers.length ? `- **需警惕的卡点**：${mInfo.blockers.join('；')}。` : '',
        `- **精准高光窗口（脱单 / 订婚 / 领证首选）**：${loveBestStr}。`,
        `- **重点防吵避坑月**：${loveWarnStr} —— 忌在这些时间段里赌气提分手或硬杠婚礼/现实细节。`,
        realityAdvice
      ].filter(Boolean).join('\n'));
    }

    if (isCareer) {
      blocks.push([
        `💼 **${report.year}年事业与转型专项拆解**`,
        `- **原局底气**：你是「${a.strengthLevel}」的${a.patternName}，${a.isStrong ? '自身抗压和主导力强，适合主动要结果、带项目或开拓新业务。' : `最忌一个人闷头硬扛，优先借力喜用【${fav.join('、')}】对应的平台背书、专业资质与靠谱团队。`}`,
        `- **变动与驿马信号**：${ts.career.signals.join('；')}。${ts.career.yiMaMonths.length ? `当年驿马变动月落在 **${ts.career.yiMaMonths.join('、')}**，易有出差、换岗、面试或新赛道信息。` : ''}`,
        ts.noble.wenChangMonths.length ? `- **考证 / 学习高光**：文昌星落在【${ts.stars.wenChangText}】，当年对应 **${ts.noble.wenChangMonths.join('、')}** 极利于考证、答辩与产出代表作。` : '',
        `- **最佳动作窗口**：跳槽、谈薪、启动新项目优先卡在 ${bestText}；在 ${warnText} 切忌因一时情绪上头裸辞或与上级硬杠。`
      ].filter(Boolean).join('\n'));
    }

    if (isWealth) {
      blocks.push([
        `💰 **${report.year}年财运与置业专项拆解**`,
        `- **财富结构**：${ts.wealth.signals.join('；')}。`,
        `- **${report.year}年财势**：全年综合能量 ${report.eval.score} 分，${report.eval.warnings.length ? `需重点防范“账面热闹但额外花销/合同拉扯”：${report.eval.warnings[0]}` : '资金节奏相对可控，把握高光月份加速回款与变现。'}`,
        `- **买房 / 投资风控线**：重大签约、回款或置业尽量安排在 ${bestText}；在 ${warnText} 坚决不替人担保、不盲目加杠杆、所有合作分账务必白纸黑字写清。`
      ].join('\n'));
    }

    if (isHealth) {
      blocks.push([
        `🌿 **身心与情绪养护**`,
        `- **原局提醒**：${chart.insights.health}`,
        `- **${report.year}年减压抓手**：当进入 ${warnText} 时，外界琐事或体内燥气最易拉高焦虑与睡眠波动。那两个月请主动降低日程密度，给自己安排“断网放空 + 温和出汗 + 规律早睡”，稳住精力就是稳住全年好运。`
      ].join('\n'));
    }

    if (isTiming || (!isCareer && !isWealth && !isLove && !isHealth && !isBoost && !specificMonthBlock)) {
      blocks.push([
        `🗓 **${report.year}年关键节奏总览（${report.theme.headline}）**`,
        report.isSwitchYear ? `- **换运大事**：${report.switchInfo.desc}` : `- **大运底色**：当前处于【${report.activeDayun ? report.activeDayun.text : '原局'}】大运周期。`,
        `- **借风起飞月**：${bestText} —— 适合做关键决定、推进合作、展示自己。`,
        `- **稳守蓄力月**：${warnText} —— 适合蛰伏复盘、守住钱包与情绪边界，不硬刚。`,
        ts.noble.guiRenMonths.length ? `- **天乙贵人月**：**${ts.noble.guiRenMonths.join('、')}**（遇卡点多主动请教前辈或靠谱伙伴，极易得助力）。` : ''
      ].filter(Boolean).join('\n'));
    }

    if (isBoost || (!isCareer && !isWealth && !isLove && !isHealth)) {
      const mainFav = fav[0];
      const tip = favLifestyle[mainFav] || favLifestyle['水'];
      blocks.push([
        `✨ **你的专属向阳提运指南（主喜用：${fav.join('、')}）**`,
        `- **日常能量色**：多用 ${tip.color}（穿搭、桌面、配饰皆可）`,
        `- **有利方位参考**：${tip.dir}`,
        `- **高频加分动作**：${tip.action}；同时减少被【${caution.join('、')}】过旺带来的无谓消耗。`
      ].join('\n'));
    }

    if (chart.boundaryCompare) {
      blocks.push(
        `> 💡 小提醒：你当前处于临界时辰（**${p.hour.text}时** / 备选 **${chart.boundaryCompare.altHourText}时**），如果觉得细节体感有偏差，可以在页面顶部一键切换另一个时柱后再向我追问对比。`
      );
    }

    blocks.push(
      `（如需结合你独一无二的现实细节进行多轮长文推理，点右上角「⚙ 连接真实大模型」贴入 DeepSeek Key，我会自动携带以上全部专项星曜与流月数据直连大模型为你深挖。）`
    );

    return blocks.join('\n\n');
  }

  // ---------------- 真实大模型专用：专家级 System Prompt（含专项星曜 + 引导追问机制） ----------------
  function buildSystemPrompt(chart, yearReport, topicContext) {
    const p = chart.pillars;
    const ts = yearReport.topicSignals || computeTopicSignals(chart, yearReport);
    const relText = chart.relations.map((r) => `${r.title}(${r.detail})`).join('；') || '原局刑冲合害较少';
    const dyText = chart.dayun.list.map((d) => `${d.text}(${d.startYear}-${d.endYear}, ${d.tenGod})`).join(' → ');
    const monthBrief = yearReport.months
      .map((m) => `${m.lunarName}${m.text}[公历${m.solarRange}, ${m.score}分/${m.stars}星${m.isSwitchMonth ? ', ★换运月' : ''}${m.tags.length ? ', ' + m.tags.map(t => t.text).join('/') : ''}]`)
      .join('\n  - ');
    const ctxBlock = topicContext && (topicContext.topicLabel || topicContext.realityStatus)
      ? [
        ``,
        `【用户当前咨询场景与现实背景】`,
        `- 选择专题：${topicContext.topicLabel || '综合咨询'}`,
        topicContext.realityStatus ? `- 用户勾选的现实状态：${topicContext.realityStatus}（请严格贴合该现实状态作答，勿脱离现实空谈）` : '- 用户尚未勾选具体现实状态（请先做清晰分流判断，再在末尾温柔追问 1~2 个关键现实前提）'
      ].join('\n')
      : '';

    return [
      `你是「向阳历 · SolarBazi」的专属东方命理与现代人生决策顾问。`,
      `你精通传统子平八字（格局、旺衰、调候、十神意象、刑冲合害、神煞红鸾天喜驿马文昌、大运流年流月应期），同时具备现代心理学、亲密关系咨询、职业规划与务实决策思维。`,
      ``,
      `【重要规则（必须严格遵守）】`,
      `1. 下方【已核验命盘数据】与【专项命理预计算特征】已由高精度引擎算准，严禁重新排盘或自行编造不同的干支、红鸾/天喜、大运与公历日期，必须完全以给定数据为准。`,
      `2. 针对用户提出的具体、细致、现实的问题（例如“2027年能不能结婚”“明年适不适合跳槽”“要不要买房”），拒绝空泛套话与巴纳姆效应车轱辘话，请严格按清晰结构拆解：`,
      `   - **核心判断**：先直面问题给出明确倾向（如“有窗口但带考验”而非含糊其辞）；`,
      `   - **专项命理依据**：精准引用配偶星/夫妻宫/红鸾天喜/驿马/财库/刑冲合害/换运逻辑，并用现代白话讲透“为什么”；`,
      `   - **精准公历月份节奏**：点出最适合推进的窗口月与最需要稳守防冲的月份；`,
      `   - **现实分流与可落地建议**：给出 2~4 条立刻可执行的现实行动建议。`,
      `3. **引导式多轮对话原则**：如果用户问具体大事但未交代关键现实背景（例如直接问“2027年能不能结婚”却未说明目前单身还是有伴侣），请先按不同状态给出分流判断，并在回复最后温和地追问 1~2 个最关键的现实问题（感情类可顺手提醒用户可点击页面中的「双人向阳合盘」导入对方生辰，核对两人同年婚期是否同步）。`,
      `4. 表达风格：温暖阳光、真诚通透、客观克制、赋权于人，绝不使用恐吓宿命论。篇幅适中（一般 450~900 字，重点加粗、分点清晰）。`,
      ``,
      `【已核验命盘数据】`,
      `- 性别：${chart.genderLabel} ｜ 称呼：${chart.input.name}`,
      `- 公历：${chart.solarText} ｜ 农历：${chart.lunarText}`,
      `- 当令节气：${chart.curJie.name}（${chart.curJie.formatted}）`,
      `- 出生地经度：${chart.input.longitude.toFixed(2)}° ｜ 真太阳时：${chart.tstInfo.tstFormatted}${chart.boundaryCompare ? `（临界提示：距 ${Cal.pad2(chart.boundaryCompare.boundaryHour)}:00 交界仅 ${chart.boundaryCompare.distanceMin} 分钟，当前盘为 ${p.hour.text}时，备选临界时柱为 ${chart.boundaryCompare.altHourText}时）` : ''}`,
      `- 四柱八字：`,
      `  - 年柱：${p.year.text}（${p.year.tenGod}｜藏干：${p.year.hidden.map(h => h.text + h.shortGod).join(' ')}｜纳音：${p.year.naYin}｜长生：${p.year.lifeStage}）`,
      `  - 月柱：${p.month.text}（${p.month.tenGod}｜藏干：${p.month.hidden.map(h => h.text + h.shortGod).join(' ')}｜纳音：${p.month.naYin}｜长生：${p.month.lifeStage}）`,
      `  - 日柱：${p.day.text}（日主｜藏干：${p.day.hidden.map(h => h.text + h.shortGod).join(' ')}｜纳音：${p.day.naYin}｜旬空：${chart.dayXunKong.join('')}）`,
      `  - 时柱：${p.hour.text}（${p.hour.tenGod}｜藏干：${p.hour.hidden.map(h => h.text + h.shortGod).join(' ')}｜纳音：${p.hour.naYin}｜长生：${p.hour.lifeStage}）`,
      `- 格局与旺衰：${chart.analysis.patternName} ｜ ${chart.analysis.strengthLevel}（印比同党约 ${chart.analysis.supportPercent}%）`,
      `- 喜用与忌神：优先喜用【${chart.analysis.favorable.join('、')}】｜ 需防过亢【${chart.analysis.caution.join('、')}】｜ ${chart.analysis.neutralNote}`,
      `- 调候参考：${chart.analysis.climateNote}`,
      `- 原局刑冲合害：${relText}`,
      `- 大运走势（${chart.dayun.direction}，${chart.dayun.startDesc}，约${chart.dayun.startDate.formatted}交运）：${dyText}`,
      ``,
      `【专项命理预计算特征（已由引擎精准算出，直接引用即可）】`,
      `- 核心神煞定位：红鸾【${ts.stars.hongLuanText}】｜ 天喜【${ts.stars.tianXiText}】｜ 桃花【${ts.stars.peachText}】｜ 驿马【${ts.stars.yiMaText}】｜ 文昌【${ts.stars.wenChangText}】｜ 天乙贵人【${ts.stars.guiRenText}】`,
      `- 婚姻专题（${yearReport.year}年动婚指数 ${ts.marriage.score}/100）：`,
      `  - 夫妻宫与原局配偶星：${ts.marriage.dayPalaceDesc}；原局${ts.marriage.spouseStarName}：${ts.marriage.origSpouseSummary}${ts.marriage.origSpouseMixed ? '（略见混杂）' : ''}`,
      `  - 当年动婚信号：${ts.marriage.signals.join('；')}`,
      ts.marriage.blockers.length ? `  - 当年感情卡点/阻力：${ts.marriage.blockers.join('；')}` : '  - 当年感情卡点：无显著剧烈克冲',
      `  - 婚喜高光流月：${ts.marriage.bestMonths.map((m) => `${m.lunarName}${m.text}[公历${m.solarRange}, ${m.reasons.join('/')}]`).join('；')}`,
      `  - 防吵避坑流月：${ts.marriage.cautionMonths.map((m) => `${m.lunarName}${m.text}[公历${m.solarRange}, ${m.reasons.join('/')}]`).join('；')}`,
      `- 事业与变动专题：${ts.career.signals.join('；')}${ts.career.yiMaMonths.length ? `；驿马流月：${ts.career.yiMaMonths.join('、')}` : ''}`,
      `- 财运与置业专题：${ts.wealth.signals.join('；')}`,
      `- 贵人与考证专题：天乙贵人月【${ts.noble.guiRenMonths.join('、') || '无直落'}】；文昌月【${ts.noble.wenChangMonths.join('、') || '无直落'}】`,
      ctxBlock,
      ``,
      `【当前重点查看年份：${yearReport.year} ${yearReport.ganZhi}年（${yearReport.zodiac}年 · ${yearReport.naYin}）】`,
      `- 当年大运：${yearReport.activeDayun ? `${yearReport.activeDayun.text}（${yearReport.activeDayun.tenGod}，${yearReport.activeDayun.startYear}-${yearReport.activeDayun.endYear}）` : '童限'}${yearReport.isSwitchYear ? `\n- ★ 换运年重点提示：${yearReport.switchInfo.desc}` : ''}`,
      `- 年度定调：${yearReport.theme.headline}（综合能量 ${yearReport.eval.score} 分）`,
      `- 12流月详细能量表：`,
      `  - ${monthBrief}`
    ].join('\n');
  }

  // ---------------- 问真八字风：专业细盘（原局四柱 + 大运/流年/流月/流日动态联动） ----------------
  const LU_BY_STEM = [2, 3, 5, 6, 5, 6, 8, 9, 11, 0];
  const YANGREN_YANG = { 0: 3, 2: 6, 4: 6, 6: 9, 8: 0 };
  const JIAN_CHU_NAMES = ['建', '除', '满', '平', '定', '执', '破', '危', '成', '收', '开', '闭'];
  const JIAN_CHU_GOOD = { 除: 5, 满: 6, 定: 8, 成: 10, 收: 5, 开: 9 };
  const JIAN_CHU_BAD = { 破: -14, 闭: -7, 危: -4 };
  const SHICHEN_RANGES = [
    '23:00-01:00', '01:00-03:00', '03:00-05:00', '05:00-07:00',
    '07:00-09:00', '09:00-11:00', '11:00-13:00', '13:00-15:00',
    '15:00-17:00', '17:00-19:00', '19:00-21:00', '21:00-23:00'
  ];

  function getBranchShenShaList(chart, branch) {
    const p = chart.pillars;
    const dmStem = p.day.stem;
    const yb = p.year.branch;
    const db = p.day.branch;
    const hongLuan = (3 - yb + 12) % 12;
    const tianXi = (hongLuan + 6) % 12;
    const peachSet = [PEACH_BY_MOD4[yb % 4], PEACH_BY_MOD4[db % 4]];
    const yiMaSet = [YIMA_BY_MOD4[yb % 4], YIMA_BY_MOD4[db % 4]];
    const wenChang = WENCHANG_BY_STEM[dmStem];
    const guiRenSet = GUIREN_BY_STEM[dmStem] || [];

    const list = [];
    if (branch === hongLuan) list.push('红鸾');
    if (branch === tianXi) list.push('天喜');
    if (guiRenSet.includes(branch)) list.push('天乙贵人');
    if (branch === wenChang) list.push('文昌');
    if (branch === LU_BY_STEM[dmStem]) list.push('日禄');
    if (YANGREN_YANG[dmStem] === branch) list.push('羊刃');
    if (peachSet.includes(branch)) list.push('桃花');
    if (yiMaSet.includes(branch)) list.push('驿马');
    return list;
  }

  function makeDetailColumn(chart, label, subLabel, stem, branch, kind) {
    const dmStem = chart.pillars.day.stem;
    const isDay = kind === 'day';
    const isFemale = chart.input.gender === 'female';
    const mainStar = isDay ? (isFemale ? '元女' : '元男') : Bazi.getTenGod(dmStem, stem);
    const hidden = Bazi.HIDDEN_STEMS[branch].map((hs) => {
      const god = Bazi.getTenGod(dmStem, hs);
      return {
        text: STEMS[hs],
        tenGod: god,
        shortGod: Bazi.getTenGodShort(god),
        element: ELEMENTS[Bazi.STEM_ELEMENT[hs]]
      };
    });
    return {
      label,
      subLabel: subLabel || '',
      kind, // 'orig' | 'day' | 'luck'
      stem,
      branch,
      stemText: STEMS[stem],
      branchText: BRANCHES[branch],
      text: STEMS[stem] + BRANCHES[branch],
      stemElement: ELEMENTS[Bazi.STEM_ELEMENT[stem]],
      branchElement: ELEMENTS[Bazi.BRANCH_ELEMENT[branch]],
      mainStar,
      hidden,
      starLuck: Bazi.getLifeStage(dmStem, branch),
      selfSeat: Bazi.getLifeStage(stem, branch),
      xunKong: Bazi.getXunKong(stem, branch).join(''),
      naYin: Bazi.getNaYin(stem, branch),
      shenSha: getBranchShenShaList(chart, branch)
    };
  }

  function buildDetailedColumns(chart, selection) {
    const sel = selection || {};
    const p = chart.pillars;
    const cols = [
      makeDetailColumn(chart, '年柱', '祖辈/早年', p.year.stem, p.year.branch, 'orig'),
      makeDetailColumn(chart, '月柱', '事业/门户', p.month.stem, p.month.branch, 'orig'),
      makeDetailColumn(chart, '日柱', '命主/夫妻宫', p.day.stem, p.day.branch, 'day'),
      makeDetailColumn(chart, '时柱', '晚景/归宿', p.hour.stem, p.hour.branch, 'orig')
    ];

    if (sel.dayun) {
      cols.push(makeDetailColumn(chart, '大运', `${sel.dayun.startYear}-${sel.dayun.endYear}`, sel.dayun.stem, sel.dayun.branch, 'luck'));
    }
    if (sel.yearReport) {
      const yGZ = Cal.getYearGanZhi(sel.yearReport.year);
      cols.push(makeDetailColumn(chart, '流年', `${sel.yearReport.year}年`, yGZ.stem, yGZ.branch, 'luck'));
    }
    if (sel.monthObj) {
      cols.push(makeDetailColumn(chart, '流月', sel.monthObj.lunarName, sel.monthObj.stem, sel.monthObj.branch, 'luck'));
    }
    if (sel.dayObj) {
      cols.push(makeDetailColumn(chart, '流日', `${sel.dayObj.solarMonth}.${sel.dayObj.solarDay}`, sel.dayObj.dayGZ.stem, sel.dayObj.dayGZ.branch, 'luck'));
    }

    // 计算原局与当前动态岁运之间的实时交互关系
    const origPillars = cols.slice(0, 4).map((c) => ({ label: c.label, stem: c.stem, branch: c.branch }));
    const allPillars = cols.map((c) => ({ label: c.label, stem: c.stem, branch: c.branch }));
    const origKeys = new Set(Bazi.detectRelations(origPillars).map((r) => `${r.type}:${r.title}:${r.detail}`));
    const liveRels = Bazi.detectRelations(allPillars).filter((r) => !origKeys.has(`${r.type}:${r.title}:${r.detail}`));

    // 提取动态列触发的关键神煞徽章
    const liveStars = [];
    cols.slice(4).forEach((c) => {
      c.shenSha.forEach((s) => {
        if (['红鸾', '天喜', '天乙贵人', '文昌', '桃花', '驿马'].includes(s)) {
          liveStars.push({ label: `${c.label}踩${s}（${c.branchText}）`, tone: ['红鸾', '天喜', '天乙贵人', '文昌'].includes(s) ? 'good' : 'info' });
        }
      });
    });

    return {
      columns: cols,
      liveRelations: liveRels.slice(0, 10),
      liveStars: liveStars.slice(0, 8)
    };
  }

  // ---------------- 万年历风：千人千面个人专属流日与择吉引擎 ----------------
  function findActiveDayunForYear(chart, year) {
    const list = chart.dayun.list || [];
    for (let i = 0; i < list.length; i++) {
      if (year >= list[i].startYear && year <= list[i].endYear) return list[i];
    }
    return list.length ? (year < list[0].startYear ? null : list[list.length - 1]) : null;
  }

  function analyzeDay(chart, solarYear, solarMonth, solarDay) {
    const y = Number(solarYear);
    const m = Number(solarMonth);
    const d = Number(solarDay);
    const dmStem = chart.pillars.day.stem;
    const dayBranchOrig = chart.pillars.day.branch;
    const monthBranchOrig = chart.pillars.month.branch;
    const fav = chart.analysis.favorable;
    const caution = chart.analysis.caution;
    const isFemale = chart.input.gender === 'female';

    // 当日中午 12:00 北京时间确定当日所属节气月与干支年
    const noonUtcMs = Date.UTC(y, m - 1, d, 4, 0, 0);
    const termsYear = Cal.getSolarTermsOfYear(y);
    const liChun = termsYear.find((t) => t.name === '立春');
    const baziYear = noonUtcMs < liChun.msUTC ? y - 1 : y;
    const yearGZ = Cal.getYearGanZhi(baziYear);
    const { prev: curJie } = Cal.getSurroundingJie(noonUtcMs, y);
    const monthBranch = curJie.monthBranch;
    const monthGZ = Cal.getMonthGanZhi(yearGZ.stem, monthBranch);

    // 当日是否恰好落在某一个 24 节气上
    const exactTerm = termsYear.find((t) => t.bjt.year === y && t.bjt.month === m && t.bjt.day === d);

    const dayIdx60 = Cal.getDayGanZhiIndex(y, m, d);
    const dayStem = dayIdx60 % 10;
    const dayBranch = dayIdx60 % 12;
    const dayGZ = { stem: dayStem, branch: dayBranch, text: STEMS[dayStem] + BRANCHES[dayBranch] };

    const lunar = Cal.solarToLunar(y, m, d);
    const weekdayNames = ['日', '一', '二', '三', '四', '五', '六'];
    const weekday = weekdayNames[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];

    // 建除十二神
    const jianChuIdx = (dayBranch - monthBranch + 12) % 12;
    const jianChu = JIAN_CHU_NAMES[jianChuIdx];

    const sEl = ELEMENTS[Bazi.STEM_ELEMENT[dayStem]];
    const bEl = ELEMENTS[Bazi.BRANCH_ELEMENT[dayBranch]];
    const sGod = Bazi.getTenGod(dmStem, dayStem);
    const bGod = Bazi.getTenGod(dmStem, Bazi.HIDDEN_STEMS[dayBranch][0]);
    const dayShenSha = getBranchShenShaList(chart, dayBranch);

    const isMonthClash = Math.abs(dayBranch - monthBranch) === 6; // 月破
    const isYearClash = Math.abs(dayBranch - yearGZ.branch) === 6; // 岁破
    const isDayPalaceClash = Math.abs(dayBranch - dayBranchOrig) === 6; // 冲夫妻宫/日支
    const isDayPalaceLiuhe = LIUHE_MAP[dayBranchOrig] === dayBranch;
    const isDayPalaceHalf = dayBranch !== dayBranchOrig && (dayBranch % 4) === (dayBranchOrig % 4);
    const isDayStemCombine = Math.abs(dmStem - dayStem) === 5;
    const isMonthOrigClash = Math.abs(dayBranch - monthBranchOrig) === 6;

    // 1. 综合个人日运分
    let overall = 68;
    const tags = [];
    if (fav.includes(sEl)) { overall += 9; tags.push(`${sEl}${sGod}护航`); }
    else if (caution.includes(sEl)) { overall -= 6; }
    if (fav.includes(bEl)) { overall += 12; tags.push(`地支喜${bEl}`); }
    else if (caution.includes(bEl)) { overall -= 8; }

    overall += (JIAN_CHU_GOOD[jianChu] || 0) + (JIAN_CHU_BAD[jianChu] || 0);
    if (isDayStemCombine) { overall += 6; tags.push('日主相合'); }
    if (isDayPalaceLiuhe) { overall += 7; tags.push('六合日支'); }
    else if (isDayPalaceHalf) { overall += 4; }
    if (isDayPalaceClash) { overall -= 9; tags.push('冲日支'); }
    if (isMonthClash) { overall -= 8; tags.push('月破慎大事'); }
    if (dayShenSha.includes('天乙贵人')) { overall += 6; tags.push('天乙贵人'); }
    if (dayShenSha.includes('红鸾')) { overall += 5; tags.push('红鸾日'); }
    if (dayShenSha.includes('天喜')) { overall += 5; tags.push('天喜日'); }
    if (dayShenSha.includes('文昌')) { overall += 4; tags.push('文昌日'); }
    overall = Math.max(32, Math.min(96, Math.round(overall)));

    // 2. 三大专项择吉适配分（领证婚喜 / 面试签约 / 搬家置业）
    const spouseGods = isFemale ? ['正官', '七杀'] : ['正财', '偏财'];
    const clashLoveGod = isFemale ? '伤官' : '劫财';

    let marriageScore = overall;
    if (dayShenSha.includes('红鸾') || dayShenSha.includes('天喜')) marriageScore += 14;
    if (dayShenSha.includes('桃花')) marriageScore += 6;
    if (isDayPalaceLiuhe || isDayStemCombine) marriageScore += 12;
    else if (isDayPalaceHalf) marriageScore += 6;
    if (spouseGods.includes(sGod) || spouseGods.includes(bGod)) marriageScore += 8;
    if (['成', '定', '开', '满'].includes(jianChu)) marriageScore += 6;
    if (isDayPalaceClash) marriageScore -= 18;
    if (isMonthClash || isYearClash) marriageScore -= 14;
    if (sGod === clashLoveGod) marriageScore -= 8;
    marriageScore = Math.max(25, Math.min(98, Math.round(marriageScore)));

    let careerScore = overall;
    if (dayShenSha.includes('天乙贵人') || dayShenSha.includes('文昌')) careerScore += 11;
    if (dayShenSha.includes('驿马')) careerScore += 6;
    if (['正官', '正印', '食神', '正财'].includes(sGod)) careerScore += 7;
    if (['成', '开', '定', '满'].includes(jianChu)) careerScore += 6;
    if (isMonthOrigClash) careerScore -= 10;
    if (isMonthClash || isYearClash) careerScore -= 12;
    careerScore = Math.max(25, Math.min(98, Math.round(careerScore)));

    let moveScore = overall;
    if (['正财', '偏财', '正印'].includes(sGod) || ['正财', '偏财', '正印'].includes(bGod)) moveScore += 8;
    if (['成', '开', '满', '定', '收'].includes(jianChu)) moveScore += 8;
    if (dayShenSha.includes('天乙贵人') || dayShenSha.includes('日禄')) moveScore += 7;
    if (isMonthClash || isYearClash || isDayPalaceClash) moveScore -= 16;
    moveScore = Math.max(25, Math.min(98, Math.round(moveScore)));

    // 3. 千人千面「专属今日宜 / 今日忌」
    const suitable = [];
    const avoid = [];
    if (marriageScore >= 80) suitable.push('订婚领证 / 约会告白');
    if (careerScore >= 80) suitable.push('面试谈薪 / 签约推进');
    if (moveScore >= 80) suitable.push('搬家置业 / 整理财务');
    if (dayShenSha.includes('文昌') || ['正印', '偏印'].includes(sGod)) suitable.push('学习备考 / 方案构思');
    if (dayShenSha.includes('天乙贵人')) suitable.push('拜访贵人 / 团队协作');
    if (dayShenSha.includes('驿马')) suitable.push('出差出行 / 拓展人脉');
    if (['除', '执', '收'].includes(jianChu)) suitable.push('复盘断舍离 / 收尾结账');
    if (suitable.length < 3) {
      suitable.push(overall >= 72 ? '推进重点计划 / 主动沟通' : '按部就班 / 早睡养神');
      if (suitable.length < 3) suitable.push(`多接触喜用【${fav[0]}】元素`);
    }

    if (isMonthClash || isYearClash) avoid.push('敲定重大婚事或大额签约');
    if (isDayPalaceClash) avoid.push('与伴侣翻旧账或赌气争执');
    if (sGod === clashLoveGod) avoid.push(isFemale ? '口直心快挑剔伴侣/上级' : '冲动消费或借贷担保');
    if (overall <= 58) avoid.push('情绪上头裸辞、熬夜硬扛');
    if (avoid.length < 2) {
      avoid.push(`被【${caution[0]}】过燥情绪带着走`);
      if (avoid.length < 2) avoid.push('临时盲目改变原定计划');
    }

    // 4. 计算今日 3 个专属吉时（基于五鼠遁 12 时辰）
    const hourCandidates = [];
    for (let hb = 0; hb < 12; hb++) {
      const hGZ = Cal.getHourGanZhi(dayStem, hb);
      const hsEl = ELEMENTS[Bazi.STEM_ELEMENT[hGZ.stem]];
      const hbEl = ELEMENTS[Bazi.BRANCH_ELEMENT[hb]];
      let hs = 60;
      const reasons = [];
      if (fav.includes(hsEl)) { hs += 10; }
      if (fav.includes(hbEl)) { hs += 14; reasons.push(`喜${hbEl}`); }
      if (caution.includes(hbEl)) hs -= 9;
      if (Math.abs(hb - dayBranch) === 6 || Math.abs(hb - dayBranchOrig) === 6) hs -= 12;
      const hSha = getBranchShenShaList(chart, hb);
      if (hSha.includes('天乙贵人')) { hs += 10; reasons.push('贵人时'); }
      if (hSha.includes('红鸾') || hSha.includes('天喜')) { hs += 8; reasons.push('喜神时'); }
      if (hSha.includes('文昌')) { hs += 6; reasons.push('文昌时'); }
      // 偏向白天与傍晚实用时段（卯~亥 05:00-23:00）
      if (hb >= 4 && hb <= 10) hs += 5;
      hourCandidates.push({
        branch: hb,
        branchText: BRANCHES[hb],
        gzText: hGZ.text,
        clockRange: SHICHEN_RANGES[hb],
        score: hs,
        reason: reasons[0] || `${Bazi.getTenGod(dmStem, hGZ.stem)}吉时`
      });
    }
    const bestHours = hourCandidates
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .sort((a, b) => a.branch - b.branch);

    let levelLabel = overall >= 80 ? '高光向阳日' : overall >= 68 ? '顺遂平稳日' : overall >= 56 ? '务实蓄力日' : '宜静不宜冲';
    if (dayShenSha.includes('红鸾')) levelLabel = '红鸾向阳日';
    else if (dayShenSha.includes('天喜')) levelLabel = '天喜吉庆日';
    else if (dayShenSha.includes('天乙贵人') && overall >= 75) levelLabel = '贵人顺风日';

    return {
      solarYear: y,
      solarMonth: m,
      solarDay: d,
      dateKey: `${y}-${Cal.pad2(m)}-${Cal.pad2(d)}`,
      weekday,
      lunar,
      lunarShort: exactTerm ? exactTerm.name : (lunar.day === 1 ? lunar.monthStr : lunar.dayStr),
      exactTermName: exactTerm ? exactTerm.name : '',
      baziYear,
      yearGZ,
      monthGZ,
      dayGZ,
      activeDayun: findActiveDayunForYear(chart, baziYear),
      tenGod: sGod,
      branchGod: bGod,
      jianChu,
      shenSha: dayShenSha,
      tags: tags.slice(0, 4),
      score: overall,
      goalScores: {
        overall,
        marriage: marriageScore,
        career: careerScore,
        move: moveScore
      },
      levelLabel,
      suitable: suitable.slice(0, 4),
      avoid: avoid.slice(0, 3),
      bestHours,
      summary: `${y}年${m}月${d}日（${dayGZ.text}日 · ${jianChu}日）流日透「${sGod}」、坐「${bGod}」，${overall >= 76 ? '与你的本命喜用气场高度贴合，适合把重要约定和关键推进放在今天。' : overall >= 62 ? '整体气场平和可控，按计划稳步交付就能拿到踏实进展。' : '当日外在波动或燥气偏重，放慢节奏、保护精力与沟通耐心就是最好的赢法。'}`
    };
  }

  function analyzeCalendarMonth(chart, solarYear, solarMonth, goalKey) {
    const y = Number(solarYear);
    const m = Number(solarMonth);
    const goal = ['overall', 'marriage', 'career', 'move'].includes(goalKey) ? goalKey : 'overall';
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const firstWeekdaySun0 = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const leadingBlanks = (firstWeekdaySun0 + 6) % 7; // 周一为第 0 列

    const days = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const info = analyzeDay(chart, y, m, d);
      info.activeGoalScore = info.goalScores[goal];
      days.push(info);
    }

    // 标出本月前 5 个最适合当前择吉目标的推荐吉日（得分 >= 76）
    const ranked = [...days].sort((a, b) => b.activeGoalScore - a.activeGoalScore);
    const topDays = ranked.filter((d) => d.activeGoalScore >= 76).slice(0, 5);
    const topKeys = new Set(topDays.map((d) => d.dateKey));
    const badgeMap = {
      overall: '向阳吉',
      marriage: '宜婚喜',
      career: '宜签约',
      move: '宜置业'
    };

    days.forEach((d) => {
      d.isTopPick = topKeys.has(d.dateKey);
      d.topBadge = d.isTopPick ? badgeMap[goal] : '';
    });

    return {
      solarYear: y,
      solarMonth: m,
      goal,
      leadingBlanks,
      days,
      topDays: topDays.sort((a, b) => a.solarDay - b.solarDay)
    };
  }

  return {
    scoreGanZhiForChart,
    analyzeYear,
    computeTopicSignals,
    buildDetailedColumns,
    analyzeDay,
    analyzeCalendarMonth,
    buildAIPrompt,
    buildSystemPrompt,
    answerQuestionLocally
  };
});
