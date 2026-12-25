/**
 * 向阳历 · SolarBazi — 易经六十四卦（梅花易数）· 命卦合参 · 道家心法引擎
 * 零外部依赖，支持时间起卦 / 心念数字起卦，自动推演本卦、互卦、变卦、体用生克，并与八字喜用神融合解卦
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
  root.SolarBazi.IChing = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (Cal) {
  'use strict';

  // 先天八卦（1乾 2兑 3离 4震 5巽 6坎 7艮 8坤），lines 从初爻(下)到三爻(上)
  const TRIGRAMS = {
    1: { id: 1, name: '乾', nature: '天', symbol: '☰', element: '金', lines: [1, 1, 1], trait: '刚健主动、拿大主意' },
    2: { id: 2, name: '兑', nature: '泽', symbol: '☱', element: '金', lines: [1, 1, 0], trait: '喜悦沟通、洽谈合作' },
    3: { id: 3, name: '离', nature: '火', symbol: '☲', element: '火', lines: [1, 0, 1], trait: '光明清晰、展示亮眼' },
    4: { id: 4, name: '震', nature: '雷', symbol: '☳', element: '木', lines: [1, 0, 0], trait: '行动破局、突然启动' },
    5: { id: 5, name: '巽', nature: '风', symbol: '☴', element: '木', lines: [0, 1, 1], trait: '顺势渗透、灵活变通' },
    6: { id: 6, name: '坎', nature: '水', symbol: '☵', element: '水', lines: [0, 1, 0], trait: '沉潜历练、以柔克刚' },
    7: { id: 7, name: '艮', nature: '山', symbol: '☶', element: '土', lines: [0, 0, 1], trait: '知止稳守、先停下来看清' },
    8: { id: 8, name: '坤', nature: '地', symbol: '☷', element: '土', lines: [0, 0, 0], trait: '厚德承载、顺势托举' }
  };

  // 五行相生相克顺序：木0 -> 火1 -> 土2 -> 金3 -> 水4
  const EL_IDX = { 木: 0, 火: 1, 土: 2, 金: 3, 水: 4 };

  // 完整 64 卦表：key = `${upper}_${lower}`，每卦含 [卦名, 现代定调, 大白话寓意, 鲜明生活例子, 道家心法]
  const HEX_DB = {
    '1_1': ['乾为天', '全力起飞 · 留白防骄', '气势正盛、你自己手里握着主动权，只要方向对就大胆推进。', '就像加满油的高速跑车，上坡有劲，但切忌一脚油门到底忘了看弯道。', '《道德经》：功遂身退，天之道也——越顺越要留三分余地。'],
    '1_2': ['天泽履', '如履薄冰 · 礼数周全', '这件事能做成，但细节和规矩必须踩稳，客气周全比硬闯更管用。', '好比去见重要长辈或谈大客户，提前备好方案、态度温和有礼，反而稳稳过关。', '柔弱胜刚强，把姿态放柔和，险处也能走成坦途。'],
    '1_3': ['天火同人', '志同道合 · 贵人共赢', '非常适合找三观一致的人联手，单打独斗不如敞开心扉找同路人。', '感情里是聊得来、能当战友的伴侣；职场上是遇到愿意搭把手的靠谱搭档。', '大方分享功劳与诚意，气场同频的人自然会向你靠拢。'],
    '1_4': ['天雷无妄', '守正勿贪 · 顺其自然', '按本心和常识去做就顺，千万别抱侥幸心理走捷径或听风就是雨。', '比如买东西、投资或择偶，看重真实人品与硬条件，不贪小便宜就不会踩坑。', '道法自然：不强求额外暴利，踏实走正路反而有意外惊喜。'],
    '1_5': ['天风姤', '不期而遇 · 擦亮眼睛', '容易突然出现新机会或新缘分，新鲜感很强，但别一眼上头急着定终身。', '像突然冒出来的高薪邀约或一见钟情的桃花，先接触观察两三个月再签长期绑定。', '知人者智，自知者明——先看清底细，再决定要不要深交。'],
    '1_6': ['天水讼', '意见相左 · 退步求安', '双方想法不在一个频道上，硬争输赢只会两败俱伤，不如早点定规则或各退一步。', '比如谈婚论嫁卡在预算、合伙卡在分工，与其互相赌气，不如请中间人或白纸黑字写清。', '夫唯不争，故天下莫能与之争——把情绪先撤出战场就赢了一半。'],
    '1_7': ['天山遁', '策略后撤 · 蓄力转场', '眼下不是硬顶的时候，主动退半步、换个角度或暂时抽身，反而能保住实力。', '好比发现一条路堵死，立刻调头走辅路不是认输，而是更聪明地保存体力。', '知止不殆：懂得在不对的局里及时止损，就是大智慧。'],
    '1_8': ['天地否', '暂时闭塞 · 守静待春', '目前沟通有点卡壳、外界回应慢，别急着撞南墙，先把自己的基本功练厚。', '就像冬天播种不会立刻发芽，现在花力气内耗没用，不如攒钱、护肤、悄悄升级自己。', '反者道之动：堵到极点就是通的开始，稳住心神等节气一转。'],

    '2_1': ['泽天夬', '果断决断 · 忌留尾巴', '拖了很久的事到了该做个了断的节点，干脆表态，但说话留分寸别太绝。', '比如一段消耗已久的暧昧或早该离职的岗位，拖着最耗心神，想清底线就体面拍板。', '善为士者不武：下决定要干脆，方式方法要温和体面。'],
    '2_2': ['兑为泽', '喜悦交流 · 以和生财', '靠好口才、好情绪和真诚沟通打开局面，越聊越顺、人缘加分。', '约会选轻松有趣的氛围，谈工作多用商量而不是质问，事情常常笑着就谈成了。', '和光同尘：让人跟你待在一起觉得舒服，好运自然跟着来。'],
    '2_3': ['泽火革', '破旧立新 · 换皮升级', '旧模式已经走到头了，主动换个新思路、新造型或新赛道，改变会带来明显转机。', '就像手机用久了必须换新系统，感情换掉旧的冷战模式、工作换新打法，立刻焕然一新。', '穷则变，变则通：别死守过去习惯，顺势迭代就是破局点。'],
    '2_4': ['泽雷随', '顺势而行 · 借风省力', '别执拗于自己原先的死计划，顺着眼下最好的风向与靠谱人的节奏走，省心又顺。', '就像顺水划船，不用拼命逆流较劲，顺着现成的资源和好时机推进就能事半功倍。', '水善利万物而不争：顺势借力，是最高级的松弛感。'],
    '2_5': ['泽风大过', '担子偏重 · 减负防折', '你最近扛的压力或期待有点超载了，再硬撑容易崩，先卸掉一半不重要的负担。', '比如一边操心工作一边焦虑催婚，不如先把最核心的一件事做好，其他的先放一放。', '持而盈之，不如其已：懂得做减法，梁柱才不会压弯。'],
    '2_6': ['泽水困', '暂处低谷 · 守口守心', '暂时感觉资源紧、没人懂，此时少抱怨多沉淀，越能沉住气的人越快走出困境。', '好比手机电量剩 15%，开启省电模式、关掉消耗型社交，很快就能充上新电。', '致虚极，守静笃：低谷期只管照顾好自己，不向外界乱要认可。'],
    '2_7': ['泽山咸', '心有灵犀 · 双向奔赴', '极佳的感应与动情之象！彼此容易产生默契和好感，重在真诚而非套路。', '感情上是最容易互相看对眼、从心动走向定情的信号；合作上则是默契一拍即合。', '以虚受人：心里不带预设偏见，就能接住最真诚的缘分。'],
    '2_8': ['泽地萃', '聚人聚财 · 借势成团', '人脉、资源和机会正在向你聚集，适合参加聚会、组队办事或把大家拧成一股绳。', '单干费力时，拉上靠谱朋友或借助大平台一起推，声势和收获立刻翻倍。', '海纳百川：心量打开、懂得分享，就能聚起真正的贵人圈。'],

    '3_1': ['火天大有', '光芒绽放 · 丰收可期', '实力被看见、成果能落袋的大顺之象，大胆展示你的专业与诚意，同时切忌飘。', '好比准备了很久的作品终于上热搜，大大方方接住夸奖，顺手把后续服务做扎实。', '满招损，谦受益：越是在高光时刻，越保持温和谦逊。'],
    '3_2': ['火泽睽', '视角不同 · 求同存异', '两个人看问题的角度正好相反，其实谁也没错，别试图彻底改造对方。', '比如一个重当下浪漫、一个重长远存钱，定好各自底线、互不指责就能相安无事。', '万物并育而不相害：允许差异存在，关系反而不会窒息。'],
    '3_3': ['离为火', '保持清醒 · 切忌心燥', '眼下看事很透亮、能量足，但火焰太旺也容易急躁上火，选对依托对象最关键。', '就像蜡烛要有烛台托着才烧得久，才华和热情要附着在靠谱平台或稳重伴侣上。', '躁胜寒，静胜热：心里越热越要慢半拍说话，防一时的急脾气误事。'],
    '3_4': ['火雷噬嗑', '咬破卡点 · 摊开说清', '事情中间卡着一块硬骨头，绕不开也躲不掉，干脆挑明把关键分歧一次解决掉。', '比如彩礼、岗位权责或拖欠的账目，与其私下猜忌内耗，不如心平气和摆到桌上谈透。', '图难于其易：直面小障碍及时清掉，后面才能一路顺畅。'],
    '3_5': ['火风鼎', '稳火慢炖 · 铸就大成', '非常好的稳健成事之象！像炖一锅好汤，配料齐了、火候稳了，时间一到自然成。', '适合筹备婚姻、升级职业代表作或长期理财，不求一夜暴富，稳步打磨必出精品。', '治大国若烹小鲜：火候刚刚好，别频繁掀锅盖折腾。'],
    '3_6': ['火水未济', '临门一脚 · 细心收尾', '事情已经走了八九成，但还没彻底落袋，最后一步千万别大意松懈。', '像快谈成的婚事或快签字的合同，越到最后越要盯紧条款与细节，稳稳过河才算赢。', '慎终如始，则无败事：守住最后一公里，结果自然圆满。'],
    '3_7': ['火山旅', '行在路上 · 轻装灵活', '带有出行、出差、换环境或暂居过渡的象，保持心态轻盈，别在临时状态里死磕。', '适合短期旅行散心、跨城看机会或尝试新环境，把每次变动当成开眼界。', '处世如行旅：带着松弛感和礼貌，走到哪儿都能遇善缘。'],
    '3_8': ['火地晋', '旭日东升 · 步步高升', '能量向上走、容易被前辈或平台赏识，是非常顺心的进阶与提拔窗口。', '比如面试遇欣赏你的面试官、方案被采纳，大大方方把成果摆出来就行。', '顺势而升：把光线照在真本事上，不用讨好也能赢得尊重。'],

    '4_1': ['雷天大壮', '势头很猛 · 稳住刹车', '精力和冲劲都很足，但千万别意气用事拿头撞墙，把猛劲用在正地方。', '就像力气大的人开门，先找到门锁再推，硬踹只会把自己弄伤。', '胜人者有力，自胜者强：管得住冲动，才是真强大。'],
    '4_2': ['雷泽归妹', '慢下来看 · 勿因急定局', '容易因为心急、外界催促或一时感性而匆忙答应，感情与合作务必看清长远再拍板。', '比如年底被催婚、或看别人跳槽就跟着裸辞，先问问自己“三年后还会喜欢这个选择吗”。', '不急不躁，不因情绪草率绑定自己的未来。'],
    '4_3': ['雷火丰', '盛大热闹 · 见好收心', '表面非常热闹风光、机会扎堆，但也容易因为事多而分心焦虑，抓大放小最重要。', '好比双十一订单爆满，选利润最高、最核心的先交付，别被杂事累垮。', '日中则昃：在最热闹的时候保持清醒，把实在收益先落袋。'],
    '4_4': ['震为雷', '突发提醒 · 稳住不慌', '可能会有意外小变动或突然的消息把你吓一跳，其实雷声大雨点小，笑一笑就过去了。', '像临门一脚改行程、对方突然换想法，先深呼吸三秒不炸毛，反而能顺势捡到好机会。', '泰山崩于前而色不变：稳住自己，惊雷就是唤醒你的好信号。'],
    '4_5': ['雷风恒', '细水长流 · 贵在坚持', '非常适合走长期主义路线！感情重平淡相守，事业重日拱一卒，别三分钟热度。', '就像每天存一笔小钱或每天运动 20 分钟，看似平淡，半年后回头看全是复利。', '常德不离：认准对的人和事，稳稳坚持就是最强的开挂。'],
    '4_6': ['雷水解', '冰雪消融 · 难题松绑', '之前卡住你的心结、误会或麻烦正在解开！适合趁势化干戈、轻装向前冲。', '比如冷战终于破冰、卡了很久的审批突然通过，别再翻旧账，立刻往前看。', '过去不恋，当下不杂：问题一解开，马上把精力投入新生活。'],
    '4_7': ['雷山小过', '宜小不宜大 · 细节取胜', '眼下适合做小步试水、微调优化，不适合一下子梭哈押注或铺太大摊子。', '比如想做副业先花几百块跑通第一单，想推进关系先约顿舒服的饭，小步快跑最稳。', '天下大事必作于细：把眼前的小事做到 90 分，大局自成。'],
    '4_8': ['雷地豫', '顺心愉悦 · 居安思危', '心情舒展、周围支持度高，适合顺势启动规划，但快乐之余也记得留好备选方案。', '好比春游天气极好，开心出门的同时顺手带把折叠伞，全程无忧。', '安而不忘危：享受顺风的同时，给自己留好安全垫。'],

    '5_1': ['风天小畜', '密云未雨 · 耐心攒势', '你的准备还差最后一点火候，现在稍微有点使不上劲，别急着强推，再攒一攒筹码。', '就像烧水到了 85 度，再多等两分钟就能滚，中途急着掀盖反而费时间。', '厚积薄发：把眼下这几周用来打磨细节，等东风一到立刻成事。'],
    '5_2': ['风泽中孚', '以诚感人 · 心灵共振', '极重“真心换真心”的一卦！不玩套路、坦诚说出你的真实想法，最容易打动对方。', '无论是谈婚论嫁谈底线，还是谈合作聊分账，越实诚透明，对方越信任你。', '信言不美，美言不信：一颗真诚的心，能穿透所有防备。'],
    '5_3': ['风火家人', '安稳小家 · 各自归位', '能量回归家庭、亲密关系与内部秩序，把身边最重要的人照顾好，外面的运自然顺。', '感情上是非常温暖的“成家、过日子”信号；团队里是理顺分工、守好大后方。', '家和万事兴：先把内心和家里整理清爽，外面的风浪就吹不倒你。'],
    '5_4': ['风雷益', '顺风增益 · 越动越旺', '难得的上扬加分卦！主动出击、学新技能、见新朋友或推进重要决定，付出回报比极高。', '好比站上顺风电梯，只要敢迈出去一步，效率和收获都是平时的两倍。', '利人即利己：大方帮人搭把手，福报很快就会回流到你身上。'],
    '5_5': ['巽为风', '柔顺渗透 · 借势沟通', '硬碰硬走不通，但用春风化雨的方式慢慢沟通、借力有经验的贵人，反而无孔不入。', '比如想说服伴侣或老板，换一种温柔提问的方式，比直接下结论好使十倍。', '天下之至柔，驰骋天下之至坚：越柔软灵活，越能拿捏全局。'],
    '5_6': ['风水涣', '驱散阴霾 · 打破僵局', '心里的郁闷、旧圈子的沉闷或僵持的关系正在散开，适合出门走走、换气破冰。', '感觉憋屈时，去水边散步、清理房间或换个新社交圈，思路瞬间通透。', '流水不腐：让卡住的情绪和旧物都流动起来，新好运才进得来。'],
    '5_7': ['风山渐', '循序渐进 · 水到渠成', '超级经典的“慢就是快”良缘/成事卦！像大雁排成队一步步飞，不急躁反而最稳妥。', '感情上代表从相识、恋爱、见家长到领证一步步稳稳落地；事业上则是稳步晋升。', '合抱之木，生于毫末：按节奏走好每一步，好结果一定会准时到来。'],
    '5_8': ['风地观', '登高静观 · 看清再动', '先别急着下场下注，退后两步把人、事、趋势看全面，你的直觉和洞察力现在很准。', '比如纠结两份工作或观察一个对象，多看他平时怎么对待普通人，答案自然浮现。', '以静制动：看透本质再出手，一击即中不走弯路。'],

    '6_1': ['水天需', '静候佳音 · 饮食养气', '时机还在路上，不是没戏，而是“火候未到”。现在好好吃饭睡觉、稳住心态等信号就行。', '好比等一班准点高铁，焦虑地来回踱步不会让车变快，安稳坐着喝杯热茶最从容。', '不争先，待时而动：把自己养得元气满满，机会一到稳稳接住。'],
    '6_2': ['水泽节', '张弛有度 · 守好边界', '给自己定清晰、舒服的界限（花钱、时间、情绪投入都留余地），过犹不及。', '比如谈恋爱别委屈自己一味迁就，花钱定好月度预算，有节制反而长久轻松。', '知足不辱，知止不殆：舒服的边界感，是长久好运的护栏。'],
    '6_3': ['水火既济', '圆满达成 · 守成防松', '水火相交、条件齐备的顺利达成之象！但事情做成后别立刻放松警惕，细心维护才能长久。', '像顺利领证或项目上线，最难的关已经过了，后面把日常小细节维持好就一直顺。', '防微杜渐：在一切都很顺的时候，顺手把小隐患提前收好。'],
    '6_4': ['水雷屯', '万事开头难 · 扎根破土', '正处在种子刚破土的起步阶段，前期有点乱、有点慢完全正常，千万别刚试两次就放弃。', '像刚开始一段新关系或刚换新行业，前三个月都在摸索，找个有经验的过来人问路会顺很多。', '千里之行，始于足下：熬过最混沌的起步期，后面越走越宽。'],
    '6_5': ['水风井', '深耕内功 · 源头活水', '不用到处追风口，把你手里最拿手的专业本事挖深，就像一口好井，自然有人来打水。', '与其焦虑换赛道，不如把核心能力打磨成别人替不掉的标签，安全感和收入都稳。', '守根固本：内在底气够厚，外界怎么变你都有底盘。'],
    '6_6': ['坎为水', '心怀定力 · 穿险而过', '眼下确实有一两道现实考验，别慌也别逃，像水流遇到石头那样顺势绕过，跨过去就升级。', '比如同时遇到工作变动和感情磨合，把大事拆成每天 1 件小事逐个处理，很快就能过关。', '上善若水：心不乱，任何坎坷都是帮你练出定力的台阶。'],
    '6_7': ['水山蹇', '前方有坎 · 借力绕行', '直接硬走现在阻力偏大，停下来复盘一下，或者向靠谱前辈/西南方贵人求助，换条路更好走。', '好比爬山遇到陡坡，歇口气换条平缓的步道，比咬牙硬冲安全得多。', '反身修德：遇到阻力先调自己节奏，不跟外界较劲。'],
    '6_8': ['水地比', '亲密互助 · 择善而交', '人际融洽、彼此扶持的暖心之象！选对同频的伴侣或伙伴，互相托举会让路好走很多。', '感情上利于升温粘合、增进信任；职场上别单打独斗，主动融入靠谱团队。', '和而不同：选对圈子，比一个人苦熬重要十倍。'],

    '7_1': ['山天大畜', '厚积丰藏 · 实力蓄满', '你积累的经验、口碑或存款已经很扎实，现在适合整合资源，准备迎接更大的舞台。', '好比存够了启动资金和能力，再稳一稳就能跨出一大步，底气非常足。', '多识前言往行：把过去的复盘变成今天的护城河。'],
    '7_2': ['山泽损', '舍小得大 · 精准断舍离', '先减掉消耗你的人和事，或者前期稍微让利一点，后面反而会收获更大的回报。', '就像给盆栽剪掉枯枝，看似少了点叶子，其实营养都集中到主干，开出更漂亮的花。', '为道日损：少一点无谓执念，多出来的全是精力与好运。'],
    '7_3': ['山火贲', '精致体面 · 勿重表轻里', '很适合提升形象、包装作品、营造浪漫氛围，但重要决定还是要看清实质内容，别只看颜值和甜言蜜语。', '约会打扮得舒服大方很加分，同时也要看对方实际行动靠不靠谱。', '质胜文则野，文胜质则史：外在体面，内核更要实在。'],
    '7_4': ['山雷颐', '好好吃饭 · 谨言养气', '核心提醒就四个字：管住嘴、养好身！一要规律饮食睡眠养元气，二要少说伤人或泄气的话。', '压力大时别靠暴饮暴食或吐槽发泄，早睡一小时、好好吃顿热饭，运势肉眼可见变顺。', '祸从口出，病从口入：把入口的食物和出口的言语都守柔和。'],
    '7_5': ['山风蛊', '清理积弊 · 焕然重生', '过去遗留的小毛病、烂摊子或拖延的事该彻底大扫除了，清干净之后新运才会进来。', '比如把积灰的账目理清、把一直逃避的体检做了、把旧感情彻底翻篇，立刻神清气爽。', '破而后立：勇敢清理旧账，就是给新阶段腾地方。'],
    '7_6': ['山水蒙', '保持好奇 · 虚心请教', '对眼下这件事的信息还不够透明，别凭猜测做决定，多做调研或请教内行人就能拨云见日。', '比如想跨行或看中一个项目，先花一周找行内人喝杯咖啡聊聊，少交很多学费。', '谦逊好学：承认自己暂时看不全，反而最容易拿到真相。'],
    '7_7': ['艮为山', '当止则止 · 稳如磐石', '此时“不动”胜过“乱动”！先稳住原地、守住自己的边界和情绪，等外界尘埃落定。', '好比股市剧烈震荡时管住手不乱操作，或者吵架气头上先安静 10 分钟，稳住就是大赢。', '知止而后有定：心稳下来，一切杂音都伤不到你。'],
    '7_8': ['山地剥', '旧壳剥落 · 守住底盘', '某些不再适合你的旧关系或旧模式正在自然退场，别死抓着不放，留住核心资产和自己就行。', '就像秋天树叶落下来是为了保住树根过冬，顺其自然告别消耗，很快就会迎来新生。', '顺时而守：护好本金、健康与核心自尊，静待触底反弹。'],

    '8_1': ['地天泰', '天地交泰 · 万事顺遂', '《易经》里顶级的通达大吉之象！上下沟通顺畅、阻力小，想推进的好事趁热打铁。', '感情上双向体谅、聊未来特别顺；事业上资源和努力正好对上拍，收获感满满。', '泰而不骄：顺风期多做长远布局，把福气存成长期底气。'],
    '8_2': ['地泽临', '好运临门 · 主动拥抱', '好势头正在靠近你，适合大方走向前台、主动邀约或争取机会，趁势把基础打牢。', '就像春天暖风已经吹到门口，推开窗迎进去，别再缩在角落里观望。', '居高思远：趁势积极行动，同时把未来半年的节奏想在前面。'],
    '8_3': ['地火明夷', '韬光养晦 · 藏锋护心', '眼下外界环境偏复杂或容易被人嫉妒误解，把光芒先收一收，低调把事干漂亮最聪明。', '职场上别抢风头、闷声攒硬成绩；情绪上保护好自己的敏感心，不跟消耗你的人纠缠。', '和其光，同其尘：外面低调柔和，心里依然亮堂清澈。'],
    '8_4': ['地雷复', '一阳来复 · 转机重启', '低谷已经走到尽头，新的一缕生机刚刚冒头！特别适合重新出发、修复关系或重启好习惯。', '就像冬至过后白天一天天变长，别急着一口吃成胖子，细心呵护这个刚萌芽的好势头。', '复归于朴：回归最简单踏实的初心，好运正在回升路上。'],
    '8_5': ['地风升', '扎根向上 · 稳步攀升', '像竹子一样一节一节往上长，靠实力与积累稳步进阶，而且容易得贵人扶一把。', '特别适合跳槽升职、考研考证或经营长期关系，只要方向正，时间站在你这边。', '积小以高大：不急于求成，每一步都算数。'],
    '8_6': ['地水师', '排兵布阵 · 纪律为先', '这件事需要像带团队一样讲究方法、预算和纪律，切忌凭感觉乱撞，有章法就能打胜仗。', '比如筹备婚礼、买房或做大项目，列好清单和时间表逐项核对，井井有条就不慌。', '以正治国，以奇用兵：守住原则底线，执行稳准狠。'],
    '8_7': ['地山谦', '谦逊通达 · 六爻皆吉', '《易经》64 卦里唯一公认最稳妥通达的吉卦！姿态越低、心越稳，贵人越愿意帮衬你。', '无论是谈婚论嫁还是职场竞争，不炫耀、多体谅对方，反而能稳稳拿到最好的结果。', '江海所以能为百谷王者，以其善下之：低调柔软，反而无往不利。'],
    '8_8': ['坤为地', '厚德载物 · 以柔承运', '现阶段更适合当“顺势托举者”而不是“强行开山者”，温和包容、踏实配合反而收获最大。', '与其焦躁地非要立刻改天换地，不如先把眼前的人和事承接稳，后发先至更省力。', '柔弱胜刚强：像大地一样宽厚笃定，一切美好都会自然生长。']
  };

  function findTrigramByLines(lines3) {
    for (let id = 1; id <= 8; id++) {
      const t = TRIGRAMS[id];
      if (t.lines[0] === lines3[0] && t.lines[1] === lines3[1] && t.lines[2] === lines3[2]) {
        return t;
      }
    }
    return TRIGRAMS[8];
  }

  function getHexMeta(upperId, lowerId) {
    const key = `${upperId}_${lowerId}`;
    const row = HEX_DB[key] || ['地山谦', '稳步守正', '保持柔和与耐心。', '稳稳走好眼前一步。', '道法自然。'];
    const up = TRIGRAMS[upperId];
    const lo = TRIGRAMS[lowerId];
    return {
      key,
      upper: up,
      lower: lo,
      name: row[0],
      headline: row[1],
      plainMeaning: row[2],
      vividExample: row[3],
      daoQuote: row[4],
      lines: [...lo.lines, ...up.lines] // index 0=初爻(底) .. 5=上爻(顶)
    };
  }

  function evalTiYong(tiEl, yongEl) {
    const ti = EL_IDX[tiEl];
    const yong = EL_IDX[yongEl];
    if (ti === yong) {
      return {
        relation: '体用比和',
        tone: 'good',
        verdict: '势均力敌、同频顺遂',
        explain: `你（体卦属${tiEl}）和所问之事（用卦属${yongEl}）同气相求，过程少拧巴，容易达成双赢。`
      };
    }
    if ((yong + 1) % 5 === ti) {
      return {
        relation: '用生体',
        tone: 'good',
        verdict: '事来成全你 · 顺风大吉',
        explain: `所问之事（用卦属${yongEl}）反过来生助你（体卦属${tiEl}），属于“天时人和向你倾斜”，推进省力且收获大。`
      };
    }
    if ((ti + 1) % 5 === yong) {
      return {
        relation: '体生用',
        tone: 'warn',
        verdict: '付出偏多 · 量力而行',
        explain: `你（体卦属${tiEl}）去生助这件事（用卦属${yongEl}），能办成但耗心神、耗预算，记得设好投入上限别委屈自己。`
      };
    }
    if ((ti + 2) % 5 === yong) {
      return {
        relation: '体克用',
        tone: 'info',
        verdict: '主动争取可成 · 辛苦有得',
        explain: `你（体卦属${tiEl}）能掌控这件事（用卦属${yongEl}），只要别被动干等、把条件主动谈清楚，最终能拿下来。`
      };
    }
    return {
      relation: '用克体',
      tone: 'alert',
      verdict: '眼下阻力偏大 · 先缓一拍',
      explain: `眼下外界条件（用卦属${yongEl}）对你（体卦属${tiEl}）有压制感，硬撞容易碰壁，先蓄势等时机或换个思路更聪明。`
    };
  }

  /**
   * 梅花易数起卦：支持时间起卦（默认）或心念双数字起卦（num1, num2）
   */
  function castHexagram(options) {
    const opts = options || {};
    const now = opts.date instanceof Date ? opts.date : new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    const d = now.getDate();
    const h = now.getHours();
    const lunar = Cal ? Cal.solarToLunar(y, m, d) : { year: y, month: m, day: d, monthStr: `${m}月`, dayStr: `${d}日` };
    const yearBranchNum = ((lunar.year - 4) % 12 + 12) % 12 + 1; // 子1..亥12
    const hourBranchNum = Math.floor(((h + 1) % 24) / 2) + 1;     // 子1..亥12

    const n1 = parseInt(opts.num1, 10);
    const n2 = parseInt(opts.num2, 10);
    let upperId;
    let lowerId;
    let movingLine;
    let methodLabel;

    if (!isNaN(n1) && n1 > 0 && !isNaN(n2) && n2 > 0) {
      upperId = ((n1 - 1) % 8) + 1;
      lowerId = ((n2 - 1) % 8) + 1;
      movingLine = ((n1 + n2 + hourBranchNum - 1) % 6) + 1;
      methodLabel = `心念数字起卦（${n1} · ${n2}）`;
    } else {
      // 正宗梅花时间起卦：上卦=(年支+农历月+农历日)%8，下卦=(上+时支)%8，动爻=(总和)%6
      const sumTop = yearBranchNum + lunar.month + lunar.day;
      const sumAll = sumTop + hourBranchNum + (now.getSeconds() % 6); // 轻微纳入当下秒数避免同小时反复起出完全同一卦
      upperId = ((sumTop - 1) % 8) + 1;
      lowerId = ((sumAll - 1) % 8) + 1;
      movingLine = ((sumAll - 1) % 6) + 1;
      methodLabel = `静心感应起卦（${y}.${m}.${d} ${String(h).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}）`;
    }

    const ben = getHexMeta(upperId, lowerId);
    // 互卦：下互 = [2,3,4爻], 上互 = [3,4,5爻]
    const huLower = findTrigramByLines([ben.lines[1], ben.lines[2], ben.lines[3]]);
    const huUpper = findTrigramByLines([ben.lines[2], ben.lines[3], ben.lines[4]]);
    const hu = getHexMeta(huUpper.id, huLower.id);

    // 变卦：翻转动爻
    const changedLines = [...ben.lines];
    changedLines[movingLine - 1] = changedLines[movingLine - 1] === 1 ? 0 : 1;
    const bianLower = findTrigramByLines(changedLines.slice(0, 3));
    const bianUpper = findTrigramByLines(changedLines.slice(3, 6));
    const bian = getHexMeta(bianUpper.id, bianLower.id);

    // 体用定位（动爻所在半卦为用，静卦为体）
    const isUpperMoving = movingLine >= 4;
    const tiTrigram = isUpperMoving ? ben.lower : ben.upper;
    const yongTrigram = isUpperMoving ? ben.upper : ben.lower;
    const tiYong = evalTiYong(tiTrigram.element, yongTrigram.element);
    const bianYong = isUpperMoving ? bian.upper : bian.lower;
    const endRelation = evalTiYong(tiTrigram.element, bianYong.element);

    const lineNames = ['初爻（起步阶段）', '二爻（渐露头角）', '三爻（磨合转折）', '四爻（关键跃迁）', '五爻（核心拍板）', '上爻（尾声定局）'];

    return {
      castTime: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')} ${String(h).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
      methodLabel,
      question: (opts.question || '').trim(),
      movingLine,
      movingLineName: lineNames[movingLine - 1],
      ben,
      hu,
      bian,
      tiTrigram,
      yongTrigram,
      tiYong,
      endRelation
    };
  }

  /**
   * 命卦合参：把「八字大势 + 易经卦象 + 道家心法」融成大白话 + 鲜明举例的融合解读
   */
  function combineWithBazi(chart, yearReport, hex) {
    if (!hex) return null;
    if (!chart) {
      return {
        syncTag: '易经直断 · 填生辰可升级命卦合参',
        syncSummary: `当下这步棋呈「${hex.tiYong.relation}（${hex.tiYong.verdict}）」，走向【${hex.bian.name}】。**想看得更准**：往下填 15 秒出生信息，系统会自动把这一卦和你的八字喜用神、流年月份做「命卦合参」。`,
        promptBlock: [
          `【用户当下静心所起易经卦象】`,
          `- 起卦方式：${hex.methodLabel}${hex.question ? ` ｜ 起卦默念问题：${hex.question}` : ''}`,
          `- 本卦：【${hex.ben.name}】（${hex.ben.headline}） ｜ 动爻：第 ${hex.movingLine} 爻（${hex.movingLineName}）`,
          `- 互卦：【${hex.hu.name}】 ｜ 变卦：【${hex.bian.name}】（${hex.bian.headline}）`,
          `- 体用生克：${hex.tiYong.relation}（${hex.tiYong.verdict}） → 结局：${hex.endRelation.relation}（${hex.endRelation.verdict}）`,
          `- 对应道家心法：${hex.ben.daoQuote}`
        ].join('\n')
      };
    }
    const fav = chart.analysis.favorable;
    const caution = chart.analysis.caution;
    const bianEl = hex.bian.upper.element;
    const yongEl = hex.yongTrigram.element;
    const hitsFav = fav.includes(bianEl) || fav.includes(yongEl);
    const hitsCaution = caution.includes(yongEl) && !hitsFav;

    let syncTag = '命卦互补 · 稳中求进';
    let syncSummary = '';
    if (hitsFav && (hex.tiYong.tone === 'good' || hex.endRelation.tone === 'good')) {
      syncTag = '命卦双喜 · 顺风可成';
      syncSummary = `卦象五行（${yongEl}/${bianEl}）恰好补中你八字的喜用神【${fav.join('、')}】，且「${hex.tiYong.relation} → 结局${hex.endRelation.relation}」，属于**大势顺、当下这一步也顺**的双绿灯信号！`;
    } else if (hex.tiYong.tone === 'alert' || hitsCaution) {
      syncTag = '大势可期 · 眼下宜缓';
      syncSummary = `卦象提示眼下【${hex.tiYong.relation}】阻力偏大${hitsCaution ? `（且动爻偏引动你八字需防的【${caution[0]}】气场）` : ''}。**打个比方**：这就像车子性能很好，但此刻正好遇到红灯——停 30 秒等绿灯再踩油门，远比闯红灯强。`;
    } else if (hex.tiYong.tone === 'warn') {
      syncTag = '能成但偏费心 · 设好边界';
      syncSummary = `本卦呈「${hex.tiYong.relation}」，结局走向【${hex.bian.name}（${hex.endRelation.verdict}）】，说明事情能推进，但别一个人把所有情绪和成本全扛在肩上。`;
    } else {
      syncTag = '主动破局 · 步步落地';
      syncSummary = `本卦【${hex.ben.name}】在「${hex.movingLineName}」发动，走向【${hex.bian.name}】。结合你 ${yearReport ? yearReport.year : ''} 年整体节奏，只要卡准高光月份主动推进，结果会往踏实方向落定。`;
    }

    const promptBlock = [
      `【用户当下静心所起易经卦象（请务必结合八字做「命卦合参」）】`,
      `- 起卦方式：${hex.methodLabel}${hex.question ? ` ｜ 起卦默念问题：${hex.question}` : ''}`,
      `- 本卦（现状）：【${hex.ben.name}】（${hex.ben.upper.symbol}${hex.ben.upper.name}上 ${hex.ben.lower.symbol}${hex.ben.lower.name}下 · ${hex.ben.headline}）`,
      `- 动爻：第 ${hex.movingLine} 爻（${hex.movingLineName}）`,
      `- 互卦（隐藏过程）：【${hex.hu.name}】（${hex.hu.headline}）`,
      `- 变卦（趋势结局）：【${hex.bian.name}】（${hex.bian.headline}）`,
      `- 梅花体用生克：体卦【${hex.tiTrigram.name}·${hex.tiTrigram.element}】 vs 用卦【${hex.yongTrigram.name}·${hex.yongTrigram.element}】→ ${hex.tiYong.relation}（${hex.tiYong.verdict}）；结局体变关系：${hex.endRelation.relation}（${hex.endRelation.verdict}）`,
      `- 命卦合参定调：${syncTag} —— ${syncSummary.replace(/\*\*/g, '')}`,
      `- 对应道家心法：${hex.ben.daoQuote}`
    ].join('\n');

    return {
      syncTag,
      syncSummary,
      promptBlock
    };
  }

  function restoreHexagram(upperId, lowerId, movingLine, question) {
    const u = Math.max(1, Math.min(8, Number(upperId) || 1));
    const l = Math.max(1, Math.min(8, Number(lowerId) || 1));
    const mv = Math.max(1, Math.min(6, Number(movingLine) || 1));
    const ben = getHexMeta(u, l);
    const huLower = findTrigramByLines([ben.lines[1], ben.lines[2], ben.lines[3]]);
    const huUpper = findTrigramByLines([ben.lines[2], ben.lines[3], ben.lines[4]]);
    const hu = getHexMeta(huUpper.id, huLower.id);
    const changedLines = [...ben.lines];
    changedLines[mv - 1] = changedLines[mv - 1] === 1 ? 0 : 1;
    const bianLower = findTrigramByLines(changedLines.slice(0, 3));
    const bianUpper = findTrigramByLines(changedLines.slice(3, 6));
    const bian = getHexMeta(bianUpper.id, bianLower.id);
    const isUpperMoving = mv >= 4;
    const tiTrigram = isUpperMoving ? ben.lower : ben.upper;
    const yongTrigram = isUpperMoving ? ben.upper : ben.lower;
    const tiYong = evalTiYong(tiTrigram.element, yongTrigram.element);
    const bianYong = isUpperMoving ? bian.upper : bian.lower;
    const endRelation = evalTiYong(tiTrigram.element, bianYong.element);
    const lineNames = ['初爻（起步阶段）', '二爻（渐露头角）', '三爻（磨合转折）', '四爻（关键跃迁）', '五爻（核心拍板）', '上爻（尾声定局）'];
    return {
      castTime: '',
      methodLabel: '来自好友分享的易经卦象',
      question: (question || '').trim(),
      movingLine: mv,
      movingLineName: lineNames[mv - 1],
      ben,
      hu,
      bian,
      tiTrigram,
      yongTrigram,
      tiYong,
      endRelation
    };
  }

  return {
    TRIGRAMS,
    HEX_DB,
    castHexagram,
    restoreHexagram,
    combineWithBazi
  };
});
