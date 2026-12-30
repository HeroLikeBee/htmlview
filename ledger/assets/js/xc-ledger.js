/* ==========================================================================
   xc-ledger.js — 4.1 设备台账主界面与设备列表（台账-01 ~ 台账-07）
   ========================================================================== */
(function (w) {
  'use strict';
  var D = w.DB, A = w.APP, U = w.UI, $ = w.$, $$ = w.$$, H = w.h;
  var F = w.FLOW = w.FLOW || {};

  /* ---------- 统计卡 ---------- */
  function statsHtml() {
    var st = D.stats(), s = A.state;
    var cards = st.slice(0, 8).map(function (c) {
      var q = c.key === 'risk' ? '<span class="xc-q" data-act="risk-rule" title="查看当前生效的判定规则">?</span>' : '';
      return '<div class="xc-stat ' + (s.statKey === c.key ? 'on' : '') + (c.key === 'risk' ? ' hl' : '') + '" data-act="stat-click" data-key="' + c.key + '">' +
        '<div class="lb">' + H(c.label) + q + '</div><div class="vl">' + c.value + '</div>' +
        (c.key === 'risk' ? '<div class="xc-pop" id="riskPop"><b>风险设备 · 当前生效判定规则</b><br>近 30 天内已确认告警次数（误报 / 故障）≥ 3 次，<b>或</b> 历史更换 / 维修 ≥ 3 次；多条件取「或」，同一台只计一次。<br><span class="xc-muted">系统提供默认阈值（3 次 / 30 天），可在平台配置中按项目调整。</span></div>' : '') +
        '</div>';
    }).join('');
    return '<div class="xc-stats">' + cards + '</div>';
  }

  /* ---------- 左侧空间树（含系统分组，Q-09补 联动） ---------- */
  function spaceNodeInfo(node, parent) { return { id: node.id, name: node.name, type: node.type, parent: parent, path: (parent ? parent + ' / ' : '') + node.name }; }
  function findSpace(id, tree, parent) {
    for (var i = 0; i < tree.length; i++) {
      var n = tree[i], p = n.type === '建筑' ? parent : (parent || '');
      if (n.id === id) return spaceNodeInfo(n, n.type === '楼层' ? parent : '');
      if (n.children) { var r = findSpace(id, n.children, n.name); if (r) return r; }
    }
    return null;
  }
  function treeHtml() {
    var s = A.state, tab = s.treeTab;
    var body = '';
    if (tab === 'space') {
      var sel = s.spaceNode ? s.spaceNode.id : '';
      function nodes(list, depth, parent) {
        return list.map(function (n) {
          var nd = findSpace(n.id, D.spaceTree);
          var cnt = D.devices.filter(function (d) { return n.type === '项目' ? true : n.type === '建筑' ? d.building === n.name : d.building === parent && d.floor === n.name; }).length;
          return '<div class="nd ' + (sel === n.id ? 'on' : '') + '" style="padding-left:' + (8 + depth * 14) + 'px" data-act="tree-node" data-id="' + n.id + '">' +
            '<span class="ar">' + (n.children ? '▾' : '') + '</span><span class="i">' + (n.type === '项目' ? '▣' : n.type === '建筑' ? '▤' : '▢') + '</span>' +
            '<span>' + H(n.name) + '</span><span class="cnt">' + cnt + '</span></div>' +
            (n.children ? nodes(n.children, depth + 1, n.name) : '');
        }).join('');
      }
      body = '<div class="nd ' + (!sel ? 'on' : '') + '" data-act="tree-clear"><span class="ar"></span><span class="i">▦</span><span>全部设备</span><span class="cnt">' + D.devices.length + '</span></div>' + nodes(D.spaceTree, 0, '');
    } else {
      var f = A.state.filter;
      body = '<div class="nd ' + (!f.sysGroup ? 'on' : '') + '" data-act="grp-clear"><span class="ar"></span><span class="i">▦</span><span>全部分组</span><span class="cnt">' + D.devices.length + '</span></div>' +
        D.sysGroups.map(function (g) {
          var cnt = D.devices.filter(function (d) { return d.sysGroup === g && (!f.catId || d.catId === f.catId) && (!f.keyword || (d.name + d.code).indexOf(f.keyword) >= 0); }).length;
          return '<div class="nd ' + (f.sysGroup === g ? 'on' : '') + '" data-act="grp-node" data-name="' + g + '"><span class="ar"></span><span class="i">◇</span><span>' + g + '</span><span class="cnt">' + cnt + '</span></div>';
        }).join('');
    }
    return '<div class="xc-tree"><div class="tabs"><div class="' + (tab === 'space' ? 'on' : '') + '" data-act="tree-tab" data-tab="space">项目建筑空间</div><div class="' + (tab === 'group' ? 'on' : '') + '" data-act="tree-tab" data-tab="group">系统分组</div></div>' +
      '<div class="th"><span>' + (tab === 'space' ? '空间树' : '分组树') + '</span></div>' + body + '</div>';
  }

  /* ---------- 筛选区（v2：默认 5 项 + 就地展开的更多筛选） ---------- */
  function selOpts(arr, val, placeholder) {
    return '<option value="">' + H(placeholder || '请选择') + '</option>' + arr.map(function (x) { return '<option value="' + H(x) + '"' + (val === x ? ' selected' : '') + '>' + H(x) + '</option>'; }).join('');
  }
  function filterHtml() {
    var f = A.state.filter, s = A.state;
    var pts = s.spaceNode ? (D.pointDict[s.spaceNode.id] || []) : Object.keys(D.pointDict).reduce(function (a, k) { return a.concat(D.pointDict[k]); }, []);
    // 默认常驻 5 项
    var base = [
      '<div class="xc-f"><label>搜索</label><div class="ctl"><input class="xc-inp" id="fKeyword" data-input="f-keyword" placeholder="请输入关键词" value="' + H(f.keyword || '') + '"></div></div>',
      '<div class="xc-f"><label>选择分类</label><div class="ctl" id="fCatHost"></div></div>',
      '<div class="xc-f"><label>所属部门</label><div class="ctl" id="fDeptHost"></div></div>',
      '<div class="xc-f"><label>到期情况</label><div class="ctl"><select class="xc-sel" data-change="f-set" data-k="expState">' + selOpts(['正常', '即将到期', '已到期'], f.expState) + '</select></div></div>',
      '<div class="xc-f"><label>巡检状态</label><div class="ctl"><select class="xc-sel" data-change="f-set" data-k="patrolState">' + selOpts(['未安排', '待巡检', '巡检中', '已完成'], f.patrolState) + '</select></div></div>'
    ];
    // 其余条件收进「更多筛选」，点按钮就地展开，不弹窗
    var more = [
      '<div class="xc-f"><label>设备工作状态</label><div class="ctl"><select class="xc-sel" data-change="f-set" data-k="workStatus">' + selOpts(D.workStatuses, f.workStatus) + '</select></div></div>',
      '<div class="xc-f"><label>位置配置</label><div class="ctl"><select class="xc-sel" data-change="f-set" data-k="posCfg">' + selOpts(['已配置', '未配置', '待确认'], f.posCfg) + '</select></div></div>',
      '<div class="xc-f"><label>安装位置</label><div class="ctl"><select class="xc-sel" data-change="f-set" data-k="loc">' + selOpts(pts.slice(0, 20), f.loc, '请选择点位') + '</select></div></div>',
      '<div class="xc-f"><label>部门负责人</label><div class="ctl"><select class="xc-sel" data-change="f-set" data-k="owner">' + selOpts(D.owners, f.owner) + '</select></div></div>',
      '<div class="xc-f"><label>系统分组</label><div class="ctl"><select class="xc-sel" data-change="f-set" data-k="sysGroup">' + selOpts(D.sysGroups, f.sysGroup) + '</select></div></div>',
      '<div class="xc-f"><label>设备组</label><div class="ctl"><select class="xc-sel" data-change="f-set" data-k="groupId">' + selOpts(D.groups.map(function (g) { return g.name; }), f.groupId) + '</select></div></div>',
      '<div class="xc-f xc-v46-expf"><label>到期时间</label><div class="ctl"><div class="xc-range xc-v46-exprange" id="expRange"><span class="mini">起始</span><input type="date" id="expFrom" value="' + H(f.expFrom || '') + '" data-change="range-change" data-k="expRange"><span class="dash">—</span><span class="mini">结束</span><input type="date" id="expTo" value="' + H(f.expTo || '') + '" data-change="range-change" data-k="expRange"><span class="cal">▦</span></div></div></div>',
      '<div class="xc-f"><label>检查次数区间</label><div class="ctl"><div class="xc-range" id="cntRange"><span class="mini">最小</span><input type="number" id="cntMin" placeholder="最小值" value="' + H(f.ranges && f.ranges.replaceCnt ? f.ranges.replaceCnt.min : '') + '" data-input="range-input" data-k="replaceCnt"><span class="dash">—</span><span class="mini">最大</span><input type="number" id="cntMax" placeholder="最大值" value="' + H(f.ranges && f.ranges.replaceCnt ? f.ranges.replaceCnt.max : '') + '" data-input="range-input" data-k="replaceCnt"></div></div></div>',
      '<div class="xc-f"><label>设备更换频率</label><div class="ctl"><select class="xc-sel" data-change="f-set" data-k="checkStatus">' + selOpts(['高', '中', '低'], f.checkStatus) + '</select></div></div>'
    ];
    return '<div class="xc-filter"><div class="xc-filter-grid v2">' + base.join('') + '</div>' +
      '<div class="xc-filter-more ' + (s.filterMore ? 'on' : '') + '" id="fMore">' + more.join('') + '</div>' +
      '<div class="xc-filter-foot"><span style="flex:1"></span>' +
      '<button class="xc-btn ' + (s.filterMore ? 'more-on' : '') + '" data-act="more-filter">' + (s.filterMore ? '收起更多筛选 ▴' : '更多筛选 ▾') + '</button>' +
      '<button class="xc-btn" data-act="filter-clear">重置</button>' +
      '<button class="xc-btn pri" data-act="filter-query">🔍 查询</button></div></div>';
  }
  function condHtml() {
    var c = A.conds();
    if (!c.length) return '';
    return '<div class="xc-condbar"><span class="ttl">已选 ' + c.length + ' 个条件</span>' + c.map(function (x) {
      return '<span class="xc-chip"><span>' + H(x.label) + '</span><i data-act="cond-remove" data-k="' + x.k + '">×</i></span>';
    }).join('') + '<span class="xc-btn text sm" data-act="cond-clear">清空</span></div>';
  }

  /* ---------- 工具条（二维码收敛为单一任务入口） ---------- */
  function toolbarHtml() {
    var qrItems = [
      { label: '二维码任务（下载 / 打印）', act: 'qr-task' },
      '-',
      { label: '二维码打印记录', act: 'goto-printlog' }
    ];
    var expItems = [
      { label: '导出全部', act: 'export-do', data: 'data-type="all"' },
      { label: '导出已选结果', act: 'export-do', data: 'data-type="selected"' },
      '-',
      { label: '导出记录', act: 'goto-exportlog' }
    ];
    return '<div class="xc-toolbar"><div class="slot">' +
      '<button class="xc-btn pri" data-act="add-device">＋ 新增设备</button>' +
      '<span class="divider"></span>' +
      '<button class="xc-btn" data-act="quick-patrol">' + (A.state.selected.length ? '批量发起巡检' : '发起巡检') + '</button>' +
      '<span class="xc-drop"><button class="xc-btn" data-drop>二维码 ▾</button>' + U.dropmenu(qrItems) + '</span>' +
      '<button class="xc-btn" data-act="batch-import">批量导入</button>' +
      '<button class="xc-btn" data-act="batch-add">批量新增设备</button>' +
      '<span class="xc-v46-convwrap"><button class="xc-btn" data-act="ai-convert">模板AI转换</button>' +
      '<span class="xc-v46-convbadge" data-act="conv-tip" title="查看功能介绍">!</span></span>' +
      '<span class="xc-drop"><button class="xc-btn" data-drop>导出 ▾</button>' + U.dropmenu(expItems) + '</span>' +
      '</div><span class="sp"></span>' +
      '<div class="slot"><span class="xc-btn sm ' + (A.state.view === 'list' ? 'pri' : '') + '" data-act="view" data-v="list">列表</span><span class="xc-btn sm ' + (A.state.view === 'card' ? 'pri' : '') + '" data-act="view" data-v="card">卡片</span></div></div>';
  }
  function bulkbarHtml() {
    var n = A.state.selected.length, m = A.filtered().length;
    return '<div class="xc-bulkbar ' + (n ? 'on' : '') + '"><span class="n">已选 ' + n + ' 台 / 共 ' + m + ' 台</span>' +
      '<button class="xc-btn text sm" data-act="view-selected">查看已选</button><button class="xc-btn text sm" data-act="clear-sel">清空</button>' +
      (n > A.state.pageSize ? '<span class="xc-muted">已选 ' + n + ' 台（含本页外）</span>' : '') +
      '<span class="sp"></span><span class="dv"></span>' +
      '<button class="xc-btn sm" data-act="batch-modify">批量修改</button>' +
      '<button class="xc-btn sm" data-act="batch-expire">批量修改有效期</button>' +
      '<span class="dv"></span><button class="xc-btn sm danger" data-act="batch-delete">批量删除</button></div>';
  }

  /* ---------- 列表右上角齿轮（列设置） ---------- */
  function listHeadHtml() {
    return '<div class="xc-list-hd"><span></span>' +
      '<span class="xc-gear"><span class="g' + (A.state.colOpen ? ' on' : '') + '" data-act="col-cfg" title="列设置">⚙</span>' +
      '<div class="xc-colpop ' + (A.state.colOpen ? 'open' : '') + '" id="colPop">' +
        '<div class="hd">列设置 <span class="sp" style="flex:1"></span><span class="xc-b" id="colCount"></span><span class="x" data-act="col-close">×</span></div>' +
        '<div class="ops"><button class="xc-btn" data-act="col-default">恢复默认</button><button class="xc-btn pri" data-act="col-save">保存我的方案</button><span class="sp" style="flex:1"></span><span class="xc-muted" style="font-size:10px">仅影响当前用户呈现</span></div>' +
        '<div class="tip">列配置只改当前用户看到的列显隐与顺序，不改台账字段值、不影响其他用户与导出数据；拖拽 ⇅ 排序，勾选框控制显隐。</div>' +
        '<div class="lst"><div class="xc-collist" id="colList"></div></div></div></span></div>';
  }

  /* ---------- 列取值 ---------- */
  function cell(d, k) {
    switch (k) {
      case 'name': return '<a class="lk" data-act="dev-detail" data-id="' + d.id + '">' + H(d.name) + '</a>';
      case 'workStatus': return U.workTag(d);
      case 'expState': return U.expTag(d) + '<div class="xc-muted" style="font-size:10px;margin-top:2px">' + (d.expire || '—') + '</div>';
      case 'patrolState': return '<span class="lk" data-act="patrol-drawer" data-id="' + d.id + '">' + U.patrolTag(d) + '</span>';
      case 'buildingFloor': return H(d.building + ' / ' + d.floor);
      case 'posCfg': return d.posCfg === '已配置' ? U.tag('已配置', 'green') : U.tag(d.posCfg, 'orange');
      case 'lnglat': return d.lng ? H(d.lng + ', ' + d.lat) : '<span class="xc-muted">暂无坐标</span>';
      case 'photo': return d.photo ? '<span class="xc-pill blue">有照片</span>' : '<span class="xc-muted">—</span>';
      case 'groupNames': return d.groupIds.map(function (g) { var x = D.groups.filter(function (y) { return y.id === g; })[0]; return x ? '<span class="xc-pill">' + H(x.name) + '</span>' : ''; }).join(' ') || '<span class="xc-muted">—</span>';
      case 'code': return H(d.code);
      default: return H(d[k] == null || d[k] === '' ? '—' : d[k]);
    }
  }
  function cols() { return A.state.colKeys.map(function (k) { return { key: k, label: D.colLabel(k), sortable: k === 'expState' || k === 'patrolState' }; }); }
  /* v2.2 行内操作列重设计：诊断 / 画像 / 二维码提到常驻，发起巡检不再重复出现在行内 */
  /* v4.1 意见 6：列表不预先判存（避免逐台加载慢），统一显示「诊断报告」，点击时再校验 */
  function diagLink(d) {
    return '<a class="xc-diag has" data-act="row-diagnosis" data-id="' + d.id + '" title="点击查看该设备的冻结诊断报告；未记录时提示并转去诊断">诊断报告</a>';
  }
  function rowMenuItems(id) {
    var dt = 'data-id="' + id + '"';
    return [
      { label: '详情', act: 'dev-detail', data: dt }, { label: '编辑', act: 'row-edit', data: dt }, { label: '设备更换', act: 'row-replace', data: dt },
      { label: '发起工单', act: 'row-order', data: dt }, { label: '巡检任务清单', act: 'patrol-drawer', data: dt },
      { label: '修改有效期', act: 'row-expire', data: dt }, '-',
      { label: '删除', act: 'row-delete', red: true, data: dt }
    ];
  }
  function tableHtml() {
    var s = A.state, list = A.filtered();
    if (s.sortKey) list.sort(function (a, b) { var x = s.sortKey === 'expState' ? (a.expire || '9999') : D.patrolState(a); var y = s.sortKey === 'expState' ? (b.expire || '9999') : D.patrolState(b); return s.sortDir === 'desc' ? String(y).localeCompare(String(x)) : String(x).localeCompare(String(y)); });
    var total = list.length, pg = Math.min(s.pageNo, Math.max(1, Math.ceil(total / s.pageSize))), rows = list.slice((pg - 1) * s.pageSize, pg * s.pageSize);
    var c = cols();
    var head = U.tblHead(c.concat([{ key: 'ops', label: '操作', cls: 'freeze-r', width: 176 }]), { checked: rows.length > 0 && rows.every(function (d) { return A.isSel(d.id); }) });
    var body = rows.map(function (d, i) {
      return '<tr class="' + (A.isSel(d.id) ? 'sel' : '') + '">' +
        '<td class="c freeze-l"><input type="checkbox" data-act="check-one" data-id="' + d.id + '" ' + (A.isSel(d.id) ? 'checked' : '') + '></td>' +
        '<td class="c freeze-l2">' + ((pg - 1) * s.pageSize + i + 1) + '</td>' +
        c.map(function (cc) { return '<td class="' + (cc.key === 'name' ? 'freeze-l2' : '') + '" style="' + (cc.key === 'name' ? 'left:36px;position:sticky;z-index:2;box-shadow:1px 0 0 var(--xc-border-2);background:inherit' : '') + '">' + cell(d, cc.key) + '</td>'; }).join('') +
        '<td class="ops freeze-r">' + diagLink(d) +
        '<a data-act="row-portrait" data-id="' + d.id + '">画像</a><a data-act="qr-task" data-source="row" data-id="' + d.id + '">二维码</a>' +
        '<a data-act="row-more" data-id="' + d.id + '">更多 ▾</a></td></tr>';
    }).join('');
    return '<div class="xc-tbl-wrap"><table class="xc-tbl">' + head + '<tbody>' + body + '</tbody></table>' +
      (rows.length ? '' : U.empty('暂无设备台账信息', '<button class="xc-btn pri" data-act="add-device">新增设备</button>')) + '</div>' +
      U.pager(total, pg, s.pageSize);
  }
  function cardsHtml() {
    var list = A.filtered(), s = A.state;
    var pg = Math.min(s.pageNo, Math.max(1, Math.ceil(list.length / s.pageSize))), rows = list.slice((pg - 1) * s.pageSize, pg * s.pageSize);
    return '<div class="xc-cards">' + rows.map(function (d) {
      return '<div class="xc-dcard"><div class="t"><span>' + H(d.name) + '</span><span class="sp"></span>' + U.expTag(d) + '</div>' +
        '<div class="r"><span>设备编号</span><b>' + H(d.code) + '</b></div><div class="r"><span>建筑楼层</span><b>' + H(d.building + ' / ' + d.floor) + '</b></div>' +
        '<div class="r"><span>安装位置</span><b>' + H(d.loc) + '</b></div><div class="r"><span>工作状态</span><b>' + U.workTag(d) + '</b></div>' +
        '<div class="r"><span>巡检状态</span><b>' + U.patrolTag(d) + '</b></div><div class="r"><span>责任人</span><b>' + H(d.owner) + '</b></div>' +
        '<div class="ft"><span class="xc-muted">' + H(d.expire || '无到期时间') + '</span><span class="sp"></span>' +
        '<button class="xc-btn sm" data-act="row-diagnosis" data-id="' + d.id + '">' + (D.hasDiag(d.id) ? '诊断报告' : '去诊断') + '</button>' +
        '<button class="xc-btn sm" data-act="row-portrait" data-id="' + d.id + '">设备画像</button>' +
        '<button class="xc-btn sm" data-act="dev-detail" data-id="' + d.id + '">详情</button>' +
        '<button class="xc-btn sm" data-act="qr-task" data-source="row" data-id="' + d.id + '">二维码</button></div></div>';
    }).join('') + '</div>' + (rows.length ? '' : U.empty('暂无设备台账信息'));
  }

  /* ---------- 渲染 ---------- */
  function render() {
    var s = A.state;
    $('#page-ledger').innerHTML = '<div class="xc-panel"><div class="xc-panel-hd">设备列表<span class="sub">当前项目 · 云南诺盾消防展会</span></div>' +
      '<div class="xc-panel-bd" style="padding:8px 10px">' + statsHtml() + condHtml() +
      '<div class="xc-split">' + treeHtml() + '<div class="right">' + filterHtml() + toolbarHtml() + bulkbarHtml() + listHeadHtml() + (s.view === 'list' ? tableHtml() : cardsHtml()) + '</div></div>' +
      '</div></div>';
    // 带搜索的层级下拉 + 常用选择标签（v2）
    U.hierPick($('#fCatHost'), {
      tree: D.catTree, flat: D.catFlat, recentKey: 'cat', placeholder: '请选择分类', expandLevel: 0,
      value: (function () { var x = D.catFlat.filter(function (v) { return v.id === s.filter.catId; })[0]; return x ? x.path : ''; })(),
      quick: [
        { label: '点型感烟探测器', id: 'C211', value: '火灾自动报警系统 / 报警设备 / 点型感烟探测器' },
        { label: '手动报警按钮', id: 'C213', value: '火灾自动报警系统 / 报警设备 / 手动报警按钮' },
        { label: '室内消火栓', id: 'C311', value: '消防给水及灭火系统 / 消火栓系统 / 室内消火栓' },
        { label: '洒水喷头', id: 'C323', value: '消防给水及灭火系统 / 自动喷水灭火系统 / 洒水喷头' },
        { label: '应急照明灯', id: 'C411', value: '应急照明与疏散 / 应急照明 / 应急照明灯' }
      ],
      onSelect: function (x, path) { s.filter.catId = x ? x.id : ''; s.pageNo = 1; A.refresh(); U.toast('已锁定分类：' + path); }
    });
    U.hierPick($('#fDeptHost'), {
      tree: D.deptTree, flat: D.deptFlat, recentKey: 'dept', placeholder: '请选择部门', value: s.filter.dept || '', expandLevel: 0,
      quick: [
        { label: '机电一组', id: 'D11', value: '工程部 / 机电一组' },
        { label: '机电二组', id: 'D12', value: '工程部 / 机电二组' },
        { label: '消防监控中心', id: 'D21', value: '安全管理部 / 消防监控中心' },
        { label: '巡查组', id: 'D22', value: '安全管理部 / 巡查组' }
      ],
      onSelect: function (x, path) { s.filter.dept = path; s.pageNo = 1; A.refresh(); U.toast('已锁定部门：' + path); }
    });
    if (s.colOpen) F.colCfg(true);
  }
  w.PAGE_ledger = { render: render, tableHtml: tableHtml, statsHtml: statsHtml, cell: cell };

  /* ================= 交互 handler ================= */
  A.on('risk-rule', function (ds, ev) { ev.stopPropagation(); var p = $('#riskPop'); if (p) p.classList.toggle('open'); });
  A.on('stat-click', function (ds) {
    var s = A.state; s.statKey = s.statKey === ds.key ? '' : ds.key; s.filter.statKey = s.statKey; s.pageNo = 1;
    A.refresh(); U.toast(s.statKey ? '筛选区已回显该条件，列表与色标同步刷新' : '已取消统计卡筛选');
  });
  A.on('tree-tab', function (ds) { A.state.treeTab = ds.tab; A.refresh(); });
  A.on('tree-node', function (ds) {
    var nd = findSpace(ds.id, D.spaceTree); if (!nd) return U.toast('空间节点不存在或已被移除', 'warn'); A.state.spaceNode = nd; A.state.filter.space = nd;
    if (nd.type === '楼层') { A.state.filter.loc = ''; } // 切换节点后已选安装位置若不属于新节点则清空
    A.state.pageNo = 1; A.refresh(); U.toast('筛选区已回显「' + nd.path + '」，列表立即过滤');
  });
  A.on('tree-clear', function () { A.state.spaceNode = null; delete A.state.filter.space; A.state.filter.loc = ''; A.state.pageNo = 1; A.refresh(); U.toast('已清除空间条件，其余筛选条件保留'); });
  A.on('grp-node', function (ds) { A.state.filter.sysGroup = ds.name; A.state.pageNo = 1; A.refresh(); U.toast('分组数据已按筛选条件刷新，选中分组：' + ds.name); });
  A.on('grp-clear', function () { delete A.state.filter.sysGroup; A.state.pageNo = 1; A.refresh(); });
  A.on('f-keyword', function (ds, ev) { A.state.filter.keyword = ev.target.value; });
  A.on('f-set', function (ds, ev) { var k = ds.k, v = ev.target.value; if (v) A.state.filter[k] = v; else delete A.state.filter[k]; A.state.pageNo = 1; A.refresh(); });
  A.on('range-change', function () { var a = $('#expFrom').value, b = $('#expTo').value, r = $('#expRange'); if (a && b && a > b) { r.classList.add('err'); U.toast('起始日期不能晚于结束日期', 'warn'); return; } r.classList.remove('err'); A.state.filter.expFrom = a; A.state.filter.expTo = b; });
  A.on('range-input', function (ds, ev) {
    var k = ds.k, f = A.state.filter; f.ranges = f.ranges || {}; f.ranges[k] = f.ranges[k] || { min: '', max: '' };
    f.ranges[k][ev.target.id === 'cntMin' ? 'min' : 'max'] = ev.target.value;
    var r = $('#cntRange'), mn = Number($('#cntMin').value), mx = Number($('#cntMax').value);
    if ($('#cntMin').value && $('#cntMax').value && mn > mx) { r.classList.add('err'); U.toast('最小值不能大于最大值', 'warn'); } else r.classList.remove('err');
  });
  A.on('filter-query', function () {
    if ($('#expFrom').value && $('#expTo').value && $('#expFrom').value > $('#expTo').value) return U.toast('起始日期不能晚于结束日期，已标红且不执行查询', 'warn');
    if ($('#cntMin').value && $('#cntMax').value && Number($('#cntMin').value) > Number($('#cntMax').value)) return U.toast('最小值不能大于最大值，已标红且不执行查询', 'warn');
    A.state.pageNo = 1; A.refresh(); U.toast('已按条件查询，统计卡、列表、色标在同一次刷新内更新');
  });
  A.on('filter-clear', function () { A.state.filter = {}; A.state.spaceNode = null; A.state.statKey = ''; A.state.pageNo = 1; A.state.conds = []; A.refresh(); U.toast('已清除全部筛选条件（含空间路径、统计卡与已选条件），视图与列配置保留'); });
  A.on('filter-reset', function () { A.dispatch('filter-clear'); });
  A.on('more-filter', function () {
    A.state.filterMore = !A.state.filterMore; A.refresh();
    U.toast(A.state.filterMore ? '已展开更多筛选条件（仍在同一筛选区）' : '已收起更多筛选条件，已设条件保留');
  });
  A.on('cond-remove', function (ds) {
    var k = ds.k, f = A.state.filter, s = A.state;
    if (k === 'space') { s.spaceNode = null; delete f.space; }
    else if (k === 'statKey') { s.statKey = ''; delete f.statKey; }
    else if (k === 'expRange') { delete f.expFrom; delete f.expTo; }
    else if (k.indexOf('ranges.') === 0) { delete f.ranges[k.slice(7)]; }
    else delete f[k];
    A.refresh();
  });
  A.on('cond-clear', function () { A.state.filter = {}; A.state.spaceNode = null; A.state.statKey = ''; A.refresh(); });
  A.on('view', function (ds) { A.state.view = ds.v; A.refresh(); U.toast('视图切换不重置筛选、勾选、树节点与页码'); });
  A.on('check-all', function (ds, ev) { var boxes = $$('#page-ledger [data-act="check-one"]'); var on = ev.target.checked; boxes.forEach(function (b) { A.toggleSel(b.dataset.id, on); }); A.refresh(); });
  A.on('check-one', function (ds) { A.toggleSel(ds.id); A.refresh(); });
  A.on('clear-sel', function () { A.clearSel(); A.refresh(); U.toast('已清空勾选'); });
  A.on('pg', function (ds) { A.state.pageNo = Number(ds.p); A.refresh(); });
  A.on('pagesize', function (ds, ev) { A.state.pageSize = parseInt(ev.target.value); A.state.pageNo = 1; A.refresh(); });
  A.on('sort', function (ds) { var s = A.state; if (s.sortKey === ds.key) s.sortDir = s.sortDir === 'desc' ? 'asc' : 'desc'; else { s.sortKey = ds.key; s.sortDir = 'desc'; } A.refresh(); });
  A.on('view-selected', function () { F.selectedList('已选设备清单'); });
  A.on('placeholder', function (ds) { U.toast('「' + ds.name + '」为现状占位入口，按 10.1.2 方案暂留，列表「更多」与卡片视图同名同数据源', 'info'); });
  A.on('card-click', function (ds) { A.state.filter.keyword = D.byId(ds.id).name; A.state.view = 'list'; A.state.pageNo = 1; A.refresh(); U.toast('先跳列表并高亮该卡片对应设备，保留原筛选条件', 'info'); });
  A.on('dev-detail', function (ds) { A.go('detail', { deviceId: ds.id }); });
  A.on('goto-printlog', function () { A.go('printlog'); });
  A.on('goto-exportlog', function () { A.go('exportlog'); });
  A.on('goto-mobile', function () { A.go('mobile'); });
  A.on('add-device', function () { F.addDevice(); });
  A.on('batch-add', function () { F.batchAdd(); });
  A.on('batch-import', function () { F.batchImport(); });
  A.on('batch-modify', function () { F.batchModify(); });
  A.on('quick-patrol', function () { F.quickPatrol(); });
  A.on('col-cfg', function () { A.state.colOpen = !A.state.colOpen; A.refresh(); });
  A.on('qr-task', function (ds) { F.qrTask({ source: ds.source, id: ds.id }); });
  A.on('ai-convert', function () { F.aiConvert(); });
  A.on('conv-tip', function () { U.toast('模板AI转换：已有现成设备台账清单（Excel）时，用 AI 按星辰平台的导入模板自动整理列名与格式，生成可直接批量导入的清单；只转换清单文件，不改平台台账数据'); });
  A.on('row-more', function (ds, ev) { var a = ev.target && ev.target.closest ? ev.target.closest('[data-act="row-more"]') : null; U.rowMenu(a || ev.target, rowMenuItems(ds.id)); });
  A.on('row-portrait', function (ds) { F.portrait(D.byId(ds.id)); });
  A.on('export-do', function (ds) { F.exportConfirm(ds.type); });

  /* 行内更多菜单 */
  A.on('row-edit', function (ds) { F.addDevice({ editId: ds.id }); });
  A.on('row-replace', function (ds) { F.deviceReplace(ds.id); });
  A.on('row-expire', function (ds) { F.modifyExpire(ds.id); });
  A.on('row-order', function (ds) { U.toast('已发起工单：' + D.byId(ds.id).name + '（沿用现网工单流程）'); });
  A.on('row-patrol', function (ds) { F.patrolTask({ deviceIds: [ds.id], from: '行内更多-发起巡检' }); });
  A.on('row-diagnosis', function (ds) {
    var d = D.byId(ds.id); if (!d) return U.toast('设备不存在或已删除', 'warn');
    /* v4.2 补充：把分流规则做成可选择界面，对应现网的设备诊断列表 / 报告预览 / 设备运行诊断 */
    var hits = D.diagListOf(ds.id), n = hits.length;
    var ITEMS = [
      { k: 'list', t: '设备诊断列表', mini: 'list', tag: '现网：设备诊断列表',
        d: '仅显示与该设备相关的冻结诊断报告，卡片式列出诊断人、起止时间、诊断范围与报告编号，选中某份后点「预览报告」', ok: n > 0 },
      { k: 'preview', t: '报告预览', mini: 'rep', tag: '现网：报告预览界面',
        d: '直接进入现有的报告预览界面，按《设备诊断报告详情》原口径展示，只显示当前这一台设备的明细', ok: n > 0 },
      { k: 'run', t: '去诊断', mini: 'run', tag: '数据报表 → 设备运行诊断',
        d: '前往设备运行诊断发起诊断，冻结周期数据后即可查看该设备的报告', ok: true }
    ];
    var st = { pick: n > 1 ? 'list' : n === 1 ? 'preview' : 'run' };
    U.modal({ title: '诊断报告 · ' + d.name, width: 'w-md',
      render: function () {
        var b = '<div class="xc-v42-choose-hd">该设备' + (n ? '共有 <b>' + n + '</b> 份冻结周期诊断报告' : '<b>还未记录冻结诊断数据</b>') +
          '，请选择要进入的界面<span class="sp"></span><span class="xc-tag ' + (n ? 'blue' : 'orange') + '">' + (n ? n + ' 份报告' : '暂无报告') + '</span></div>' +
          '<div class="xc-v42-choose">' + ITEMS.map(function (x) {
            return '<div class="it' + (st.pick === x.k ? ' on' : '') + (x.ok ? '' : ' off') + '" data-act="diag-enter-pick" data-v="' + x.k + '">' +
              '<div class="mini ' + x.mini + '"><i></i><i></i><i></i><i></i></div>' +
              '<div class="tx"><b>' + x.t + '</b><span>' + x.d + '</span><em>' + x.tag + '</em>' + (x.ok ? '' : '<em class="why">不可用：该设备暂无冻结诊断数据</em>') + '</div>' +
              '<span class="rd"></span></div>';
          }).join('') + '</div>';
        var f = '<span class="info"></span><span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button>' +
          '<button class="xc-btn pri" data-act="diag-enter-ok">进入所选界面</button>';
        return { body: b, footer: f };
      }
    });
    A.set('diag-enter-pick', function (d2) {
      var x = ITEMS.filter(function (i) { return i.k === d2.v; })[0];
      if (!x || !x.ok) return U.toast('该界面当前不可用：该设备暂无冻结诊断数据', 'warn');
      st.pick = d2.v; U.modalRefresh();
    });
    A.set('diag-enter-ok', function () { U.close(); F.goDiagnosis(ds.id, { mode: st.pick }); });
  });
  A.on('row-delete', function (ds) { F.batchDelete({ list: [D.byId(ds.id)], from: '行内删除' }); });
  A.on('batch-expire', function () { F.batchModifyExpire(A.state.selected.slice()); });
  A.on('batch-delete', function () { F.batchDelete(); });
  A.on('patrol-drawer', function (ds) { F.patrolDrawer(ds.id); });

  /* ================= 二维码任务（v3.0：只保留动作 + 完整设备清单 + 汇总） ================= */
  F.qrTask = function (o) {
    o = o || {};
    /* v4.0 意见 16：行内二维码直接给下载 / 打印两个动作，不再列设备清单 */
    if (o.source === 'row' || (o.id && !o.source)) {
      var d0 = D.byId(o.id) || D.devices[0];
      U.modal({ title: '二维码 · ' + d0.name, width: 'w-sm',
        body: '<div class="xc-v30-kv" style="grid-template-columns:1fr"><div><span class="k">设备名称</span><span class="v">' + H(d0.name) + '</span></div>' +
          '<div><span class="k">设备编号</span><span class="v">' + H(d0.code) + '</span></div>' +
          '<div><span class="k">设备组</span><span class="v">' + H((D.groups.filter(function (g) { return (d0.groupIds || []).indexOf(g.id) >= 0; })[0] || {}).name || d0.sysGroup) + '</span></div></div>' +
          '<div class="xc-v40-qr-sec" style="margin-top:12px">选择动作 <span class="sp"></span><span class="xc-tag blue">1 台 / 1 张标签</span></div>',
        footer: '<span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button>' +
          '<button class="xc-btn" data-act="qr-row-dl">下载二维码</button><button class="xc-btn pri" data-act="qr-row-print">打印二维码</button>' });
      A.set('qr-row-dl', function () { U.close(); U.toast('已下载 ' + d0.name + ' 的二维码标签'); F.addExportRecord('二维码标签下载', '行内 · 1 张', '标签张数：1'); });
      A.set('qr-row-print', function () {
        U.close();
        D.printBatches.unshift({ id: 'PR' + D.TODAY.replace(/-/g, '') + String(D.printBatches.length + 1).padStart(3, '0'),
          time: D.dt(0, 14), operator: D.users[0], dept: '工程部 / 机电一组', type: '单台打印', range: '行内 · 1 台',
          shouldDev: 1, should: 1, actual: 1, diff: 0, result: '成功', note: '',
          detail: [{ id: d0.id, name: d0.name, code: d0.code, cat: d0.catName, group: '', should: 1, actual: 1, status: '已打', reason: '' }] });
        U.toast('已发起打印批次：' + d0.name + '（可在打印记录查看）');
      });
      return;
    }
    var auto = o.source || (A.state.selected.length ? 'selected' : 'filter');
    var st = { source: auto, action: '下载二维码', removed: [], reason: '', page: 1, size: 10, hideSensitive: false, picked: [] };
    function scopeList() {
      if (st.source === 'row') return o.id ? [D.byId(o.id)].filter(Boolean) : [];
      if (st.source === 'selected') return A.selectedDevices();
      if (st.source === 'quick') return F.quickHit || [];
      return A.filtered();
    }
    var SRC = { row: '行内 · 当前行', selected: '选择态 · 已勾选设备', quick: '按状态快速筛选', filter: '工具条 · 当前筛选结果' };
    U.modal({
      title: '二维码任务', width: 'w-lg',
      render: function () {
        var list = scopeList().filter(function (d) { return st.removed.indexOf(d.id) < 0; });
        var n = list.length, isPrint = st.action === '打印二维码';
        var pg = Math.min(st.page, Math.max(1, Math.ceil(list.length / st.size)));
        var rows = list.slice((pg - 1) * st.size, pg * st.size);
        var b = '<div class="xc-flex" style="margin-bottom:10px">' +
          ['下载二维码', '打印二维码'].map(function (x) {
            return '<label class="xc-radio"><input type="radio" name="qrAct" data-change="qr-act" data-v="' + x + '" ' + (st.action === x ? 'checked' : '') + '>' + x + '</label>';
          }).join('') + '<span class="sp"></span><span class="xc-tag blue">' + H(SRC[st.source]) + '</span></div>';
        b += '<div class="xc-v40-qr-sec">设备清单 <span class="xc-tag blue">共 ' + n + ' 台</span>' +
          '<label class="xc-check" style="margin-left:8px"><input type="checkbox" data-change="qr-hide" ' + (st.hideSensitive ? 'checked' : '') + '>隐藏责任人 / 联系电话</label>' +
          '<span class="sp"></span><button class="xc-btn sm" data-act="qr-rm-picked"' + (st.picked.length ? '' : ' disabled') + '>移除所选（' + st.picked.length + '）</button>' +
          '<button class="xc-btn sm" data-act="qr-restore">恢复全部</button></div>';
        b += '<div class="xc-tbl-wrap" style="max-height:320px"><table class="xc-tbl"><thead><tr><th style="width:30px"><input type="checkbox" data-act="qr-all"></th><th>序号</th><th>设备名称</th><th>设备编号</th><th>设备分类</th><th>维保设备类型</th><th>建筑楼层</th><th>安装位置</th>' +
          (st.hideSensitive ? '' : '<th>责任人</th>') + '<th>所属部门</th><th>设备组</th><th>到期情况</th><th>巡检状态</th><th class="freeze-r">操作</th></tr></thead><tbody>' +
          (rows.length ? rows.map(function (d, i) {
            return '<tr><td><input type="checkbox" data-act="qr-one" data-id="' + d.id + '" ' + (st.picked.indexOf(d.id) >= 0 ? 'checked' : '') + '></td><td>' + ((pg - 1) * st.size + i + 1) + '</td>' +
              '<td>' + H(d.name) + '</td><td>' + H(d.code) + '</td><td>' + H(d.catName) + '</td><td>' + H(d.mtype) + '</td><td>' + H(d.building + '/' + d.floor) + '</td><td>' + H(d.loc) + '</td>' +
              (st.hideSensitive ? '' : '<td>' + H(d.owner) + '</td>') + '<td>' + H(d.dept) + '</td><td>' + H((D.groups.filter(function (g) { return (d.groupIds || []).indexOf(g.id) >= 0; })[0] || {}).name || d.sysGroup) + '</td><td>' + U.expTag(d) + '</td><td>' + U.patrolTag(d) + '</td>' +
              '<td class="ops freeze-r"><a data-act="qr-remove" data-id="' + d.id + '">移除</a></td></tr>';
          }).join('') : '<tr><td colspan="14">' + U.empty('请先选择设备') + '</td></tr>') + '</tbody></table></div>' +
          U.pager(list.length, pg, st.size, 'qr-pg') +
          '<div class="xc-page-foot"><span>设备合计 <b>' + n + '</b> 台</span><span>标签合计 <b>' + n + '</b> 张</span>' +
          '<span>已移除 ' + st.removed.length + ' 台</span><span class="sp" style="flex:1"></span></div>';
        if (isPrint) b += '<div class="xc-hr"></div><div class="xc-f" style="margin-bottom:8px"><label>重打原因（选填）</label><div class="ctl"><select class="xc-sel" data-change="qr-reason">' + ['', '缺纸', '卡纸', '中断', '标签损坏', '设备信息变更', '其他'].map(function (x) { return '<option value="' + x + '"' + (st.reason === x ? ' selected' : '') + '>' + (x || '不是重打') + '</option>'; }).join('') + '</select></div></div>';
        var f = '<span class="info"></span><span class="sp"></span>' +
          '<button class="xc-btn" data-act="modal-close">取消</button>' +
          '<button class="xc-btn pri" ' + (n ? '' : 'disabled') + ' data-act="qr-ok">' + (isPrint ? '打印标签（' + n + ' 张）' : '下载二维码（' + n + ' 张）') + '</button>';
        return { body: b, footer: f };
      }
    });
    A.set('qr-act', function (ds, ev) { if (ev.target.checked) { st.action = ds.v; U.modalRefresh(); } });
    A.set('qr-src', function (ds, ev) { if (ev.target.checked) { st.source = ds.v; st.removed = []; st.picked = []; U.modalRefresh(); } });
    A.set('qr-hide', function (ds, ev) { st.hideSensitive = ev.target.checked; U.modalRefresh(); });
    A.set('qr-remove', function (ds) { st.removed.push(ds.id); st.picked = st.picked.filter(function (x) { return x !== ds.id; }); U.modalRefresh(); });
    A.set('qr-one', function (ds, ev) { if (ev.target.checked && st.picked.indexOf(ds.id) < 0) st.picked.push(ds.id); else if (!ev.target.checked) st.picked = st.picked.filter(function (x) { return x !== ds.id; }); U.modalRefresh(); });
    A.set('qr-all', function () {
      var list = scopeList().filter(function (d) { return st.removed.indexOf(d.id) < 0; });
      st.picked = st.picked.length === list.length ? [] : list.map(function (d) { return d.id; });
      U.modalRefresh();
    });
    A.set('qr-rm-picked', function () { st.removed = st.removed.concat(st.picked); st.picked = []; st.page = 1; U.modalRefresh(); });
    A.set('qr-restore', function () { st.removed = []; st.page = 1; U.modalRefresh(); });
    A.set('qr-pg', function (ds) { st.page = Math.max(1, Number(ds.p) || 1); U.modalRefresh(); });
    A.set('qr-pg-size', function (ds, ev) { st.size = parseInt(ev.target.value); st.page = 1; U.modalRefresh(); });
    A.set('qr-reason', function (ds, ev) { st.reason = ev.target.value; });
    A.set('qr-ok', function () {
      var list = scopeList().filter(function (d) { return st.removed.indexOf(d.id) < 0; });
      var isPrint = st.action === '打印二维码';
      if (!list.length) return U.toast('请先选择设备', 'warn');
      U.close();
      if (!isPrint) { U.toast('已下载 ' + list.length + ' 张二维码标签'); F.addExportRecord('二维码标签下载', st.source + ' · ' + list.length + ' 张', '标签张数：' + list.length); return; }
      var batch = {
        id: 'PR' + D.TODAY.replace(/-/g, '') + String(D.printBatches.length + 1).padStart(3, '0'),
        time: D.dt(0, 14), operator: D.users[0], dept: '工程部 / 机电一组',
        type: list.length === 1 ? '单台打印' : '批量打印', range: SRC[st.source] + ' · ' + list.length + ' 台',
        shouldDev: list.length, should: list.length, actual: list.length, diff: 0, result: '成功', note: st.reason ? '重打原因：' + st.reason : '',
        detail: list.map(function (d) { return { id: d.id, name: d.name, code: d.code, cat: d.catName, group: '', should: 1, actual: 1, status: '已打', reason: st.reason || '' }; })
      };
      D.printBatches.unshift(batch);
      U.toast('已发起打印批次 ' + batch.id);
      U.result({ title: '打印任务执行结果', batch: batch.id, success: list.map(function (d) { return { id: d.id, name: d.name, code: d.code }; }), fails: [] });
    });
  };

  /* ================= 导出确认（R-09/R-10） ================= */
  F.addExportRecord = function (type, scope, cols) {
    D.exportBatches.unshift({ id: 'EX' + D.TODAY.replace(/-/g, '') + String(D.exportBatches.length + 1).padStart(3, '0'), time: D.dt(0, 15), operator: '黄钰琳', type: type, scope: scope, cond: JSON.stringify(A.conds().map(function (c) { return c.label; })), cols: cols || A.state.colKeys.map(D.colLabel).join('、'), result: '成功', valid: D.shift(7) });
  };
  F.exportConfirm = function (type) {
    var list = type === 'all' ? D.devices.slice() : type === 'selected' ? A.selectedDevices() : A.filtered();
    if (type === 'selected' && !list.length) return U.toast('导出已选结果：请先选择设备', 'warn');
    var cols = A.state.colKeys.map(D.colLabel);
    var scope = type === 'all' ? '全部设备' : type === 'selected' ? '已选结果' : '当前筛选结果';
    U.modal({ title: '导出设备台账', width: 'w-sm',
      body: '<div class="xc-v41-export"><div><span>导出范围</span><b>' + scope + '</b></div>' +
        '<div><span>设备台数</span><b>' + list.length + ' 台</b></div></div>',
      footer: '<span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="export-ok">确认导出</button>' });
    A.set('export-ok', function () { U.close(); F.addExportRecord('设备台账', scope + ' ' + list.length + ' 台', cols.join('、')); U.toast('导出成功，已生成导出记录'); });
  };

  /* ================= 列设置（v2：列表右上角齿轮弹出面板，方案操作在顶部） ================= */
  var colSt = null;
  F.colCfg = function (keepOpen) {
    if (!keepOpen) return; // 由 col-cfg 切换 colOpen 后重绘，此处只负责填充与绑定
    colSt = { keys: A.state.colKeys.slice(), dirty: false };
    /* v4.1 意见 9：按齿轮位置约束浮层高度，底部不出页面 */
    var pop = $('#colPop');
    if (pop && pop.getBoundingClientRect) {
      var rc = pop.getBoundingClientRect();
      pop.style.maxHeight = Math.max(260, (window.innerHeight || 900) - rc.top - 16) + 'px';
    }
    function paint() {
      var order = colSt.keys.concat(D.allCols.map(function (c) { return c.key; }).filter(function (k) { return colSt.keys.indexOf(k) < 0; }));
      var el = $('#colList'); if (!el) return;
      el.innerHTML = order.map(function (k) {
        var c = D.allCols.filter(function (x) { return x.key === k; })[0], on = colSt.keys.indexOf(k) >= 0, lock = k === 'name';
        return '<div class="xc-colrow ' + (lock ? 'lock' : '') + '" draggable="' + (!lock) + '" data-key="' + k + '">' +
          '<span class="hd">' + (lock ? '🔒' : '⇅') + '</span><label class="xc-check"><input type="checkbox" data-act="col-toggle" data-key="' + k + '" ' + (on ? 'checked' : '') + (lock ? ' disabled' : '') + '></label>' +
          '<span class="nm">' + H(c.label) + '</span>' + (lock ? '<span class="lk">冻结列，不可隐藏、不可拖动</span>' : '') + '</div>';
      }).join('');
      var cnt = $('#colCount'); if (cnt) cnt.textContent = '已显示 ' + colSt.keys.length + ' / 共 ' + D.allCols.length + ' 列';
      $$('#colList .xc-colrow').forEach(function (row) {
        row.addEventListener('dragstart', function (e) { if (row.classList.contains('lock')) return e.preventDefault(); e.dataTransfer.setData('text/plain', row.dataset.key); row.classList.add('dragging'); });
        row.addEventListener('dragend', function () { $$('#colList .xc-colrow').forEach(function (x) { x.classList.remove('dragging', 'dragover'); }); });
        row.addEventListener('dragover', function (e) { e.preventDefault(); row.classList.add('dragover'); });
        row.addEventListener('dragleave', function () { row.classList.remove('dragover'); });
        row.addEventListener('drop', function (e) {
          e.preventDefault(); row.classList.remove('dragover');
          var from = e.dataTransfer.getData('text/plain'), to = row.dataset.key;
          if (!from || from === to || to === 'name') return;
          var arr = colSt.keys.concat(D.allCols.map(function (c) { return c.key; }).filter(function (k) { return colSt.keys.indexOf(k) < 0; }));
          var fi = arr.indexOf(from), ti = arr.indexOf(to); arr.splice(fi, 1); arr.splice(ti, 0, from);
          colSt.keys = arr.filter(function (k) { return colSt.keys.indexOf(k) >= 0; }); colSt.dirty = true; paint(); U.toast('已按拖拽结果调整列顺序');
        });
      });
    }
    F._colPaint = paint;
    paint();
    A.set('col-toggle', function (ds) { var k = ds.key, i = colSt.keys.indexOf(k); if (i >= 0) colSt.keys.splice(i, 1); else colSt.keys.push(k); colSt.dirty = true; paint(); });
    A.set('col-default', function () { colSt.keys = D.defaultCols.slice(); colSt.dirty = true; paint(); U.toast('已恢复默认列顺序'); });
    A.set('col-save', function () { A.state.colKeys = colSt.keys.slice(); colSt.dirty = false; A.state.colOpen = false; U.toast('列方案已保存，列表立即按方案刷新，筛选条件与页码不变'); A.refresh(); });
    A.set('col-close', function () {
      if (colSt.dirty) { U.toast('有未保存改动，关闭需二次确认', 'warn'); F.confirmClose(function () { A.state.colOpen = false; A.refresh(); }); }
      else { A.state.colOpen = false; A.refresh(); }
    });
  };
  F.confirmClose = function (cb) {
    U.modal({ title: '未保存的列配置', width: 'w-sm', body: '<div class="xc-tip warn"><span class="i">!</span><span>列配置存在未保存的改动，关闭将放弃本次修改。</span></div>', footer: '<button class="xc-btn" data-act="modal-close">继续编辑</button><button class="xc-btn pri" data-act="cc-discard">放弃修改</button>' });
    A.set('cc-discard', function () { U.close(); cb && cb(); });
  };

  /* ================= 已选清单（复用组件） ================= */
  F.selectedList = function (title) {
    var list = A.selectedDevices();
    U.drawer({ title: title || '已选设备', body: '<div class="xc-tip"><span class="i">i</span><span>「查看已选」与确认弹窗复用同一清单组件；可移除误选设备，N 与影响台数同步重算。</span></div>' +
      (list.length ? '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th>设备名称</th><th>设备编号</th><th>安装位置</th><th>工作状态</th><th>到期情况</th><th>操作</th></tr></thead><tbody>' +
        list.map(function (d) { return '<tr><td>' + H(d.name) + '</td><td>' + H(d.code) + '</td><td>' + H(d.loc) + '</td><td>' + U.workTag(d) + '</td><td>' + U.expTag(d) + '</td><td class="ops"><a data-act="sel-remove" data-id="' + d.id + '">移除</a></td></tr>'; }).join('') + '</tbody></table></div>' : U.empty('请先选择设备')),
      footer: '<span class="xc-b blue">已选 ' + list.length + ' 台</span><span class="sp"></span><button class="xc-btn" data-act="clear-sel">清空</button><button class="xc-btn pri" data-act="drawer-close">确定</button>' });
  };
  A.on('sel-remove', function (ds) { A.toggleSel(ds.id, false); U.closeDrawer(); F.selectedList('已选设备清单'); A.refresh(); });

  /* ================= 批量删除（台账-05 / R-01 / 批量-04） ================= */
  /* ======================================================================
     批量删除（v2.1：去掉状态校验与阻断，只保留已选清单 + 变更预览；两处均可下钻）
     ====================================================================== */
  F.deleteDrill = function (k, list) {
    var id = list.length ? list[0].id : D.devices[0].id;
    if (k === 'parts') { A.state.sub.detailTab = '零部件管理'; A.go('detail', { deviceId: id }); }
    else if (k === 'docs') { A.state.sub.detailTab = '设备资料'; A.go('detail', { deviceId: id }); }
    else if (k === 'records') { A.state.sub.inspTab = 'records'; A.go('inspection'); }
    else if (k === 'groups') A.go('groups');
  };
  F.batchDelete = function (o) {
    o = o || {};
    var list = o.list || A.selectedDevices();
    if (!list.length) return U.toast('请先选择设备', 'warn');
    U.confirm3({
      title: '批量删除设备', danger: true, tag: '已选清单 + 变更预览',
      list: list, action: '删除设备', nameLink: true,
      confirmText: function (l) { return '确认删除 ' + l.length + ' 台设备'; },
      hint: '删除后历史打印批次、资料、零部件与巡检记录仍可查',
      preview: function (l) {
        var parts = D.parts.filter(function (p) { return l.some(function (d) { return d.id === p.deviceId; }); }).length;
        var recs = D.records.filter(function (r) { return l.some(function (d) { return d.id === r.deviceId; }); }).length;
        var docs = D.docs.filter(function (x) { return l.some(function (d) { return d.id === x.deviceId; }); }).length;
        var grps = D.groups.filter(function (g) { return g.deviceIds.some(function (id) { return l.some(function (d) { return d.id === id; }); }); }).length;
        function kv(k, label, n) { return '<div><span class="k">' + label + '：</span><a class="lk" data-act="c3-drill" data-k="' + k + '">' + n + ' ›</a></div>'; }
        return '<div class="xc-kv"><div><span class="k">本次删除：</span><b class="xc-red">' + l.length + ' 台</b></div>' +
          kv('parts', '关联零部件', parts + ' 项') + kv('records', '关联巡检记录', recs + ' 条') +
          kv('docs', '关联设备资料', docs + ' 份') + kv('groups', '受影响设备组', grps + ' 个') + '</div>';
      },
      onDrill: function (k, l) { F.deleteDrill(k, l); },
      onConfirm: function (l) {
        U.close();
        var fails = [], ok = [];
        l.forEach(function (d) {
          if (d.workStatus === '维修中') { fails.push({ id: d.id, name: d.name, code: d.code, reason: '该设备状态为维修中，关联数据读取异常', retry: '需先处理后重试' }); return; }
          var i = D.devices.indexOf(d); if (i >= 0) D.devices.splice(i, 1);
          D.groups.forEach(function (g) { g.deviceIds = g.deviceIds.filter(function (x) { return x !== d.id; }); });
          A.toggleSel(d.id, false); ok.push(d);
        });
        U.result({ title: '批量删除执行结果', batch: 'BAT-DEL' + Date.now().toString().slice(-6), success: ok, fails: fails, onClose: function () { A.refresh(); } });
      }
    });
  };

  /* ================= 巡检状态单元格抽屉（巡检-04 F-03） ================= */
  F.patrolDrawer = function (id) {
    var d = D.byId(id), ts = D.taskOf(d);
    U.drawer({
      title: '设备巡检任务清单 · ' + d.name, width: 'w-xl',
      body: '<div class="xc-v42-pd"><div class="xc-tip"><span class="i">i</span><span>点「巡检状态」单元格只开侧滑抽屉，不跳设备详情；抽屉与返回不改变台账筛选、页码与勾选集合。</span></div>' +
        '<div class="xc-v42-pd-kv xc-kv" style="grid-template-columns:repeat(2,1fr);gap:8px"><div><span class="k">设备编号：</span>' + H(d.code) + '</div><div><span class="k">巡检状态：</span>' + U.patrolTag(d) + '</div>' +
        '<div><span class="k">建筑楼层：</span>' + H(d.building + ' / ' + d.floor) + '</div><div><span class="k">关联任务数：</span>' + ts.length + '</div></div>' +
        '<div class="xc-sec-title">关联巡检任务 <span class="xc-tag blue">' + ts.length + ' 项</span><span class="sp"></span>' +
        '</div>' +
        (ts.length ? '<div class="xc-tbl-wrap xc-v42-ptwrap"><table class="xc-tbl xc-v42-pttbl"><thead><tr>' +
          '<th style="min-width:200px">任务名称</th><th style="min-width:96px">巡检周期</th><th style="min-width:104px">任务状态</th>' +
          '<th style="min-width:120px">检查负责人</th><th style="min-width:220px">起止时间</th>' +
          '<th style="min-width:130px">本设备检查结果</th><th class="freeze-r" style="min-width:140px">操作</th></tr></thead><tbody>' +
          ts.map(function (t) { var r = D.records.filter(function (x) { return x.taskId === t.id && x.deviceId === d.id; })[0]; return '<tr><td><a class="lk" data-act="goto-insp-task" data-tid="' + t.id + '" title="跳转设备巡检列表并按任务编号筛选">' + H(t.name) + '</a></td><td>' + t.cycle + '</td><td>' + U.tag(t.status, t.status === '进行中' ? 'blue' : 'gray') + '</td><td>' + H(t.owner) + '</td><td>' + t.start + ' ~ ' + t.end + '</td><td>' + (r ? U.tag(r.result, r.result === '异常' ? 'red' : 'green') : '<span class="xc-muted">未检查</span>') + '</td><td class="ops freeze-r"><a data-act="goto-task-record" data-tid="' + t.id + '" data-id="' + d.id + '">查看任务记录</a></td></tr>'; }).join('') + '</tbody></table></div></div>' : '<div class="xc-v42-pd">' + U.empty('未安排巡检任务', '<button class="xc-btn pri" data-act="patrol-empty-go" data-id="' + d.id + '">发起巡检</button>') + '</div>'),
      footer: '<button class="xc-btn" data-act="drawer-close">关闭</button>'
    });
  };
  A.on('patrol-empty-go', function (ds) { U.closeDrawer(); F.patrolTask({ deviceIds: [ds.id] }); });
  A.on('goto-insp-task', function (ds) { U.closeDrawer(); A.state.sub.inspTaskFilter = ds.tid; A.go('inspection'); A.refresh(); U.toast('已跳转设备巡检列表，并按任务编号筛选'); });
  A.on('goto-task-record', function (ds) { U.closeDrawer(); A.state.sub.taskRecord = { taskId: ds.tid, deviceId: ds.id }; A.go('inspection'); A.state.sub.inspTab = 'records'; A.refresh(); U.toast('直达任务记录页并自动带入该设备筛选'); });

  /* ================= 更多指标（统计卡 > 8 张） ================= */
  A.on('more-indicators', function () { U.toast('超出 8 张折进「更多指标」，本版默认平铺 8 张，口径与列表同源'); });

  U.notes.ledger = U.notes.ledger || {};
})(window);
