/**
 * 向阳历 · SolarBazi — 双人合盘核心分析引擎（感情伴侣 / 事业合伙 / 挚友家人）
 * 零 DOM 依赖，未来可直接复用于 App / 小程序 / 后端服务
 */
(function (root, factory) {
  const Cal = (typeof module === 'object' && module.exports)
    ? require('./calendar.js')
    : (root.SolarBazi && root.SolarBazi.Calendar);
  const Bazi = (typeof module === 'object' && module.exports)
    ? require('./bazi.js')
    : (root.SolarBazi && root.SolarBazi.Bazi);
  const Fortune = (typeof module === 'object' && module.exports)
    ? require('./fortune.js')
    : (root.SolarBazi && root.SolarBazi.Fortune);
  const api = factory(Cal, Bazi, Fortune);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.SolarBazi = root.SolarBazi || {};
  root.SolarBazi.Synastry = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (Cal, Bazi, Fortune) {
  'use strict';

  const ELEMENTS = Bazi.ELEMENTS;

  const SCENE_META = {
    love: {
      id: 'love',
      name: '感情伴侣',
      badge: '💞 感情婚姻合盘',
      weights: { complement: 0.30, dayPillar: 0.30, crossRel: 0.14, roles: 0.14, timing: 0.12 }
    },
    business: {
      id: 'business',
      name: '事业合伙',
      badge: '🤝 事业合伙合盘',
      weights: { complement: 0.34, dayPillar: 0.16, crossRel: 0.14, roles: 0.24, timing: 0.12 }
    },
    friend: {
      id: 'friend',
      name: '挚友家人',
      badge: '🌿 挚友亲情合盘',
      weights: { complement: 0.28, dayPillar: 0.22, crossRel: 0.18, roles: 0.18, timing: 0.14 }
    }
  };

  // 工具：查某五行在命盘中的占比
  function getElPercent(chart, elName) {
    const found = chart.analysis.elements.find((e) => e.name === elName);
    return found ? found.percent : 0;
  }

  function getRolePercent(chart, roleName) {
    const found = chart.analysis.elements.find((e) => e.role === roleName);
    return found ? found.percent : 0;
  }

  // ---------------- 1. 五行喜用互补度 ----------------
  function calcComplement(chartA, chartB) {
    // B 对 A 的滋养：A 喜用神在 B 盘中的丰沛程度
    const bFeedsA_1 = getElPercent(chartB, chartA.analysis.favorable[0]);
    const bFeedsA_2 = chartA.analysis.favorable[1] ? getElPercent(chartB, chartA.analysis.favorable[1]) : 18;
    const bToA = Math.min(98, Math.round(42 + bFeedsA_1 * 1.45 + bFeedsA_2 * 0.72));

    // A 对 B 的滋养：B 喜用神在 A 盘中的丰沛程度
    const aFeedsB_1 = getElPercent(chartA, chartB.analysis.favorable[0]);
    const aFeedsB_2 = chartB.analysis.favorable[1] ? getElPercent(chartA, chartB.analysis.favorable[1]) : 18;
    const aToB = Math.min(98, Math.round(42 + aFeedsB_1 * 1.45 + aFeedsB_2 * 0.72));

    // 忌神同频扣分（如果双方第一忌神一样且都在对方盘里极旺）
    let overlapPenalty = 0;
    const sameCaution = chartA.analysis.caution[0] === chartB.analysis.caution[0];
    if (sameCaution && getElPercent(chartA, chartA.analysis.caution[0]) > 28 && getElPercent(chartB, chartB.analysis.caution[0]) > 28) {
      overlapPenalty = 7;
    }

    const avg = Math.round((bToA + aToB) / 2 - overlapPenalty);
    const score = Math.max(45, Math.min(98, avg));

    let tag = '温和互补';
    let summary = '';
    if (bToA >= 75 && aToB >= 75) {
      tag = '双向滋养 · 彼此贵人';
      summary = `${chartA.input.name}喜【${chartA.analysis.favorable.join('、')}】，${chartB.input.name}盘中恰好充沛；反过来${chartB.input.name}喜【${chartB.analysis.favorable.join('、')}】，也能从${chartA.input.name}这里获得补给。两人在一起越久越容易互相托举、越过越顺。`;
    } else if (Math.abs(bToA - aToB) >= 14) {
      const giver = aToB > bToA ? chartA.input.name : chartB.input.name;
      const receiver = aToB > bToA ? chartB.input.name : chartA.input.name;
      const recFav = aToB > bToA ? chartB.analysis.favorable : chartA.analysis.favorable;
      tag = `${giver}强力旺${receiver}`;
      summary = `能量流动偏单向偏爱：${giver}的五行气场正好精准补足${receiver}最需要的【${recFav.join('、')}】，对${receiver}来说非常有安全感和助益；相处中${receiver}记得多用行动与情绪价值回馈对方，关系会更长久平衡。`;
    } else if (overlapPenalty > 0) {
      tag = '同频共振 · 宜错峰降温';
      summary = `两人气场底色很像，容易一拍即合、理解彼此的敏感点；但双方共同偏旺【${chartA.analysis.caution[0]}】，压力大时容易一起焦虑或较真，生活中刻意引入【${chartA.analysis.favorable[0]}】系习惯和松弛感会立刻改善。`;
    } else {
      tag = '均衡互助 · 细水长流';
      summary = `双方五行分布各有侧重，没有剧烈的气场反噬，属于相处舒服、通过共同目标慢慢滋养出默契的稳健组合。`;
    }

    return {
      score,
      aToB,
      bToA,
      aFav: chartA.analysis.favorable,
      bFav: chartB.analysis.favorable,
      bHasAFavPct: Math.round((bFeedsA_1 + (chartA.analysis.favorable[1] ? bFeedsA_2 : 0)) * 10) / 10,
      aHasBFavPct: Math.round((aFeedsB_1 + (chartB.analysis.favorable[1] ? aFeedsB_2 : 0)) * 10) / 10,
      tag,
      summary
    };
  }

  // ---------------- 2. 日柱与核心宫位感应 ----------------
  function calcDayPillarMatch(chartA, chartB, sceneId) {
    const dA = chartA.pillars.day;
    const dB = chartB.pillars.day;
    const pairRels = Bazi.detectRelations([
      { label: '甲方日柱', stem: dA.stem, branch: dA.branch },
      { label: '乙方日柱', stem: dB.stem, branch: dB.branch }
    ]);

    let score = 72;
    const signals = [];

    const hasStemCombine = pairRels.some((r) => r.type === '干合');
    const hasStemClash = pairRels.some((r) => r.type === '干冲');
    const hasBranchLiuhe = pairRels.some((r) => r.type === '六合');
    const hasBranchHalf = pairRels.some((r) => r.type === '半合');
    const hasBranchClash = pairRels.some((r) => r.type === '六冲');
    const hasBranchHarm = pairRels.some((r) => r.type === '六害');
    const hasBranchXing = pairRels.some((r) => r.type === '相刑' || r.type === '自刑');

    const elA = Bazi.STEM_ELEMENT[dA.stem];
    const elB = Bazi.STEM_ELEMENT[dB.stem];
    const stemGenerates = (elA + 1) % 5 === elB || (elB + 1) % 5 === elA;
    const sameStemEl = elA === elB;
    const sameBranch = dA.branch === dB.branch;

    // 特别格局：天合地合（鸳鸯合） / 天克地冲
    if (hasStemCombine && hasBranchLiuhe) {
      score += 24;
      signals.push({ label: '天合地合（顶级磁吸）', tone: 'good', desc: `日柱【${dA.text}】与【${dB.text}】天干五合、地支六合，极具宿命感与深度默契！` });
    } else {
      if (hasStemCombine) {
        score += 14;
        const r = pairRels.find((x) => x.type === '干合');
        signals.push({ label: `日干${r.title}`, tone: 'good', desc: '两个人的核心自我天然相互吸引、有情意粘性，沟通容易软化彼此。' });
      } else if (stemGenerates) {
        const genName = (elA + 1) % 5 === elB ? `${chartA.input.name}生助${chartB.input.name}` : `${chartB.input.name}生助${chartA.input.name}`;
        score += 9;
        signals.push({ label: `日干相生（${genName}）`, tone: 'good', desc: '一方对另一方有天然的照顾欲与包容心，相处温润有爱。' });
      } else if (sameStemEl) {
        score += 5;
        signals.push({ label: `日干同属${ELEMENTS[elA]}`, tone: 'info', desc: '三观底色和做事逻辑像“战友/镜子”，很懂对方想法，注意遇事别争谁说了算。' });
      } else if (hasStemClash) {
        score -= 8;
        const r = pairRels.find((x) => x.type === '干冲');
        signals.push({ label: `日干${r.title}`, tone: 'warn', desc: '双方表达风格与主见较强，容易在观点上碰撞火花，适合约法三章、各管一摊。' });
      }

      if (hasBranchLiuhe) {
        score += 13;
        const r = pairRels.find((x) => x.type === '六合');
        signals.push({ label: `日支${r.title}`, tone: 'good', desc: sceneId === 'love' ? '夫妻宫六合，日常起居、亲密互动和生活节奏非常合拍！' : '核心执行宫六合，落地配合丝滑、互相信任度高。' });
      } else if (hasBranchHalf) {
        score += 8;
        const r = pairRels.find((x) => x.type === '半合');
        signals.push({ label: `日支${r.title}`, tone: 'good', desc: '相处步调和谐，在一起做事或生活容易越磨越顺。' });
      } else if (sameBranch) {
        score += 3;
        signals.push({ label: `日支同落【${dA.branchText}】`, tone: 'info', desc: '生活习惯与安全感需求高度一致，好时心照不宣，闹别扭时注意别一起冷战。' });
      }

      if (hasBranchClash) {
        score -= sceneId === 'love' ? 14 : 9;
        const r = pairRels.find((x) => x.type === '六冲');
        signals.push({ label: `日支${r.title}`, tone: 'alert', desc: sceneId === 'love' ? '夫妻宫相冲，亲密关系易因生活节奏、小事习惯或外界变动拉扯，给彼此留一点独处空间反而更甜蜜。' : '核心执行节奏差异大，一方求快一方求稳，必须提前明确分工边界。' });
      }
      if (hasBranchHarm) {
        score -= 7;
        const r = pairRels.find((x) => x.type === '六害');
        signals.push({ label: `日支${r.title}`, tone: 'warn', desc: '容易因为不好意思直说而暗自委屈或产生小误会，坚持“有话直说不过夜”就能化解大半。' });
      }
      if (hasBranchXing) {
        score -= 6;
        const r = pairRels.find((x) => x.type === '相刑' || x.type === '自刑');
        signals.push({ label: `日支${r.title}`, tone: 'warn', desc: '双方容易在细节上互相较真，多看大方向少抠字眼，关系立刻轻松。' });
      }
    }

    if (signals.length === 0) {
      signals.push({ label: '日柱平稳相安', tone: 'info', desc: '日柱无激烈刑冲也无强拉扯，关系细水长流，自由度与舒适度都比较高。' });
    }

    return {
      score: Math.max(40, Math.min(98, score)),
      signals
    };
  }

  // ---------------- 3. 四柱交叉互动扫描 ----------------
  function calcCrossRelations(chartA, chartB) {
    const names = ['year', 'month', 'day', 'hour'];
    const labels = ['年柱(三观家风)', '月柱(事业圈层)', '日柱(核心相处)', '时柱(愿景晚景)'];
    const crossList = [];
    let score = 74;

    // 1. 对应柱位交叉对比（年对年、月对月、日对日、时对时）
    names.forEach((k, i) => {
      const pA = chartA.pillars[k];
      const pB = chartB.pillars[k];
      const rels = Bazi.detectRelations([
        { label: `甲${labels[i]}`, stem: pA.stem, branch: pA.branch },
        { label: `乙${labels[i]}`, stem: pB.stem, branch: pB.branch }
      ]);
      for (const r of rels) {
        if (['干合', '六合', '半合'].includes(r.type)) score += 5;
        else if (r.type === '六冲') score -= 6;
        else if (['相刑', '六害', '干冲'].includes(r.type)) score -= 3;
        crossList.push({
          scope: labels[i],
          type: r.type,
          title: r.title,
          level: r.level,
          desc: `${chartA.input.name}【${pA.text}】与${chartB.input.name}【${pB.text}】在${labels[i]}形成${r.title}`
        });
      }
    });

    // 2. 全局合看是否拼出三合 / 三会（双方在一起激发出单人没有的大局能量！）
    const combinedBranches = [
      ...names.map((k) => ({ label: '甲', stem: chartA.pillars[k].stem, branch: chartA.pillars[k].branch })),
      ...names.map((k) => ({ label: '乙', stem: chartB.pillars[k].stem, branch: chartB.pillars[k].branch }))
    ];
    const onlyA = new Set(Bazi.detectRelations(combinedBranches.slice(0, 4)).map((r) => `${r.type}:${r.title}`));
    const onlyB = new Set(Bazi.detectRelations(combinedBranches.slice(4)).map((r) => `${r.type}:${r.title}`));
    const bothRels = Bazi.detectRelations(combinedBranches).filter(
      (r) => (r.type === '三合' || r.type === '三会') && !onlyA.has(`${r.type}:${r.title}`) && !onlyB.has(`${r.type}:${r.title}`)
    );

    for (const r of bothRels) {
      const groupEl = ELEMENTS.find((e) => r.title.includes(e));
      const helpsEither = chartA.analysis.favorable.includes(groupEl) || chartB.analysis.favorable.includes(groupEl);
      score += helpsEither ? 8 : 2;
      crossList.unshift({
        scope: '双人合局',
        type: r.type,
        title: r.title,
        level: helpsEither ? 'positive' : 'highlight',
        desc: `两人合在一起凑齐了【${r.title}】，单人没有的【${groupEl}】势能被彻底激活${helpsEither ? '，且正合喜用，属于 1+1>2 的强强联手！' : '，气势浩大，适合用来干大事！'}`
      });
    }

    return {
      score: Math.max(46, Math.min(96, score)),
      list: crossList.slice(0, 7)
    };
  }

  // ---------------- 4. 十神角色与能力分工 ----------------
  function calcRolesAndDivision(chartA, chartB, sceneId) {
    const roles = ['印星', '比劫', '食伤', '财星', '官杀'];
    const roleDesc = {
      印星: { love: '情绪包容与精神底盘', business: '战略思考、学习沉淀与资源背书', friend: '耐心倾听与走心陪伴' },
      比劫: { love: '并肩同行的执行义气', business: '冲锋执行、带队落地与抗压魄力', friend: '热心仗义与一起折腾的活力' },
      食伤: { love: '浪漫创意与情绪表达', business: '内容创意、产品审美与破圈灵感', friend: '开心果与共同兴趣玩伴' },
      财星: { love: '务实经营与物质规划', business: '商业变现、财务算账与结果导向', friend: '靠谱安排与实用主义' },
      官杀: { love: '责任担当与秩序护航', business: '制度管理、项目推进与风控底线', friend: '关键时刻能顶事的定心丸' }
    };

    const topRoleA = [...roles].sort((x, y) => getRolePercent(chartA, y) - getRolePercent(chartA, x))[0];
    const topRoleB = [...roles].sort((x, y) => getRolePercent(chartB, y) - getRolePercent(chartB, x))[0];

    // 互补度：主优势不同加分；一方身强一方身弱也容易形成“主外+主内”的自然分工
    let score = 74;
    if (topRoleA !== topRoleB) score += 12;
    if (chartA.analysis.isStrong !== chartB.analysis.isStrong) score += 8;

    const aRoleText = `${chartA.input.name}（优势在【${topRoleA}】）：擅长${roleDesc[topRoleA][sceneId]}。`;
    const bRoleText = `${chartB.input.name}（优势在【${topRoleB}】）：擅长${roleDesc[topRoleB][sceneId]}。`;

    let advice = '';
    if (sceneId === 'business') {
      advice = topRoleA !== topRoleB
        ? `天生互补的黄金搭档！建议把核心权责按各自最强十神切分，避免两人都盯着同一件事反复拉扯，效率直接翻倍。`
        : `两人核心能力高度相似（同偏【${topRoleA}】），优点是沟通零门槛、审美一致；合伙时一定要提前写清股权与最终拍板权，并补齐相对薄弱环节的外援。`;
    } else if (sceneId === 'love') {
      advice = chartA.analysis.isStrong !== chartB.analysis.isStrong
        ? `一强一柔、一攻一守的自然配比！强的一方多承担果断决策与对外遮风挡雨，柔的一方提供细腻洞察与情绪温度，关系极具向心力。`
        : `双方能量体量势均力敌，属于现代“双强/平等型”关系——遇事商量着来、谁擅长哪块谁主导，越尊重彼此独立空间越甜蜜。`;
    } else {
      advice = `两人在彼此生活里扮演着独特角色，把期待放在对方真正擅长的板块上，这份情谊会非常长久治愈。`;
    }

    return {
      score: Math.max(55, Math.min(96, score)),
      topRoleA,
      topRoleB,
      aRoleText,
      bRoleText,
      advice
    };
  }

  // ---------------- 5. 同频年度 12 流月对比 ----------------
  function calcSharedTiming(chartA, chartB, targetYear) {
    const repA = Fortune.analyzeYear(chartA, targetYear);
    const repB = Fortune.analyzeYear(chartB, targetYear);

    const pairedMonths = repA.months.map((mA, idx) => {
      const mB = repB.months[idx];
      const avg = Math.round((mA.score + mB.score) / 2);
      let status = 'steady';
      let statusLabel = '平稳同行';
      if (mA.score >= 72 && mB.score >= 72) {
        status = 'peak';
        statusLabel = '☀ 双人共振高光';
      } else if (mA.score <= 58 && mB.score <= 58) {
        status = 'caution';
        statusLabel = '🛡 双人稳守避坑';
      } else if (Math.abs(mA.score - mB.score) >= 18) {
        const helper = mA.score > mB.score ? chartA.input.name : chartB.input.name;
        status = 'support';
        statusLabel = `🤝 ${helper}拉一把`;
      }
      return {
        index: mA.index,
        lunarName: mA.lunarName,
        text: mA.text,
        solarRange: mA.solarRange,
        scoreA: mA.score,
        scoreB: mB.score,
        avg,
        status,
        statusLabel
      };
    });

    const peakMonths = pairedMonths.filter((m) => m.status === 'peak');
    const cautionMonths = pairedMonths.filter((m) => m.status === 'caution');
    const supportMonths = pairedMonths.filter((m) => m.status === 'support');

    // 若严格双 >=72 没有命中，取均值最高前 2 个月
    const bestShared = peakMonths.length
      ? peakMonths.slice(0, 3)
      : [...pairedMonths].sort((a, b) => b.avg - a.avg).slice(0, 2);
    const warnShared = cautionMonths.length
      ? cautionMonths.slice(0, 2)
      : [...pairedMonths].sort((a, b) => a.avg - b.avg).slice(0, 2);

    const avgYearScore = Math.round((repA.eval.score + repB.eval.score) / 2);
    const timingScore = Math.max(52, Math.min(95, Math.round(avgYearScore + peakMonths.length * 2.5 - cautionMonths.length * 2)));

    return {
      year: targetYear,
      ganZhi: repA.ganZhi,
      score: timingScore,
      repA,
      repB,
      pairedMonths,
      bestShared,
      warnShared,
      supportCount: supportMonths.length
    };
  }

  // ---------------- 主合盘计算入口 ----------------
  function analyzePair(chartA, chartB, sceneId, targetYear) {
    const scene = SCENE_META[sceneId] || SCENE_META.love;
    const year = Number(targetYear) || 2027;

    const complement = calcComplement(chartA, chartB);
    const dayPillar = calcDayPillarMatch(chartA, chartB, scene.id);
    const crossRel = calcCrossRelations(chartA, chartB);
    const roles = calcRolesAndDivision(chartA, chartB, scene.id);
    const timing = calcSharedTiming(chartA, chartB, year);

    const w = scene.weights;
    const totalScore = Math.round(
      complement.score * w.complement +
      dayPillar.score * w.dayPillar +
      crossRel.score * w.crossRel +
      roles.score * w.roles +
      timing.score * w.timing
    );

    let levelTitle = '';
    let levelSubtitle = '';
    if (totalScore >= 85) {
      levelTitle = scene.id === 'business' ? '天作搭档 · 强强共振' : '向阳天合 · 双向奔赴';
      levelSubtitle = '五行与宫位形成稀缺的高契合闭环，只要保持真诚沟通，彼此都是人生难得的增益器。';
    } else if (totalScore >= 75) {
      levelTitle = scene.id === 'business' ? '互补黄金档 · 务实共赢' : '暖阳默契 · 越处越甜';
      levelSubtitle = '整体底盘稳健且互补点清晰，小差异反而能帮彼此看到盲区，属于细水长流、越磨越顺的优质组合。';
    } else if (totalScore >= 65) {
      levelTitle = scene.id === 'business' ? '差异碰撞档 · 边界定胜负' : '成长磨合型 · 相爱相修';
      levelSubtitle = '既有明显的吸引力与互补价值，也存在观念或节奏上的磨合课；提前讲清分工与沟通底线，能处成极有深度的关系。';
    } else {
      levelTitle = scene.id === 'business' ? '高磨合警示 · 谨慎明晰权责' : '高挑战课题 · 慢热重边界';
      levelSubtitle = '双方原始气场差异较大，相处需要更高的情商与明确边界；若决定携手，务必放慢节奏、用规则与坦诚替代猜测。';
    }

    // 提炼 3 条闪光点 & 3 条避坑化解建议
    const highlights = [
      complement.summary,
      dayPillar.signals.find((s) => s.tone === 'good' || s.tone === 'info')?.desc || roles.advice,
      `${year}年共同发力窗口落在【${timing.bestShared.map((m) => `${m.lunarName}(${m.solarRange})`).join('、')}】，适合携手推进关键决定。`
    ];

    const cautions = [];
    const warnSig = dayPillar.signals.find((s) => s.tone === 'alert' || s.tone === 'warn');
    if (warnSig) cautions.push(warnSig.desc);
    const warnCross = crossRel.list.find((r) => r.level === 'alert' || r.level === 'warn');
    if (warnCross) cautions.push(`${warnCross.desc}，遇到该领域分歧时先冷静 10 分钟再谈方案。`);
    cautions.push(
      `${year}年在【${timing.warnShared.map((m) => `${m.lunarName}(${m.solarRange})`).join('、')}】双方能量偏低或偏燥，切忌在这期间翻旧账、吵大架或仓促做高风险共同财务决定。`
    );

    const dimensions = [
      { key: 'complement', label: '五行喜用互补', score: complement.score, color: '#1668B2' },
      { key: 'dayPillar', label: scene.id === 'love' ? '夫妻宫与日柱感应' : '核心日柱默契', score: dayPillar.score, color: '#3E82BE' },
      { key: 'roles', label: scene.id === 'business' ? '商业能力分工' : '十神角色适配', score: roles.score, color: '#6B9FD0' },
      { key: 'crossRel', label: '四柱气场交织', score: crossRel.score, color: '#4B5563' },
      { key: 'timing', label: `${year}年岁运同频`, score: timing.score, color: '#848B96' }
    ];

    return {
      scene,
      year,
      chartA,
      chartB,
      totalScore,
      levelTitle,
      levelSubtitle,
      dimensions,
      complement,
      dayPillar,
      crossRel,
      roles,
      timing,
      highlights,
      cautions
    };
  }

  // ---------------- 合盘专用：专家级 System Prompt & 离线问答（含双人婚期同频 + 大白话举例 + 道家心法） ----------------
  function buildPairSystemPrompt(pair, topicContext, hexagramInfo) {
    const a = pair.chartA;
    const b = pair.chartB;
    const tsA = pair.timing.repA.topicSignals;
    const tsB = pair.timing.repB.topicSignals;
    const crossText = pair.crossRel.list.map((r) => `${r.scope}-${r.title}(${r.desc})`).join('；') || '交叉无剧烈刑冲';
    const monthSync = pair.timing.pairedMonths
      .map((m) => `${m.lunarName}${m.text}[${m.solarRange}]: 甲${m.scoreA}分 / 乙${m.scoreB}分 (${m.statusLabel})`)
      .join('\n  - ');
    const marriageSyncLines = (tsA && tsB)
      ? [
        `- 甲方 ${pair.year} 年动婚指数：${tsA.marriage.score}/100（红鸾【${tsA.stars.hongLuanText}】天喜【${tsA.stars.tianXiText}】｜ ${tsA.marriage.signals.slice(0, 2).join('；')}）`,
        `- 乙方 ${pair.year} 年动婚指数：${tsB.marriage.score}/100（红鸾【${tsB.stars.hongLuanText}】天喜【${tsB.stars.tianXiText}】｜ ${tsB.marriage.signals.slice(0, 2).join('；')}）`,
        `- 婚期同步评估：${(tsA.marriage.score >= 68 && tsB.marriage.score >= 68) ? '双方同年均具备动婚信号，婚期同频度高，极利于协商落地！' : (tsA.marriage.score >= 68 || tsB.marriage.score >= 68) ? '一方动婚意愿更强、另一方偏谨慎节奏，建议选双人共振高光月耐心沟通推进。' : '双方当年均偏平稳沉淀，更适合先把生活与沟通磨合顺畅。'}`
      ].join('\n')
      : '';
    const ctxLine = topicContext && topicContext.realityStatus
      ? `\n- 用户勾选的当前关系状态：${topicContext.realityStatus}（请严格贴合此状态解答）`
      : '';
    const hexBlock = hexagramInfo && hexagramInfo.promptBlock ? `\n${hexagramInfo.promptBlock}` : '';

    return [
      `你是「向阳历 · SolarBazi」的资深东方合盘与关系决策顾问（融会双人子平合盘、易经卦象与道家关系心法）。`,
      ``,
      `【重要规则（必须严格遵守）】`,
      `1. 下方双方的四柱八字、真太阳时、喜忌、红鸾天喜、动婚指数、交叉刑冲合害与 ${pair.year} 年 12 流月得分均已由高精度引擎算准，严禁重新推算或更改干支。`,
      `2. 当前合盘场景为：【${pair.scene.name}】（${pair.scene.badge}）。${ctxLine}`,
      `3. **“一看就懂 + 鲜明举例”表达铁律**：`,
      `   - 所有命理术语（如夫妻宫六冲、五行互补、十神分工）必须立刻翻译成现代大白话；`,
      `   - **必须举 1～2 个极鲜明的日常相处/合作例子**（例如旅游做攻略谁拍板、吵架时谁先递台阶、合伙分账怎么定规矩），让用户一眼看懂两人真实的相处化学反应！`,
      `   - 按四段结构输出：**🎯 一句话合盘结论 → 🔍 双盘底层原因 + 鲜明生活例子 → 🗓 ${pair.year}年具体同频/避坑月份 → 🌿 道家关系心法与 2 条落地建议**，末尾可温和追问 1 个现实细节。`,
      `4. 表达温暖阳光、客观理性、不挑拨矛盾也不盲目画大饼。`,
      ``,
      `【甲方命盘：${a.input.name}（${a.genderLabel}）】`,
      `- 四柱：${a.fourPillarsText}（格局：${a.analysis.patternName} ｜ ${a.analysis.strengthLevel}）`,
      `- 喜用：【${a.analysis.favorable.join('、')}】｜ 需防：【${a.analysis.caution.join('、')}】`,
      `- ${pair.year}年大运：${pair.timing.repA.activeDayun ? pair.timing.repA.activeDayun.text : '童限'}${pair.timing.repA.isSwitchYear ? `（★换运年：${pair.timing.repA.switchInfo.desc}）` : ''}`,
      ``,
      `【乙方命盘：${b.input.name}（${b.genderLabel}）】`,
      `- 四柱：${b.fourPillarsText}（格局：${b.analysis.patternName} ｜ ${b.analysis.strengthLevel}）`,
      `- 喜用：【${b.analysis.favorable.join('、')}】｜ 需防：【${b.analysis.caution.join('、')}】`,
      `- ${pair.year}年大运：${pair.timing.repB.activeDayun ? pair.timing.repB.activeDayun.text : '童限'}${pair.timing.repB.isSwitchYear ? `（★换运年：${pair.timing.repB.switchInfo.desc}）` : ''}`,
      ``,
      `【引擎合盘量化与婚期同步结论】`,
      `- 综合契合分：${pair.totalScore} 分（${pair.levelTitle}）`,
      `- 五行互补：${pair.complement.tag}（甲滋养乙 ${pair.complement.aToB} 分 / 乙滋养甲 ${pair.complement.bToA} 分）`,
      `- 日柱感应：${pair.dayPillar.signals.map((s) => s.label).join('、')}（${pair.dayPillar.score} 分）`,
      `- 交叉关系：${crossText}`,
      `- 角色分工：${pair.roles.aRoleText} ${pair.roles.bRoleText}`,
      marriageSyncLines,
      hexBlock,
      `- ${pair.year}年双人 12 流月同频表：`,
      `  - ${monthSync}`
    ].filter(Boolean).join('\n');
  }

  function answerPairLocally(pair, question, topicContext, hexagramInfo) {
    const a = pair.chartA.input.name;
    const b = pair.chartB.input.name;
    const tsA = pair.timing.repA.topicSignals;
    const tsB = pair.timing.repB.topicSignals;
    const reality = (topicContext && topicContext.realityStatus) || '';
    const bestStr = pair.timing.bestShared.map((m) => `**${m.lunarName}(${m.solarRange})**`).join('、');
    const warnStr = pair.timing.warnShared.map((m) => `**${m.lunarName}(${m.solarRange})**`).join('、');
    const isMarriageQ = pair.scene.id === 'love' || /结婚|领证|订婚|婚期|家长|婚姻/.test(question || '');

    const marriageLine = (isMarriageQ && tsA && tsB)
      ? `- **${pair.year}年婚期同步核验**：${a}动婚指数 **${tsA.marriage.score} 分**（红鸾${tsA.stars.hongLuanText}/天喜${tsA.stars.tianXiText}），${b}动婚指数 **${tsB.marriage.score} 分**（红鸾${tsB.stars.hongLuanText}/天喜${tsB.stars.tianXiText}）。${(tsA.marriage.score >= 68 && tsB.marriage.score >= 68) ? '**打个比方**：两人今年就像同时站上了起跑线，在双人高光月聊订婚/领证会非常顺手！' : '**打个比方**：一个人已经想加速、另一个人还在系鞋带——在共振高光月耐心聊清共同节奏，比在低谷月催着拍板管用十倍。'}`
      : '';

    const hexLine = hexagramInfo && hexagramInfo.hex
      ? `- **☯ 易经合参（${hexagramInfo.hex.ben.name} → ${hexagramInfo.hex.bian.name}）**：${hexagramInfo.hex.ben.plainMeaning} ${hexagramInfo.hex.ben.vividExample}`
      : '';

    return [
      `💞 结合 **${a}（${pair.chartA.fourPillarsText}）** 与 **${b}（${pair.chartB.fourPillarsText}）** 的【${pair.scene.name}】合盘（综合 **${pair.totalScore} 分 · ${pair.levelTitle}**）${reality ? `与当前状态「**${reality}**」` : ''}，直接用大白话为你拆解：`,
      `- **能量互补**：${pair.complement.tag}。${pair.complement.summary}`,
      marriageLine,
      hexLine,
      `- **日常相处例子与分工**：${pair.roles.aRoleText} ${pair.roles.bRoleText} ${pair.roles.advice}`,
      `- **${pair.year}年关键窗口**：双人高光共振月在 ${bestStr}（最适合见家长、领证或签重要协议）；稳守避坑月在 ${warnStr}（防两人情绪同时上头、一点小事拌大嘴）。`,
      `- **🌿 道家关系心法**：《道德经》讲“和光同尘”——好的关系不是把对方改造成和自己一模一样，而是像左右手一样各管一摊、互相托底。`,
      `> 💡 点右上角「⚙ 连接真实大模型」启用 **DeepSeek-R1 / V3**，我会结合你们的具体相处细节做更深入的一对一推演。`
    ].filter(Boolean).join('\n\n');
  }

  return {
    SCENE_META,
    analyzePair,
    buildPairSystemPrompt,
    answerPairLocally
  };
});
