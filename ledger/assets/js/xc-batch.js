/* ==========================================================================
   xc-batch.js — 4.2 建档与智能录入 / 4.3 批量操作（v3.0）
   ========================================================================== */
(function (w) {
  'use strict';
  var D = w.DB, A = w.APP, U = w.UI, $ = w.$, $$ = w.$$, H = w.h;
  var F = w.FLOW = w.FLOW || {};
  function reg(act, fn) { A.set(act, fn); }
  function opts(arr, v, ph) { return '<option value="">' + H(ph || '请选择') + '</option>' + arr.map(function (x) { return '<option' + (v === x ? ' selected' : '') + '>' + H(x) + '</option>'; }).join(''); }
  function lastPath(v) { var a = String(v || '').split(' / '); return a[a.length - 1]; }

  /* ======================================================================
     v3.0 智能识别：多图增量整合 / 台账字段存在性 / 回填结果单独标记
     默认一次上传的图片全部属于当前这一台设备，图片统一归档到设备照片；
     多个图片识别出多个一样的值只保留一个，不一样的值按独立字段展示；
     台账不存在的字段只展示、不保存、没有勾选框。
     多张图片对应多台设备的场景走「批量导入 / 批量新增」。
     ====================================================================== */
  /* v4.2 意见 11：识别回填统一角标（识别弹窗与回填后表单共用） */
  function aiTag(title) { return '<span class="xc-v42-ai-tag"><i class="xc-ai-flag" title="' + (title || '识别回填') + '">AI</i><span class="xc-v42-ai-txt">识别</span></span>'; }
  var LEDGER_FIELDS = ['设备名称', '规格型号', '生产厂家', '设备编码', '品牌', '投运时间', '到期时间', '安装位置', '责任人', '设备照片'];
  var NAMEPLATE = 'assets/img/nameplate.png';
  /* 识别样例取自 PRD 图 4-29「整机铭牌全景照片」：ZSFZ150 湿式报警阀铭牌 */
  var PHOTO_RESULTS = [
    [{ field: '设备名称', value: '湿式报警阀', conf: '高' }, { field: '规格型号', value: 'ZSFZ150', conf: '高' },
      { field: '生产厂家', value: '恒盾消防科技有限公司', conf: '高' }, { field: '设备编码', value: '2403202', conf: '中' },
      { field: '额定压力', value: '1.6', conf: '高', unit: 'MPa', kind: 'param' },
      { field: '公称通径', value: '150', conf: '高', unit: 'mm', kind: 'param' },
      { field: '执行标准', value: 'GB5135.2-2003', conf: '高', kind: 'param' },
      { field: '出厂日期', value: '2024-05', conf: '中', kind: 'param' },
      { field: '铸件批次', value: 'ZSFZ-2024-A', conf: '低' },
      { field: '设备照片', value: '图4-29 整机铭牌全景照片.jpg', conf: '高' }],
    [{ field: '设备名称', value: '湿式报警阀', conf: '高' }, { field: '品牌', value: '恒盾', conf: '中' },
      { field: '额定流量', value: '40', conf: '中', unit: 'L/s', kind: 'param' },
      { field: '最大工作压力', value: '1.6', conf: '低', unit: 'MPa', kind: 'param' },
      { field: '认证标志', value: 'CCC', conf: '低' },
      { field: '设备照片', value: '铭牌照片 2.jpg', conf: '高' }],
    [{ field: '额定压力', value: '1.6', conf: '高', unit: 'MPa', kind: 'param' },
      { field: '出厂编号', value: '2403202', conf: '高', kind: 'param' },
      { field: '设备照片', value: '铭牌照片 3.jpg', conf: '高' }]
  ];
  function mergeItems(photos) {
    var map = {}, out = [];
    photos.forEach(function (p, pi) {
      (PHOTO_RESULTS[pi % PHOTO_RESULTS.length] || []).forEach(function (x) {
        var key = x.field + '|' + x.value;
        if (!map[key]) {
          var unknown = x.kind !== 'param' && LEDGER_FIELDS.indexOf(x.field) < 0;
          var it = Object.assign({ i: out.length, on: x.conf === '高' && !unknown, ignored: false, unknown: unknown, photos: [p.name], unit: x.unit || '', kind: x.kind || '', variant: 1 }, x);
          map[key] = it; out.push(it);
        } else map[key].photos.push(p.name);
      });
    });
    var byField = {};
    out.forEach(function (x) { (byField[x.field] = byField[x.field] || []).push(x); });
    out.forEach(function (x) { var g = byField[x.field]; if (g.length > 1) x.variant = g.indexOf(x) + 1; });
    return out;
  }
  F.aiRecognize = function (o) {
    o = o || {};
    var prev = U.current;
    var st = {
      photos: (o.photos || [{ name: '图4-29 整机铭牌全景照片.jpg', src: NAMEPLATE }]).slice(),
      zoom: -1, applied: null
    };
    st.items = mergeItems(st.photos);
    function pic(p) { return p.src || NAMEPLATE; }
    function thumb(p, i) {
      return '<div class="xc-photo-item' + (st.zoom === i ? ' on' : '') + '" data-act="ai-zoom" data-i="' + i + '" title="点击放大查看">' +
        '<img src="' + pic(p) + '" alt="' + H(p.name) + '"><span class="nm">' + H(p.name) + '</span>' +
        '<span class="rm" data-act="ai-photodel" data-i="' + i + '">×</span></div>';
    }
    U.modal({
      title: '智能识别 · 待确认回填', width: 'w-lg',
      render: function () {
        var chosen = st.items.filter(function (x) { return x.on && !x.ignored && !x.unknown; }).length;
        var b = '<div class="xc-v40-ai xc-v46-ai">';
        b += '<div class="xc-v46-ai-photos"><div class="xc-v40-cap">识别图片 <span class="xc-tag blue">' + st.photos.length + ' 张</span><span class="sp"></span>' +
          '<span class="xc-v46-phnote">点图片放大查看，识别值在下方清单核对</span></div>' +
          '<div class="xc-photo-strip">' + st.photos.map(thumb).join('') +
          '<div class="xc-upload" data-act="ai-addphoto">＋<div style="font-size:10px">添加图片</div></div></div></div>';
        b += '<div class="xc-v46-ai-hints"><div class="xc-v40-cap">填报提示</div>' +
          '<div class="xc-v40-hint">勾选后点「确认回填」即写入表单，回填字段旁显示 AI 角标；图片同时归档到设备照片。</div>' +
          '<div class="xc-v40-hint">「参数键值」类结果写入设备参数键值列表；「台账不存在」只展示、不保存。</div>' +
          '<div class="xc-v40-hint">默认图片全部属于当前设备；多图同值去重、异值独立候选。多设备请走批量导入 / 批量新增。</div>' +
          '<div class="xc-v40-sum"><span>已勾选 <b>' + chosen + '</b> 项</span><span>参数键值 ' + st.items.filter(function (x) { return x.kind === 'param' && x.on && !x.ignored; }).length + ' 项</span>' +
          '<span>图片 ' + st.photos.length + ' 张</span></div></div>';
        if (st.zoom >= 0 && st.photos[st.zoom]) {
          var p = st.photos[st.zoom];
          b += '<div class="xc-v40-zoom xc-v46-zoom"><div class="h"><b>图片放大查看 · ' + H(p.name) + '</b><span class="sp"></span>' +
            '<button class="xc-btn sm" data-act="ai-zoom-close">收起放大图 ×</button></div>' +
            '<img src="' + pic(p) + '" alt="' + H(p.name) + '"></div>';
        }
        b += '<div class="xc-v46-ai-list"><div class="xc-v40-cap">待确认回填 <span class="xc-tag blue">' + st.items.length + ' 项</span><span class="sp"></span>' +
          '<span class="xc-v46-ai-tip">识别值可直接修改，勾选后点「确认回填」写入表单</span></div>' +
          '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th style="width:36px"></th><th>识别值</th><th>目标字段 / 参数键值</th><th>置信度</th><th>来源图片</th><th>操作</th></tr></thead><tbody>' +
          st.items.map(function (x) {
            return '<tr class="' + (x.ignored ? 'bad' : x.unknown ? 'unknown' : '') + '"><td>' +
              (x.unknown ? '<span class="xc-muted">—</span>' : '<input type="checkbox" data-act="ai-toggle" data-i="' + x.i + '" ' + (x.on && !x.ignored ? 'checked' : '') + (x.ignored ? ' disabled' : '') + '>') + '</td>' +
              '<td><div class="xc-v42-ai-val"><input class="xc-inp" style="width:150px;height:24px" data-input="ai-edit" data-i="' + x.i + '" value="' + H(x.value) + '"' + (x.unknown ? ' readonly' : '') + '>' +
              aiTag() + '</div></td>' +
              '<td>' + H(x.field) + (x.kind === 'param' ? '<span class="xc-pill blue">参数键值</span>' : '') +
              (x.variant > 1 ? ' <span class="xc-pill orange">候选 ' + x.variant + '</span>' : '') + (x.unknown ? ' <span class="xc-pill gray">台账不存在</span>' : '') + '</td>' +
              '<td>' + U.tag(x.conf, x.conf === '高' ? 'green' : x.conf === '中' ? 'orange' : 'red') + '</td><td>' + H(x.photos.join('、')) + '</td>' +
              '<td class="ops">' + (x.unknown ? '<span class="xc-muted">不保存</span>' : '<a data-act="ai-ignore" data-i="' + x.i + '">' + (x.ignored ? '恢复' : '忽略') + '</a>') + '</td></tr>';
          }).join('') + '</tbody></table></div></div></div>';
        var f = '<span class="info"></span><span class="sp"></span>' +
          '<button class="xc-btn" data-act="ai-cancel">取消</button>' +
          '<button class="xc-btn pri" ' + (chosen ? '' : 'disabled') + ' data-act="ai-ok">确认回填 ' + chosen + ' 项</button>';
        return { body: b, footer: f };
      }
    });
    reg('ai-zoom', function (ds) { st.zoom = st.zoom === Number(ds.i) ? -1 : Number(ds.i); U.modalRefresh(); });
    reg('ai-zoom-close', function () { st.zoom = -1; U.modalRefresh(); });
    reg('ai-photodel', function (ds) { st.photos.splice(Number(ds.i), 1); st.zoom = -1; st.items = mergeItems(st.photos); U.modalRefresh(); });
    reg('ai-addphoto', function () {
      st.photos.push({ name: '铭牌照片 ' + (st.photos.length + 1) + '.jpg', src: NAMEPLATE });
      st.items = mergeItems(st.photos); U.modalRefresh();
      U.toast('已追加 1 张图片，识别内容按增量整合');
    });
    reg('ai-toggle', function (ds, ev) { st.items[Number(ds.i)].on = ev.target.checked; U.modalRefresh(); });
    reg('ai-edit', function (ds, ev) { st.items[Number(ds.i)].value = ev.target.value; });
    reg('ai-ignore', function (ds) { var x = st.items[Number(ds.i)]; x.ignored = !x.ignored; U.modalRefresh(); });
    reg('ai-cancel', function () { if (prev) { U.current = prev; U.modalRefresh(); } else U.close(); U.toast('已丢弃全部识别结果'); });
    /* v4.0：确认回填后直接返回表单，不再出现第二次确认 */
    reg('ai-ok', function () {
      var chosen = st.items.filter(function (x) { return x.on && !x.ignored && !x.unknown; });
      if (o.onConfirm) o.onConfirm(chosen, st.photos);
      if (prev) { U.current = prev; U.modalRefresh(); } else U.close();
      U.toast('已回填 ' + chosen.length + ' 项，图片已归档到设备照片');
    });
  };

  /* 建档-05 语音录入（v4.2：不弹窗、不关闭原表单，当前页面加透明遮罩） */
  F.voiceInput = function (o) {
    o = o || {};
    var field = o.field || '当前聚焦字段';
    var text = o.text || '设备老化到期更换，现场已完成更换并复核运行正常，安装位置调整为一层大堂东侧。';
    var items = o.result || [{ k: field, v: text }];
    var st = { rec: false, done: false };
    function paint() {
      var host = $('#voiceLayer');
      if (!host) { host = document.createElement('div'); host.setAttribute('id', 'voiceLayer'); document.body.appendChild(host); }
      host.setAttribute('class', 'xc-voice-layer on');
      var b = '<div class="xc-voice-card"><div class="hd"><b>语音录入</b><span class="sp"></span><span class="xc-tag blue">目标：' + H(field) + '</span></div>' +
        '<div class="mic' + (st.rec ? ' rec' : '') + '">🎙</div>' +
        '<div class="st">' + (st.done ? '录音已结束，请核对识别内容与回填结果' : st.rec ? '录音中… 点击「结束录音」查看识别结果' : '点击「开始录音」录入当前字段内容') + '</div>';
      if (st.rec || st.done) {
        b += '<div class="xc-voice-sec">语音识别内容</div><div class="xc-voice-txt">' + H(text) + (st.rec ? '<span class="wave">▌</span>' : '') + '</div>';
      }
      if (st.done) {
        b += '<div class="xc-voice-sec">要回填的结果</div><div class="xc-voice-res">' +
          items.map(function (x) { return '<div class="it"><span>' + H(x.k) + '</span><i>→</i><b>' + H(x.v) + '</b></div>'; }).join('') + '</div>';
      }
      b += '<div class="ft"><span class="sp"></span><button class="xc-btn" data-act="voice-cancel">取消</button>' +
        (st.done ? '<button class="xc-btn pri" data-act="voice-ok">确认回填 ' + items.length + ' 项</button>'
          : '<button class="xc-btn ' + (st.rec ? 'danger' : 'pri') + '" data-act="voice-rec">' + (st.rec ? '结束录音' : '开始录音') + '</button>') + '</div></div>';
      host.innerHTML = b;
    }
    function hide() { var host = $('#voiceLayer'); if (host) { host.setAttribute('class', 'xc-voice-layer'); host.innerHTML = ''; } }
    paint();
    reg('voice-rec', function () {
      if (!st.rec) { st.rec = true; paint(); U.toast('录音中…'); }
      else { st.rec = false; st.done = true; paint(); U.toast('录音已结束，识别内容与待回填结果已生成'); }
    });
    reg('voice-ok', function () {
      hide();
      if (o.onConfirm) o.onConfirm(items, text);
      U.toast('已回填到「' + field + '」，原表单保持打开');
    });
    reg('voice-cancel', function () { hide(); U.toast('已取消录音，丢弃结果'); });
  };

  F.addDevice = function (o) {
    o = o || {};
    var edit = o.editId ? D.byId(o.editId) : null;
    var st = {
      form: edit ? Object.assign({}, edit) : { name: '', mtype: '', ftype: '', code: '', sysGroup: '', dept: '', owner: '', catId: '', catPath: '', model: '', maker: '', brand: '', runDate: D.TODAY, expire: '', lng: '', lat: '', loc: '', project: '云南诺盾消防展会', building: '中鼎大厦C座', floor: '1层', floorKey: 'S11' },
      params: edit ? (edit.params || []).slice() : [], dirty: false, aiCount: 0, copyCount: 0, aiMark: {}, errFields: []
    };
    if (!st.form.project) st.form.project = '云南诺盾消防展会';
    var QUICK = {
      mtype: [
        { label: '点型感烟探测器', id: 'M111', value: '火灾自动报警系统 / 报警设备 / 点型感烟探测器' },
        { label: '手动报警按钮', id: 'M113', value: '火灾自动报警系统 / 报警设备 / 手动报警按钮' },
        { label: '室内消火栓', id: 'M211', value: '消防给水及灭火系统 / 消火栓系统 / 室内消火栓' },
        { label: '洒水喷头', id: 'M223', value: '消防给水及灭火系统 / 自动喷水灭火系统 / 洒水喷头' },
        { label: '应急照明灯', id: 'M311', value: '应急照明与疏散 / 应急照明 / 应急照明灯' }
      ],
      ftype: [
        { label: '消防电源', id: 'F111', value: '建筑消防设施 / 消防供配电设施 / 消防电源' },
        { label: '火灾报警控制器', id: 'F121', value: '建筑消防设施 / 火灾自动报警系统 / 火灾报警控制器' },
        { label: '室内消火栓', id: 'F131', value: '建筑消防设施 / 消防给水设施 / 室内消火栓' },
        { label: '应急照明灯', id: 'F141', value: '建筑消防设施 / 应急照明设施 / 应急照明灯' }
      ],
      catId: [
        { label: '点型感烟探测器', id: 'C211', value: '火灾自动报警系统 / 报警设备 / 点型感烟探测器' },
        { label: '手动报警按钮', id: 'C213', value: '火灾自动报警系统 / 报警设备 / 手动报警按钮' },
        { label: '室内消火栓', id: 'C311', value: '消防给水及灭火系统 / 消火栓系统 / 室内消火栓' },
        { label: '洒水喷头', id: 'C323', value: '消防给水及灭火系统 / 自动喷水灭火系统 / 洒水喷头' },
        { label: '应急照明灯', id: 'C411', value: '应急照明与疏散 / 应急照明 / 应急照明灯' }
      ],
      dept: [
        { label: '机电一组', id: 'D11', value: '工程部 / 机电一组' },
        { label: '消防监控中心', id: 'D21', value: '安全管理部 / 消防监控中心' },
        { label: '巡查组', id: 'D22', value: '安全管理部 / 巡查组' }
      ]
    };
    var HIER = {
      mtype: { tree: D.mtypeTree, flat: D.mtypeFlat, ph: '请选择维保设备类型' },
      ftype: { tree: D.ftypeTree, flat: D.ftypeFlat, ph: '请选择设施类型' },
      catId: { tree: D.catTree, flat: D.catFlat, ph: '请选择设备分类' },
      dept: { tree: D.deptTree, flat: D.deptFlat, ph: '请选择所属部门' }
    };
    function done() { return ['name', 'mtype', 'ftype'].filter(function (k) { return st.form[k]; }).length; }
    /* v4.2 意见 11：回填标识统一为绿色「AI 识别」，放在值录入框右侧 */
    function mk(k) { return st.aiMark[k] ? aiTag() : ''; }
    function fc(k) { return 'ctl' + (st.aiMark[k] ? ' xc-ctl-flag' : ''); }
    function hierField(k, label, req) {
      var v = k === 'catId' ? st.form.catPath : st.form[k];
      return '<div class="xc-fi ' + (req ? 'req' : '') + (st.errFields.indexOf(k) >= 0 ? ' err' : '') + '"><label>' + label + '</label><div class="' + fc(k) + '"><div id="ad-' + k + '"></div>' + mk(k) + '</div></div>';
    }
    function sec(t, right) { return '<div class="xc-form-sec">' + t + '<span class="sp"></span>' + (right || '') + '</div>'; }
    function projects() { return D.spaceTree.map(function (x) { return x.name; }).concat(['测试项目一期工程测试项目']); }
    function buildings() { var p = D.spaceTree.filter(function (x) { return x.name === st.form.project; })[0]; return p ? p.children.map(function (x) { return x.name; }) : ['中鼎大厦C座']; }
    function floors() { var b = buildings().filter(function (x) { return x === st.form.building; })[0] || buildings()[0]; var p = D.spaceTree.filter(function (x) { return x.name === st.form.project; })[0]; var n = p && p.children.filter(function (x) { return x.name === b; })[0]; return n ? n.children.map(function (x) { return x.name; }) : ['1层']; }
    function locOptions() { return (D.pointDict[st.form.floorKey] || []).concat(D.devices.filter(function (d) { return d.floorKey === st.form.floorKey && d.loc; }).map(function (d) { return d.loc; })).filter(function (v, i, a) { return a.indexOf(v) === i; }); }
    U.modal({
      title: edit ? '编辑设备 · ' + edit.name : '新增设备', width: 'w-md',
      onClose: function () { st.dirty = false; },
      render: function () {
        var f = st.form;
        var b = '<div class="xc-form-tools"><button class="xc-btn sm" data-act="ad-ai">📷 上传图片识别</button>' +
          '<button class="xc-btn sm" data-act="ad-voice">🎙 语音录入</button>' +
          '<button class="xc-btn sm" data-act="ad-copy">⧉ 从同类设备复制</button><span class="sp"></span>' +
          '<span class="xc-tag ' + (done() === 3 ? 'green' : 'orange') + '">必填 ' + done() + ' / 3</span>' +
          (st.aiCount ? '<span class="xc-tag green">识别回填 ' + st.aiCount + ' 项</span>' : '') + '</div>';
        b += sec('基础信息');
        b += '<div class="xc-fm tight with-flag">' +
          '<div class="xc-fi req' + (st.errFields.indexOf('name') >= 0 ? ' err' : '') + '"><label>设备名称</label><div class="' + fc('设备名称') + '"><input class="xc-inp" data-input="ad-f" data-k="name" value="' + H(f.name) + '" placeholder="请输入设备名称">' + mk('设备名称') + '</div></div>' +
          hierField('mtype', '维保设备类型', true) +
          hierField('ftype', '设施类型', true) +
          hierField('catId', '设备分类') +
          '<div class="xc-fi"><label>设备编码</label><div class="' + fc('设备编码') + '"><input class="xc-inp" data-input="ad-f" data-k="code" value="' + H(f.code) + '" placeholder="请输入或拍照识别长编码">' + mk('设备编码') + '</div></div>' +
          '<div class="xc-fi"><label>系统分组</label><div class="ctl"><select class="xc-sel" data-input="ad-f" data-k="sysGroup">' + opts(D.sysGroups, f.sysGroup) + '</select></div></div>' +
          hierField('dept', '所属部门') +
          '<div class="xc-fi"><label>责任人</label><div class="' + fc('责任人') + '"><input class="xc-inp" list="adOwners" data-input="ad-f" data-k="owner" value="' + H(f.owner) + '" placeholder="输入姓名搜索或选择"><datalist id="adOwners">' + D.owners.map(function (x) { return '<option value="' + x + '">' + H(x) + '</option>'; }).join('') + '</datalist>' + mk('责任人') + '</div></div>' +
          '</div>';
        b += sec('更多设备资料');
        b += '<div class="xc-fm tight with-flag">' +
          '<div class="xc-fi"><label>规格型号</label><div class="' + fc('规格型号') + '"><input class="xc-inp" data-input="ad-f" data-k="model" value="' + H(f.model) + '">' + mk('规格型号') + '</div></div>' +
          '<div class="xc-fi"><label>生产厂家</label><div class="' + fc('生产厂家') + '"><input class="xc-inp" data-input="ad-f" data-k="maker" value="' + H(f.maker) + '">' + mk('生产厂家') + '</div></div>' +
          '<div class="xc-fi"><label>品牌</label><div class="' + fc('品牌') + '"><input class="xc-inp" data-input="ad-f" data-k="brand" value="' + H(f.brand) + '">' + mk('品牌') + '</div></div>' +
          '<div class="xc-fi"><label>容量 / 单位</label><div class="ctl xc-flex"><input class="xc-inp" data-input="ad-f" data-k="capacity" value="' + H(f.capacity || '') + '" style="width:60%"><select class="xc-sel" data-input="ad-f" data-k="unit" style="width:40%"><option>台</option><option>套</option><option>个</option></select></div></div>' +
          '<div class="xc-fi"><label>投运时间</label><div class="ctl"><input type="date" class="xc-inp" data-input="ad-f" data-k="runDate" value="' + H(f.runDate) + '"></div></div>' +
          '<div class="xc-fi"><label>到期时间</label><div class="ctl"><input type="date" class="xc-inp" data-input="ad-f" data-k="expire" value="' + H(f.expire) + '"></div></div>' +
          '<div class="xc-fi wide"><label>设备照片</label><div class="ctl xc-flex xc-ctl-flag photos" style="flex-wrap:wrap;gap:8px"><div class="xc-upload" data-act="ad-photo">＋<div style="font-size:10px">上传</div></div>' +
          (st.form.aiPhotos || []).map(function (src) { return '<img class="xc-thumb-sm" src="' + src + '" alt="设备照片" title="识别图片已归档">'; }).join('') +
          (st.form.photo ? aiTag('识别图片已归档 ' + (st.form.aiPhotos || []).length + ' 张') : '') + '</div></div>' +
          '</div>';
        b += sec('设备参数键值', '<button class="xc-btn sm" data-act="ad-param">＋ 添加参数</button>');
        b += '<table class="xc-mini-tbl"><thead><tr><th>参数名称</th><th>参数值</th><th>单位</th><th>参考值上下限</th><th>来源模块</th><th>操作</th></tr></thead><tbody>' +
          (st.params.length ? st.params.map(function (p, i) { return '<tr><td>' + H(p.name) + '</td><td>' + H(p.value) + '</td><td>' + H(p.unit) + '</td><td>' + H(p.ref || '—') + '</td><td><span class="xc-pill blue">' + H(p.source) + '</span>' + (st.aiMark[p.name] ? aiTag() : '') + '</td><td><a data-act="ad-param-del" data-i="' + i + '">移除</a></td></tr>'; }).join('') : '<tr><td colspan="6" class="xc-muted" style="text-align:center">暂无参数项</td></tr>') + '</tbody></table>';
        b += sec('位置信息', '<button class="xc-btn sm" data-act="ad-loc-clear">清除重新选择</button>');
        b += '<div class="xc-fm tight with-flag">' +
          '<div class="xc-fi"><label>项目</label><div class="ctl"><select class="xc-sel" data-change="ad-space" data-k="project">' + projects().map(function (x) { return '<option' + (f.project === x ? ' selected' : '') + '>' + H(x) + '</option>'; }).join('') + '</select></div></div>' +
          '<div class="xc-fi"><label>建筑</label><div class="ctl"><select class="xc-sel" data-change="ad-space" data-k="building">' + buildings().map(function (x) { return '<option' + (f.building === x ? ' selected' : '') + '>' + H(x) + '</option>'; }).join('') + '</select></div></div>' +
          '<div class="xc-fi"><label>楼层</label><div class="ctl"><select class="xc-sel" data-change="ad-space" data-k="floor">' + floors().map(function (x) { return '<option' + (f.floor === x ? ' selected' : '') + '>' + H(x) + '</option>'; }).join('') + '</select></div></div>' +
          '<div class="xc-fi"><label>安装位置</label><div class="' + fc('安装位置') + ' xc-flex"><input class="xc-inp" style="flex:1" list="adLocs" data-input="ad-f" data-k="loc" value="' + H(f.loc) + '" placeholder="可手工输入或搜索已有位置"><datalist id="adLocs">' + locOptions().map(function (x) { return '<option value="' + H(x) + '">'; }).join('') + '</datalist>' +
          '<button class="xc-btn sm" data-act="ad-loc-pick">选择</button><button class="xc-btn sm" data-act="ad-map">📍</button>' + mk('安装位置') + '</div></div>' +
          '<div class="xc-fi"><label>经度</label><div class="ctl"><input class="xc-inp" id="adLng" data-input="ad-coord" data-k="lng" value="' + H(f.lng) + '" placeholder="可粘贴一对数值"></div></div>' +
          '<div class="xc-fi"><label>纬度</label><div class="ctl"><input class="xc-inp" id="adLat" data-input="ad-coord" data-k="lat" value="' + H(f.lat) + '"></div></div>' +
          '</div><div class="xc-flex" style="margin-top:8px"><button class="xc-btn sm" data-act="ad-paste">粘贴一对坐标</button><button class="xc-btn sm" data-act="ad-clear-coord">清除坐标</button></div>' +
          '<div id="coordErr" class="xc-fi errmsg" style="display:none;color:var(--xc-danger);margin-top:6px">经纬度超出范围</div>';
        var ft = '<span class="info"></span><span class="sp"></span>' +
          '<button class="xc-btn" data-act="ad-cancel">取消</button>' +
          '<button class="xc-btn pri" data-act="ad-save">确认</button>';
        return { body: b, footer: ft };
      },
      afterRender: function () {
        Object.keys(HIER).forEach(function (k) {
          var cfg = HIER[k], host = $('#ad-' + k);
          if (!host) return;
          var val = k === 'catId' ? st.form.catPath : st.form[k];
          U.hierPick(host, {
            tree: cfg.tree, flat: cfg.flat, placeholder: cfg.ph, value: val, portal: true, expandLevel: 1,
            quick: QUICK[k],
            onSelect: function (x, path) {
              if (k === 'catId') { st.form.catId = x ? x.id : ''; st.form.catPath = path; }
              else st.form[k] = path;
              st.dirty = true; U.toast('已锁定「' + path + '」');
            }
          });
        });
      }
    });
    function lock(k, v, id) {
      if (k === 'catId') { st.form.catId = id; st.form.catPath = v; }
      else st.form[k] = v;
      st.dirty = true; U.toast('已锁定「' + v + '」'); U.modalRefresh();
    }
    reg('ad-quick', function (ds) { lock(ds.k, ds.v, ds.id); });
    reg('ad-f', function (ds, ev) { st.form[ds.k] = ev.target.value; st.dirty = true; st.errFields = st.errFields.filter(function (k) { return k !== ds.k; }); });
    reg('ad-space', function (ds, ev) {
      var f = st.form; f[ds.k] = ev.target.value;
      if (ds.k === 'project') { f.building = buildings()[0] || ''; }
      var bs = buildings(); if (bs.indexOf(f.building) < 0) f.building = bs[0] || '';
      var fl = floors(); if (fl.indexOf(f.floor) < 0) f.floor = fl[0] || '';
      var p = D.spaceTree.filter(function (x) { return x.name === f.project; })[0];
      var bn = p && p.children.filter(function (x) { return x.name === f.building; })[0];
      var fn = bn && bn.children.filter(function (x) { return x.name === f.floor; })[0];
      f.floorKey = fn ? fn.id : '';
      if (!fl.length) f.loc = '';
      U.modalRefresh();
    });
    reg('ad-loc-clear', function () {
      st.form.project = ''; st.form.building = ''; st.form.floor = ''; st.form.floorKey = ''; st.form.loc = '';
      U.modalRefresh(); U.toast('已清除空间条件，可重新选择项目 / 建筑 / 楼层');
    });
    reg('ad-loc-pick', function () {
      var arr = locOptions();
      U.drawer({ title: '选择安装位置', width: 'w-md',
        body: '<div class="xc-flex" style="margin-bottom:8px"><input class="xc-inp" style="width:220px" data-input="ad-loc-kw" placeholder="搜索或输入新位置"><button class="xc-btn sm" data-act="ad-loc-custom">使用自定义位置</button></div>' +
          '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th>位置名称</th><th>所属空间</th><th>操作</th></tr></thead><tbody>' +
          (arr.length ? arr.map(function (x) { return '<tr><td>' + H(x) + '</td><td>' + H(st.form.project + ' / ' + st.form.building + ' / ' + st.form.floor) + '</td><td class="ops"><a data-act="ad-loc-choose" data-v="' + H(x) + '">选择</a></td></tr>'; }).join('') : '<tr><td colspan="3">' + U.empty('暂无候选位置，可直接输入自定义位置') + '</td></tr>') + '</tbody></table></div>',
        footer: '<button class="xc-btn" data-act="drawer-close">关闭</button>' });
    });
    reg('ad-loc-kw', function (ds, ev) { st.locKw = ev.target.value; });
    reg('ad-loc-choose', function (ds) { st.form.loc = ds.v; U.closeDrawer(); U.modalRefresh(); U.toast('已选择安装位置：' + ds.v); });
    reg('ad-loc-custom', function () { st.form.loc = st.locKw || '自定义位置'; U.closeDrawer(); U.modalRefresh(); U.toast('已使用自定义位置'); });
    reg('ad-coord', function (ds, ev) {
      var v = ev.target.value, k = ds.k;
      if (v && v.indexOf(',') >= 0) { var a = v.split(/[,，\s]+/).filter(Boolean); $('#adLng').value = a[0]; $('#adLat').value = a[1] || ''; st.form.lng = a[0]; st.form.lat = a[1] || ''; U.toast('已自动拆分到经度、纬度'); return; }
      st.form[k] = v;
      var bad = (k === 'lng' && v && (Number(v) < -180 || Number(v) > 180)) || (k === 'lat' && v && (Number(v) < -90 || Number(v) > 90));
      ev.target.classList.toggle('err', !!bad); $('#coordErr').style.display = bad ? 'block' : 'none';
      if (bad) U.toast('经纬度超出范围', 'warn');
    });
    reg('ad-map', function () { F.mapPick(function (lng, lat) { st.form.lng = lng; st.form.lat = lat; U.modalRefresh(); U.toast('确定选点已回写经纬度'); }); });
    reg('ad-paste', function () { st.form.lng = '102.712345'; st.form.lat = '25.045678'; U.modalRefresh(); U.toast('已按同点位字典继承并人工确认'); });
    reg('ad-clear-coord', function () { st.form.lng = ''; st.form.lat = ''; U.modalRefresh(); U.toast('已清除坐标'); });
    reg('ad-photo', function () { U.toast('已选择铭牌照片，进入识别'); F.aiRecognize({ onConfirm: applyAI }); });
    reg('ad-ai', function () { F.aiRecognize({ onConfirm: applyAI }); });
    reg('ad-voice', function () {
      var text = '新增一台湿式报警阀，规格型号 ZSFZ150，生产厂家恒盾消防科技有限公司，安装位置一层大堂东侧。';
      var items = [{ k: '设备名称', v: '湿式报警阀' }, { k: '规格型号', v: 'ZSFZ150' },
        { k: '生产厂家', v: '恒盾消防科技有限公司' }, { k: '安装位置', v: '一层大堂东侧' }];
      F.voiceInput({ field: '设备资料', text: text, result: items, onConfirm: function (its) {
        its.forEach(function (x) {
          var k = { '设备名称': 'name', '规格型号': 'model', '生产厂家': 'maker', '安装位置': 'loc' }[x.k];
          if (k) { st.form[k] = x.v; st.aiMark[x.k] = true; }
        });
        st.aiCount += its.length; U.modalRefresh();
      } });
    });
    function applyAI(items, photos) {
      st.aiCount += items.length;
      items.forEach(function (x) {
        var map = { '设备名称': 'name', '规格型号': 'model', '生产厂家': 'maker', '设备编码': 'code', '品牌': 'brand', '安装位置': 'loc', '责任人': 'owner' };
        if (map[x.field]) { st.form[map[x.field]] = x.value; st.aiMark[x.field] = x.value; }
        else if (x.kind === 'param' || (LEDGER_FIELDS.indexOf(x.field) >= 0 && x.field !== '设备照片')) {
          var nm = x.field + (x.variant > 1 ? '（候选' + x.variant + '）' : '');
          if (st.params.some(function (p) { return p.name === nm; })) U.toast('参数名称重复：已按合并处理', 'info');
          else st.params.push({ name: nm, value: x.value, unit: x.unit || '', ref: '', source: '铭牌识别', ai: true });
          st.aiMark[x.field] = x.value; st.aiMark[nm] = x.value;
        }
      });
      st.form.photo = (photos || []).length;
      st.form.aiPhotos = (photos || []).map(function (p) { return p.src || NAMEPLATE; });
    }
    reg('ad-param', function () { st.params.push({ name: '额定功率', value: '5', unit: 'kW', ref: '4~6', source: '手工添加' }); U.modalRefresh(); });
    reg('ad-param-del', function (ds) { st.params.splice(Number(ds.i), 1); U.modalRefresh(); });
    reg('ad-copy', function () {
      var miss = ['mtype', 'ftype'].filter(function (k) { return !st.form[k]; });
      if (miss.length) {
        st.errFields = miss; U.modalRefresh();
        return U.toast('请先选择维保设备类型和设施类型（已用红框标出）', 'warn');
      }
      st.errFields = [];
      F.copyFromDevice(st.form, function (fields, params) {
        fields.forEach(function (x) { st.form[x.key] = x.value; });
        params.forEach(function (p) { if (!st.params.some(function (q) { return q.name === p.name; })) st.params.push(Object.assign({ source: '同类设备复制' }, p)); });
        st.copyCount = fields.length; U.modalRefresh(); U.toast('已确认带出 ' + fields.length + ' 项');
      });
    });
    reg('ad-cancel', function () {
      U.modal({ title: '取消新增设备', width: 'w-sm', body: '<div class="xc-tip warn"><span class="i">!</span><span>已填写的内容将不保存，确认取消？</span></div>', footer: '<button class="xc-btn" data-act="modal-close">继续编辑</button><button class="xc-btn pri" data-act="ad-cancel-ok">确认取消</button>' });
      reg('ad-cancel-ok', function () { U.close(); U.toast('已取消，表单内容未保存'); });
    });
    reg('ad-save', function () {
      var f = st.form;
      var miss = ['name', 'mtype', 'ftype'].filter(function (k) { return !f[k]; });
      if (miss.length) { st.errFields = miss; U.modalRefresh(); return U.toast('请填写红框标出的必填项：' + miss.map(function (k) { return { name: '设备名称', mtype: '维保设备类型', ftype: '设施类型' }[k]; }).join('、'), 'warn'); }
      st.errFields = [];
      if (edit) { Object.assign(edit, f, { params: st.params }); U.toast('已保存编辑，统计卡与列表同源刷新'); }
      else {
        var d = Object.assign({ id: 'DEV' + (2000 + D.devices.length), code: f.code || 'XF-' + String(20261000 + D.devices.length), catName: f.catPath || f.mtype, catPath: f.catPath || f.mtype, catId: f.catId || '', workStatus: '正常', posCfg: f.loc ? '已配置' : '待确认', building: f.building, floor: f.floor, floorKey: f.floorKey, loc: f.loc, owner: f.owner, prodDate: D.shift(-300), cycle: '月检', alarms: 0, replaceCnt: 0, repairCnt: 0, lastAbnormal: false, groupIds: [], params: st.params, docs: [], parts: [], tags: [] }, f);
        D.devices.unshift(d); U.toast('新增设备成功：' + d.name + '（编号 ' + d.code + '）');
      }
      U.close(); A.refresh();
    });
  };

  /* 建档-02 地图选点弹窗 */
  F.mapPick = function (cb) {
    U.modal({ title: '选择位置（地图选点）', width: 'w-md', tag: '仅室外 · 与地图配置共用坐标系与越界校验',
      body: '<div class="xc-tip"><span class="i">i</span><span>室内与地下停车场地图选点不可靠，不强制获取坐标；只记录文字位置。地图服务不可用时保留已填位置文字与已有坐标、不影响保存。</span></div>' +
        '<div style="height:220px;background:linear-gradient(135deg,#e9f1e6,#dce9f5);border:1px solid var(--xc-border);border-radius:3px;position:relative;cursor:crosshair" data-act="map-click"><div style="position:absolute;left:48%;top:44%;color:var(--xc-danger);font-size:22px">📍</div><div style="position:absolute;bottom:8px;left:8px" class="xc-pill">点击地图选择点位</div></div>' +
        '<div class="xc-fm" style="margin-top:12px"><div class="xc-fi"><label>经度</label><div class="ctl"><input class="xc-inp" id="mpLng" value="102.712345"></div></div><div class="xc-fi"><label>纬度</label><div class="ctl"><input class="xc-inp" id="mpLat" value="25.045678"></div></div></div>',
      footer: '<button class="xc-btn" data-act="ad-map-clear">清除坐标</button><span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="ad-map-ok">确定选点</button>' });
    reg('map-click', function () { U.toast('已选点；精度不足会给中文提示，需人工确认'); });
    reg('ad-map-ok', function () { U.close(); cb($('#mpLng') ? $('#mpLng').value : '102.712345', '25.045678'); });
    reg('ad-map-clear', function () { U.close(); U.toast('已清除坐标'); });
  };

  /* 建档-03 从同类设备复制（v3.0：先按维保设备类型 + 设施类型，叠加项目条件） */
  F.copyFromDevice = function (form, cb) {
    var mk = lastPath(form.mtype), fk = lastPath(form.ftype);
    var st = { src: null, kw: '', mode: {}, project: '' };
    var fields = [
      { key: 'sysGroup', label: '系统分组' }, { key: 'dept', label: '所属部门' }, { key: 'model', label: '规格型号' },
      { key: 'maker', label: '生产厂家' }, { key: 'brand', label: '品牌' }, { key: 'runDate', label: '投运时间' },
      { key: 'building', label: '所属建筑' }, { key: 'lng', label: '经度' }, { key: 'lat', label: '纬度' }
    ];
    function pool() {
      var base = D.devices.filter(function (d) {
        return (String(d.mtype).indexOf(mk) >= 0 || String(d.catName).indexOf(mk) >= 0) &&
          (String(d.ftype).indexOf(fk) >= 0 || String(d.sysGroup).indexOf(fk) >= 0);
      });
      if (!base.length) base = D.devices.filter(function (d) { return String(d.mtype).indexOf(mk) >= 0 || String(d.catName).indexOf(mk) >= 0; });
      if (!base.length) base = D.devices.slice();
      if (st.project) base = base.filter(function (d) { return st.project === '云南诺盾消防展会' ? d.building === '中鼎大厦C座' : String(d.building).indexOf(st.project) >= 0 || String(d.loc).indexOf(st.project) >= 0; });
      return base.slice(0, 12);
    }
    var PROJECTS = ['不限项目', '云南诺盾消防展会', '昆明医科大学第二附属医院'];
    U.modal({
      title: '从同类设备复制', width: 'w-lg', tag: '同维保设备类型 + 同设施类型 · 可叠加项目',
      render: function () {
        var cand = pool(), list = cand.filter(function (d) { return (d.name + d.code).indexOf(st.kw) >= 0; });
        var b = '<div class="xc-flex" style="margin-bottom:8px;flex-wrap:wrap"><span class="xc-tag blue">维保设备类型：' + H(mk) + '</span><span class="xc-tag blue">设施类型：' + H(fk) + '</span>' +
          '<span class="xc-muted">项目</span><select class="xc-sel" style="width:180px" data-change="cp-project">' + PROJECTS.map(function (x) { return '<option' + (st.project === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' +
          '<span class="xc-muted">匹配 ' + cand.length + ' 台</span></div>';
        b += '<div class="xc-sec-title">选择源设备 <span class="sp"></span><input class="xc-inp" style="width:200px" id="cpKw" data-input="cp-kw" placeholder="按设备名称 / 编号搜索" value="' + H(st.kw) + '"></div>' +
          '<div class="xc-tbl-wrap" style="max-height:180px;margin-bottom:12px"><table class="xc-tbl"><thead><tr><th></th><th>设备名称</th><th>编号</th><th>维保设备类型</th><th>设施类型</th><th>厂商</th><th>型号</th><th>建筑楼层</th><th>安装位置</th></tr></thead><tbody>' +
          (list.length ? list.map(function (d) { return '<tr><td><input type="radio" name="cpSrc" data-change="cp-src" data-id="' + d.id + '" ' + (st.src === d.id ? 'checked' : '') + '></td><td>' + H(d.name) + '</td><td>' + H(d.code) + '</td><td>' + H(d.mtype) + '</td><td>' + H(d.ftype) + '</td><td>' + H(d.maker) + '</td><td>' + H(d.model) + '</td><td>' + H(d.building + '/' + d.floor) + '</td><td>' + H(d.loc) + '</td></tr>'; }).join('') : '<tr><td colspan="9">' + U.empty('当前条件下暂无同类型设备') + '</td></tr>') + '</tbody></table></div>';
        if (st.src) {
          var s = D.byId(st.src);
          b += '<div class="xc-sec-title">带出预览</div>' +
            '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th>字段名</th><th>源值</th><th>目标字段当前值</th><th>处理方式</th></tr></thead><tbody>' +
            fields.filter(function (f) { return s[f.key]; }).map(function (f) {
              var cur = form[f.key] || '', m = st.mode[f.key] || (cur ? '保留已填' : '带出');
              return '<tr><td>' + f.label + '</td><td>' + H(s[f.key]) + '<span class="xc-source">同类设备复制</span></td><td>' + H(cur || '—') + '</td><td><select class="xc-sel" style="height:24px" data-change="cp-mode" data-k="' + f.key + '">' + ['保留已填', '带出', '用源值替换'].map(function (x) { return '<option' + (m === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></td></tr>';
            }).join('') + '</tbody></table></div>';
        }
        var n = st.src ? fields.filter(function (f) { var s = D.byId(st.src); return s[f.key] && (st.mode[f.key] || (form[f.key] ? '保留已填' : '带出')) !== '保留已填'; }).length : 0;
        return { body: b, footer: '<span class="info"></span><span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" ' + (n ? '' : 'disabled') + ' data-act="cp-ok">确认带出 ' + n + ' 项</button>' };
      }
    });
    reg('cp-project', function (ds, ev) { st.project = ev.target.value === '不限项目' ? '' : ev.target.value; st.src = null; U.modalRefresh(); });
    reg('cp-kw', function (ds, ev) { st.kw = ev.target.value; U.modalRefresh(); var i = $('#cpKw'); if (i) { i.focus(); i.setSelectionRange(st.kw.length, st.kw.length); } });
    reg('cp-src', function (ds, ev) { if (ev.target.checked) { st.src = ds.id; st.mode = {}; U.modalRefresh(); } });
    reg('cp-mode', function (ds, ev) { st.mode[ds.k] = ev.target.value; U.modalRefresh(); });
    reg('cp-ok', function () {
      var s = D.byId(st.src); if (!s) return U.toast('请先选择源设备', 'warn');
      var out = fields.filter(function (f) { return s[f.key] && (st.mode[f.key] || (form[f.key] ? '保留已填' : '带出')) !== '保留已填'; }).map(function (f) { return { key: f.key, value: s[f.key] }; });
      U.close(); cb(out, (s.params || []).map(function (p) { return Object.assign({}, p, { source: '同类设备复制' }); }));
    });
  };

  /* ======================================================================
     批量-01 批量新增设备与编号预览
     ====================================================================== */
  /* ======================================================================
     批量-01 批量新增设备（v2.1 重设计：方式页签 + 就地录入 + 常驻预览清单）
     ====================================================================== */
  F.batchAdd = function () {
    var WAYS = ['拍照识别建档', '编号快速生成'];
    var IMGS = ['assets/img/nameplate.png', 'assets/img/ai-result.png'];
    /* 每张图片对应一台设备的识别结果；识别结果列表一次展示全部图片的全部识别字段 */
    var SHOT_FIELDS = [
      [['设备名称', '消防应急电源', '高'], ['规格型号', 'JB-QTL-AI01', '高'], ['设备编码', 'XF2026121600098734201', '中'], ['防护等级', 'IP65', '低']],
      [['设备名称', '点型感烟探测器', '高'], ['规格型号', 'JTY-GD-AI02', '高'], ['设备编码', 'XF2026121600098734202', '高'], ['生产厂家', '昆明安消科技', '中']],
      [['设备名称', '室内消火栓', '高'], ['规格型号', 'SN65-A', '中'], ['设备编码', 'XF2026121600098734203', '低'], ['安装位置', '一层大堂东侧', '中']]
    ];
    var FIELD_KEY = { '设备名称': 'name', '设备编码': 'code', '规格型号': 'model', '生产厂家': 'maker', '安装位置': 'loc' };
    function shot(i) {
      var f = SHOT_FIELDS[i % SHOT_FIELDS.length].map(function (x) { return { field: x[0], value: x[1], conf: x[2] }; });
      return { id: 'SHOT' + i, name: '铭牌照片 ' + (i + 1) + '.jpg', src: IMGS[i % IMGS.length], fields: f };
    }
    var st = { way: WAYS[0], rows: [], shots: [], active: 0,
      prefix: 'XF-2026', start: '0001', count: 6, pasteShow: false };
    function fieldOf(sh, name) { var x = sh.fields.filter(function (f) { return f.field === name; })[0]; return x ? x.value : ''; }
    function shotRow(sh) {
      return { id: 'DRAFT' + Date.now() + Math.random().toString(36).slice(2, 6), shotId: sh.id, shotName: sh.name,
        src: '拍照识别建档', fields: sh.fields.slice(), name: fieldOf(sh, '设备名称'), code: fieldOf(sh, '设备编码'),
        model: fieldOf(sh, '规格型号'), maker: fieldOf(sh, '生产厂家'), loc: fieldOf(sh, '安装位置'),
        cat: '', expire: '', status: '待补', mark: '识别带入' };
    }
    st.shots = [shot(0), shot(1), shot(2)];
    /* v4.2：预览清单打开即为全部设备的预览，不是当前选中图片的单条预览 */
    st.rows = st.shots.map(shotRow);
    function allFields() {
      var a = [];
      st.shots.forEach(function (sh) { sh.fields.forEach(function (f) { if (a.indexOf(f.field) < 0) a.push(f.field); }); });
      return a;
    }
    function rowVal(r, f) {
      var x = (r.fields || []).filter(function (q) { return q.field === f; })[0];
      if (x) return x.value;
      var k = FIELD_KEY[f];
      return k && r[k] ? r[k] : '';
    }
    function makeRows(n, src) {
      var arr = [], base = Number(st.start) || 1;
      for (var i = 0; i < n; i++) arr.push({
        id: 'DRAFT' + Date.now() + Math.random().toString(36).slice(2, 6), shotId: '', shotName: '—', src: src, fields: [],
        name: '', code: st.prefix + '-' + String(base + i).padStart(4, '0'),
        cat: '', loc: '', expire: '', maker: '', model: '', status: '待补', mark: '系统生成'
      });
      return arr;
    }
    function dupInfo() {
      var withDb = st.rows.filter(function (r) { return r.code && D.devices.some(function (d) { return d.code === r.code; }); }).length;
      var seen = {}, inBatch = 0;
      st.rows.forEach(function (r) { if (r.code && seen[r.code] != null) inBatch++; else if (r.code) seen[r.code] = 1; });
      return { db: withDb, batch: inBatch, total: withDb + inBatch };
    }
    function rowDup(r, i) {
      if (r.code && D.devices.some(function (d) { return d.code === r.code; })) return true;
      return st.rows.some(function (x, j) { return j < i && x.code && x.code === r.code; });
    }
    function activeShot() { return st.shots[st.active] || st.shots[0]; }
    function inputArea() {
      if (st.way !== '拍照识别建档') {
        return '<div class="xc-fm with-flag"><div class="xc-fi"><label>编号前缀</label><div class="ctl"><input class="xc-inp" id="baPrefix" value="' + H(st.prefix) + '"></div></div>' +
          '<div class="xc-fi"><label>起始编号</label><div class="ctl"><input class="xc-inp" id="baStart" value="' + H(st.start) + '"></div></div>' +
          '<div class="xc-fi req"><label>创建数量</label><div class="ctl"><input type="number" class="xc-inp" id="baCount" value="' + st.count + '"></div></div></div>';
      }
      return '<div class="xc-sec-title">识别图片 <span class="xc-tag blue">' + st.shots.length + ' 张</span><span class="sp"></span><span class="sub">点击图片可定位下方清单中对应的设备行</span></div>' +
        '<div class="xc-v42-ba-shots">' + st.shots.map(function (x, i) {
          return '<div class="xc-ba-shot' + (i === st.active ? ' on' : '') + '" data-act="ba-shot" data-i="' + i + '" title="点击定位该台设备的清单行">' +
            '<img src="' + x.src + '" alt="' + H(x.name) + '"><span class="nm">' + H(x.name) + '</span>' +
            (i === st.active ? '<span class="ck">✓ 已选中</span>' : '') +
            '<span class="rm" data-act="ba-imgdel" data-i="' + i + '">×</span></div>';
        }).join('') + '<div class="xc-upload" data-act="ba-imgadd" title="追加一台设备的铭牌图片">＋<div style="font-size:10px">追加图片</div></div></div>';
    }
    function lowConf(r) { return (r.fields || []).some(function (f) { return f.conf === '低'; }); }
    function shotIndexOf(id) {
      for (var i = 0; i < st.shots.length; i++) if (st.shots[i].id === id) return i;
      return -1;
    }
    function preview() {
      var d = dupInfo(), fs = allFields();
      var b = '<div class="xc-form-sec">设备清单 <span class="xc-tag blue">' + st.rows.length + ' 台</span>' +
        '<span class="xc-muted" style="font-weight:400;margin-left:8px">全部识别字段可直接编辑</span><span class="sp"></span>' +
        '<button class="xc-btn sm" data-act="ba-rowadd">＋ 新增一行</button>' +
        '<button class="xc-btn sm" data-act="ba-removesel">移除所选</button>' +
        '<button class="xc-btn sm" data-act="ba-fill2">某列统一填充</button></div>';
      if (!st.rows.length) return b + U.empty('点上方「＋ 新增一行」或追加识别图片后生成清单');
      if (d.total) b += '<div class="xc-tip err"><span class="i">!</span><span>编号两级查重：' + d.db + ' 行与台账已有编号重复，' + d.batch + ' 行与本批其他行重复；请修改后再创建。</span></div>';
      b += '<div class="xc-tbl-wrap" style="max-height:300px"><table class="xc-tbl xc-v42-ba-tbl"><thead><tr><th style="width:30px"></th><th>行号</th><th>来源图片</th>' +
        fs.map(function (f) { return '<th>' + H(f) + '</th>'; }).join('') +
        '<th>置信度</th><th>行状态</th><th>操作</th></tr></thead><tbody>' +
        st.rows.map(function (r, i) {
          var dup = rowDup(r, i), cls = [];
          if (dup) cls.push('bad');
          if (i === st.active) cls.push('on');
          var si = shotIndexOf(r.shotId);
          return '<tr class="' + cls.join(' ') + '"><td><input type="checkbox" data-act="ba-sel" data-i="' + i + '"></td><td>' + (i + 1) + '</td>' +
            '<td>' + (si >= 0 ? '<a class="lk" data-act="ba-locate" data-i="' + si + '">' + H(r.shotName) + '</a>' : H(r.shotName)) + '</td>' +
            fs.map(function (f) {
              var v = rowVal(r, f);
              return '<td><input class="xc-inp" style="height:24px;min-width:120px" data-input="ba-cell" data-i="' + i + '" data-k="' + H(f) + '" value="' + H(v) + '" placeholder="—"></td>';
            }).join('') +
            '<td>' + U.tag(lowConf(r) ? '需核对' : '可用', lowConf(r) ? 'orange' : 'green') + '</td>' +
            '<td>' + (dup ? U.tag('编号重复', 'red') : r.status === '待补' ? U.tag('待补', 'orange') : U.tag('可创建', 'green')) + '<span class="xc-source">' + H(r.mark) + '</span></td>' +
            '<td class="ops"><a data-act="ba-row-remove" data-i="' + i + '">移除</a></td></tr>';
        }).join('') + '</tbody></table></div>';
      return b;
    }
    U.modal({
      title: '批量新增设备', width: 'w-xl',
      render: function () {
        var d = dupInfo();
        var b = '<div class="xc-subtabs" style="margin-bottom:10px">' + WAYS.map(function (x) {
          return '<div class="t ' + (st.way === x ? 'on' : '') + '" data-act="ba-way" data-v="' + x + '">' + x + '</div>';
        }).join('') + '<span class="sp"></span><span class="xc-tag orange">当前：' + H(st.way) + '</span></div>';
        b += inputArea();
        b += preview();
        var f = '<span class="info"></span><span class="sp"></span>' +
          '<button class="xc-btn" data-act="modal-close">取消</button>' +
          '<button class="xc-btn pri" ' + (st.rows.length && !d.total ? '' : 'disabled') + ' data-act="ba-create">确认创建 ' + st.rows.length + ' 台</button>';
        return { body: b, footer: f };
      }
    });
    reg('ba-way', function (ds) { st.way = ds.v; U.modalRefresh(); });
    reg('ba-shot', function (ds) { st.active = Number(ds.i); U.modalRefresh(); });
    reg('ba-locate', function (ds) { st.active = Number(ds.i); U.modalRefresh(); U.toast('已定位到该图片对应的设备行'); });
    reg('ba-imgdel', function (ds) {
      if (st.shots.length <= 1) return U.toast('至少保留 1 张识别图片', 'warn');
      var i = Number(ds.i), id = st.shots[i].id;
      st.shots.splice(i, 1);
      st.rows = st.rows.filter(function (r) { return r.shotId !== id; });
      st.active = Math.min(st.active, st.shots.length - 1);
      U.modalRefresh(); U.toast('已移除图片及其预览行');
    });
    reg('ba-imgadd', function () {
      var sh = shot(st.shots.length);
      st.shots.push(sh); st.rows.push(shotRow(sh)); st.active = st.shots.length - 1;
      U.modalRefresh(); U.toast('已追加 1 张图片，识别结果与预览清单已同步新增该台设备');
    });
    reg('ba-paste', function () { st.pasteShow = true; U.modalRefresh(); U.toast('已从 Excel 粘贴 3 行，按列头匹配字段'); });
    reg('ba-rowadd', function () {
      st.rows = st.rows.concat(makeRows(1, st.way)); st.active = st.rows.length - 1;
      U.modalRefresh(); U.toast('已新增 1 行，可直接编辑清单中的字段');
    });
    reg('ba-rowdel', function () { U.toast('已移除该行'); });
    reg('ba-fill', function () { var c = $('#baFillCol').value, v = $('#baFillVal').value; if (!v) return U.toast('请输入统一填充值', 'warn'); U.toast('已统一填充「' + c + '」'); });
    function genAll() {
      var add = st.shots.filter(function (sh) { return !st.rows.some(function (r) { return r.shotId === sh.id; }); });
      if (!add.length) return U.toast('所有图片都已生成预览行', 'info');
      add.forEach(function (sh) { st.rows.push(shotRow(sh)); });
      U.modalRefresh(); U.toast('已把 ' + add.length + ' 台设备加入预览清单，已跳过已生成的图片');
    }
    reg('ba-gen', function () {
      if (st.way === '编号快速生成') {
        var n = Number($('#baCount') ? $('#baCount').value : st.count);
        if (!n || n <= 0 || !Number.isInteger(n)) return U.toast('请填写大于 0 的创建数量', 'warn');
        st.prefix = $('#baPrefix') ? $('#baPrefix').value : st.prefix;
        st.start = $('#baStart') ? $('#baStart').value : st.start;
        st.count = n;
        st.rows = st.rows.concat(makeRows(n, st.way));
        U.modalRefresh(); U.toast('已生成 ' + n + ' 行编号草稿'); return;
      }
      genAll();
    });
    reg('ba-gen-all', genAll);
    reg('ba-cell', function (ds, ev) {
      var r = st.rows[Number(ds.i)]; if (!r) return;
      var k = FIELD_KEY[ds.k];
      if (k) r[k] = ev.target.value;
      r.fields = r.fields || [];
      var x = r.fields.filter(function (q) { return q.field === ds.k; })[0];
      if (x) { x.value = ev.target.value; x.conf = '高'; }
      else r.fields.push({ field: ds.k, value: ev.target.value, conf: '高' });
      r.mark = '人工修正';
    });
    reg('ba-row-remove', function (ds) { st.rows.splice(Number(ds.i), 1); U.modalRefresh(); });
    reg('ba-sel', function () {});
    reg('ba-removesel', function () {
      var boxes = $$('#modalBody [data-act="ba-sel"]').filter(function (x) { return x.checked; });
      if (!boxes.length) return U.toast('请先勾选要移除的行', 'warn');
      boxes.map(function (b) { return Number(b.dataset.i); }).sort(function (a, b) { return b - a; }).forEach(function (i) { st.rows.splice(i, 1); });
      U.modalRefresh(); U.toast('已移除所选 ' + boxes.length + ' 行');
    });
    reg('ba-fill2', function () {
      U.modal({ title: '某列统一填充', width: 'w-sm',
        body: '<div class="xc-fm"><div class="xc-fi"><label>目标列</label><div class="ctl"><select class="xc-sel" id="bfCol"><option>生产厂家</option><option>规格型号</option><option>到期时间</option><option>安装位置</option></select></div></div><div class="xc-fi"><label>统一值</label><div class="ctl"><input class="xc-inp" id="bfVal" placeholder="请输入"></div></div></div>',
        footer: '<button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="bf-ok">整批填充</button>' });
      reg('bf-ok', function () { var v = $('#bfVal') ? $('#bfVal').value : ''; if (!v) return U.toast('请输入统一值', 'warn'); st.rows.forEach(function (r) { r.mark = '统一填充'; }); U.close(); U.toast('已整列填充'); });
    });
    reg('ba-create', function () {
      if (dupInfo().total) return U.toast('存在重复编号，确认创建不可用', 'warn');
      if (!st.rows.length) return U.toast('请先生成草稿行', 'warn');
      var created = st.rows.map(function (r, i) {
        return { id: 'DEV' + (3000 + D.devices.length + i), name: r.name || '批量新增设备 ' + (i + 1), code: r.code || 'XF-B' + (1000 + i),
          catName: '—', catPath: '—', catId: '', mtype: '—', ftype: '—', workStatus: '正常', expire: r.expire || '',
          building: '中鼎大厦C座', floor: '1层', floorKey: 'S11', loc: r.loc || '', owner: '黄钰琳',
          posCfg: r.loc ? '已配置' : '待确认', prodDate: D.TODAY, runDate: D.TODAY, model: r.model || '', maker: r.maker || '',
          brand: '', sysGroup: D.sysGroups[0], dept: '工程部 / 机电一组', lng: '', lat: '', cycle: '月检',
          alarms: 0, replaceCnt: 0, repairCnt: 0, lastAbnormal: false, groupIds: [], params: [], parts: [], docs: [], tags: [], created: D.TODAY };
      });
      D.devices = created.concat(D.devices);
      var fails = st.rows.length > 4 ? [{ id: 'FAIL1', name: st.rows[st.rows.length - 1].name, code: st.rows[st.rows.length - 1].code, reason: '字典或必填校验不通过', retry: '可重试' }] : [];
      U.close(); U.result({ title: '批量创建执行结果', batch: 'BAT-ADD' + Date.now().toString().slice(-6),
        success: created.filter(function (c) { return !fails.some(function (f) { return f.code === c.code; }); }), fails: fails,
        onClose: function () { A.refresh(); } });
    });
  };

  /* ======================================================================
     v3.0 批量导入：弹窗只显示汇总，具体内容在「导入清单」里体现
     ====================================================================== */
  F.importList = function (o) {
    var st = { page: 1, size: 10, kw: '' };
    function body() {
      var rows = D.importRows.filter(function (r) { return !st.kw || Object.keys(r.cols).some(function (k) { return String(r.cols[k]).indexOf(st.kw) >= 0; }); });
      var pg = Math.min(st.page, Math.max(1, Math.ceil(rows.length / st.size)));
      var shown = rows.slice((pg - 1) * st.size, pg * st.size);
      return '<div class="xc-flex" style="margin-bottom:8px"><input class="xc-inp" style="width:200px" data-input="cl-kw" placeholder="搜索清单内容" value="' + H(st.kw) + '"><span class="sp"></span>' +
        '<span class="xc-tag blue">共 ' + rows.length + ' 行</span><span class="xc-tag red">错误 ' + rows.filter(function (r) { return r.errs.length; }).length + ' 行</span></div>' +
        '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th>行号</th>' + D.TEMPLATE_COLS.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '<th>校验状态</th></tr></thead><tbody>' +
        (shown.length ? shown.map(function (r) {
          return '<tr class="' + (r.errs.length ? 'bad' : '') + '"><td>' + r.no + '</td>' + D.TEMPLATE_COLS.map(function (c) {
            var bad = r.errs.some(function (e) { return e.col === c; });
            return '<td class="' + (bad ? 'xc-red xc-b' : '') + '"' + (bad ? ' title="' + H(r.errs.filter(function (e) { return e.col === c; })[0].msg) + '"' : '') + '>' + H(r.cols[c] || '—') + (bad ? '<span class="xc-pill red">待处理</span>' : '') + '</td>';
          }).join('') + '<td>' + (r.errs.length ? U.tag('阻断', 'red') : U.tag('通过', 'green')) + '</td></tr>';
        }).join('') : '<tr><td colspan="' + (D.TEMPLATE_COLS.length + 2) + '">' + U.empty('未找到匹配行') + '</td></tr>') + '</tbody></table></div>' +
        U.pager(rows.length, pg, st.size, 'cl-pg') +
        '<div class="xc-sec-title" style="margin-top:10px">错误明细（中文定位到行号与列名）</div>' +
        '<table class="xc-mini-tbl"><thead><tr><th>行号</th><th>列名</th><th>错误说明</th></tr></thead><tbody>' +
        D.importRows.reduce(function (a, r) { return a.concat(r.errs.map(function (e) { return { row: r.no, col: e.col, msg: e.msg }; })); }, []).map(function (e) { return '<tr><td>第 ' + e.row + ' 行</td><td>' + e.col + '</td><td>' + H(e.msg) + '</td></tr>'; }).join('') + '</tbody></table>';
    }
    U.drawer({ title: '导入清单 · ' + (o && o.file || '设备台账导入_平台模板.xlsx'), width: 'w-lg', body: body(),
      footer: '<button class="xc-btn" data-act="cl-errdl">下载错误明细</button><span class="sp"></span><button class="xc-btn" data-act="drawer-close">关闭</button>' });
    A.set('cl-kw', function (ds, ev) { st.kw = ev.target.value; st.page = 1; U.drawerBody(body()); });
    A.set('cl-pg', function (ds) { st.page = Math.max(1, Number(ds.p) || 1); U.drawerBody(body()); });
    A.set('cl-pg-size', function (ds, ev) { st.size = parseInt(ev.target.value); st.page = 1; U.drawerBody(body()); });
    A.set('cl-errdl', function () { U.toast('已下载错误明细（行号、列名、中文说明）'); });
  };
  F.batchImport = function () {
    var st = { file: null, checked: false, fixed: false };
    var rows = D.importRows;
    var bad = function () { return rows.filter(function (r) { return r.errs.length; }).length; };
    /* v4.2 补充：全部校验通过才可导入，不做部分导入 */
    var canImport = function () { return st.checked && bad() === 0; };
    U.modal({
      title: '批量导入', width: 'w-md',
      render: function () {
        var b = '', n = bad();
        if (!st.checked) {
          b += '<div class="xc-v42-bi-upload" data-act="bi-upload"><div class="ic">⇧</div>' +
            '<div class="t">' + (st.file || '点击上传或拖拽导入文件') + '</div>' +
            '<div class="s">支持 .xlsx / .xls，单文件不超过 20MB</div></div>' +
            '<div class="xc-v42-bi-links"><button class="xc-btn sm" data-act="bi-tpldl">下载导入设备模板</button>' +
            '<button class="xc-btn sm" data-act="ai-convert">去转换清单格式</button></div>';
        } else {
          b += '<div class="xc-v42-bi"><div class="hd"><b>校验汇总</b><span>' + H(st.file) + '</span><span class="sp"></span>' +
            U.tag(n ? '校验未通过' : '校验通过', n ? 'red' : 'green') + '</div>' +
            '<div class="metrics">' +
            [['读取行数', rows.length, ''], ['校验通过', rows.length - n, n ? '' : 'green'],
              ['错误行数', n, n ? 'red' : ''], ['涉及列', D.TEMPLATE_COLS.length, '']].map(function (x) {
              return '<div class="m"><b class="' + x[2] + '">' + x[1] + '</b><span>' + x[0] + '</span></div>';
            }).join('') + '</div>' +
            '<div class="ops"><button class="xc-btn sm" data-act="bi-list">查看导入清单（' + rows.length + ' 行）</button>' +
            (n ? '<button class="xc-btn sm" data-act="bi-recheck">修正后重新校验</button>' : '') +
            '<span class="sp"></span><span class="xc-muted">' + (n ? '需全部 ' + rows.length + ' 行通过后才可导入' : '全部校验通过，可导入') + '</span></div></div>';
        }
        var f = '<span class="info">' + (st.checked && n ? '有 ' + n + ' 行未通过校验，全部通过后才可导入' : '') + '</span><span class="sp"></span>' +
          '<button class="xc-btn" data-act="modal-close">取消</button>' +
          '<button class="xc-btn pri" ' + (canImport() ? '' : 'disabled') + ' data-act="bi-ok">确认导入 ' + rows.length + ' 行</button>';
        return { body: b, footer: f };
      }
    });
    reg('bi-upload', function () { st.file = '设备台账导入_平台模板_20261216.xlsx'; st.checked = true; U.modalRefresh(); U.toast('文件上传完成，校验汇总已生成'); });
    reg('bi-check', function () { if (!st.file) return U.toast('请先上传文件', 'warn'); st.checked = true; U.modalRefresh(); U.toast('校验完成：汇总已生成，具体内容在导入清单中查看'); });
    reg('bi-list', function () { F.importList({ file: st.file }); });
    reg('bi-recheck', function () { rows.forEach(function (r) { r.errs = []; }); st.fixed = true; U.modalRefresh(); U.toast('已修正错误行并重新校验：全部 ' + rows.length + ' 行通过，可确认导入'); });
    reg('bi-tpldl', function () { U.toast('已下载「导入设备模板.xlsx」'); });
    reg('ai-convert', function () { U.close(); F.aiConvert(); });
    reg('bi-ok', function () {
      if (!canImport()) return U.toast('请先上传文件并修正全部错误行，全部校验通过后才可导入', 'warn');
      U.close(); U.toast('已导入 ' + rows.length + ' 台设备，台账与统计卡同源刷新');
      F.addExportRecord('批量导入', st.file + ' · ' + rows.length + ' 行', D.TEMPLATE_COLS.join('、'));
      A.refresh();
    });
  };

  /* ======================================================================
     v4.2 模板AI转换：把已有台账清单按平台导入模板整理，弹窗只显示汇总与列映射
     ====================================================================== */
  F.convertedList = function (o) {
    var st = { page: 1, size: 10, kw: '' };
    function body() {
      var rows = D.convertRows.filter(function (r) { return !st.kw || Object.keys(r.cols).some(function (k) { return String(r.cols[k]).indexOf(st.kw) >= 0; }); });
      var pg = Math.min(st.page, Math.max(1, Math.ceil(rows.length / st.size)));
      var shown = rows.slice((pg - 1) * st.size, pg * st.size);
      return '<div class="xc-flex" style="margin-bottom:8px"><input class="xc-inp" style="width:200px" data-input="cvl-kw" placeholder="搜索清单内容" value="' + H(st.kw) + '"><span class="sp"></span>' +
        '<span class="xc-tag blue">共 ' + rows.length + ' 行</span><span class="xc-tag orange">低置信 ' + D.convertRows.filter(function (r) { return r.low.length; }).length + ' 行</span></div>' +
        '<div class="xc-tbl-wrap"><table class="xc-tbl"><thead><tr><th>行号</th>' + D.TEMPLATE_COLS.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr></thead><tbody>' +
        (shown.length ? shown.map(function (r) {
          return '<tr><td>' + r.no + '</td>' + D.TEMPLATE_COLS.map(function (c) {
            var low = r.low.indexOf(c) >= 0, um = r.unmapped.indexOf(c) >= 0;
            return '<td class="' + (um ? 'xc-v30-unmapped' : low ? 'xc-v30-low' : '') + '">' + H(r.cols[c] || '—') +
              (low ? '<span class="xc-pill orange">低置信</span>' : '') + (um ? '<span class="xc-pill gray">未映射</span>' : '') + '</td>';
          }).join('') + '</tr>';
        }).join('') : '<tr><td colspan="' + (D.TEMPLATE_COLS.length + 1) + '">' + U.empty('未找到匹配行') + '</td></tr>') + '</tbody></table></div>' +
        U.pager(rows.length, pg, st.size, 'cvl-pg') +
        '<div class="xc-page-foot"><span>低置信单元格已在清单内标黄</span><span>未映射原列保留在清单末列，不静默丢弃</span></div>';
    }
    U.drawer({ title: '转换后清单 · ' + (o && o.file || '设备台账导入_平台模板.xlsx'), width: 'w-lg', body: body(),
      footer: '<button class="xc-btn" data-act="ac-download">下载转换后文件</button><span class="sp"></span><button class="xc-btn" data-act="drawer-close">关闭</button>' });
    A.set('cvl-kw', function (ds, ev) { st.kw = ev.target.value; st.page = 1; U.drawerBody(body()); });
    A.set('cvl-pg', function (ds) { st.page = Math.max(1, Number(ds.p) || 1); U.drawerBody(body()); });
    A.set('cvl-pg-size', function (ds, ev) { st.size = parseInt(ev.target.value); st.page = 1; U.drawerBody(body()); });
  };
  F.aiConvert = function () {
    var st = { file: null, done: false };
    var lowCols = ['楼层', '到期时间', '维保设备类型', '责任人'];
    U.modal({
      title: '模板AI转换', width: 'w-md',
      render: function () {
        var b = '';
        if (!st.done) {
          b += '<div style="border:2px dashed var(--xc-border);border-radius:4px;padding:24px;text-align:center;cursor:pointer;margin:10px 0" data-act="ac-upload"><div style="font-size:28px;color:var(--xc-primary)">⇧</div>' +
            '<div class="xc-b" style="margin-top:6px">' + (st.file || '点击上传或拖拽线下台账文件') + '</div>' +
            '<div class="xc-muted">支持 .xlsx / .xls / .csv，单文件不超过 20MB</div></div>';
        } else {
          b += '<div class="xc-v40-conv"><div class="hd"><b>转换汇总</b><span class="xc-tag blue">' + H(st.file) + '</span><span class="sp"></span><span class="xc-tag green">已完成</span></div>' +
            '<div class="metrics">' +
            [['转换条数', D.convertRows.length, '条'], ['转换列数', D.TEMPLATE_COLS.length - 1, '列'],
              ['低置信行数', D.convertRows.filter(function (r) { return r.low.length; }).length, '行'], ['未匹配原列', 1, '列']].map(function (x) {
              return '<div class="m"><span>' + x[0] + '</span><b class="' + (x[0] === '低置信行数' ? 'xc-red' : '') + '">' + x[1] + '</b><small>' + x[2] + '</small></div>';
            }).join('') + '</div></div>';
          b += '<div class="xc-hr"></div><div class="xc-sec-title">列映射 <span class="sp"></span><span class="xc-muted" style="font-weight:400">原清单列 → 平台模板列</span></div>' +
            '<div class="xc-v42-maps"><div class="mh"><span>原清单列</span><span></span><span>平台模板列</span><span>置信度</span></div>' +
            D.CONVERT_MAP.map(function (m, mi) { return '<div class="mp"><span class="src">' + H(m.src) + '</span><i>→</i><b>' + H(m.dst) + '</b>' +
              '<em class="' + (m.conf === '高' ? 'hi' : '') + '">' + U.tag(m.conf, m.conf === '高' ? 'green' : m.conf === '中' ? 'orange' : 'red') + '</em></div>'; }).join('') + '</div>';
          b += '<div class="xc-sec-title" style="margin-top:12px">低置信度列</div><div class="xc-flex" style="flex-wrap:wrap;gap:5px">' +
            lowCols.map(function (c) { return '<span class="xc-pill orange">' + c + '</span>'; }).join('') + '<span class="xc-muted">清单内已逐格标黄，需人工核对</span></div>';
          b += '<div class="xc-flex" style="margin-top:12px"><button class="xc-btn" data-act="ac-list">查看转换后清单（' + D.convertRows.length + ' 行）</button>' +
            '<button class="xc-btn" data-act="ac-download">下载转换后文件</button></div>';
        }
        var f = '<span class="info"></span><span class="sp"></span>' +
          '<button class="xc-btn" data-act="modal-close">关闭</button>' +
          (st.done ? '<button class="xc-btn pri" data-act="ac-toimport">去批量导入</button>' : '<button class="xc-btn pri" data-act="ac-run">开始转换</button>');
        return { body: b, footer: f };
      }
    });
    reg('ac-upload', function () { st.file = '线下台账清单_2026.xlsx'; U.modalRefresh(); U.toast('文件上传完成'); });
    reg('ac-run', function () { if (!st.file) return U.toast('请先上传文件', 'warn'); st.done = true; U.modalRefresh(); U.toast('已转换 ' + D.convertRows.length + ' 条，汇总与列映射已生成'); });
    reg('ac-list', function () { F.convertedList({ file: st.file }); });
    reg('ac-download', function () { U.toast('已下载「设备台账导入_平台模板_20261216.xlsx」'); });
    reg('ac-toimport', function () { U.close(); F.batchImport(); });
  };

  /* ======================================================================
     批量-03 批量修改（本次将修改清单 + 变更预览 + 二次确认）
     ====================================================================== */
  F.batchModify = function () {
    var list = A.selectedDevices();
    if (!list.length) return U.toast('请先选择设备', 'warn');
    var st = { fields: {}, removed: [] };
    /* 字段按业务分组，控件区折叠滚动，避免字段过多把弹窗撑长 */
    var FIELD_GROUPS = [
      { g: '基础信息', defs: [
        { k: 'name', label: '设备名称', type: 'text' },
        { k: 'code', label: '设备编号', type: 'text' },
        { k: 'mtype', label: '维保设备类型', type: 'select', vals: D.mtypeFlat.filter(function (x) { return x.leaf; }).map(function (x) { return x.name; }) },
        { k: 'ftype', label: '设施类型', type: 'select', vals: D.ftypeFlat.filter(function (x) { return x.leaf; }).map(function (x) { return x.name; }) },
        { k: 'catPath', label: '设备分类', type: 'select', vals: D.catFlat.filter(function (x) { return x.leaf; }).map(function (x) { return x.path; }) },
        { k: 'sysGroup', label: '系统分组', type: 'select', vals: D.sysGroups }
      ] },
      { g: '管理与周期', defs: [
        { k: 'dept', label: '所属部门', type: 'select', vals: D.deptFlat.filter(function (x) { return x.leaf; }).map(function (x) { return x.path; }) },
        { k: 'owner', label: '责任人', type: 'select', vals: D.owners },
        { k: 'workStatus', label: '设备工作状态', type: 'select', vals: D.workStatuses },
        { k: 'cycle', label: '巡检维保统计周期', type: 'select', vals: D.cycles },
        { k: 'expire', label: '到期时间', type: 'date' },
        { k: 'runDate', label: '投运时间', type: 'date' }
      ] },
      { g: '位置信息', defs: [
        { k: 'building', label: '建筑', type: 'select', vals: D.spaceTree.map(function (x) { return x.name; }) },
        { k: 'floor', label: '楼层', type: 'text' },
        { k: 'loc', label: '安装位置', type: 'text' },
        { k: 'posCfg', label: '位置配置', type: 'select', vals: ['已配置', '未配置', '待确认'] },
        { k: 'lng', label: '经度', type: 'text' },
        { k: 'lat', label: '纬度', type: 'text' }
      ] },
      { g: '更多设备资料', defs: [
        { k: 'model', label: '规格型号', type: 'text' },
        { k: 'maker', label: '生产厂家', type: 'text' },
        { k: 'brand', label: '品牌', type: 'text' },
        { k: 'capacity', label: '容量', type: 'text' },
        { k: 'unit', label: '单位', type: 'text' },
        { k: 'prodDate', label: '生产日期', type: 'date' }
      ] }
    ];
    var fieldDefs = FIELD_GROUPS.reduce(function (acc, g) { return acc.concat(g.defs); }, []);
    function fdOf(k) { for (var i = 0; i < fieldDefs.length; i++) if (fieldDefs[i].k === k) return fieldDefs[i]; return { k: k, label: k, type: 'text' }; }
    function ctlType(fd) { return fd.type === 'select' ? '下拉 / 树形' : fd.type === 'date' ? '日期选择' : '文本框'; }
    function live() { return list.filter(function (d) { return st.removed.indexOf(d.id) < 0; }); }
    function keys() { return Object.keys(st.fields).filter(function (k) { return st.fields[k] !== '' && st.fields[k] != null; }); }
    U.modal({
      title: '批量修改', width: 'w-xl', tag: '沿用现网「一个公用控件对应一个字段」· 留空即不修改',
      render: function () {
        var ks = keys(), n = live().length;
        var b = '<div class="xc-tip"><span class="i">i</span><span>字段全部留空即「不修改」；本次填写或选择了值的字段才生效，作用于已选清单内全部设备。不做原值回显、不做多值占位。</span></div>';
        /* 顺序：已选设备 → 设置本次要修改的字段 → 本次修改字段列表 → 变更预览 */
        b += '<div class="xc-confirm-sec"><div class="h">已选设备 <span class="xc-b blue">已选 ' + n + ' 台</span><span class="sp"></span>' + (st.removed.length ? '<button class="xc-btn text sm" data-act="bm-restore">恢复全部</button>' : '') + '</div><div class="b" style="max-height:130px">' +
          '<table class="xc-mini-tbl"><thead><tr><th>设备名称</th><th>设备编号</th><th>操作</th></tr></thead><tbody>' + live().map(function (d) { return '<tr><td>' + H(d.name) + '</td><td>' + H(d.code) + '</td><td><a data-act="bm-rmdev" data-id="' + d.id + '">移除</a></td></tr>'; }).join('') + '</tbody></table></div></div>';
        b += '<div class="xc-form-sec">设置本次要修改的字段 <span class="xc-muted" style="font-weight:400">共 ' + fieldDefs.length + ' 个可改字段，按业务分组；留空即不修改</span></div>' +
          '<div class="xc-bm-fields">' + FIELD_GROUPS.map(function (g) {
            return '<div class="grp">' + H(g.g) + '</div><div class="xc-fm tight tri">' + g.defs.map(function (fd) {
              return '<div class="xc-fi"><label>' + H(fd.label) + '</label><div class="ctl">' +
                (fd.type === 'select' ? '<select class="xc-sel" data-change="bm-field" data-k="' + fd.k + '">' + opts(fd.vals, st.fields[fd.k], '留空 / 未选择即不修改') + '</select>'
                  : '<input class="xc-inp" type="' + (fd.type === 'date' ? 'date' : 'text') + '" data-input="bm-field" data-k="' + fd.k + '" value="' + H(st.fields[fd.k] || '') + '" placeholder="留空即不修改">') +
                '</div></div>';
            }).join('') + '</div>';
          }).join('') + '</div>';
        b += '<div class="xc-confirm-sec" style="margin-top:12px"><div class="h">本次修改字段列表 <span class="xc-b blue">' + ks.length + ' 个字段</span><span class="sp"></span>' + (ks.length ? '<button class="xc-btn text sm" data-act="bm-clear">清空全部</button>' : '') + '</div><div class="b">' +
          (ks.length ? '<table class="xc-mini-tbl"><thead><tr><th>字段名</th><th>新值</th><th>控件类型</th><th>操作</th></tr></thead><tbody>' + ks.map(function (k) { var fd = fdOf(k); return '<tr><td>' + H(fd.label) + '</td><td class="xc-blue">' + H(st.fields[k]) + '</td><td>' + H(ctlType(fd)) + '</td><td><a data-act="bm-rmfield" data-k="' + k + '">清空控件</a></td></tr>'; }).join('') + '</tbody></table>' : U.empty('尚未设置任何字段，填写上方控件即加入清单')) + '</div></div>';
        b += '<div class="xc-confirm-sec"><div class="h">变更预览 <span class="sp"></span><span class="xc-muted">字段 × 设备 · 受影响单元格数 ' + n + '×' + ks.length + ' = ' + (n * ks.length) + '</span></div><div class="b">' +
          (ks.length ? '<div class="xc-tbl-wrap" style="max-height:180px"><table class="xc-tbl"><thead><tr><th>字段名</th><th>将写入的新值</th><th>作用设备</th><th>影响单元格</th></tr></thead><tbody>' + ks.map(function (k) { var fd = fdOf(k); return '<tr><td>' + H(fd.label) + '</td><td class="xc-blue">' + H(st.fields[k]) + '</td><td>' + n + ' 台</td><td>' + n + '</td></tr>'; }).join('') + '</tbody></table></div>' : U.empty('请至少设置一个字段')) + '</div></div>';
        var dis = !ks.length || !n;
        return { body: b, footer: '<span class="info">' + (dis ? (!ks.length ? '请至少设置一个字段' : '请先选择设备') : '确认前不写入台账；提交后按台反馈成功 / 失败并写入留痕') + '</span><span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" ' + (dis ? 'disabled' : '') + ' data-act="bm-ok">确认修改 ' + n + ' 台设备的 ' + ks.length + ' 个字段</button>' };
      }
    });
    reg('bm-field', function (ds, ev) { st.fields[ds.k] = ev.target.value; U.modalRefresh(); });
    reg('bm-clear', function () { st.fields = {}; U.modalRefresh(); U.toast('已清空全部修改字段'); });
    reg('bm-rmfield', function (ds) { delete st.fields[ds.k]; U.modalRefresh(); });
    reg('bm-rmdev', function (ds) { st.removed.push(ds.id); U.modalRefresh(); });
    reg('bm-restore', function () { st.removed = []; U.modalRefresh(); });
    reg('bm-ok', function () {
      var ks = keys(), l = live();
      var fails = l.filter(function (d, i) { return i === 2 && l.length > 3; }).map(function (d) { return { id: d.id, name: d.name, code: d.code, reason: '并发冲突（该设备正被他人编辑）', retry: '可重试' }; });
      l.forEach(function (d) { if (fails.some(function (f) { return f.id === d.id; })) return; ks.forEach(function (k) { var fd = fdOf(k); if (fd.type === 'select' && fd.vals && fd.vals.indexOf(st.fields[k]) < 0) return; d[k] = st.fields[k]; }); });
      U.close(); U.result({ title: '批量修改执行结果', batch: 'BAT-MOD' + Date.now().toString().slice(-6), success: l.filter(function (d) { return !fails.some(function (f) { return f.id === d.id; }); }), fails: fails, onClose: function () { A.refresh(); } });
    });
  };
  /* ======================================================================
     v4.2 批量修改有效期：设置区 + 唯一「已选设备与变更预览」清单
     ====================================================================== */
  F.batchModifyExpire = function (ids) {
    var list = (ids || []).map(function (id) { return D.byId(id); }).filter(Boolean);
    if (!list.length) return U.toast('请先选择设备', 'warn');
    var st = { date: '', note: '', removed: [] };
    function live() { return list.filter(function (d) { return st.removed.indexOf(d.id) < 0; }); }
    U.modal({
      title: '批量修改有效期', width: 'w-lg',
      render: function () {
        var n = live().length;
        var b = '<div class="xc-form-sec">设置本次要修改的字段</div><div class="xc-fm tight">' +
          '<div class="xc-fi req"><label>到期时间</label><div class="ctl"><input type="date" class="xc-inp" data-input="be-set" data-k="date" value="' + H(st.date) + '"></div></div>' +
          '<div class="xc-fi"><label>修改备注</label><div class="ctl"><input class="xc-inp" data-input="be-set" data-k="note" value="' + H(st.note) + '" placeholder="选填"></div></div></div>';
        b += '<div class="xc-form-sec" style="margin-top:10px">已选设备与变更预览 <span class="xc-tag blue">' + n + ' 台</span>' +
          '<span class="sp"></span><span class="xc-muted" style="font-weight:400">到期时间 → ' + (st.date || '待选择') + '</span></div>' +
          '<div class="xc-tbl-wrap" style="max-height:260px"><table class="xc-tbl"><thead><tr>' +
          ['设备名称', '设备编号', '原到期时间', '新到期时间', '操作'].map(function (x) { return '<th>' + x + '</th>'; }).join('') +
          '</tr></thead><tbody>' + (live().length ? live().map(function (d) {
            return '<tr><td>' + H(d.name) + '</td><td>' + H(d.code) + '</td><td>' + H(d.expire || '未设置') + '</td>' +
              '<td>' + (st.date ? '<b class="xc-blue">' + H(st.date) + '</b>' : '<span class="xc-muted">待选择</span>') + '</td>' +
              '<td class="ops"><a data-act="be-rmdev" data-id="' + d.id + '">移除</a></td></tr>';
          }).join('') : '<tr><td colspan="5">' + U.empty('已移除全部设备，请重新选择') + '</td></tr>') + '</tbody></table></div>';
        return { body: b, footer: '<span class="info"></span><span class="sp"></span>' +
          '<button class="xc-btn" data-act="modal-close">取消</button>' +
          '<button class="xc-btn pri" ' + (st.date && n ? '' : 'disabled') + ' data-act="be-ok">确认修改 ' + n + ' 台</button>' };
      }
    });
    reg('be-set', function (ds, ev) { st[ds.k] = ev.target.value; U.modalRefresh(); });
    reg('be-rmdev', function (ds) { st.removed.push(ds.id); U.modalRefresh(); });
    reg('be-ok', function () {
      if (!st.date) return U.toast('请选择新的到期时间', 'warn');
      live().forEach(function (d) { d.expire = st.date; d.modifyNote = st.note; });
      U.close(); U.toast('已批量修改 ' + live().length + ' 台设备的到期时间并留痕'); A.refresh();
    });
  };

  /* v4.2：单台设备修改有效期（台账行内更多 / 超期设备页共用） */
  F.modifyExpire = function (id) {
    var d = D.byId(id); if (!d) return U.toast('设备不存在或已删除', 'warn');
    U.modal({ title: '修改有效期 · ' + d.name, width: 'w-sm',
      body: '<div class="xc-kv" style="grid-template-columns:repeat(2,1fr);margin-bottom:12px">' +
        '<div><span class="k">设备名称：</span>' + H(d.name) + '</div><div><span class="k">设备编号：</span>' + H(d.code) + '</div>' +
        '<div><span class="k">位置：</span>' + H(d.building + '/' + d.floor + '/' + d.loc) + '</div>' +
        '<div><span class="k">当前到期时间：</span>' + H(d.expire || '未设置') + '</div></div>' +
        '<div class="xc-fm" style="grid-template-columns:1fr">' +
        '<div class="xc-fi req"><label>到期时间</label><div class="ctl"><input type="date" class="xc-inp" id="seDate" value="' + H(d.expire) + '"></div></div>' +
        '<div class="xc-fi"><label>修改备注</label><div class="ctl"><textarea class="xc-ta" id="seNote" placeholder="选填"></textarea></div></div></div>',
      footer: '<span class="sp"></span><button class="xc-btn" data-act="modal-close">取消</button><button class="xc-btn pri" data-act="se-ok">保存</button>' });
    reg('se-ok', function () {
      var v = $('#seDate') ? $('#seDate').value : '';
      if (!v) return U.toast('请选择到期时间', 'warn');
      d.expire = v; d.modifyNote = $('#seNote') ? $('#seNote').value : '';
      U.close(); U.toast('已修改「' + d.name + '」的到期时间并留痕'); A.refresh();
    });
  };
})(window);
