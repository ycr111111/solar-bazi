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

    return {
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
  function buildAIPrompt(chart, yearReport, userQuestion) {
    const p = chart.pillars;
    const relText = chart.relations.map((r) => `${r.title}(${r.detail})`).join('；') || '原局刑冲合害较少';
    const dyText = chart.dayun.list.map((d) => `${d.text}(${d.startYear}-${d.endYear})`).join(' → ');
    const monthBrief = yearReport.months.map((m) => `${m.lunarName}${m.text}[${m.solarRange}] ${m.score}分(${m.stars}星)`).join('；');

    return [
      `请你作为一位精通传统子平命理、同时擅长现代心理学与务实决策分析的顾问，基于以下【已经由高精度天文历法引擎核验无误】的命盘数据进行深度解读（请勿重新推算干支，直接以本数据为准）：`,
      ``,
      `【基本信息】`,
      `- 性别：${chart.genderLabel}`,
      `- 公历：${chart.solarText} ｜ 农历：${chart.lunarText}`,
      `- 出生地经度：${chart.input.longitude.toFixed(2)}° ｜ 真太阳时：${chart.tstInfo.tstFormatted}${chart.boundaryCompare ? `（注意：距时辰交界仅 ${chart.boundaryCompare.distanceMin} 分钟，当前采用 ${p.hour.text}，备选临界时柱为 ${chart.boundaryCompare.altHourText}）` : ''}`,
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
      `【重点关注年份：${yearReport.year} ${yearReport.ganZhi}年】`,
      `- 当年大运：${yearReport.activeDayun ? yearReport.activeDayun.text : '童限'}${yearReport.isSwitchYear ? `（★本年为换运年：${yearReport.switchInfo.desc}）` : ''}`,
      `- 流年节奏：${yearReport.theme.headline}（综合评分 ${yearReport.eval.score}）`,
      `- 12流月概览：${monthBrief}`,
      ``,
      `【我想重点咨询的问题】`,
      userQuestion && userQuestion.trim() ? userQuestion.trim() : `请结合我的全盘与 ${yearReport.year} 年走势，用温暖、现代、可落地的语言，拆解我在事业转型、财务规划、亲密关系和情绪保养上的核心抓手与避坑建议。`
    ].join('\n');
  }

  // ---------------- 内置向阳顾问（零配置离线智能问答引擎） ----------------
  function answerQuestionLocally(chart, report, question) {
    const q = (question || '').trim();
    const p = chart.pillars;
    const a = chart.analysis;
    const fav = a.favorable;
    const caution = a.caution;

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

    // 检查是否问了特定公历/农历月份
    const monthNumMatch = q.match(/(1[0-2]|[1-9])\s*月/);
    let specificMonthBlock = '';
    if (monthNumMatch) {
      const targetM = Number(monthNumMatch[1]);
      // 匹配公历区间起始月或农历月份序号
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

    const isCareer = /工作|事业|跳槽|离职|创业|升职|面试|副业|考公|考证|考研|赛道|行业|合伙|老板|职场/.test(q);
    const isWealth = /钱|财|投资|理财|股票|基金|买房|卖房|收入|存款|发财|债务|借钱|花销|变现/.test(q);
    const isLove = /感情|爱情|桃花|结婚|婚姻|对象|伴侣|男朋|女朋|脱单|分手|复合|吵架|家庭|暧昧|正缘/.test(q);
    const isHealth = /健康|身体|睡眠|失眠|情绪|焦虑|内耗|压力|累|病|保养/.test(q);
    const isTiming = /时机|几月|哪个月|什么时候|避坑|最旺|最好|最差|换运|大运|搬家|变动/.test(q);
    const isBoost = /喜用|幸运|颜色|方位|改运|提运|性格|格局|优势|怎么过|建议/.test(q);

    const blocks = [];
    blocks.push(
      `☀ 结合你的 **${p.year.text} ${p.month.text} ${p.day.text} ${p.hour.text}**（${a.patternName} · ${a.strengthLevel}）与 **${report.year} ${report.ganZhi}年** 走势，针对你的问题拆解如下：`
    );

    if (specificMonthBlock) {
      blocks.push(specificMonthBlock);
    }

    if (isCareer) {
      blocks.push([
        `💼 **事业与转型建议**`,
        `- **原局底气**：你是「${a.strengthLevel}」的${a.patternName}，${a.isStrong ? '自身抗压和主导力强，适合主动要结果、带项目或开拓新业务。' : `最忌一个人闷头硬扛，优先借力喜用【${fav.join('、')}】对应的平台背书、专业资质与靠谱团队。`}`,
        `- **${report.year}年动态**：${report.isSwitchYear ? `本年恰逢换运节点（${report.switchInfo.desc}），职场几乎必然迎来赛道/岗位/合作方式的重新洗牌，属于“不破不立”的窗口期。` : `当年行【${report.activeDayun ? report.activeDayun.text : '原局'}】大运，流年透「${report.eval.tenGod}」，核心在于把想法转化为稳定可复用的成果。`}`,
        `- **最佳动作窗口**：跳槽、谈薪、启动新项目优先卡在 ${bestText}；在 ${warnText} 切忌因一时情绪上头裸辞或与上级硬杠。`
      ].join('\n'));
    }

    if (isWealth) {
      blocks.push([
        `💰 **财运与风控建议**`,
        `- **赚钱模式**：${a.isStrong ? '身强能任财，越敢把专业能力产品化、商业化，越容易放大现金流。' : `属于“机会与流水不小，但容易操心费力”的结构，稳健赚大钱的秘诀是“先筑护城河（${fav[0]}）+ 再谈收益”，靠长期专业溢价和靠谱合作分润最稳。`}`,
        `- **${report.year}年财势**：全年综合能量 ${report.eval.score} 分，${report.eval.warnings.length ? `需重点防范“账面热闹但额外花销/合同拉扯”：${report.eval.warnings[0]}` : '资金节奏相对可控，把握高光月份加速回款与变现。'}`,
        `- **底线原则**：在 ${warnText} 坚决不替人担保、不盲目加杠杆、不听风就是雨追高投资，所有合作分账务必白纸黑字写清楚。`
      ].join('\n'));
    }

    if (isLove) {
      const hasClash = chart.relations.some((r) => r.type === '六冲' && r.detail.includes('日柱'));
      blocks.push([
        `💛 **感情与亲密关系建议**`,
        `- **婚姻宫特征**：日支落【${p.day.branchText}】，${hasClash ? '原局婚姻宫带冲，感情容易受工作变动或现实节奏牵动，相处中“给彼此喘息空间 + 遇事对事不对人”比高频黏在一起更重要。' : '婚姻宫根基较稳，重在价值观同频和彼此成就。'}`,
        `- **${report.year}年关系节奏**：流年透「${report.eval.tenGod}」，${report.eval.tags.some((t) => t.text.includes('伤官见官')) ? '这一年对伴侣/异性的挑剔度容易升高，一句话没说顺就容易起火药味，记住：把“指责缺点”换成“明确说出你的需求”，感情质量会翻倍。' : '人际互动与感情机会集中在喜用能量足的月份。'}`,
        `- **升温/脱单窗口**：重点把握 ${bestText} 多出门社交或推进关系共识；在 ${warnText} 少翻旧账、避免冷战。`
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
        `- **稳守蓄力月**：${warnText} —— 适合蛰伏复盘、守住钱包与情绪边界，不硬刚。`
      ].join('\n'));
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
      `（想体验更自由的深度长文对话，也可点右上角「⚙ 连接真实大模型」填入 DeepSeek / 通义千问 / Gemini Key，我会带着这套精准命盘数据直连大模型为你实时解答。）`
    );

    return blocks.join('\n\n');
  }

  // ---------------- 真实大模型专用：专家级 System Prompt ----------------
  function buildSystemPrompt(chart, yearReport) {
    const p = chart.pillars;
    const relText = chart.relations.map((r) => `${r.title}(${r.detail})`).join('；') || '原局刑冲合害较少';
    const dyText = chart.dayun.list.map((d) => `${d.text}(${d.startYear}-${d.endYear}, ${d.tenGod})`).join(' → ');
    const monthBrief = yearReport.months
      .map((m) => `${m.lunarName}${m.text}[公历${m.solarRange}, ${m.score}分/${m.stars}星${m.isSwitchMonth ? ', ★换运月' : ''}${m.tags.length ? ', ' + m.tags.map(t => t.text).join('/') : ''}]`)
      .join('\n  - ');

    return [
      `你是「向阳历 · SolarBazi」的专属东方命理与现代人生决策顾问。`,
      `你精通传统子平八字（格局、旺衰、调候、十神意象、刑冲合害、大运流年流月应期），同时具备现代心理学、职业规划与务实决策思维。`,
      ``,
      `【重要规则（必须严格遵守）】`,
      `1. 下方【已核验命盘数据】已由高精度天文历法引擎算准，严禁重新排盘或自行编造不同的干支、大运与公历日期，必须完全以给定数据为准。`,
      `2. 针对用户提出的具体、细致、现实的问题，拒绝空泛套话和巴纳姆效应车轱辘话，请严格紧扣用户问题，按清晰结构拆解：`,
      `   - **核心判断**：先直面用户问题给明确倾向与结论；`,
      `   - **命盘与岁运依据**：点出具体十神、喜忌、刑冲合害或换运逻辑，并用现代白话讲透“为什么”；`,
      `   - **精确时间节奏**：结合下方 12 流月公历区间，指明最适合推进的窗口期与需要避坑稳守的月份；`,
      `   - **可落地行动建议**：针对用户提到的具体现实处境，给出 2~4 条立刻能执行的务实建议。`,
      `3. 表达风格：温暖阳光、真诚通透、客观克制、赋权于人。绝不使用封建迷信恐吓话术或绝对宿命论，帮用户看清势能并握紧主动权。`,
      `4. 篇幅适中（一般 400~850 字，重点加粗、分点清晰），支持多轮连续深入追问。`,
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
      `【当前重点查看年份：${yearReport.year} ${yearReport.ganZhi}年（${yearReport.zodiac}年 · ${yearReport.naYin}）】`,
      `- 当年大运：${yearReport.activeDayun ? `${yearReport.activeDayun.text}（${yearReport.activeDayun.tenGod}，${yearReport.activeDayun.startYear}-${yearReport.activeDayun.endYear}）` : '童限'}${yearReport.isSwitchYear ? `\n- ★ 换运年重点提示：${yearReport.switchInfo.desc}` : ''}`,
      `- 年度定调：${yearReport.theme.headline}（综合能量 ${yearReport.eval.score} 分）`,
      `- 12流月详细能量表：`,
      `  - ${monthBrief}`
    ].join('\n');
  }

  return {
    scoreGanZhiForChart,
    analyzeYear,
    buildAIPrompt,
    buildSystemPrompt,
    answerQuestionLocally
  };
});
