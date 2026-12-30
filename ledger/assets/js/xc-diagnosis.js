/* ==========================================================================
   xc-diagnosis.js — v2.2 设备运行诊断 / 周期诊断报告 / 设备+巡检+诊断+报告联合应用
   依据《设备诊断报告详情(1).pdf》：报告 = 项目 + 某个固定周期，
   冻结该周期内所有设备数据形成的多设备诊断报告。
   报告本体为页面内视图（不是弹窗），章节与 PDF 一致：
   报告头 → 诊断结论与异常汇总 → 诊断过程时间轴 → 设备运行汇总 → 设备明细
   单设备查看 = 报告内「设备视角」切换 / 从台账、详情带设备主键下钻到报告设备明细。
   ========================================================================== */
(function (w) {
  'use strict';
  var D = w.DB, A = w.APP, U = w.UI, $ = w.$, $$ = w.$$, H = w.h;
  var F = w.FLOW = w.FLOW || {};
  function reg(a, f) { A.set(a, f); }
  function sub() { return A.state.sub; }
  function opts(arr, v, ph) { return '<option value="">' + H(ph || '请选择') + '</option>' + arr.map(function (x) { return '<option' + (v === x ? ' selected' : '') + '>' + H(x) + '</option>'; }).join(''); }

  /* ---------- 确定性采样曲线（对应 PDF「实时数据」折线） ---------- */
  function spark(seed, tone) {
    var pts = [];
    for (var i = 0; i <= 28; i++) {
      var n = Math.sin((i + seed) * 0.52) * 0.26 + Math.cos((i + seed * 2) * 0.19) * 0.14;
      var y = 30 - (0.5 + n) * 22;
      pts.push((4 + i * 8.3).toFixed(1) + ',' + y.toFixed(1));
    }
    var col = tone === 'red' ? 'var(--xc-danger)' : 'var(--xc-primary)';
    return '<svg class="xc-spark" viewBox="0 0 240 48" preserveAspectRatio="none" aria-hidden="true">' +
      '<line x1="0" y1="42" x2="240" y2="42" stroke="var(--xc-border)" stroke-width="1"/>' +
      '<line x1="0" y1="24" x2="240" y2="24" stroke="var(--xc-border-2)" stroke-width="1" stroke-dasharray="3 3"/>' +
      '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + col + '" stroke-width="1.8" stroke-linejoin="round"/>' +
      '</svg>';
  }
  function axisRow(label) {
    return '<div class="xc-rep-axis"><span>' + H(label) + '</span><span>12:56:50</span><span>12:57:10</span><span>12:57:30</span><span>12:57:50</span><span>12:58:10</span></div>';
  }

  /* ---------- 联合应用链路（设备 → 巡检 → 诊断 → 报告） ---------- */
  function chainHtml(cur) {
    var steps = [
      { k: 'dev', n: '设备台账', d: '按设备主键建档、筛选与勾选', act: 'diag-to-ledger' },
      { k: 'insp', n: '巡检任务', d: '异常项带入巡检，现场确认结果', act: 'diag-to-insp' },
      { k: 'diag', n: '设备诊断', d: '按项目 + 固定周期发起诊断', act: 'diag-run-open' },
      { k: 'rpt', n: '诊断报告', d: '冻结周期内全部设备数据', act: 'diag-to-list' }
    ];
    return '<div class="xc-chain"><span class="ttl">设备 + 巡检 + 诊断 + 报告联合应用</span>' +
      steps.map(function (x, i) {
        return (i ? '<span class="ar">→</span>' : '') + '<div class="st ' + (cur === x.k ? 'on' : '') + '" data-act="' + x.act + '" title="' + H(x.d) + '"><b>' + (i + 1) + '</b><span>' + x.n + '</span><small>' + H(x.d) + '</small></div>';
      }).join('') + '</div>';
  }

  /* ---------- 报告列表 ---------- */
  function reportRows() {
    var f = sub().diagFilter || {};
    var dev = sub().diagDeviceFilter;
    var list = D.diagReports.filter(function (r) {
      if (dev && !r.devices.some(function (x) { return x.deviceId === dev; })) return false;
      if (f.system && r.system !== f.system) return false;
      if (f.status && r.status !== f.status) return false;
      if (f.kw && (r.no + r.name + r.system + r.subProject).toLowerCase().indexOf(f.kw.toLowerCase()) < 0) return false;
      if (f.cycle && (r.cycleFrom + ' ~ ' + r.cycleTo) !== f.cycle) return false;
      return true;
    });
    if (!list.length) return dev ? [] : D.diagReports.slice();
    return list;
  }
  /* v4.2 补充：现网「设备诊断列表」卡片式界面（项目/诊断系统/诊断时间筛选 + 卡片 + 预览报告） */
  function devCardHtml(all, dev) {
    var f = sub().diagFilter || {};
    var sel = sub().diagCardSel = sub().diagCardSel || [];
    var bar = '<div class="xc-v42-dfilter">' +
      '<div class="f"><label>项目</label><select class="xc-sel"><option>云南诺盾消防展会</option></select></div>' +
      '<div class="f"><label>诊断系统</label><select class="xc-sel" data-change="diag-filter" data-k="system">' + opts(D.diagSystems, f.system, '请选择') + '</select></div>' +
      '<div class="f grow"><label>诊断时间</label><div class="rng"><input type="date" class="xc-inp"><span>→</span><input type="date" class="xc-inp"></div></div>' +
      '<button class="xc-btn pri sm" data-act="diag-query">🔍 查询</button><button class="xc-btn sm" data-act="diag-clear">◎ 重置</button></div>';
    var ops = '<div class="xc-v42-dbar"><label class="all"><input type="checkbox" data-change="diag-all">全选</label><span class="sp"></span>' +
      '<button class="xc-btn sm" data-act="diag-merge-print">合并打印(合订印刷)</button>' +
      '<button class="xc-btn pri sm" data-act="diag-run-open">＋ 新增诊断</button></div>';
    var cards = '<div class="xc-v42-dcards">' + (all.length ? all.map(function (r) {
      var sum = D.diagSummary(r);
      return '<div class="dc"><div class="h"><b>' + H(r.name) + '</b><span class="sp"></span>' +
        '<input type="checkbox" data-change="diag-card-sel" data-id="' + r.id + '"' + (sel.indexOf(r.id) >= 0 ? ' checked' : '') + '></div>' +
        '<div class="meta"><div><span>诊断人</span>' + H(r.operator || '其他') + '</div>' +
        '<div><span>开始时间</span>' + H(r.diagStart) + '</div>' +
        '<div><span>结束时间</span>' + H(r.diagEnd) + '</div>' +
        '<div><span>诊断范围</span>' + sum.devices + '台/' + sum.items + '项</div></div>' +
        '<div class="ft"><span class="no">' + H(r.no) + '</span><span class="sp"></span>' +
        '<button class="xc-btn sm" data-act="diag-device-preview" data-id="' + r.id + '">预览报告</button>' +
        '<button class="xc-btn sm danger" data-act="diag-card-del" data-id="' + r.id + '">删除</button></div></div>';
    }).join('') : '<div class="xc-v42-dempty">该设备暂无冻结诊断报告，可点「＋ 新增诊断」发起</div>') + '</div>';
    var title = '<div class="xc-v42-dtitle">该设备的诊断报告 <span class="xc-tag blue">共 ' + all.length + ' 份</span>' +
      '<span class="sp"></span><button class="xc-btn sm" data-act="diag-device-clear">查看全部报告</button></div>';
    return title + bar + ops + cards;
  }

  function listHtml() {
    var all = reportRows(), pg = sub().diagPage || 1, size = sub().diagSize || 10;
    var dev = sub().diagDeviceFilter;
    var dv = dev ? D.byId(dev) : null;
    var devCond = dev ? '<div class="xc-condbar"><span class="ttl">当前设备</span><span class="xc-chip"><span>' +
      H(dv ? dv.name + ' · ' + dv.code : dev) + '</span><i data-act="diag-device-clear">×</i></span>' +
      '<span class="xc-muted" style="margin-left:8px">仅显示与该设备相关的冻结诊断报告</span></div>' : '';
    pg = Math.min(pg, Math.max(1, Math.ceil(all.length / size)));
    var rows = all.slice((pg - 1) * size, pg * size);
    var filters = (sub().diagPrefill ? '<div class="xc-tip"><span class="i">i</span><span>已从设备台账带入：项目「' + H(sub().diagPrefill.project) + '」 · 诊断系统「' + H(sub().diagPrefill.system) + '」，可直接发起设备运行诊断。</span></div>' : '') +
      '<div class="xc-filter"><div class="xc-filter-grid v2">' +
      '<div class="xc-f"><label>项目</label><div class="ctl"><select class="xc-sel"><option>云南诺盾消防展会</option></select></div></div>' +
      '<div class="xc-f"><label>报告关键字</label><div class="ctl"><input class="xc-inp" data-input="diag-filter" data-k="kw" placeholder="报告编号 / 名称 / 诊断系统" value="' + H((sub().diagFilter || {}).kw || '') + '"></div></div>' +
      '<div class="xc-f"><label>诊断系统</label><div class="ctl"><select class="xc-sel" data-change="diag-filter" data-k="system">' + opts(D.diagSystems, (sub().diagFilter || {}).system, '全部诊断系统') + '</select></div></div>' +
      '<div class="xc-f"><label>固定周期</label><div class="ctl"><select class="xc-sel" data-change="diag-filter" data-k="cycle">' + opts(D.diagReports.map(function (r) { return r.cycleFrom + ' ~ ' + r.cycleTo; }), (sub().diagFilter || {}).cycle, '全部周期') + '</select></div></div>' +
      '<div class="xc-f"><label>发布状态</label><div class="ctl"><select class="xc-sel" data-change="diag-filter" data-k="status">' + opts(['已发布', '待发布'], (sub().diagFilter || {}).status, '全部状态') + '</select></div></div>' +
      '</div><div class="xc-filter-foot"><span class="xc-muted">报告按「项目 + 固定周期」生成，周期内设备数据在冻结时点定格，后续台账变更不改写历史报告</span><span style="flex:1"></span>' +
      '<button class="xc-btn" data-act="diag-clear">清除</button><button class="xc-btn pri" data-act="diag-query">🔍 查询</button></div></div>';

    var table = '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr>' +
      ['报告编号', '报告名称', '诊断系统', '固定周期', '数据冻结时间', '设备总数', '诊断项', '异常项', '结论', '状态', '操作'].map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr></thead><tbody>' +
      (rows.length ? rows.map(function (r) {
        var s = D.diagSummary(r);
        return '<tr><td><a class="lk" data-act="diag-open" data-id="' + r.id + '">' + H(r.no) + '</a></td><td>' + H(r.name) + '</td><td>' + H(r.system) + '</td>' +
          '<td>' + r.cycleFrom + ' ~ ' + r.cycleTo + '<div class="xc-muted" style="font-size:10px">' + H(r.cycleName) + '</div></td>' +
          '<td>' + H(r.freezeTime) + '</td><td>' + s.devices + ' 台</td><td>' + s.items + ' 项</td><td class="' + (s.abnormalItems ? 'xc-red xc-b' : '') + '">' + s.abnormalItems + '</td>' +
          '<td>' + U.tag(s.conclusion, s.abnormalItems ? 'red' : 'green') + '</td><td>' + U.tag(r.status, r.status === '已发布' ? 'green' : 'orange') + '</td>' +
          '<td class="ops">' + (dev ? '<a data-act="diag-device-preview" data-id="' + r.id + '">预览报告</a>' : '') +
          '<a data-act="diag-open" data-id="' + r.id + '">查看报告</a><a data-act="diag-devices" data-id="' + r.id + '">设备明细</a>' +
          (s.abnormalItems ? '<a data-act="diag-to-patrol" data-id="' + r.id + '">异常带入巡检</a>' : '') +
          '<a data-act="diag-export" data-id="' + r.id + '">导出报告</a></td></tr>';
      }).join('') : '<tr><td colspan="11">' + U.empty('暂无该周期的冻结诊断报告', '<button class="xc-btn pri" data-act="diag-run-open">发起诊断</button>') + '</td></tr>') + '</tbody></table></div>';

    if (dev) return devCond + devCardHtml(all, dev);
    return chainHtml('rpt') + filters +
      '<div class="xc-toolbar"><span class="xc-b">' + (dev ? '该设备的诊断报告' : '周期诊断报告') + '</span><span class="xc-tag blue">共 ' + all.length + ' 份</span><span class="sp"></span>' +
      '<button class="xc-btn pri" data-act="diag-to-ledger">返回设备台账</button><button class="xc-btn" data-act="diag-to-insp">前往设备巡检</button>' +
      (dev ? '<button class="xc-btn" data-act="diag-device-clear">查看全部报告</button>' : '<button class="xc-btn pri" data-act="diag-run-open">＋ 发起诊断（冻结周期数据）</button>') + '</div>' +
      table + U.pager(all.length, pg, size, 'diag-pg') +
      '<div class="xc-tip"><span class="i">i</span><span><b>单设备怎么看：</b>报告是项目 + 固定周期冻结的多设备报告，不按单台单独成文。点「查看报告」进入报告本体，在「设备视角」选一台设备即可只看该设备的诊断项 / 标准值 / 实测值 / 结果 / 采集时间；从设备台账行内或详情页进入时，会按设备台账主键自动定位到该设备的报告明细分区。</span></div>';
  }

  /* ---------- 报告本体（与 PDF 内容一致） ---------- */
  function reportHead(r, s) {
    return '<div class="xc-rep-head"><div class="cp">' + H(r.company) + '</div>' +
      '<div class="gt">报告生成时间 · ' + H(r.genTime) + '</div>' +
      '<h2>' + H(r.name) + '</h2>' +
      '<div class="kv">' +
      [['报告编号', r.no], ['报告名称', r.name], ['诊断系统', r.system], ['项目名称', r.subProject], ['项目地址', r.addr],
        ['诊断时间', r.diagStart + ' — ' + r.diagEnd]].map(function (x) { return '<div><span class="k">' + x[0] + '</span><span class="v">' + H(x[1]) + '</span></div>'; }).join('') +
      '</div>' +
      '<div class="bar"><span class="xc-pill blue">' + H(r.project) + '</span><span class="xc-pill">固定周期 ' + r.cycleFrom + ' ~ ' + r.cycleTo + ' · ' + H(r.cycleName) + '</span>' +
      '<span class="xc-pill orange">周期内数据冻结于 ' + H(r.freezeTime) + '</span><span class="xc-pill">' + H(r.version) + '</span><span class="sp"></span>' +
      '<span class="qr"><span class="xc-qrbox" style="width:52px;height:52px"></span><small>' + H(r.qr) + '</small></span></div>' +
      '<div class="disc">本报告为' + H(r.system) + '设备运行诊断记录，非消防设施检测报告，不作为消防验收、备案或行政执法依据。</div>' +
      '<div class="xc-rep-metrics">' +
      [['设备总数', s.devices], ['运行正常', s.normalDevs], ['异常设备', s.abnormalDevs], ['诊断项', s.items], ['异常项', s.abnormalItems]].map(function (x, i) {
        return '<div class="m ' + (i === 4 && s.abnormalItems ? 'bad' : '') + '"><b>' + x[1] + '</b><span>' + x[0] + '</span></div>';
      }).join('') + '</div></div>';
  }
  function conclusionSec(r, s, plain) {
    var ab = [];
    r.devices.forEach(function (d) { d.items.forEach(function (x) { if (x.result !== '正常') ab.push({ d: d, x: x }); }); });
    return '<div class="xc-rep-sec" id="repSec-summary"><div class="h">诊断结论与异常汇总 <span class="sub">诊断系统：' + H(r.system) + '</span></div>' +
      '<div class="sum">诊断共 ' + s.devices + ' 台设备、 ' + s.items + ' 项诊断项， ' + H(s.conclusion) + '</div>' +
      '<div class="xc-muted" style="margin:4px 0 10px">' + (s.abnormalItems ? '存在 ' + s.abnormalItems + ' 项实测值超出标准范围，已在下方异常明细列出。' : '各诊断项实测值均在标准范围内。') + '</div>' +
      '<div class="xc-sec-title">结论摘要</div><table class="xc-mini-tbl"><thead><tr><th style="width:52px">序号</th><th>设备</th><th>结论</th><th style="width:90px">状态</th></tr></thead><tbody>' +
      r.devices.map(function (d, i) { return '<tr><td>' + String(i + 1).padStart(2, '0') + '</td><td>' + H(d.name) + '</td><td>' + (d.abnormal ? '存在 ' + d.abnormal + ' 项异常，建议重点关注' : '各诊断项实测值均在标准范围内，可继续投运') + '</td><td>' + U.tag(d.status, d.status === '正常' ? 'green' : 'red') + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<div class="xc-sec-title" style="margin-top:12px">异常明细</div>' +
      (ab.length ? '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th>设备</th><th>诊断项</th><th>标准值</th><th>实测值</th><th>结果</th><th>采集时间</th><th>操作</th></tr></thead><tbody>' +
        ab.map(function (o) { return '<tr><td>' + H(o.d.name) + '</td><td>' + H(o.x.name) + '</td><td>' + H(o.x.std) + '</td><td class="xc-red">' + H(o.x.value + ' ' + o.x.unit) + '</td><td>' + U.tag(o.x.result, 'red') + '</td><td>' + H(o.x.time) + '</td>' + (plain ? '' : '<td class="ops"><a data-act="diag-focus-dev" data-id="' + o.d.deviceId + '">定位设备明细</a></td>') + '</tr>'; }).join('') + '</tbody></table></div>'
        : '<div class="xc-rep-empty">本次诊断无异常项目，各项实测值均在标准范围内。</div>') +
      '</div>';
  }
  function timelineSec(r) {
    return '<div class="xc-rep-sec" id="repSec-timeline"><div class="h">诊断过程时间轴</div>' +
      '<div class="xc-flex" style="margin-bottom:8px"><span class="xc-tag green">运行中</span><span class="xc-tag gray">已停止</span><span class="sp"></span><span class="xc-muted">启动通道：' + H(r.channel) + '　操作人：' + H(r.operator) + '</span></div>' +
      '<div class="xc-rep-tl"><div class="lbl">设备</div>' + r.devices.map(function (d, i) {
        return '<div class="row"><span class="nm">' + H(d.name) + '</span><span class="bar"><i style="left:' + (i % 4) * 3 + '%;width:' + (86 - (i % 3) * 4) + '%"></i></span><span class="tm">' + H(d.start.slice(11)) + ' → ' + H(d.end.slice(11)) + '</span></div>';
      }).join('') +
      '<div class="tl-axis"><span>' + r.runStart.slice(11) + '</span><span>' + r.genTime.slice(11) + '</span><span>12:57</span><span>12:58</span><span>12:59</span></div>' +
      '<div class="xc-muted" style="font-size:11px;margin-top:4px">本次诊断持续 ' + H(r.duration) + '；时间轴按设备逐条展示，与设备明细采集时刻一致</div></div></div>';
  }
  function summarySec(r) {
    var charts = D.diagItemDefs.filter(function (x) { return x.chart; });
    return '<div class="xc-rep-sec" id="repSec-overview"><div class="h">设备运行汇总 <span class="sub">诊断系统：' + H(r.system) + '</span></div>' +
      '<div class="xc-flex" style="margin-bottom:8px"><span class="xc-muted">按诊断项汇聚本周期全部设备的实时采样曲线</span><span class="sp"></span><span class="xc-tag blue">' + charts.length + '/' + charts.length + ' 条</span><span class="xc-muted">单位：KW · A · V · MPa</span></div>' +
      '<div class="xc-rep-charts">' + charts.map(function (x, i) {
        return '<div class="ch"><div class="t">' + H(x.name) + '<span>' + H(x.axis) + '</span></div>' + spark(i + 1) + axisRow('时间（采样时刻）') + '</div>';
      }).join('') + '</div></div>';
  }
  function devSec(r, focusId, plain) {
    var devs = focusId ? r.devices.filter(function (d) { return d.deviceId === focusId; }) : r.devices;
    if (!devs.length) devs = r.devices;
    return '<div class="xc-rep-sec" id="repSec-detail"><div class="h">设备明细 <span class="sub">诊断系统：' + H(r.system) + ' · 共 ' + devs.length + ' 台设备</span></div>' +
      devs.map(function (d) {
        return '<div class="xc-rep-dev" id="repDev-' + d.deviceId + '"><div class="dh"><b>设备明细 · ' + H(d.name) + '</b>' +
          '<span class="xc-tag blue">' + d.items.length + ' 项</span><span class="xc-tag ' + (d.abnormal ? 'red' : 'green') + '">' + d.abnormal + ' 项异常</span>' +
          '<span>状态：' + U.tag(d.status, d.status === '正常' ? 'green' : 'red') + '</span><span class="sp"></span>' +
          (plain ? '' : '<button class="xc-btn sm" data-act="diag-focus-dev" data-id="' + d.deviceId + '">只看这台</button>' +
          '<button class="xc-btn sm" data-act="diag-dev-detail" data-id="' + d.deviceId + '">设备台账详情</button>') + '</div>' +
          '<div class="dm"><span>开始时间 ' + H(d.start) + '</span><span>结束时间 ' + H(d.end) + '</span><span>启动通道 ' + H(d.channel) + '</span><span>操作人 ' + H(d.operator) + '</span><span>编号 ' + H(d.code) + '</span><span>位置 ' + H(d.loc) + '</span></div>' +
          '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th>诊断项</th><th style="width:110px">标准值</th><th style="width:130px">实测值</th><th style="width:110px">结果</th><th style="width:170px">采集时间</th></tr></thead><tbody>' +
          d.items.map(function (x) {
            return '<tr><td>' + H(x.name) + '</td><td>' + H(x.std) + '</td><td class="' + (x.result !== '正常' ? 'xc-red xc-b' : '') + '">' + H(x.value + (x.unit ? ' ' + x.unit : '')) + '</td><td>' + U.tag(x.result, x.result === '正常' ? 'green' : 'red') + '</td><td>' + H(x.time) + '</td></tr>' +
              (x.chart ? '<tr class="chartrow"><td colspan="5"><div class="ch"><div class="t">实时数据 单位：' + H(x.unit) + '<span>' + H(x.axis) + '</span></div>' + spark(x.name.length + d.name.length, x.result !== '正常' ? 'red' : '') + axisRow('时间（采样时刻）') + '</div></td></tr>' : '');
          }).join('') + '</tbody></table></div></div>';
      }).join('') + '</div>';
  }
  function applySec(r, s) {
    var abn = r.devices.filter(function (d) { return d.abnormal; });
    return '<div class="xc-rep-sec" id="repSec-apply"><div class="h">报告应用 <span class="sub">设备 + 巡检 + 诊断 + 报告联合应用</span></div>' +
      chainHtml('rpt') +
      '<div class="xc-kv" style="grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:10px">' +
      '<div><span class="k">冻结周期：</span>' + r.cycleFrom + ' ~ ' + r.cycleTo + '</div>' +
      '<div><span class="k">冻结时间：</span>' + H(r.freezeTime) + '</div>' +
      '<div><span class="k">异常设备：</span><b class="' + (abn.length ? 'xc-red' : '') + '">' + abn.length + ' 台</b></div></div>' +
      '<div class="xc-flex" style="flex-wrap:wrap;gap:8px">' +
      '<button class="xc-btn sm" data-act="diag-export" data-id="' + r.id + '">导出本报告</button>' +
      '<button class="xc-btn sm" data-act="diag-history" data-id="' + r.id + '">历史版本对比</button>' +
      '<button class="xc-btn sm" data-act="diag-qr">扫码查看电子报告</button>' +
      '<button class="xc-btn sm" data-act="diag-focus-all">查看全部设备明细</button>' +
      '<button class="xc-btn pri sm" data-act="diag-to-patrol" data-id="' + r.id + '"' + (abn.length ? '' : ' disabled') + '>异常项带入巡检（' + abn.length + ' 台）</button></div>' +
      '<div class="xc-tip" style="margin-top:10px"><span class="i">i</span><span>诊断异常项可作为巡检重点关注与参考值：数值类带实测值、单位与采集时间，状态类只给状态描述；不自动填写检查结果、不自动判定合格，现场确认结果为准。报告结论不作为消防验收、备案或行政执法依据。</span></div></div>';
  }
  function reportHtml(r, focusId) {
    var s = D.diagSummary(r);
    var nav = [['head', '报告头'], ['summary', '诊断结论与异常汇总'], ['timeline', '诊断过程时间轴'], ['overview', '设备运行汇总'], ['detail', '设备明细'], ['apply', '报告应用']];
    return '<div class="xc-toolbar"><button class="xc-btn pri sm" data-act="diag-to-list">‹ 返回报告列表</button>' +
      '<span class="xc-b">' + H(r.no) + '</span><span class="xc-muted">报告按项目 + 固定周期冻结，' + s.devices + ' 台设备 / ' + s.items + ' 项诊断项</span><span class="sp"></span>' +
      '<button class="xc-btn sm" data-act="diag-export" data-id="' + r.id + '">导出报告</button><button class="xc-btn pri sm" data-act="diag-to-ledger">返回设备台账</button></div>' +
      '<div class="xc-rep-nav">' + nav.map(function (x) { return '<span class="t" data-act="diag-section" data-v="' + x[0] + '">' + x[1] + '</span>'; }).join('') + '</div>' +
      '<div class="xc-rep"><div id="repSec-head">' + reportHead(r, s) + '</div>' +
      '<div class="xc-rep-focus"><span class="ttl">单设备查看方式</span>' +
      '<span class="xc-muted">本报告覆盖 ' + s.devices + ' 台设备，按设备视角筛选后只展示该台设备的诊断明细；也可用台账主键从列表 / 详情页直接定位。</span>' +
      '<select class="xc-sel" style="width:220px" data-change="diag-focus"><option value="">全部设备（' + s.devices + ' 台）</option>' +
      r.devices.map(function (d) { return '<option value="' + d.deviceId + '"' + (focusId === d.deviceId ? ' selected' : '') + '>' + H(d.name) + ' · ' + H(d.code) + '</option>'; }).join('') + '</select>' +
      (focusId ? '<button class="xc-btn sm" data-act="diag-focus-all">恢复全部设备</button>' : '') + '</div>' +
      conclusionSec(r, s) + timelineSec(r) + summarySec(r) + devSec(r, focusId) + applySec(r, s) + '</div>';
  }

  /* v4.0 意见 18：台账「诊断报告」直达报告预览，内容原样沿用 PDF，多台设备只显示当前设备 */
  function previewHtml(r, deviceId) {
    var dev = r.devices.filter(function (x) { return x.deviceId === deviceId; })[0] || r.devices[0];
    var one = Object.assign({}, r, { devices: dev ? [dev] : [] });
    var s = D.diagSummary(one);
    return '<div class="xc-v42-rep-page"><div class="xc-v42-rep-top"><div class="l"><b>' + H(r.name) + '</b>' +
      '<span>报告编号 ' + H(r.no) + ' · ' + H(r.project) + ' · ' + H(r.genTime) + '</span></div><span class="sp"></span>' +
      '<button class="xc-btn pri sm" data-act="diag-back-list">返回列表</button>' +
      '<button class="xc-btn pri sm" data-act="diag-print">打印/导出</button></div>' +
      '<div class="xc-rep"><div id="repSec-head">' + reportHead(one, s) + '</div>' +
      conclusionSec(one, s, true) + timelineSec(one) + summarySec(one) + devSec(one, '', true) + '</div></div>';
  }

  /* ---------- 发起诊断（模拟冻结周期数据） ---------- */
  function runHtml() {
    var st = sub().diagRun || (sub().diagRun = { system: D.diagSystems[0], cycle: '', src: 'filter', devices: [] });
    var cand = st.src === 'selected' ? A.selectedDevices() : st.src === 'filter' ? A.filtered() : D.devices;
    return chainHtml('diag') +
      '<div class="xc-toolbar"><button class="xc-btn pri sm" data-act="diag-to-list">‹ 返回报告列表</button><span class="xc-b">发起设备运行诊断</span><span class="sp"></span><button class="xc-btn pri sm" data-act="diag-to-ledger">返回设备台账</button></div>' +
      '<div class="xc-panel" style="box-shadow:none"><div style="padding:12px">' +
      '<div class="xc-tip"><span class="i">i</span><span>诊断以「项目 + 某个固定周期」为单位：选定周期后冻结该周期内全部设备的运行数据，生成一份覆盖多台设备的诊断报告，不为单台设备单独出报告。诊断完成后返回发起时的设备台账位置，筛选条件保留。</span></div>' +
      '<div class="xc-fm">' +
      '<div class="xc-fi req"><label>项目</label><div class="ctl"><select class="xc-sel" data-change="diag-run-set" data-k="project"><option>云南诺盾消防展会 / 办公室项目StringId</option></select></div></div>' +
      '<div class="xc-fi req"><label>诊断系统</label><div class="ctl"><select class="xc-sel" data-change="diag-run-set" data-k="system">' + D.diagSystems.map(function (x) { return '<option' + (st.system === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="xc-fi req"><label>固定周期</label><div class="ctl"><select class="xc-sel" data-change="diag-run-set" data-k="cycle">' + opts(['周诊断 2026-12-07 ~ 2026-12-13', '月诊断 2026-12-01 ~ 2026-12-31', '季诊断 2026-10-01 ~ 2026-12-31'], st.cycle, '请选择诊断周期') + '</select></div></div>' +
      '<div class="xc-fi"><label>启动通道</label><div class="ctl"><select class="xc-sel"><option>电脑端</option><option>移动端</option></select></div></div>' +
      '<div class="xc-fi"><label>操作人</label><div class="ctl"><select class="xc-sel">' + D.owners.map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select></div></div>' +
      '</div><div class="xc-hr"></div><div class="xc-sec-title">设备范围 <span class="sub">冻结时按下列设备清单快照定格，报告生成后不随台账改写</span></div>' +
      '<div class="xc-flex" style="margin-bottom:10px;flex-wrap:wrap">' +
      [['filter', '当前筛选结果（' + A.filtered().length + ' 台）'], ['selected', '已勾选设备（' + A.selectedDevices().length + ' 台）'], ['all', '项目全部设备（' + D.devices.length + ' 台）']].map(function (x) {
        return '<label class="xc-radio"><input type="radio" name="diagSrc" data-change="diag-run-src" data-v="' + x[0] + '" ' + (st.src === x[0] ? 'checked' : '') + '>' + x[1] + '</label>';
      }).join('') + '</div>' +
      '<div class="xc-tbl-wrap" style="max-height:220px"><table class="xc-tbl"><thead><tr><th>设备名称</th><th>设备编号</th><th>设备分类</th><th>建筑楼层</th><th>安装位置</th><th>已有诊断报告</th></tr></thead><tbody>' +
      (cand.length ? cand.slice(0, 20).map(function (d) { var has = D.hasDiag(d.id); return '<tr><td>' + H(d.name) + '</td><td>' + H(d.code) + '</td><td>' + H(d.catName) + '</td><td>' + H(d.building + '/' + d.floor) + '</td><td>' + H(d.loc) + '</td><td>' + U.tag(has ? '有报告' : '未诊断', has ? 'green' : 'orange') + '</td></tr>'; }).join('') : '<tr><td colspan="6">' + U.empty('请先勾选设备或调整筛选条件') + '</td></tr>') + '</tbody></table></div>' +
      '<div class="xc-flex" style="margin-top:10px"><span class="info">入选 ' + cand.length + ' 台 · 预计 ' + (cand.length * D.diagItemDefs.length) + ' 项诊断项</span><span class="sp"></span>' +
      '<button class="xc-btn" data-act="diag-to-list">取消</button><button class="xc-btn pri" data-act="diag-run-ok">冻结周期数据并发起诊断</button></div>' +
      '</div></div>';
  }

  /* ---------- 渲染 ---------- */
  function render() {
    var s = sub();
    // 从台账 / 详情带设备主键进入：自动打开报告并定位到该设备明细
    if (s.diagTarget) {
      var t = s.diagTarget; s.diagTarget = null;
      if (t.run) { s.diagView = 'run'; s.diagRun = { system: D.diagSystems[0], cycle: '', src: 'selected', devices: [t.deviceId] }; }
      else {
        var hit = D.diagOf(t.deviceId, t.reportId);
        if (hit) { s.diagPreview = t.deviceId; s.diagReportId = hit.report.id; }
        else { s.diagView = 'run'; s.diagRun = { system: D.diagSystems[0], cycle: '', src: 'selected', devices: [t.deviceId] }; U.toast('该设备暂无冻结周期内的诊断报告，已转入「去诊断」', 'warn'); }
      }
    }
    var view = s.diagView || 'list';
    var r = D.diagReports.filter(function (x) { return x.id === s.diagReportId; })[0] || D.diagReports[0];
    if (s.diagPreview) {
      $('#page-diagnosis').innerHTML = previewHtml(r, s.diagPreview);
      return;
    }
    var body = view === 'report' ? reportHtml(r, s.diagFocus) : view === 'run' ? runHtml() : listHtml();
    $('#page-diagnosis').innerHTML = '<div class="xc-panel"><div class="xc-panel-hd">设备运行诊断 <span class="sub">数据报表 → 设备运行诊断 · 按项目 + 固定周期冻结</span>' +
      '<span class="sp"></span><span class="xc-muted" style="font-weight:400">报告字段、版式、结论与《设备诊断报告详情》一致</span>' +
      '<button class="xc-btn pri sm" data-act="diag-back2">‹ 返回设备台账（保留筛选条件）</button></div>' +
      '<div style="padding:10px 12px">' + body + '</div></div>';
  }
  w.PAGE_diagnosis = { render: render, reportHtml: reportHtml, listHtml: listHtml, runHtml: runHtml, chainHtml: chainHtml };

  /* ---------- 交互 ---------- */
  A.on('diag-open', function (ds) { sub().diagView = 'report'; sub().diagReportId = ds.id; sub().diagFocus = ''; A.refresh(); U.toast('已打开冻结周期诊断报告，字段与版式沿用现有报告'); });
  A.on('diag-devices', function (ds) { sub().diagView = 'report'; sub().diagReportId = ds.id; sub().diagFocus = ''; A.refresh(); U.toast('已定位到「设备明细」，可切换设备视角查看单台'); });
  A.on('diag-to-list', function () { sub().diagView = 'list'; sub().diagFocus = ''; sub().diagPreview = ''; A.refresh(); });
  A.on('diag-device-clear', function () { sub().diagDeviceFilter = ''; sub().diagPage = 1; A.refresh(); U.toast('已恢复全部周期诊断报告'); });
  A.on('diag-all', function (ds, ev) {
    sub().diagCardSel = ev.target.checked ? reportRows().map(function (r) { return r.id; }) : [];
    A.refresh(); U.toast(ev.target.checked ? '已全选当前设备的诊断报告' : '已取消全选');
  });
  A.on('diag-card-sel', function (ds, ev) {
    var a = sub().diagCardSel = sub().diagCardSel || [];
    if (ev.target.checked) { if (a.indexOf(ds.id) < 0) a.push(ds.id); }
    else sub().diagCardSel = a.filter(function (x) { return x !== ds.id; });
  });
  A.on('diag-merge-print', function () {
    var a = sub().diagCardSel || [];
    if (!a.length) return U.toast('请先勾选要合订印刷的诊断报告', 'warn');
    U.toast('已将 ' + a.length + ' 份报告合并打印（合订印刷）');
  });
  A.on('diag-card-del', function (ds) {
    var r = D.diagReports.filter(function (x) { return x.id === ds.id; })[0];
    if (!r) return U.toast('报告不存在或已删除', 'warn');
    U.modal({ title: '删除诊断报告', width: 'w-sm',
      body: '<div class="xc-tip err"><span class="i">!</span><span>请确认是否删除报告 <b>' + H(r.name) + '</b>（' + H(r.no) + '），删除后无法恢复。</span></div>',
      footer: '<button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn danger" data-act="diag-card-del-ok">确认删除</button>' });
    A.set('diag-card-del-ok', function () {
      D.diagReports = D.diagReports.filter(function (x) { return x.id !== ds.id; });
      sub().diagCardSel = (sub().diagCardSel || []).filter(function (x) { return x !== ds.id; });
      U.close(); A.refresh(); U.toast('已删除诊断报告 ' + r.no);
    });
  });
  A.on('diag-back-list', function () {
    sub().diagPreview = ''; sub().diagView = 'list';
    if (sub().diagDeviceFilter) { A.refresh(); U.toast('已返回该设备的诊断列表'); }
    else A.go('ledger');
  });
  A.on('diag-print', function () { U.toast('已生成报告打印 / 导出文件'); });
  A.on('diag-device-preview', function (ds) {
    var dev = sub().diagDeviceFilter;
    sub().diagPreview = dev; sub().diagReportId = ds.id; sub().diagTarget = null;
    A.refresh(); U.toast('已进入报告预览，只展示当前这台设备的明细');
  });
  A.on('diag-back-ledger', function () { sub().diagPreview = ''; A.go('ledger'); });
  A.on('diag-to-ledger', function () { A.go('ledger'); U.toast('已返回发起时的设备台账位置，筛选条件保留'); });
  A.on('diag-to-insp', function () { A.go('inspection'); });
  A.on('diag-back2', function () { A.go('ledger'); U.toast('诊断完成已返回发起时的设备台账位置，筛选条件保留'); });
  A.on('diag-section', function (ds) { var el = $('#repSec-' + ds.v); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); else if (el) el.classList.add('flash'); });
  A.on('diag-focus', function (ds, ev) { sub().diagFocus = ev.target.value; A.refresh(); U.toast(ev.target.value ? '已切换为该台设备的报告明细' : '已恢复显示全部设备明细'); });
  A.on('diag-focus-dev', function (ds) { sub().diagFocus = ds.id; A.refresh(); var el = $('#repDev-' + ds.id); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); U.toast('已按设备台账主键定位到报告内该设备明细'); });
  A.on('diag-focus-all', function () { sub().diagFocus = ''; A.refresh(); U.toast('已恢复显示全部设备明细'); });
  A.on('diag-dev-detail', function (ds) { A.go('detail', { deviceId: ds.id }); });
  A.on('diag-filter', function (ds, ev) { var f = sub().diagFilter = sub().diagFilter || {}; f[ds.k] = ev.target.value; });
  A.on('diag-query', function () { sub().diagPage = 1; A.refresh(); U.toast('已按项目 / 诊断系统 / 固定周期筛选报告'); });
  A.on('diag-clear', function () { sub().diagFilter = {}; sub().diagPage = 1; A.refresh(); U.toast('已清除筛选条件'); });
  A.on('diag-pg', function (ds) { sub().diagPage = Math.max(1, Number(ds.p) || 1); A.refresh(); });
  A.on('diag-pg-size', function (ds, ev) { sub().diagSize = parseInt(ev.target.value); sub().diagPage = 1; A.refresh(); });
  A.on('diag-export', function (ds) {
    var r = D.diagReports.filter(function (x) { return x.id === ds.id; })[0] || D.diagReports[0];
    F.addExportRecord('设备运行诊断报告', r.no + ' · ' + r.cycleFrom + ' ~ ' + r.cycleTo, '报告结论汇总 / 异常明细 / 设备明细');
    U.toast('已导出报告 ' + r.no + '，并生成一条导出记录');
  });
  A.on('diag-qr', function () { U.toast('扫码手机查看电子报告：报告二维码只用于查看电子报告，不承载巡检任务发起', 'info'); });
  A.on('diag-history', function (ds) {
    var r = D.diagReports.filter(function (x) { return x.id === ds.id; })[0] || D.diagReports[0];
    U.drawer({ title: '历史版本对比 · ' + r.system, width: 'w-lg',
      body: '<div class="xc-tip"><span class="i">i</span><span>按项目 + 同一诊断系统对比相邻固定周期的异常项变化；历史版本只读、不覆盖，报告内数据保持冻结时点快照。</span></div>' +
        '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th>版本</th><th>报告编号</th><th>固定周期</th><th>设备数</th><th>诊断项</th><th>异常项</th><th>结论</th><th>操作</th></tr></thead><tbody>' +
        D.diagReports.filter(function (x) { return x.system === r.system || x.id === r.id; }).map(function (x) { var s = D.diagSummary(x); return '<tr><td>' + H(x.version) + '</td><td>' + H(x.no) + '</td><td>' + x.cycleFrom + ' ~ ' + x.cycleTo + '</td><td>' + s.devices + '</td><td>' + s.items + '</td><td class="' + (s.abnormalItems ? 'xc-red' : '') + '">' + s.abnormalItems + '</td><td>' + U.tag(s.conclusion, s.abnormalItems ? 'red' : 'green') + '</td><td class="ops"><a data-act="diag-open" data-id="' + x.id + '">查看</a></td></tr>'; }).join('') + '</tbody></table></div>',
      footer: '<button class="xc-btn" data-act="drawer-close">关闭</button>' });
  });
  A.on('diag-to-patrol', function (ds) {
    var r = D.diagReports.filter(function (x) { return x.id === ds.id; })[0] || D.diagReports[0];
    var ids = r.devices.filter(function (d) { return d.abnormal; }).map(function (d) { return d.deviceId; });
    if (!ids.length) return U.toast('本报告无异常项，不需要带入巡检', 'info');
    F.patrolTask({ deviceIds: ids, from: '诊断报告 ' + r.no + ' · 异常项带入巡检', src: 'diagnosis' });
  });
  A.on('diag-run-open', function () { sub().diagView = 'run'; A.refresh(); });
  A.on('diag-run-set', function (ds, ev) { var st = sub().diagRun = sub().diagRun || {}; st[ds.k] = ev.target.value; });
  A.on('diag-run-src', function (ds, ev) { if (!ev.target.checked) return; var st = sub().diagRun = sub().diagRun || {}; st.src = ds.v; A.refresh(); });
  A.on('diag-run-ok', function () {
    var st = sub().diagRun || {};
    var cand = st.src === 'selected' ? A.selectedDevices() : st.src === 'filter' ? A.filtered() : D.devices;
    if (!st.cycle) return U.toast('请选择固定诊断周期', 'warn');
    if (!cand.length) return U.toast('请先勾选设备或调整筛选条件', 'warn');
    var seed = D.diagReports[0];
    var r = {
      id: 'DR' + Date.now().toString().slice(-6), no: 'ZD-000282-' + D.TODAY.replace(/-/g, '') + '-' + String(D.diagReports.length + 1).padStart(3, '0'),
      name: (st.system || seed.system) + '设备运行诊断', company: seed.company,
      project: seed.project, subProject: seed.subProject, addr: seed.addr, system: st.system || seed.system,
      cycleName: st.cycle, cycleFrom: D.TODAY, cycleTo: D.shift(6),
      freezeTime: D.dt(0, 12), genTime: D.dt(0, 12), diagStart: D.dt(0, 12), diagEnd: D.dt(0, 12),
      runStart: D.dt(0, 12), runEnd: D.dt(0, 12), duration: '1 分 25 秒',
      channel: '电脑端', operator: '业主1114', publisher: '黄钰琳', status: '待发布', version: 'V7.0', qr: seed.qr,
      devices: cand.slice(0, 12).map(function (d) {
        return { deviceId: d.id, name: d.name, code: d.code, catName: d.catName, loc: d.building + ' / ' + d.floor + ' / ' + d.loc,
          start: D.dt(0, 12), end: D.dt(0, 12), duration: '1 分 25 秒', channel: '电脑端', operator: '业主1114',
          items: D.diagItemDefs.map(function (x) { return { name: x.name, std: x.std, value: x.value, unit: x.unit, result: '正常', time: D.dt(0, 12), chart: x.chart, axis: x.axis, type: x.unit ? '数值' : '状态' }; }),
          abnormal: 0, status: '正常' };
      })
    };
    D.diagReports.unshift(r);
    sub().diagView = 'report'; sub().diagReportId = r.id; sub().diagFocus = '';
    A.refresh(); U.toast('诊断完成：已冻结「' + st.cycle + '」内 ' + r.devices.length + ' 台设备数据并生成报告 ' + r.no);
  });

  /* ---------- 统一入口：台账 / 详情 / 卡片经此进入报告 ---------- */
  F.goDiagnosis = function (deviceId, opts) {
    opts = opts || {};
    var hits = D.diagListOf(deviceId);
    if (opts.run || opts.mode === 'run') {
      sub().diagPrefill = { project: '云南诺盾消防展会', system: D.diagSystems[0] };
      sub().diagFilter = {}; sub().diagDeviceFilter = '';
      sub().diagPreview = ''; sub().diagView = 'run'; sub().diagTarget = null;
      A.go('diagnosis'); U.toast('已进入「数据报表 → 设备运行诊断」，可发起诊断'); return;
    }
    /* v4.2 补充：选择界面显式指定去向，未指定时仍按原判存口径自动分流 */
    if (opts.mode === 'list' && hits.length) {
      sub().diagDeviceFilter = deviceId; sub().diagView = 'list'; sub().diagPreview = '';
      sub().diagPage = 1; sub().diagFilter = {}; sub().diagTarget = null;
      U.toast('已进入设备诊断列表，仅显示与该设备相关的 ' + hits.length + ' 份报告');
      A.go('diagnosis'); return;
    }
    if (opts.mode === 'preview' && hits.length) {
      sub().diagPreview = deviceId; sub().diagReportId = hits[0].report.id; sub().diagTarget = null;
      sub().diagView = 'report'; sub().diagDeviceFilter = deviceId;
      U.toast('已进入报告预览，只展示当前这台设备的明细');
      A.go('diagnosis'); return;
    }
    /* v4.1 意见 6：点击时才判存，无报告给提示 + 去诊断按钮 */
    if (!hits.length) {
      U.toast('当前设备还未记录冻结诊断数据', 'warn');
      U.modal({ title: '暂无诊断报告', width: 'w-sm',
        body: '<div class="xc-tip warn"><span class="i">!</span><span>当前设备还未记录冻结诊断数据。可前往「数据报表 → 设备运行诊断」发起诊断，冻结周期数据后即可查看报告。</span></div>',
        footer: '<span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="diag-go-run">去诊断</button>' });
      A.set('diag-go-run', function () {
        U.close();
        sub().diagPrefill = { project: '云南诺盾消防展会', system: D.diagSystems[0] };
        sub().diagFilter = {}; sub().diagDeviceFilter = '';
        sub().diagPreview = ''; sub().diagView = 'run'; sub().diagTarget = null;
        A.go('diagnosis'); U.toast('已进入「数据报表 → 设备运行诊断」，可发起诊断');
      });
      return;
    }
    if (hits.length === 1) {
      sub().diagPreview = deviceId; sub().diagReportId = hits[0].report.id; sub().diagTarget = null;
      A.go('diagnosis'); return;
    }
    sub().diagDeviceFilter = deviceId; sub().diagView = 'list'; sub().diagPreview = '';
    sub().diagPage = 1; sub().diagFilter = {}; sub().diagTarget = null;
    U.toast('该设备有 ' + hits.length + ' 次诊断，已筛选为仅当前设备相关的报告');
    A.go('diagnosis');
  };
  F.diagnosis = function (id) { F.goDiagnosis(id || A.state.deviceId); };

  U.notes.diagnosis = {
    page: ['档案-06 诊断报告按《设备诊断报告详情》现有口径展示：报告头、诊断结论与异常汇总、诊断过程时间轴、设备运行汇总、设备明细，字段与版式不改动。', 'v2.2 报告以「项目 + 某个固定周期」为单位，冻结周期内所有设备数据形成一份多设备报告；不为单台设备单独出报告。', '设备 + 巡检 + 诊断 + 报告联合应用：台账设备 → 巡检任务 → 周期诊断 → 冻结报告 → 异常项带回巡检，形成闭环。'],
    el: ['单设备查看：报告内「设备视角」切换只展示该台设备的诊断明细；从台账行内或详情页带设备台账主键进入时自动定位到该设备分区。', '诊断存在性校验：列表按是否有报告显示「诊断报告 / 去诊断」，点击时再次校验，无报告转入发起诊断，不显示空报告壳。', '报告结论不作为消防验收、备案或行政执法依据；报告二维码只用于查看电子报告。']
  };
})(window);
