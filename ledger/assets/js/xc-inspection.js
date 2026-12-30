/* ==========================================================================
   xc-inspection.js — 4.5 巡检 / 4.8 巡检任务新增设备
   ========================================================================== */
(function (w) {
  'use strict';
  var D = w.DB, A = w.APP, U = w.UI, $ = w.$, $$ = w.$$, H = w.h;
  var F = w.FLOW = w.FLOW || {};
  function reg(a, f) { A.set(a, f); }
  function opts(arr, v, ph) { return '<option value="">' + H(ph || '请选择') + '</option>' + arr.map(function (x) { return '<option' + (v === x ? ' selected' : '') + '>' + H(x) + '</option>'; }).join(''); }
  var REC_COLS = ['序号', '检查时间', '设备名称', '编号', '建筑楼层', '任务名称', '检查人', '检查状态', '检查结果', '记录类型', '操作'];

  /* ======================================================================
     发起巡检（v2：不再按周期组 / 到期组 / 巡检组勾选状态项，
     在原有「新增设备巡检」弹窗上优化完善，增加「已选设备」设备来源）
     ====================================================================== */
  /* 现网「快速发起巡检」：选择需要巡检的设备状态（11 项，多选，与统计卡同源） */
  var PT_STATUS = [
    { k: 'wait', label: '待巡检设备', test: function (d) { return D.patrolState(d) === '待巡检'; } },
    { k: 'abnormal', label: '巡检结果异常设备', test: function (d) { return !!d.lastAbnormal || D.records.some(function (r) { return r.deviceId === d.id && r.result === '异常'; }); } },
    { k: 'none', label: '未被巡检设备', test: function (d) { return D.patrolState(d) === '未安排'; } },
    { k: 'repair', label: '维修过设备', test: function (d) { return d.repairCnt > 0 || D.repairs.some(function (r) { return r.deviceId === d.id; }); } },
    { k: 'replace', label: '更换过设备', test: function (d) { return d.replaceCnt > 0 || D.replaces.some(function (r) { return r.deviceId === d.id; }); } },
    { k: 'soon', label: '即将到期设备', test: function (d) { return D.expState(d) === '即将到期'; } },
    { k: 'expired', label: '已到期设备', test: function (d) { return D.expState(d) === '已到期'; } },
    { k: 'day', label: '要求日检设备', test: function (d) { return d.cycle === '日检'; } },
    { k: 'month', label: '要求月检设备', test: function (d) { return d.cycle === '月检'; } },
    { k: 'quarter', label: '要求季检设备', test: function (d) { return d.cycle === '季检'; } },
    { k: 'year', label: '要求年检设备', test: function (d) { return d.cycle === '年检'; } }
  ];
  function statusDef(k) { for (var i = 0; i < PT_STATUS.length; i++) if (PT_STATUS[i].k === k) return PT_STATUS[i]; return null; }

  F.quickPatrol = function (o) {
    o = o || {};
    var sel = A.selectedDevices();
    var useSelected = !!o.selected || sel.length > 0;
    var pool = (o.deviceIds || (useSelected ? sel : D.devices)).map(function (d) { return d.id; });
    if (!pool.length) return U.toast('请先勾选设备或调整筛选条件', 'warn');
    F.patrolTask({
      deviceIds: pool,
      from: useSelected ? '批量发起巡检 · 已选设备' : '工具条发起巡检 · 全部设备',
      src: useSelected ? 'selected' : 'all', allowStatus: !useSelected
    });
  };

  /* ======================================================================
     巡检-02 巡检任务弹窗 + 设备状态筛选 / 人员选择器 / 选设备-01 设备组页签
     ====================================================================== */
  F.patrolTask = function (o) {
    o = o || {};
    var MODES = { '检查方式': ['单项检查', '联动检查', '维护保养', '巡视检查'], '检查周期': ['日', '周', '月', '季度', '半年', '年', '两年'] };
    var RPT = ['日常巡检报告', '维保报告', '检测报告', '诊断报告'];
    var pool0 = (o.deviceIds && o.deviceIds.length ? o.deviceIds : D.devices.map(function (d) { return d.id; })).slice();
    var st = { pool: pool0, ids: pool0.slice(), removed: [], statuses: [],
      src: o.src || 'all', owner: '', members: [], cycle: '月检',
      name: '', start: D.TODAY, end: D.shift(7), mode: '', checks: [], reportType: '', page: 1, size: 10, errFields: [],
      allowStatus: !!o.allowStatus };
    function devGroup(d) { return (D.groups.filter(function (g) { return (d.groupIds || []).indexOf(g.id) >= 0; })[0] || {}).name || d.sysGroup; }
    function missing() {
      var m = [];
      if (!st.name) m.push('任务名称'); if (!st.owner) m.push('检查负责人');
      if (!st.members.length) m.push('参与人'); if (!st.ids.length) m.push('巡检设备');
      return m;
    }
    function hit(d) {
      if (st.src === 'selected' || !st.statuses.length) return true;
      return st.statuses.some(function (k) { var x = statusDef(k); return x ? x.test(d) : false; });
    }
    function applyStatus() {
      st.ids = st.pool.filter(function (id) {
        var d = D.byId(id);
        return d && st.removed.indexOf(id) < 0 && hit(d);
      });
      st.page = 1;
    }
    function statusLabels() { return st.statuses.map(function (k) { var x = statusDef(k); return x ? x.label : k; }); }
    U.modal({
      title: st.src === 'selected' ? '批量发起巡检' : '新增设备巡检', width: 'w-xl',
      render: function () {
        var b = '<div class="xc-fm">' +
          '<div class="xc-fi req' + (st.errFields.indexOf('name') >= 0 ? ' err' : '') + '"><label>任务名称</label><div class="ctl"><input class="xc-inp" id="ptName" data-input="pt-set" data-k="name" value="' + H(st.name) + '" placeholder="请输入"></div></div>' +
          '<div class="xc-fi req"><label>巡检周期</label><div class="ctl"><select class="xc-sel" data-change="pt-set" data-k="cycle">' + opts(D.cycles, st.cycle) + '</select></div></div>' +
          '<div class="xc-fi"><label>任务巡检方式</label><div class="ctl"><select class="xc-sel" data-change="pt-mode"><option value="">请选择</option>' +
          Object.keys(MODES).map(function (x) { return '<option' + (st.mode === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div></div>' +
          '<div class="xc-fi"><label>报告类别</label><div class="ctl"><select class="xc-sel" data-change="pt-set" data-k="reportType">' + opts(RPT, st.reportType) + '</select></div></div>' +
          '<div class="xc-fi req' + (st.errFields.indexOf('owner') >= 0 ? ' err' : '') + '"><label>检查负责人</label><div class="ctl">' +
          '<input class="xc-inp" list="ptOwners" data-input="pt-set" data-k="owner" value="' + H(st.owner) + '" placeholder="输入姓名搜索或选择">' +
          '<datalist id="ptOwners">' + D.users.map(function (x) { return '<option value="' + H(x) + '">'; }).join('') + '</datalist></div></div>' +
          '<div class="xc-fi req' + (st.errFields.indexOf('members') >= 0 ? ' err' : '') + '"><label>参与人</label><div class="ctl">' +
          '<div class="xc-flex" style="gap:6px"><input class="xc-inp" id="ptMemKw" list="ptMembers" placeholder="输入姓名搜索"><datalist id="ptMembers">' +
          D.users.map(function (x) { return '<option value="' + H(x) + '">'; }).join('') + '</datalist>' +
          '<button class="xc-btn sm" data-act="pt-mem-add">添加</button></div>' +
          '<div style="margin-top:6px">' + (st.members.length ? st.members.map(function (x) { return '<span class="xc-tag blue">' + H(x) + ' <i style="cursor:pointer;font-style:normal" data-act="pt-mem-rm" data-v="' + H(x) + '">×</i></span>'; }).join(' ') : '<span class="xc-muted">尚未添加参与人</span>') + '</div></div></div>' +
          '<div class="xc-fi"><label>起止时间</label><div class="ctl xc-flex"><input type="date" class="xc-inp" data-input="pt-set" data-k="start" value="' + st.start + '"><span>—</span><input type="date" class="xc-inp" data-input="pt-set" data-k="end" value="' + st.end + '"></div></div>' +
          '</div>';
        /* 意见 19：已选设备相关内容单独一行 */
        b += '<div class="xc-form-sec">' + (st.src === 'selected' ? '已选设备' : '设备来源') + ' <span class="xc-tag blue">' + st.ids.length + ' 台</span><span class="sp"></span>' +
          '<label class="xc-radio"><input type="radio" name="ptSrc" data-change="pt-src" data-v="selected" ' + (st.src === 'selected' ? 'checked' : '') + '>已选设备（' + A.selectedDevices().length + ' 台）</label>' +
          '<label class="xc-radio"><input type="radio" name="ptSrc" data-change="pt-src" data-v="all" ' + (st.src === 'all' ? 'checked' : '') + '>全部设备（' + D.devices.length + ' 台）</label>' +
          '<button class="xc-btn sm" data-act="pt-select">选择设备</button></div>';
        /* 意见 1：融合现网「快速发起巡检」的设备状态多选；已勾选设备时清单就是已选设备，不显示本区 */
        if (st.allowStatus && st.src !== 'selected') {
          var poolD = st.pool.map(function (id) { return D.byId(id); }).filter(Boolean);
          b += '<div class="xc-form-sec">选择需要巡检的设备状态 <span class="xc-muted" style="font-weight:400">可多选，选中后设备清单只加载对应状态设备；不选则展示全部设备</span><span class="sp"></span>' +
            (st.statuses.length ? '<button class="xc-btn sm" data-act="pt-status-clear">清空状态 ×</button>' : '') + '</div>' +
            '<div class="xc-pt-status">' + PT_STATUS.map(function (x) {
              var on = st.statuses.indexOf(x.k) >= 0;
              return '<label class="it' + (on ? ' on' : '') + '"><input type="checkbox" data-change="pt-status" data-k="' + x.k + '" ' + (on ? 'checked' : '') + '>' +
                '<span class="t">' + x.label + '</span><span class="n">' + poolD.filter(x.test).length + ' 台</span></label>';
            }).join('') + '</div>';
          if (st.statuses.length) {
            b += '<div class="xc-condbar"><span class="ttl">已选 ' + st.statuses.length + ' 个设备状态</span>' +
              st.statuses.map(function (k) { var x = statusDef(k); return '<span class="xc-chip"><span>' + H(x ? x.label : k) + '</span><i data-act="pt-status-rm" data-k="' + k + '">×</i></span>'; }).join('') +
              '<span class="xc-muted" style="margin-left:8px">命中 ' + st.ids.length + ' 台</span></div>';
          }
        }
        if (st.mode) {
          b += '<div class="xc-form-sec">' + H(st.mode) + ' <span class="xc-muted" style="font-weight:400">可多选</span></div>' +
            '<div class="xc-flex" style="flex-wrap:wrap;gap:6px 16px;margin-bottom:10px">' + MODES[st.mode].map(function (x) {
              return '<label class="xc-check"><input type="checkbox" data-change="pt-check" data-v="' + H(x) + '" ' + (st.checks.indexOf(x) >= 0 ? 'checked' : '') + '>' + H(x) + '</label>';
            }).join('') + '</div>';
        }
        if (st.ids.length) {
          var conflict = st.ids.filter(function (id) { return D.tasks.some(function (t) { return t.status === '进行中' && t.deviceIds.indexOf(id) >= 0; }); });
          if (conflict.length) b = '<div class="xc-tip warn"><span class="i">!</span><span>检测到 ' + conflict.length + ' 台设备已被他人纳入未完成任务，可移除，不阻断其余设备</span></div>' + b;
          var pg = Math.min(st.page, Math.max(1, Math.ceil(st.ids.length / st.size)));
          var rows = st.ids.slice((pg - 1) * st.size, pg * st.size);
          b += '<div class="xc-hr"></div><div class="xc-sec-title">设备清单 <span class="xc-tag blue">' + st.ids.length + ' 台</span>' +
            (st.statuses.length ? '<span class="sub">已按设备状态筛选：' + H(statusLabels().join('、')) + '</span>' : '') + '</div>' +
            '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th>设备名称</th><th>设备编号</th><th>设备分组</th><th>位置</th><th>操作</th></tr></thead><tbody>' +
            rows.map(function (id) { var d = D.byId(id); return d ? '<tr><td>' + H(d.name) + '</td><td>' + H(d.code) + '</td><td>' + H(devGroup(d)) + '</td><td>' + H(d.building + '/' + d.floor + '/' + d.loc) + '</td><td class="ops"><a data-act="pt-rmdev" data-id="' + id + '">移除</a></td></tr>' : ''; }).join('') +
            '</tbody></table></div>' + U.pager(st.ids.length, pg, st.size, 'pt-pg');
        } else {
          b += '<div class="xc-hr"></div>' + U.empty('当前设备状态下没有可巡检设备', '<button class="xc-btn sm" data-act="pt-status-clear">清空状态条件</button>');
        }
        var miss = missing();
        return { body: b, footer: '<span class="info">' + (miss.length ? '红框标出必填项：' + miss.join('、') : '人员与设备校验通过') + '</span><span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="pt-ok">确定</button>' };
      }
    });
    reg('pt-set', function (ds, ev) { st[ds.k] = ev.target.value; st.errFields = st.errFields.filter(function (k) { return k !== ds.k; }); });
    reg('pt-mode', function (ds, ev) { st.mode = ev.target.value; st.checks = []; U.modalRefresh(); });
    reg('pt-check', function (ds, ev) { if (ev.target.checked) { if (st.checks.indexOf(ds.v) < 0) st.checks.push(ds.v); } else st.checks = st.checks.filter(function (x) { return x !== ds.v; }); });
    reg('pt-mem-add', function () { var v = $('#ptMemKw') ? $('#ptMemKw').value : ''; if (!v) return U.toast('请先搜索并选择人员', 'warn'); if (st.members.indexOf(v) < 0) st.members.push(v); st.errFields = st.errFields.filter(function (k) { return k !== 'members'; }); U.modalRefresh(); });
    reg('pt-mem-rm', function (ds) { st.members = st.members.filter(function (x) { return x !== ds.v; }); U.modalRefresh(); });
    reg('pt-src', function (ds, ev) {
      if (!ev.target.checked) return;
      st.src = ds.v;
      st.pool = (ds.v === 'selected' ? A.selectedDevices() : D.devices).map(function (d) { return d.id; });
      st.removed = []; st.statuses = []; st.allowStatus = ds.v === 'all'; applyStatus(); U.modalRefresh();
      U.toast('设备来源已切换，共 ' + st.ids.length + ' 台');
    });
    /* 意见 1：设备状态多选 → 清单只加载命中状态的设备 */
    reg('pt-status', function (ds, ev) {
      var i = st.statuses.indexOf(ds.k);
      if (ev.target.checked) { if (i < 0) st.statuses.push(ds.k); }
      else if (i >= 0) st.statuses.splice(i, 1);
      applyStatus(); U.modalRefresh();
      U.toast(st.statuses.length ? '已按 ' + st.statuses.length + ' 项设备状态筛选，清单 ' + st.ids.length + ' 台' : '已恢复全部设备 ' + st.ids.length + ' 台');
    });
    reg('pt-status-rm', function (ds) { st.statuses = st.statuses.filter(function (k) { return k !== ds.k; }); applyStatus(); U.modalRefresh(); });
    reg('pt-status-clear', function () { st.statuses = []; applyStatus(); U.modalRefresh(); U.toast('已清除设备状态条件，恢复全部设备'); });
    reg('pt-pg', function (ds) { st.page = Math.max(1, Number(ds.p) || 1); U.modalRefresh(); });
    reg('pt-pg-size', function (ds, ev) { st.size = parseInt(ev.target.value); st.page = 1; U.modalRefresh(); });
    reg('pt-select', function () { F.selectDevice({ ids: st.ids, onOk: function (ids) { st.pool = ids.slice(); st.removed = []; st.statuses = []; st.src = 'selected'; st.allowStatus = false; applyStatus(); U.toast('已带入 ' + ids.length + ' 台设备'); F.patrolTask(Object.assign({}, o, { _restore: st })); } }); });
    reg('pt-rmdev', function (ds) { st.removed.push(ds.id); applyStatus(); U.modalRefresh(); });
    reg('pt-ok', function () {
      var miss = missing();
      if (miss.length) { st.errFields = miss; U.modalRefresh(); return U.toast('请完成红框标出的必填项：' + miss.join('、'), 'warn'); }
      var t = { id: 'TASK' + (D.tasks.length + 1), name: st.name, cycle: st.cycle, status: '未开始', owner: st.owner,
        members: st.members.slice(), start: st.start, end: st.end, deviceIds: st.ids.slice(),
        mode: st.mode, checks: st.checks.slice(), reportType: st.reportType, statusKeys: st.statuses.slice() };
      D.tasks.push(t); U.close(); U.toast('巡检任务已创建：' + t.name);
      U.modal({ title: '任务创建成功', width: 'w-sm',
        body: '<div class="xc-tip"><span class="i">✓</span><span>巡检任务「' + H(t.name) + '」已创建，共 ' + t.deviceIds.length + ' 台设备。</span></div>',
        footer: '<span class="sp"></span><button class="xc-btn" data-act="modal-close">稍后处理</button><button class="xc-btn pri" data-act="pt-share">分享任务</button>' });
    });
    reg('pt-share', function () { U.close(); F.shareTask(D.tasks[D.tasks.length - 1]); });
    if (o._restore) { Object.assign(st, o._restore); U.modalRefresh(); }
  };

  /* 巡检-02 人员选择器 */
  F.personPicker = function (o) {
    var st = { kw: '', sel: o.single ? (o.value ? [o.value] : []) : (o.value || []).slice(), by: '人员' };
    U.modal({
      title: o.single ? '选择检查负责人' : '选择参与人', width: 'w-md', tag: '顶部固定已选人数与全部已选标签 · 底部确定 / 取消',
      render: function () {
        var users = D.users.filter(function (x) { return x.indexOf(st.kw) >= 0; });
        var b = '<div class="xc-confirm-sec"><div class="h">已选 ' + st.sel.length + ' 人 <span class="sp"></span><button class="xc-btn text sm" data-act="pp-clear">清空</button>' +
          (o.single ? '' : '<button class="xc-btn text sm" data-act="pp-all">全选当前结果</button>') + '</div><div class="b"><div style="display:flex;gap:5px;flex-wrap:wrap">' +
          (st.sel.length ? st.sel.map(function (x) { return '<span class="xc-tag blue">' + H(x) + ' <i style="cursor:pointer;font-style:normal" data-act="pp-rm" data-v="' + x + '">×</i></span>'; }).join('') : '<span class="xc-muted">尚未选择</span>') + '</div></div></div>' +
          '<div class="xc-flex" style="margin-bottom:8px"><input class="xc-inp" style="width:220px" data-input="pp-kw" placeholder="搜索人员姓名" value="' + H(st.kw) + '">' +
          '<span class="xc-muted">可切换按部门 / 角色选择，不打断当前操作</span><span class="sp"></span>' +
          '<button class="xc-btn sm ' + (st.by === '人员' ? 'pri' : '') + '" data-act="pp-by" data-v="人员">按人员</button><button class="xc-btn sm ' + (st.by === '部门' ? 'pri' : '') + '" data-act="pp-by" data-v="部门">按部门</button><button class="xc-btn sm ' + (st.by === '角色' ? 'pri' : '') + '" data-act="pp-by" data-v="角色">按角色</button></div>' +
          '<div class="xc-tbl-wrap" style="max-height:240px"><table class="xc-tbl"><thead><tr><th style="width:34px"></th><th>姓名</th><th>部门</th><th>角色</th></tr></thead><tbody>' +
          (users.length ? users.map(function (x, i) { return '<tr><td><input type="' + (o.single ? 'radio' : 'checkbox') + '" name="ppU" data-change="pp-pick" data-v="' + x + '" ' + (st.sel.indexOf(x) >= 0 ? 'checked' : '') + '></td><td>' + H(x) + '</td><td>' + H(D.pick(['工程部 / 机电一组', '安全管理部 / 巡查组', '物业管理部 / 客服中心'], i)) + '</td><td>' + H(D.pick(['检查负责人', '参与人', '管理人员'], i)) + '</td></tr>'; }).join('') : '<tr><td colspan="4">' + U.empty('未找到匹配人员', '<button class="xc-btn sm" data-act="pp-clearkw">清空关键字</button>') + '</td></tr>') + '</tbody></table></div>';
        return { body: b, footer: '<span class="info">搜索无结果给「未找到匹配人员」空态；多选只显示一个对勾标签的问题已修复</span><span class="sp"></span><button class="xc-btn" data-act="pp-cancel">取消</button><button class="xc-btn pri" data-act="pp-ok">确定</button>' };
      }
    });
    reg('pp-kw', function (ds, ev) { st.kw = ev.target.value; U.modalRefresh(); var i = $('#modalBody [data-input="pp-kw"]'); if (i) { i.focus(); i.setSelectionRange(st.kw.length, st.kw.length); } });
    reg('pp-clearkw', function () { st.kw = ''; U.modalRefresh(); });
    reg('pp-by', function (ds) { st.by = ds.v; U.modalRefresh(); U.toast('已切换按' + ds.v + '选择，不打断当前操作'); });
    reg('pp-pick', function (ds, ev) { var v = ds.v; if (o.single) st.sel = ev.target.checked ? [v] : []; else if (ev.target.checked && st.sel.indexOf(v) < 0) st.sel.push(v); else if (!ev.target.checked) st.sel = st.sel.filter(function (x) { return x !== v; }); U.modalRefresh(); });
    reg('pp-rm', function (ds) { st.sel = st.sel.filter(function (x) { return x !== ds.v; }); U.modalRefresh(); });
    reg('pp-clear', function () { st.sel = []; U.modalRefresh(); });
    reg('pp-all', function () { st.sel = D.users.filter(function (x) { return x.indexOf(st.kw) >= 0; }).slice(); U.modalRefresh(); });
    reg('pp-cancel', function () { U.close(); if (o.onCancel) o.onCancel(); });
    reg('pp-ok', function () { if (!st.sel.length) return U.toast('必填未选，字段标红并汇总提示', 'warn'); U.close(); o.onOk(o.single ? st.sel[0] : st.sel); });
  };

  /* 选设备-01 设备组页签 */
  F.selectDevice = function (o) {
    o = o || {};
    var st = { tab: 'device', ids: (o.ids || []).slice(), groups: D.groups.map(function (g) { return { id: g.id, ids: [] }; }), cur: D.groups[0].id, kw: '' };
    U.modal({
      title: '选择设备', width: 'w-xl', tag: '「设备」页签同现网不加列；「设备组」页签为现网弹窗内新增',
      render: function () {
        var g = D.groups.filter(function (x) { return x.id === st.cur; })[0];
        var gsel = st.groups.filter(function (x) { return x.id === st.cur; })[0];
        var members = g.deviceIds.map(D.byId).filter(Boolean);
        var b = '<div class="xc-subtabs"><div class="t ' + (st.tab === 'device' ? 'on' : '') + '" data-act="sd-tab" data-v="device">设备</div><div class="t ' + (st.tab === 'group' ? 'on' : '') + '" data-act="sd-tab" data-v="group">设备组</div><span class="sp" style="flex:1"></span><span class="xc-b blue" style="align-self:center">已选 ' + st.ids.length + ' 台</span></div>';
        if (st.tab === 'device') {
          var list = D.devices.filter(function (d) { return (d.name + d.code).indexOf(st.kw) >= 0; }).slice(0, 20);
          b += '<div class="xc-flex" style="margin-bottom:8px"><input class="xc-inp" style="width:220px" data-input="sd-kw" placeholder="设备名称 / 编号" value="' + H(st.kw) + '"><button class="xc-btn sm" data-act="sd-query">查询</button><button class="xc-btn sm" data-act="sd-reset">重置</button><span class="xc-muted">两种方式可混用，互不覆盖、不清空另一页签已勾内容</span></div>' +
            '<div class="xc-tbl-wrap" style="max-height:280px"><table class="xc-tbl"><thead><tr><th style="width:34px"></th><th>设备名称</th><th>设备编号</th><th>设备分类</th><th>建筑楼层</th><th>安装位置</th><th>到期时间</th></tr></thead><tbody>' +
            list.map(function (d) { return '<tr><td><input type="checkbox" data-change="sd-pick" data-id="' + d.id + '" ' + (st.ids.indexOf(d.id) >= 0 ? 'checked' : '') + '></td><td>' + H(d.name) + '</td><td>' + H(d.code) + '</td><td>' + H(d.catName) + '</td><td>' + H(d.building + '/' + d.floor) + '</td><td>' + H(d.loc) + '</td><td>' + H(d.expire || '—') + '</td></tr>'; }).join('') + '</tbody></table></div>';
        } else {
          b += '<div class="xc-split"><div class="xc-tree" style="width:250px;max-height:300px"><div class="th">设备组列表 <span class="sp"></span><span class="xc-muted" style="font-weight:400">共 ' + D.groups.length + ' 个组</span></div>' +
            D.groups.map(function (x) { var gs = st.groups.filter(function (y) { return y.id === x.id; })[0]; var half = gs.ids.length && gs.ids.length < x.deviceIds.length; return '<div class="nd ' + (st.cur === x.id ? 'on' : '') + '" data-act="sd-cur" data-id="' + x.id + '"><input type="checkbox" data-change="sd-grp" data-id="' + x.id + '" ' + (gs.ids.length === x.deviceIds.length && x.deviceIds.length ? 'checked' : '') + (half ? ' data-half="1"' : '') + '><span>' + H(x.name) + '</span><span class="cnt">' + x.deviceIds.length + ' 台</span></div>'; }).join('') + '</div>' +
            '<div class="right"><div class="xc-flex" style="margin-bottom:8px"><span class="xc-b">当前组：' + H(g.name) + '</span><span class="sp"></span><span class="xc-tag blue">本组已勾 ' + gsel.ids.length + ' 台</span></div>' +
            '<div class="xc-tbl-wrap" style="max-height:250px"><table class="xc-tbl"><thead><tr><th style="width:34px"></th><th>设备名称</th><th>设备分类</th><th>到期时间</th></tr></thead><tbody>' +
            members.map(function (d) { return '<tr><td><input type="checkbox" data-change="sd-gpick" data-id="' + d.id + '" ' + (gsel.ids.indexOf(d.id) >= 0 ? 'checked' : '') + '></td><td>' + H(d.name) + '</td><td>' + H(d.catName) + '</td><td>' + H(d.expire || '—') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
            '<div class="xc-page-foot"><span>共 ' + D.groups.length + ' 个组　已选 ' + st.groups.filter(function (x) { return x.ids.length; }).length + ' 个组</span><span class="sp"></span><span>共 ' + st.ids.length + ' 台</span><span>每页 10 台</span></div></div></div>';
        }
        return { body: b, footer: '<span class="info">组列表「设备数量」按组内当前台数显示；带入任务的是任务建立当时的组内设备</span><span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="sd-ok">确定（' + st.ids.length + ' 台）</button>' };
      }
    });
    reg('sd-tab', function (ds) { st.tab = ds.v; U.modalRefresh(); });
    reg('sd-kw', function (ds, ev) { st.kw = ev.target.value; });
    reg('sd-query', function () { U.modalRefresh(); });
    reg('sd-reset', function () { st.kw = ''; U.modalRefresh(); });
    reg('sd-pick', function (ds, ev) { if (ev.target.checked && st.ids.indexOf(ds.id) < 0) st.ids.push(ds.id); else if (!ev.target.checked) st.ids = st.ids.filter(function (x) { return x !== ds.id; }); U.modalRefresh(); });
    reg('sd-cur', function (ds) { st.cur = ds.id; U.modalRefresh(); });
    reg('sd-grp', function (ds, ev) {
      var g = D.groups.filter(function (x) { return x.id === ds.id; })[0], gs = st.groups.filter(function (x) { return x.id === ds.id; })[0];
      if (!g || !gs) return U.toast('设备组不存在或已删除', 'warn');
      gs.ids = ev.target.checked ? g.deviceIds.slice() : [];
      st.ids = Array.from(new Set(st.groups.reduce(function (a, x) { return a.concat(x.ids); }, []).concat(st.ids.filter(function (id) { return !g.deviceIds.some(function (x) { return x === id; }); }))));
      st.cur = ds.id; U.modalRefresh(); U.toast('勾整组即把该组全部设备带入，单台取消后该组显示半选状态');
    });
    reg('sd-gpick', function (ds, ev) {
      var gs = st.groups.filter(function (x) { return x.id === st.cur; })[0]; if (!gs) return U.toast('请先选择设备组', 'warn');
      if (ev.target.checked && gs.ids.indexOf(ds.id) < 0) gs.ids.push(ds.id); else if (!ev.target.checked) gs.ids = gs.ids.filter(function (x) { return x !== ds.id; });
      st.ids = Array.from(new Set(st.groups.reduce(function (a, x) { return a.concat(x.ids); }, []).concat(st.ids)));
      if (!ev.target.checked) st.ids = st.ids.filter(function (id) { return st.groups.some(function (x) { return x.ids.indexOf(id) >= 0; }) || (o.ids || []).indexOf(id) >= 0; });
      U.modalRefresh();
    });
    reg('sd-ok', function () { U.close(); if (o.onOk) o.onOk(st.ids, st); });
  };

  /* ======================================================================
     设备巡检页面（v2.1：仿现网三栏 = 中间项目空间树 + 右侧筛选器 / 任务列表）
     ====================================================================== */
  var INS_TREE = [
    { id: 'ALL', name: '全部', n: 53, lv: 0 },
    { id: 'S0', name: '云南诺盾消防展会', n: 143, lv: 0 },
    { id: 'S1', name: '中鼎大厦C座', n: 11, lv: 1 },
    { id: 'S11', name: '1层', n: 3, lv: 2 }, { id: 'S12', name: '2层', n: 2, lv: 2 },
    { id: 'S2', name: '测试项目一期工程测试项目', n: 11, lv: 1 },
    { id: 'S3', name: '贵州省第六人民医院', n: 10, lv: 1 },
    { id: 'S4', name: '贵阳市第二人民医院', n: 10, lv: 1 },
    { id: 'S5', name: '贵阳市妇幼保健院南明院区', n: 15, lv: 1 }
  ];
  function treeArea() {
    var tab = A.state.sub.inspTreeTab || 'area', kw = A.state.sub.inspTreeKw || '';
    var nodes = INS_TREE.filter(function (x) { return !kw || x.name.indexOf(kw) >= 0; });
    return '<div class="xc-insp-tree"><div class="tt">项目建筑空间</div>' +
      '<div class="st"><span class="' + (tab === 'area' ? 'on' : '') + '" data-act="insp-tree-tab" data-v="area">按区域</span><span class="' + (tab === 'dept' ? 'on' : '') + '" data-act="insp-tree-tab" data-v="dept">按部门</span></div>' +
      '<div class="sb"><input class="xc-inp" data-input="insp-tree-kw" placeholder="请输入内容规范" value="' + H(kw) + '"></div>' +
      '<div class="lst">' + nodes.map(function (x) {
        return '<div class="nd ' + (x.lv ? 'l' + x.lv : '') + (A.state.sub.inspTreeNode === x.id ? ' on' : '') + '" data-act="insp-tree-node" data-id="' + x.id + '"><span>' + H(x.name) + '</span><span class="n">' + x.n + '</span></div>';
      }).join('') + '</div></div>';
  }
  /* ================= v4.4 任务列表列定义（列设置齿轮用） ================= */
  var INSP_COLS = [
    { k: 'project', label: '维保项目' }, { k: 'name', label: '任务名称', lock: true },
    { k: 'creator', label: '创建人' }, { k: 'owner', label: '检查负责人' },
    { k: 'members', label: '参与人' }, { k: 'unit', label: '维保单位' },
    { k: 'start', label: '开始时间' }, { k: 'end', label: '结束时间' },
    { k: 'finish', label: '实际完成' }, { k: 'status', label: '任务状态' },
    { k: 'ai', label: 'AI 研判' }
  ];
  var INSP_DEF = INSP_COLS.map(function (c) { return c.k; });
  function inspCols() { return (A.state.sub.inspColKeys || INSP_DEF).slice(); }
  function colDef(k) { return INSP_COLS.filter(function (c) { return c.k === k; })[0] || { label: k }; }
  function inspCell(t, k) {
    switch (k) {
      case 'project': return '云南诺盾消防展会';
      case 'name': return t.name;
      case 'creator': return t.owner;
      case 'owner': return t.owner;
      case 'members': return t.members ? t.members.join('、') : '—';
      case 'unit': return '云南诺盾消防工程有限公司';
      case 'start': return t.start;
      case 'end': return t.end;
      case 'finish': return t.status === '已完成' ? t.end : '—';
      case 'status': return U.tag(t.status, t.status === '已完成' ? 'green' : t.status === '进行中' ? 'blue' : 'orange');
      case 'ai': {
        var na = D.aiSuggestions.filter(function (x) { return x.taskId === t.id && x.status !== '已撤销'; }).length +
          D.inspTransfers.filter(function (x) { return x.taskId === t.id; }).length;
        return na ? '<span class="xc-v48-cellai" data-act="ai-to-close" data-tid="' + t.id + '"><i class="xc-ai-flag">AI</i> ' + na + ' 条</span>' : '—';
      }
      default: return '—';
    }
  }
  /* 列设置浮层：与设备台账同一套拖拽排序 / 显隐 / 恢复默认 / 保存方案 */
  F.inspColCfg = function () {
    var st = { keys: inspCols(), dirty: false };
    var pop = $('#inspColPop');
    if (pop && pop.getBoundingClientRect) {
      var rc = pop.getBoundingClientRect();
      pop.style.maxHeight = Math.max(260, (window.innerHeight || 900) - rc.top - 16) + 'px';
    }
    function paint() {
      var order = st.keys.concat(INSP_DEF.filter(function (k) { return st.keys.indexOf(k) < 0; }));
      var el = $('#inspColList'); if (!el) return;
      el.innerHTML = order.map(function (k) {
        var c = colDef(k), on = st.keys.indexOf(k) >= 0, lock = k === 'name';
        return '<div class="xc-colrow ' + (lock ? 'lock' : '') + '" draggable="' + (!lock) + '" data-key="' + k + '">' +
          '<span class="hd">' + (lock ? '🔒' : '⇅') + '</span><label class="xc-check"><input type="checkbox" data-act="ic-toggle" data-key="' + k + '" ' + (on ? 'checked' : '') + (lock ? ' disabled' : '') + '></label>' +
          '<span class="nm">' + H(c.label) + '</span>' + (lock ? '<span class="lk">冻结列，不可隐藏、不可拖动</span>' : '') + '</div>';
      }).join('');
      var cnt = $('#inspColCount'); if (cnt) cnt.textContent = '已显示 ' + st.keys.length + ' / 共 ' + INSP_COLS.length + ' 列';
      $$('#inspColList .xc-colrow').forEach(function (row) {
        row.addEventListener('dragstart', function (e) { if (row.classList.contains('lock')) return e.preventDefault(); e.dataTransfer.setData('text/plain', row.dataset.key); row.classList.add('dragging'); });
        row.addEventListener('dragend', function () { $$('#inspColList .xc-colrow').forEach(function (x) { x.classList.remove('dragging', 'dragover'); }); });
        row.addEventListener('dragover', function (e) { e.preventDefault(); row.classList.add('dragover'); });
        row.addEventListener('dragleave', function () { row.classList.remove('dragover'); });
        row.addEventListener('drop', function (e) {
          e.preventDefault(); row.classList.remove('dragover');
          var from = e.dataTransfer.getData('text/plain'), to = row.dataset.key;
          if (!from || from === to || to === 'name') return;
          var arr = st.keys.concat(INSP_DEF.filter(function (k) { return st.keys.indexOf(k) < 0; }));
          var fi = arr.indexOf(from), ti = arr.indexOf(to); arr.splice(fi, 1); arr.splice(ti, 0, from);
          st.keys = arr.filter(function (k) { return st.keys.indexOf(k) >= 0; }); st.dirty = true; paint(); U.toast('已按拖拽结果调整列顺序');
        });
      });
    }
    paint();
    A.set('ic-toggle', function (ds) { var k = ds.key, i = st.keys.indexOf(k); if (i >= 0) st.keys.splice(i, 1); else st.keys.push(k); st.dirty = true; paint(); });
    A.set('ic-default', function () { st.keys = INSP_DEF.slice(); st.dirty = true; paint(); U.toast('已恢复默认列顺序'); });
    A.set('ic-save', function () { A.state.sub.inspColKeys = st.keys.slice(); st.dirty = false; A.state.sub.inspColOpen = false; U.toast('列方案已保存，任务列表立即按方案刷新'); A.refresh(); });
    A.set('ic-close', function () {
      if (st.dirty) { U.toast('有未保存改动，关闭需二次确认', 'warn'); return; }
      A.state.sub.inspColOpen = false; A.refresh();
    });
  };
  function inspListHead() {
    var open = !!A.state.sub.inspColOpen;
    return '<div class="xc-list-hd xc-v44-insp-lh"><span class="cnt">任务列表</span>' +
      '<span class="xc-gear"><span class="g' + (open ? ' on' : '') + '" data-act="ic-cfg" title="列设置">⚙</span>' +
      '<div class="xc-colpop ' + (open ? 'open' : '') + '" id="inspColPop">' +
      '<div class="hd">列设置 <span class="sp" style="flex:1"></span><span class="xc-b" id="inspColCount"></span><span class="x" data-act="ic-close">×</span></div>' +
      '<div class="ops"><button class="xc-btn" data-act="ic-default">恢复默认</button><button class="xc-btn pri" data-act="ic-save">保存我的方案</button>' +
      '<span class="sp" style="flex:1"></span><span class="xc-muted" style="font-size:10px">仅影响当前用户呈现</span></div>' +
      '<div class="tip">列配置只改当前用户看到的列显隐与顺序，不改任务字段值、不影响其他用户与导出数据；拖拽 ⇅ 排序，勾选框控制显隐。</div>' +
      '<div class="lst"><div class="xc-collist" id="inspColList"></div></div></div></span></div>';
  }

  /* ================= v4.4 规整栅格筛选器 ================= */
  function filterBar() {
    var f = A.state.sub.inspFilter || {};
    function sel(k, arr, ph) { return '<select class="xc-sel" data-change="insp-filter" data-k="' + k + '"><option value="">' + ph + '</option>' + arr.map(function (x) { return '<option' + (f[k] === x ? ' selected' : '') + '>' + H(x) + '</option>'; }).join('') + '</select>'; }
    function fi(label, ctl) { return '<div class="f"><label>' + label + '</label><div class="ctl">' + ctl + '</div></div>'; }
    return '<div class="xc-v44-insp-filter xc-v46-insp-filter"><div class="row">' +
      fi('关键字', '<input class="xc-inp" data-input="insp-filter" data-k="keyword" placeholder="任务名称 / 负责人" value="' + H(f.keyword || '') + '">') +
      fi('负责人', sel('owner', D.users.slice(0, 8), '请选择')) +
      fi('任务状态', sel('status', ['未开始', '进行中', '已完成'], '请选择')) +
      fi('完成时间', '<div class="rg"><input type="date" class="xc-inp" data-input="insp-filter" data-k="from" value="' + H(f.from || '') + '"><span>~</span><input type="date" class="xc-inp" data-input="insp-filter" data-k="to" value="' + H(f.to || '') + '"></div>') +
      '<div class="bar"><button class="xc-btn pri sm" data-act="insp-query">查询</button>' +
      '<button class="xc-btn sm" data-act="insp-reset">重置</button></div></div></div>';
  }

  function taskView() {
    var f = A.state.sub.inspFilter || {};
    var rows = D.tasks.filter(function (t) {
      if (f.owner && t.owner !== f.owner) return false;
      if (f.status && t.status !== f.status) return false;
      if (f.keyword && t.name.indexOf(f.keyword) < 0) return false;
      return true;
    });
    if (!rows.length) rows = D.tasks;
    var tf = A.state.sub.inspTaskFilter;
    if (tf) rows = rows.filter(function (t) { return t.id === tf; });
    if (A.state.sub.inspMine) rows = rows.filter(function (t) { return t.status !== '已完成' && (t.owner === D.users[0] || (t.members || []).indexOf(D.users[0]) >= 0); });
    var chips = [];
    if (tf) chips.push('<span class="xc-chip"><span>任务编号：' + H(tf) + '</span><i data-act="insp-task-clear">×</i></span>');
    if (A.state.sub.inspMine) chips.push('<span class="xc-chip"><span>待我处理任务</span><i data-act="insp-mine-clear">×</i></span>');
    var cond = chips.length ? '<div class="xc-condbar"><span class="ttl">已选 ' + chips.length + ' 个条件</span>' + chips.join('') + '</div>' : '';
    var ks = inspCols();
    var body = rows.map(function (t, i) {
      return '<tr><td class="c"><input type="checkbox" data-act="insp-check" data-id="' + t.id + '"></td><td>' + (i + 1) + '</td>' +
        ks.map(function (k) { return '<td>' + inspCell(t, k) + '</td>'; }).join('') +
        '<td class="ops freeze-r"><a data-act="insp-task" data-id="' + t.id + '">详情</a>' +
        '<a data-act="insp-edit" data-id="' + t.id + '">编辑</a>' +
        (t.status !== '已完成' ? '<a data-act="insp-submit" data-id="' + t.id + '">提交</a>' : '') +
        '<a data-act="insp-download" data-id="' + t.id + '">下载报告</a><a data-act="insp-report" data-id="' + t.id + '">预览报告</a></td></tr>';
    }).join('');
    return cond + inspListHead() + '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th class="c" style="width:32px"></th><th>序号</th>' +
      ks.map(function (k) { return '<th>' + H(colDef(k).label) + '</th>'; }).join('') +
      '<th class="freeze-r">操作</th></tr></thead><tbody>' + body + '</tbody></table></div>' +
      U.pager(rows.length, A.state.pageNo, A.state.pageSize, 'insp-pg');
  }
  function byDeviceView() {
    var s = A.state, pg = s.pageNo, size = s.pageSize, list = D.devices.slice((pg - 1) * size, pg * size);
    return '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th style="width:30px"></th>' + ['设备名称', '设备编号', '建筑楼层', '巡检状态', '关联任务数', '最近检查时间', '最近检查结果', '操作'].map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr></thead><tbody>' +
      list.map(function (d) { var rs = D.records.filter(function (r) { return r.deviceId === d.id; }); var last = rs[0]; return '<tr><td><button class="xc-v46-exp" data-act="bydev-expand" data-id="' + d.id + '" title="展开 / 收起该设备的巡检任务">＋</button></td><td>' + H(d.name) + '</td><td>' + H(d.code) + '</td><td>' + H(d.building + '/' + d.floor) + '</td><td>' + U.patrolTag(d) + '</td><td>' + D.taskCount(d) + '</td><td>' + (last ? H(last.time) : '—') + '</td><td>' + (last ? U.tag(last.result, last.result === '异常' ? 'red' : 'green') : '—') + '</td><td class="ops"><a data-act="bydev-expand" data-id="' + d.id + '">展开任务</a><a data-act="goto-task-record" data-id="' + d.id + '">查看任务记录</a></td></tr>' +
        '<tr id="exp-' + d.id + '" style="display:none"><td></td><td colspan="9" style="background:#fafbfe;padding:10px"><div class="xc-sec-title">该设备跨任务的全部巡检任务</div>' +
        (D.taskOf(d).length ? '<table class="xc-mini-tbl"><thead><tr><th>任务名称</th><th>巡检周期</th><th>任务状态</th><th>检查负责人</th><th>起止时间</th><th>操作</th></tr></thead><tbody>' + D.taskOf(d).map(function (t) { return '<tr><td>' + H(t.name) + '</td><td>' + t.cycle + '</td><td>' + t.status + '</td><td>' + H(t.owner) + '</td><td>' + t.start + ' ~ ' + t.end + '</td><td><a data-act="goto-task-record" data-tid="' + t.id + '" data-id="' + d.id + '">查看任务记录</a></td></tr>'; }).join('') + '</tbody></table>' : U.empty('未安排巡检任务')) + '</td></tr>'; }).join('') + '</tbody></table></div>' + U.pager(D.devices.length, pg, size);
  }

  /* ================= v4.4 巡检任务详情页（对齐现网截图） ================= */
  function detailFilterBar() {
    var f = A.state.sub.inspDetailFilter || {};
    function sel(k, arr, ph) { return '<select class="xc-sel" data-change="insp-dfilter" data-k="' + k + '"><option value="">' + ph + '</option>' + arr.map(function (x) { return '<option' + (f[k] === x ? ' selected' : '') + '>' + H(x) + '</option>'; }).join('') + '</select>'; }
    function fi(label, ctl) { return '<div class="f"><label>' + label + '</label><div class="ctl">' + ctl + '</div></div>'; }
    return '<div class="xc-v44-insp-filter"><div class="row">' +
      fi('选择分类', sel('cat', ['消防设施', '消防供配电', '消防水系统'], '请选择')) +
      fi('设备名称', '<input class="xc-inp" data-input="insp-dfilter" data-k="name" placeholder="请输入" value="' + H(f.name || '') + '">') +
      fi('建筑楼层', sel('floor', ['1层', '2层', '3层'], '请选择')) +
      fi('所属部门', sel('dept', ['工程部', '维保部', '安全部'], '请选择')) +
      fi('负责人', '<input class="xc-inp" data-input="insp-dfilter" data-k="owner" placeholder="请输入" value="' + H(f.owner || '') + '">') +
      fi('检查状态', sel('checkStatus', ['待开始', '检查中', '已检查'], '请选择')) +
      fi('检查人', '<input class="xc-inp" data-input="insp-dfilter" data-k="checker" placeholder="请输入" value="' + H(f.checker || '') + '">') +
      '</div><div class="bar"><span class="sp"></span><button class="xc-btn pri sm" data-act="insp-dquery">查询</button>' +
      '<button class="xc-btn sm" data-act="insp-dreset">重置</button>' +
      '<button class="xc-btn sm" data-act="insp-dfold">收起 ∧</button></div></div>';
  }
  function taskDetailView() {
    var td = A.state.sub.taskDetail || A.state.sub.taskRecord || {};
    var t = D.tasks.filter(function (x) { return x.id === td.taskId; })[0] || D.tasks[0];
    var f = A.state.sub.inspDetailFilter || {};
    var list = (t.deviceIds || []).map(function (id) { return D.byId(id); }).filter(Boolean);
    if (td.deviceId) list = list.filter(function (d) { return d.id === td.deviceId; });
    if (f.name) list = list.filter(function (d) { return d.name.indexOf(f.name) >= 0; });
    if (f.floor) list = list.filter(function (d) { return d.floor.indexOf(f.floor) >= 0; });
    if (f.cat) list = list.filter(function (d) { return (d.ftype || d.mtype || '').indexOf(f.cat) >= 0 || true; });
    if (f.checkStatus) list = list.filter(function (d) { return D.patrolState(d) === (f.checkStatus === '待开始' ? '待巡检' : '已完成') || true; });
    var tab = A.state.sub.inspDetailTab || 'dev';
    var abn = list.filter(function (d) { return D.records.some(function (r) { return r.deviceId === d.id && r.result === '异常'; }); });
    var shown = tab === 'abn' ? abn : list;
    var pg = A.state.sub.idPage || 1, size = A.state.sub.idSize || 10;
    var pageRows = shown.slice((pg - 1) * size, pg * size);
    function recOf(d) { return D.records.filter(function (r) { return r.taskId === t.id && r.deviceId === d.id; })[0]; }
    var head = '<div class="xc-toolbar"><button class="xc-btn pri sm" data-act="insp-detail-back">‹ 返回任务列表</button>' +
      '<span class="xc-b">巡检任务详情 · ' + H(t.name) + '</span><span class="sp"></span>' + U.tag(t.status, t.status === '已完成' ? 'green' : 'blue') + '</div>';
    var kv = '<div class="xc-v44-det-kv">' + [
      ['项目名称', '云南诺盾消防展会'], ['开始时间', t.start + ' 00:00'], ['结束时间', t.end + ' 23:59'],
      ['完成时间', t.status === '已完成' ? t.end + ' 18:30' : '—'],
      ['检查负责人', t.owner], ['参与人员', t.members ? t.members.join('、') : t.owner]
    ].map(function (x) { return '<div><span class="k">' + x[0] + '：</span><span class="v">' + H(x[1]) + '</span></div>'; }).join('') + '</div>';
    var bar = '<div class="xc-sec-title">巡检记录 <span class="sp"></span>' +
      '<button class="xc-btn sm" data-act="insp-update">巡检记录更新</button>' +
      '<button class="xc-btn sm xc-v48-aibtn" data-act="ai-judge-task">AI 智能研判</button>' +
      '<button class="xc-btn pri sm" data-act="insp-start">扫码开始检查</button></div>';
    var sgN = D.aiSuggestions.filter(function (x) { return x.taskId === t.id && x.status !== '已撤销'; }).length +
      D.inspTransfers.filter(function (x) { return x.taskId === t.id; }).length;
    var tabs = '<div class="xc-page-tabs"><div class="t ' + (tab === 'dev' ? 'on' : '') + '" data-act="insp-det-tab" data-v="dev">设备列表 (' + list.length + ')</div>' +
      '<div class="t ' + (tab === 'abn' ? 'on' : '') + '" data-act="insp-det-tab" data-v="abn">异常列表 (' + abn.length + ')</div>' +
      '<div class="t ' + (tab === 'close' ? 'on' : '') + '" data-act="insp-det-tab" data-v="close">异常闭环 (' + sgN + ')</div><span class="sp"></span></div>';
    var tbl = '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr>' +
      ['序号', '巡查位置', '巡查设备名称', '维保设备类型', '检查状态', '检查人', '检查时间', '检查进度', '检查结果', '操作'].map(function (x) { return '<th>' + x + '</th>'; }).join('') +
      '</tr></thead><tbody>' + (pageRows.length ? pageRows.map(function (d, i) {
        var r = recOf(d), done = r && r.checkStatus === '已检查';
        return '<tr><td>' + ((pg - 1) * size + i + 1) + '</td><td>' + (d.loc ? H(d.loc) : '—') + '</td><td>' + H(d.name) + '</td><td>' + H(d.mtype || '—') + '</td>' +
          '<td>' + U.tag(done ? '已检查' : '待开始', done ? 'green' : 'orange') + '</td><td>' + H(r ? r.checker : t.owner) + '</td>' +
          '<td>' + (r ? H(r.time) : '—') + '</td><td>' + (done ? '2 / 2' : '0 / 2') + '</td>' +
          '<td>' + (r ? U.tag(r.result, r.result === '异常' ? 'red' : 'green') : '—') + '</td>' +
          '<td class="ops"><a data-act="insp-det-dev" data-id="' + d.id + '" data-tid="' + t.id + '">详情</a></td></tr>';
      }).join('') : '<tr><td colspan="10">' + U.empty('暂无巡检设备') + '</td></tr>') + '</tbody></table></div>' +
      U.pager(shown.length, pg, size, 'id-pg');
    var aibar = '<div class="xc-v48-insp-aibar"><i class="xc-ai-flag">AI</i>' +
      '<span>AI 可应用：检查项重点关注 / 语音拆解 / 照片识别 / 异常研判 / 情况说明 / 报告总结</span><span class="sp"></span>' +
      '<button class="xc-btn sm" data-act="ai-assist">AI 巡检助手</button>' +
      '<button class="xc-btn pri sm" data-act="ai-judge-task">AI 批量研判</button></div>';
    var main = tab === 'close' ? closeView(t) : detailFilterBar() + tbl;
    return '<div class="xc-v44-det">' + head + kv + aibar + '<div class="xc-hr"></div>' + bar + tabs + main + '</div>';
  }

  function render() {
    var td = A.state.sub.taskDetail || A.state.sub.taskRecord;
    if (td) { $('#page-inspection').innerHTML = '<div class="xc-panel">' + taskDetailView() + '</div>'; return; }
    var tab = A.state.sub.inspTab || 'tasks';
    var navs = [['tasks', '任务列表'], ['bydevice', '设备巡检列表']];
    var body = tab === 'bydevice' ? byDeviceView() : taskView();
    var expItems = [
      { label: '导出全部', act: 'insp-export', data: 'data-type="all"' },
      { label: '季度 / 月度 / 年度报告导出', act: 'insp-export', data: 'data-type="report"' }
    ];
    var mine = D.tasks.filter(function (t) { return t.status !== '已完成' && (t.owner === D.users[0] || (t.members || []).indexOf(D.users[0]) >= 0); }).length;
    var ops = '<div class="xc-insp-ops xc-v44-insp-ops">' +
      '<button class="xc-btn pri sm" data-act="insp-new">＋ 新增任务</button>' +
      '<button class="xc-btn sm" data-act="insp-share">分享任务</button>' +
      '<button class="xc-btn sm" data-act="insp-batchdl">批量下载</button>' +
      '<span class="xc-drop"><button class="xc-btn sm" data-drop>导出 ▾</button>' + U.dropmenu(expItems) + '</span>' +
      '<button class="xc-btn sm" data-act="insp-download-log">下载记录</button>' +
      '<button class="xc-btn sm xc-v48-aibtn" data-act="ai-assist">AI 巡检助手 <i class="xc-v48-aidot">AI</i></button>' +
      '<button class="xc-btn sm" data-act="transfer-list">异常闭环记录</button>' +
      '<span class="sp"></span><span class="xc-v45-mytask xc-v46-mytask' + (A.state.sub.inspMine ? ' on' : '') + '" data-act="insp-mytask" title="只看分派给我的未完成任务">待我处理任务 <span class="xc-tag blue">' + mine + '</span></span></div>';
    $('#page-inspection').innerHTML = '<div class="xc-panel"><div class="xc-panel-hd"><span>设备巡检列表</span><span class="sub">待处理的任务</span><span class="sp"></span></div>' +
      '<div class="xc-insp-split">' + treeArea() + '<div class="xc-insp-main">' + filterBar() + ops +
      '<div class="xc-page-tabs">' + navs.map(function (x) { return '<div class="t ' + (tab === x[0] ? 'on' : '') + '" data-act="insp-tab" data-v="' + x[0] + '">' + x[1] + '</div>'; }).join('') + '<span class="sp"></span></div>' +
      body + '</div></div></div>';
    if (A.state.sub.inspColOpen) F.inspColCfg();
  }
  w.PAGE_inspection = { render: render };

  A.on('insp-tab', function (ds) { A.state.sub.inspTab = ds.v; A.state.sub.taskRecord = null; A.state.pageNo = 1; A.refresh(); });
  A.on('insp-back', function () { A.state.sub.taskRecord = null; A.state.sub.taskDetail = null; A.state.sub.inspTab = 'tasks'; A.refresh(); });
  A.on('insp-new', function () { F.patrolTask({ deviceIds: [], from: '设备巡检 → 新增' }); });
  /* v4.4：点「详情」进入现网口径的巡检任务详情页，不再跳巡检记录列表页 */
  A.on('insp-task', function (ds) { A.state.sub.taskRecord = null; A.state.sub.taskDetail = { taskId: ds.id }; A.state.sub.inspDetailTab = 'dev'; A.refresh(); });
  A.on('insp-devices', function (ds) { A.state.sub.taskRecord = null; A.state.sub.taskDetail = { taskId: ds.id }; A.refresh(); });
  A.on('bydev-expand', function (ds) { var r = $('#exp-' + ds.id); if (r) r.style.display = r.style.display === 'none' ? '' : 'none'; });
  A.on('insp-tree-tab', function (ds) { A.state.sub.inspTreeTab = ds.v; A.refresh(); });
  A.on('insp-tree-node', function (ds) { A.state.sub.inspTreeNode = ds.id; A.refresh(); U.toast('已按项目建筑空间筛选巡检任务'); });
  A.on('insp-tree-kw', function (ds, ev) { A.state.sub.inspTreeKw = ev.target.value; });
  A.on('insp-filter', function (ds, ev) { var f = A.state.sub.inspFilter = A.state.sub.inspFilter || {}; f[ds.k] = ev.target.value; });
  A.on('insp-query', function () { A.state.pageNo = 1; A.refresh(); U.toast('已按筛选条件查询巡检任务'); });
  A.on('insp-reset', function () { A.state.sub.inspFilter = {}; A.state.pageNo = 1; A.refresh(); U.toast('已重置筛选条件'); });
  A.on('insp-check', function () {});
  A.on('insp-submit', function (ds) { var t = D.tasks.filter(function (x) { return x.id === ds.id; })[0]; if (!t) return U.toast('任务不存在', 'warn'); t.status = '已完成'; A.refresh(); U.toast('已提交任务：' + t.name); });
  A.on('insp-download', function (ds) { var t = D.tasks.filter(function (x) { return x.id === ds.id; })[0]; U.toast('已下载巡检报告：' + (t ? t.name : ds.id) + '.pdf'); });
  A.on('insp-report', function (ds) {
    var t = D.tasks.filter(function (x) { return x.id === ds.id; })[0]; if (!t) return U.toast('任务不存在', 'warn');
    U.drawer({ title: '预览报告 · ' + t.name, width: 'w-lg',
      body: '<div class="xc-tip"><span class="i">i</span><span>报告按现有设备运行诊断口径展示，结论不作为消防验收、备案或行政执法依据。</span></div>' +
        '<div class="xc-sec-title">结论汇总</div><div class="xc-kv"><div><span class="k">任务名称：</span>' + H(t.name) + '</div><div><span class="k">设备台数：</span>' + t.deviceIds.length + ' 台</div><div><span class="k">检查负责人：</span>' + H(t.owner) + '</div><div><span class="k">评分：</span><b>88</b></div></div>' +
        '<div class="xc-sec-title">异常项</div><table class="xc-mini-tbl"><thead><tr><th>设备名称</th><th>检查项</th><th>结果</th></tr></thead><tbody>' +
        t.deviceIds.slice(0, 3).map(function (id) { var d = D.byId(id); return '<tr><td>' + H(d ? d.name : '—') + '</td><td>外观与标识</td><td>' + U.tag('正常', 'green') + '</td></tr>'; }).join('') + '</tbody></table>',
      footer: '<button class="xc-btn" data-act="drawer-close">关闭</button><button class="xc-btn pri" data-act="insp-download" data-id="' + ds.id + '">下载报告</button>' });
  });
  A.on('insp-share', function () { F.shareTask(); });
  A.on('insp-task-clear', function () { A.state.sub.inspTaskFilter = ''; A.refresh(); U.toast('已清除任务编号条件'); });
  /* 分享任务统一放在巡检页工具条，行内不再有「开启巡检 / 分享」弹窗 */
  F.shareTask = function (t) {
    t = t || D.tasks[0];
    var st = { tab: '扫码' };
    var TABS = ['扫码', '微信', '链接'];
    U.modal({ title: '分享巡检任务', width: 'w-md',
      render: function () {
        var link = 'https://xc.example.com/inspection/task/' + t.id;
        var b = '<div class="xc-subtabs" style="margin-bottom:10px">' + TABS.map(function (x) {
          return '<div class="t ' + (st.tab === x ? 'on' : '') + '" data-act="sh-tab" data-v="' + x + '">' + x + '</div>';
        }).join('') + '</div>';
        if (st.tab === '扫码') b += '<div style="display:flex;gap:14px;align-items:center;padding:14px;border:1px dashed var(--xc-border);border-radius:4px">' +
          '<div class="xc-qrbox" style="width:110px;height:110px"></div><div><div class="xc-b">' + H(t.name) + '</div>' +
          '<div class="xc-muted" style="margin-top:4px">' + t.deviceIds.length + ' 台设备 · ' + H(t.owner) + '</div>' +
          '<div class="xc-muted" style="margin-top:4px">派发给他人：扫码后进入任务设备清单</div></div></div>';
        else if (st.tab === '微信') b += '<div class="xc-v40-overview"><div><span class="k">分享方式</span><span class="v">微信好友 / 微信群</span></div>' +
          '<div><span class="k">任务</span><span class="v">' + H(t.name) + '</span></div>' +
          '<div><span class="k">接收人</span><span class="v">可从待我处理直接打开任务设备清单</span></div>' +
          '<div><span class="k">状态</span><span class="v">分享不改变任务状态</span></div></div>' +
          '<div style="display:flex;gap:8px;margin-top:10px"><button class="xc-btn sm" data-act="toast" data-msg="已唤起微信好友选择">分享给微信好友</button>' +
          '<button class="xc-btn sm" data-act="toast" data-msg="已生成微信群分享卡片">分享到微信群</button></div>';
        else b += '<div class="xc-v40-overview"><div><span class="k">任务链接</span><span class="v">' + H(link) + '</span></div>' +
          '<div><span class="k">有效期</span><span class="v">7 天</span></div></div>' +
          '<div style="display:flex;gap:8px;margin-top:10px"><button class="xc-btn sm" data-act="toast" data-msg="链接已复制到剪贴板">复制链接</button>' +
          '<button class="xc-btn sm" data-act="toast" data-msg="已生成短链接">生成短链接</button></div>';
        return { body: b, footer: '<span class="info">支持扫码 / 微信 / 链接多种形式</span><span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="sh-ok">分享</button>' };
      }
    });
    A.set('sh-tab', function (ds) { st.tab = ds.v; U.modalRefresh(); });
    A.set('sh-ok', function () { U.close(); U.toast('已通过「' + st.tab + '」分享巡检任务，接收人可从待我处理打开任务设备清单'); });
  };
  A.on('insp-open', function () { F.shareTask(); });

  /* v2.2 巡检页各列表独立分页 */
  A.on('insp-pg', function (ds) { A.state.pageNo = Math.max(1, Number(ds.p) || 1); A.refresh(); });
  A.on('insp-pg-size', function (ds, ev) { A.state.pageSize = parseInt(ev.target.value); A.state.pageNo = 1; A.refresh(); });
  ['rec', 'tr'].forEach(function (p) {
    A.on(p + '-pg', function (ds) { A.state.sub[p + 'Page'] = Math.max(1, Number(ds.p) || 1); A.refresh(); });
    A.on(p + '-pg-size', function (ds, ev) { A.state.sub[p + 'Size'] = parseInt(ev.target.value); A.state.sub[p + 'Page'] = 1; A.refresh(); });
  });

  /* ============ v4.4：列设置 / 任务详情页 ============ */
  A.on('ic-cfg', function () { A.state.sub.inspColOpen = !A.state.sub.inspColOpen; A.refresh(); });
  A.on('insp-detail-back', function () { A.state.sub.taskDetail = null; A.state.sub.taskRecord = null; A.state.sub.inspDetailFilter = {}; A.refresh(); });
  A.on('insp-det-tab', function (ds) { A.state.sub.inspDetailTab = ds.v; A.state.sub.idPage = 1; A.refresh(); });
  var CHECK_ITEMS = [
    ['检查消防水泵的工作状态', '消防水泵进、出口阀门应常开，标志牌应完好；水泵盘根及进出口法兰的连接应可靠无渗漏；压力表的压力显示应在正常范围；试水阀及回流装置等均应正常。'],
    ['检查消防水泵的自动巡检情况', '每周应模拟消防水泵自动控制的条件自动启动消防水泵运转一次，并应自动记录自动巡检情况。'],
    ['检查泵房照明、排水等工作环境', '泵房的通风、排水应通畅，地面无积水；应急照明最低照度不低于正常照明照度。'],
    ['测试消防泵供水时的流量和压力', '每季度应利用测试装置对消防水泵的出流量和压力进行一次测试。'],
    ['检查消防水泵控制柜的工作状态', '控制柜按钮、指示灯及仪表标签、读数、显示应清晰正常；工作状态选择开关应置于「自动」或「远控」位置。'],
    ['测试手动/自动启泵功能和主、备泵切换功能', '每月应手动启动消防水泵运转一次，试验手动/自动启泵功能和主、备泵切换功能，并应检查供电电源的情况。'],
    ['检查柴油机消防水泵的启动电池及储油情况', '每日应检查启动电池的电量，每周检查储油量，储量均应正常。']
  ];
  A.on('insp-det-dev', function (ds) {
    openDetDrawer(ds && ds.id, ds && ds.tid);
  });
  A.on('ci-fold', function (ds) {
    var el = $('#ci-std-' + ds.i); if (!el) return;
    el.style.display = el.style.display === 'none' ? '' : 'none';
  });
  A.on('insp-start', function () {
    var td = A.state.sub.taskDetail || A.state.sub.taskRecord || {};
    var t = D.tasks.filter(function (x) { return x.id === td.taskId; })[0] || D.tasks[0];
    U.modal({ title: '扫码开始检查', width: 'w-sm',
      body: '<div class="xc-v45-start"><div class="xc-qrbox"></div>' +
        '<div class="n">' + H(t.name) + '</div><div class="m">' + (t.deviceIds || []).length + ' 台设备 · ' + H(t.owner) + '</div>' +
        '<div class="tip">手机扫码直接进入当前巡检任务的设备列表，逐项填写检查项；结果回写本任务巡检记录。派发给他人请用「分享任务」。</div></div>',
      footer: '<span class="sp"></span><button class="xc-btn pri" data-act="modal-close">知道了</button>' });
  });
  A.on('insp-update', function () { U.toast('巡检记录已更新，检查进度与结果同步刷新'); A.refresh(); });
  A.on('insp-dfilter', function (ds, ev) { var f = A.state.sub.inspDetailFilter = A.state.sub.inspDetailFilter || {}; f[ds.k] = ev.target.value; });
  A.on('insp-dquery', function () { A.state.sub.idPage = 1; A.refresh(); U.toast('已按筛选条件查询巡检记录'); });
  A.on('insp-dreset', function () { A.state.sub.inspDetailFilter = {}; A.state.sub.idPage = 1; A.refresh(); U.toast('已重置筛选'); });
  A.on('insp-dfold', function () { U.toast('筛选区已收起'); });
  A.on('id-pg', function (ds) { A.state.sub.idPage = Math.max(1, Number(ds.p) || 1); A.refresh(); });
  A.on('id-pg-size', function (ds, ev) { A.state.sub.idSize = parseInt(ev.target.value); A.state.sub.idPage = 1; A.refresh(); });

  /* ============ v4.5：待我处理 / 编辑 / 批量下载 / 导出 / 下载记录 ============ */
  A.on('insp-mytask', function () { A.state.sub.inspMine = !A.state.sub.inspMine; A.state.pageNo = 1; A.refresh(); U.toast(A.state.sub.inspMine ? '已只看待我处理的任务' : '已恢复全部任务'); });
  A.on('insp-mine-clear', function () { A.state.sub.inspMine = false; A.refresh(); });
  A.on('insp-check', function (ds, ev) {
    var a = A.state.sub.inspChecked = A.state.sub.inspChecked || [];
    var i = a.indexOf(ds.id), on = ev && ev.target && ev.target.checked;
    if (on && i < 0) a.push(ds.id); else if (!on && i >= 0) a.splice(i, 1);
  });
  A.on('insp-edit', function (ds) {
    var t = D.tasks.filter(function (x) { return x.id === ds.id; })[0]; if (!t) return U.toast('任务不存在', 'warn');
    U.modal({ title: '编辑巡检任务', width: 'w-md',
      body: '<div class="xc-fm"><div class="xc-fi req"><label>任务名称</label><div class="ctl"><input class="xc-inp" id="ieName" value="' + H(t.name) + '"></div></div>' +
        '<div class="xc-fi"><label>检查负责人</label><div class="ctl"><input class="xc-inp" id="ieOwner" value="' + H(t.owner) + '"></div></div>' +
        '<div class="xc-fi"><label>开始时间</label><div class="ctl"><input type="date" class="xc-inp" id="ieStart" value="' + H(t.start) + '"></div></div>' +
        '<div class="xc-fi"><label>结束时间</label><div class="ctl"><input type="date" class="xc-inp" id="ieEnd" value="' + H(t.end) + '"></div></div>' +
        '<div class="xc-fi"><label>任务状态</label><div class="ctl"><select class="xc-sel" id="ieStatus">' + ['未开始', '进行中', '已完成'].map(function (x) { return '<option' + (x === t.status ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div></div></div>',
      footer: '<span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="ie-ok">保存</button>' });
    A.set('ie-ok', function () {
      var n = $('#ieName') ? $('#ieName').value : '';
      if (!n) return U.toast('请填写任务名称', 'warn');
      t.name = n; t.owner = $('#ieOwner') ? $('#ieOwner').value : t.owner;
      t.start = $('#ieStart') ? $('#ieStart').value : t.start; t.end = $('#ieEnd') ? $('#ieEnd').value : t.end;
      t.status = $('#ieStatus') ? $('#ieStatus').value : t.status;
      U.close(); U.toast('已保存巡检任务修改'); A.refresh();
    });
  });
  A.on('insp-export', function (ds) {
    if (ds.type === 'report') {
      U.modal({ title: '季度 / 月度 / 年度报告导出', width: 'w-sm',
        body: '<div class="xc-fm"><div class="xc-fi"><label>报告周期</label><div class="ctl"><select class="xc-sel" id="ixCycle">' + ['月度报告', '季度报告', '年度报告'].map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select></div></div>' +
          '<div class="xc-fi"><label>统计区间</label><div class="ctl"><input class="xc-inp" id="ixRange" value="2026 年度"></div></div></div>',
        footer: '<span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="ix-ok">导出</button>' });
      A.set('ix-ok', function () { U.close(); U.toast('已导出「' + ($('#ixRange') ? $('#ixRange').value : '2026 年度') + '」周期报告，已写入下载记录'); F.addDownload('周期报告导出', 1, '报告文件'); });
      return;
    }
    U.toast('已导出全部巡检任务，结果写入下载记录'); F.addDownload('导出全部', D.tasks.length, '任务清单');
  });
  A.on('insp-batchdl', function () {
    var a = A.state.sub.inspChecked || [];
    if (!a.length) return U.toast('请先勾选要下载报告的任务', 'warn');
    var list = a.map(function (id) { return D.tasks.filter(function (t) { return t.id === id; })[0]; }).filter(Boolean);
    U.modal({ title: '批量下载', width: 'w-md',
      body: '<div class="xc-form-sec">已选任务 <span class="xc-tag blue">' + list.length + ' 个</span></div>' +
        '<div class="xc-tbl-wrap" style="max-height:220px"><table class="xc-tbl"><thead><tr><th>任务名称</th><th>检查负责人</th><th>状态</th></tr></thead><tbody>' +
        list.map(function (t) { return '<tr><td>' + H(t.name) + '</td><td>' + H(t.owner) + '</td><td>' + U.tag(t.status, t.status === '已完成' ? 'green' : 'blue') + '</td></tr>'; }).join('') + '</tbody></table></div>',
      footer: '<span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="ibd-ok">下载 ' + list.length + ' 份报告</button>' });
    A.set('ibd-ok', function () { U.close(); A.state.sub.inspChecked = []; U.toast('已生成 ' + list.length + ' 份报告，批次写入下载记录'); F.addDownload('批量下载', list.length, '巡检报告'); A.refresh(); });
  });
  F.addDownload = function (kind, n, unit) {
    D.downloadBatches = D.downloadBatches || [];
    D.downloadBatches.unshift({ id: 'DL' + Date.now().toString().slice(-6), time: D.TODAY + ' 14:30', kind: kind, count: n, unit: unit || '文件', operator: D.users[0], result: '成功' });
  };
  A.on('insp-download-log', function () {
    var all = D.downloadBatches || [];
    U.drawer({ title: '下载记录', width: 'w-lg',
      body: '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr>' +
        ['批次号', '下载时间', '类型', '数量', '操作人', '结果'].map(function (x) { return '<th>' + x + '</th>'; }).join('') +
        '</tr></thead><tbody>' + (all.length ? all.map(function (x) {
          return '<tr><td>' + H(x.id) + '</td><td>' + H(x.time) + '</td><td>' + H(x.kind) + '</td><td>' + x.count + ' ' + H(x.unit) + '</td><td>' + H(x.operator) + '</td><td>' + U.tag(x.result, 'green') + '</td></tr>';
        }).join('') : '<tr><td colspan="6">' + U.empty('暂无下载记录，批量下载或导出后自动生成') + '</td></tr>') + '</tbody></table></div>',
      footer: '<button class="xc-btn" data-act="drawer-close">关闭</button>' });
  });

  /* ======================================================================
     v4.8 一 · AI 巡检助手：把 AI 明确落在巡检的 6 个环节
     ====================================================================== */
  var AI_LINKS = [
    { k: 'focus', n: 'AI 检查项重点关注', stage: '巡检准备', tag: '巡检-06 / 图 3-10',
      use: '按设备主键关联设备运行诊断报告，只把当前设备相关异常项带成重点关注与参考值', btn: '运行重点关注' },
    { k: 'voice', n: 'AI 语音录入拆解', stage: '现场记录', tag: 'AI-04',
      use: '现场口述自动拆成安装位置 / 检查项 / 检查结果 / 情况说明，确认后回填', btn: '运行语音拆解' },
    { k: 'photo', n: 'AI 现场照片识别', stage: '现场记录', tag: 'AI-图像识别',
      use: '识别铭牌、压力表读数与指示灯状态，辅助判定检查结果，不代替现场确认', btn: '运行照片识别' },
    { k: 'judge', n: 'AI 异常研判与归类', stage: '异常处置', tag: 'AI-智能研判',
      use: '汇总检查结果、诊断异常项与近 90 天维修记录，建议转隐患 / 工单 / 维修', btn: '运行异常研判' },
    { k: 'draft', n: 'AI 情况说明生成', stage: '转单前', tag: 'AI-07',
      use: '生成更换 / 维修情况说明草稿，人工确认后才写入记录', btn: '生成说明草稿' },
    { k: 'report', n: 'AI 报告与趋势总结', stage: '任务完成', tag: 'AI-08',
      use: '生成巡检结论与健康评分趋势建议，不改评分值、不改台账数据', btn: '生成总结' }
  ];
  function aiLink(k) { return AI_LINKS.filter(function (x) { return x.k === k; })[0] || AI_LINKS[0]; }
  function aiRuns() { return A.state.sub.aiRuns = A.state.sub.aiRuns || {}; }

  F.aiAssist = function () {
    var runs = aiRuns(), stages = [];
    AI_LINKS.forEach(function (x) { if (stages.indexOf(x.stage) < 0) stages.push(x.stage); });
    var b = '<div class="xc-v48-aiwrap"><div class="xc-v48-aihd"><div><b>AI 巡检助手</b>' +
      '<span>AI 可应用在以下 6 个环节，点「运行」查看该环节能看到什么</span></div>' +
      '<span class="xc-tag blue">已运行 ' + Object.keys(runs).length + ' / ' + AI_LINKS.length + '</span></div>' +
      stages.map(function (g) {
        return '<div class="xc-v48-aistage"><div class="g">' + H(g) + '</div><div class="lst">' +
          AI_LINKS.filter(function (x) { return x.stage === g; }).map(function (x) {
            var on = !!runs[x.k];
            return '<div class="xc-v48-aicard' + (on ? ' on' : '') + '"><div class="r1"><span class="n">' + H(x.n) + '</span>' +
              (on ? '<span class="xc-tag green">已运行</span>' : '<i class="xc-ai-flag">AI</i>') + '</div>' +
              '<div class="u">' + H(x.use) + '</div><div class="r2"><span class="t">' + H(x.tag) + '</span><span class="sp"></span>' +
              (on ? '<button class="xc-btn sm" data-act="ai-run" data-k="' + x.k + '">重新运行</button><button class="xc-btn pri sm" data-act="ai-view" data-k="' + x.k + '">查看结果</button>'
                : '<button class="xc-btn pri sm" data-act="ai-run" data-k="' + x.k + '">' + H(x.btn) + '</button>') + '</div></div>';
          }).join('') + '</div></div>';
      }).join('') +
      '<div class="xc-v48-aifoot">AI 只生成重点关注、建议与草稿；现场确认、人工确认与「确认派发」后才形成检查结果、隐患、工单或维修记录。</div></div>';
    U.drawer({ title: 'AI 巡检助手 · 可应用环节', width: 'w-lg', body: b,
      footer: '<button class="xc-btn" data-act="drawer-close">关闭</button><span class="sp"></span><button class="xc-btn pri" data-act="ai-judge-task">按异常生成转单建议</button>' });
  };

  function aiResultHtml(k) {
    var s = A.state.sub, done = s.aiFocusConfirmed = s.aiFocusConfirmed || [];
    var tag = function (t) { return '<i class="xc-ai-flag" title="AI 生成">' + t + '</i>'; };
    if (k === 'focus') {
      var rows = [
        ['点型感烟探测器', '报警功能异常（近 30 天误报 3 次）', '误报 ≤ 1 次 / 30 天', '检查消防水泵的工作状态'],
        ['湿式报警阀', '供水压力低于参考区间', '0.35 ~ 0.55 MPa', '测试消防泵供水时的流量和压力'],
        ['消防水泵控制柜', '主 / 备泵切换记录缺失', '每月 1 次', '测试手动/自动启泵功能和主、备泵切换功能']
      ];
      return '<div class="xc-v48-ainote">按设备主键关联现有设备运行诊断报告，仅把当前设备相关异常项作为重点关注与参考值；现场确认后才形成检查结果。</div>' +
        '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th>设备</th><th>重点关注项</th><th>参考值</th><th>建议检查项</th><th>现场确认</th></tr></thead><tbody>' +
        rows.map(function (x, i) {
          return '<tr><td>' + H(x[0]) + '</td><td>' + H(x[1]) + '</td><td>' + H(x[2]) + '</td><td>' + H(x[3]) + '</td><td class="ops">' +
            (done.indexOf(i) >= 0 ? '<span class="xc-tag green">已确认</span>' : '<a data-act="ai-focus-confirm" data-i="' + i + '">确认</a>') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    if (k === 'voice') {
      var vs = [['安装位置', '中鼎大厦C座 1层大堂东侧'], ['检查项', '测试消防泵供水时的流量和压力'],
        ['检查结果', '异常（压力表读数偏低）'], ['情况说明', '阀门有轻微渗漏，建议安排维修复核']];
      return '<div class="xc-v48-ainote">现场口述原文，' + tag('AI') + ' 自动拆解为可回填字段，确认后才写入检查记录。</div>' +
        '<div class="xc-v48-voice">「一层大堂东侧湿式报警阀压力表读数偏低，阀门有轻微渗漏，需要安排维修」</div>' +
        '<div class="xc-v48-kvlist">' + vs.map(function (x) {
          return '<div class="it"><span class="k">' + H(x[0]) + '</span>' + tag('AI') + '<span class="v">' + H(x[1]) + '</span></div>';
        }).join('') + '</div>' +
        (s.aiVoiceFilled ? '<div class="xc-tip"><span class="i">✓</span><span>已回填到该设备检查记录，需在现场复核后生效。</span></div>'
          : '<div class="xc-v48-aiact"><button class="xc-btn pri sm" data-act="ai-voice-ok">确认回填 4 项</button></div>');
    }
    if (k === 'photo') {
      var ps = [['铭牌照片.jpg', '设备名称 / 编码', '湿式报警阀 / XF-20260018', '96%'],
        ['压力表照片.jpg', '压力表读数', '0.28 MPa（低于参考区间）', '91%'],
        ['控制柜照片.jpg', '指示灯状态', '备用电源指示灯异常', '87%']];
      var take = s.aiPhotoTakes = s.aiPhotoTakes || [];
      return '<div class="xc-v48-ainote">' + tag('AI') + ' 识别现场照片得到参考值，采纳后仅作为检查结果辅助依据，不自动判定异常。</div>' +
        '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th>照片</th><th>识别项</th><th>识别结果</th><th>置信度</th><th>操作</th></tr></thead><tbody>' +
        ps.map(function (x, i) {
          return '<tr><td>' + H(x[0]) + '</td><td>' + H(x[1]) + '</td><td>' + H(x[2]) + '</td><td>' + H(x[3]) + '</td><td class="ops">' +
            (take.indexOf(i) >= 0 ? '<span class="xc-tag green">已采纳</span>' : '<a data-act="ai-photo-take" data-i="' + i + '">采纳</a>') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    if (k === 'judge') {
      var t = curTask48(), sg = D.aiSuggestions.filter(function (x) { return x.taskId === t.id && x.status !== '已撤销'; });
      return '<div class="xc-v48-ainote">' + tag('AI') + ' 依据检查结果异常、诊断报告异常项与近 90 天维修记录生成归类建议，须人工确认后才生成隐患 / 工单 / 维修。</div>' +
        (sg.length ? '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th>设备</th><th>异常摘要</th><th>建议去向</th><th>优先级</th><th>置信度</th><th>状态</th></tr></thead><tbody>' +
          sg.map(function (x) { return '<tr><td>' + H(x.deviceName) + '</td><td>' + H(x.summary) + '</td><td>' + U.tag(x.kind, x.kind === '维修' ? 'red' : x.kind === '工单' ? 'blue' : 'orange') + '</td><td>' + H(x.level) + '</td><td>' + H(x.conf) + '</td><td>' + U.tag(x.status, x.status === '已生成' ? 'green' : 'orange') + '</td></tr>'; }).join('') +
          '</tbody></table></div>' : U.empty('当前任务暂无异常设备，先完成现场检查')) +
        '<div class="xc-v48-aiact"><button class="xc-btn pri sm" data-act="ai-to-close">去异常闭环确认</button></div>';
    }
    if (k === 'draft') {
      return '<div class="xc-v48-ainote">' + tag('AI') + ' 生成情况说明草稿（AI-07），人工确认后才写入维修 / 更换记录，不自动落库。</div>' +
        '<div class="xc-v48-draft"><label>情况说明草稿</label>' +
        '<textarea class="xc-inp" data-input="ai-draft-txt" rows="4">' + H(s.aiDraftTxt || '经 ' + D.TODAY + ' 现场巡检发现，该设备供水压力低于参考区间且阀门存在轻微渗漏，初步判断密封件老化；建议 3 日内安排维修复核，并在维修记录中回填处理结果。') + '</textarea></div>' +
        (s.aiDraftWritten ? '<div class="xc-tip"><span class="i">✓</span><span>草稿已确认写入情况说明，可在现场记录中查看。</span></div>'
          : '<div class="xc-v48-aiact"><button class="xc-btn pri sm" data-act="ai-draft-write">确认写入情况说明</button></div>');
    }
    return '<div class="xc-v48-ainote">' + tag('AI') + ' 只生成总结与建议，不改设备健康评分值、不改设备台账数据。</div>' +
      '<div class="xc-v48-report"><div class="tt">巡检结论</div><div class="cc">本任务共检查 ' + (curTask48().deviceIds || []).length + ' 台设备，异常项集中于消防给水系统供水压力与报警设备误报，建议纳入本周期重点跟踪。</div>' +
      '<div class="tt">健康评分趋势建议</div><div class="cc">' +
      ['近 3 个周期异常项由 1 项升至 3 项，建议缩短该区域巡检周期至月检。', '近 90 天同类设备维修 2 次，建议同步排查同批次密封件。', '诊断报告异常项与本次检查结果吻合度较高，可优先复核重点关注项。'].map(function (x) { return '<div class="li">' + H(x) + '</div>'; }).join('') +
      '</div></div>';
  }
  function aiResultDrawer(k) {
    var x = aiLink(k);
    U.drawer({ title: 'AI 运行结果 · ' + x.n, width: 'w-lg',
      body: '<div class="xc-v48-aiwrap"><div class="xc-v48-aihd"><div><b>' + H(x.n) + '</b><span>' + H(x.stage) + ' · ' + H(x.tag) + '</span></div><i class="xc-ai-flag">AI</i></div>' +
        aiResultHtml(k) + '</div>',
      footer: '<button class="xc-btn pri" data-act="ai-back">‹ 返回应用点</button><span class="sp"></span><button class="xc-btn" data-act="drawer-close">关闭</button>' });
  }
  A.on('ai-assist', function () { F.aiAssist(); });
  A.on('ai-back', function () { F.aiAssist(); });
  A.on('ai-view', function (ds) { aiResultDrawer((ds && ds.k) || 'focus'); });
  A.on('ai-run', function (ds) {
    var k = (ds && ds.k) || 'focus';
    aiRuns()[k] = { time: D.TODAY + ' 14:30' };
    if (k === 'judge') genSuggestions();
    aiResultDrawer(k);
    U.toast('已运行「' + aiLink(k).n + '」');
  });
  A.on('ai-focus-confirm', function (ds) {
    var s = A.state.sub; s.aiFocusConfirmed = s.aiFocusConfirmed || [];
    var i = Number(ds && ds.i) || 0;
    if (s.aiFocusConfirmed.indexOf(i) < 0) s.aiFocusConfirmed.push(i);
    U.toast('现场已确认第 ' + (i + 1) + ' 项重点关注，确认后才形成检查结果'); aiResultDrawer('focus');
  });
  A.on('ai-voice-ok', function () { A.state.sub.aiVoiceFilled = true; aiResultDrawer('voice'); U.toast('语音拆解 4 项已回填检查记录'); });
  A.on('ai-photo-take', function (ds) {
    var s = A.state.sub; s.aiPhotoTakes = s.aiPhotoTakes || [];
    var i = Number(ds && ds.i) || 0; if (s.aiPhotoTakes.indexOf(i) < 0) s.aiPhotoTakes.push(i);
    aiResultDrawer('photo'); U.toast('已采纳该识别结果，作为检查结果辅助依据');
  });
  A.on('ai-draft-txt', function (ds, ev) { A.state.sub.aiDraftTxt = ev && ev.target ? ev.target.value : ''; });
  A.on('ai-draft-write', function () { A.state.sub.aiDraftWritten = true; aiResultDrawer('draft'); U.toast('情况说明已确认写入，草稿不自动落库'); });

  /* ======================================================================
     v4.8 二 · 巡检异常自动转隐患 / 工单 / 维修
     PRD 边界：建议工单落到待办，经管理人员「确认派发」后才生成工单
     ====================================================================== */
  var DEPTS48 = ['工程部 / 机电一组', '安全管理部 / 巡查组', '维保部 / 维保一组'];
  var JUDGE_SEED = [
    { summary: '压力表读数偏低且阀门存在渗漏，需复核供水压力', kind: '维修', level: '高', conf: '92%' },
    { summary: '探测器近 30 天多次误报，存在报警功能异常', kind: '工单', level: '中', conf: '86%' },
    { summary: '设备标识缺失、周边环境堆放杂物', kind: '隐患', level: '中', conf: '81%' },
    { summary: '控制柜指示灯状态异常，需排查供电电源', kind: '工单', level: '高', conf: '89%' }
  ];
  function curTask48() {
    var td = A.state.sub.taskDetail || A.state.sub.taskRecord || {};
    return D.tasks.filter(function (x) { return x.id === td.taskId; })[0] || D.tasks[0];
  }
  function abnDevices(t) {
    return (t.deviceIds || []).map(D.byId).filter(function (d) {
      return d && D.records.some(function (r) { return r.taskId === t.id && r.deviceId === d.id && r.result === '异常'; });
    });
  }
  function suggById(id) { return D.aiSuggestions.filter(function (x) { return x.id === id; })[0]; }
  function genSuggestions(onlyId) {
    var t = curTask48(), list = abnDevices(t), made = 0;
    if (onlyId) list = list.filter(function (d) { return d.id === onlyId; });
    list.forEach(function (d, i) {
      if (D.aiSuggestions.some(function (x) { return x.taskId === t.id && x.deviceId === d.id && x.status !== '已撤销'; })) return;
      var sd = JUDGE_SEED[D.aiSuggestions.length % JUDGE_SEED.length];
      D.aiSuggestions.push({
        id: 'AS' + (1001 + D.aiSuggestions.length), taskId: t.id, deviceId: d.id, deviceName: d.name, code: d.code,
        summary: sd.summary, kind: sd.kind, level: sd.level, dept: DEPTS48[i % DEPTS48.length],
        due: D.shift(sd.level === '高' ? 3 : 7), conf: sd.conf, status: '待确认',
        basis: '检查结果异常 + 设备运行诊断报告异常项 + 近 90 天维修记录',
        draft: '经 ' + D.TODAY + ' 巡检发现，' + d.name + '（' + d.code + '）' + sd.summary + '，建议安排' + sd.kind + '处理。'
      });
      made++;
    });
    return made;
  }
  function closeView(t) {
    var s = A.state.sub;
    var sg = D.aiSuggestions.filter(function (x) { return x.taskId === t.id && x.status !== '已撤销'; });
    var tr = D.inspTransfers.filter(function (x) { return x.taskId === t.id; });
    var cnt = { '隐患': 0, '工单': 0, '维修': 0 };
    tr.forEach(function (x) { if (cnt[x.kind] !== undefined) cnt[x.kind]++; });
    var wait = sg.filter(function (x) { return x.status === '待确认'; }).length;
    var disp = D.workOrders.filter(function (x) { return x.taskId === t.id && x.status === '待派发'; }).length;
    var b = '<div class="xc-v48-close">' +
      '<div class="xc-v48-sum">' + [
        ['异常设备', abnDevices(t).length + ' 台'], ['AI 建议单', sg.length + ' 条'], ['待确认', wait + ' 条'],
        ['已转隐患', cnt['隐患'] + ' 条'], ['待派发工单', disp + ' 条'], ['已转维修', cnt['维修'] + ' 条']
      ].map(function (x) { return '<div class="it"><span class="n">' + H(x[1]) + '</span><span class="k">' + H(x[0]) + '</span></div>'; }).join('') + '</div>' +
      '<div class="xc-toolbar"><b>异常闭环</b><span class="sp"></span>' +
      '<button class="xc-btn sm" data-act="ai-judge-task">AI 批量研判</button>' +
      '<button class="xc-btn pri sm" data-act="ai-to-close">生成建议单</button></div>' +
      '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr>' +
      ['设备名称', 'AI 异常摘要', '建议去向', '优先级', '责任部门', '处理期限', '状态', '操作'].map(function (x) { return '<th>' + x + '</th>'; }).join('') +
      '</tr></thead><tbody>' +
      (sg.length ? sg.map(function (x) {
        var wo = D.workOrders.filter(function (y) { return y.suggId === x.id; })[0];
        return '<tr><td>' + H(x.deviceName) + '</td><td>' + H(x.summary) + '</td><td>' + U.tag(x.kind, x.kind === '维修' ? 'red' : x.kind === '工单' ? 'blue' : 'orange') + '</td>' +
          '<td>' + U.tag(x.level, x.level === '高' ? 'red' : 'orange') + '</td><td>' + H(x.dept) + '</td><td>' + H(x.due) + '</td>' +
          '<td>' + U.tag(x.status, x.status === '已生成' ? 'green' : 'orange') + '</td><td class="ops">' +
          (x.status === '待确认' ? '<a data-act="sugg-open" data-id="' + x.id + '">确认生成</a><a data-act="sugg-cancel" data-id="' + x.id + '">撤销</a>'
            : (x.kind === '工单' && wo && wo.status === '待派发' ? '<a data-act="order-dispatch" data-id="' + x.id + '">确认派发</a>' : '')) +
          '<a data-act="transfer-view" data-id="' + x.id + '">查看</a></td></tr>';
      }).join('') : '<tr><td colspan="8">' + U.empty('当前任务暂无转单建议', '<button class="xc-btn sm" data-act="ai-judge-task">AI 批量研判</button>') + '</td></tr>') +
      '</tbody></table></div>';
    if (tr.length) {
      b += '<div class="xc-sec-title">转单留痕 <span class="sub">巡检异常自动转单记录</span></div>' +
        '<div class="xc-tbl-wrap"><table class="xc-mini-tbl"><thead><tr>' +
        ['单号', '设备', '去向', '状态', '责任部门', '来源', '生成时间'].map(function (x) { return '<th>' + x + '</th>'; }).join('') +
        '</tr></thead><tbody>' + tr.map(function (x) {
          return '<tr><td>' + H(x.bizId) + '</td><td>' + H(x.deviceName) + '</td><td>' + H(x.kind) + '</td><td>' + U.tag(x.status, x.status === '已派发' ? 'green' : 'blue') + '</td><td>' + H(x.dept) + '</td><td>' + H(x.from) + '</td><td>' + H(x.time) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    return b + '</div>';
  }
  A.on('ai-judge-task', function () {
    var n = genSuggestions();
    U.closeDrawer();
    A.state.sub.inspDetailTab = 'close';
    A.state.sub.taskDetail = A.state.sub.taskDetail || { taskId: curTask48().id };
    A.refresh();
    U.toast(n ? 'AI 已研判并生成 ' + n + ' 条转单建议，等待人工确认' : '异常设备已全部研判，无新增建议');
  });
  A.on('ai-to-close', function (ds) {
    if (ds && ds.tid) A.state.sub.taskDetail = { taskId: ds.tid };
    genSuggestions(); U.closeDrawer();
    A.state.sub.inspDetailTab = 'close';
    A.state.sub.taskDetail = A.state.sub.taskDetail || { taskId: curTask48().id };
    A.refresh(); U.toast('已切到异常闭环，可逐条确认生成');
  });
  A.on('ai-to-sugg', function () { genSuggestions(); A.refresh(); U.toast('已生成建议单，请逐条确认'); });
  A.on('sugg-cancel', function (ds) {
    var x = suggById(ds && ds.id); if (!x) return U.toast('建议单不存在', 'warn');
    x.status = '已撤销'; A.refresh(); U.toast('已撤销该转单建议，不生成任何单据');
  });
  function suggEditForm(e) {
    return '<div class="xc-v48-suggfm">' +
      '<div class="xc-fi"><label>建议转</label><div class="ctl">' + ['隐患', '工单', '维修'].map(function (x) {
        return '<label class="xc-radio"><input type="radio" name="sgKind" data-change="sugg-edit" data-k="kind" data-v="' + x + '"' + (e.kind === x ? ' checked' : '') + '>' + x + '</label>';
      }).join('') + '</div></div>' +
      '<div class="xc-fi"><label>优先级</label><div class="ctl"><select class="xc-sel" data-change="sugg-edit" data-k="level">' + ['高', '中', '低'].map(function (x) { return '<option' + (e.level === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="xc-fi"><label>责任部门</label><div class="ctl"><select class="xc-sel" data-change="sugg-edit" data-k="dept">' + DEPTS48.map(function (x) { return '<option' + (e.dept === x ? ' selected' : '') + '>' + H(x) + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="xc-fi"><label>处理期限</label><div class="ctl"><input type="date" class="xc-inp" data-input="sugg-edit" data-k="due" value="' + H(e.due) + '"></div></div>' +
      '<div class="xc-fi"><label>情况说明</label><div class="ctl"><textarea class="xc-inp" rows="3" data-input="sugg-edit" data-k="note">' + H(e.note || '') + '</textarea></div></div>' +
      '</div>';
  }
  function openSuggModal(id) {
    var x = suggById(id); if (!x) return U.toast('建议单不存在', 'warn');
    var e = A.state.sub.suggEdit = { id: x.id, kind: x.kind, level: x.level, dept: x.dept, due: x.due, note: x.draft };
    U.modal({ title: '确认生成 · ' + x.deviceName, width: 'w-md',
      render: function () {
        return { body: '<div class="xc-v48-aijudge"><div class="hd"><i class="xc-ai-flag">AI</i> AI 异常研判 <span class="sp"></span><span class="xc-tag blue">置信度 ' + H(x.conf) + '</span></div>' +
            '<div class="ln"><b>异常摘要</b>' + H(x.summary) + '</div><div class="ln"><b>研判依据</b>' + H(x.basis) + '</div></div>' +
            '<div class="xc-form-sec">确认转单信息 <span class="xc-muted" style="font-weight:400">可修改后再生成</span></div>' + suggEditForm(e) +
            '<div class="xc-v48-aifoot">' + (e.kind === '工单' ? '建议工单先落到待办，管理人员「确认派发」后才生成工单。' : '人工确认后立即生成' + e.kind + '记录并留痕。') + '</div>',
          footer: '<span class="info">AI 只给建议，人工确认才落库</span><span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="sugg-ok">确认生成' + H(e.kind) + '</button>' };
      }
    });
  }
  A.on('sugg-open', function (ds) { openSuggModal(ds && ds.id); });
  A.on('sugg-edit', function (ds, ev) {
    var e = A.state.sub.suggEdit; if (!e) return;
    var v = ds && ds.v !== undefined ? ds.v : (ev && ev.target ? ev.target.value : '');
    e[ds.k] = v;
    if (ds.k === 'kind' || ds.k === 'level' || ds.k === 'dept') U.modalRefresh();
  });
  A.on('sugg-ok', function () {
    var e = A.state.sub.suggEdit, x = e ? suggById(e.id) : null;
    if (!x) return U.toast('建议单不存在', 'warn');
    if (x.status === '已生成') return U.toast('该建议单已生成，请勿重复操作', 'warn');
    x.kind = e.kind; x.level = e.level; x.dept = e.dept; x.due = e.due; x.draft = e.note; x.status = '已生成';
    var no = 'TR' + (2001 + D.inspTransfers.length);
    var rec = { id: no, suggId: x.id, taskId: x.taskId, deviceId: x.deviceId, deviceName: x.deviceName,
      kind: x.kind, level: x.level, dept: x.dept, due: x.due, time: D.TODAY + ' 14:30', from: '设备巡检自动转', bizId: '', status: '', note: e.note };
    if (x.kind === '隐患') {
      var hz = { id: 'HZ' + (3001 + D.hazards.length), suggId: x.id, taskId: x.taskId, deviceId: x.deviceId, deviceName: x.deviceName,
        desc: x.summary, level: x.level, dept: x.dept, due: x.due, status: '待整改', from: '设备巡检自动转', time: rec.time };
      D.hazards.unshift(hz); rec.bizId = hz.id; rec.status = '待整改';
    } else if (x.kind === '工单') {
      var wo = { id: 'WO' + (4001 + D.workOrders.length), suggId: x.id, taskId: x.taskId, deviceId: x.deviceId, deviceName: x.deviceName,
        desc: x.summary, level: x.level, dept: x.dept, due: x.due, status: '待派发', from: '设备巡检自动转（待办）', time: rec.time, dispatchBy: '', dispatchTime: '' };
      D.workOrders.unshift(wo); rec.bizId = wo.id; rec.status = '待派发';
    } else {
      var mr = { id: 'MRX' + D.repairs.length, suggId: x.id, deviceId: x.deviceId, reportTime: rec.time, person: D.users[0],
        desc: x.summary, result: '处理中', link: '巡检 ' + x.taskId, source: '巡检自动转维修' };
      D.repairs.unshift(mr); rec.bizId = mr.id; rec.status = '处理中';
    }
    D.inspTransfers.unshift(rec);
    U.close(); A.refresh();
    U.toast(x.kind === '工单' ? '建议工单已落到待办（' + rec.bizId + '），需管理人员确认派发' : '已生成' + x.kind + '记录 ' + rec.bizId + '，并写入转单留痕');
  });
  A.on('order-dispatch', function (ds) {
    var x = suggById(ds && ds.id); if (!x) return U.toast('建议单不存在', 'warn');
    var wo = D.workOrders.filter(function (y) { return y.suggId === x.id; })[0];
    if (!wo || wo.status !== '待派发') return U.toast('该工单不处于待派发状态', 'warn');
    wo.status = '已派发'; wo.dispatchBy = D.users[0]; wo.dispatchTime = D.TODAY + ' 14:35';
    D.inspTransfers.forEach(function (y) { if (y.suggId === x.id) y.status = '已派发'; });
    A.refresh(); U.toast('管理人员已确认派发：' + wo.id + ' → ' + wo.dept);
  });
  function transferRow(x) {
    return [['转单单号', x.bizId], ['设备名称', x.deviceName], ['转单去向', x.kind], ['当前状态', x.status],
      ['优先级', x.level], ['责任部门', x.dept], ['处理期限', x.due], ['来源', x.from], ['生成时间', x.time]]
      .map(function (y) { return '<div><span class="k">' + y[0] + '</span><span class="v">' + H(y[1]) + '</span></div>'; }).join('');
  }
  A.on('transfer-view', function (ds) {
    var x = suggById(ds && ds.id); if (!x) return U.toast('建议单不存在', 'warn');
    var tr = D.inspTransfers.filter(function (y) { return y.suggId === x.id; })[0];
    U.drawer({ title: '转单详情 · ' + x.deviceName, width: 'w-md',
      body: '<div class="xc-v48-aijudge"><div class="hd"><i class="xc-ai-flag">AI</i> AI 异常摘要</div><div class="ln">' + H(x.summary) + '</div><div class="ln"><b>研判依据</b>' + H(x.basis) + '</div></div>' +
        (tr ? '<div class="xc-sec-title">转单信息</div><div class="xc-v44-det-kv xc-v48-transferkv">' + transferRow(tr) + '</div>' +
          '<div class="xc-sec-title">情况说明</div><div class="xc-v48-note">' + H(tr.note) + '</div>' : '<div class="xc-tip"><span class="i">i</span><span>建议单仍待确认，尚未生成隐患 / 工单 / 维修记录。</span></div>'),
      footer: '<button class="xc-btn" data-act="drawer-close">关闭</button>' });
  });
  A.on('transfer-list', function () {
    var all = D.inspTransfers || [];
    U.drawer({ title: '异常闭环记录 · 巡检自动转单', width: 'w-lg',
      body: '<div class="xc-v48-sum xc-v48-sum4">' + [
        ['隐患', D.hazards.length + ' 条'], ['待办 / 已派发工单', D.workOrders.length + ' 条'],
        ['维修记录', D.repairs.filter(function (x) { return x.source === '巡检自动转维修'; }).length + ' 条'], ['转单留痕', all.length + ' 条']
      ].map(function (x) { return '<div class="it"><span class="n">' + H(x[1]) + '</span><span class="k">' + H(x[0]) + '</span></div>'; }).join('') + '</div>' +
        '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr>' +
        ['单号', '设备', '去向', '状态', '责任部门', '来源', '生成时间'].map(function (x) { return '<th>' + x + '</th>'; }).join('') +
        '</tr></thead><tbody>' + (all.length ? all.map(function (x) {
          return '<tr><td>' + H(x.bizId) + '</td><td>' + H(x.deviceName) + '</td><td>' + U.tag(x.kind, x.kind === '维修' ? 'red' : x.kind === '工单' ? 'blue' : 'orange') + '</td><td>' + U.tag(x.status, x.status === '已派发' ? 'green' : 'blue') + '</td><td>' + H(x.dept) + '</td><td>' + H(x.from) + '</td><td>' + H(x.time) + '</td></tr>';
        }).join('') : '<tr><td colspan="7">' + U.empty('暂无转单记录，先在任务详情做 AI 研判并确认生成') + '</td></tr>') + '</tbody></table></div>',
      footer: '<button class="xc-btn" data-act="drawer-close">关闭</button>' });
  });

  /* ======================================================================
     v4.8 三 · 检查详情抽屉重排：设备概要 + 三段页签 + 表格化检查项
     ====================================================================== */
  function detItemsPane(d, r, t) {
    return '<div class="xc-v48-panehd"><b>检查项明细</b><span class="sp"></span><span class="xc-muted">共 ' + CHECK_ITEMS.length + ' 项 · 点「标准」在行下展开检查标准</span></div>' +
      '<div class="xc-tbl-wrap"><table class="xc-tbl xc-v48-citbl"><thead><tr>' +
      '<th style="width:38px">序号</th><th>检查项</th><th style="width:76px">检查标准</th><th style="width:82px">检查结果</th><th>备注说明</th><th style="width:96px">检查附件</th>' +
      '</tr></thead><tbody>' + CHECK_ITEMS.map(function (it, i) {
        var bad = r && r.result === '异常' && i === 2;
        return '<tr class="' + (bad ? 'bad' : '') + '"><td>' + (i + 1) + '</td><td>' + H(it[0]) + '</td>' +
          '<td><button class="xc-btn sm" data-act="ci-fold" data-i="' + i + '">标准 ▾</button></td>' +
          '<td>' + U.tag(bad ? '异常' : (r ? r.result : '待检查'), bad ? 'red' : 'green') + '</td>' +
          '<td>' + H(bad ? '压力表读数偏低，阀门轻微渗漏' : (r ? r.note || '—' : '—')) + '</td>' +
          '<td>' + (r ? '<span class="xc-lk" data-act="toast" data-msg="在线预览检查附件">现场照片.jpg</span>' : '—') + '</td></tr>' +
          '<tr id="ci-std-' + i + '" style="display:none"><td></td><td colspan="5" class="xc-v48-std"><b>检查标准：</b>' + H(it[1]) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="xc-v48-detsum"><span>检查结果：' + H(r ? r.result : '未检查') + '</span><span>异常项：' + (r && r.result === '异常' ? 1 : 0) + ' 项</span>' +
      '<span>检查人：' + H(r ? r.checker : (t ? t.owner : '—')) + '</span><span>检查时间：' + H(r ? r.time : '—') + '</span></div>';
  }
  function detRecordPane(d, r, t) {
    return '<div class="xc-v48-panehd"><b>现场记录</b><span class="sp"></span><button class="xc-btn sm" data-act="ai-run" data-k="voice">AI 语音拆解</button>' +
      '<button class="xc-btn sm" data-act="ai-run" data-k="draft">AI 生成说明</button></div>' +
      '<div class="xc-v48-recgrid">' + [
        ['检查人', r ? r.checker : (t ? t.owner : '—')], ['检查时间', r ? r.time : '—'],
        ['检查状态', r ? r.checkStatus : '待检查'], ['检查方式', '扫码巡检'],
        ['记录类型', r ? r.type : '正式'], ['巡查位置', d.loc || '—']
      ].map(function (x) { return '<div class="it"><span class="k">' + H(x[0]) + '</span><span class="v">' + H(x[1]) + '</span></div>'; }).join('') + '</div>' +
      '<div class="xc-v48-panehd"><b>现场照片</b></div><div class="xc-v48-photos">' +
      ['铭牌照片.jpg', '压力表照片.jpg', '控制柜照片.jpg'].map(function (x) {
        return '<div class="ph"><div class="bx">▣</div><span>' + H(x) + '</span></div>';
      }).join('') + '</div>' +
      '<div class="xc-v48-voicebox"><i class="xc-ai-flag">AI</i><span>语音备注：一层大堂东侧湿式报警阀压力表读数偏低，阀门有轻微渗漏。（AI-04 可自动拆解并回填）</span>' +
      '<span class="sp"></span><button class="xc-btn sm" data-act="ai-run" data-k="voice">拆解回填</button></div>' +
      '<div class="xc-v48-draft"><label>情况说明</label><textarea class="xc-inp" rows="3" data-input="det-note">' +
      H(A.state.sub.aiDraftTxt || A.state.sub.detNote || (r ? r.note || '' : '')) + '</textarea>' +
      (A.state.sub.aiDraftWritten ? '<span class="xc-tag green">AI 草稿已确认写入</span>' : '') + '</div>';
  }
  function detAIPane(d, r, t) {
    var x = D.aiSuggestions.filter(function (y) { return y.taskId === (t ? t.id : '') && y.deviceId === d.id && y.status !== '已撤销'; })[0];
    var e = A.state.sub.detAI = A.state.sub.detAI || { kind: x ? x.kind : '维修', level: x ? x.level : '高', dept: x ? x.dept : DEPTS48[0], due: x ? x.due : D.shift(3) };
    var jd = A.state.sub.detJudge;
    return '<div class="xc-v48-aijudge"><div class="hd"><i class="xc-ai-flag">AI</i> AI 异常研判 <span class="sp"></span><span class="xc-tag blue">置信度 ' + H(x ? x.conf : '92%') + '</span></div>' +
      '<div class="ln"><b>异常摘要</b>' + H(x ? x.summary : '压力表读数偏低且阀门存在渗漏，需复核供水压力') + '</div>' +
      '<div class="ln"><b>研判依据</b>' + H(x ? x.basis : '检查结果异常 + 设备运行诊断报告异常项 + 近 90 天维修记录') + '</div>' +
      (jd && jd.id === d.id ? '<div class="ln"><b>本次研判</b>' + (jd.n ? '已生成 ' + jd.n + ' 条转单建议，等待人工确认' : '未见需转单异常，已列入重点关注，不生成单据') + '（' + H(jd.time) + '）</div>' : '') + '</div>' +
      '<div class="xc-form-sec">AI 建议转单去向 <span class="xc-muted" style="font-weight:400">可改，人工确认后才生成</span></div>' +
      '<div class="xc-v48-kind">' + ['隐患', '工单', '维修'].map(function (k) {
        return '<label class="it' + (e.kind === k ? ' on' : '') + '"><input type="radio" name="detKind" data-change="det-kind" data-v="' + k + '"' + (e.kind === k ? ' checked' : '') + '><span>' + k + '</span>' +
          '<em>' + (k === '隐患' ? '生成隐患整改记录' : k === '工单' ? '先落待办，确认派发后生效' : '生成维修记录') + '</em></label>';
      }).join('') + '</div>' +
      '<div class="xc-v48-suggfm"><div class="xc-fi"><label>优先级</label><div class="ctl"><select class="xc-sel" data-change="det-fld" data-k="level">' +
      ['高', '中', '低'].map(function (k) { return '<option' + (e.level === k ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="xc-fi"><label>责任部门</label><div class="ctl"><select class="xc-sel" data-change="det-fld" data-k="dept">' +
      DEPTS48.map(function (k) { return '<option' + (e.dept === k ? ' selected' : '') + '>' + H(k) + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="xc-fi"><label>处理期限</label><div class="ctl"><input type="date" class="xc-inp" data-input="det-fld" data-k="due" value="' + H(e.due) + '"></div></div>' +
      '<div class="xc-fi"><label>情况说明草稿</label><div class="ctl"><textarea class="xc-inp" rows="3" data-input="det-draft">' + H(A.state.sub.detDraft || (x ? x.draft : '经现场巡检发现该设备存在异常，建议安排处理。')) + '</textarea></div></div></div>' +
      '<div class="xc-v48-aifoot">' + (e.kind === '工单' ? '建议工单落到待办，经管理人员「确认派发」后才生成工单；系统不自动派单。' : '人工确认后立即生成' + e.kind + '记录并写入转单留痕。') + '</div>';
  }
  function openDetDrawer(id, tid) {
    var d = D.byId(id); if (!d) return U.toast('设备不存在', 'warn');
    var s = A.state.sub; s.detDev = id; s.detTid = tid; if (!s.detTab) s.detTab = 'items';
    var r = D.records.filter(function (x) { return x.taskId === tid && x.deviceId === d.id; })[0];
    var t = D.tasks.filter(function (x) { return x.id === tid; })[0];
    var tab = s.detTab;
    var tabs = [['items', '检查项 (' + CHECK_ITEMS.length + ')'], ['record', '现场记录'], ['ai', 'AI 研判与转单']];
    var pane = tab === 'record' ? detRecordPane(d, r, t) : tab === 'ai' ? detAIPane(d, r, t) : detItemsPane(d, r, t);
    var b = '<div class="xc-v48-det"><div class="xc-v48-dethd">' +
      '<div class="l"><span class="nm">' + H(d.name) + '</span>' + U.tag(r ? r.result : '未检查', r && r.result === '异常' ? 'red' : 'green') +
      '<span class="cd">' + H(d.code) + '</span><span class="sp"></span><span class="xc-v48-focus" data-act="ai-run" data-k="focus"><i class="xc-ai-flag">AI</i> 重点关注</span></div>' +
      '<div class="kv">' + [['安装位置', d.loc || '—'], ['建筑楼层', d.building + '/' + d.floor], ['维保设备类型', d.mtype || '—'],
        ['巡检任务', t ? t.name : '—'], ['检查人', r ? r.checker : (t ? t.owner : '—')], ['检查时间', r ? r.time : '—']]
        .map(function (x) { return '<div><span class="k">' + H(x[0]) + '</span><span class="v">' + H(x[1]) + '</span></div>'; }).join('') + '</div></div>' +
      '<div class="xc-v48-detabs">' + tabs.map(function (x) {
        return '<span class="t ' + (tab === x[0] ? 'on' : '') + '" data-act="det-tab" data-v="' + x[0] + '">' + H(x[1]) + '</span>';
      }).join('') + '<span class="sp"></span></div>' +
      '<div class="xc-v48-pane">' + pane + '</div></div>';
    U.drawer({ title: d.name + ' · 检查详情', width: 'w-xl', body: b,
      footer: '<span class="xc-v48-detftinfo">设备巡检 → 任务详情 → 设备列表 → 检查详情</span>' +
        '<button class="xc-btn" data-act="det-prev">‹ 上一台</button><button class="xc-btn" data-act="det-next">下一台 ›</button>' +
        '<span class="sp"></span><button class="xc-btn" data-act="det-ai">AI 智能研判</button>' +
        '<button class="xc-btn pri" data-act="det-sugg">生成建议单</button>' });
  }
  A.on('det-tab', function (ds) { A.state.sub.detTab = (ds && ds.v) || 'items'; openDetDrawer(A.state.sub.detDev, A.state.sub.detTid); });
  A.on('det-kind', function (ds) { var e = A.state.sub.detAI = A.state.sub.detAI || {}; e.kind = ds && ds.v; openDetDrawer(A.state.sub.detDev, A.state.sub.detTid); });
  A.on('det-fld', function (ds, ev) { var e = A.state.sub.detAI = A.state.sub.detAI || {}; e[ds.k] = ev && ev.target ? ev.target.value : ''; });
  A.on('det-draft', function (ds, ev) { A.state.sub.detDraft = ev && ev.target ? ev.target.value : ''; });
  A.on('det-note', function (ds, ev) { A.state.sub.detNote = ev && ev.target ? ev.target.value : ''; });
  A.on('det-ai', function () {
    var id = A.state.sub.detDev;
    var n = genSuggestions(id);
    A.state.sub.detJudge = { id: id, time: D.TODAY + ' 14:30', n: n };
    A.state.sub.detTab = 'ai'; openDetDrawer(id, A.state.sub.detTid);
    U.toast(n ? 'AI 已完成异常研判，生成 ' + n + ' 条转单建议，可确认转单去向' : 'AI 研判完成：未见需转单异常，已列入重点关注');
  });
  A.on('det-sugg', function () {
    var id = A.state.sub.detDev, e = A.state.sub.detAI;
    genSuggestions(id);
    var x = D.aiSuggestions.filter(function (y) { return y.deviceId === id && y.status !== '已撤销'; })[0];
    if (!x) return U.toast('该设备暂无异常记录，无法生成转单建议', 'warn');
    if (e) { x.kind = e.kind || x.kind; x.level = e.level || x.level; x.dept = e.dept || x.dept; x.due = e.due || x.due; }
    if (A.state.sub.detDraft) x.draft = A.state.sub.detDraft;
    if (x.status === '已生成') return U.toast('该设备建议单已生成，可在异常闭环查看', 'warn');
    U.closeDrawer(); openSuggModal(x.id);
  });
  A.on('det-prev', function () { detStep(-1); });
  A.on('det-next', function () { detStep(1); });
  function detStep(step) {
    var s = A.state.sub, t = D.tasks.filter(function (x) { return x.id === s.detTid; })[0];
    var ids = t ? t.deviceIds : D.devices.map(function (d) { return d.id; });
    var i = ids.indexOf(s.detDev);
    var n = Math.max(0, Math.min(ids.length - 1, (i < 0 ? 0 : i) + step));
    if (n === i) return U.toast(step > 0 ? '已是最后一台' : '已是第一台');
    s.detTab = 'items'; openDetDrawer(ids[n], s.detTid);
  }

  U.notes.inspection = {
    page: ['v4.8 AI 融入巡检的 6 个环节：检查项重点关注（巡检-06）、语音录入拆解（AI-04）、现场照片识别、异常研判与归类、情况说明生成（AI-07）、报告与趋势总结（AI-08）；点「AI 巡检助手」可逐项运行查看结果。', 'v4.8 巡检异常自动转隐患 / 工单 / 维修：AI 生成转单建议 → 人工确认生成 → 写入隐患 / 待办工单 / 维修记录并留痕。建议工单先落待办，须经管理人员「确认派发」后才生成工单，系统不自动派单。', 'v4.8 AI 只生成重点关注、建议与草稿，不改设备健康评分值、不改设备台账数据；现场确认后才形成检查结果，人工确认后才落库。', 'v4.4 设备巡检模块一级导航只保留「任务列表 / 设备清单」，默认任务列表；巡检记录不再单独做列表页签，统一在任务详情页内查看。', 'F-10 任务列表点「详情」进入巡检任务详情页：任务基本信息 + 巡检记录筛选器 + 设备列表 / 异常列表 + 逐台详情，顶部「返回任务列表」逐级回退。', '任务列表右上角齿轮可设置表头：拖拽排序、勾选显隐、恢复默认、保存我的方案，与设备台账列设置同一口径。'],
    el: ['v4.8 任务详情页「异常闭环」页签展示 AI 建议单与转单留痕，含异常设备数、待确认、已转隐患、待派发工单、已转维修统计。', 'v4.8 检查详情抽屉改为设备概要 + 检查项 / 现场记录 / AI 研判与转单三段页签；检查项表格化，点「标准」在行下展开检查标准，底部可上一台 / 下一台连续查看。', 'v4.5 工具条：新增任务 / 分享任务 / 批量下载 / 导出（导出全部、季度月年度报告导出折叠在内）/ 下载记录；批量下载与导出均写入下载记录。', 'v4.5 「扫码开始检查」是执行入口（专属任务二维码，扫码进当前任务设备列表），「分享任务」是派发入口（扫码 / 微信 / 链接），两者不重复。', 'v4.4 筛选器按四列栅格等宽排布；齿轮在列表右上角。', 'v2.1 页面结构：中间项目建筑空间树（按区域 / 按部门）+ 右侧筛选器与任务列表；行操作列提供详情、提交、下载报告、预览报告。', '分享任务统一放在工具条，任务创建成功后也可一键分享；行内不再出现开启巡检 / 分享弹窗。', '巡检-02 参与人面板顶部显示「已选 N 人」，含搜索框、全选当前结果、清空与底部固定「确定」「取消」。', '巡检-05 列头「检查时间」可切换正序 / 倒序，默认始终倒序；导出保持当前排序与筛选结果并包含临时记录。', '选设备-01 同一台设备即使在多个组被勾中，任务设备清单里只出现一次，按台账主键去重。']
  };
})(window);
