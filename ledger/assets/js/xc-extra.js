/* ==========================================================================
   xc-extra.js — 设备组 / 超期设备 / 记录查询 / 诊断 / 移动端原型
   ========================================================================== */
(function (w) {
  'use strict';
  var D = w.DB, A = w.APP, U = w.UI, $ = w.$, $$ = w.$$, H = w.h;
  var F = w.FLOW = w.FLOW || {};
  function reg(a, f) { A.set(a, f); }
  function opts(arr, v, ph) { return '<option value="">' + H(ph || '请选择') + '</option>' + arr.map(function (x) { return '<option' + (v === x ? ' selected' : '') + '>' + H(x) + '</option>'; }).join(''); }

  /* ======================================================================
     4.7 设备组管理（PC）
     ====================================================================== */
  function groupsTable(list) {
    return '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th style="width:34px"></th>' +
      ['设备组名称', '建筑楼层', '安装位置', '设备数量', '创建人', '创建时间', '操作'].map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr></thead><tbody>' +
      list.map(function (g) { return '<tr><td><input type="checkbox" data-act="grp-check" data-id="' + g.id + '"></td><td><a class="lk" data-act="grp-detail" data-id="' + g.id + '">' + H(g.name) + '</a></td><td>' + H(g.building + ' / ' + g.floor) + '</td><td>' + H(g.loc) + '</td><td>' + g.deviceIds.length + ' 台</td><td>' + H(g.creator) + '</td><td>' + H(g.time) + '</td>' +
        '<td class="ops"><a data-act="grp-edit" data-id="' + g.id + '">编辑</a><a data-act="grp-qr" data-id="' + g.id + '">二维码</a><a class="red" data-act="grp-del" data-id="' + g.id + '">删除</a></td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function renderGroups() {
    var pg = A.state.sub.grPage || 1, size = A.state.sub.grSize || 10;
    var rows = D.groups.slice((pg - 1) * size, pg * size);
    var gf = A.state.sub.grpFilter || {};
    var gl = D.groups.filter(function (g) {
      if (gf.kw && g.name.indexOf(gf.kw) < 0) return false;
      if (gf.floor && (g.building + ' / ' + g.floor).indexOf(gf.floor) < 0) return false;
      return true;
    });
    rows = gl.slice((pg - 1) * size, pg * size);
    var filter = '<div class="xc-v44-insp-filter"><div class="row">' +
      '<div class="f"><label>设备组名称</label><div class="ctl"><input class="xc-inp" data-input="grp-filter" data-k="kw" placeholder="请输入" value="' + H(gf.kw || '') + '"></div></div>' +
      '<div class="f"><label>建筑楼层</label><div class="ctl"><select class="xc-sel" data-change="grp-filter" data-k="floor"><option value="">请选择</option>' +
      ['中鼎大厦C座 / 1层', '中鼎大厦C座 / -1层'].map(function (x) { return '<option' + (gf.floor === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div></div>' +
      '</div><div class="bar"><span class="sp"></span><button class="xc-btn pri sm" data-act="grp-query">查询</button>' +
      '<button class="xc-btn sm" data-act="grp-reset">重置</button></div></div>';
    var ops = '<div class="xc-insp-ops xc-v44-insp-ops"><button class="xc-btn pri sm" data-act="grp-new">＋ 新增设备组</button>' +
      '<button class="xc-btn sm" data-act="grp-batchqr">批量下载二维码</button><span class="sp"></span></div>';
    $('#page-groups').innerHTML = '<div class="xc-panel"><div class="xc-panel-hd">设备组管理<span class="sp"></span><span class="xc-muted" style="font-weight:400">组不限分类，同组可混不同设备分类；组名称可以重名，靠建筑楼层与安装位置区分</span></div>' +
      '<div class="xc-v45-grp">' + filter + ops +
      groupsTable(rows) + U.pager(gl.length, pg, size, 'gr-pg') +
      '<div class="xc-page-foot"><span class="xc-muted">空组也能生成二维码，扫码提示「组内暂无设备」；组内台数会变，不印在标签上</span></div></div></div>';
  }
  w.PAGE_groups = { render: renderGroups };

  A.on('grp-check', function () {});
  A.on('grp-filter', function (ds, ev) { var f = A.state.sub.grpFilter = A.state.sub.grpFilter || {}; f[ds.k] = ev.target.value; });
  A.on('grp-query', function () { A.state.sub.grPage = 1; A.refresh(); U.toast('已按筛选条件查询设备组'); });
  A.on('grp-reset', function () { A.state.sub.grpFilter = {}; A.state.sub.grPage = 1; A.refresh(); U.toast('已重置筛选'); });
  A.on('grp-detail', function (ds) { var g = D.groups.filter(function (x) { return x.id === ds.id; })[0]; F.groupEdit(g); });
  A.on('grp-edit', function (ds) { F.groupEdit(D.groups.filter(function (x) { return x.id === ds.id; })[0]); });
  A.on('grp-new', function () {
    U.modal({ title: '新增设备组', width: 'w-md', tag: '三项：组名称必填，建筑楼层、安装位置选填',
      body: '<div class="xc-tip"><span class="i">i</span><span>设备不在这里选；保存后直接进该组编辑弹窗，此时组内为空。组名称可以重名，楼层与位置用来区分同名组。</span></div>' +
        '<div class="xc-fm" style="grid-template-columns:1fr"><div class="xc-fi req"><label>组名称</label><div class="ctl"><input class="xc-inp" id="gnName" placeholder="请输入"></div></div>' +
        '<div class="xc-fi"><label>建筑楼层</label><div class="ctl"><select class="xc-sel" id="gnFloor">' + opts(['中鼎大厦C座 / 1层', '中鼎大厦C座 / 2层', '中鼎大厦C座 / -1层'], '', '请选择') + '</select></div></div>' +
        '<div class="xc-fi"><label>安装位置</label><div class="ctl"><select class="xc-sel" id="gnLoc">' + opts(Object.keys(D.pointDict).reduce(function (a, k) { return a.concat(D.pointDict[k]); }, []), '', '请选择') + '</select></div></div></div>',
      footer: '<button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="gn-ok">保存并进入编辑</button>' });
    reg('gn-ok', function () { var n = $('#gnName').value; if (!n) return U.toast('请填写组名称', 'warn'); var g = { id: 'G' + (D.groups.length + 1), name: n, building: '中鼎大厦C座', floor: ($('#gnFloor').value || '中鼎大厦C座 / 1层').split(' / ')[1] || '1层', loc: $('#gnLoc').value || '', creator: '黄钰琳', time: D.TODAY, deviceIds: [] }; D.groups.push(g); U.close(); U.toast('已新增设备组，保存后直接进该组编辑弹窗（组内为空）'); A.refresh(); F.groupEdit(g); });
  });
  F.groupEdit = function (g, st0) {
    if (!g) return;
    /* v4.2：传入已有清单时沿用，避免「选择设备 → 确定」后列表不加载数据 */
    var st = st0 || { ids: g.deviceIds.slice(), remove: [], page: 1 };
    U.modal({
      title: '编辑设备组 · ' + g.name, width: 'w-lg', tag: '一个弹窗内改组信息 + 维护组内设备',
      render: function () {
        var list = st.ids.map(D.byId).filter(Boolean).slice((st.page - 1) * 5, st.page * 5);
        var b = '<div class="xc-tip"><span class="i">i</span><span>「移除」与「批量删除」都只解除设备与本组的关联，不删除设备台账记录；保存前组内变更不生效，保存后之后新建的任务按新组内设备生成，进行中的任务不受影响。</span></div>' +
          '<div class="xc-fm"><div class="xc-fi req"><label>组名称</label><div class="ctl"><input class="xc-inp" id="geName" value="' + H(g.name) + '"></div></div>' +
          '<div class="xc-fi"><label>建筑楼层</label><div class="ctl"><input class="xc-inp" id="geFloor" value="' + H(g.building + ' / ' + g.floor) + '"></div></div>' +
          '<div class="xc-fi"><label>安装位置</label><div class="ctl"><input class="xc-inp" id="geLoc" value="' + H(g.loc) + '"></div></div>' +
          '<div class="xc-fi"><label>组二维码</label><div class="ctl"><span class="xc-pill blue">改名 / 增删设备后保持不变</span></div></div></div>' +
          '<div class="xc-hr"></div><div class="xc-toolbar" style="margin-bottom:6px"><span class="xc-b">组内设备 <span class="xc-tag blue">' + st.ids.length + ' 台</span></span><span class="sp"></span>' +
          '<button class="xc-btn sm pri" data-act="ge-adddev">新增设备</button><button class="xc-btn sm" data-act="ge-batchdel">批量删除</button></div>' +
          '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th style="width:34px"></th><th>设备名称</th><th>设备编号</th><th>设备分类</th><th>建筑楼层</th><th>安装位置</th><th>操作</th></tr></thead><tbody>' +
          (list.length ? list.map(function (d) { return '<tr><td><input type="checkbox" data-act="ge-check" data-id="' + d.id + '"></td><td>' + H(d.name) + '</td><td>' + H(d.code) + '</td><td>' + H(d.catName) + '</td><td>' + H(d.building + '/' + d.floor) + '</td><td>' + H(d.loc) + '</td><td class="ops"><a data-act="ge-rm" data-id="' + d.id + '">移除</a></td></tr>'; }).join('') : '<tr><td colspan="7">' + U.empty('组内暂无设备，点上方「新增设备」加入') + '</td></tr>') + '</tbody></table></div>' + U.pager(st.ids.length, st.page, 5);
        return { body: b, footer: '<span class="info">表格翻页保留勾选状态；保存与关闭后列表立即按结果刷新</span><span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="ge-save">保存</button>' };
      }
    });
    reg('ge-check', function () {});
    reg('ge-rm', function (ds) { st.ids = st.ids.filter(function (x) { return x !== ds.id; }); U.modalRefresh(); U.toast('已移除（仅解除与本组关联，台账记录保留）'); });
    reg('ge-adddev', function () { F.groupSelectDevice(function (ids) { var added = ids.filter(function (id) { return st.ids.indexOf(id) < 0; }); st.ids = st.ids.concat(added); st.page = 1; F.groupEdit2(g, st); U.toast('已把 ' + added.length + ' 台设备加入组内清单，保存后生效'); }); });
    reg('ge-batchdel', function () {
      var boxes = $$('#modalBody [data-act="ge-check"]').filter(function (b) { return b.checked; });
      var ids = boxes.map(function (b) { return b.dataset.id; });
      if (!ids.length) return U.toast('请先勾选组内设备', 'warn');
      U.confirm3({ title: '批量删除组内设备', danger: true, list: ids.map(D.byId), confirmText: function (l) { return '已勾选 ' + l.length + ' 台设备，是否确认删除'; }, hint: '只解除与本组的关联，台账记录保留', onConfirm: function (l) { U.close(); st.ids = st.ids.filter(function (id) { return !l.some(function (d) { return d.id === id; }); }); F.groupEdit2(g, st); U.toast('已移出 ' + l.length + ' 台设备'); } });
    });
    reg('ge-save', function () { g.name = $('#geName').value || g.name; g.loc = $('#geLoc').value; var old = g.deviceIds.slice(); g.deviceIds = st.ids.slice(); g.deviceIds.forEach(function (id) { var d = D.byId(id); if (d && d.groupIds.indexOf(g.id) < 0) d.groupIds.push(g.id); }); old.filter(function (id) { return st.ids.indexOf(id) < 0; }).forEach(function (id) { var d = D.byId(id); if (d) d.groupIds = d.groupIds.filter(function (x) { return x !== g.id; }); }); U.close(); U.toast('设备组已保存，组内台数与列表「设备数量」列同步变化'); A.refresh(); });
  };
  F.groupEdit2 = function (g, st) { F.groupEdit(g, st); };
  F.groupSelectDevice = function (cb) {
    var st = { ids: [], kw: '', sel: [] };
    var list = D.devices.slice(0, 24);
    U.modal({ title: '选择设备', width: 'w-lg', tag: '五项筛选 · 六列 · 底部已选台数与确定',
      body: '<div class="xc-toolbar"><select class="xc-sel" style="width:120px"><option>建筑楼层</option></select><select class="xc-sel" style="width:130px"><option>设备分类</option></select><select class="xc-sel" style="width:130px"><option>部门负责人</option></select><input type="date" class="xc-inp" style="width:130px"><input class="xc-inp" style="width:140px" placeholder="设备名称 / 编号"><button class="xc-btn pri sm">查询</button><button class="xc-btn sm">重置</button><button class="xc-btn sm" data-act="gs-clear">清空选择</button></div>' +
        '<div class="xc-tbl-wrap" style="max-height:280px"><table class="xc-tbl"><thead><tr><th style="width:34px"></th>' + ['设备名称', '设备编号', '设备分类', '建筑楼层', '安装位置', '到期时间'].map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr></thead><tbody>' +
        list.map(function (d) { return '<tr><td><input type="checkbox" data-change="gs-pick" data-id="' + d.id + '"></td><td>' + H(d.name) + '</td><td>' + H(d.code) + '</td><td>' + H(d.catName) + '</td><td>' + H(d.building + '/' + d.floor) + '</td><td>' + H(d.loc) + '</td><td>' + H(d.expire || '—') + '</td></tr>'; }).join('') + '</tbody></table></div>',
      footer: '<span class="info" id="gsCount">已选 0 台；全选只作用于当前筛选结果，跨页勾选保留</span><span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="gs-ok">确定</button>' });
    reg('gs-pick', function (ds, ev) { if (ev.target.checked && st.ids.indexOf(ds.id) < 0) st.ids.push(ds.id); else if (!ev.target.checked) st.ids = st.ids.filter(function (x) { return x !== ds.id; }); var c = $('#gsCount'); if (c) c.textContent = '已选 ' + st.ids.length + ' 台'; });
    reg('gs-clear', function () { st.ids = []; $$('#modalBody [data-change="gs-pick"]').forEach(function (b) { b.checked = false; }); $('#gsCount').textContent = '已选 0 台'; });
    reg('gs-ok', function () { U.close(); cb(st.ids); });
  };
  A.on('grp-qr', function (ds) {
    var g = D.groups.filter(function (x) { return x.id === ds.id; })[0]; if (!g) return U.toast('设备组不存在或已删除', 'warn');
    U.modal({ title: '设备组二维码 · 横版长条标签', width: 'w-md',
      body: '<div class="xc-tip"><span class="i">i</span><span>左侧为设备组名称、建筑楼层、安装位置，组名称上方一行小字为所在项目，右侧为二维码；负责人、联系电话等敏感字段不在标签上展示，组内台数不印在标签上。</span></div>' +
        '<div class="xc-label" style="max-width:none;min-height:110px"><div class="l"><span class="xc-muted" style="font-size:10px">云南诺盾消防展会</span><br><b style="font-size:16px">' + H(g.name) + '</b><br>建筑楼层：' + H(g.building + ' / ' + g.floor) + '<br>安装位置：' + H(g.loc) + '</div><div class="xc-qrbox" style="width:84px;height:84px"></div></div>' +
        (g.deviceIds.length ? '' : '<div class="xc-tip warn"><span class="i">!</span><span>空组也能生成二维码，扫码提示「组内暂无设备」</span></div>'),
      footer: '<span class="info">组二维码指向组，改名 / 增删设备不变</span><span class="sp"></span><button class="xc-btn" data-act="modal-close">关闭</button><button class="xc-btn pri" data-act="toast" data-msg="已下载该横版长条标签 PDF">下载标签 PDF</button>' });
  });
  A.on('grp-batchqr', function () {
    var boxes = $$('#page-groups [data-act="grp-check"]').filter(function (b) { return b.checked; });
    var ids = boxes.map(function (b) { return b.dataset.id; });
    if (!ids.length) return U.toast('请先勾选要下载的组', 'warn');
    U.toast('已导出一个 PDF：' + ids.length + ' 页，一页一张标签，按原尺寸打印、不拉伸不变形');
  });
  A.on('grp-del', function (ds) {
    var g = D.groups.filter(function (x) { return x.id === ds.id; })[0]; if (!g) return U.toast('设备组不存在或已删除', 'warn');
    var running = D.tasks.filter(function (t) { return t.status === '进行中' && t.deviceIds.some(function (id) { return g.deviceIds.indexOf(id) >= 0; }); });
    if (running.length) return U.toast('当前存在进行中的设备巡检任务：' + running.map(function (t) { return t.name; }).join('、') + '，请完成巡检后再尝试删除', 'warn');
    U.modal({ title: '删除设备组', width: 'w-sm', body: '<div class="xc-tip err"><span class="i">!</span><span>请确认是否删除设备组 <b>' + H(g.name) + '</b>，需注意删除后无法恢复。<br>删组不删设备：只解除设备与本组的归属，设备同时属于其他组的不受影响，台账记录不动；组二维码随组删除失效，已有打印标签不回收。</span></div>',
      footer: '<button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn danger" data-act="gd-ok">确认删除</button>' });
    reg('gd-ok', function () { g.deviceIds.forEach(function (id) { var d = D.byId(id); if (d) d.groupIds = d.groupIds.filter(function (x) { return x !== g.id; }); }); D.groups = D.groups.filter(function (x) { return x.id !== g.id; }); U.close(); U.toast('已删除设备组，台账记录保留'); A.refresh(); });
  });

  /* ======================================================================
     4.9 超期设备与有效期管理
     ====================================================================== */
  function overdueList() { return D.devices.filter(function (d) { var n = D.dayDiff(d.expire); return n !== null && n <= 30; }).sort(function (a, b) { return (a.expire || '').localeCompare(b.expire || ''); }); }
  function ovSelected() { return A.state.sub.ovSelected = A.state.sub.ovSelected || []; }
  function renderOverdue() {
    var list = overdueList();
    var pg = A.state.sub.ovPage || 1, size = A.state.sub.ovSize || 10;
    pg = Math.min(pg, Math.max(1, Math.ceil(list.length / size)));
    var rows = list.slice((pg - 1) * size, pg * size);
    var sel = ovSelected(), selIds = sel.filter(function (id) { return list.some(function (d) { return d.id === id; }); });
    var cols = ['', '设备名称', '设备编号', '设备分类', '维保设备类型', '建筑楼层', '安装位置', '责任人', '有效期至', '到期情况', '操作'];
    $('#page-overdue').innerHTML = '<div class="xc-panel"><div class="xc-panel-hd">超期设备 <span class="sub">只列 30 天内到期和已超期设备</span>' +
      '<span class="sp"></span><button class="xc-btn pri sm" data-act="ov-back">‹ 返回设备台账</button></div>' +
      '<div style="padding:10px 12px"><div class="xc-filter"><div class="xc-filter-grid v2">' +
      '<div class="xc-f"><label>到期情况</label><div class="ctl"><select class="xc-sel" data-change="ov-filter" data-k="exp"><option value="">全部</option><option>已到期</option><option>即将到期</option></select></div></div>' +
      '<div class="xc-f"><label>设备名称</label><div class="ctl"><input class="xc-inp" data-input="ov-filter" data-k="kw" placeholder="请输入关键词"></div></div>' +
      '<div class="xc-f"><label>建筑</label><div class="ctl"><select class="xc-sel" data-change="ov-filter" data-k="building"><option value="">全部建筑</option>' + D.spaceTree.map(function (x) { return '<option>' + H(x.name) + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="xc-f"><label>责任人</label><div class="ctl"><select class="xc-sel" data-change="ov-filter" data-k="owner"><option value="">全部责任人</option>' + D.owners.map(function (x) { return '<option>' + H(x) + '</option>'; }).join('') + '</select></div></div>' +
      '</div><div class="xc-filter-foot"><button class="xc-btn sm" data-act="ov-clear">清除</button></div></div>' +
      '<div class="xc-bulkbar ' + (selIds.length ? 'on' : '') + '"><span class="n">已选 ' + selIds.length + ' 台 / 共 ' + list.length + ' 台</span>' +
      '<button class="xc-btn text sm" data-act="ov-clear-sel">清空</button><span class="sp"></span><span class="dv"></span>' +
      '<button class="xc-btn sm" data-act="ov-batch-expire"' + (selIds.length ? '' : ' disabled') + '>批量修改有效期</button>' +
      '<span class="dv"></span><button class="xc-btn sm danger" data-act="ov-batch-delete"' + (selIds.length ? '' : ' disabled') + '>批量删除</button></div>' +
      '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr>' + cols.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (d) {
        var n = D.dayDiff(d.expire);
        return '<tr><td><input type="checkbox" data-change="ov-sel" data-id="' + d.id + '" ' + (selIds.indexOf(d.id) >= 0 ? 'checked' : '') + '></td>' +
          '<td><a class="lk" data-act="ov-detail" data-id="' + d.id + '">' + H(d.name) + '</a></td><td>' + H(d.code) + '</td><td>' + H(d.catName) + '</td><td>' + H(d.mtype) + '</td>' +
          '<td>' + H(d.building + '/' + d.floor) + '</td><td>' + H(d.loc) + '</td><td>' + H(d.owner) + '</td>' +
          '<td>' + H(d.expire) + '<div class="xc-muted" style="font-size:10px">' + (n < 0 ? '已超期 ' + (-n) + ' 天' : n + ' 天后到期') + '</div></td>' +
          '<td>' + U.expTag(d) + '</td><td class="ops"><a data-act="ov-modify" data-id="' + d.id + '">修改有效期</a></td></tr>';
      }).join('') + '</tbody></table></div>' +
      U.pager(list.length, pg, size, 'ov-pg') + '</div></div>';
  }
  w.PAGE_overdue = { render: renderOverdue };
  A.on('ov-export', function () { F.addExportRecord('超期设备', '当前筛选结果 ' + overdueList().length + ' 台', '超期设备列表同字段'); U.toast('导出与列表同字段，按当前筛选条件导出；已生成导出记录'); });
  A.on('ov-back', function () { A.go('ledger'); });
  A.on('ov-pg', function (ds) { A.state.sub.ovPage = Math.max(1, Number(ds.p) || 1); A.refresh(); });
  A.on('ov-pg-size', function (ds, ev) { A.state.sub.ovSize = parseInt(ev.target.value); A.state.sub.ovPage = 1; A.refresh(); });
  A.on('ov-filter', function (ds, ev) { var f = A.state.sub.ovFilter = A.state.sub.ovFilter || {}; f[ds.k] = ev.target.value; });
  A.on('ov-clear', function () { A.state.sub.ovFilter = {}; A.state.sub.ovPage = 1; A.refresh(); U.toast('已清除筛选条件'); });
  A.on('ov-sel', function (ds, ev) {
    var a = ovSelected(), id = ds.id;
    if (ev.target.checked) { if (a.indexOf(id) < 0) a.push(id); }
    else a.splice(a.indexOf(id), 1);
    A.refresh();
  });
  A.on('ov-clear-sel', function () { A.state.sub.ovSelected = []; A.refresh(); });
  A.on('ov-batch-expire', function () { var a = ovSelected(); if (!a.length) return U.toast('请先选择设备', 'warn'); F.batchModifyExpire(a); });
  A.on('ov-batch-delete', function () {
    var a = ovSelected(); if (!a.length) return U.toast('请先选择设备', 'warn');
    U.toast('已批量删除 ' + a.length + ' 台超期设备（原型演示）'); A.state.sub.ovSelected = []; A.refresh();
  });
  A.on('ov-detail', function (ds) { A.state.deviceId = ds.id; A.go('detail'); });
  A.on('ov-modify', function (ds) { F.modifyExpire(ds.id); });

  /* ======================================================================
     台账-07 二维码打印记录
     ====================================================================== */
  function printBatchDetail(b) {
    return '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th>设备名称</th><th>编号快照</th><th>设备分类</th><th>所属组</th><th>应打张数</th><th>实打张数</th><th>单台状态</th><th>失败原因</th></tr></thead><tbody>' +
      b.detail.map(function (x) { return '<tr><td>' + H(x.name) + '</td><td>' + H(x.code) + '</td><td>' + H(x.cat) + '</td><td>' + H(x.group || '—') + '</td><td>' + x.should + '</td><td>' + x.actual + '</td><td>' + U.tag(x.status, x.status === '已打' ? 'green' : 'red') + '</td><td>' + H(x.reason || '—') + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function renderPrintlog() {
    var pg = A.state.sub.plPage || 1, size = A.state.sub.plSize || 10;
    var rows = D.printBatches.slice((pg - 1) * size, pg * size);
    var cols = ['批次号', '打印时间', '操作人', '部门', '打印类型', '打印范围', '应打台数 / 应打张数', '实打张数', '差异张数', '结果', '备注 / 重打原因', '操作'];
    $('#page-printlog').innerHTML = '<div class="xc-panel"><div class="xc-panel-hd">二维码打印记录 <span class="sub">设备台账 →「二维码」下拉 →「打印记录」</span><span class="sp"></span><span class="xc-muted" style="font-weight:400">与设备台账在同一模块内，点批次号就地展开明细、不跳转页面；记录不可删除、不可修改</span></div>' +
      '<div style="padding:10px 12px"><div class="xc-toolbar"><input type="date" class="xc-inp" style="width:130px"><span>—</span><input type="date" class="xc-inp" style="width:130px"><select class="xc-sel" style="width:110px"><option>操作人</option>' + D.owners.map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select><select class="xc-sel" style="width:120px"><option>打印类型</option><option>单台打印</option><option>批量打印</option><option>补打</option></select><input class="xc-inp" style="width:150px" placeholder="批次号"><select class="xc-sel" style="width:100px"><option>结果</option><option>成功</option><option>部分失败</option><option>失败</option></select>' +
      '<button class="xc-btn pri sm">查询</button><button class="xc-btn sm">重置</button><span class="sp"></span><button class="xc-btn" data-act="pl-export">导出</button></div>' +
      '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr>' + cols.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (b) {
        var tone = b.result === '成功' ? 'green' : b.result === '部分失败' ? 'orange' : 'red';
        return '<tr><td><a class="lk" data-act="pl-expand" data-id="' + b.id + '">' + H(b.id) + '</a></td><td>' + H(b.time) + '</td><td>' + H(b.operator) + '</td><td>' + H(b.dept) + '</td><td>' + H(b.type) + '</td><td>' + H(b.range) + '</td><td>' + b.shouldDev + ' 台 / ' + b.should + ' 张</td><td>' + b.actual + '</td><td class="' + (b.diff ? 'xc-red xc-b' : '') + '">' + b.diff + '</td><td>' + U.tag(b.result, tone) + '</td><td>' + H(b.note || '—') + '</td>' +
          '<td class="ops"><a data-act="pl-expand" data-id="' + b.id + '">查看详情</a><a data-act="pl-reprint" data-id="' + b.id + '">补打</a><a data-act="pl-batchexp" data-id="' + b.id + '">导出本批次</a></td></tr>' +
          '<tr id="pld-' + b.id + '" style="display:none"><td colspan="12" style="background:#fafbfe;padding:10px"><div class="xc-sec-title">批次明细 <span class="sub">只保留打印核对必要字段，历史记录不因设备后续变更改写</span></div>' + printBatchDetail(b) + '</td></tr>';
      }).join('') + '</tbody></table></div>' + U.pager(D.printBatches.length, pg, size, 'pl-pg') +
      '<div class="xc-tip" style="margin-top:10px"><span class="i">i</span><span>应打与实打按标签张数计，不按设备台数；结果分「成功 / 部分失败 / 失败 / 进行中 / 中断」，失败原因由回执原因码映射中文（缺纸 / 卡纸 / 打印机离线 / 任务中断 / 回执超时 / 其他），无回执时标「回执超时，待核对」。</span></div></div></div>';
  }
  w.PAGE_printlog = { render: renderPrintlog };
  A.on('pl-expand', function (ds) { var r = $('#pld-' + ds.id); if (r) r.style.display = r.style.display === 'none' ? '' : 'none'; });
  A.on('pl-export', function () { U.toast('导出与列表同字段，按当前筛选条件导出；记录不可删除、不可修改'); });
  A.on('pl-batchexp', function (ds) { U.toast('已导出批次 ' + ds.id + ' 明细'); });
  A.on('pl-reprint', function (ds) {
    var b = D.printBatches.filter(function (x) { return x.id === ds.id; })[0]; if (!b) return U.toast('打印批次不存在', 'warn');
    var items = b.detail.filter(function (x) { return x.status !== '已打'; });
    U.modal({ title: '补打 · 关联原批次 ' + b.id, width: 'w-md', tag: '新建批次、打印类型标「补打」，原批次不改写',
      body: '<div class="xc-tip"><span class="i">i</span><span>只有关联原批次的新建批次才算重打；备注写「补打，关联原批次号」；原批次不改写。设备删除或解绑后原批次明细仍可查，不产生自动补打任务。</span></div>' +
        '<div class="xc-sec-title">待补打设备（' + items.length + ' 台）</div>' + (items.length ? printBatchDetail({ detail: items }) : U.empty('原批次已全部打印成功')) +
        '<div class="xc-fm" style="margin-top:10px"><div class="xc-fi req"><label>重打原因</label><div class="ctl"><select class="xc-sel" id="rpReason">' + opts(['缺纸', '卡纸', '中断', '标签损坏', '设备信息变更', '其他'], '', '不选时默认「原批次未打完」') + '</select></div></div>' +
        '<div class="xc-fi"><label>补充说明</label><div class="ctl"><input class="xc-inp" id="rpNote" placeholder="请输入"></div></div></div>',
      footer: '<span class="info">补打将生成新批次，应打 ' + items.length + ' 张</span><span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="rp-ok">发起补打</button>' });
    reg('rp-ok', function () { var nb = { id: 'PR' + D.TODAY.replace(/-/g, '') + String(D.printBatches.length + 1).padStart(3, '0'), time: D.dt(0, 16), operator: '黄钰琳', dept: '工程部 / 机电一组', type: '补打', range: '补打 · 关联 ' + b.id + ' · ' + items.length + ' 台', shouldDev: items.length, should: items.length, actual: items.length, diff: 0, result: '成功', note: '补打，关联原批次号 ' + b.id + '；' + ($('#rpReason') ? $('#rpReason').value || '原批次未打完' : '原批次未打完'), detail: items.map(function (x) { return Object.assign({}, x, { actual: x.should, status: '已打', reason: '' }); }) }; D.printBatches.unshift(nb); U.close(); U.toast('已新建补打批次 ' + nb.id + '，原批次不改写'); A.refresh(); });
  });

  /* ======================================================================
     导出记录（R-09 / R-10）
     ====================================================================== */
  function renderExportlog() {
    var pg = A.state.sub.elPage || 1, size = A.state.sub.elSize || 10;
    var rows = D.exportBatches.slice((pg - 1) * size, pg * size);
    $('#page-exportlog').innerHTML = '<div class="xc-panel"><div class="xc-panel-hd">导出记录 <span class="sub">设备台账 →「导出」下拉 →「导出记录」</span><span class="sp"></span><span class="xc-muted" style="font-weight:400">保存筛选条件快照与字段列快照，文件有效期内可重复下载</span></div>' +
      '<div style="padding:10px 12px"><div class="xc-toolbar"><input type="date" class="xc-inp" style="width:130px"><select class="xc-sel" style="width:110px"><option>操作人</option></select><input class="xc-inp" style="width:150px" placeholder="批次号"><button class="xc-btn pri sm">查询</button><span class="sp"></span><button class="xc-btn" data-act="el-merge">合并导出记录（AI 合并）</button></div>' +
      '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th>批次号</th><th>导出时间</th><th>操作人</th><th>类型</th><th>范围</th><th>筛选条件快照</th><th>字段列快照</th><th>结果</th><th>有效期至</th><th>操作</th></tr></thead><tbody>' +
      rows.map(function (b) { return '<tr><td><a class="lk" data-act="el-detail" data-id="' + b.id + '">' + H(b.id) + '</a></td><td>' + H(b.time) + '</td><td>' + H(b.operator) + '</td><td>' + H(b.type) + '</td><td>' + H(b.scope) + '</td><td class="xc-nowrap" style="max-width:180px">' + H(b.cond) + '</td><td class="xc-nowrap" style="max-width:180px">' + H(b.cols) + '</td><td>' + U.tag(b.result, 'green') + '</td><td>' + H(b.valid) + '</td>' +
        '<td class="ops"><a data-act="el-download" data-id="' + b.id + '">下载</a><a data-act="el-redo" data-id="' + b.id + '">重新导出</a><a data-act="el-detail" data-id="' + b.id + '">明细</a></td></tr>'; }).join('') + '</tbody></table></div>' + U.pager(D.exportBatches.length, pg, size, 'el-pg') +
      '<div class="xc-tip" style="margin-top:10px"><span class="i">i</span><span>超期后文件不可下载但记录元数据与明细保留，提示「文件已过期，可重新导出」；导出记录权限沿用导出权限，只有具备导出权限的操作人可查看、下载与合并。</span></div></div></div>';
  }
  w.PAGE_exportlog = { render: renderExportlog };
  A.on('el-download', function () { U.toast('文件在有效期内可重复下载，已开始下载'); });
  A.on('el-redo', function (ds) { var b = D.exportBatches.filter(function (x) { return x.id === ds.id; })[0]; if (!b) return U.toast('导出批次不存在', 'warn'); U.toast('「重新导出」按快照复现同一份设备台账，不必重设筛选条件与列配置：' + b.cond); F.addExportRecord(b.type, b.scope, b.cols); A.refresh(); });
  A.on('el-detail', function (ds) { var b = D.exportBatches.filter(function (x) { return x.id === ds.id; })[0]; if (!b) return U.toast('导出批次不存在', 'warn'); U.drawer({ title: '导出记录明细 · ' + b.id, body: '<table class="xc-mini-tbl">' + Object.keys(b).map(function (k) { return '<tr><th style="width:130px">' + k + '</th><td>' + H(b[k]) + '</td></tr>'; }).join('') + '</table>', footer: '<button class="xc-btn" data-act="drawer-close">关闭</button>' }); });
  A.on('el-merge', function () {
    U.modal({ title: '合并导出记录', width: 'w-lg', tag: '来源模块标为「AI 合并」· 保留来源批次链 · 人工确认后才生成最终文件',
      body: '<div class="xc-tip"><span class="i">i</span><span>同一设备多批次字段冲突时标注「冲突 / 来源批次」交人工确认，不静默覆盖、不臆造缺失值、不改动原始记录和原始文件。</span></div>' +
        '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th style="width:34px"></th><th>批次号</th><th>范围</th><th>字段列快照</th></tr></thead><tbody>' + D.exportBatches.map(function (b) { return '<tr><td><input type="checkbox" data-change="em-pick" data-id="' + b.id + '"></td><td>' + H(b.id) + '</td><td>' + H(b.scope) + '</td><td>' + H(b.cols) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
        '<div class="xc-hr"></div><div class="xc-sec-title">冲突预览</div><table class="xc-mini-tbl"><thead><tr><th>设备</th><th>字段</th><th>来源批次 A</th><th>来源批次 B</th><th>处理</th></tr></thead><tbody>' +
        [['消防应急电源', '责任人', '黄钰琳（EX…001）', '李文博（EX…002）', '冲突 / 来源批次'], ['室内消火栓', '到期时间', '2027-03-01', '—', '缺失值不臆造']].map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td><td>' + r[3] + '</td><td>' + U.tag(r[4], 'orange') + '</td></tr>'; }).join('') + '</tbody></table>',
      footer: '<span class="info">AI 输出经人工确认后才生成最终文件</span><span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="em-ok">确认合并并生成新记录</button>' });
    reg('em-pick', function () {});
    reg('em-ok', function () { D.exportBatches.unshift({ id: 'EX-AI' + Date.now().toString().slice(-5), time: D.dt(0, 17), operator: '黄钰琳', type: 'AI 合并', scope: '合并 ' + D.exportBatches.length + ' 个来源批次', cond: '来源批次链：' + D.exportBatches.map(function (b) { return b.id; }).join('、'), cols: '同字段列快照 + 冲突标注', result: '成功', valid: D.shift(7) }); U.close(); U.toast('已生成一条新的「合并导出记录」，来源模块标为「AI 合并」并保留来源批次链'); A.refresh(); });
  });

  /* v2.2：设备运行诊断 / 周期报告页面实现见 xc-diagnosis.js */

  /* ======================================================================
     4.10 移动端原型 v4.7（设备台账 / 设备巡检相关屏重做，流程闭环）
     ====================================================================== */
  var MS = {};
  function phone(title, body, opts) {
    opts = opts || {};
    return '<div class="xc-phone"><div class="status"><span>9:41</span><span>●●● ⌁ 100%</span></div>' +
      '<div class="nav">' + (opts.back ? '<span class="bk" data-act="m-go" data-s="' + opts.back + '">‹</span>' : '<span class="bk">‹</span>') + '<span>' + H(title) + '</span><span class="sp"></span>' + (opts.right || '') + '</div>' +
      '<div class="scr">' + body + '</div>' +
      (opts.tabbar !== false ? '<div class="tabbar">' + [['首页', '⌂', 'home'], ['待办', '◉', 'todo'], ['工作台', '▦', 'bench'], ['统计', '▤', 'stat'], ['我的', '☺', 'me']].map(function (x) { return '<div class="t ' + (A.state.mobileTab === x[2] ? 'on' : '') + '" data-act="m-tab" data-t="' + x[2] + '"><span class="i">' + x[1] + '</span>' + x[0] + '</div>'; }).join('') + '</div>' : '') + '</div>';
  }
  function mCard(d, extra, act) {
    var n = D.dayDiff(d.expire);
    var exp = !d.expire ? U.tag('正常', 'green') : n < 0 ? U.tag('已到期', 'red') : n <= 30 ? U.tag('即将到期', 'orange') : U.tag('正常', 'green');
    return '<div class="m-card" data-act="' + (act || 'm-dev') + '" data-id="' + d.id + '"><div class="t"><span>' + H(d.name) + '</span><span class="sp"></span>' + exp + U.workTag(d) + '</div>' +
      '<div class="m-row"><span>编号 ' + H(d.code) + ' · ' + H(d.catName) + '</span></div>' +
      '<div class="m-row"><span>' + H(d.building + ' / ' + d.floor + ' / ' + d.loc) + '</span></div>' +
      '<div class="m-row"><span>责任人 ' + H(d.owner) + ' · 有效期至 ' + H(d.expire || '—') + '</span>' + (extra || '') + '</div></div>';
  }
  function mField(label, val, act) {
    return '<div class="m-row"><span>' + label + '</span>' + (act ? '<a data-act="' + act + '">' + H(val) + ' ›</a>' : '<b>' + H(val) + '</b>') + '</div>';
  }
  var DEV0 = function () { return D.devices[0]; };

  /* ---- v4.7 移动端状态：表单值 + 来源标记 + 识别/语音/复制中间态 ---- */
  function MST() {
    var s = A.state.sub;
    if (!s.m) s.m = { form: {}, marks: {}, params: [], ai: { photos: [{ name: '铭牌照片 1.jpg' }], items: [], zoom: -1 }, voice: { rec: false, done: false }, copy: { src: '', kw: '', fields: [] }, insp: {} };
    return s.m;
  }
  function mMark(kind) {
    return { ai: '<span class="m-mark ai">AI 识别</span>', voice: '<span class="m-mark voice">语音</span>', copy: '<span class="m-mark copy">复制</span>' }[kind] || '';
  }
  var MSEC = [
    { t: '基础信息', fs: [['name', '设备名称', '请输入设备名称', ''], ['mtype', '维保设备类型', '请选择', 'mtype'], ['ftype', '设施类型', '请选择', 'ftype'],
      ['cat', '设备分类', '请选择', 'cat'], ['code', '设备编码', '拍照识别或手工输入', ''], ['sysGroup', '系统分组', '请选择', 'sysGroup'],
      ['dept', '所属部门', '请选择', 'dept'], ['owner', '责任人', '输入姓名搜索', '']] },
    { t: '位置信息', fs: [['project', '所属项目', '云南诺盾消防展会', 'project'], ['building', '所属建筑', '请选择', 'building'],
      ['floor', '所属楼层', '请选择', 'floor'], ['loc', '安装位置', '请输入安装位置', '']] },
    { t: '更多设备资料', fs: [['runDate', '投运时间', '请选择', ''], ['expire', '到期时间', '请选择', ''], ['model', '规格型号', '请输入规格型号', ''],
      ['maker', '生产厂家', '请输入生产厂家', ''], ['brand', '品牌', '请输入品牌', ''], ['capacity', '容量', '请输入容量', ''], ['unit', '单位', '请选择', 'unit']] }
  ];
  function mOpts(k) {
    var M = {
      mtype: ['消防给水设施-室内消火栓', '火灾自动报警系统-点型感烟探测器', '消防供配电设施-消防应急电源'],
      ftype: ['消防供配电设施', '火灾自动报警系统', '消防给水设施', '应急照明设施'],
      cat: (D.catFlat || []).filter(function (x) { return x.leaf; }).slice(0, 8).map(function (x) { return x.name; }),
      sysGroup: D.sysGroups || [], dept: (D.deptFlat || []).filter(function (x) { return x.leaf; }).slice(0, 6).map(function (x) { return x.path; }),
      project: ['云南诺盾消防展会'], building: ['中鼎大厦C座', '昆明医科大学第二附属医院'],
      floor: ['1层', '2层', '3层', '-1层', '6号楼'], unit: ['台', '套', '个', '组']
    };
    return M[k] && M[k].length ? M[k] : ['请选择'];
  }
  function mFormRow(f) {
    var st = MST(), k = f[0], v = st.form[k] || '', mk = st.marks[k], ctl;
    if (f[3]) ctl = '<select class="m-fsel" data-change="m-fval" data-k="' + k + '"><option value="">' + H(f[2]) + '</option>' +
      mOpts(f[3]).map(function (x) { return '<option' + (v === x ? ' selected' : '') + '>' + H(x) + '</option>'; }).join('') + '</select>';
    else ctl = '<input class="m-finp" data-change="m-fval" data-k="' + k + '" value="' + H(v) + '" placeholder="' + H(f[2]) + '">';
    return '<div class="m-fr"><span class="k">' + H(f[1]) + '</span>' + ctl + (mk ? mMark(mk) : '') + '</div>';
  }
  function mFormBody() {
    var st = MST();
    return '<div class="m-tools"><span class="t" data-act="m-go" data-s="devai">▣ 拍照识别</span>' +
      '<span class="t" data-act="m-go" data-s="devvoice">◉ 语音录入</span>' +
      '<span class="t" data-act="m-go" data-s="devcopy">⧉ 从同类复制</span></div>' +
      MSEC.map(function (g) { return '<div class="m-fsec">' + g.t + '</div><div class="m-fgroup">' + g.fs.map(mFormRow).join('') + '</div>'; }).join('') +
      '<div class="m-fgroup"><div class="m-fphoto"><span>设备照片</span><div class="m-photorow">' +
      (st.form.photo ? '<div class="m-ph"><img src="assets/img/nameplate.png"></div>' : '') +
      '<div class="m-phadd" data-act="m-go" data-s="devai">▣<small>拍照 / 上传</small></div></div></div></div>' +
      (st.params.length ? '<div class="m-fsec">设备参数键值</div><div class="m-fgroup">' + st.params.map(function (p) {
        return '<div class="m-fr"><span class="k">' + H(p.name) + '</span><span class="m-finp">' + H(p.value) + ' ' + H(p.unit) + '</span>' + mMark('ai') + '</div>';
      }).join('') + '</div>' : '');
  }

  /* ---- 图片识别：拍照 / 相册上传 / 待确认回填 ---- */
  var MAI_ITEMS = [
    { k: 'name', label: '设备名称', v: '湿式报警阀', conf: '高' },
    { k: 'code', label: '设备编码', v: 'XF-20269001', conf: '高' },
    { k: 'model', label: '规格型号', v: 'ZSFZ150', conf: '高' },
    { k: 'maker', label: '生产厂家', v: '恒盾消防科技有限公司', conf: '中' },
    { k: 'brand', label: '品牌', v: '恒盾', conf: '中' },
    { k: 'capacity', label: '容量', v: '1.6 MPa', conf: '中' },
    { k: 'p1', label: '参数键值 · 额定电压', v: '220 V', conf: '高', param: true },
    { k: 'p2', label: '参数键值 · 公称通径', v: '150 mm', conf: '中', param: true }
  ];
  function mAi() {
    var st = MST();
    if (!st.ai) st.ai = { photos: [{ name: '铭牌照片 1.jpg' }], items: [], zoom: -1 };
    if (!st.ai.items.length) st.ai.items = MAI_ITEMS.map(function (x, i) {
      return { i: i, k: x.k, label: x.label, v: x.v, conf: x.conf, param: !!x.param, on: true, ignored: false };
    });
    return st.ai;
  }

  /* ---- 语音录入：识别内容与回填结果 ---- */
  var MVOICE_ITEMS = [
    { k: 'loc', label: '安装位置', v: '中鼎大厦C座 1层大堂东侧' },
    { k: 'owner', label: '责任人', v: '黄钰琳' },
    { k: 'maker', label: '生产厂家', v: '恒盾消防科技有限公司' }
  ];

  /* ---- 从同类设备复制：可复制字段 ---- */
  var MCOPY_FIELDS = [['mtype', '维保设备类型'], ['ftype', '设施类型'], ['cat', '设备分类'], ['sysGroup', '系统分组'],
    ['dept', '所属部门'], ['owner', '责任人'], ['model', '规格型号'], ['maker', '生产厂家'],
    ['brand', '品牌'], ['capacity', '容量'], ['unit', '单位'], ['loc', '安装位置']];

  // 移动端：工作台（保留现网首页）
  MS.work = function () { return phone('工作台',
    '<div class="m-hero"><span>⌕ 搜索项目、人员、工作</span><span>☰</span></div>' +
    '<div class="m-card"><div class="t">快捷入口</div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;text-align:center;padding:4px 0">' +
    [['项目文件', '▤', 'report'], ['项目列表', '◫', 'devices'], ['人员值班', '◷', 'message'], ['设备巡检', '◎', 'tasks'], ['设备组', '▩', 'groups'], ['超期预警', '⏰', 'overdue'], ['设备台账', '▦', 'devices'], ['全部应用', '⊞', 'work']].map(function (x) {
      return '<div data-act="m-go" data-s="' + x[2] + '" style="cursor:pointer"><div class="m-ico">' + x[1] + '</div><div style="font-size:10px">' + x[0] + '</div></div>';
    }).join('') + '</div></div>' +
    '<div class="m-card"><div class="t">实时监测 <span class="sp"></span><span class="xc-muted" style="font-weight:400">当前物联接入 1 个项目</span></div>' +
    '<div class="m-stats"><div class="s"><div class="v">0</div><div class="l">报警数</div></div><div class="s"><div class="v">0</div><div class="l">故障数</div></div><div class="s"><div class="v">0</div><div class="l">其他</div></div></div></div>' +
    '<div class="m-card"><div class="t">演示项目 ▾ <span class="sp"></span><span class="xc-pill blue">＋ 创建项目</span></div>' +
    '<div class="m-map">📍 云南省昆明市 · 业主 1 人 / 技术单位 0 家</div>' +
    ['火灾报警联动控制系统', '防排烟系统', '消防给水系统', '生活供水系统'].map(function (x) {
      return '<div class="m-row"><span>' + x + '</span><span class="xc-pill">离线</span></div>';
    }).join('') + '</div>', { back: 'work' }); };

  /* ---- v4.7 设备巡检：任务列表（对齐现网 151 截图） ---- */
  MS.tasks = function () {
    var tab = MST().insp.tab || '全部';
    var body = '<div class="m-tabs2"><div class="t ' + (tab === '全部' ? 'on' : '') + '" data-act="m-task-tab" data-v="全部">全部（' + D.tasks.length + '）</div>' +
      '<div class="t ' + (tab === '待我处理' ? 'on' : '') + '" data-act="m-task-tab" data-v="待我处理">待我处理（' + D.tasks.length + '）</div></div>' +
      '<div class="m-search">⌕ 搜索</div>' +
      '<div class="m-filters">' + [['项目筛选 ▾', '项目筛选'], ['巡查状态 ▾', '巡查状态'], ['开始时间 ▾', '开始时间']].map(function (x) {
        return '<span data-act="m-act" data-msg="' + x[1] + '">' + x[0] + '</span>';
      }).join('') + '</div>' +
      D.tasks.map(function (t) {
        return '<div class="m-card m-task" data-act="m-go" data-s="inspdetail"><div class="t"><span class="m-ico sm">◉</span>' + H(t.name) + '<span class="sp"></span>' +
          U.tag(t.status === '进行中' ? '进行中' : '等待开始', t.status === '进行中' ? 'blue' : 'orange') + '</div>' +
          '<div class="m-row"><span>巡检周期</span><b>' + H(t.cycle) + '</b></div>' +
          '<div class="m-row"><span>检查负责人 / 参与人</span><b>' + H(t.owner) + '</b></div>' +
          '<div class="m-row"><span>起止时间</span><b>' + t.start + ' ~ ' + t.end + '</b></div>' +
          '<div class="m-row"><span>完成时间</span><b>' + (t.status === '已完成' ? t.end : '--') + '</b></div>' +
          '<div class="m-row"><span>是否有异常设备</span><b>' + (D.records.some(function (r) { return r.taskId === t.id && r.result === '异常'; }) ? '是' : '否') + '</b></div>' +
          '<div class="m-stats six"><div class="s"><div class="v">' + t.deviceIds.length + '</div><div class="l">总设备</div></div>' +
          '<div class="s"><div class="v">2</div><div class="l">待检</div></div><div class="s"><div class="v">3</div><div class="l">已检</div></div>' +
          '<div class="s"><div class="v">1</div><div class="l">异常</div></div><div class="s"><div class="v">0</div><div class="l">上报工单</div></div>' +
          '<div class="s"><div class="v">1</div><div class="l">上报隐患</div></div></div></div>';
      }).join('') + '<div class="m-fixed"><div class="m-btn" data-act="m-go" data-s="newinsp">＋ 新增</div></div>';
    return phone('设备巡检', body, { back: 'work' });
  };
  MS.inspdetail = function () {
    var sub = A.state.sub.mInspTab || '设备列表';
    var body = '<div class="m-card"><div class="t">12月消防设施月度巡检 <span class="sp"></span>' + U.tag('进行中', 'blue') + '</div>' +
      '<div class="m-row"><span>检查负责人 黄钰琳</span><b>截止 ' + D.shift(6) + '</b></div></div>' +
      '<div class="m-stats six"><div class="s"><div class="v">12</div><div class="l">总设备</div></div><div class="s"><div class="v">8</div><div class="l">待检</div></div>' +
      '<div class="s"><div class="v">4</div><div class="l">已检</div></div><div class="s"><div class="v">2</div><div class="l">异常</div></div>' +
      '<div class="s"><div class="v">0</div><div class="l">上报工单</div></div><div class="s"><div class="v">1</div><div class="l">上报隐患</div></div></div>' +
      '<div class="m-funcs"><div class="f" data-act="m-go" data-s="scan"><span class="i">▣</span>扫码巡检</div>' +
      '<div class="f" data-act="m-go" data-s="report"><span class="i">⇩</span>报告下载</div>' +
      '<div class="f" data-act="m-go" data-s="overdue"><span class="i">⏰</span>超期预警</div></div>' +
      '<div class="m-tabs">' + ['设备列表', '设备组', '巡检路线', '问题记录'].map(function (x) { return '<div class="t ' + (sub === x ? 'on' : '') + '" data-act="m-sub" data-v="' + x + '">' + x + '</div>'; }).join('') + '</div>';
    if (sub === '设备列表') body += '<div class="m-filters">' + ['建筑+楼层 ▾', '维保设备类型 ▾', '巡查状态 ▾'].map(function (x) {
      return '<span data-act="m-act" data-msg="' + x + '">' + x + '</span>';
    }).join('') + '</div><div class="m-search">⌕ 搜索</div>' + D.devices.slice(0, 5).map(function (d) { return mCard(d); }).join('');
    else if (sub === '设备组') body += D.groups.slice(0, 3).map(function (g) { return '<div class="m-card" data-act="m-go" data-s="groupdetail"><div class="t">▩ ' + H(g.name) + '<span class="sp"></span><span class="xc-pill blue">进度：3 / ' + g.deviceIds.length + '</span></div>' +
      '<div class="m-row"><span>' + H(g.building + ' / ' + g.floor) + ' · ' + H(g.loc) + '</span></div><div class="m-row"><span>检查人 黄钰琳 · 检查时间 ' + D.TODAY + '</span></div></div>'; }).join('');
    else if (sub === '巡检路线') body += ['3栋', '4栋', '5栋', '1栋'].map(function (x, i) {
      return '<div class="m-card"><div class="t">' + x + '<span class="sp"></span><a data-act="m-route" data-v="' + x + '">▾</a></div>' +
        '<div class="m-stats"><div class="s"><div class="v">' + (i === 3 ? 2 : 1) + '</div><div class="l">总设备</div></div><div class="s"><div class="v">' + (i === 3 ? 1 : i === 0 ? 1 : 0) + '</div><div class="l">待检</div></div>' +
        '<div class="s"><div class="v">0</div><div class="l">已检</div></div><div class="s"><div class="v">0</div><div class="l">异常</div></div></div></div>';
    }).join('');
    else body += ['005号干粉灭火器', '室内消火栓 006'].map(function (x) {
      return '<div class="m-card"><div class="t">' + x + '</div><div class="m-row"><span>检查项：外观与标识</span></div>' +
        '<div class="m-row"><span>检查结果</span><b class="xc-red">异常</b></div>' +
        '<div class="m-row"><span>检查人 黄钰琳 · ' + D.TODAY + '</span></div>' +
        '<div class="m-btn ghost" data-act="m-problem">上报问题</div></div>';
    }).join('');
    body += '<div class="m-fixed"><div class="m-btn" data-act="m-go" data-s="inspsubmit">提交</div></div>';
    return phone('设备巡检详情', body, { back: 'tasks' });
  };
  MS.groupdetail = function () {
    var g = D.groups[0];
    return phone('设备组详情', '<div class="m-card"><div class="t">' + H(g.name) + '<span class="sp"></span><a data-act="m-go" data-s="groupedit">编辑设备组</a></div>' +
      '<div class="m-row"><span>建筑楼层 ' + H(g.building + '/' + g.floor) + '</span><span>安装位置 ' + H(g.loc) + '</span></div><div class="m-row"><span>检查人 黄钰琳</span><span>检查时间 ' + D.TODAY + '</span></div></div>' +
      '<div class="m-card"><div class="t">本组设备 <span class="sp"></span><span class="xc-pill blue">共 ' + g.deviceIds.length + ' 台</span></div></div>' +
      g.deviceIds.map(function (id) { var d = D.byId(id); return d ? mCard(d, '<b class="xc-pill blue">已检 1/' + D.taskCount(d) + '</b>') : ''; }).join('') +
      '<div class="m-card"><div class="m-row"><span>本组已检 3 条</span><b>异常 1 条</b></div></div>', { back: 'inspdetail' });
  };
  // 设备巡检一页一台 + 有效期四档 + 检查项可填写
  MS.deviceinsp = function () {
    var d = D.byId(A.state.sub.mDeviceId) || D.devices[0], n = D.dayDiff(d.expire), st = MST();
    var validTxt = !d.expire ? '有效期至 —' : n < 0 ? '有效期至 ' + d.expire + '（已超期 ' + (-n) + ' 天）' : n <= 30 ? '有效期至 ' + d.expire + '（' + n + ' 天后到期）' : '有效期至 ' + d.expire;
    var items = [['外观完好性', 'select', ['正常', '异常']], ['压力指示', 'number', ''], ['接线端子', 'select', ['正常', '异常']], ['安装牢固度', 'select', ['牢固', '松动']]];
    return phone('设备巡检', '<div class="m-card"><div class="t">' + H(d.name) + '<span class="sp"></span>' + U.tag('待检查', 'orange') + '</div>' +
      '<div class="m-row"><span>编号 ' + H(d.code) + ' · ' + H(d.building + '/' + d.floor) + '</span></div>' +
      '<div class="m-row"><span class="' + (n < 0 ? 'xc-red' : n <= 30 ? 'xc-orange' : '') + '">' + validTxt + '</span><a data-act="m-go" data-s="modifyvalid">修改有效期</a></div>' +
      '<div class="m-row"><span>查看诊断报告</span><a data-act="m-go" data-s="diagdrawer">查看 ›</a></div></div>' +
      '<div class="m-card"><div class="t">诊断关注</div>' +
      '<div class="m-row"><span>主回路电压 187 V</span><b>198~242V</b></div>' +
      '<div class="m-row"><span>通讯链路</span><b class="xc-red">中断</b></div></div>' +
      '<div class="m-card"><div class="t">检查项</div>' + items.map(function (x, i) {
        var v = st.insp['i' + i] || '';
        var ctl = x[1] === 'select'
          ? '<select class="m-fsel" data-change="m-insp-ans" data-i="' + i + '"><option value="">请选择</option>' + x[2].map(function (o) { return '<option' + (v === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>'
          : '<input class="m-finp" data-change="m-insp-ans" data-i="' + i + '" value="' + H(v) + '" placeholder="请输入读数">';
        return '<div class="m-fr"><span class="k">' + x[0] + '</span>' + ctl +
          '<span class="m-mini" data-act="m-insp-photo" data-i="' + i + '">▣</span><span class="m-mini" data-act="m-insp-voice" data-i="' + i + '">◉</span></div>';
      }).join('') + '</div>' +
      '<div class="m-fixed"><div class="m-btn" data-act="m-submit">提交本台检查结果</div></div>', { back: 'inspdetail', tabbar: false });
  };
  MS.diagdrawer = function () {
    return phone('诊断报告（抽屉）', '<div class="m-card"><div class="t">结论摘要 <span class="sp"></span>' + U.tag('存在异常项', 'red') + '</div>' +
      '<div class="m-row"><span>异常项数</span><b>3</b></div><div class="m-row"><span>当前设备相关诊断项</span><b>3 项</b></div></div>' +
      '<div class="m-card"><div class="t">当前设备相关诊断项</div>' + ['主回路电压 187V', '通讯链路 中断', '备用电源容量 62%'].map(function (x) { return '<div class="m-row"><span>' + x + '</span><a data-act="m-focus">重点关注</a></div>'; }).join('') + '</div>' +
      '<div class="m-fixed"><div class="m-btn ghost" data-act="m-go" data-s="fullreport">查看完整报告</div></div>', { back: 'deviceinsp', tabbar: false });
  };
  MS.fullreport = function () { return phone('完整诊断报告', '<div class="m-card"><div class="t">结论汇总</div><div class="m-row"><span>评分</span><b>72</b></div></div><div class="m-card"><div class="t">时间轴 / 运行汇总 / 设备明细</div><div class="m-row"><span>按现有设备运行诊断功能原样展示</span></div></div>', { back: 'diagdrawer', tabbar: false }); };
  MS.overdue = function () {
    var list = overdueList().slice(0, 8);
    return phone('超期预警', '<div class="m-card"><div class="t">筛选</div><div style="display:flex;gap:5px"><select class="xc-sel sm" style="flex:1;height:26px"><option>建筑楼层</option></select><select class="xc-sel" style="flex:1;height:26px"><option>设备分类</option></select><select class="xc-sel" style="flex:1;height:26px"><option>是否超期</option></select></div></div>' +
      list.map(function (d) { var n = D.dayDiff(d.expire); return '<div class="m-card" data-act="m-selov" data-id="' + d.id + '"><div class="t">' + H(d.name) + '<span class="sp"></span><b class="' + (n < 0 ? 'xc-red' : 'xc-orange') + '">' + (n < 0 ? '已超期 ' + (-n) + ' 天' : n + ' 天后到期') + '</b></div>' +
        '<div class="m-row"><span>' + H(d.catName) + ' · ' + H(d.building + '/' + d.floor) + ' · ' + H(d.expire) + '</span></div></div>'; }).join('') +
      '<div class="m-fixed"><div class="m-btn dis" id="mOvBtn">修改有效期</div></div>', { back: 'inspdetail', tabbar: false });
  };
  MS.modifyvalid = function () {
    return phone('修改有效期', '<div class="m-card"><div class="t">设备信息</div><div class="m-row"><span>设备名称</span><b>消防应急电源</b></div><div class="m-row"><span>设备编号</span><b>XF-20260001</b></div><div class="m-row"><span>位置</span><b>中鼎大厦C座 / 1层</b></div></div>' +
      '<div class="m-card"><div class="t">修改项</div><div class="m-row"><span><span class="xc-red">*</span> 到期时间</span><input type="date" class="xc-inp" style="width:150px;height:28px" value="' + D.shift(180) + '"></div>' +
      '<div class="m-row"><span>修改备注</span><input class="xc-inp" style="width:150px;height:28px" placeholder="请输入"></div></div>' +
      '<div class="m-fixed"><div class="m-btn" data-act="m-savevalid">保存</div></div>', { back: 'overdue', tabbar: false });
  };
  MS.newinsp = function () {
    return phone('选择设备', '<div class="m-card"><div class="t">筛选栏 <span class="sp"></span><span class="xc-pill blue" id="mGroupCnt">已选 0 组</span></div>' +
      '<div style="display:flex;gap:5px;flex-wrap:wrap">' + ['建筑楼层', '设备分类', '部门负责人', '到期时间', '设备组'].map(function (x) { return '<span class="xc-pill" ' + (x === '设备组' ? 'data-act="m-go" data-s="groupmulti"' : '') + ' style="padding:5px 9px;cursor:pointer">' + x + '</span>'; }).join('') + '</div></div>' +
      D.devices.slice(0, 6).map(function (d) { return mCard(d); }).join('') +
      '<div class="m-fixed"><div class="m-btn" data-act="m-newtask">确定并新建任务</div></div>', { back: 'work', tabbar: false });
  };
  MS.groupmulti = function () {
    return phone('设备组多选', '<div class="m-card"><div class="t">设备组 <span class="sp"></span><a data-act="m-gclear">清空</a></div>' +
      D.groups.map(function (g) { return '<div class="m-row" style="padding:8px 0;border-bottom:1px solid var(--xc-border-2)"><span>' + H(g.name) + '</span><span><b>' + g.deviceIds.length + ' 台</b> <input type="checkbox" data-change="m-gpick" data-id="' + g.id + '"></span></div>'; }).join('') + '</div>' +
      '<div class="m-fixed"><div class="m-row" style="margin-bottom:6px"><span id="mGSel">已选 0 组</span><b>与其他筛选叠加</b></div><div class="m-btn" data-act="m-go" data-s="newinsp">确定</div></div>', { back: 'newinsp', tabbar: false });
  };
  MS.groups = function () {
    return phone('设备组', '<div class="m-card"><input class="xc-inp" placeholder="按组名称搜索"><div style="display:flex;gap:5px;margin-top:6px"><select class="xc-sel" style="flex:1;height:26px"><option>建筑楼层</option></select><select class="xc-sel" style="flex:1;height:26px"><option>设备分类</option></select></div></div>' +
      D.groups.map(function (g) { return '<div class="m-card" data-act="m-go" data-s="groupedit"><div class="t">' + H(g.name) + '<span class="sp"></span><span class="xc-pill blue">' + g.deviceIds.length + ' 台</span></div>' +
        '<div class="m-row"><span>' + H(g.building + '/' + g.floor) + ' · ' + H(g.loc) + '</span></div><div class="m-row"><span>可混不同分类</span><a data-act="m-gdel" data-id="' + g.id + '" class="xc-red">删除</a></div></div>'; }).join('') +
      '<div class="m-fixed"><div class="m-btn" data-act="m-go" data-s="groupnew">＋ 新建组</div></div>', { back: 'work', tabbar: false });
  };
  MS.groupnew = function () {
    return phone('新建设备组', '<div class="m-card"><div class="t">填写三项</div><div class="m-row"><span><span class="xc-red">*</span> 组名称</span><input class="xc-inp" style="width:160px;height:28px" placeholder="请输入"></div>' +
      '<div class="m-row"><span>建筑楼层</span><a data-act="m-picker">选择 ›</a></div><div class="m-row"><span>安装位置</span><a data-act="m-picker">选择 ›</a></div></div>' +
      '<div class="m-fixed"><div class="m-btn" data-act="m-gsave">保存</div></div>', { back: 'groups', tabbar: false });
  };
  MS.groupedit = function () {
    var g = D.groups[0];
    return phone('设备组维护', '<div class="m-card"><div class="t">' + H(g.name) + '<span class="sp"></span><a data-act="m-gsave">保存</a></div></div>' +
      '<div class="m-card"><div class="t">组内设备 <span class="sp"></span><a data-act="m-batchrm" class="xc-red">批量移除</a></div>' +
      g.deviceIds.slice(0, 4).map(function (id) { var d = D.byId(id); return d ? '<div class="m-row" style="padding:8px 0;border-bottom:1px solid var(--xc-border-2)"><span>' + H(d.name) + '</span><a data-act="m-rm" class="xc-red">移除</a></div>' : ''; }).join('') + '</div>' +
      '<div class="m-fixed"><div style="display:flex;gap:8px"><div class="m-btn ghost" style="flex:1" data-act="m-go" data-s="groupqr">组二维码</div><div class="m-btn" style="flex:1" data-act="m-go" data-s="groupadddev">＋ 新增设备</div></div></div>', { back: 'groups', tabbar: false });
  };
  MS.groupadddev = function () {
    var g = D.groups[0], s = A.state.sub;
    var sel = s.mAddSel || (s.mAddSel = []);
    var pg = s.mAddPage || 1;
    var cand = D.devices.filter(function (d) { return g.deviceIds.indexOf(d.id) < 0; });
    var pages = Math.max(1, Math.ceil(cand.length / 5));
    pg = Math.min(pg, pages);
    var rows = cand.slice((pg - 1) * 5, pg * 5).map(function (d) {
      var on = sel.indexOf(d.id) >= 0;
      return '<div class="m-row" data-act="m-addpick" data-id="' + d.id + '" style="padding:8px 0;border-bottom:1px solid var(--xc-border-2);cursor:pointer">' +
        '<span style="width:18px;color:' + (on ? 'var(--xc-primary)' : 'var(--xc-muted)') + '">' + (on ? '☑' : '☐') + '</span>' +
        '<span style="flex:1"><b style="font-size:11px">' + H(d.name) + '</b><br><span class="xc-muted" style="font-size:10px">' + H(d.code) + ' · ' + H(d.building + ' / ' + d.floor) + '</span></span>' + U.expTag(d) + '</div>';
    }).join('');
    return phone('新增设备', '<div class="m-card"><div class="t">可选设备清单 <span class="sp"></span><span class="xc-pill blue">已选 ' + sel.length + ' 台</span></div>' + (rows || '<div class="xc-muted">暂无可选设备</div>') +
      '<div style="display:flex;gap:6px;margin-top:8px"><span class="m-btn ghost" style="flex:1" data-act="m-addpg" data-p="' + (pg - 1) + '">‹ 上一页</span>' +
      '<span class="xc-muted" style="align-self:center;font-size:10px">' + pg + '/' + pages + '</span>' +
      '<span class="m-btn ghost" style="flex:1" data-act="m-addpg" data-p="' + (pg + 1) + '">下一页 ›</span></div></div>' +
      '<div class="m-fixed"><div class="m-row" style="margin-bottom:6px"><span>只影响之后新建的任务</span><b class="xc-blue">已选 ' + sel.length + ' 台</b></div>' +
      '<div class="m-btn" data-act="m-addok">确定加入本组</div></div>', { back: 'groupedit', tabbar: false });
  };
  MS.groupqr = function () { return phone('组二维码', '<div class="m-card" style="text-align:center"><div class="t" style="justify-content:center">一层大堂消防设备组</div><div class="xc-qrbox" style="margin:12px auto;width:150px;height:150px"></div></div>', { back: 'groupedit', tabbar: false }); };

  /* ---- v4.7 设备台账：列表 / 筛选 / 详情 / 新增 ---- */
  MS.devices = function () {
    return phone('设备列表',
      '<div class="m-filters">' + [['建筑+楼层 ▾', 'm-go', 'devfilter'], ['部门+负责人 ▾', 'm-go', 'devfilter'], ['到期时间 ▾', 'm-go', 'devfilter']].map(function (x) {
        return '<span data-act="' + x[1] + '" data-s="' + x[2] + '">' + x[0] + '</span>';
      }).join('') + '</div>' +
      '<div class="m-search">⌕ 搜索设备名称 / 编号 / 责任人</div>' +
      D.devices.slice(0, 6).map(function (d) {
        return '<div class="m-card m-dev" data-act="m-devdetail" data-id="' + d.id + '"><div class="t">' + H(d.name) + '<span class="sp"></span>' + U.expTag(d) + '</div>' +
          '<div class="m-row"><span>编号</span><b>' + H(d.code) + '</b></div>' +
          '<div class="m-row"><span>责任人</span><b>' + H(d.owner) + '</b></div>' +
          '<div class="m-row"><span>安装位置</span><b>' + H(d.building + ' / ' + d.floor + ' / ' + d.loc) + '</b></div>' +
          '<div class="m-row"><span>所属部门</span><b>' + H(d.dept) + '</b></div>' +
          '<div class="m-row"><span>到期时间</span><b>' + H(d.expire || '—') + '</b></div></div>';
      }).join('') +
      '<div style="height:48px"></div><div class="m-fixed triple">' +
      '<span class="m-btn ghost" data-act="m-act" data-msg="批量操作">批量操作</span>' +
      '<span class="m-btn ghost" data-act="m-go" data-s="devbatch">批量新增设备</span>' +
      '<span class="m-btn" data-act="m-go" data-s="devnew">新增设备</span></div>', { back: 'work', tabbar: false }); };
  MS.scan = function () { return phone('扫码巡检', '<div class="m-card" style="text-align:center;padding:30px 10px"><div style="font-size:60px;color:var(--xc-primary)">▣</div><div class="xc-b" style="margin:10px 0">扫设备码</div></div><div class="m-fixed"><div class="m-btn" data-act="m-go" data-s="deviceinsp">模拟扫码成功</div></div>', { back: 'inspdetail', tabbar: false }); };
  MS.report = function () { return phone('报告下载', '<div class="m-card"><div class="t">诊断报告</div><div class="m-row"><span>12月设备运行诊断报告.pdf</span><a data-act="toast" data-msg="报告二维码只用于查看电子报告">下载</a></div></div>', { back: 'inspdetail', tabbar: false }); };
  MS.me = function () { return phone('我的', '<div class="m-card"><div class="t">黄钰琳 <span class="sp"></span><span class="xc-pill blue">工程部</span></div></div>', { back: 'work' }); };
  MS.devfilter = function () { return phone('筛选设备', '<div class="m-card"><div class="t">筛选条件</div>' +
    ['关键词', '选择分类', '所属部门', '到期情况', '巡检状态', '建筑楼层'].map(function (x) { return '<div class="m-row"><span>' + x + '</span><a data-act="m-act" data-msg="筛选">请选择 ›</a></div>'; }).join('') + '</div>' +
    '<div class="m-fixed"><div style="display:flex;gap:8px"><div class="m-btn ghost" style="flex:1" data-act="m-act" data-msg="已重置">重置</div>' +
    '<div class="m-btn" style="flex:1" data-act="m-go" data-s="devices">查询</div></div></div>', { back: 'devices', tabbar: false }); };
  MS.devdetail = function () {
    var d = D.byId(A.state.sub.mDeviceId) || DEV0();
    return phone('设备详情', '<div class="m-card"><div class="t">' + H(d.name) + '<span class="sp"></span>' + U.workTag(d) + '</div>' +
      '<div class="m-row"><span>' + H(d.code) + ' · ' + H(d.catName) + '</span></div><div class="m-row"><span>' + H(d.building + ' / ' + d.floor + ' / ' + d.loc) + '</span></div></div>' +
      '<div class="m-card"><div class="t">设备信息</div>' +
      [['设备编号', d.code], ['维保设备类型', d.mtype], ['设施类型', d.ftype], ['责任人', d.owner], ['所属部门', d.dept], ['投运日期', d.runDate], ['到期时间', d.expire || '—'], ['生产厂家', d.maker], ['规格型号', d.model]].map(function (x) { return mField(x[0], x[1]); }).join('') + '</div>' +
      '<div class="m-card"><div class="t">功能</div>' +
      '<div class="m-row"><span>设备参数键值</span><a data-act="m-go" data-s="devparam">查看 ›</a></div>' +
      '<div class="m-row"><span>设备照片</span><a data-act="m-go" data-s="devphotos">查看 ›</a></div>' +
      '<div class="m-row"><span>零部件</span><a data-act="m-go" data-s="parts">查看 ›</a></div>' +
      '<div class="m-row"><span>更换 / 维修记录</span><a data-act="m-go" data-s="replacelog">查看 ›</a></div>' +
      '<div class="m-row"><span>二维码</span><a data-act="m-go" data-s="devqr">查看 ›</a></div></div>' +
      '<div class="m-fixed"><div style="display:flex;gap:8px"><div class="m-btn ghost" style="flex:1" data-act="m-go" data-s="devcopy">从同类复制</div>' +
      '<div class="m-btn" style="flex:1" data-act="m-go" data-s="devedit">编辑设备</div></div></div>', { back: 'devices', tabbar: false }); };
  MS.devnew = function () {
    return phone('新增设备', mFormBody() +
      '<div class="m-fixed"><div style="display:flex;gap:8px"><span class="m-btn ghost" style="flex:1" data-act="m-form-reset">重置</span>' +
      '<span class="m-btn" style="flex:1" data-act="m-new-submit">提交</span></div></div>', { back: 'devices', tabbar: false });
  };
  MS.devedit = function () { var d = D.byId(A.state.sub.mDeviceId) || DEV0(); return phone('编辑设备', '<div class="m-card"><div class="t">' + H(d.name) + '</div>' +
    [['设备名称', d.name], ['设备编号', d.code], ['规格型号', d.model], ['生产厂家', d.maker], ['责任人', d.owner], ['安装位置', d.loc], ['到期时间', d.expire || '—']].map(function (x) { return '<div class="m-row"><span>' + x[0] + '</span><a data-act="m-act" data-msg="可直接修改">' + H(x[1]) + '</a></div>'; }).join('') + '</div>' +
    '<div class="m-fixed"><div style="display:flex;gap:8px"><div class="m-btn ghost" style="flex:1" data-act="m-go" data-s="devvoice">语音录入</div>' +
    '<div class="m-btn" style="flex:1" data-act="m-act" data-msg="已保存编辑">保存</div></div></div>', { back: 'devdetail', tabbar: false }); };
  MS.devparam = function () { var d = D.byId(A.state.sub.mDeviceId) || DEV0(), st = MST(); return phone('设备参数键值', '<div class="m-card"><div class="t">' + H(d.name) + ' <span class="sp"></span><a data-act="m-param-add">＋ 添加</a></div>' +
    (d.params || []).slice(0, 6).map(function (p) { return '<div class="m-row"><span>' + H(p.name) + '</span><b>' + H(p.value) + ' ' + H(p.unit) + '</b></div>'; }).join('') +
    st.params.map(function (p) { return '<div class="m-row"><span>' + H(p.name) + '</span><b>' + H(p.value) + '</b></div>'; }).join('') + '</div>', { back: 'devdetail', tabbar: false }); };
  MS.devphotos = function () { return phone('设备照片', '<div class="m-card"><div class="t">设备照片 <span class="sp"></span><span class="xc-pill blue">3 张</span></div>' +
    '<div class="m-photorow"><div class="m-ph"><img src="assets/img/nameplate.png"></div>' +
    '<div class="m-phadd" data-act="m-ai-shot">▣<small>拍照</small></div>' +
    '<div class="m-phadd" data-act="m-ai-upload">＋<small>相册</small></div></div></div>', { back: 'devdetail', tabbar: false }); };
  /* 图片识别：拍照 / 上传 / 勾选 / 编辑 / 忽略 / 确认回填 */
  MS.devai = function () {
    var ai = mAi();
    var chosen = ai.items.filter(function (x) { return x.on && !x.ignored; }).length;
    var body = '<div class="m-card"><div class="t">识别图片 <span class="sp"></span><span class="xc-pill blue">' + ai.photos.length + ' 张</span></div>' +
      '<div class="m-photorow">' + ai.photos.map(function (p, i) {
        return '<div class="m-ph' + (ai.zoom === i ? ' on' : '') + '" data-act="m-ai-zoom" data-i="' + i + '"><img src="assets/img/nameplate.png"><span>' + H(p.name) + '</span><i data-act="m-ai-del" data-i="' + i + '">×</i></div>';
      }).join('') +
      '<div class="m-phadd" data-act="m-ai-shot">▣<small>拍照</small></div>' +
      '<div class="m-phadd" data-act="m-ai-upload">＋<small>相册上传</small></div></div></div>' +
      (ai.zoom >= 0 && ai.photos[ai.zoom] ? '<div class="m-card"><img class="m-zoomimg" src="assets/img/nameplate.png"><div class="m-row"><span>' + H(ai.photos[ai.zoom].name) + '</span><a data-act="m-ai-zoom" data-i="-1">收起</a></div></div>' : '') +
      '<div class="m-card"><div class="t">待确认回填 <span class="sp"></span><span class="xc-pill blue">' + chosen + ' 项</span></div>' +
      ai.items.map(function (x) {
        return '<div class="m-airow' + (x.ignored ? ' off' : '') + '">' +
          '<input type="checkbox" data-change="m-ai-toggle" data-i="' + x.i + '"' + (x.on && !x.ignored ? ' checked' : '') + (x.ignored ? ' disabled' : '') + '>' +
          '<div class="b"><div class="l">' + H(x.label) + mMark('ai') + '</div>' +
          '<input class="m-finp" data-change="m-ai-edit" data-i="' + x.i + '" value="' + H(x.v) + '"></div>' +
          '<a data-act="m-ai-ignore" data-i="' + x.i + '">' + (x.ignored ? '恢复' : '忽略') + '</a></div>';
      }).join('') + '</div>' +
      '<div class="m-fixed"><div style="display:flex;gap:8px"><span class="m-btn ghost" style="flex:1" data-act="m-ai-cancel">取消</span>' +
      '<span class="m-btn" style="flex:1" data-act="m-ai-ok">确认回填 ' + chosen + ' 项</span></div></div>';
    return phone('图片识别', body, { back: 'devnew', tabbar: false });
  };
  /* 语音录入：当前页透明遮罩，原表单不关闭 */
  MS.devvoice = function () {
    var v = MST().voice;
    var layer = '<div class="m-voice"><div class="box"><div class="hd">语音录入<span class="sp"></span><a data-act="m-voice-cancel">×</a></div>' +
      '<div class="wave">' + (v.rec ? '● 录音中…' : v.done ? '✓ 识别完成' : '点下方按钮开始说话') + '</div>' +
      '<div class="txt">' + (v.rec || v.done ? '这台设备安装在中鼎大厦C座 1层大堂东侧，责任人黄钰琳，生产厂家恒盾消防科技有限公司。' : '—') + '</div>' +
      '<div class="res">' + (v.done ? MVOICE_ITEMS.map(function (x) { return '<div class="m-row"><span>' + x.label + '</span><b>' + H(x.v) + '</b></div>'; }).join('') : '') + '</div>' +
      '<div class="bt">' + (v.done ? '<span class="m-btn" data-act="m-voice-ok">确认回填 ' + MVOICE_ITEMS.length + ' 项</span>' :
        '<span class="m-btn" data-act="m-voice-rec">' + (v.rec ? '结束录音' : '开始录音') + '</span>') +
      '<span class="m-btn ghost" data-act="m-voice-cancel">取消</span></div></div></div>';
    return phone('新增设备', '<div class="m-voice-under">' + mFormBody() + '</div>' + layer, { back: 'devnew', tabbar: false });
  };
  /* 从同类设备复制：选源设备 → 勾选字段 → 变更预览 → 回填标记 */
  MS.devcopy = function () {
    var st = MST(), c = st.copy, src = D.byId(c.src);
    var list = D.devices.filter(function (d) { return !c.kw || d.name.indexOf(c.kw) >= 0 || d.code.indexOf(c.kw) >= 0; }).slice(0, 6);
    var body = '<div class="m-card"><div class="t">选择源设备</div>' +
      '<input class="m-search2" data-change="m-copy-kw" placeholder="搜索设备名称 / 编号" value="' + H(c.kw || '') + '"></div>' +
      (src ? '<div class="m-card"><div class="t">回填字段 <span class="sp"></span><a data-act="m-copy-all">全选</a></div>' +
        MCOPY_FIELDS.map(function (f) {
          return '<div class="m-row"><label class="m-ck"><input type="checkbox" data-change="m-copy-field" data-k="' + f[0] + '"' + (c.fields.indexOf(f[0]) >= 0 ? ' checked' : '') + '>' + f[1] + '</label>' +
            '<b>' + H(String(src[f[0]] || '—')) + '</b></div>';
        }).join('') + '</div>' : '') +
      '<div class="m-card"><div class="t">同类型设备</div>' + list.map(function (d) {
        return '<div class="m-row' + (c.src === d.id ? ' on' : '') + '" data-act="m-copy-pick" data-id="' + d.id + '" style="cursor:pointer"><span>' + H(d.name) + '</span><b>' + H(d.code) + '</b></div>';
      }).join('') + '</div>' +
      '<div class="m-fixed"><div class="m-row" style="margin-bottom:6px"><span>变更预览</span><b class="xc-blue">回填 ' + c.fields.length + ' 项</b></div>' +
      '<div class="m-btn" data-act="m-copy-ok">确认回填并标记</div></div>';
    return phone('从同类设备复制', body, { back: 'devnew', tabbar: false });
  };
  MS.devqr = function () { var d = D.byId(A.state.sub.mDeviceId) || DEV0(); return phone('设备二维码', '<div class="m-card" style="text-align:center"><div class="t" style="justify-content:center">' + H(d.name) + '</div>' +
    '<div class="xc-qrbox" style="margin:12px auto;width:150px;height:150px"></div><div class="xc-muted">编号 ' + H(d.code) + '</div></div>' +
    '<div class="m-fixed"><div style="display:flex;gap:8px"><div class="m-btn ghost" style="flex:1" data-act="m-act" data-msg="已下载二维码标签">下载</div>' +
    '<div class="m-btn" style="flex:1" data-act="m-act" data-msg="已发起打印批次">打印</div></div></div>', { back: 'devdetail', tabbar: false }); };
  MS.devbatch = function () { return phone('批量新增 / 导入', '<div class="m-card"><div class="t">批量新增设备</div>' +
    '<div class="m-row"><span>开始编号</span><input class="m-finp" data-change="m-fval" data-k="batchStart" placeholder="XF-20269001"></div>' +
    '<div class="m-row"><span>创建数量</span><input class="m-finp" data-change="m-fval" data-k="batchNum" placeholder="6"></div>' +
    '<div class="m-row"><span>拍照识别建档</span><a data-act="m-go" data-s="devai">进入 ›</a></div></div>' +
    '<div class="m-card"><div class="t">清单格式转换 / 批量导入</div>' +
    '<div class="m-row"><span>上传线下台账清单</span><a data-act="m-act" data-msg="转换汇总已生成">转换 ›</a></div>' +
    '<div class="m-row"><span>上传平台模板文件</span><a data-act="m-act" data-msg="校验汇总已生成">导入 ›</a></div></div>' +
    '<div class="m-fixed"><div class="m-btn" data-act="m-batch-ok">批量创建</div></div>', { back: 'devices', tabbar: false }); };
  MS.parts = function () { return phone('零部件管理', '<div class="m-card"><div class="t">零部件 <span class="sp"></span><a data-act="m-go" data-s="partnew">＋ 新增</a></div></div>' +
    D.parts.slice(0, 6).map(function (p) { return '<div class="m-card" data-act="m-go" data-s="partdetail"><div class="t">' + H(p.name) + '</div>' +
      '<div class="m-row"><span>' + H(p.code) + ' · ' + H(p.model || '—') + '</span></div></div>'; }).join(''), { back: 'devdetail', tabbar: false }); };
  MS.partnew = function () { return phone('新增零部件', '<div class="m-card"><div class="t">零部件信息</div>' +
    [['零部件名称', '请输入'], ['部件分组', '请选择 ›'], ['部件编号', '请输入'], ['规格型号', '请输入'], ['生产厂家', '请输入']].map(function (x) { return '<div class="m-row"><span>' + x[0] + '</span><a data-act="m-act" data-msg="与 PC 端口径一致">' + x[1] + '</a></div>'; }).join('') + '</div>' +
    '<div class="m-fixed"><div class="m-btn" data-act="m-act" data-msg="已新增零部件">确认</div></div>', { back: 'parts', tabbar: false }); };
  MS.partdetail = function () { var p = D.parts[0]; return phone('零部件详情', '<div class="m-card"><div class="t">' + H(p.name) + '</div>' +
    [['部件编号', p.code], ['规格型号', p.model || '—'], ['生产厂家', p.maker || '—'], ['所属设备', DEV0().name]].map(function (x) { return mField(x[0], x[1]); }).join('') + '</div>', { back: 'parts', tabbar: false }); };
  MS.insprecord = function () { return phone('巡检记录', D.records.slice(0, 6).map(function (r) { var d = D.byId(r.deviceId); return '<div class="m-card"><div class="t">' + H(d ? d.name : '设备') + '<span class="sp"></span>' + U.tag(r.result, r.result === '异常' ? 'red' : 'green') + '</div>' +
    '<div class="m-row"><span>' + H(r.time) + ' · ' + H(r.checker) + '</span><b>' + H(r.checkStatus) + '</b></div></div>'; }).join(''), { back: 'inspdetail', tabbar: false }); };
  MS.inspsubmit = function () { return phone('提交检查结果', '<div class="m-card"><div class="t">提交确认</div>' +
    '<div class="m-row"><span>已检 / 应检</span><b>12 / 12</b></div><div class="m-row"><span>异常项</span><b class="xc-red">2</b></div>' +
    '<div class="m-row"><span>离线暂存</span><b>恢复网络后提交</b></div></div>' +
    '<div class="m-fixed"><div class="m-btn" data-act="m-submit-ok">确认提交</div></div>', { back: 'inspdetail', tabbar: false }); };
  MS.replacelog = function () { return phone('更换 / 维修记录', '<div class="m-tabs"><div class="t on">更换记录</div><div class="t" data-act="m-go" data-s="repairlog">维修记录</div></div>' +
    D.replaces.slice(0, 5).map(function (r) { return '<div class="m-card"><div class="t">' + H(r.type) + ' <span class="sp"></span>' + H(r.time) + '</div>' +
      '<div class="m-row"><span>' + H(r.reason) + '</span><b>' + H(r.person) + '</b></div></div>'; }).join(''), { back: 'devdetail', tabbar: false }); };
  MS.repairlog = function () { return phone('维修记录', '<div class="m-tabs"><div class="t" data-act="m-go" data-s="replacelog">更换记录</div><div class="t on">维修记录</div></div>' +
    D.repairs.slice(0, 5).map(function (r) { return '<div class="m-card"><div class="t">' + H(r.desc) + ' <span class="sp"></span>' + U.tag(r.result, r.result === '已处理' ? 'green' : 'orange') + '</div>' +
      '<div class="m-row"><span>' + H(r.reportTime) + '</span><b>' + H(r.person) + '</b></div></div>'; }).join(''), { back: 'devdetail', tabbar: false }); };
  MS.message = function () { return phone('消息中心', '<div class="m-card"><div class="t">消息 <span class="sp"></span><span class="xc-pill blue">3 条未读</span></div></div>' +
    [['巡检任务待处理', '12月消防设施月度巡检'], ['设备到期提醒', '8 台设备即将到期'], ['诊断报告已发布', '消防给水系统设备运行诊断']].map(function (x) {
      return '<div class="m-card"><div class="t">' + x[0] + '</div><div class="m-row"><span>' + x[1] + '</span><a data-act="m-go" data-s="tasks">查看 ›</a></div></div>';
    }).join(''), { back: 'work', tabbar: false }); };

  /* 现网截图对照：每屏指向同一页面 */
  var SHOTS = (function () { var a = []; for (var i = 112; i <= 151; i++) a.push('微信图片_20261217174113_' + i + '_3.jpg'); return a; })();
  function SH(n) { return '微信图片_20261217174113_' + n + '_3.jpg'; }
  var SHOT_MAP = {
    work: SH(148), tasks: SH(151), inspdetail: SH(135), groupdetail: SH(134), deviceinsp: SH(134),
    diagdrawer: SH(134), fullreport: SH(134), overdue: SH(122), modifyvalid: SH(122),
    newinsp: SH(124), groupmulti: SH(124), groups: SH(146), groupnew: SH(146), groupedit: SH(146),
    groupadddev: SH(124), groupqr: SH(121), devices: SH(125), devfilter: SH(125), devdetail: SH(125),
    devnew: SH(137), devedit: SH(138), devai: SH(140), devvoice: SH(140), devcopy: SH(138),
    devparam: SH(125), devphotos: SH(140), devqr: SH(121), devbatch: SH(142),
    parts: SH(125), partnew: SH(125), partdetail: SH(125), scan: SH(135), report: SH(135),
    me: SH(148), insprecord: SH(127), inspsubmit: SH(127), replacelog: SH(125), repairlog: SH(125), message: SH(132)
  };

  /* 屏幕导航分组：与 PC 端功能一一对应 */
  var MNAV = [
    { g: '首页', items: [['work', '工作台'], ['tasks', '设备巡检任务列表'], ['message', '消息中心'], ['me', '我的']] },
    { g: '设备台账', items: [['devices', '设备台账列表'], ['devfilter', '筛选设备'], ['devdetail', '设备详情'], ['devnew', '新增设备'],
      ['devedit', '编辑设备'], ['devai', '图片识别回填'], ['devvoice', '语音录入'], ['devcopy', '从同类设备复制'], ['devparam', '设备参数键值'],
      ['devphotos', '设备照片'], ['devqr', '设备二维码'], ['devbatch', '批量新增 / 导入'], ['parts', '零部件管理'],
      ['partnew', '新增零部件'], ['partdetail', '零部件详情']] },
    { g: '设备组', items: [['groups', '设备组管理'], ['groupdetail', '设备组详情'], ['groupnew', '新建设备组'],
      ['groupedit', '设备组维护'], ['groupadddev', '新增设备到组'], ['groupqr', '组二维码']] },
    { g: '设备巡检', items: [['inspdetail', '巡检详情（四页签）'], ['deviceinsp', '设备巡检一页一台'], ['scan', '扫码巡检'],
      ['newinsp', '选择设备建任务'], ['groupmulti', '设备组多选'], ['insprecord', '巡检记录'], ['inspsubmit', '提交检查结果'],
      ['diagdrawer', '诊断报告抽屉'], ['fullreport', '完整诊断报告'], ['report', '报告下载']] },
    { g: '记录与预警', items: [['replacelog', '更换记录'], ['repairlog', '维修记录'], ['overdue', '超期预警'], ['modifyvalid', '修改有效期']] }
  ];

  function renderMobile() {
    var scr = A.state.mobileScreen || 'work';
    var fn = MS[scr] || MS.work;
    var nav = '<div class="xc-v40-mnav">' + MNAV.map(function (g) {
      return '<div class="grp">' + g.g + '</div>' + g.items.map(function (x) {
        return '<div class="it ' + (scr === x[0] ? 'on' : '') + '" data-act="m-go" data-s="' + x[0] + '">' + x[1] + '</div>';
      }).join('');
    }).join('') + '</div>';
    var shot = A.state.sub.mShot || SHOT_MAP[scr] || SHOTS[0];
    $('#page-mobile').innerHTML = '<div class="xc-panel"><div class="xc-panel-hd">移动端交互原型<span class="sp"></span></div>' +
      '<div class="xc-panel-bd"><div class="xc-v40-mshell">' + nav +
      '<div class="xc-mobile-shell" style="flex:0 0 auto">' + fn() + '</div>' +
      '<div style="flex:1;min-width:240px"><div class="xc-sec-title">现网移动端截图对照</div>' +
      '<div class="xc-flex" style="margin-bottom:8px"><select class="xc-sel" style="width:100%" data-change="m-shot">' +
      SHOTS.map(function (f, i) { return '<option value="' + f + '"' + (shot === f ? ' selected' : '') + '>截图 ' + (112 + i) + '</option>'; }).join('') + '</select></div>' +
      '<img class="xc-v40-shot" src="assets/img/mobile/' + shot + '" alt="现网移动端截图" data-act="m-shot-zoom">' +
      '</div></div></div></div>';
  }
  w.PAGE_mobile = { render: renderMobile };

  A.on('m-go', function (ds) { A.state.mobileScreen = ds.s; delete A.state.sub.mShot; A.refresh(); });
  A.on('m-devdetail', function (ds) { A.state.sub.mDeviceId = ds.id; A.state.mobileScreen = 'devdetail'; delete A.state.sub.mShot; A.refresh(); });
  A.on('m-act', function (ds) { U.toast(ds.msg || '已按现网口径完成操作'); });
  A.on('goto-mobile-note', function () { U.toast('本页仅用于查看移动端交互原型', 'info'); });
  A.on('m-shot', function (ds, ev) { A.state.sub.mShot = ev.target.value; A.refresh(); });
  A.on('m-shot-zoom', function () {
    var f = A.state.sub.mShot || SHOT_MAP[A.state.mobileScreen] || SHOTS[0];
    U.drawer({ title: '现网移动端截图 · ' + f.replace('微信图片_20261217174113_', '').replace('_3.jpg', ''), width: 'w-lg',
      body: '<img src="assets/img/mobile/' + f + '" style="display:block;max-width:100%;margin:0 auto;border:1px solid var(--xc-border)">',
      footer: '<button class="xc-btn" data-act="drawer-close">关闭</button>' });
  });
  A.on('m-tab', function (ds) {
    A.state.mobileTab = ds.t;
    A.state.mobileScreen = { home: 'work', todo: 'tasks', bench: 'work', stat: 'work', me: 'me' }[ds.t] || 'work';
    delete A.state.sub.mShot; A.refresh();
  });
  A.on('m-sub', function (ds) { A.state.sub.mInspTab = ds.v; A.refresh(); });
  A.on('m-dev', function (ds) { A.state.sub.mDeviceId = ds.id; A.state.mobileScreen = 'deviceinsp'; delete A.state.sub.mShot; A.refresh(); });
  A.on('m-selov', function (ds) { $$('#page-mobile .m-card').forEach(function (c) { c.style.border = ''; }); var el = $('#page-mobile [data-act="m-selov"][data-id="' + ds.id + '"]'); if (el) el.style.border = '2px solid var(--xc-primary)'; A.state.sub.mOvSel = ds.id; var b = $('#mOvBtn'); if (b) { b.className = 'm-btn'; b.textContent = '修改有效期'; b.dataset.act = 'm-go'; b.dataset.s = 'modifyvalid'; } });
  A.on('m-gpick', function (ds, ev) { var n = $$('#page-mobile [data-change="m-gpick"]').filter(function (x) { return x.checked; }).length; var e = $('#mGSel'); if (e) e.textContent = '已选 ' + n + ' 组'; A.state.sub.mSelGroups = n; });
  A.on('m-gclear', function () { $$('#page-mobile [data-change="m-gpick"]').forEach(function (x) { x.checked = false; }); var e = $('#mGSel'); if (e) e.textContent = '已选 0 组'; });
  A.on('m-focus', function () { U.toast('已设为重点关注'); });
  A.on('m-submit', function () { U.toast('必填项未完成或存在未确认的拍照 / 语音结果时提交不可用'); A.state.mobileScreen = 'inspsubmit'; A.refresh(); });
  A.on('m-submit-ok', function () { U.toast('已提交；进度与任务状态即时重算'); A.state.mobileScreen = 'inspdetail'; delete A.state.sub.mShot; A.refresh(); });
  A.on('m-savevalid', function () { U.toast('已保存；PC 与移动端同步显示新日期'); A.state.mobileScreen = 'overdue'; delete A.state.sub.mShot; A.refresh(); });
  A.on('m-gdel', function () { U.toast('有进行中任务不允许删；删组只解除归属'); });
  A.on('m-batchrm', function () { U.toast('批量移除需二次确认，设备台账不受影响'); });
  A.on('m-rm', function () { U.toast('组内设备只从本组移出'); });
  A.on('m-picker', function () { U.toast('点字段从底部升起选择层'); });
  A.on('m-gsave', function () { U.toast('已保存；只影响之后新建的任务'); });
  A.on('m-newtask', function () { U.toast('已按勾选的设备建任务'); });
  A.on('m-groupadddev', function () { A.state.mobileScreen = 'groupadddev'; A.refresh(); });
  A.on('m-addpick', function (ds) {
    var s = A.state.sub, sel = s.mAddSel || (s.mAddSel = []), i = sel.indexOf(ds.id);
    if (i >= 0) sel.splice(i, 1); else sel.push(ds.id);
    A.refresh();
  });
  A.on('m-addpg', function (ds) {
    var s = A.state.sub, cand = D.devices.filter(function (d) { return D.groups[0].deviceIds.indexOf(d.id) < 0; });
    var pages = Math.max(1, Math.ceil(cand.length / 5));
    s.mAddPage = Math.min(pages, Math.max(1, Number(ds.p) || 1)); A.refresh();
  });
  A.on('m-addok', function () {
    var s = A.state.sub, sel = s.mAddSel || [];
    if (!sel.length) return U.toast('请先勾选要加入本组的设备', 'warn');
    var g = D.groups[0];
    sel.forEach(function (id) { if (g.deviceIds.indexOf(id) < 0) g.deviceIds.push(id); });
    U.toast('已按台账主键去重加入 ' + sel.length + ' 台');
    s.mAddSel = []; s.mAddPage = 1; A.state.mobileScreen = 'groupedit'; A.refresh();
  });

  /* ============ v4.7：设备台账 / 设备巡检流程闭环 ============ */
  A.on('m-fval', function (ds, ev) {
    var st = MST(), k = ds.k, v = ev && ev.target ? String(ev.target.value || '') : '';
    if (v) st.form[k] = v; else delete st.form[k];
  });
  A.on('m-form-reset', function () { var st = MST(); st.form = {}; st.marks = {}; st.params = []; A.refresh(); U.toast('已清空表单'); });
  A.on('m-new-submit', function () {
    var st = MST(), f = st.form, miss = ['name', 'code', 'mtype'].filter(function (k) { return !f[k]; });
    if (miss.length) return U.toast('请填写设备名称 / 设备编码 / 维保设备类型', 'warn');
    if (D.devices.some(function (x) { return x.code === f.code; })) return U.toast('设备编码已存在，请修改后再提交', 'warn');
    var d = {
      id: 'DEV' + (1001 + D.devices.length), name: f.name, code: f.code,
      catId: '', catName: f.cat || f.mtype, catPath: f.cat || f.mtype, mtype: f.mtype,
      ftype: f.ftype || '消防给水设施', workStatus: '正常', expire: f.expire || '',
      building: f.building || '中鼎大厦C座', floor: f.floor || '1层', floorKey: 'S11',
      loc: f.loc || '—', owner: f.owner || D.users[0], posCfg: '已配置',
      prodDate: D.TODAY, runDate: f.runDate || D.TODAY, model: f.model || '—', maker: f.maker || '—',
      brand: f.brand || '—', sysGroup: f.sysGroup || '消防给水系统', dept: f.dept || '工程部',
      capacity: f.capacity || '', unit: f.unit || '台', lng: '', lat: '', cycle: '月检',
      alarms: 0, replaceCnt: 0, repairCnt: 0, lastAbnormal: false, photo: st.form.photo ? 1 : 0,
      params: st.params.slice(), parts: [], docs: [], tags: [], groupIds: [], created: D.TODAY,
      source: st.marks.name || '手工录入'
    };
    D.devices.unshift(d);
    U.toast('已新增 ' + d.name + '，台账列表与统计口径同步刷新');
    st.form = {}; st.marks = {}; st.params = [];
    A.state.mobileScreen = 'devices'; delete A.state.sub.mShot; A.refresh();
  });
  A.on('m-ai-shot', function () { mAiAdd('铭牌照片（拍照）'); });
  A.on('m-ai-upload', function () { mAiAdd('铭牌照片（相册）'); });
  function mAiAdd(kind) {
    var ai = mAi();
    ai.photos.push({ name: kind + ' ' + (ai.photos.length + 1) + '.jpg' });
    ai.zoom = -1;
    U.toast(kind.indexOf('拍照') >= 0 ? '已调用相机拍照，图片加入识别队列' : '已从相册上传图片，图片加入识别队列');
    A.refresh();
  }
  A.on('m-ai-zoom', function (ds) { var ai = mAi(), i = Number(ds.i); ai.zoom = i < 0 ? -1 : (ai.zoom === i ? -1 : i); A.refresh(); });
  A.on('m-ai-del', function (ds) { var ai = mAi(); ai.photos.splice(Number(ds.i), 1); ai.zoom = -1; A.refresh(); });
  A.on('m-ai-toggle', function (ds, ev) { var ai = mAi(), x = ai.items[Number(ds.i)]; if (x) x.on = !!(ev && ev.target && ev.target.checked); A.refresh(); });
  A.on('m-ai-edit', function (ds, ev) { var ai = mAi(), x = ai.items[Number(ds.i)]; if (x && ev && ev.target) x.v = String(ev.target.value || ''); });
  A.on('m-ai-ignore', function (ds) { var ai = mAi(), x = ai.items[Number(ds.i)]; if (x) x.ignored = !x.ignored; A.refresh(); });
  A.on('m-ai-cancel', function () { A.state.mobileScreen = 'devnew'; A.refresh(); U.toast('已丢弃本次识别结果'); });
  A.on('m-ai-ok', function () {
    var st = MST(), ai = mAi();
    var chosen = ai.items.filter(function (x) { return x.on && !x.ignored; });
    if (!chosen.length) return U.toast('请至少勾选一项识别结果', 'warn');
    st.params = [];
    chosen.forEach(function (x) {
      if (x.param) st.params.push({ name: x.label.replace('参数键值 · ', ''), value: x.v, unit: '', ref: '', source: '铭牌识别' });
      else { st.form[x.k] = x.v; st.marks[x.k] = 'ai'; }
    });
    st.form.photo = ai.photos.length;
    ai.items.forEach(function (x) { x.on = false; });
    U.toast('已回填 ' + chosen.length + ' 项，表单字段显示 AI 识别标记，图片归档到设备照片');
    A.state.mobileScreen = 'devnew'; delete A.state.sub.mShot; A.refresh();
  });
  A.on('m-voice-rec', function () {
    var v = MST().voice;
    if (!v.rec && !v.done) { v.rec = true; U.toast('开始录音'); }
    else if (v.rec) { v.rec = false; v.done = true; U.toast('结束录音，已生成回填结果'); }
    A.refresh();
  });
  A.on('m-voice-ok', function () {
    var st = MST(), v = st.voice;
    MVOICE_ITEMS.forEach(function (x) { st.form[x.k] = x.v; st.marks[x.k] = 'voice'; });
    v.rec = false; v.done = false;
    U.toast('已回填 ' + MVOICE_ITEMS.length + ' 项，原表单内容不丢失');
    A.state.mobileScreen = 'devnew'; delete A.state.sub.mShot; A.refresh();
  });
  A.on('m-voice-cancel', function () {
    var v = MST().voice; v.rec = false; v.done = false;
    A.state.mobileScreen = 'devnew'; delete A.state.sub.mShot; A.refresh();
  });
  A.on('m-copy-kw', function (ds, ev) { MST().copy.kw = ev && ev.target ? String(ev.target.value || '') : ''; A.refresh(); });
  A.on('m-copy-pick', function (ds) {
    var c = MST().copy, src = D.byId(ds.id);
    if (!src) return U.toast('源设备不存在', 'warn');
    c.src = ds.id;
    c.fields = MCOPY_FIELDS.map(function (f) { return f[0]; });
    A.refresh(); U.toast('已选源设备 ' + src.name + '，默认勾选可复制字段');
  });
  A.on('m-copy-all', function () { var c = MST().copy; c.fields = c.fields.length === MCOPY_FIELDS.length ? [] : MCOPY_FIELDS.map(function (f) { return f[0]; }); A.refresh(); });
  A.on('m-copy-field', function (ds, ev) {
    var c = MST().copy, k = ds.k, i = c.fields.indexOf(k), on = ev && ev.target && ev.target.checked;
    if (on && i < 0) c.fields.push(k); else if (!on && i >= 0) c.fields.splice(i, 1);
    A.refresh();
  });
  A.on('m-copy-ok', function () {
    var st = MST(), c = st.copy, src = D.byId(c.src);
    if (!src) return U.toast('请先选择源设备', 'warn');
    if (!c.fields.length) return U.toast('请勾选要回填的字段', 'warn');
    var conflict = 0;
    c.fields.forEach(function (k) {
      var v = String(src[k] || ''); if (!v) return;
      if (st.marks[k] === 'ai' && st.form[k] !== v) conflict++;
      st.form[k] = v; st.marks[k] = 'copy';
    });
    U.toast('已回填 ' + c.fields.length + ' 项并标记「复制」' + (conflict ? '；' + conflict + ' 项与 AI 识别值不同，已人工确认覆盖' : ''));
    c.src = ''; c.fields = [];
    A.state.mobileScreen = 'devnew'; delete A.state.sub.mShot; A.refresh();
  });
  A.on('m-batch-ok', function () {
    var f = MST().form, n = Math.min(20, Math.max(1, parseInt(f.batchNum, 10) || 6));
    var start = f.batchStart || 'XF-20269001', baseNo = parseInt((start.match(/(\d+)$/) || [0, '20269001'])[1], 10) || 20269001;
    var made = 0;
    for (var i = 0; i < n; i++) {
      var code = start.replace(/\d+$/, '') + (baseNo + i);
      if (D.devices.some(function (x) { return x.code === code; })) continue;
      var d0 = D.devices[0];
      var d = {}; Object.keys(d0).forEach(function (k) { d[k] = d0[k]; });
      d.id = 'DEV' + (1001 + D.devices.length + i); d.code = code; d.name = '批量新增设备 ' + (i + 1) + ' 号';
      d.params = []; d.parts = []; d.docs = []; d.tags = []; d.groupIds = []; d.created = D.TODAY;
      D.devices.unshift(d); made++;
    }
    U.toast('已按编号两级查重批量创建 ' + made + ' 台设备');
    A.state.mobileScreen = 'devices'; delete A.state.sub.mShot; A.refresh();
  });
  A.on('m-param-add', function () { MST().params.push({ name: '新增参数', value: '—', unit: '', ref: '', source: '手工添加' }); A.refresh(); });
  A.on('m-task-tab', function (ds) { MST().insp.tab = ds.v; A.refresh(); });
  A.on('m-route', function (ds) { U.toast('已展开 ' + ds.v + ' 的巡检设备清单'); });
  A.on('m-problem', function () { U.toast('已上报问题，异常列表同步刷新'); });
  A.on('m-insp-ans', function (ds, ev) { MST().insp['i' + ds.i] = ev && ev.target ? String(ev.target.value || '') : ''; });
  A.on('m-insp-photo', function (ds) { MST().insp['p' + ds.i] = 1; U.toast('已拍照并挂到检查项 ' + (Number(ds.i) + 1)); });
  A.on('m-insp-voice', function (ds) { MST().insp['v' + ds.i] = 1; U.toast('已语音录入检查项 ' + (Number(ds.i) + 1)); });

  /* v2.2 各记录类列表独立分页（页码按模块分别缓存，互不串页） */
  ['gr', 'ov', 'pl', 'el'].forEach(function (p) {
    A.on(p + '-pg', function (ds) { A.state.sub[p + 'Page'] = Math.max(1, Number(ds.p) || 1); A.refresh(); });
    A.on(p + '-pg-size', function (ds, ev) { A.state.sub[p + 'Size'] = parseInt(ev.target.value); A.state.sub[p + 'Page'] = 1; A.refresh(); });
  });

  /* 页面说明补充 */
  U.notes.groups = { page: ['设备组-01 组不限分类，同组可混不同设备分类；同一设备可添加到不同组；组名称可以重名，靠建筑楼层与安装位置区分。', '设备组-01 组内台数会变，不印在标签上；负责人、联系电话等敏感字段不在标签上展示。', 'R-16 设备组成员引用台账主键；任务建立时按当时组内设备生成设备清单并留快照，之后组里加减设备不改变本次任务。'], el: ['设备组-02 新增表单三项：组名称必填，建筑楼层、安装位置选填；保存后直接进该组编辑弹窗，此时组内为空。', '设备组-03 点列表操作列「删除」先判断该组有没有进行中的巡检任务；有则提示任务名称，请完成巡检后再尝试删除。', '设备组-03 批量删除沿用「已选清单 + 变更预览 + 二次确认」统一范式，只解除与本组的关联。'] };
  U.notes.overdue = { page: ['超期-01 入口「平台配置 → 项目配置 → 超期设备」；列当前项目下有效期临近与已过期设备，一台一行，不带主设备与设备组层级。', '超期-01 只列 30 天内到期和已超期设备，超过 30 天的不进这个列表；阈值与统计卡「即将到期」共用一份平台配置。', 'R-17 有效期限修改单独留痕，两端共用一份记录口径；结果都是重设到期时间。'], el: ['超期-01 行尾「修改有效期」弹窗两项：到期时间（日期，必填）、修改备注（选填）；与台账行内更多菜单共用同一个弹窗。', '超期-02 改完当行立即刷新；不在范围内时该设备立即从列表消失；PC 改完 App 巡检详情设备卡与超期预警同步显示新日期。'] };
  U.notes.printlog = { page: ['台账-07 打印记录与设备台账在同一模块内，由「二维码」下拉进入；点批次号就地展开明细、不跳转页面，批次列表按时间倒序。', '台账-07 记录不可删除、不可修改；打印类型由发起时的作用域自动生成，打印范围记录结构化摘要。'], el: ['台账-07 批次写入时机：点「打印标签」发起即生成一条「进行中」批次，每收到一条打印回执增量回写实打张数，任务结束统一结算。', '台账-07 补打从原批次勾选未成功设备发起，自动新建批次、备注写「补打，关联原批次号」，原批次不改写。'] };
  U.notes.mobile = { page: ['移动端-01 页签与功能栏只做增量，不改变移动端巡检执行与诊断报告联动的既有规则。', '巡检-06 两端一致：移动端与 PC 使用同一份任务、设备清单、检查项与记录模型，字段口径、状态与排序一致。', '巡检-06 报告结论不作为消防验收、备案或行政执法依据，移动端不出现检测结论类措辞。'], el: ['移动端-03 有效期四档：未到期且超过 30 天 / 30 天内到期标橙 / 已到期标红 / 无到期时间显示「—」。', '移动端-05 设备组只作为筛选条件；PC 是勾选整组带入设备，移动端是组作为筛选条件缩小可选设备范围。', '移动端-06 组卡左滑露出「删除」，组内设备左滑「移除」、右上「批量移除」红色按钮。'] };
})(window);
