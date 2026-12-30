/* ==========================================================================
   xc-archive.js — 4.4 设备详情和档案 / 4.6 更换维修与设备画像 / 诊断报告
   ========================================================================== */
(function (w) {
  'use strict';
  var D = w.DB, A = w.APP, U = w.UI, $ = w.$, $$ = w.$$, H = w.h;
  var F = w.FLOW = w.FLOW || {};
  function reg(a, f) { A.set(a, f); }
  function opts(arr, v, ph) { return '<option value="">' + H(ph || '请选择') + '</option>' + arr.map(function (x) { return '<option' + (v === x ? ' selected' : '') + '>' + H(x) + '</option>'; }).join(''); }
  var TABS = [
    { k: '设备信息', sub: ['设备信息'] },
    { k: '更换与维修记录', sub: ['更换记录', '维修记录', '巡检记录', '维修 / 更换对比'] },
    { k: '设备资料', sub: ['设备资料', '零部件资料'] }
  ];
  function cur() { return D.byId(A.state.deviceId) || D.devices[0]; }
  function sub() { return A.state.sub.detailSub || {}; }
  function setSub(tab, v) { A.state.sub.detailSub = A.state.sub.detailSub || {}; A.state.sub.detailSub[tab] = v; }

  /* ---------------- 各页签内容 ---------------- */
  /* v3.0 设备信息整合视图：先 2-3 个运行统计图表 → 设备信息 → 设备参数（默认收起、可分页） */
  function miniChart(vals, color) {
    var pts = vals.map(function (v, i) { return (4 + i * (232 / Math.max(1, vals.length - 1))).toFixed(1) + ',' + (44 - Math.min(40, v * 4)).toFixed(1); }).join(' ');
    return '<svg class="xc-spark" viewBox="0 0 240 48" preserveAspectRatio="none"><line x1="0" y1="44" x2="240" y2="44" stroke="var(--xc-border)"/>' +
      '<polyline points="' + pts + '" fill="none" stroke="' + (color || 'var(--xc-primary)') + '" stroke-width="2" stroke-linejoin="round"/></svg>';
  }
  function archiveInfo(d) {
    var s = A.state.sub;
    var recs = D.records.filter(function (r) { return r.deviceId === d.id; });
    var reps = D.replaces.filter(function (r) { return r.deviceId === d.id; });
    var mrs = D.repairs.filter(function (r) { return r.deviceId === d.id; });
    var diagN = D.diagReports.filter(function (r) { return r.devices.some(function (x) { return x.deviceId === d.id; }); }).length;
    /* 运行统计图表：数据来自真实巡检 / 维修 / 更换 / 告警记录，按月聚合，不为图表而图表 */
    function monthKey(t) { return String(t || '').slice(0, 7); }
    var months = [];
    for (var mi = 5; mi >= 0; mi--) { var x = new Date(D.TODAY + 'T00:00:00'); x.setMonth(x.getMonth() - mi); months.push(x.toISOString().slice(0, 7)); }
    var series = [
      { t: '近 6 个月巡检记录', u: '条', c: 'var(--xc-primary)', v: months.map(function (m) { return recs.filter(function (r) { return monthKey(r.time) === m; }).length; }) },
      { t: '近 6 个月维修 / 更换', u: '次', c: 'var(--xc-warning)', v: months.map(function (m) { return mrs.filter(function (r) { return monthKey(r.reportTime) === m; }).length + reps.filter(function (r) { return monthKey(r.time) === m; }).length; }) },
      { t: '近 6 个月诊断报告', u: '份', c: 'var(--xc-success)', v: months.map(function (m) { return D.diagReports.filter(function (r) { return monthKey(r.freezeTime) === m && r.devices.some(function (y) { return y.deviceId === d.id; }); }).length; }) }
    ];
    /* 意见 10：图表下方恢复原系统展示的统计信息（不另造口径） */
    var stats = [['近 30 天更换', d.replaceCnt || 0], ['近 30 天维修', d.repairCnt || 0], ['巡检完成率', '82%'],
      ['近 90 天故障', 2], ['告警次数', d.alarms || 0], ['累计巡检次数', recs.length],
      ['累计诊断次数', diagN], ['维保到期', d.expire || '—']];
    /* 字段沿用既有台账字段，去掉位置配置 / 设备分类 / 经纬度 */
    var rows = [['设备名称', d.name], ['设备编号', d.code], ['维保设备类型', d.mtype], ['设施类型', d.ftype],
      ['关联项目', '云南诺盾消防展会'], ['建筑 / 楼层', d.building + ' / ' + d.floor], ['安装位置', d.loc],
      ['责任人', d.owner], ['系统分组', d.sysGroup], ['所属部门', d.dept], ['投运日期', d.runDate], ['到期时间', d.expire || '—'],
      ['规格型号', d.model], ['生产厂家', d.maker], ['品牌', d.brand],
      ['巡检维保统计周期', d.cycle || '—'], ['容量 / 单位', (d.capacity || '—') + ' ' + (d.unit || '')], ['生产日期', d.prodDate || '—'],
      ['工作状态', d.workStatus], ['告警次数', d.alarms || 0], ['更换次数', d.replaceCnt || 0], ['维修次数', d.repairCnt || 0],
      ['近一次巡检异常', d.lastAbnormal ? '异常' : '正常'], ['设备照片', d.photo ? '已归档' : '暂无'], ['创建时间', d.created || '—']];
    var b = '<div class="xc-sec-title">运行统计图表</div>' +
      '<div class="xc-v30-charts">' + series.map(function (c) {
        return '<div class="ch"><div class="t">' + c.t + '<span>单位：' + c.u + '</span></div>' + miniChart(c.v.map(function (v) { return Math.min(10, v); }), c.c) +
          '<div class="xc-rep-axis"><span>' + months[0] + '</span><span>' + months[3] + '</span><span>' + months[5] + '</span></div>' +
          '<div class="xc-muted">合计 ' + c.v.reduce(function (a, x) { return a + x; }, 0) + ' ' + c.u + ' · 当前 ' + c.v[5] + ' ' + c.u + '</div></div>';
      }).join('') + '</div>';
    b += '<div class="xc-v40-stat">' + stats.map(function (x) { return '<div class="s"><span>' + x[0] + '</span><b>' + H(x[1]) + '</b></div>'; }).join('') + '</div>';
    b += '<div class="xc-sec-title">设备信息 <span class="sp"></span><button class="xc-btn sm" data-act="detail-tab" data-v="设备资料">查看设备资料 ›</button></div>' +
      '<div class="xc-v30-kv">' + rows.map(function (r) {
        return '<div><span class="k">' + r[0] + '</span><span class="v">' + H(r[1]) + '</span></div>';
      }).join('') + '</div>';
    /* 意见 10：零部件信息要能看到列表 */
    var ps = D.parts.filter(function (p) { return p.deviceId === d.id; });
    b += '<div class="xc-v30-parts"><span class="xc-b">零部件</span><span class="xc-tag blue">' + ps.length + ' 个</span>' +
      '<span class="sp"></span><button class="xc-btn sm" data-act="goto-parts">前往零部件管理 ›</button></div>' +
      '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th>零部件名称</th><th>部件编号</th><th>部件分组</th><th>规格型号</th><th>生产厂家</th><th>所属设备</th></tr></thead><tbody>' +
      (ps.length ? ps.slice(0, 5).map(function (p) { var g = D.partGroupFlat.filter(function (x) { return x.id === p.groupId; })[0]; return '<tr><td>' + H(p.name) + '</td><td>' + H(p.code) + '</td><td>' + H(g ? g.path : '未分组') + '</td><td>' + H(p.model) + '</td><td>' + H(p.maker) + '</td><td>' + H(d.name) + '</td></tr>'; }).join('') : '<tr><td colspan="6">' + U.empty('暂无零部件') + '</td></tr>') + '</tbody></table></div>';
    var pars = d.params || [];
    var pg = s.paramPage || 1, size = s.paramSize || 5;
    pg = Math.min(pg, Math.max(1, Math.ceil(pars.length / size)));
    var shown = pars.slice((pg - 1) * size, pg * size);
    b += '<div class="xc-v30-fold" style="margin-top:12px"><button class="h" data-act="param-fold"><span class="ar">' + (s.paramOpen ? '▾' : '▸') + '</span>设备参数键值 <span class="xc-tag blue">' + pars.length + ' 项</span><span class="xc-muted">点击' + (s.paramOpen ? '收起' : '展开') + '</span></button>';
    if (s.paramOpen) {
      b += '<div class="b"><div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th>参数名称</th><th>参数值</th><th>单位</th><th>参考值上下限</th><th>来源模块</th><th>操作</th></tr></thead><tbody>' +
        (shown.length ? shown.map(function (p, i) { return '<tr><td>' + H(p.name) + '</td><td>' + H(p.value) + '</td><td>' + H(p.unit) + '</td><td>' + H(p.ref || '—') + '</td><td><span class="xc-pill blue">' + H(p.source) + '</span></td><td class="ops"><a data-act="param-del" data-i="' + ((pg - 1) * size + i) + '">移除</a></td></tr>'; }).join('') : '<tr><td colspan="6">' + U.empty('暂无参数项') + '</td></tr>') +
        paramDraftRow(s) + '</tbody></table></div>' +
        paramAddBtn() + U.pager(pars.length, pg, size, 'param-pg') + '</div>';
    }
    b += '</div>';
    return b;
  }
  /* v4.2：新增参数不再直接写数据，先在最后一行下面追加一行空白供录入 */
  function paramDraftRow(s) {
    var d = s && s.paramDraft;
    if (!d) return '';
    function inp(k, ph) { return '<input class="xc-inp" data-input="param-dcell" data-k="' + k + '" value="' + H(d[k] || '') + '" placeholder="' + ph + '">'; }
    return '<tr class="xc-v42-pdrow"><td>' + inp('name', '请输入参数名称') + '</td><td>' + inp('value', '请输入参数值') + '</td>' +
      '<td>' + inp('unit', '如 kW') + '</td><td>' + inp('ref', '如 4~6') + '</td>' +
      '<td><span class="xc-pill gray">手工添加</span></td>' +
      '<td class="ops"><a data-act="param-dok">保存</a><a data-act="param-dcancel">取消</a></td></tr>';
  }
  function paramAddBtn() {
    return '<div class="xc-v42-pdadd"><button class="xc-btn sm" data-act="param-add">＋ 新增参数</button></div>';
  }
  function archiveParams(d) {
    return '<div class="xc-sec-title">设备参数键值 <span class="xc-tag blue">' + (d.params || []).length + ' 项</span></div>' +
      '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th>参数名称</th><th>参数值</th><th>单位</th><th>参考值上下限</th><th>来源模块</th><th>操作</th></tr></thead><tbody>' +
      ((d.params || []).length ? d.params.map(function (p, i) { return '<tr><td>' + H(p.name) + '</td><td>' + H(p.value) + '</td><td>' + H(p.unit) + '</td><td>' + H(p.ref || '—') + '</td><td><span class="xc-pill blue">' + H(p.source) + '</span></td><td class="ops"><a data-act="param-del" data-i="' + i + '">移除</a></td></tr>'; }).join('') : '<tr><td colspan="6">' + U.empty('暂无参数项') + '</td></tr>') + paramDraftRow(A.state.sub) + '</tbody></table></div>' +
      paramAddBtn() +
      '<div class="xc-tip" style="margin-top:10px"><span class="i">i</span><span>参考值上下限只作展示与检索、不参与设备状态判定；参数项归属当前设备、不跨设备共享。识别回填同名时由用户选择「合并」或新建，不静默覆盖。</span></div>';
  }
  function archiveStats(d) {
    return '<div class="xc-tip"><span class="i">i</span><span>运行统计由巡检、维修、更换、维保记录聚合，不手工编辑；统计口径与对应记录页签共用同一数据源。明表面板支持时间范围筛选与导出，展开与收起不改变当前页签、筛选与滚动位置。</span></div>' +
      '<div class="xc-split3">' + [['近 30 天更换', d.replaceCnt], ['近 30 天维修', d.repairCnt], ['巡检完成率', '82%'], ['近 90 天故障', 2], ['维保到期', d.expire || '—'], ['健康评分', 88]].map(function (x) { return '<div class="xc-card" style="padding:12px"><div class="xc-muted">' + x[0] + '</div><div style="font-size:20px;font-weight:600">' + x[1] + '</div></div>'; }).join('') + '</div>' +
      '<div class="xc-hr"></div><div class="xc-sec-title">来源记录摘要 <span class="sp"></span><button class="xc-btn sm" data-act="stat-drill" data-k="records">就地展开明细</button><button class="xc-btn sm" data-act="toast" data-msg="按当前时间范围筛选导出，导出范围与当前筛选一致">导出</button></div><div id="drillPanel"></div>';
  }
  function constitution(d) {
    var ps = D.parts.filter(function (p) { return p.deviceId === d.id; });
    var gl = D.partGroupFlat.filter(function (g) { return g.leaf; });
    return '<div class="xc-split"><div class="xc-tree" style="width:190px;max-height:420px"><div class="th">零部件分组<span class="sp"></span><span class="xc-muted" style="font-weight:400">括号为该分组下当前零部件数量</span></div>' +
      '<div class="nd on" data-act="part-grp" data-g="">全部零部件 <span class="cnt">' + ps.length + '</span></div>' +
      gl.map(function (g) { return '<div class="nd" data-act="part-grp" data-g="' + g.id + '" style="padding-left:18px">' + H(g.name) + ' (' + ps.filter(function (p) { return p.groupId === g.id; }).length + ')</div>'; }).join('') + '</div>' +
      '<div class="right"><div class="xc-toolbar" style="margin-bottom:8px"><button class="xc-btn pri sm" data-act="part-add">新增零部件</button>' +
      '<button class="xc-btn sm" data-act="part-change-dev">批量更换所属设备</button><button class="xc-btn sm" data-act="part-change-grp">批量调整分组</button>' +
      '<span class="sp"></span></div>' +
      '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th style="width:34px"></th><th>零部件名称</th><th>部件编号</th><th>部件分组</th><th>规格型号</th><th>生产厂家</th><th>所属设备</th><th>操作</th></tr></thead><tbody>' +
      (ps.length ? ps.map(function (p) { var g = D.partGroupFlat.filter(function (x) { return x.id === p.groupId; })[0]; return '<tr><td><input type="checkbox" data-act="part-check" data-id="' + p.id + '"></td><td>' + H(p.name) + '</td><td>' + H(p.code) + '</td><td>' + H(g ? g.path : '未分组') + '</td><td>' + H(p.model) + '</td><td>' + H(p.maker) + '</td><td>' + H(d.name) + '</td><td class="ops"><a data-act="part-doc" data-id="' + p.id + '">管理资料</a><a data-act="part-edit" data-id="' + p.id + '">编辑</a></td></tr>'; }).join('') : '<tr><td colspan="8">' + U.empty('暂无零部件', '<button class="xc-btn pri" data-act="part-add">新增零部件</button>') + '</td></tr>') + '</tbody></table></div></div></div>';
  }
  function replaceTab(d, kind) {
    var rs = D.replaces.filter(function (r) { return r.deviceId === d.id && (kind === 'whole' ? r.type === '整机更换' : r.type === '零部件更换'); });
    var q = A.state.sub.repQuery, f = A.state.sub.repFilter || {};
    if (q) rs = rs.filter(function (r) {
      return (!q.reason || r.reason.indexOf(q.reason) >= 0) && (!q.person || r.person.indexOf(q.person) >= 0) && (!q.date || r.time.indexOf(q.date) === 0);
    });
    var cols = kind === 'whole'
      ? ['更换时间', '更换类型', '更换原因', '更换人', '情况说明摘要', '原设备 / 新设备', '操作']
      : ['更换时间', '更换类型', '更换原因', '更换人', '零部件名称', '旧部件 / 新部件', '操作'];
    return '<div class="xc-toolbar"><div class="slot"><span class="xc-b">更换记录</span></div><span class="sp"></span>' +
      '<input class="xc-inp" style="width:150px" list="repReasons" data-input="rep-filter" data-k="reason" value="' + H(f.reason || '') + '" placeholder="搜索更换原因">' +
      '<datalist id="repReasons">' + D.commonReasons.map(function (x) { return '<option>' + H(x) + '</option>'; }).join('') + '</datalist>' +
      '<input class="xc-inp" style="width:130px" list="repPersons" data-input="rep-filter" data-k="person" value="' + H(f.person || '') + '" placeholder="搜索更换人">' +
      '<datalist id="repPersons">' + D.owners.map(function (x) { return '<option>' + H(x) + '</option>'; }).join('') + '</datalist>' +
      '<input type="date" class="xc-inp" style="width:130px" data-change="rep-filter" data-k="date" value="' + H(f.date || '') + '"><button class="xc-btn sm" data-act="rep-query">查询</button><button class="xc-btn sm" data-act="rep-reset">重置</button>' +
      '<button class="xc-btn sm" data-act="detail-sub" data-v="维修 / 更换对比">对比分析 ›</button>' +
      '<button class="xc-btn pri sm" data-act="device-replace" data-id="' + d.id + '">发起设备更换</button></div>' +
      '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr>' + cols.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr></thead><tbody>' +
      (rs.length ? rs.map(function (r, i) { return '<tr><td>' + r.time + '</td><td>' + H(r.type) + '</td><td>' + H(r.reason) + '</td><td>' + H(r.person) + '</td><td class="xc-nowrap" style="max-width:180px">' + H(r.note.slice(0, 20)) + '…</td>' +
        '<td>' + (kind === 'whole' ? H(r.oldName) + ' → ' + H(r.newName) : H(r.partName) + '：旧件 → 新件') + '</td>' +
        '<td class="ops"><a data-act="rep-compare" data-i="' + i + '">本次更换前后对比</a></td></tr>'; }).join('') : '<tr><td colspan="7">' + U.empty('暂无数据', '<button class="xc-btn pri" data-act="device-replace" data-id="' + d.id + '">发起设备更换</button>') + '</td></tr>') + '</tbody></table></div>';
  }
  /* ---------------- v2.2 维修 / 更换对比（详情页可见子页签） ---------------- */
  function compareTab(d) {
    var kind = A.state.sub.cmpKind || 'beforeafter';
    var rs = D.replaces.filter(function (r) { return r.deviceId === d.id; });
    var r = rs[0] || {}, last = rs[1];
    var kinds = [['beforeafter', '本次更换前后'], ['last', '与上次更换比较'], ['repair', '维修与更换对照']];
    var top = '<div class="xc-toolbar"><span class="xc-b">维修 / 更换对比</span><span class="xc-muted">按同一设备台账主键界定「上次」，并排比较新旧对象、更换原因、更换人、更换时间与情况说明</span><span class="sp"></span>' +
      kinds.map(function (x) { return '<span class="xc-btn sm ' + (kind === x[0] ? 'pri' : '') + '" data-act="cmp-kind" data-v="' + x[0] + '">' + x[1] + '</span>'; }).join('') + '</div>';
    var b = '';
    if (kind === 'beforeafter') {
      var pairs = [['名称', r.oldName || d.name + '(旧)', r.newName || d.name], ['编号', r.oldCode || '—', r.newCode || d.code],
        ['分类', d.catPath, d.catPath], ['安装位置', d.loc, d.loc], ['规格型号', r.oldModel || d.model, r.newModel || d.model],
        ['生产厂家', '昆明安消科技', d.maker], ['更换原因', '—', r.reason || '—'], ['更换人', '—', r.person || '—'], ['更换时间', '—', r.time || '—']];
      b = '<div class="xc-cmp"><div class="col"><div class="t">变更前（原设备）</div><table>' +
        pairs.map(function (x) { return '<tr><th>' + x[0] + '</th><td>' + H(x[1]) + '</td></tr>'; }).join('') + '</table></div>' +
        '<div class="col"><div class="t">变更后（新设备）</div><table>' +
        pairs.map(function (x) { return '<tr><th>' + x[0] + '</th><td>' + H(x[2]) + (x[1] !== x[2] ? '<span class="diff">差异</span>' : '') + '</td></tr>'; }).join('') + '</table></div></div>' +
        '<div class="xc-tip" style="margin-top:10px"><span class="i">i</span><span>差异字段高亮；说明为选填纯文本，最多 500 字：' + H((r.note || '').slice(0, 80) || '本次未填写情况说明') + '</span></div>';
    } else if (kind === 'last') {
      b = last ? '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th>对比字段</th><th>本次更换（' + H(r.time) + '）</th><th>上次更换（' + H(last.time) + '）</th><th>变化</th></tr></thead><tbody>' +
        [['更换类型', r.type, last.type], ['更换原因', r.reason, last.reason], ['更换人', r.person, last.person], ['旧设备', r.oldName, last.oldName], ['新设备', r.newName, last.newName], ['规格型号', r.newModel, last.newModel]].map(function (x) {
          return '<tr><td>' + x[0] + '</td><td>' + H(x[1] || '—') + '</td><td>' + H(x[2] || '—') + '</td><td>' + (x[1] !== x[2] ? U.tag('有变化', 'orange') : U.tag('一致', 'green')) + '</td></tr>';
        }).join('') + '</tbody></table></div>' : U.empty('首次更换，暂无上次记录', '<button class="xc-btn pri" data-act="device-replace" data-id="' + d.id + '">发起设备更换</button>');
    } else {
      var rows = rs.slice(0, 4).map(function (x) { return { time: x.time, type: '更换记录', desc: x.reason, src: '设备更换', result: x.type }; })
        .concat(D.repairs.filter(function (x) { return x.deviceId === d.id; }).slice(0, 4).map(function (x) { return { time: x.reportTime, type: '维修记录', desc: x.desc, src: x.link, result: x.result }; }))
        .sort(function (a, b2) { return String(b2.time).localeCompare(String(a.time)); });
      var pg = A.state.sub.cmpPage || 1, size = A.state.sub.cmpSize || 10;
      var shown = rows.slice((pg - 1) * size, pg * size);
      b = '<div class="xc-tip"><span class="i">i</span><span>同一台设备的维修与更换按时间倒序对照，用于判断「反复维修是否应改为更换」；数据取自更换记录与维修记录，不另建统计口径。</span></div>' +
        '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th>时间</th><th>记录类型</th><th>摘要</th><th>来源</th><th>结果 / 类型</th></tr></thead><tbody>' +
        (shown.length ? shown.map(function (x) { return '<tr><td>' + H(x.time) + '</td><td>' + U.tag(x.type, x.type === '更换记录' ? 'blue' : 'orange') + '</td><td>' + H(x.desc) + '</td><td>' + H(x.src || '—') + '</td><td>' + H(x.result) + '</td></tr>'; }).join('') : '<tr><td colspan="5">' + U.empty('暂无维修与更换记录') + '</td></tr>') + '</tbody></table></div>' +
        U.pager(rows.length, pg, size, 'cmp-pg');
    }
    return top + b;
  }
  function repairTab(d) {
    var rs = D.repairs.filter(function (r) { return r.deviceId === d.id; });
    return '<div class="xc-toolbar"><span class="xc-b">维修记录</span><span class="sp"></span>' +
      '<input type="date" class="xc-inp" style="width:130px" data-change="rep-filter" data-k="mdate"><select class="xc-sel" style="width:110px" data-change="rep-filter" data-k="mperson"><option value="">维修人</option>' + D.owners.map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select>' +
      '<select class="xc-sel" style="width:110px" data-change="rep-filter" data-k="mresult"><option value="">处理结果</option><option>已处理</option><option>处理中</option></select>' +
      '<button class="xc-btn sm" data-act="detail-sub" data-v="维修 / 更换对比">对比分析 ›</button>' +
      '<button class="xc-btn pri sm" data-act="repair-add">添加维修记录</button></div>' +
      '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th>报修时间</th><th>维修人</th><th>故障描述</th><th>处理结果</th><th>关联巡检 / 告警</th><th>操作</th></tr></thead><tbody>' +
      (rs.length ? rs.map(function (r) { return '<tr><td>' + H(r.reportTime) + '</td><td>' + H(r.person) + '</td><td>' + H(r.desc) + '</td><td>' + U.tag(r.result, r.result === '已处理' ? 'green' : 'orange') + '</td><td>' + H(r.link) + '</td><td class="ops"><a data-act="repair-detail" data-id="' + r.id + '">详情</a></td></tr>'; }).join('') : '<tr><td colspan="6">' + U.empty('暂无数据', '<button class="xc-btn pri" data-act="repair-add">添加维修记录</button>') + '</td></tr>') + '</tbody></table></div>';
  }
  function patrolRecordTab(d) {
    var rs = D.records.filter(function (r) { return r.deviceId === d.id; });
    return '<div class="xc-tip"><span class="i">i</span><span>临时与正式巡检记录共用列表、排序、详情与权限；列头「检查时间」可切换正序 / 倒序，默认始终倒序；导出包含临时记录。</span></div>' +
      '<div class="xc-toolbar"><span class="xc-b">巡检记录（设备详情维度）</span><span class="sp"></span><button class="xc-btn sm" data-act="rec-sort">检查时间 ⇅</button><button class="xc-btn sm" data-act="rec-export">导出巡检记录</button></div>' +
      '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr>' + ['检查时间', '设备名称', '编号', '任务名称', '检查人', '检查状态', '检查结果', '记录类型', '操作'].map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr></thead><tbody>' +
      (rs.length ? rs.map(function (r) { var t = D.tasks.filter(function (x) { return x.id === r.taskId; })[0]; return '<tr><td>' + H(r.time) + '</td><td>' + H(d.name) + '</td><td>' + H(d.code) + '</td><td>' + (t ? '<a class="lk" data-act="goto-insp-task" data-tid="' + t.id + '" title="跳转设备巡检列表并按任务编号筛选">' + H(t.name) + '</a>' : '—') + '</td><td>' + H(r.checker) + '</td><td>' + U.tag(r.checkStatus, r.checkStatus === '已检查' ? 'green' : 'orange') + '</td><td>' + U.tag(r.result, r.result === '异常' ? 'red' : 'green') + '</td><td>' + U.tag(r.type, r.type === '临时' ? 'purple' : 'blue') + '</td><td class="ops"><a data-act="rec-detail" data-id="' + r.id + '">详情</a></td></tr>'; }).join('') : '<tr><td colspan="9">' + U.empty('暂无数据') + '</td></tr>') + '</tbody></table></div>';
  }
  var DOCCOLS = ['资料名称', '文件类型', '文档大小', '责任人', '更新时间', '上传人', '关联对象', '操作'];
  function docsTab(d, part) {
    var list = D.docs.filter(function (x) { return part === 'part' ? x.partId : (x.deviceId === d.id && !x.partId); });
    return       '<div class="xc-toolbar"><span class="xc-b">' + (part === 'part' ? '零部件资料' : '设备资料') + '</span><span class="sp"></span><button class="xc-btn pri sm" data-act="doc-add">新增资料</button></div>' +
      '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr>' + DOCCOLS.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr></thead><tbody>' +
      (list.length ? list.map(function (x) { var p = x.partId ? D.parts.filter(function (y) { return y.id === x.partId; })[0] : null; return '<tr><td>' + H(x.name) + '</td><td>' + H(x.type) + '</td><td>' + H(x.size) + '</td><td>' + H(x.owner) + '</td><td>' + H(x.update) + '</td><td>' + H(x.uploader) + '</td><td>' + H(p ? p.name + ' / ' + d.name : d.name) + '</td>' +
        '<td class="ops"><a data-act="doc-preview" data-id="' + x.id + '">预览</a><a data-act="doc-download" data-id="' + x.id + '">下载</a><a class="red" data-act="doc-del" data-id="' + x.id + '">删除</a></td></tr>'; }).join('') : '<tr><td colspan="8">' + U.empty('暂无资料') + '</td></tr>') + '</tbody></table></div>';
  }
  function tabBody(d, tab, st) {
    if (tab === '设备信息') return archiveInfo(d);
    if (tab === '更换与维修记录') return st === '维修记录' ? repairTab(d) : st === '巡检记录' ? patrolRecordTab(d) : st === '维修 / 更换对比' ? compareTab(d) : replaceTab(d, A.state.sub.repKind || 'whole');
    return st === '零部件资料' ? docsTab(d, 'part') : docsTab(d, 'device');
  }

  /* ---------------- 详情渲染 ---------------- */
  function render() {
    var d = cur(); if (!d) return;
    var tab = A.state.sub.detailTab || '设备信息';
    var t = TABS.filter(function (x) { return x.k === tab; })[0] || TABS[0];
    var st = sub()[tab] || t.sub[0];
    $('#page-detail').innerHTML =
      '<div class="xc-panel"><div class="xc-panel-hd"><span class="xc-btn pri sm" data-act="back-ledger">‹ 返回设备台账</span>' +
      '<span>设备详情</span><span class="sp"></span><button class="xc-btn sm" data-act="goto-parts">零部件管理</button></div>' +
      '<div style="padding:10px 12px;background:#fafbfe;border-bottom:1px solid var(--xc-border-2);display:flex;align-items:center;gap:16px;flex-wrap:wrap">' +
      '<span style="font-size:15px;font-weight:600">' + H(d.name) + '</span><span class="xc-muted">' + H(d.code) + '</span><span class="xc-muted">关联项目：云南诺盾消防展会</span>' +
      '<span class="xc-muted">工作状态：</span>' + U.workTag(d) + '<span class="xc-muted">到期情况：</span>' + U.expTag(d) + '<span class="xc-muted">巡检状态：</span>' + U.patrolTag(d) +
      '<span class="sp" style="flex:1"></span><button class="xc-btn sm" data-act="diagnosis" data-id="' + d.id + '">设备诊断</button></div>' +
      '<div class="xc-page-tabs">' + TABS.map(function (x) { return '<div class="t ' + (x.k === tab ? 'on' : '') + '" data-act="detail-tab" data-v="' + x.k + '">' + x.k + '</div>'; }).join('') + '<span class="sp"></span></div>' +
      (tab === '设备信息' ? '' : '<div class="xc-subtabs">' + t.sub.map(function (x) { return '<div class="t ' + (x === st ? 'on' : '') + '" data-act="detail-sub" data-v="' + x + '">' + x + '</div>'; }).join('') +
      (tab === '更换与维修记录' && st === '更换记录' ? '<span class="xc-muted" style="align-self:center;margin-left:8px">按整机与零部件分子页签</span><div class="t ' + ((A.state.sub.repKind || 'whole') === 'whole' ? 'on' : '') + '" data-act="rep-kind" data-v="whole">整机更换</div><div class="t ' + (A.state.sub.repKind === 'part' ? 'on' : '') + '" data-act="rep-kind" data-v="part">零部件更换</div>' : '') + '</div>') +
      '<div style="padding:10px 12px" id="detailContent">' + tabBody(d, tab, st) + '</div></div>';
  }
  w.PAGE_detail = { render: render };

  /* ---------------- 详情交互 ---------------- */
  A.on('back-ledger', function () { A.go('ledger'); });
  A.on('detail-tab', function (ds) { A.state.sub.detailTab = ds.v; A.refresh(); });
  A.on('detail-sub', function (ds) { setSub(A.state.sub.detailTab || '设备信息', ds.v); A.refresh(); });
  A.on('rep-kind', function (ds) { A.state.sub.repKind = ds.v; A.refresh(); });
  A.on('param-fold', function () { A.state.sub.paramOpen = !A.state.sub.paramOpen; A.refresh(); });
  A.on('param-pg', function (ds) { A.state.sub.paramPage = Math.max(1, Number(ds.p) || 1); A.refresh(); });
  A.on('param-pg-size', function (ds, ev) { A.state.sub.paramSize = parseInt(ev.target.value); A.state.sub.paramPage = 1; A.refresh(); });
  A.on('cmp-kind', function (ds) { A.state.sub.cmpKind = ds.v; A.refresh(); });
  A.on('cmp-pg', function (ds) { A.state.sub.cmpPage = Math.max(1, Number(ds.p) || 1); A.refresh(); });
  A.on('cmp-pg-size', function (ds, ev) { A.state.sub.cmpSize = parseInt(ev.target.value); A.state.sub.cmpPage = 1; A.refresh(); });
  A.on('rep-filter', function (ds, ev) {
    A.state.sub.repFilter = A.state.sub.repFilter || {};
    A.state.sub.repFilter[ds.k] = ev && ev.target ? ev.target.value : '';
  });
  A.on('rep-query', function () {
    var f = A.state.sub.repFilter || {};
    A.state.sub.repQuery = { reason: f.reason || '', person: f.person || '', date: f.date || '' };
    A.refresh(); U.toast('已按更换原因 / 更换人 / 更换时间筛选');
  });
  A.on('rep-reset', function () { A.state.sub.repFilter = {}; A.state.sub.repQuery = null; A.refresh(); U.toast('已重置更换记录筛选'); });
  A.on('stat-drill', function (ds) {
    var d = cur(), p = $('#drillPanel');
    if (p.innerHTML) { p.innerHTML = ''; return; }
    var rs = D.records.filter(function (r) { return r.deviceId === d.id; }).slice(0, 5);
    p.innerHTML = '<div class="xc-confirm-sec" style="margin-top:10px"><div class="h">就地展开明表面板 <span class="sp"></span><button class="xc-btn text sm" data-act="stat-drill">收起明细</button><button class="xc-btn text sm" data-act="toast" data-msg="按当前筛选导出，导出范围与当前筛选一致">导出</button></div><div class="b">' +
      '<div class="xc-flex" style="margin-bottom:6px"><span class="xc-muted">时间范围</span><input type="date" class="xc-inp" style="width:130px"><span>—</span><input type="date" class="xc-inp" style="width:130px"></div>' +
      '<table class="xc-mini-tbl"><thead><tr><th>时间</th><th>类型</th><th>摘要</th><th>来源模块</th><th>操作</th></tr></thead><tbody>' +
      (rs.length ? rs.map(function (r) { return '<tr><td>' + r.time + '</td><td>巡检记录</td><td>' + H(d.name) + ' · ' + r.result + '</td><td>设备巡检</td><td><a data-act="rec-detail" data-id="' + r.id + '">查看完整内容</a></td></tr>'; }).join('') : [['整机更换', '更换原因：设备老化', '设备更换'], ['维修记录', '故障描述：误报频繁', '维修整改'], ['二维码打印', '批次 PR20261215001', '二维码打印记录']].map(function (x) { return '<tr><td>' + D.shift(-2) + '</td><td>' + x[0] + '</td><td>' + x[1] + '</td><td>' + x[2] + '</td><td><a data-act="drill-drawer">查看完整内容</a></td></tr>'; }).join('')) + '</tbody></table></div></div>';
  });
  A.on('drill-drawer', function () { U.drawer({ title: '来源记录完整内容', body: '<div class="xc-kv" style="grid-template-columns:repeat(2,1fr)"><div><span class="k">类型：</span>整机更换</div><div><span class="k">时间：</span>' + D.shift(-2) + '</div><div><span class="k">摘要：</span>更换原因：设备老化</div><div><span class="k">来源模块：</span>设备更换</div></div><div class="xc-hr"></div><div class="xc-tip"><span class="i">i</span><span>侧滑抽屉展示完整内容，关闭后回到原展开位置与滚动位置，不产生新的页面地址。</span></div>', footer: '<button class="xc-btn" data-act="drawer-close">关闭</button>' }); });
  A.on('param-add', function () {
    var st = A.state.sub;
    if (st.paramDraft) return U.toast('请先保存或取消当前空白参数行', 'warn');
    st.paramOpen = true; st.paramDraft = { name: '', value: '', unit: '', ref: '' };
    A.refresh();
  });
  A.on('param-dcell', function (ds, ev) {
    var st = A.state.sub.paramDraft; if (!st) return;
    st[ds.k] = ev.target.value;
  });
  A.on('param-dcancel', function () { A.state.sub.paramDraft = null; A.refresh(); });
  A.on('param-dok', function () {
    var st = A.state.sub.paramDraft, d = cur(); if (!st) return;
    if (!st.name || !st.value) return U.toast('请填写参数名称与参数值', 'warn');
    d.params = d.params || [];
    if (d.params.some(function (p) { return p.name === st.name; })) return U.toast('同一设备内参数名称唯一，已存在「' + st.name + '」', 'warn');
    d.params.push({ name: st.name, value: st.value, unit: st.unit || '', ref: st.ref || '', source: '手工添加' });
    A.state.sub.paramDraft = null;
    A.state.sub.paramPage = Math.max(1, Math.ceil(d.params.length / (A.state.sub.paramSize || 5)));
    U.toast('已保存新增参数：' + st.name);
    A.refresh();
  });
  A.on('param-del', function (ds) { cur().params.splice(Number(ds.i), 1); A.refresh(); });
  A.on('portrait', function () { F.portrait(cur()); });
  A.on('diagnosis', function (ds) { F.diagnosis(ds.id || cur().id); });
  A.on('device-replace', function (ds) { F.deviceReplace(ds.id || cur().id); });
  A.on('part-grp', function (ds) { U.toast('分组节点立即过滤右侧表格，无「查询」二次动作'); });
  A.on('part-check', function () {});
  A.on('part-add', function () {
    U.modal({ title: '新增零部件', width: 'w-md', tag: '选填字段默认折叠',
      body: '<div class="xc-fm"><div class="xc-fi req"><label>零部件名称</label><div class="ctl"><input class="xc-inp" id="paName" placeholder="请输入"></div></div>' +
        '<div class="xc-fi req"><label>部件分组</label><div class="ctl" id="paGrp"></div><div class="hint">回显「一级 / 二级」完整路径名称，分组 ID 不在任何界面回显</div></div></div>' +
        '<div class="xc-fs closed" id="paMore"><div class="h" data-act="pa-more">更多（已填 0 项）<span class="ar" style="margin-left:auto">▾</span></div><div class="b"><div class="xc-fm">' +
        ['部件编号', '总数量', '规格型号', '生产日期', '保修期'].map(function (x) { return '<div class="xc-fi"><label>' + x + '</label><div class="ctl"><input class="xc-inp" placeholder="请输入"></div></div>'; }).join('') + '</div></div></div>',
      footer: '<button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="pa-ok">确认</button>',
      afterRender: function () { U.hierPick($('#paGrp'), { tree: D.partGroupTree, flat: D.partGroupFlat, placeholder: '请选择部件分组', portal: true, expandLevel: 1, quick: [{label:'回路板',id:'P11',value:'控制类 / 回路板'},{label:'外壳',id:'P21',value:'结构类 / 外壳'},{label:'感烟元件',id:'P31',value:'传感类 / 感烟元件'}] }); } });
    reg('pa-more', function () { $('#paMore').classList.toggle('closed'); });
    reg('pa-ok', function () { var n = $('#paName').value; if (!n) return U.toast('请填写零部件名称', 'warn'); var d = cur(); D.parts.push({ id: 'PART' + Date.now().toString().slice(-6), deviceId: d.id, name: n, code: 'BJ-' + Date.now().toString().slice(-5), groupId: D.partGroupFlat.filter(function (x) { return x.leaf; })[0].id, model: '', maker: '', qty: 1 }); U.close(); U.toast('已新增零部件，左侧分组计数与列表条数同步刷新'); A.refresh(); });
  });
  A.on('part-edit', function (ds) { var p = D.parts.filter(function (q) { return q.id === ds.id; })[0]; if (!p) return U.toast('零部件不存在或已删除', 'warn'); U.toast('编辑零部件：' + p.name); });
  A.on('part-doc', function (ds) {
    var p = D.parts.filter(function (x) { return x.id === ds.id; })[0]; if (!p) return U.toast('零部件不存在或已删除', 'warn');
    U.drawer({ title: '零部件资料 · ' + p.name, body: '<div class="xc-tip"><span class="i">i</span><span>在页签内以行内展开区 / 侧滑抽屉承载，页签不切换、详情页不跳转；顶部常驻设备与零部件归属标识。</span></div>' + docsTab(cur(), 'part'), footer: '<button class="xc-btn" data-act="drawer-close">关闭</button>' });
  });
  /* v4.2：批量更换所属设备弹窗重做（已选清单 / 目标设备搜索 / 变更预览 三段式） */
  A.on('part-change-dev', function () {
    var base = D.parts.filter(function (p) { return p.deviceId === cur().id; });
    var st = { target: '', kw: '', removed: [] };
    function live() { return base.filter(function (p) { return st.removed.indexOf(p.id) < 0; }); }
    function cands() {
      var k = String(st.kw || '').toLowerCase();
      return D.devices.filter(function (d) { return d.id !== cur().id && (!k || (d.name + d.code).toLowerCase().indexOf(k) >= 0); }).slice(0, 12);
    }
    U.modal({ title: '批量更换所属设备', width: 'w-lg', render: function () {
      var n = live().length, from = cur(), tgt = D.byId(st.target);
      var body = '<div class="xc-v42-pcd">' +
        '<div class="xc-form-sec">已选零部件 <span class="xc-tag blue">' + n + ' 个</span></div>' +
        '<div class="xc-tbl-wrap" style="max-height:180px"><table class="xc-tbl"><thead><tr>' +
        ['零部件名称', '部件编号', '部件分组', '当前所属设备', '操作'].map(function (x) { return '<th>' + x + '</th>'; }).join('') +
        '</tr></thead><tbody>' + (n ? live().map(function (p) {
          var g = D.partGroupFlat.filter(function (x) { return x.id === p.groupId; })[0];
          return '<tr><td>' + H(p.name) + '</td><td>' + H(p.code) + '</td><td>' + H(g ? g.path : '未分组') + '</td><td>' + H(from.name) + '</td>' +
            '<td class="ops"><a data-act="pcd-rm" data-id="' + p.id + '">移除</a></td></tr>';
        }).join('') : '<tr><td colspan="5">' + U.empty('已移除全部零部件，请重新选择') + '</td></tr>') + '</tbody></table></div>' +
        '<div class="xc-form-sec" style="margin-top:12px">选择目标设备 <span class="xc-muted" style="font-weight:400">支持按名称 / 编号搜索</span></div>' +
        '<div class="xc-v42-pcd-search"><input class="xc-inp" id="pcdKw" data-input="pcd-kw" placeholder="搜索设备名称 / 编号" value="' + H(st.kw) + '"></div>' +
        '<div class="xc-v42-pcd-cands">' + (cands().length ? cands().map(function (d) {
          return '<span class="cd' + (d.id === st.target ? ' on' : '') + '" data-act="pcd-pick" data-id="' + d.id + '">' + H(d.name) + '<i>' + H(d.code) + '</i></span>';
        }).join('') : '<span class="xc-muted">未找到匹配设备</span>') + '</div>' +
        '<div class="xc-form-sec" style="margin-top:12px">变更预览</div>' +
        '<div class="xc-v42-pcd-prev"><span class="f">当前：' + H(from.name) + '</span><i>→</i><b>' + H(tgt ? tgt.name : '请选择目标设备') + '</b>' +
        '<span class="xc-tag ' + (tgt ? 'blue' : 'gray') + '">' + (tgt ? '影响 ' + n + ' 个零部件' : '待选择') + '</span></div>' +
        '<div class="xc-v42-pcd-chk">' + ['待移零部件所属分组', '关联巡检记录', '临时巡检记录', '设备资料 / 参数', '统计卡计数'].map(function (x) {
          return '<span class="ck"><i>✓</i>' + x + '</span>';
        }).join('') + '</div></div>';
      return { body: body, footer: '<span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button>' +
        '<button class="xc-btn pri" ' + (tgt && n ? '' : 'disabled') + ' data-act="pcd-ok">确认更换 ' + n + ' 个</button>' };
    }});
    reg('pcd-kw', function (ds, ev) {
      st.kw = ev.target.value; U.modalRefresh();
      var i = $('#pcdKw'); if (i && i.focus) i.focus();
    });
    reg('pcd-pick', function (ds) { st.target = ds.id; U.modalRefresh(); });
    reg('pcd-rm', function (ds) { st.removed.push(ds.id); U.modalRefresh(); });
    reg('pcd-ok', function () {
      var tgt = D.byId(st.target), n = live().length;
      if (!tgt) return U.toast('请先选择目标设备', 'warn');
      if (tgt.id === cur().id) return U.toast('所选零部件已在目标下，无需变更', 'warn');
      if (!n) return U.toast('请先选择零部件', 'warn');
      live().forEach(function (p) { p.deviceId = tgt.id; });
      U.close(); U.toast('已将 ' + n + ' 个零部件更换到「' + tgt.name + '」，两端列表与分组计数同步刷新'); A.refresh();
    });
  });
  A.on('part-change-grp', function () {
    U.modal({ title: '批量调整分组', width: 'w-sm', tag: '调整分组到（候选项为分组名称）',
      body: '<div class="xc-tip"><span class="i">i</span><span>与「批量更换所属设备」区分：目标是分组名称；候选项沿用可搜索树形选择器与中文完整路径。</span></div><div class="xc-fi"><label style="width:96px;text-align:right;padding-top:6px">* 目标分组</label><div class="ctl" id="pcgGrp"></div></div>',
      footer: '<button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="pcg-ok">确认调整</button>',
      afterRender: function () { U.hierPick($('#pcgGrp'), { tree: D.partGroupTree, flat: D.partGroupFlat, placeholder: '请选择分组', portal: true, expandLevel: 1, quick: [{label:'控制类',id:'P11',value:'控制类 / 回路板'},{label:'结构类',id:'P21',value:'结构类 / 外壳'},{label:'传感类',id:'P31',value:'传感类 / 感烟元件'}] }); } });
    reg('pcg-ok', function () { U.close(); U.toast('已调整分组，分组节点数量与右侧列表条数同步刷新'); A.refresh(); });
  });
  A.on('rep-compare', function (ds) {
    var r = D.replaces.filter(function (x) { return x.deviceId === cur().id; })[Number(ds.i)] || D.replaces[0];
    U.drawer({ title: '更换前后对比', body: '<div class="xc-tip"><span class="i">i</span><span>以侧滑抽屉逐字段列出本次新旧值并高亮差异，抽屉关闭后回到原列表位置。</span></div>' +
      '<table class="xc-mini-tbl"><thead><tr><th>字段</th><th>旧值</th><th>新值</th></tr></thead><tbody>' +
      [['名称', r.oldName, r.newName], ['编号', r.oldCode, r.newCode], ['分类', '消防供配电设施', '消防供配电设施'], ['安装位置', '室外', cur().loc], ['生产厂家', '昆明安消科技', cur().maker], ['规格型号', r.oldModel, r.newModel]].map(function (x) { return '<tr' + (x[1] !== x[2] ? ' style="background:#fff7e6"' : '') + '><td>' + x[0] + '</td><td>' + H(x[1]) + '</td><td>' + H(x[2]) + (x[1] !== x[2] ? ' <span class="xc-pill orange">差异</span>' : '') + '</td></tr>'; }).join('') + '</tbody></table>', footer: '<button class="xc-btn" data-act="drawer-close">关闭</button>' });
  });
  A.on('rep-last', function () {
    var rs = D.replaces.filter(function (x) { return x.deviceId === cur().id; });
    var body = rs.length < 2 ? U.empty('首次更换，暂无上次记录')
      : '<div class="xc-tip"><span class="i">i</span><span>按同一设备台账主键界定「上次」，并排比较新旧对象、更换原因、更换人、更换时间与情况说明；历史记录只读。</span></div>' +
        '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th>对比字段</th><th>本次更换</th><th>上次更换</th><th>变化</th></tr></thead><tbody>' +
        [['更换时间', rs[0].time, rs[1].time], ['更换类型', rs[0].type, rs[1].type], ['更换原因', rs[0].reason, rs[1].reason],
          ['更换人', rs[0].person, rs[1].person], ['旧设备', rs[0].oldName, rs[1].oldName], ['新设备', rs[0].newName, rs[1].newName],
          ['情况说明', (rs[0].note || '').slice(0, 30), (rs[1].note || '').slice(0, 30)]].map(function (x) {
          return '<tr><td>' + x[0] + '</td><td>' + H(x[1] || '—') + '</td><td>' + H(x[2] || '—') + '</td><td>' + (x[1] !== x[2] ? U.tag('有变化', 'orange') : U.tag('一致', 'green')) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    U.drawer({ title: '与上次更换对比 · ' + cur().name, width: 'w-lg', body: body, footer: '<button class="xc-btn" data-act="drawer-close">关闭</button><button class="xc-btn pri" data-act="detail-sub" data-v="维修 / 更换对比">在详情页查看完整对比</button>' });
  });
  A.on('repair-add', function () { U.toast('已添加维修记录（报修时间、维修人、故障描述、处理结果、关联巡检 / 告警）'); A.refresh(); });
  A.on('repair-detail', function (ds) {
    var r = D.repairs.filter(function (x) { return x.id === ds.id; })[0];
    if (!r) return U.toast('维修记录不存在或已删除', 'warn');
    var d = cur();
    var kv = [['记录编号', r.id], ['设备名称', d.name], ['设备编号', d.code], ['报修时间', r.reportTime], ['维修人', r.person],
      ['故障描述', r.desc], ['处理结果', r.result], ['关联巡检 / 告警', r.link || '—'], ['安装位置', d.building + ' / ' + d.floor + ' / ' + d.loc]];
    U.drawer({ title: '维修记录详情 · ' + r.id, width: 'w-md',
      body: '<div class="xc-sec-title">维修单信息</div><table class="xc-mini-tbl"><tbody>' +
        kv.map(function (x) { return '<tr><th style="width:130px">' + x[0] + '</th><td>' + H(x[1] == null ? '—' : x[1]) + '</td></tr>'; }).join('') +
        '</tbody></table><div class="xc-hr"></div><div class="xc-sec-title">处理结论</div>' +
        '<div class="xc-v30-summary">' + H(r.desc) + '，处理结果：' + H(r.result) + '。维修人 ' + H(r.person) + '，报修时间 ' + H(r.reportTime) + '。</div>',
      footer: '<button class="xc-btn" data-act="drawer-close">关闭</button><button class="xc-btn" data-act="detail-sub" data-v="维修 / 更换对比">对比分析 ›</button>' });
  });
  A.on('rec-sort', function () { U.toast('检查时间已切换排序，默认始终倒序；相同时间按记录创建时间倒序，分页后全局有序'); });
  A.on('rec-export', function () { U.toast('导出巡检记录：按当前筛选导出并保持当前排序，包含临时巡检记录'); });
  A.on('rec-detail', function (ds) { U.drawer({ title: '巡检记录明细', body: '<div class="xc-tip"><span class="i">i</span><span>单条记录以侧滑抽屉展示完整内容，关闭后回到原展开位置。</span></div><div class="xc-kv" style="grid-template-columns:repeat(2,1fr)"><div><span class="k">记录编号：</span>' + H(ds.id) + '</div><div><span class="k">记录类型：</span>正式 / 临时共用详情组件</div></div>', footer: '<button class="xc-btn" data-act="drawer-close">关闭</button>' }); });
  A.on('doc-add', function () { U.toast('新增资料：关联对象自动带入、不允许改挂其他设备'); });
  A.on('doc-download', function (ds) { var f = D.docs.filter(function (x) { return x.id === ds.id; })[0]; if (!f) return U.toast('资料不存在或已删除', 'warn'); U.toast('已下载：' + f.name); });
  A.on('doc-preview', function (ds) {
    var x = D.docs.filter(function (y) { return y.id === ds.id; })[0]; if (!x) return U.toast('资料不存在或已删除', 'warn');
    if (!x.canPreview) return U.toast('该格式不支持在线预览，已给中文提示；预览与下载拆成两个独立操作', 'warn');
    U.drawer({ title: '在线预览 · ' + x.name, body: '<div style="height:340px;background:#f5f7fa;border:1px solid var(--xc-border);display:grid;place-items:center;color:var(--xc-muted)">[' + H(x.type) + ' 在线预览占位]</div><div class="xc-tip" style="margin-top:10px"><span class="i">i</span><span>预览不触发下载；点击「下载」才下载文件。</span></div>', footer: '<button class="xc-btn" data-act="drawer-close">关闭</button>' });
  });
  A.on('doc-del', function (ds) { U.toast('删除资料需二次确认（沿用统一确认范式）', 'info'); });

  /* ================= 履历-01 设备更换（v2.2 重做：分步分区 · 三个资料区都可展开操作） ================= */
  F.deviceReplace = function (id) {
    var d = D.byId(id) || cur(); if (!d) return U.toast('设备不存在或已删除', 'warn');
    var FIELDS = [
      { g: '基础信息', f: [['name', '设备名称'], ['mtype', '维保设备类型'], ['ftype', '设施类型'], ['catPath', '设备分类'], ['code', '设备编码'], ['sysGroup', '系统分组'], ['dept', '所属部门'], ['owner', '责任人']] },
      { g: '更多设备资料', f: [['model', '规格型号'], ['maker', '生产厂家'], ['brand', '品牌'], ['runDate', '投运时间'], ['expire', '到期时间']] },
      { g: '位置信息', f: [['project', '项目'], ['building', '建筑'], ['floor', '楼层'], ['loc', '安装位置'], ['lnglat', '经纬度']] }
    ];
    var st = { reason: '', note: '', form: {}, errFields: [] };
    st.form = { name: d.name, mtype: d.mtype, ftype: d.ftype, catPath: d.catPath, code: d.code, sysGroup: d.sysGroup,
      dept: d.dept, owner: d.owner, model: d.model, maker: d.maker, brand: d.brand, runDate: d.runDate, expire: d.expire || '',
      project: '云南诺盾消防展会', building: d.building, floor: d.floor, loc: d.loc, lnglat: d.lng ? d.lng + ', ' + d.lat : '' };
    function fi(k, label) {
      return '<div class="xc-fi' + (st.errFields.indexOf(k) >= 0 ? ' err' : '') + '"><label>' + label + '</label><div class="ctl">' +
        '<input class="xc-inp" data-input="dr-f" data-k="' + k + '" value="' + H(st.form[k]) + '"></div></div>';
    }
    function summary() {
      return '本次为整机更换，更换原因：' + (st.reason || '设备老化到期更换') + '。原设备 ' + d.name + '（' + d.code + '）变更为 ' +
        st.form.name + '（' + st.form.code + '），安装位置由「' + d.building + ' / ' + d.floor + ' / ' + d.loc + '」调整为「' +
        st.form.building + ' / ' + st.form.floor + ' / ' + st.form.loc + '」，现场已完成更换并复核运行正常。';
    }
    U.modal({
      title: '设备更换 · ' + d.name, width: 'w-md',
      render: function () {
        var b = '<div class="xc-form-sec">更换原因 <span class="xc-red">*</span></div>' +
          '<div class="xc-fi req' + (st.errFields.indexOf('reason') >= 0 ? ' err' : '') + '" style="margin-bottom:10px"><label>更换原因</label><div class="ctl">' +
          '<div class="xc-dr-tags">' + D.commonReasons.map(function (x, i) { return '<span class="tg" data-act="dr-pick" data-i="' + i + '">' + H(x) + '</span>'; }).join('') + '</div>' +
          '<textarea class="xc-ta" id="drReason" placeholder="点常用原因标签追加，或手工填写；多条以「；」拼接">' + H(st.reason) + '</textarea>' +
          '<div class="xc-flex" style="margin-top:8px"><button class="xc-btn sm" data-act="dr-voice">🎙 语音录入</button>' +
          '<button class="xc-btn sm" data-act="dr-clear">清除</button></div></div></div>';
        FIELDS.forEach(function (g) { b += '<div class="xc-form-sec">' + g.g + '</div><div class="xc-fm tight">' + g.f.map(function (x) { return fi(x[0], x[1]); }).join('') + '</div>'; });
        b += '<div class="xc-form-sec">设备参数键值</div><table class="xc-mini-tbl"><thead><tr><th>参数名称</th><th>参数值</th><th>单位</th><th>来源模块</th></tr></thead><tbody>' +
          ((d.params || []).length ? d.params.slice(0, 5).map(function (p) { return '<tr><td>' + H(p.name) + '</td><td>' + H(p.value) + '</td><td>' + H(p.unit) + '</td><td>' + H(p.source) + '</td></tr>'; }).join('') : '<tr><td colspan="4" class="xc-muted" style="text-align:center">暂无参数项</td></tr>') + '</tbody></table>';
        b += '<div class="xc-form-sec">情况说明与变更预览</div>' +
          '<div class="xc-sec-title">更换/维修情况说明（选填纯文本，最多 500 字）<span class="sp"></span><button class="xc-btn sm" data-act="dr-draft">生成说明草稿</button></div>' +
          '<textarea class="xc-ta" id="drNote" maxlength="500" placeholder="请输入">' + H(st.note) + '</textarea>';
        var oldRep = D.replaces.filter(function (r) { return r.deviceId === d.id; })[0];
        var pairs = [['名称', oldRep ? oldRep.oldName : d.name + '(旧)', st.form.name], ['编号', oldRep ? oldRep.oldCode : 'XF-2025' + d.code.slice(-3), st.form.code],
          ['规格型号', oldRep ? oldRep.oldModel : d.model, st.form.model], ['安装位置', d.building + ' / ' + d.floor + ' / ' + d.loc, st.form.building + ' / ' + st.form.floor + ' / ' + st.form.loc],
          ['生产厂家', d.maker, st.form.maker], ['责任人', d.owner, st.form.owner]];
        b += '<div class="xc-hr"></div><div class="xc-sec-title">本次变更前 / 后</div><div class="xc-cmp">' +
          '<div class="col"><div class="t">变更前（原设备）</div><table>' + pairs.map(function (x) { return '<tr><th>' + x[0] + '</th><td>' + H(x[1]) + '</td></tr>'; }).join('') + '</table></div>' +
          '<div class="col"><div class="t">变更后（新设备）</div><table>' + pairs.map(function (x) { return '<tr><th>' + x[0] + '</th><td>' + H(x[2]) + (x[1] !== x[2] ? '<span class="diff">变更</span>' : '') + '</td></tr>'; }).join('') + '</table></div></div>';
        var f = '<span class="info"></span><span class="sp"></span>' +
          '<button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="dr-ok">确定</button>';
        return { body: b, footer: f };
      }
    });
    function sync() {
      st.reason = $('#drReason') ? $('#drReason').value : st.reason;
      st.note = $('#drNote') ? $('#drNote').value : st.note;
    }
    reg('dr-f', function (ds, ev) { st.form[ds.k] = ev.target.value; });
    reg('dr-pick', function (ds) { sync(); var v = D.commonReasons[Number(ds.i)]; if (!v) return; st.reason = st.reason ? st.reason + '；' + v : v; U.modalRefresh(); });
    reg('dr-clear', function () { st.reason = ''; U.modalRefresh(); U.toast('已清除更换原因'); });
    reg('dr-voice', function () {
      sync();
      var text = '设备老化到期更换，现场已完成更换并复核运行正常。';
      F.voiceInput({ field: '更换原因', text: text, result: [{ k: '更换原因', v: text }],
        onConfirm: function (its) { st.reason = its[0].v; U.modalRefresh(); } });
    });
    /* v4.0：草稿直接写入说明文本域，不再单列总结、不再弹窗选择 */
    reg('dr-draft', function () { sync(); st.note = summary().slice(0, 500); U.modalRefresh(); U.toast('已生成情况说明草稿，下方为本次变更前 / 后对比'); });
    reg('dr-ok', function () {
      sync();
      if (!st.reason) { st.errFields = ['reason']; U.modalRefresh(); return U.toast('请填写红框标出的更换原因', 'warn'); }
      st.errFields = [];
      D.replaces.unshift({ id: 'REP' + Date.now(), deviceId: d.id, type: '整机更换', time: D.TODAY, reason: st.reason, person: D.users[0], note: st.note,
        oldName: d.name + '(旧)', newName: st.form.name, oldCode: 'XF-2025' + d.code.slice(-3), newCode: st.form.code,
        oldModel: d.model, newModel: st.form.model, partName: '' });
      U.close(); U.toast('设备更换已记录'); A.refresh();
    });
  };

  /* ================= 设备画像（履历-01 F-06 / 履历-02） ================= */
  F.portrait = function (d) {
    var recs = D.records.filter(function (r) { return r.deviceId === d.id; });
    var reps = D.replaces.filter(function (r) { return r.deviceId === d.id; });
    var mrs = D.repairs.filter(function (r) { return r.deviceId === d.id; });
    var diagN = D.diagReports.filter(function (r) { return r.devices.some(function (x) { return x.deviceId === d.id; }); }).length;
    var kpi = [['累计更换次数', reps.length], ['近30天告警次数', d.alarms || 0], ['累计巡检次数', recs.length],
      ['累计维修次数', mrs.length], ['关联任务数', D.taskCount(d)], ['累计诊断次数', diagN]];
    var ov = [['设备名称', d.name], ['设备编号', d.code], ['设备分类', d.catPath], ['维保设备类型', d.mtype], ['设施类型', d.ftype],
      ['关联项目', '云南诺盾消防展会'], ['建筑', d.building], ['楼层', d.floor], ['安装位置', d.loc], ['责任人', d.owner],
      ['所属部门', d.dept], ['系统分组', d.sysGroup], ['投运日期', d.runDate], ['维保到期', d.expire || '—'],
      ['规格型号', d.model], ['生产厂家', d.maker], ['工作状态', d.workStatus], ['到期情况', D.expState(d)]];
    var tl = [
      { t: D.shift(-4), kind: '巡检记录', name: '12月消防设施月度巡检', desc: '检查结果正常', act: 'goto-insp-task', tid: (D.tasks[0] || {}).id },
      { t: D.shift(-12), kind: '维修记录', name: '探测器误报频繁', desc: '已处理', act: 'portrait-tl', tid: '维修记录' },
      { t: D.shift(-24), kind: '诊断记录', name: '消防给水系统设备运行诊断', desc: '结论运行正常', act: 'portrait-tl', tid: '诊断记录' },
      { t: D.shift(-46), kind: '更换记录', name: '整机更换', desc: '设备老化到期更换', act: 'portrait-tl', tid: '更换记录' },
      { t: D.shift(-72), kind: '维保记录', name: '季度维保完成', desc: '维保合同', act: 'portrait-tl', tid: '维保记录' },
      { t: D.shift(-210), kind: '巡检记录', name: '6月消防设施月度巡检', desc: '检查结果正常', act: 'goto-insp-task', tid: (D.tasks[1] || {}).id },
      { t: D.shift(-260), kind: '维修记录', name: '阀门渗漏', desc: '已处理', act: 'portrait-tl', tid: '维修记录' },
      { t: D.shift(-320), kind: '诊断记录', name: '水喷雾灭火系统设备运行诊断', desc: '存在异常项', act: 'portrait-tl', tid: '诊断记录' }
    ].sort(function (a, b) { return String(b.t).localeCompare(String(a.t)); });
    var more = !!A.state.sub.portraitMore;
    var recent = tl.filter(function (x) { return x.t >= D.shift(-180); });
    U.modal({
      title: '设备画像 · ' + d.name, width: 'w-xl',
      render: function () {
        var shown = more ? tl : recent;
        var b = '<div class="xc-sec-title">档案概览</div><div class="xc-v40-overview">' +
          ov.map(function (x) { return '<div><span class="k">' + x[0] + '</span><span class="v">' + H(x[1]) + '</span></div>'; }).join('') + '</div>';
        b += '<div class="xc-sec-title" style="margin-top:12px">关键指标</div><div class="xc-v40-kpi">' +
          kpi.map(function (x) { return '<div class="k"><div class="t">' + x[0] + '</div><b>' + x[1] + '<span class="u">' + (x[0].indexOf('率') >= 0 ? '' : '次') + '</span></b></div>'; }).join('') + '</div>';
        b += '<div class="xc-sec-title">更换前后对比</div>' +
          (function () {
            var rs = D.replaces.filter(function (x) { return x.deviceId === d.id; });
            if (!rs.length) return U.empty('首次更换，暂无上次记录');
            var r = rs[0], pairs = [['名称', r.oldName, r.newName], ['编号', r.oldCode, r.newCode], ['规格型号', r.oldModel, r.newModel],
              ['更换原因', '—', r.reason], ['更换人', '—', r.person], ['更换时间', '—', r.time]];
            return '<div class="xc-cmp"><div class="col"><div class="t">变更前</div><table>' + pairs.map(function (x) { return '<tr><th>' + x[0] + '</th><td>' + H(x[1] || '—') + '</td></tr>'; }).join('') + '</table></div>' +
              '<div class="col"><div class="t">变更后</div><table>' + pairs.map(function (x) { return '<tr><th>' + x[0] + '</th><td>' + H(x[2] || '—') + (x[1] !== x[2] ? '<span class="diff">差异</span>' : '') + '</td></tr>'; }).join('') + '</table></div></div>';
          })();
        b += '<div class="xc-sec-title" style="margin-top:12px">履历时间轴 <span class="sp"></span><span class="xc-muted" style="font-weight:400">默认展示近 6 个月</span></div>' +
          '<div class="xc-timeline">' + shown.map(function (x) {
            return '<div class="nd" data-act="' + x.act + '"' + (x.tid ? ' data-tid="' + H(x.tid) + '"' : '') + ' style="cursor:pointer">' +
              '<div class="tm">' + H(x.t) + ' · ' + H(x.kind) + '</div><div class="tt"><a class="lk">' + H(x.name) + ' ›</a></div><div class="ds">' + H(x.desc) + '</div></div>';
          }).join('') + '</div>' +
          '<div class="xc-v40-tl-more"><button class="xc-btn sm" data-act="portrait-more">' + (more ? '收起更早记录 ▴' : '更早 ▾') + '</button></div>';
        return { body: b, footer: '<span class="sp"></span><button class="xc-btn" data-act="modal-close">关闭</button>' };
      }
    });
    A.set('portrait-more', function () { more = !more; A.state.sub.portraitMore = more; U.modalRefresh(); });
    A.set('portrait-tl', function (ds) {
      setSub(A.state.sub.detailTab || '设备信息', ds.tid === '维修记录' ? '维修记录' : ds.tid === '更换记录' ? '更换记录' : '更换与维修记录');
      A.state.sub.detailTab = '更换与维修记录';
      U.close(); A.refresh(); U.toast('已进入「' + ds.tid + '」详情');
    });
  };

  /* v2.2：诊断报告改为按 PDF 内容的周期报告页面，实现见 xc-diagnosis.js；此处不再做弹窗 */

  U.notes.detail = {
    page: ['档案-01 保留现网顶部横向页签切换，页签名称沿用业务原名（设备信息 / 更换与维修记录 / 设备资料），不做单页锚点滚动。', 'F-03 设备名称、编号、关联项目、工作状态与到期情况在页签上方常驻，切换页签不消失。', '零部件管理已独立成功能页，详情页保留快捷入口，维护操作在零部件管理页完成。'],
    el: ['F-05 点击运行统计指标在当前卡片下方展开明表面板，不切页签、不跳页面。', 'F-06 明表面板内点击单条记录以侧滑抽屉展示完整内容，关闭后回到原展开位置。', '档案-05 资料列名统一为资料名称、文件类型、文档大小、责任人、更新时间、上传人、关联对象、操作；预览与下载拆成两个独立操作。', '档案-03 分组节点显示「分组名称 (数量)」，悬浮说明「该分组下当前零部件数量」，分组 ID 不在任何界面回显。']
  };
})(window);
