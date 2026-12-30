/* ==========================================================================
   xc-parts.js — v4.2 零部件管理（独立功能页面）
   可搜索所属设备下拉 / 批量导入 / 模板AI转换 / 工具条统一左对齐
   ========================================================================== */
(function (w) {
  'use strict';
  var D = w.DB, A = w.APP, U = w.UI, $ = w.$, $$ = w.$$, H = w.h;
  function s() { return A.state.sub; }
  function reg(a, f) { A.set(a, f); }
  function devList(kw) {
    var k = String(kw || '').toLowerCase();
    return D.devices.filter(function (d) { return !k || (d.name + d.code).toLowerCase().indexOf(k) >= 0; }).slice(0, 40);
  }
  function devPopHtml() {
    var dev = D.byId(A.state.deviceId) || D.devices[0], kw = s().partsDevKw || '';
    var list = devList(kw);
    return '<input class="xc-inp" id="partsDevKw" data-input="parts-devkw" placeholder="搜索设备名称 / 编号" value="' + H(kw) + '">' +
      '<div class="lst">' + (list.length ? list.map(function (d) {
        return '<div class="it' + (d.id === (dev && dev.id) ? ' on' : '') + '" data-act="parts-devpick" data-id="' + d.id + '">' +
          '<span>' + H(d.name) + '</span><i>' + H(d.code) + '</i></div>';
      }).join('') : '<div class="none">未找到匹配设备</div>') + '</div>';
  }
  function render() {
    var dev = D.byId(A.state.deviceId) || D.devices[0];
    var open = !!s().partsDevOpen;
    var grp = s().partsGrp || '', kw = s().partsKw || '', pg = s().partsPage || 1, size = s().partsSize || 10;
    var gl = D.partGroupFlat.filter(function (g) { return g.leaf; });
    var all = D.parts.filter(function (p) {
      if (grp && p.groupId !== grp) return false;
      if (kw && (p.name + p.code + p.model + p.maker).indexOf(kw) < 0) return false;
      return true;
    });
    pg = Math.min(pg, Math.max(1, Math.ceil(all.length / size)));
    var rows = all.slice((pg - 1) * size, pg * size);
    var tree = '<div class="xc-tree" style="width:200px;max-height:520px"><div class="th">零部件分组 <span class="sp"></span><span class="xc-muted" style="font-weight:400">括号内为当前数量</span></div>' +
      '<div class="nd ' + (grp ? '' : 'on') + '" data-act="pt-grp" data-g="">全部零部件 <span class="cnt">' + D.parts.length + '</span></div>' +
      gl.map(function (g) { return '<div class="nd ' + (grp === g.id ? 'on' : '') + '" data-act="pt-grp" data-g="' + g.id + '" style="padding-left:18px">' + H(g.name) + ' (' + D.parts.filter(function (p) { return p.groupId === g.id; }).length + ')</div>'; }).join('') + '</div>';
    /* 所属设备：带搜索的下拉；「查看设备详情」紧贴设备字段；倒三角与按钮同高对齐 */
    var filter = '<div class="xc-insp-filter"><div class="f xc-v42-devf"><label>所属设备</label>' +
      '<div class="xc-v42-devsel">' +
      '<button class="xc-v42-devctl' + (open ? ' open' : '') + '" data-act="parts-devtoggle" title="点击搜索并选择设备"><span>' + H(dev ? dev.name : '—') + ' · ' + H(dev ? dev.code : '') + '</span><i>▾</i></button>' +
      '<div class="xc-v42-devpop' + (open ? ' open' : '') + '">' + devPopHtml() + '</div></div>' +
      '<button class="xc-btn sm" data-act="parts-to-detail" data-id="' + H(dev ? dev.id : '') + '">查看设备详情 ›</button></div>' +
      '<div class="f"><label>关键字</label><input class="xc-inp" style="width:180px" data-input="parts-kw" placeholder="名称 / 编号 / 型号 / 厂商" value="' + H(kw) + '"></div>' +
      '<span class="sp"></span><button class="xc-btn sm" data-act="parts-query">查询</button><button class="xc-btn sm" data-act="parts-reset">重置</button></div>';
    var ops = '<div class="xc-insp-ops"><button class="xc-btn pri sm" data-act="part-add">＋ 新增零部件</button>' +
      '<button class="xc-btn sm" data-act="part-change-dev">批量更换所属设备</button>' +
      '<button class="xc-btn sm" data-act="part-change-grp">批量调整分组</button>' +
      '<span class="dv"></span>' +
      '<button class="xc-btn sm" data-act="parts-import">批量导入</button>' +
      '<button class="xc-btn sm" data-act="parts-convert">模板AI转换</button>' +
      '<button class="xc-btn sm" data-act="parts-export">导出</button></div>';
    var table = '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th style="width:32px"></th><th>序号</th><th>零部件名称</th><th>部件编号</th><th>部件分组</th><th>规格型号</th><th>生产厂家</th><th>数量</th><th>所属设备</th><th class="freeze-r">操作</th></tr></thead><tbody>' +
      (rows.length ? rows.map(function (p, i) {
        var g = D.partGroupFlat.filter(function (x) { return x.id === p.groupId; })[0];
        var pd = D.byId(p.deviceId);
        return '<tr><td><input type="checkbox" data-act="part-check" data-id="' + p.id + '"></td><td>' + ((pg - 1) * size + i + 1) + '</td>' +
          '<td>' + H(p.name) + '</td><td>' + H(p.code) + '</td><td>' + H(g ? g.path : '未分组') + '</td><td>' + H(p.model) + '</td><td>' + H(p.maker) + '</td><td>' + p.qty + '</td>' +
          '<td><a class="lk" data-act="parts-to-detail" data-id="' + p.deviceId + '">' + H(pd ? pd.name : '—') + '</a></td>' +
          '<td class="ops"><a data-act="part-doc" data-id="' + p.id + '">管理资料</a><a data-act="part-edit" data-id="' + p.id + '">编辑</a></td></tr>';
      }).join('') : '<tr><td colspan="10">' + U.empty('暂无零部件', '<button class="xc-btn pri" data-act="part-add">新增零部件</button>') + '</td></tr>') + '</tbody></table></div>' +
      U.pager(all.length, pg, size, 'parts-pg') +
      '<div class="xc-page-foot"><span>当前设备：' + H(dev ? dev.name : '—') + '（' + D.parts.filter(function (p) { return p.deviceId === (dev && dev.id); }).length + ' 个零部件）</span>' +
      '<span>全部设备共 ' + D.parts.length + ' 个零部件</span><span class="sp" style="flex:1"></span><span class="xc-muted">分组节点显示「分组名称 (数量)」</span></div>';
    $('#page-parts').innerHTML = '<div class="xc-panel"><div class="xc-panel-hd"><span>零部件管理</span><span class="sp"></span>' +
      '<button class="xc-btn pri sm" data-act="parts-to-detail">‹ 返回设备详情</button></div>' +
      '<div class="xc-insp-split" style="padding:10px 12px">' + tree + '<div class="xc-insp-main">' + filter + ops + table + '</div></div></div>';
  }
  w.PAGE_parts = { render: render };
  A.on('goto-parts', function () { A.go('parts'); });
  A.on('parts-devtoggle', function () { s().partsDevOpen = !s().partsDevOpen; A.refresh(); });
  A.on('parts-devkw', function (ds, ev) {
    s().partsDevKw = ev.target.value; s().partsDevOpen = true;
    var pop = $('.xc-v42-devpop');
    if (pop) { pop.innerHTML = devPopHtml(); pop.classList.add('open'); var i = pop.querySelector('.xc-inp'); if (i && i.focus) i.focus(); }
  });
  A.on('parts-devpick', function (ds) {
    A.state.deviceId = ds.id; s().partsDevOpen = false; s().partsDevKw = ''; s().partsPage = 1;
    A.refresh(); U.toast('已切换当前设备，零部件列表与分组计数同步刷新');
  });
  /* 兼容旧口径的 change 事件 */
  A.on('parts-dev', function (ds, ev) { A.state.deviceId = ev.target.value; s().partsPage = 1; A.refresh(); });
  A.on('pt-grp', function (ds) { s().partsGrp = ds.g; s().partsPage = 1; A.refresh(); });
  A.on('parts-kw', function (ds, ev) { s().partsKw = ev.target.value; });
  A.on('parts-query', function () { s().partsPage = 1; A.refresh(); U.toast('已按设备 / 分组 / 关键字筛选零部件'); });
  A.on('parts-reset', function () { s().partsGrp = ''; s().partsKw = ''; s().partsDevKw = ''; s().partsDevOpen = false; s().partsPage = 1; A.refresh(); U.toast('已重置筛选'); });
  A.on('parts-pg', function (ds) { s().partsPage = Math.max(1, Number(ds.p) || 1); A.refresh(); });
  A.on('parts-pg-size', function (ds, ev) { s().partsSize = parseInt(ev.target.value); s().partsPage = 1; A.refresh(); });
  A.on('parts-to-detail', function (ds) { if (ds.id) A.state.deviceId = ds.id; A.go('detail'); });
  A.on('parts-export', function () { U.toast('已按当前筛选导出零部件清单'); });

  /* ============ 批量导入零部件（全部校验通过才可导入） ============ */
  var PI_ROWS = [
    { name: '回路板 A3', code: 'BJ-30011', model: 'HL-A3', group: '控制类 / 回路板', qty: 2, err: '' },
    { name: '感烟元件', code: 'BJ-30012', model: 'GY-2', group: '传感类 / 感烟元件', qty: 1, err: '' },
    { name: '外壳组件', code: '', model: 'WK-1', group: '结构类 / 外壳', qty: 3, err: '部件编号为空' }
  ];
  A.on('parts-import', function () {
    var st = { checked: false, fixed: false };
    function bad() { return PI_ROWS.filter(function (r) { return r.err && !st.fixed; }).length; }
    function can() { return st.checked && bad() === 0; }
    U.modal({ title: '批量导入零部件', width: 'w-lg', render: function () {
      var n = PI_ROWS.length, e = bad();
      var b = '<div class="xc-v42-bi">' +
        '<div class="xc-v42-upload"><span class="f">' + (st.checked ? '零部件导入_平台模板.xlsx' : '请选择待导入的 Excel 文件') + '</span>' +
        '<span class="sp"></span><button class="xc-btn sm" data-act="pi-upload">' + (st.checked ? '重新选择' : '选择文件') + '</button></div>' +
        (st.checked ? '<div class="metrics"><div class="m"><span>总行数</span><b>' + n + '</b></div>' +
          '<div class="m"><span>可导入</span><b class="ok">' + (n - e) + '</b></div>' +
          '<div class="m"><span>错误行数</span><b class="' + (e ? 'bad' : '') + '">' + e + '</b></div>' +
          '<div class="m"><span>校验状态</span><b class="' + (e ? 'red' : 'green') + '">' + (e ? '待修正' : '全部通过') + '</b></div></div>' +
          '<div class="xc-form-sec">导入清单</div><div class="xc-tbl-wrap" style="max-height:220px"><table class="xc-tbl"><thead><tr>' +
          ['行号', '零部件名称', '部件编号', '规格型号', '部件分组', '数量', '校验结果'].map(function (x) { return '<th>' + x + '</th>'; }).join('') +
          '</tr></thead><tbody>' + PI_ROWS.map(function (r, i) {
            var err = r.err && !st.fixed;
            return '<tr' + (err ? ' class="bad"' : '') + '><td>' + (i + 1) + '</td><td>' + H(r.name) + '</td><td>' + H(r.code || '—') + '</td><td>' + H(r.model) + '</td><td>' + H(r.group) + '</td><td>' + r.qty + '</td>' +
              '<td>' + (err ? '<span class="xc-tag red">' + H(r.err) + '</span>' : '<span class="xc-tag green">通过</span>') + '</td></tr>';
          }).join('') + '</tbody></table></div>' +
          (e ? '<div class="xc-v42-bi-foot"><span class="xc-muted">存在 ' + e + ' 行错误，全部修正后才可导入</span><span class="sp"></span><button class="xc-btn sm" data-act="pi-recheck">修正后重新校验</button></div>'
             : '<div class="xc-v42-bi-foot"><span class="xc-tag green">全部校验通过，可导入</span></div>')
          : '<div class="xc-v42-bi-empty">上传文件后显示校验汇总与导入清单</div>') + '</div>';
      return { body: b, footer: '<span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button>' +
        '<button class="xc-btn pri" ' + (can() ? '' : 'disabled') + ' data-act="pi-ok">确认导入 ' + n + ' 行</button>' };
    }});
    reg('pi-upload', function () { st.checked = true; U.modalRefresh(); U.toast('已读取「零部件导入_平台模板.xlsx」，共 ' + PI_ROWS.length + ' 行'); });
    reg('pi-recheck', function () { st.fixed = true; U.modalRefresh(); U.toast('错误行已修正，全部校验通过'); });
    reg('pi-ok', function () {
      if (!can()) return U.toast('请先上传文件并修正全部错误行', 'warn');
      PI_ROWS.forEach(function (r, i) {
        D.parts.push({ id: 'PARTI' + Date.now().toString().slice(-4) + i, deviceId: A.state.deviceId || D.devices[0].id,
          name: r.name, code: r.code || 'BJ-I' + (30020 + i), model: r.model, maker: '平台模板导入',
          groupId: D.partGroupFlat.filter(function (x) { return x.leaf; })[0].id, qty: r.qty });
      });
      U.close(); U.toast('已导入 ' + PI_ROWS.length + ' 个零部件，列表与分组计数同步刷新'); A.refresh();
    });
  });

  /* ============ 模板AI转换（零部件清单 → 平台模板） ============ */
  var PC_COLS = [
    { src: '部件名称', dst: '零部件名称', conf: '高' },
    { src: '编号', dst: '部件编号', conf: '高' },
    { src: '型号', dst: '规格型号', conf: '高' },
    { src: '分组', dst: '部件分组', conf: '中' },
    { src: '厂商', dst: '生产厂家', conf: '高' },
    { src: '数量', dst: '总数量', conf: '高' }
  ];
  A.on('parts-convert', function () {
    var st = { step: 0, maps: PC_COLS.map(function (x) { return x.dst; }) };
    var PLAT = ['零部件名称', '部件编号', '规格型号', '部件分组', '生产厂家', '总数量', '所属设备', '不导入'];
    U.modal({ title: '模板AI转换 · 零部件清单', width: 'w-lg', render: function () {
      if (!st.step) {
        return { body: '<div class="xc-v42-bi"><div class="xc-v42-upload"><span class="f">零部件清单_原始台账.xlsx</span>' +
          '<span class="sp"></span><button class="xc-btn sm" data-act="pc-upload">选择文件</button></div>' +
          '<div class="xc-v42-bi-empty">已有现成零部件清单（Excel）时，AI 自动识别表头并映射到平台模板列</div></div>',
          footer: '<span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="pc-run">开始转换</button>' };
      }
      return { body: '<div class="xc-form-sec">列映射 <span class="xc-tag blue">' + PC_COLS.length + ' 列</span></div>' +
        '<div class="xc-v42-maps"><div class="mh"><span>原始清单列</span><i></i><span>平台模板列</span><span>置信度</span></div>' +
        PC_COLS.map(function (c, i) {
          return '<div class="mp"><span class="src">' + H(c.src) + '</span><i>→</i>' +
            '<select class="xc-sel" data-change="pc-map" data-i="' + i + '">' + PLAT.map(function (x) { return '<option' + (x === st.maps[i] ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' +
            '<em class="cf ' + (c.conf === '高' ? 'hi' : '') + '">' + c.conf + '</em></div>';
        }).join('') + '</div>' +
        '<div class="xc-form-sec" style="margin-top:12px">转换汇总</div>' +
        '<div class="xc-v42-bi"><div class="metrics"><div class="m"><span>识别列</span><b>' + PC_COLS.length + '</b></div>' +
        '<div class="m"><span>已映射</span><b class="ok">' + st.maps.filter(function (x) { return x !== '不导入'; }).length + '</b></div>' +
        '<div class="m"><span>数据行</span><b>18</b></div><div class="m"><span>高置信</span><b class="ok">5</b></div></div></div>',
        footer: '<span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="pc-gen">生成转换后清单</button>' };
    }});
    reg('pc-upload', function () { U.toast('已读取「零部件清单_原始台账.xlsx」'); });
    reg('pc-run', function () { st.step = 1; U.modalRefresh(); U.toast('已识别 ' + PC_COLS.length + ' 个源列，请核对列映射'); });
    reg('pc-map', function (ds, ev) { st.maps[Number(ds.i)] = ev.target.value; U.modalRefresh(); });
    reg('pc-gen', function () {
      U.close();
      U.drawer({ title: '转换后清单 · 零部件清单_原始台账.xlsx', width: 'w-lg',
        body: '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr>' +
          st.maps.filter(function (x) { return x !== '不导入'; }).map(function (x) { return '<th>' + H(x) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          [['回路板 A3', 'BJ-30001', 'HL-A3', '控制类 / 回路板', '昆明安消科技', '2'],
           ['感烟元件', 'BJ-30002', 'GY-2', '传感类 / 感烟元件', '昆明安消科技', '1'],
           ['外壳组件', 'BJ-30003', 'WK-1', '结构类 / 外壳', '云南消防器材', '3']].map(function (r) {
            return '<tr>' + st.maps.filter(function (x) { return x !== '不导入'; }).map(function (_, i) { return '<td>' + H(r[i] || '—') + '</td>'; }).join('') + '</tr>';
          }).join('') + '</tbody></table></div>',
        footer: '<button class="xc-btn" data-act="drawer-close">关闭</button><button class="xc-btn pri" data-act="toast" data-msg="已下载转换后清单">下载转换后清单</button>' });
      U.toast('已生成转换后清单，可在抽屉中核对');
    });
  });

  U.notes.parts = {
    page: ['v4.2 零部件管理独立成功能页面：左侧分组树 + 右侧按可搜索设备 / 关键字筛选的完整清单，新增、编辑、资料管理、批量更换所属设备、批量调整分组、批量导入、模板AI转换均在本页完成。', '批量导入沿用「全部校验通过才可导入」口径；模板AI转换先做列映射再生成转换后清单，与设备台账口径一致。'],
    el: ['所属设备为带搜索的下拉，倒三角与「查看设备详情」按钮同高对齐；工具条全部按钮左对齐排列。', '分组节点显示「分组名称 (数量)」，点击立即过滤右侧表格；列表分页按本模块独立缓存页码。']
  };
})(window);
