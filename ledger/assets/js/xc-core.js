/* ==========================================================================
   xc-core.js — 组件库 / 交互内核 / 全局状态
   ========================================================================== */
(function (w) {
  'use strict';
  var D = w.DB;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function h(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nid(p) { return (p || 'id') + Math.random().toString(36).slice(2, 9); }

  /* ---------------- 全局状态 ---------------- */
  var APP = {
    state: {
      page: 'ledger', sub: {}, selected: [], colKeys: D.defaultCols.slice(),
      filter: {}, view: 'list', treeTab: 'space', spaceNode: null, pageNo: 1, pageSize: 10,
      sortKey: '', sortDir: 'desc', statKey: '', conds: [], deviceId: null,
      printScope: 'selected', mobileTab: 'tasks', mobileScreen: 'task', colDirty: false,
      noteKey: 'ledger', lastBatch: null, qrAction: '下载二维码'
    },
    handlers: {},
    on: function (act, fn) { (this.handlers[act] = this.handlers[act] || []).push(fn); },
    set: function (act, fn) { this.handlers[act] = [fn]; }, // 弹窗内幂等注册
    dispatch: function (act, ds, ev) {
      var hs = this.handlers[act] || [];
      hs.forEach(function (fn) { try { fn(ds || {}, ev); } catch (e) { console.error('[act:' + act + ']', e); UI.toast('交互异常：' + e.message, 'err'); } });
      if (!hs.length && act !== 'noop') console.warn('unhandled act:', act);
    },
    go: function (page, opts) {
      opts = opts || {};
      // v2：不同功能模块是不同 HTML 页面，跨模块走页面跳转；同模块内只刷新当前页
      var map = w.PAGE_FILES || {};
      if (page !== this.state.page && map[page]) {
        var url = map[page] + (opts.deviceId ? '?id=' + encodeURIComponent(opts.deviceId) : '');
        // 跨页保留筛选、勾选、子页签，保证「返回台账位置、筛选条件保留」
        try {
          w.sessionStorage.setItem('xc_v2_state', JSON.stringify({
            sub: this.state.sub, selected: this.state.selected, filter: this.state.filter,
            colKeys: this.state.colKeys, view: this.state.view, statKey: this.state.statKey,
            spaceNode: this.state.spaceNode, from: this.state.page
          }));
        } catch (e) { /* 自检环境无 sessionStorage */ }
        try { w.location.href = url; } catch (e) { /* 自检环境无 location */ }
        return;
      }
      this.state.page = page;
      if (opts.deviceId) this.state.deviceId = opts.deviceId;
      this.state.pageNo = 1;
      this.refresh();
      if ($('#mainArea')) $('#mainArea').scrollTop = 0;
      renderChrome();
    },
    refresh: function () {
      var p = this.state.page;
      var mod = w['PAGE_' + p];
      if (mod && mod.render) { try { mod.render(); } catch (e) { console.error('render ' + p, e); $('#page-' + p).innerHTML = '<div class="xc-tip err">页面渲染异常：' + h(e.message) + '</div>'; } }
      UI.note(this.state.page);
    },
    selectedDevices: function () { return this.state.selected.map(D.byId).filter(Boolean); },
    filtered: function () { return D.filter(this.state.filter); },
    isSel: function (id) { return this.state.selected.indexOf(id) >= 0; },
    toggleSel: function (id, on) {
      var i = this.state.selected.indexOf(id);
      if (on === true && i < 0) this.state.selected.push(id);
      else if (on === false && i >= 0) this.state.selected.splice(i, 1);
      else if (on == null) { if (i < 0) this.state.selected.push(id); else this.state.selected.splice(i, 1); }
    },
    clearSel: function () { this.state.selected = []; },
    conds: function () {
      var c = [], f = this.state.filter, s = this.state;
      if (s.spaceNode) c.push({ k: 'space', label: '当前空间路径：' + s.spaceNode.path });
      if (f.keyword) c.push({ k: 'keyword', label: '关键字：' + f.keyword });
      if (f.catId) { var x = D.catFlat.filter(function (v) { return v.id === f.catId; })[0]; c.push({ k: 'catId', label: '选择分类：' + (x ? x.path : '') }); }
      if (f.dept) c.push({ k: 'dept', label: '所属部门：' + f.dept });
      if (f.workStatus) c.push({ k: 'workStatus', label: '设备工作状态：' + f.workStatus });
      if (f.checkStatus) c.push({ k: 'checkStatus', label: '检查状态：' + f.checkStatus });
      if (f.posCfg) c.push({ k: 'posCfg', label: '位置配置：' + f.posCfg });
      if (f.loc) c.push({ k: 'loc', label: '安装位置：' + f.loc });
      if (f.owner) c.push({ k: 'owner', label: '部门负责人：' + f.owner });
      if (f.sysGroup) c.push({ k: 'sysGroup', label: '系统分组：' + f.sysGroup });
      if (f.groupId) c.push({ k: 'groupId', label: '设备组：' + f.groupId });
      if (f.expState) c.push({ k: 'expState', label: '到期情况：' + f.expState });
      if (f.patrolState) c.push({ k: 'patrolState', label: '巡检状态：' + f.patrolState });
      if (f.expFrom || f.expTo) c.push({ k: 'expRange', label: '到期时间：' + (f.expFrom || '不限') + ' ~ ' + (f.expTo || '不限') });
      if (s.statKey) { var st = D.stats().filter(function (v) { return v.key === s.statKey; })[0]; c.push({ k: 'statKey', label: '统计卡：' + (st ? st.label : '') }); }
      if (f.ranges) Object.keys(f.ranges).forEach(function (k) { var r = f.ranges[k]; if (r.min || r.max) c.push({ k: 'ranges.' + k, label: D.colLabel(k) + '：' + (r.min || '不限') + ' ~ ' + (r.max || '不限') }); });
      return c;
    }
  };
  w.APP = APP;

  /* ---------------- UI 组件 ---------------- */
  var UI = {
    /* Toast */
    toast: function (msg, type, ms) {
      var d = document.createElement('div');
      d.className = 'xc-toast ' + (type || 'ok');
      var ic = { ok: '✓', err: '!', warn: '!', info: 'i' }[type || 'ok'];
      d.innerHTML = '<span class="ic">' + ic + '</span><span>' + h(msg) + '</span>';
      $('#toasts').appendChild(d);
      setTimeout(function () { d.style.opacity = '0'; d.style.transform = 'translateY(-8px)'; d.style.transition = '.2s'; setTimeout(function () { d.remove(); }, 220); }, ms || 2600);
    },
    /* 弹窗：opts {title,width,body,footer,render,onClose,tag} */
    modal: function (opts) {
      var box = $('#modalBox');
      box.className = 'xc-modal ' + (opts.width || '');
      this.current = opts;
      var html = '<div class="xc-modal-hd"><span>' + h(opts.title || '') + '</span>' +
        (opts.tag ? '<span class="tag">' + h(opts.tag) + '</span>' : '') + '<span class="sp"></span>' +
        '<span class="exp" title="最大化" data-act="modal-max">⛶</span>' +
        '<span class="cl" data-act="modal-close">×</span></div><div class="xc-modal-bd" id="modalBody"></div>' +
        '<div class="xc-modal-ft" id="modalFoot"></div>';
      box.innerHTML = html;
      this.modalRefresh();
      $('#modalMask').classList.add('on');
      return box;
    },
    modalRefresh: function () {
      var o = this.current; if (!o) return;
      this.disposeHierPortals($('#modalBody'));
      var r = o.render ? o.render() : { body: o.body || '', footer: o.footer || '' };
      $('#modalBody').innerHTML = r.body || '';
      var ft = $('#modalFoot');
      ft.innerHTML = r.footer || '';
      ft.style.display = (r.footer === '' || r.footer == null) ? 'none' : 'flex';
      if (o.afterRender) o.afterRender();
    },
    modalBody: function (html) { var b = $('#modalBody'); if (b) b.innerHTML = html; },
    modalFoot: function (html) { var b = $('#modalFoot'); if (b) { b.innerHTML = html; b.style.display = 'flex'; } },
    close: function () { $('#modalMask').classList.remove('on'); $('#modalBox').className = 'xc-modal'; if (this.current && this.current.onClose) { var f = this.current.onClose; this.current = null; f(); } else this.current = null; },
    /* 抽屉 */
    drawer: function (opts) {
      var b = $('#drawerBox');
      b.className = 'xc-drawer ' + (opts.width || '');
      b.innerHTML = '<div class="xc-drawer-hd"><span>' + h(opts.title || '') + '</span><span class="sp"></span><span class="cl" data-act="drawer-close">×</span></div>' +
        '<div class="xc-drawer-bd" id="drawerBody"></div>' +
        (opts.footer ? '<div class="xc-drawer-ft">' + opts.footer + '</div>' : '');
      $('#drawerBody').innerHTML = opts.body || '';
      this.drawerOpts = opts;
      $('#drawerMask').classList.add('on'); b.classList.add('on');
      if (opts.after) opts.after();
    },
    drawerBody: function (html) { $('#drawerBody').innerHTML = html; },
    closeDrawer: function () { $('#drawerBox').classList.remove('on'); $('#drawerMask').classList.remove('on'); if (this.drawerOpts && this.drawerOpts.onClose) this.drawerOpts.onClose(); this.drawerOpts = null; },
    /* 状态色标（R-04 色彩与文字标签并用） */
    tag: function (text, tone, badge) {
      return '<span class="xc-tag ' + (tone || 'gray') + '"><i class="xc-dot ' + (tone || 'gray') + '"></i>' + h(text) + (badge != null ? '<span class="bdg">' + h(badge) + '</span>' : '') + '</span>';
    },
    expTag: function (d) { var s = D.expState(d); return UI.tag(s, s === '已到期' ? 'red' : s === '即将到期' ? 'orange' : 'green'); },
    patrolTag: function (d) {
      var s = D.patrolState(d), n = D.taskCount(d);
      var tone = { '未安排': 'gray', '待巡检': 'blue', '巡检中': 'orange', '已完成': 'green' }[s];
      return UI.tag(s, tone, n || 0);
    },
    workTag: function (d) { return d.workStatus === '正常' ? '<span class="xc-muted">正常</span>' : UI.tag(d.workStatus, d.workStatus === '维修中' ? 'orange' : 'gray'); },
    /* 表格 / 分页 */
    tblHead: function (cols, checkbox) {
      var s = '<thead><tr>';
      if (checkbox) s += '<th class="c freeze-l" style="width:36px"><input type="checkbox" data-act="check-all" ' + (checkbox.checked ? 'checked' : '') + '></th><th class="c freeze-l2" style="width:48px">序号</th>';
      cols.forEach(function (c) { s += '<th class="' + (c.cls || '') + (c.sortable ? ' sortable' : '') + '"' + (c.sortable ? ' data-act="sort" data-key="' + c.key + '"' : '') + (c.width ? ' style="min-width:' + c.width + 'px"' : '') + '>' + h(c.label) + (c.sortable ? '<span class="ar">' + (APP.state.sortKey === c.key ? (APP.state.sortDir === 'desc' ? '▼' : '▲') : '⇅') + '</span>' : '') + '</th>'; });
      return s + '</tr></thead>';
    },
    pager: function (total, page, size, act, sizeAct) {
      var pages = Math.max(1, Math.ceil(total / size)); page = Math.min(page, pages);
      var a = act || 'pg', sa = sizeAct || (act ? act + '-size' : 'pagesize');
      var s = '<div class="xc-pager"><span>共 <span class="tot">' + total + '</span> 条数据</span><span class="sp"></span>' +
        '<span class="pg ' + (page <= 1 ? 'dis' : '') + '" data-act="' + a + '" data-p="' + (page - 1) + '">‹</span>';
      for (var i = 1; i <= Math.min(pages, 7); i++) s += '<span class="pg ' + (i === page ? 'on' : '') + '" data-act="' + a + '" data-p="' + i + '">' + i + '</span>';
      if (pages > 7) s += '<span class="pg dis">…</span>';
      s += '<span class="pg ' + (page >= pages ? 'dis' : '') + '" data-act="' + a + '" data-p="' + (page + 1) + '">›</span>' +
        '<select class="xc-sel" style="width:78px;height:22px" data-change="' + sa + '"><option' + (size === 10 ? ' selected' : '') + '>10条/页</option><option' + (size === 20 ? ' selected' : '') + '>20条/页</option><option' + (size === 50 ? ' selected' : '') + '>50条/页</option></select></div>';
      return s;
    },
    empty: function (txt, btn) { return '<div class="xc-empty"><span class="ic">▤</span>' + h(txt || '暂无数据') + (btn ? '<div class="btn">' + btn + '</div>' : '') + '</div>'; },
    /* 下拉菜单 */
    dropmenuInner: function (items) {
      return items.map(function (it) {
        if (it === '-') return '<div class="sep"></div>';
        if (typeof it === 'string' && it.charAt(0) === '#') return '<div class="mh">' + h(it.slice(1)) + '</div>';
        return '<div class="mi ' + (it.red ? 'red' : '') + ' ' + (it.dis ? 'dis' : '') + '" ' + (it.act ? 'data-act="' + it.act + '"' : 'data-act="noop"') + ' ' + (it.data || '') + '>' + (it.icon ? '<span>' + it.icon + '</span>' : '') + h(it.label) + (it.right ? '<span style="margin-left:auto;color:var(--xc-muted);font-size:10px">' + h(it.right) + '</span>' : '') + '</div>';
      }).join('');
    },
    dropmenu: function (items, cls) {
      return '<div class="xc-dropmenu ' + (cls || '') + '">' + this.dropmenuInner(items) + '</div>';
    },
    /* 行内更多菜单：挂到 body 上用 fixed 定位，避免被表格 overflow 裁切 */
    closeRowMenu: function () { if (this._rowMenu) { this._rowMenu.remove(); this._rowMenu = null; } },
    rowMenu: function (anchor, items) {
      this.closeRowMenu();
      var m = document.createElement('div');
      m.className = 'xc-dropmenu xc-rowmenu open';
      m.innerHTML = this.dropmenuInner(items);
      document.body.appendChild(m);
      var r = anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { bottom: 0, top: 0, left: 0 };
      var mh = m.offsetHeight || 220, mw = m.offsetWidth || 168;
      var top = r.bottom + 4, left = r.left;
      if (top + mh > (w.innerHeight || 900) - 8) top = Math.max(8, r.top - mh - 4);
      if (left + mw > (w.innerWidth || 1440) - 8) left = Math.max(8, (w.innerWidth || 1440) - mw - 8);
      m.style.position = 'fixed'; m.style.top = top + 'px'; m.style.left = left + 'px';
      this._rowMenu = m;
      return m;
    },
    /* 层级搜索下拉 + 常用选择标签（支持 portal：弹窗内挂在 body 上，避免被 overflow 裁切） */
    hierPick: function (host, opts) {
      var flat = opts.flat || [], tree = opts.tree || [];
      var st = { val: opts.value || '', kw: '', expanded: {} };
      // v2.2：默认不把整棵树全部展开，只展开到 expandLevel 层（默认 0 = 只显示一级）
      var lv = opts.expandLevel == null ? 0 : opts.expandLevel;
      (function seed(nodes, depth) {
        if (depth > lv) return;
        nodes.forEach(function (n) {
          if (n.children && depth < lv) st.expanded[n.id] = true;
          if (n.children) seed(n.children, depth + 1);
        });
      })(tree, 0);
      (opts.defaultOpen || []).forEach(function (id) { st.expanded[id] = true; });
      function byId(id) { return flat.filter(function (x) { return x.id === id; })[0]; }
      function mark(s) {
        if (!st.kw) return h(s);
        var k = st.kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return h(s).replace(new RegExp('(' + k + ')', 'ig'), '<mark>$1</mark>');
      }
      function listHtml() {
        if (st.kw) {
          var k = st.kw.toLowerCase();
          var hit = flat.filter(function (x) { return x.name.toLowerCase().indexOf(k) >= 0 || x.path.toLowerCase().indexOf(k) >= 0 || py(x.name).indexOf(k) >= 0; });
          return hit.length ? hit.slice(0, 60).map(function (x) {
            return '<div class="hp-row hit" data-hp="pick" data-id="' + x.id + '"><span class="hp-nm">' + mark(x.name) + '</span><span class="hp-path">' + mark(x.path) + '</span><span class="hp-lv">' + (x.leaf ? '末级' : '中间级') + '</span></div>';
          }).join('') : '<div class="hp-empty">未找到匹配项</div>';
        }
        function walk(nodes, depth) {
          return nodes.map(function (n) {
            var leaf = !n.children, exp = !!st.expanded[n.id];
            var s = '<div class="hp-row ' + (leaf ? 'leaf' : '') + '" data-hp="pick" data-id="' + n.id + '" style="padding-left:' + (8 + depth * 15) + 'px">' +
              (leaf ? '<span class="hp-ar"></span>' : '<span class="hp-ar" data-hp="expand" data-id="' + n.id + '">' + (exp ? '▾' : '▸') + '</span>') +
              '<span class="hp-nm">' + h(n.name) + '</span>' + (leaf ? '' : '<span class="hp-lv">展开</span>') + '</div>';
            if (n.children && exp) s += walk(n.children, depth + 1);
            return s;
          }).join('');
        }
        return walk(tree, 0);
      }
      function panelInner() {
        return '<div class="hp-search"><input class="xc-inp" id="hpSearch" placeholder="搜索名称 / 拼音缩写 / 完整路径" value="' + h(st.kw) + '"></div>' +
          '<div class="hp-quick"><span class="ttl">常用选择</span>' + (opts.quick || []).map(function (q) {
            return '<span class="hp-chip' + (st.val === q.value ? ' on' : '') + '" data-hp="quick" data-v="' + h(q.value) + '" data-id="' + h(q.id || '') + '">' + h(q.label) + '</span>';
          }).join('') + '</div>' +
          '<div class="hp-tree" id="hpTree">' + listHtml() + '</div>' +
          '<div class="hp-foot">点末级节点选中；常用选择可一键锁定</div>';
      }
      var ctl, pop;
      function place() {
        if (!opts.portal || !ctl || !pop) return;
        var r = ctl.getBoundingClientRect ? ctl.getBoundingClientRect() : { left: 0, bottom: 0 };
        pop.style.position = 'fixed';
        pop.style.zIndex = '600';
        pop.style.left = Math.max(8, Math.min(r.left, (w.innerWidth || 1440) - 310)) + 'px';
        pop.style.top = (r.bottom + 3) + 'px';
      }
      function bind() {
        pop.addEventListener('input', function (e) {
          if (e.target.id !== 'hpSearch') return;
          st.kw = e.target.value;
          $('#hpTree', pop).innerHTML = listHtml();
          var i = $('#hpSearch', pop); if (i) { i.focus(); i.setSelectionRange(st.kw.length, st.kw.length); }
        });
        pop.addEventListener('click', function (e) {
          var ex = e.target.closest('[data-hp="expand"]');
          if (ex) { e.stopPropagation(); st.expanded[ex.dataset.id] = !st.expanded[ex.dataset.id]; $('#hpTree', pop).innerHTML = listHtml(); return; }
          var q = e.target.closest('[data-hp="quick"]');
          if (q) { st.val = q.dataset.v; $('.v', ctl).textContent = st.val; ctl.classList.remove('ph'); pop.classList.remove('open'); if (opts.onSelect) opts.onSelect(byId(q.dataset.id), st.val); return; }
          var op = e.target.closest('[data-hp="pick"]');
          if (op) {
            var x = byId(op.dataset.id);
            if (!x || !x.leaf) return UI.toast('请选择最末级节点', 'warn');
            st.val = x.path; $('.v', ctl).textContent = x.path; ctl.classList.remove('ph');
            pop.classList.remove('open');
            if (opts.onSelect) opts.onSelect(x, x.path);
          }
        });
        pop.addEventListener('keydown', function (e) { if (e.key === 'Escape') pop.classList.remove('open'); });
        ctl.addEventListener('click', function (e) {
          e.stopPropagation();
          UI.closeHierPops(pop);
          place();
          pop.classList.toggle('open');
          if (pop.classList.contains('open')) { var i = $('#hpSearch', pop); if (i) i.focus(); }
        });
      }
      host.innerHTML = '<div class="xc-hier"><div class="xc-hier-ctl' + (st.val ? '' : ' ph') + '"><span class="v">' + h(st.val || opts.placeholder || '请选择') + '</span><span class="ar">▾</span></div>' +
        (opts.portal ? '' : '<div class="xc-hier-pop">' + panelInner() + '</div>') + '</div>';
      ctl = $('.xc-hier-ctl', host);
      if (opts.portal) {
        pop = document.createElement('div');
        pop.className = 'xc-hier-pop xc-hier-portal';
        pop.innerHTML = panelInner();
        pop.style.position = 'fixed';
        pop.style.zIndex = '600';
        document.body.appendChild(pop);
      } else pop = $('.xc-hier-pop', host);
      bind();
      // 全局只注册一次外部点击关闭
      UI._hiers = (UI._hiers || []).filter(function (r) { return document.body.contains ? document.body.contains(r.host) : true; });
      UI._hiers.push({ host: host, pop: pop });
      if (!UI._hierBound) {
        UI._hierBound = true;
        document.addEventListener('click', function (e) {
          (UI._hiers || []).forEach(function (r) {
            var inside = (r.host.contains && r.host.contains(e.target)) || (r.pop.contains && r.pop.contains(e.target));
            if (!inside) r.pop.classList.remove('open');
          });
        });
      }
      return { value: function () { return st.val; } };
    },
    closeHierPops: function (except) {
      (UI._hiers || []).forEach(function (r) { if (r.pop !== except) r.pop.classList.remove('open'); });
    },
    disposeHierPortals: function (root) {
      UI._hiers = (UI._hiers || []).filter(function (r) {
        var dead = !r.host || (root && r.host !== root && root.contains && root.contains(r.host)) ||
          (document.body.contains && r.host.parentNode && !document.body.contains(r.host));
        if (dead && r.pop && r.pop.remove) r.pop.remove();
        return !dead;
      });
    },
    /* 统一确认弹窗：已选清单 + 变更预览 + 二次确认（R-01） */
    confirm3: function (o) {
      var self = this;
      var st = { removed: [], fields: o.fields || [] };
      UI.modal({
        title: o.title || '二次确认', width: o.width || 'w-lg', tag: o.tag || '已选清单 + 变更预览 + 二次确认',
        onClose: o.onClose,
        render: function () {
          var list = (o.list || []).filter(function (d) { return st.removed.indexOf(d.id) < 0; });
          var body = '';
          if (o.notice) body += '<div class="xc-tip ' + (o.noticeTone || '') + '"><span class="i">i</span><span>' + o.notice + '</span></div>';
          body += '<div class="xc-confirm-sec"><div class="h">已选清单 <span class="sp"></span><span class="xc-b blue">已选 ' + list.length + ' 台 / 共 ' + D.devices.length + ' 台</span>' +
            (st.removed.length ? '<button class="xc-btn text sm" data-act="c3-restore">恢复全部</button>' : '') + '</div><div class="b" style="max-height:160px">' +
            (list.length ? '<table class="xc-mini-tbl"><thead><tr><th>设备名称</th><th>设备编号</th><th>安装位置</th><th>工作状态</th><th>到期情况</th><th>操作</th></tr></thead><tbody>' +
              list.map(function (d) { return '<tr><td>' + (o.nameLink ? '<a class="lk" data-act="c3-detail" data-id="' + d.id + '">' + h(d.name) + '</a>' : h(d.name)) + '</td><td>' + h(d.code) + '</td><td>' + h(d.loc) + '</td><td>' + UI.workTag(d) + '</td><td>' + UI.expTag(d) + '</td><td><a data-act="c3-remove" data-id="' + d.id + '">移除</a></td></tr>'; }).join('') + '</tbody></table>' : UI.empty('请先选择设备')) + '</div></div>';
          body += '<div class="xc-confirm-sec"><div class="h">变更预览 <span class="sp"></span><span class="xc-muted">影响范围与台数</span></div><div class="b">' +
            (o.preview ? o.preview(list, st) : '<div class="xc-kv"><div><span class="k">本次操作：</span>' + h(o.action || '') + '</div><div><span class="k">影响台数：</span>' + list.length + ' 台</div></div>') + '</div></div>';
          if (o.extra) body += o.extra(list, st);
          var disabled = list.length === 0 || (o.canSubmit && !o.canSubmit(list, st));
          var footer = '<span class="info">' + (disabled ? (list.length ? h(o.disabledHint || '存在未满足的前置条件') : '请先选择设备') : h(o.hint || '请核对已选清单与变更预览后确认')) + '</span><span class="sp"></span>' +
            '<button class="xc-btn" data-act="modal-close">取消</button>' +
            (o.onRevalidate ? '<button class="xc-btn" data-act="c3-revalidate">重新校验</button>' : '') +
            '<button class="xc-btn ' + (o.danger ? 'danger' : 'pri') + '" ' + (disabled ? 'disabled' : '') + ' data-act="c3-ok">' + h(o.confirmText ? o.confirmText(list, st) : '确认') + '</button>';
          return { body: body, footer: footer };
        }
      });
      APP.set('c3-remove', function (ds) { st.removed.push(ds.id); UI.modalRefresh(); });
      APP.set('c3-restore', function () { st.removed = []; UI.toast('已恢复全部被移除设备'); UI.modalRefresh(); });
      APP.set('c3-ok', function () {
        var list = (o.list || []).filter(function (d) { return st.removed.indexOf(d.id) < 0; });
        if (!list.length) return UI.toast('请先选择设备', 'warn');
        if (o.canSubmit && !o.canSubmit(list, st)) return UI.toast(o.disabledHint || '存在未满足的前置条件', 'warn');
        o.onConfirm(list, st);
      });
      if (o.onRevalidate) APP.set('c3-revalidate', function () { o.onRevalidate(st); UI.toast('已重新校验关联数据'); UI.modalRefresh(); });
      APP.set('c3-detail', function (ds) { APP.go('detail', { deviceId: ds.id }); });
      APP.set('c3-drill', function (ds) { if (o.onDrill) o.onDrill(ds.k, (o.list || []).filter(function (d) { return st.removed.indexOf(d.id) < 0; })); });
    },
    /* 批量结果面板（批量-04） */
    result: function (o) {
      var st = { fails: o.fails.slice(), done: o.success.slice(), retry: 0 };
      UI.modal({
        title: o.title || '执行结果', width: 'w-lg', tag: '批次号 ' + (o.batch || 'BAT' + Date.now().toString().slice(-8)),
        onClose: function () { if (o.onClose) o.onClose(); },
        render: function () {
          var good = st.done.length, bad = st.fails.length;
          var b = '<div class="xc-res-sum ' + (bad ? 'bad' : '') + '"><span class="big g">成功 ' + good + ' 台</span><span class="big r">失败 ' + bad + ' 台</span><span class="sp" style="flex:1"></span><span class="xc-muted">成功台 + 失败台 = 本次已选台数，逐台执行、不整批回滚</span></div>';
          if (bad) {
            b += '<div class="xc-sec-title">失败明细 <span class="sub">原因码已映射中文，逐台判定可重试</span></div>' +
              '<div class="xc-tbl-wrap" style="margin-bottom:10px"><table class="xc-tbl"><thead><tr><th>设备名称</th><th>设备编号</th><th>失败原因</th><th>可重试标记</th><th>操作</th></tr></thead><tbody>' +
              st.fails.map(function (f, i) { return '<tr><td>' + h(f.name) + '</td><td>' + h(f.code) + '</td><td class="xc-red">' + h(f.reason) + '</td><td>' + UI.tag(f.retry === '可重试' ? '可重试' : f.retry === '不可重试' ? '不可重试' : '需先处理后重试', f.retry === '可重试' ? 'green' : 'orange') + '</td><td class="ops">' + (f.retry === '不可重试' ? '<span class="xc-muted">—</span>' : '<a data-act="res-retry-one" data-i="' + i + '">重试</a>') + '</td></tr>'; }).join('') + '</tbody></table></div>';
          } else b += '<div class="xc-tip"><span class="i">✓</span><span>本次全部成功，台账数据已在同一次刷新内更新统计卡、列表状态列与超期预警。</span></div>';
          if (good) b += '<details style="margin-top:6px"><summary class="xc-muted" style="cursor:pointer">查看成功台（' + good + '）</summary><div style="margin-top:6px" class="xc-muted">' + st.done.map(function (d) { return h(d.name); }).join('、') + '</div></details>';
          var f = '<span class="info">关闭后本次结果可在批次留痕中回查</span><span class="sp"></span>';
          if (bad) f += '<button class="xc-btn" data-act="res-download">下载失败明细</button><button class="xc-btn" data-act="res-reselect">回列表勾选失败台</button><button class="xc-btn pri" data-act="res-retry">重试失败 ' + bad + ' 台</button>';
          f += '<button class="xc-btn ' + (bad ? '' : 'pri') + '" data-act="res-close">关闭</button>';
          return { body: b, footer: f };
        }
      });
      APP.set('res-retry', function () { st.retry++; var again = []; st.fails = st.fails.filter(function (f) { if (f.retry === '可重试' || Math.random() > .4) { st.done.push(f); } else { f.reason = '该台仍未成功，请先处理：' + f.reason; again.push(f); } return again.indexOf(f) >= 0; }); UI.toast('仅重试失败台，成功台不重复执行'); UI.modalRefresh(); });
      APP.set('res-retry-one', function (ds) { var f = st.fails.splice(Number(ds.i), 1)[0]; if (f) { st.done.push(f); UI.toast('已重试：' + f.name); UI.modalRefresh(); } });
      APP.set('res-download', function () { UI.toast('已下载失败明细（设备、原因、可重试标记、批次号、时间）'); });
      APP.set('res-reselect', function () { var ids = st.fails.map(function (f) { return f.id; }); UI.close(); APP.clearSel(); ids.forEach(function (id) { APP.toggleSel(id, true); }); APP.go('ledger'); UI.toast('已回列表勾选失败台'); });
      APP.set('res-close', function () { UI.close(); APP.clearSel(); APP.refresh(); });
    },
    /* 表单校验助手 */
    validate: function (rules) {
      var bad = [];
      rules.forEach(function (r) {
        var el = $(r.sel), v = el ? String(el.value || '').trim() : '';
        if (r.required && !v) { bad.push(r.msg || '请填写必填项'); if (el) el.classList.add('err'); }
        else if (el) el.classList.remove('err');
        if (r.check && v && !r.check(v, el)) { bad.push(r.checkMsg || '输入不合法'); if (el) el.classList.add('err'); }
      });
      if (bad.length) UI.toast(bad[0], 'warn');
      return bad.length === 0;
    },
    /* v4.6 意见 11：全站规则收敛到「规则说明」角标，按页面规则 / 元件规则分页查看 */
    notes: {},
    note: function (key) {
      UI._noteKey = key || 'ledger';
      if (!UI._noteTab) UI._noteTab = 'page';
      UI.notePaint();
    },
    notePaint: function () {
      var n = UI.notes[UI._noteKey] || UI.notes['ledger'];
      var tabs = $('#noteTabs'), body = $('#noteBody'); if (!body) return;
      var pg = n.page || [], el = n.el || [];
      if (tabs) tabs.innerHTML = '<span class="t ' + (UI._noteTab === 'page' ? 'on' : '') + '" data-act="note-tab" data-v="page">页面规则 ' + pg.length + '</span>' +
        '<span class="t ' + (UI._noteTab === 'el' ? 'on' : '') + '" data-act="note-tab" data-v="el">元件规则 ' + el.length + '</span>';
      var arr = UI._noteTab === 'el' ? el : pg;
      body.innerHTML = '<div class="xc-v46-notehd">' + (UI._noteTab === 'el' ? '元件 / 控件规则' : '页面级业务规则') + ' · 共 ' + arr.length + ' 条</div>' +
        '<ul>' + arr.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' +
        '<div class="xc-v46-notefoot">规则说明只用于原型评审时查看，正式系统不显示。</div>';
    }
  };
  w.UI = UI; w.$ = $; w.$$ = $$; w.h = h; w.nid = nid;

  /* ---------------- 可搜索树形选择器（台账-06 / 建档-03） ---------------- */
  var PYMAP = { '消': 'x', '防': 'f', '供': 'g', '配': 'p', '电': 'd', '设': 's', '施': 's', '火': 'h', '灾': 'z', '自': 'z', '动': 'd', '报': 'b', '警': 'j', '系': 'x', '统': 't', '给': 'g', '水': 's', '及': 'j', '灭': 'm', '应': 'y', '急': 'j', '照': 'z', '明': 'm', '与': 'y', '疏': 's', '散': 's', '源': 'y', '备': 'b', '用': 'y', '柴': 'c', '油': 'y', '发': 'f', '机': 'j', '组': 'z', '箱': 'x', '点': 'd', '型': 'x', '感': 'g', '烟': 'y', '探': 't', '测': 'c', '器': 'q', '温': 'w', '手': 's', '按': 'a', '钮': 'n', '联': 'l', '控': 'k', '制': 'z', '声': 's', '光': 'g', '栓': 's', '室': 's', '内': 'n', '外': 'w', '带': 'd', '喷': 'p', '洒': 's', '头': 't', '末': 'm', '端': 'd', '试': 's', '装': 'z', '置': 'z', '湿': 's', '式': 's', '阀': 'f', '灯': 'd', '志': 'z', '广': 'g', '播': 'b', '扬': 'y', '工': 'g', '程': 'c', '部': 'b', '安': 'a', '全': 'q', '管': 'g', '理': 'l', '物': 'w', '业': 'y', '机': 'j', '电': 'd', '一': 'y', '二': 'e', '监': 'j', '中': 'z', '心': 'x', '巡': 'x', '查': 'c', '客': 'k', '服': 'f', '回': 'h', '路': 'l', '板': 'b', '主': 'z', '结': 'j', '构': 'g', '壳': 'k', '车': 'c', '轮': 'l', '传': 'c', '元': 'y', '件': 'j' };
  function py(s) { return String(s).split('').map(function (c) { return PYMAP[c] || c.toLowerCase(); }).join(''); }
  UI.py = py;
  UI.treePick = function (host, opts) {
    // opts {flat, value, placeholder, onSelect, recentKey, multi}
    var flat = opts.flat || [];
    var st = { kw: '', cur: 0, val: opts.value || '' };
    var recent = (JSON.parse(localStorage.getItem('xc_recent_' + (opts.recentKey || 'def')) || '[]'));
    function renderPanel() {
      var vis = flat.filter(function (x) {
        if (!st.kw) return true;
        var k = st.kw.toLowerCase();
        return x.name.toLowerCase().indexOf(k) >= 0 || x.path.toLowerCase().indexOf(k) >= 0 || py(x.name).indexOf(k) >= 0;
      });
      var html = '<div class="sbox"><input class="xc-inp" id="tpSearch" placeholder="搜索中文名称 / 拼音缩写" value="' + h(st.kw) + '"></div><div class="lst" id="tpList">';
      if (!st.kw && recent.length) {
        html += '<div class="gh">最近使用（近 30 天）</div>' + recent.slice(0, 5).map(function (id, i) {
          var x = flat.filter(function (v) { return v.id === id; })[0]; if (!x) return '';
          return '<div class="op" data-tp="pick" data-id="' + x.id + '"><span class="path">' + h(x.path) + '</span><span class="lv">最近使用</span></div>';
        }).join('');
      }
      var prevGroup = '';
      vis.slice(0, 80).forEach(function (x, i) {
        if (x.level !== prevGroup) { }
        prevGroup = x.level;
        var nm = h(x.name).replace(new RegExp('(' + st.kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<mark>$1</mark>');
        html += '<div class="op ' + (i === st.cur ? 'cur' : '') + '" data-tp="pick" data-id="' + x.id + '"><span class="nm">' + nm + '</span><span class="path">' + h(x.path) + '</span><span class="lv">' + (x.leaf ? '末级' : '中间级 · 仅展开') + '</span></div>';
      });
      if (!vis.length) html += '<div class="empty">未找到匹配项<br><button class="xc-btn sm" style="margin-top:8px" data-tp="clear">清空关键字</button></div>';
      html += '</div><div class="foot">' + (st.kw ? '<span class="xc-muted" style="margin-right:auto;align-self:center">命中 ' + vis.length + ' 项</span>' : '') + '</div>';
      return html;
    }
    host.innerHTML = '<div class="xc-fake-sel"><span class="v ' + (st.val ? '' : 'ph') + '">' + h(st.val || opts.placeholder || '请选择') + '</span><span class="ar">▾</span></div><div class="xc-treepick">' + renderPanel() + '</div>';
    var panel = $('.xc-treepick', host), fake = $('.xc-fake-sel', host);
    function upd() { panel.innerHTML = renderPanel(); panel.classList.add('open'); fake.classList.add('open'); var s = $('#tpSearch', panel); if (s) { s.focus(); s.setSelectionRange(st.kw.length, st.kw.length); } }
    fake.addEventListener('click', function (e) { e.stopPropagation(); if (panel.classList.contains('open')) { panel.classList.remove('open'); fake.classList.remove('open'); } else upd(); });
    panel.addEventListener('input', function (e) { if (e.target.id === 'tpSearch') { st.kw = e.target.value; st.cur = 0; upd(); } });
    panel.addEventListener('click', function (e) {
      var op = e.target.closest('[data-tp="pick"]');
      if (op) {
        var x = flat.filter(function (v) { return v.id === op.dataset.id; })[0];
        if (x && !x.leaf) { UI.toast('请选择最末级分类', 'warn'); return; }
        st.val = x.path; recent = [x.id].concat(recent.filter(function (r) { return r !== x.id; })).slice(0, 5);
        localStorage.setItem('xc_recent_' + (opts.recentKey || 'def'), JSON.stringify(recent));
        $('.v', fake).textContent = x.path; $('.v', fake).classList.remove('ph');
        panel.classList.remove('open'); fake.classList.remove('open');
        if (opts.onSelect) opts.onSelect(x);
      }
      if (e.target.closest('[data-tp="clear"]')) { st.kw = ''; upd(); }
    });
    panel.addEventListener('keydown', function (e) {
      var ops = $$('.op', panel);
      if (e.key === 'ArrowDown') { e.preventDefault(); st.cur = Math.min(ops.length - 1, st.cur + 1); $$('.op', panel).forEach(function (o, i) { o.classList.toggle('cur', i === st.cur); }); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); st.cur = Math.max(0, st.cur - 1); $$('.op', panel).forEach(function (o, i) { o.classList.toggle('cur', i === st.cur); }); }
      else if (e.key === 'Enter' && e.target.id !== 'tpSearch') { e.preventDefault(); var o = ops[st.cur]; if (o) o.click(); }
      else if (e.key === 'Escape') { panel.classList.remove('open'); fake.classList.remove('open'); }
    });
    return { value: function () { return st.val; }, setValue: function (v) { st.val = v; $('.v', fake).textContent = v || opts.placeholder || '请选择'; $('.v', fake).classList.toggle('ph', !v); } };
  };

  /* ---------------- 全局事件委托 ---------------- */
  document.addEventListener('click', function (e) {
    if (UI._rowMenu && !e.target.closest('.xc-rowmenu')) UI.closeRowMenu();
    var t = e.target.closest('[data-act]');
    if (t) {
      if (t.tagName === 'SELECT' || t.tagName === 'TEXTAREA') return;
      if (t.tagName === 'INPUT' && t.type !== 'checkbox' && t.type !== 'radio') return;
      var isCheck = t.tagName === 'INPUT';
      e.stopPropagation();
      if (!isCheck) e.preventDefault();
      APP.dispatch(t.dataset.act, Object.assign({}, t.dataset), e);
      if (UI._rowMenu && t.closest('.xc-rowmenu')) UI.closeRowMenu();
      return;
    }
    // 下拉开合
    var dropBtn = e.target.closest('.xc-drop > [data-drop], .xc-drop > .xc-btn');
    if (dropBtn) { e.stopPropagation(); var m = $('.xc-dropmenu', dropBtn.parentNode); $$('.xc-dropmenu.open').forEach(function (x) { if (x !== m) x.classList.remove('open'); }); if (m) m.classList.toggle('open'); return; }
    if (!e.target.closest('.xc-dropmenu')) $$('.xc-dropmenu.open').forEach(function (x) { x.classList.remove('open'); });
    if (!e.target.closest('.xc-pop') && !e.target.closest('.xc-q')) $$('.xc-pop.open').forEach(function (x) { x.classList.remove('open'); });
    if (!e.target.closest('.xc-treepick')) $$('.xc-treepick.open').forEach(function (x) { x.classList.remove('open'); });
  });
  document.addEventListener('change', function (e) {
    var t = e.target.closest('[data-change]'); if (t) APP.dispatch(t.dataset.change, Object.assign({}, t.dataset), e);
  });
  document.addEventListener('input', function (e) {
    var t = e.target.closest('[data-input]'); if (t) APP.dispatch(t.dataset.input, Object.assign({}, t.dataset), e);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if ($('#modalMask').classList.contains('on')) UI.close(); else if ($('#drawerMask').classList.contains('on')) UI.closeDrawer(); } });

  APP.on('modal-close', function () { UI.close(); });
  APP.on('drawer-close', function () { UI.closeDrawer(); });
  APP.on('modal-max', function () { $('#modalBox').classList.toggle('full'); });
  APP.on('noop', function () {});
  APP.on('toast', function (ds) { UI.toast(ds.msg || '操作成功', ds.type || 'ok'); });
  APP.on('note-toggle', function () { var p = $('#notePanel'); if (p) p.classList.toggle('on'); });
  APP.on('note-close', function () { var p = $('#notePanel'); if (p) p.classList.remove('on'); });
  APP.on('note-tab', function (ds) { UI._noteTab = ds.v; UI.notePaint(); });
  $('#modalMask').addEventListener('click', function (e) { if (e.target === this) UI.close(); });
  $('#drawerMask').addEventListener('click', function () { UI.closeDrawer(); });

  /* ---------------- 外壳渲染 ---------------- */
  var TOPMENU = ['工作台'];
  var TABS = ['调度工单-详情', '设备台账'];
  var SIDE = [
    { g: '设备管理', items: [['设备台账', '▦'], ['设备组管理', '▩'], ['零部件管理', '⚙']] },
    { g: '日常消防管理', items: [['设备巡检', '◎']] },
    { g: '原型预览', items: [['移动端原型', '▣']] }
  ];
  // 超期设备 / 二维码打印记录 / 导出记录 / 设备运行诊断 / 移动端原型等功能保留，
  // 但不单独占左侧菜单，改由页面内入口（工具条下拉、面包屑、详情下钻）进入。
  var SIDE_PAGE = { '设备台账': 'ledger', '设备组管理': 'groups', '零部件管理': 'parts', '超期设备': 'overdue', '设备运行诊断': 'diagnosis', '二维码打印记录': 'printlog', '导出记录': 'exportlog', '移动端原型': 'mobile' };
  var CRUMB = { ledger: ['工作台', '设备管理', '设备台账'], detail: ['工作台', '设备管理', '设备台账', '设备详情'], inspection: ['工作台', '设备管理', '设备巡检'], groups: ['工作台', '设备管理', '设备组管理'], parts: ['工作台', '设备管理', '零部件管理'], overdue: ['平台配置', '项目配置', '超期设备'], printlog: ['工作台', '设备管理', '二维码打印记录'], exportlog: ['工作台', '设备管理', '导出记录'], diagnosis: ['数据报表', '设备运行诊断'], mobile: ['工作台', '设备管理', '移动端原型'] };
  function renderChrome() {
    $('#topMenu').innerHTML = TOPMENU.map(function (t, i) { return '<div class="' + (i === 0 ? 'on' : '') + '" data-act="top-menu" data-name="' + t + '">' + t + (i === 0 ? '<span class="dot"></span>' : '') + '</div>'; }).join('');
    $('#tabBar').innerHTML = TABS.map(function (t) { return '<div class="xc-tab ' + (t === '设备台账' ? 'on' : '') + '">' + t + '<span class="x" data-act="tab-close" data-name="' + t + '">×</span></div>'; }).join('');
    var p = APP.state.page;
    var activeLabel = { ledger: '设备台账', detail: '设备台账', inspection: '设备巡检', groups: '设备组管理', parts: '零部件管理', overdue: '设备台账', printlog: '设备台账', exportlog: '设备台账', diagnosis: '设备台账', mobile: '设备台账' }[p];
    $('#sideMenu').innerHTML = SIDE.map(function (g) {
      return '<div class="grp">' + g.g + '</div>' + g.items.map(function (it) {
        var on = it[0] === activeLabel;
        return '<div class="it ' + (on ? 'on' : '') + '" data-act="side-menu" data-name="' + it[0] + '"><span class="i">' + it[1] + '</span>' + it[0] + (it[2] ? '<span class="n">' + it[2] + '</span>' : '') + '</div>';
      }).join('');
    }).join('');
    var c = CRUMB[p] || ['工作台'];
    $('#crumb').innerHTML = c.map(function (x, i) { return (i ? '<span>›</span>' : '') + (i === c.length - 1 ? '<b>' + x + '</b>' : '<span>' + x + '</span>'); }).join('') +
      '<span class="sp"></span><span class="xc-v46-rulechip" id="noteFab" data-act="note-toggle" title="查看本页业务规则（仅原型查看用，正式系统不显示）">? 规则说明</span>';
  }
  w.renderChrome = renderChrome;
  APP.on('top-menu', function (ds) { UI.toast('顶部一级菜单「' + ds.name + '」沿用现网，原型聚焦设备台账模块'); });
  APP.on('tab-close', function (ds, ev) { if (ds.name === '设备台账') return UI.toast('当前页签不可关闭', 'warn'); var tab = ev.target && ev.target.closest && ev.target.closest('.xc-tab'); if (tab) tab.style.display = 'none'; });
  APP.on('side-menu', function (ds) {
    var p = SIDE_PAGE[ds.name];
    if (p) APP.go(p);
    else if (ds.name === '设备巡检') APP.go('inspection');
    else if (ds.name === '移动端原型') UI.toast('仅查看移动端原型，不属于 PC 端功能', 'info');
    else UI.toast('「' + ds.name + '」为现网菜单，本原型仅做风格对齐，不涉及功能改造', 'info');
  });

  /* 默认页面说明 */
  UI.notes.ledger = {
    page: ['R-03 统计卡、快速发起巡检勾选项、列表状态列、超期预警按同一数据源在同一次刷新内更新。', 'R-04 仅到期情况、巡检状态、工作状态三类字段使用色彩标记，状态一律色彩与文字标签并用。', 'R-11 按钮状态三类：无权限隐藏；缺前置条件置灰并提示原因；无前置要求常驻可用。', 'R-18 页面级规则写入页面说明，控件级规则写入元件说明。'],
    el: ['台账-01 统计卡「?」显示当前生效的风险判定规则，默认 8 张平铺，超出折进「更多指标」。', '台账-02 工具条为「常驻操作区 + 选择态批量操作条」两级，常驻按钮同高 32px、间距 8px、单行不换行。', '台账-03 默认 9 个业务字段列，序号 / 设备名称冻结在左、操作列冻结在右。', '台账-04 项目建筑空间只保留左上角空间树一个主入口，筛选区不再重复显示当前空间路径；默认 5 项，其他条件收进「更多筛选」就地展开。', 'R-02 批量动作门槛 ≥1 台，跨页勾选保留，切换筛选与翻页不清空已选。', 'R-05 v2 二维码三处入口收敛为一个二维码任务：行内取当前行、选择态取已勾选设备、工具条取当前筛选结果，下载 / 打印在弹窗内切换。', '列设置移到列表右上角 ⚙，恢复默认与保存我的方案放在面板顶部；设备画像入口放在列表行内更多与卡片页。']
  };
})(window);
