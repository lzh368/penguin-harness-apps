/** The in-app product specification — twelve sections, shown on the 规范 page. */
export const SPEC_HTML = {
  ia: `
    <h1>信息架构与页面清单</h1>
    <p>墨析工作台把「开题 → 文献 → 设计 → 分析 → 成图 → 成文」串成一条可回退的工作流。左侧是项目与模块导航，中间是内容层，右侧（仅图表工作室）是固定浮动的磨砂配置面板。</p>
    <h3>导航结构</h3>
    <pre>项目
├─ 概览 Dashboard           项目健康度、闭环进度、最近活动
├─ 数据集 Data              导入、字段映射、去重、抽样、标签
├─ 文本分析 Analysis        分词、停用词、词频、TF-IDF、共现、主题、情感
├─ 图表工作室 Studio       类型、字段拖拽、样式、导出、模板、快照
├─ 内容分析 Coding         编码本、双人编码、信度、争议协商
├─ 传播网络 Network        共现/合作/账号网络、中心度、社区、路径
├─ 问卷与实验 Survey       描述统计、信度、t/ANOVA/卡方/回归
├─ 质性资料 Qualitative    三级编码、备忘录、典型引语
├─ 报告 Report             三线表、图表、方法/结果/局限、GB/T 7714
└─ 设计规范 Spec           本文件：规格、Token、可复现规则</pre>
    <h3>面板层级</h3>
    <table>
      <thead><tr><th>层</th><th>成员</th><th>材质</th><th>层级规则</th></tr></thead>
      <tbody>
        <tr><td>L0 背景</td><td>页面渐变、极弱纹理</td><td>#F5F5F7 → #FAFAFC</td><td>为磨砂提供可模糊内容</td></tr>
        <tr><td>L1 控制层</td><td>顶部胶囊导航、左侧栏、右侧配置面板、弹窗、命令面板</td><td>blur(18px) saturate(1.4) + 半透明</td><td>只用于控制，不用来承载正文</td></tr>
        <tr><td>L2 内容层</td><td>文献列表、图表容器、编码表、报告纸</td><td>rgba(255,255,255,.72) 近不透明</td><td>保证长时阅读；不做玻璃叠玻璃</td></tr>
        <tr><td>L3 强调</td><td>选中态、焦点环、信度通过、显著性</td><td>#2F5D8A / #B7791F</td><td>少量、可解释、非装饰</td></tr>
      </tbody>
    </table>
    <h3>交互骨架</h3>
    <ul>
      <li>主导航为列表型侧栏，选中态 = 极浅主色底 + 左侧 3px 强调线。</li>
      <li>所有列表都有搜索、筛选、空/加载/失败状态；长列表在容器内滚动，不撑高页面。</li>
      <li>编辑型操作（导入、字段映射、保存主题、导出）走原生 <code>&lt;dialog&gt;</code>，Esc/遮罩可关闭，焦点返回触发点。</li>
      <li>图表工作室采用三栏：类型栏 · 画布与数据表 · 右侧样式面板（320–360px，字段区字号 ≥15px）。</li>
    </ul>
  `,

  mvp: `
    <h1>MVP 迭代计划</h1>
    <p>先闭环，再扩图，最后接外部数据。每一轮都能独立交付可用结果，避免「功能很多但一步也走不通」。</p>
    <table>
      <thead><tr><th>轮次</th><th>目标</th><th>交付</th><th>验收</th></tr></thead>
      <tbody>
        <tr><td>M0 骨架（已完成）</td><td>工作台装入应用中心</td><td>玻璃导航、侧栏、页面路由、本地持久化</td><td>新会话打开标签页即可用，刷新不丢数据</td></tr>
        <tr><td>M1 导入闭环（已完成）</td><td>知网 RefWorks / CSV / XLSX / RIS / BibTeX / PDF / 粘贴</td><td>字段映射、去重、抽样说明、标签</td><td>导入 100 条文献，字段正确率与去重结果可核对</td></tr>
        <tr><td>M2 分析闭环（已完成）</td><td>分词 → 词频/TF-IDF → 共现 → LDA → 情感</td><td>中文分词、停用词、自定义词典、同义词</td><td>结果可解释、参数可复现、空值有提示</td></tr>
        <tr><td>M3 图表与报告（已完成）</td><td>可编辑图表 → 三线表 → 报告导出</td><td>主题、样式、模板、快照、SVG/PNG/HTML/Word/PDF</td><td>换类型保留字段映射；导出含图注与数据来源</td></tr>
        <tr><td>M4 方法与信度（已完成）</td><td>编码本、双人编码、α/Holsti</td><td>争议协商、编码日志</td><td>α 计算与手工核对一致；争议样本可追溯</td></tr>
        <tr><td>M6 增强（待接入）</td><td>BERTopic / HanLP / Word2Vec 外部服务；知网授权接口；PPTX 原生导出</td><td>可选本地 Python 服务说明</td><td>未授权数据不进入系统；接口失败可回退</td></tr>
      </tbody>
    </table>
    <h3>取舍原则</h3>
    <ul>
      <li><strong>先真实、后炫技：</strong>每个数字都能追溯到记录与参数；图表不会替用户编造趋势。</li>
      <li><strong>先本地、后云端：</strong>访谈与问卷默认不出本机；AI 只做整理与表述，不做信度判断。</li>
      <li><strong>先可复现、后自由：</strong>任何样式都能存为 JSON；导出时绑定数据版本与参数快照。</li>
    </ul>
  `,

  data: `
    <h1>数据模型与字段识别</h1>
    <h3>核心实体</h3>
    <pre>Project   项目       id, name, desc, color, createdAt
Dataset   数据集     id, projectId, name, kind(literature|platform|survey|qualitative),
                      records[], source, batch{source,fileName,importedAt}, note
Record    记录       id, title, authors[], institutions[], journal, year, keywords[],
                      abstract, references, doi, volume, issue, pages,
                      source, account, publishedAt, likes, comments, reposts,
                      text, category, region, tags[], demo
Codebook  编码本     categories[{id,name,color,desc}], units, version, note
Coding    编码       [recordId] → {coderA:[catId], coderB:[catId], note, at}
Chart     图表       id, type, datasetId, mapping{x,y,group,size,label},
                      filter{field,value}, options{aggregate,topN,sort,...},
                      style{...}, themeId, locked, version, snapshots[]
Theme     主题       id, name, colors[], background, text, grid, font, custom
Report    报告       id, title, author, sections[], chartIds[], refIds[], params
</pre>
    <p>记录是唯一的事实来源。词频、共现、主题、网络都是基于记录即时计算出的派生视图，不单独持久化，避免「两份数据说不清哪份对」。</p>
    <h3>自动识别与列保留</h3>
    <p>Excel / CSV 导入时先读取表头与每列取值，判定数值、时间、分类、长文本，再识别数据集类型（文献、问卷、平台文本、访谈、通用表格）。通用表格与问卷不做强制字段映射，原始列全部保留，图表直接按列名选字段。</p>
    <p>RefWorks / EndNote / RIS / BibTeX 等文献导出文件才按下表映射到统一记录结构。</p>
    <h3>文献导出字段映射（可选）</h3>
    <table>
      <thead><tr><th>知网 / RefWorks</th><th>EndNote</th><th>RIS</th><th>墨析字段</th><th>说明</th></tr></thead>
      <tbody>
        <tr><td>T1</td><td>%T</td><td>TI</td><td>title</td><td>必填；缺失时取正文首行</td></tr>
        <tr><td>A1 / A2</td><td>%A / %E</td><td>AU</td><td>authors[]</td><td>按 ; ， , 拆分；GB/T 7714 三位以上加「等」</td></tr>
        <tr><td>AD</td><td>%+</td><td>AD</td><td>institutions[]</td><td>机构合作网络的数据来源</td></tr>
        <tr><td>JF / JO / T2</td><td>%J</td><td>JO / T2</td><td>journal</td><td>来源分布</td></tr>
        <tr><td>YR</td><td>%D</td><td>PY</td><td>year</td><td>统一为四位年份；无年份进入「待补全」筛选</td></tr>
        <tr><td>K1</td><td>%K</td><td>KW</td><td>keywords[]</td><td>共现、词云、突现词的首选字段</td></tr>
        <tr><td>AB / N2</td><td>%X</td><td>AB</td><td>abstract</td><td>主题建模的主要语料</td></tr>
        <tr><td>LK</td><td>%Z</td><td>—</td><td>references</td><td>引文网络预留；不自动抓取全文</td></tr>
        <tr><td>DO</td><td>%R</td><td>DO</td><td>doi</td><td>去重的一级依据</td></tr>
        <tr><td>VO / IS / SP</td><td>%V / %N / %P</td><td>VL / IS / SP</td><td>volume/issue/pages</td><td>GB/T 7714 著录需要</td></tr>
        <tr><td>—</td><td>—</td><td>—</td><td>source / account / publishedAt</td><td>平台文本字段，由 Excel/CSV 映射</td></tr>
        <tr><td>—</td><td>—</td><td>—</td><td>likes/comments/reposts</td><td>数值型，用于传播效果与气泡大小</td></tr>
      </tbody>
    </table>
    <h3>去重与抽样</h3>
    <ul>
      <li>去重主键：DOI 完全相同，或规范化标题（去标点、转简体）相似度 &gt; .94；保留字段最完整的一条，并记录 <code>mergedFrom</code>。</li>
      <li>抽样支持简单随机、系统、分层；种子与 k 值写入抽样说明，保证可复现。</li>
      <li>工作台不内置任何示例论文或虚构数据；导入什么，就分析什么。</li>
    </ul>
  `,

  flow: `
    <h1>新传研究流程向导</h1>
    <p>向导不是替用户决定方法，而是把「研究问题—方法—证据—写作」的对应关系摆出来，并提示每个环节必须交代的参数与限制。</p>
    <h3>六类研究设计</h3>
    <table>
      <thead><tr><th>研究问题</th><th>方法组合</th><th>关键产出</th><th>必须交代</th></tr></thead>
      <tbody>
        <tr><td>媒体如何建构议题？</td><td>框架分析：样本 + 类目 + 双人编码 + 分布 + 时间演化</td><td>框架矩阵、时间趋势、典型案例</td><td>抽样框、类目定义、α、反例</td></tr>
        <tr><td>媒体议程是否影响公众议程？</td><td>议程设置：显著性指标 + 时间序列 + 互相关/滞后</td><td>双轴时间线、滞后相关</td><td>时间粒度、指标效度、控制变量</td></tr>
        <tr><td>信息如何在账号间流动？</td><td>传播网络：节点/边 + 中心度 + 社区 + 路径</td><td>网络图、中心度排序、时间线</td><td>删边阈值、机器人处理、截断偏差</td></tr>
        <tr><td>内容呈现什么特征？</td><td>内容分析：抽样 + 编码本 + 信度 + 交叉表/卡方</td><td>编码分布、交叉热力图、三线表</td><td>样本量、信度、期望频数</td></tr>
        <tr><td>受访者如何理解经验？</td><td>访谈：知情同意 + 匿名化 + 三级编码 + 主题表</td><td>主题树、典型引语</td><td>饱和判断、研究者位置、成员核验</td></tr>
        <tr><td>变量间关系如何？</td><td>问卷/实验：量表信度 + 差异检验 + 回归</td><td>Likert、误差线、森林图、三线表</td><td>量表来源、样本量/检验力、效应量</td></tr>
      </tbody>
    </table>
    <h3>向导的交互</h3>
    <ol>
      <li>选择研究问题类型（可多选，系统提示方法组合的兼容性）。</li>
      <li>填写样本与材料信息：总体、抽样方法、样本量、时间窗、数据来源。</li>
      <li>生成流程清单：每一步给出「做什么、为什么、需要报告什么」。</li>
      <li>一键把对应图表加入工作室、把方法段落写入报告草稿。</li>
      <li>完成度检查：未完成信度、未说明抽样、图表无来源时以金色提示，不阻断。</li>
    </ol>
    <p class="mono tiny">所有模板中的样本量与信度阈值为学科常见建议，不构成绝对标准；最终以研究问题、材料与期刊要求为准。</p>
  `,

  charts: `
    <h1>图表类型矩阵与适用场景</h1>
    <p>图表按「数据形状」而不是「好看程度」选择。工作室提供 50+ 类型，但默认只推荐与研究设计匹配的少数几种。</p>
    <table>
      <thead><tr><th>数据形状</th><th>图表</th><th>适用场景</th><th>避免</th></tr></thead>
      <tbody>
        <tr><td>单类别 × 数量</td><td>条形、横向条形、矩形树图、饼/环</td><td>期刊分布、编码类别、来源占比</td><td>类别多时用饼图</td></tr>
        <tr><td>类别 × 分组</td><td>分组条形、堆叠、百分比堆叠、Likert</td><td>不同媒体/年份的框架差异、量表分布</td><td>堆叠段过多（&gt;6）</td></tr>
        <tr><td>时间序列</td><td>折线、面积、主题河流、日历热力</td><td>年度趋势、议题演化、发布节奏</td><td>用折线连接无序类别</td></tr>
        <tr><td>两变量关系</td><td>散点、气泡、相关矩阵、平行坐标</td><td>互动量与文本长度、变量相关、样本画像</td><td>把相关写成因果</td></tr>
        <tr><td>分布</td><td>箱线、小提琴、蜂群、山脊</td><td>不同来源的文本长度/情感分布</td><td>样本量过小时小提琴</td></tr>
        <tr><td>矩阵/网络</td><td>热力图、共现网络、和弦、桑基</td><td>关键词共现、账号流动、类别迁移</td><td>节点 &gt;200 仍强行标注</td></tr>
        <tr><td>层级/构成</td><td>旭日、树图、漏斗、瀑布</td><td>类别—关键词层级、转化、贡献分解</td><td>层级超过 3 层</td></tr>
        <tr><td>推断统计</td><td>误差线、显著性标注、森林图</td><td>组均值差异、回归系数与置信区间</td><td>只画均值不画不确定性</td></tr>
      </tbody>
    </table>
    <h3>科研图表默认规范</h3>
    <ul>
      <li>白底或透明底；浅灰网格 #E5E7EB；无粗边框；轴标签 ≥14px（导出时检查）。</li>
      <li>色板低饱和、色盲友好；连续映射使用均匀感知色板，禁止 jet 彩虹。</li>
      <li>图例不遮挡数据；类别多时改用直接标注或小多图。</li>
      <li>图注包含：图号、标题、样本量、数据来源、方法参数、编码信度（如适用）。</li>
    </ul>
  `,

  tokens: `
    <h1>视觉规范与 Design Token</h1>
    <p>苹果风 Liquid Glass 服务于科研工具：干净、克制、有层次、字大、留白足。磨砂只给控制层，内容卡片保持可读。</p>
    <h3>颜色</h3>
    <div class="swatch-grid">
      <div class="swatch-card"><div class="c" style="background:#F5F5F7"></div><div class="l">bg #F5F5F7</div></div>
      <div class="swatch-card"><div class="c" style="background:#1D1D1F"></div><div class="l">ink #1D1D1F</div></div>
      <div class="swatch-card"><div class="c" style="background:#6E6E73"></div><div class="l">muted #6E6E73</div></div>
      <div class="swatch-card"><div class="c" style="background:#2F5D8A"></div><div class="l">accent #2F5D8A</div></div>
      <div class="swatch-card"><div class="c" style="background:#B7791F"></div><div class="l">gold #B7791F</div></div>
      <div class="swatch-card"><div class="c" style="background:rgba(255,255,255,.62);border:1px solid rgba(0,0,0,.08)"></div><div class="l">glass .62</div></div>
    </div>
    <h3>阶梯</h3>
    <table>
      <thead><tr><th>类别</th><th>Token</th><th>值</th></tr></thead>
      <tbody>
        <tr><td>圆角</td><td>--r-xl / lg / md / pill</td><td>20 / 16 / 12 / 999 px</td></tr>
        <tr><td>字号（大）</td><td>--fs-title / h2 / base / sm / xs</td><td>32 / 23 / 17 / 15 / 13.5 px</td></tr>
        <tr><td>行高</td><td>--lh</td><td>1.7</td></tr>
        <tr><td>间距</td><td>4 / 8 / 12 / 16 / 20 / 24 / 32 px</td><td>卡片间距 20–24；页边 28–32</td></tr>
        <tr><td>阴影</td><td>card / panel / pop</td><td>0 1px 2px + 0 8px 24px；面板 0 14px 40px</td></tr>
        <tr><td>按钮</td><td>height</td><td>≥ 44px（小号 36px 仅次要操作）</td></tr>
      </tbody>
    </table>
    <h3>玻璃面板配方</h3>
    <pre>.glass {
  background: rgba(255, 255, 255, 0.62);
  border: 1px solid rgba(255, 255, 255, 0.55);
  -webkit-backdrop-filter: blur(18px) saturate(1.4);
  backdrop-filter: blur(18px) saturate(1.4);
  box-shadow: 0 1px 3px rgba(0,0,0,.05),
              0 14px 40px rgba(0,0,0,.06);
}
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .glass { background: #FAFAFC; } /* 不透明降级 */
}
[data-theme="dark"] .glass {
  background: rgba(28,28,30,.68);
  border-color: rgba(255,255,255,.08);
}</pre>
    <p>四要素缺一不可：底层非纯色（有可模糊内容）、背景模糊、半透明底色、1px 亮边 + 双层柔和阴影。禁止硬边深阴影与玻璃叠玻璃。</p>
    <h3>深色模式</h3>
    <p>背景 #0B0B0D，内容卡片 rgba(28,28,30,.78)，玻璃 rgba(28,28,30,.68)，文字 #F5F5F7，次要 #A1A1A6；图表同步切换为低亮背景、浅色文字、降饱和色。</p>
  `,

  editor: `
    <h1>图表编辑器交互规范</h1>
    <h3>字段通道</h3>
    <ul>
      <li><strong>X</strong> 类别/时间；<strong>Y</strong> 指标（数量或数值字段）；<strong>分组</strong> 系列/颜色；<strong>大小</strong> 气泡；<strong>标签</strong> 文本；<strong>筛选</strong> 单值过滤。</li>
      <li>字段可从数据字段池拖入，也可点击后从下拉选择（键盘可达）；拖入显示高亮，移出即清除。</li>
      <li>切换图表类型时保留字段映射；若新类型不支持某通道（如饼图不支持分组），在画布下方明确提示「已保留 X/Y，暂未使用分组」。</li>
    </ul>
    <h3>数据与图联动</h3>
    <ul>
      <li>下方数据表可直接改单元格；失焦即重算聚合与图表，不刷新整页。</li>
      <li>点击图元（柱/点/扇区）写入筛选 chip，表格同步过滤；再次点击或点「清除筛选」恢复。</li>
      <li>所有聚合参数（count/sum/mean、排序、TopN）显示在图表下方，便于写方法说明。</li>
    </ul>
    <h3>编辑历史</h3>
    <ul>
      <li>样式与映射变更进入 30 步撤销栈，Ctrl/⌘+Z 撤销，Shift+Ctrl/⌘+Z 重做。</li>
      <li>「复制图表」生成独立副本；「保存为模板」只存样式与映射；「批量套用」把当前样式应用到同类型图表。</li>
      <li>「样式锁定」阻止样式面板修改，但不禁用数据刷新与导出。</li>
      <li>每次导出写入快照：数据版本、样式版本、参数、时间；「一键复现」恢复快照。</li>
    </ul>
    <h3>导出</h3>
    <ul>
      <li>SVG（矢量）、PNG（3× 画布 ≈ 300dpi）、交互 HTML（图 + 数据表 + 悬停提示）、打印 PDF。</li>
      <li>导出前检查：字号 &lt;12px、对比度 &lt;2.6:1、颜色 &gt;8 种、分组过多、饼图类别过多、渐变黑白打印风险。提示但不强制阻止。</li>
      <li>导出内容自动附加图注、样本量、数据来源与方法参数；参数随图表快照保存。</li>
    </ul>
    <h3>可复现参数示例</h3>
    <pre>{"chart":"ch_net","type":"network","dataVersion":"ds_lit_demo@rev12",
 "params":{"networkKind":"keyword","limit":26,"minPair":1,"layout":"force-260"},
 "style":{"theme":"journal-blue","fontSize":14,"legend":"right"},
 "exportedAt":"2026-12-02T06:40:00Z"}</pre>
  `,

  "style-schema": `
    <h1>样式自由定义数据结构</h1>
    <p>样式分四层：全局（字体/字号/背景/间距）、图表（标题/坐标轴/图例/标注）、系列（颜色/线宽/点大小/透明度）、导出（尺寸/边距/字体嵌入/图注）。</p>
    <h3>可自定义的样式字段</h3>
    <pre>fontFamily: chart | hei | serif | kai | mono   // 图表字体
fontSize: 16          // 整体字号：等比缩放图内所有文字
titleSize: 20   subtitleSize: 14   legendSize: 12
tickSize: 13    labelSize: 12      // 刻度、数值标签字号
titleWeight: 600  titleColor  textColor  mutedColor  labelColor
gridColor  axisColor  bg: theme | custom | transparent  bgColor
palette: ["#4C4A66", "..."]        // 逐系列颜色，最多 12 色
labelDecimals / labelPrefix / labelSuffix   // 数值标签格式</pre>
    <p>所有改动即时重绘并可撤销；「恢复主题配色 / 色板」只影响当前图表。想复用到别的图，可在主题页勾选「应用到全部图表」，或把当前样式存为模板。</p>
    <h3>主题 JSON Schema（节选）</h3>
    <pre>{
  "$schema": "inklens/theme@1",
  "id": "journal-blue",
  "name": "期刊灰蓝",
  "colors": ["#2F5D8A", "#7A9E9F", "#B8C4A9", "#D9C7A3", "#C7A6A0", "#9A8FB3"],
  "background": "#FFFFFF",
  "text": "#33383D",
  "grid": "#E5E7EB",
  "font": "-apple-system, 'PingFang SC', sans-serif",
  "fontSize": 14,
  "legend": { "position": "right", "gap": 18 },
  "axes": { "line": "#9AA0A6", "tickSize": 11, "gridStyle": "solid" },
  "caption": { "size": 12, "color": "#6E6E73" }
}</pre>
    <h3>图表样式快照</h3>
    <pre>{
  "chartId": "ch_year",
  "dataVersion": 12,
  "styleVersion": 4,
  "style": { "...": "DEFAULT_STYLE 的完整副本" },
  "mapping": { "x": "year", "y": "__count__" },
  "options": { "aggregate": "count", "topN": 0 },
  "themeId": "journal-blue",
  "savedAt": "2026-12-02T06:40:00Z",
  "note": "投稿版：字号 16，图例顶部"
}</pre>
    <h3>批量应用规则</h3>
    <ol>
      <li>只应用到同类型或兼容类型；不覆盖锁定图表。</li>
      <li>保留每张图的数据映射与筛选，只替换 <code>style</code> 与 <code>themeId</code>。</li>
      <li>应用前显示影响清单（图表名、类型、是否锁定），可取消。</li>
      <li>写入撤销记录；被替换的样式同时进入该图快照，可回退。</li>
    </ol>
    <h3>主题导入/导出</h3>
    <ul>
      <li>JSON：完整主题 + 字体 + 布局；可直接给同课题组。</li>
      <li>CSS 变量：<code>--chart-series-1</code> … <code>--chart-bg</code>，便于网页与报告统一。</li>
      <li>导入时校验颜色格式与必需字段；非法值回退到当前主题并提示。</li>
    </ul>
  `,

  echarts: `
    <h1>科研主题配置示例</h1>
    <p>工作台内置 14 套科研配色：期刊灰蓝、莫兰迪、色盲友好、深色答辩，以及大康科研配色合集 05 的 10 组（041–050，每组 8 色）。以下以期刊灰蓝为例；其余色板只是 <code>color</code> 数组不同，可直接替换。</p>
    <pre>import * as echarts from "echarts";

const journalBlue = {
  color: ["#2F5D8A","#7A9E9F","#B8C4A9","#D9C7A3","#C7A6A0","#9A8FB3","#A9B7C6"],
  backgroundColor: "#FFFFFF",
  textStyle: { fontFamily: "-apple-system, 'PingFang SC', sans-serif", color: "#33383D" },
  title: { textStyle: { color: "#1D1D1F", fontSize: 18, fontWeight: 600 } },
  categoryAxis: { axisLine: { lineStyle: { color: "#9AA0A6" } },
    axisTick: { show: false }, splitLine: { show: false },
    axisLabel: { color: "#6E6E73", fontSize: 12 } },
  valueAxis: { axisLine: { show: false }, axisTick: { show: false },
    splitLine: { lineStyle: { color: "#E5E7EB" } },
    axisLabel: { color: "#6E6E73", fontSize: 12 } },
  legend: { textStyle: { color: "#6E6E73", fontSize: 12 } }
};

const morandi = { ...journalBlue,
  color: ["#6F7880","#9EA7B0","#C7CED2","#8E9AA6","#B7B0A5","#C9BEB0","#A7B3AE"],
  backgroundColor: "#FFFFFF" };

const accessible = { ...journalBlue,
  color: ["#0072B2","#E69F00","#009E73","#CC79A7","#56B4E9","#D55E00","#8C8C8C"],
  backgroundColor: "#FFFFFF" };

const darkDefense = { ...journalBlue,
  color: ["#8FB3D9","#A8C7C2","#C9D3B8","#E2D3B4","#D9BFBC","#BDB2D6","#C7D2E0"],
  backgroundColor: "#14161A",
  textStyle: { color: "#EAEFF5" },
  title: { textStyle: { color: "#F5F7FA" } },
  categoryAxis: { ...journalBlue.categoryAxis, axisLabel: { color: "#A7B0B9" } },
  valueAxis: { ...journalBlue.valueAxis,
    splitLine: { lineStyle: { color: "#2A2F36" } },
    axisLabel: { color: "#A7B0B9" } },
  legend: { textStyle: { color: "#A7B0B9" } } };

echarts.registerTheme("journal-blue", journalBlue);
echarts.registerTheme("morandi", morandi);
echarts.registerTheme("accessible", accessible);
echarts.registerTheme("dark-defense", darkDefense);</pre>
    <h3>配色约束</h3>
    <ul>
      <li>单图颜色 ≤ 8；超过时合并小类或改用位置编码。</li>
      <li>不以红绿作为唯一对立编码；色盲友好主题以蓝橙为主。</li>
      <li>连续映射使用感知均匀色板（蓝灰 → 浅金），避免彩虹与高饱和渐变。</li>
      <li>深色答辩主题只用于投影，不用于论文正文。</li>
    </ul>
  `,

  ethics: `
    <h1>编码信度与伦理合规</h1>
    <h3>双人编码流程</h3>
    <ol>
      <li>编码本预试 20–30 条，修订操作性定义，保留版本号。</li>
      <li>编码员 A/B 独立编码至少 10%–20% 样本（或 ≥50 条），互不可见。</li>
      <li>系统计算 Krippendorff's α（名义/有序）与 Holsti 一致率；α ≥ .80 为可接受，.67–.80 仅探索性。</li>
      <li>争议样本逐条协商，修改理由与时间写入编码日志；修改后重算信度。</li>
      <li>报告：样本量、α、争议数、协商规则、编码本版本。</li>
    </ol>
    <pre>α = 1 − D_o / D_e
D_o = 观测到的编码对差异 / 总编码对数
D_e = 随机情况下期望的差异
Holsti = 2 × 一致数 / (编码员A编码数 + 编码员B编码数)</pre>
    <h3>合规与伦理清单</h3>
    <table>
      <thead><tr><th>事项</th><th>系统做法</th><th>用户责任</th></tr></thead>
      <tbody>
        <tr><td>文献来源</td><td>只读取用户合法导出的文件；不爬知网、不绕过权限</td><td>保存导出批次与检索式</td></tr>
        <tr><td>平台文本</td><td>只处理用户提供或公开合规获取的数据；不提供登录绕过</td><td>遵守平台条款与当地法律</td></tr>
        <tr><td>个人信息</td><td>访谈/问卷默认本地处理；提供匿名化与去标识提示</td><td>取得知情同意，最小化收集</td></tr>
        <tr><td>AI 生成</td><td>只基于已导入记录与计算结果；标注来源段落/编码</td><td>核对引文，不把生成内容当作研究发现</td></tr>
        <tr><td>可复现</td><td>保存数据版本、样式版本、参数与导出时间</td><td>随论文提交编码本与抽样说明</td></tr>
      </tbody>
    </table>
    <h3>匿名化规则</h3>
    <ul>
      <li>姓名 → 「受访者A/B/C」；机构 → 「某省级媒体」；地点 → 保留层级（如「华东某市」）。</li>
      <li>引语保留语气与停顿标记，但删除可反向识别的时间、岗位与事件细节。</li>
      <li>原始转录稿与匿名稿分开保存；报告只引用匿名稿。</li>
    </ul>
    <p class="mono tiny">信度不是「算出来就通过」：α 低时先检查类目定义与编码员培训，而不是反复调整样本直到达标。</p>
  `,

  profiling: `
    <h1>数据识别与图表推荐</h1>
    <p>工作台不内置任何论文、期刊或示例数据。所有推荐只来自你导入的 Excel / CSV 列。</p>
    <h3>识别顺序</h3>
    <ol>
      <li>读取表头与每列取值，判定数值、时间、分类、长文本四类。</li>
      <li>识别数据集类型：文献列表（标题 + 期刊/年份/关键词）、问卷（≥2 个 1–5 量表题项）、平台文本（来源/账号/转发等）、访谈转录、通用表格。</li>
      <li>文献走年度趋势 / 来源分布 / 关键词网络；问卷走 Likert / 相关矩阵 / 分组均值；通用表格走分类排序 / 时间趋势 / 散点 / 箱线 / 三线表。</li>
      <li>每条建议带推荐理由、图表类型与字段映射；点击即生成可编辑图表，无需手工配字段。</li>
    </ol>
    <h3>推荐规则示例</h3>
    <table>
      <thead><tr><th>数据特征</th><th>推荐图表</th><th>统计</th></tr></thead>
      <tbody>
        <tr><td>时间列 + 数值列</td><td>折线 / 面积 / 日历热力</td><td>按时间聚合</td></tr>
        <tr><td>分类列 + 数值列</td><td>横向条形 / 箱线 / 分组均值</td><td>均值、中位数、置信区间</td></tr>
        <tr><td>≥2 个 1–5 题项</td><td>Likert 堆叠、相关矩阵</td><td>Cronbach's α、题项相关</td></tr>
        <tr><td>仅分类列</td><td>条形 / 饼图 / 三线表</td><td>频数与占比</td></tr>
      </tbody>
    </table>
    <p class="mono tiny">推荐是起点，不是结论：生成后仍可在工作室改字段、样式与统计参数。</p>
  `,

  prototype: `
    <h1>可运行原型与关键组件</h1>
    <p>当前工作台即原型：TypeScript 处理器 + 纯前端分析引擎（无外部依赖、无 CDN），所有图表为自绘 SVG，便于离线与矢量导出。</p>
    <h3>文件结构</h3>
    <pre>workbenches/inklens/
├─ package.json       应用中心开关 penguin.appCenter.show = true
├─ index.ts           /state 持久化（GET/POST），24MB 上限与写入串行化
└─ ui/
   ├─ index.html      顶部玻璃胶囊、磨砂侧栏、主区、右侧检查器
   ├─ styles.css      Token、玻璃配方、组件、深色模式、响应式、打印
   ├─ app.js          路由、状态、导入、编码、问卷、报告、导出
   ├─ chart-kit.js    比例尺、坐标轴、色板、字段与数据整形
   ├─ charts.js       基础图表 + 调度器 + 科研规范检查
   ├─ charts-adv.js   词云、网络、和弦、桑基、树图、地图、预测…
   ├─ analysis.js     中文分词、TF-IDF、LDA、突现词、情感、聚类
   ├─ stats.js        χ²、t、ANOVA、相关、回归、α、Krippendorff
   ├─ importers.js    RefWorks/EndNote/RIS/BibTeX/CSV/XLSX/PDF
   ├─ data.js         主题色板、默认样式、规范索引
   ├─ blank.js        空白初始项目（无预置数据）
   ├─ recommend.js    列类型识别、分析推荐、智能映射
   └─ spec.js         本规范
</pre>
    <h3>关键组件</h3>
    <table>
      <thead><tr><th>组件</th><th>实现要点</th><th>可访问性</th></tr></thead>
      <tbody>
        <tr><td>玻璃导航栏</td><td>sticky 胶囊 + blur/saturate + 双层阴影；滚动后加深阴影</td><td>语义 header，品牌链接</td></tr>
        <tr><td>磨砂侧栏</td><td>项目切换、导航、选中态左线；空间不足折叠为图标</td><td>nav + aria-current</td></tr>
        <tr><td>可编辑图表卡片</td><td>SVG 画布 + 字段通道 + 数据表双向联动</td><td>字段可选下拉，图元可聚焦</td></tr>
        <tr><td>主题切换</td><td>14 套科研主题 + 逐项自定义字号、颜色、色板；CSS 变量与 SVG 同步</td><td>按钮 aria-pressed</td></tr>
        <tr><td>字号切换</td><td>小/中/大三档写根节点 data-fontsize，默认大</td><td>标题属性说明当前档位</td></tr>
        <tr><td>样式面板</td><td>颜色/字体/布局/坐标轴/标注/导出分组折叠</td><td>label 关联控件；开关 role=switch</td></tr>
        <tr><td>导入映射</td><td>自动识别中文表头，逐列选择目标字段，预览前 3 行</td><td>原生 select，Esc 关闭</td></tr>
        <tr><td>报告纸</td><td>三线表 + 图注 + GB/T 7714 + 来源</td><td>打印样式只留正文</td></tr>
      </tbody>
    </table>
    <h3>已知边界</h3>
    <ul>
      <li>BERTopic、HanLP、gensim 等 Python 依赖未内置；主题建模采用本地 LDA，聚类采用 TF-IDF + 层次聚类/PCA。</li>
      <li>PDF 仅支持可复制文本的 PDF；扫描件与 CID 字体需先 OCR。</li>
      <li>PPT 导出为 HTML 放映版（可全屏演示）；原生 .pptx 待后续版本。</li>
    </ul>
  `,
};
