/* ==========================================================================
   xc-data.js — 原型统一数据层
   R-03：统计卡 / 勾选项 / 列表状态列 / 超期预警共用同一数据源、同一次刷新
   ========================================================================== */
(function (w) {
  'use strict';
  var TODAY = '2026-12-16';
  function dayDiff(s) { if (!s) return null; return Math.round((new Date(s + 'T00:00:00') - new Date(TODAY + 'T00:00:00')) / 86400000); }
  function shift(n) { var d = new Date(TODAY + 'T00:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
  function dt(n, h) { var d = new Date(TODAY + 'T00:00:00'); d.setDate(d.getDate() + n); d.setHours(h || 9, 20, 0); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + ':20'; }
  function pick(a, i) { return a[i % a.length]; }

  /* ---------- 字典 ---------- */
  var catTree = [
    { id: 'C1', name: '消防供配电设施', children: [
      { id: 'C11', name: '消防电源', children: [{ id: 'C111', name: '消防应急电源' }, { id: 'C112', name: '消防配电箱' }] },
      { id: 'C12', name: '备用电源', children: [{ id: 'C121', name: '柴油发电机组' }, { id: 'C122', name: 'UPS 电源' }] } ] },
    { id: 'C2', name: '火灾自动报警系统', children: [
      { id: 'C21', name: '报警设备', children: [{ id: 'C211', name: '点型感烟探测器' }, { id: 'C212', name: '点型感温探测器' }, { id: 'C213', name: '手动报警按钮' }] },
      { id: 'C22', name: '联动设备', children: [{ id: 'C221', name: '火灾报警控制器' }, { id: 'C222', name: '消防联动控制器' }, { id: 'C223', name: '声光警报器' }] } ] },
    { id: 'C3', name: '消防给水及灭火系统', children: [
      { id: 'C31', name: '消火栓系统', children: [{ id: 'C311', name: '室内消火栓' }, { id: 'C312', name: '室外消火栓' }, { id: 'C313', name: '消防水带' }] },
      { id: 'C32', name: '自动喷水灭火系统', children: [{ id: 'C321', name: '末端试水装置' }, { id: 'C322', name: '湿式报警阀' }, { id: 'C323', name: '洒水喷头' }] } ] },
    { id: 'C4', name: '应急照明与疏散', children: [
      { id: 'C41', name: '应急照明', children: [{ id: 'C411', name: '应急照明灯' }, { id: 'C412', name: '疏散指示标志' }] },
      { id: 'C42', name: '广播系统', children: [{ id: 'C421', name: '应急广播扬声器' }] } ] }
  ];
  function flattenTree(tree, parent, out) {
    out = out || []; parent = parent || [];
    tree.forEach(function (n) {
      var path = parent.concat([n.name]);
      out.push({ id: n.id, name: n.name, path: path.join(' / '), parts: path, leaf: !n.children, level: path.length });
      if (n.children) flattenTree(n.children, path, out);
    });
    return out;
  }
  var catFlat = flattenTree(catTree);
  var deptTree = [
    { id: 'D1', name: '工程部', children: [{ id: 'D11', name: '机电一组' }, { id: 'D12', name: '机电二组' }] },
    { id: 'D2', name: '安全管理部', children: [{ id: 'D21', name: '消防监控中心' }, { id: 'D22', name: '巡查组' }] },
    { id: 'D3', name: '物业管理部', children: [{ id: 'D31', name: '客服中心' }] }
  ];
  var deptFlat = flattenTree(deptTree);
  // v2.1 建档用：维保设备类型 / 设施类型（带层级的树，不做横向一级平铺）
  var mtypeTree = [
    { id: 'M1', name: '火灾自动报警系统', children: [
      { id: 'M11', name: '报警设备', children: [{ id: 'M111', name: '点型感烟探测器' }, { id: 'M112', name: '点型感温探测器' }, { id: 'M113', name: '手动报警按钮' }] },
      { id: 'M12', name: '联动设备', children: [{ id: 'M121', name: '火灾报警控制器' }, { id: 'M122', name: '消防联动控制器' }, { id: 'M123', name: '声光警报器' }] } ] },
    { id: 'M2', name: '消防给水及灭火系统', children: [
      { id: 'M21', name: '消火栓系统', children: [{ id: 'M211', name: '室内消火栓' }, { id: 'M212', name: '室外消火栓' }, { id: 'M213', name: '消防水带' }] },
      { id: 'M22', name: '自动喷水灭火系统', children: [{ id: 'M221', name: '末端试水装置' }, { id: 'M222', name: '湿式报警阀' }, { id: 'M223', name: '洒水喷头' }] } ] },
    { id: 'M3', name: '应急照明与疏散', children: [
      { id: 'M31', name: '应急照明', children: [{ id: 'M311', name: '应急照明灯' }, { id: 'M312', name: '疏散指示标志' }] },
      { id: 'M32', name: '广播系统', children: [{ id: 'M321', name: '应急广播扬声器' }] } ] }
  ];
  var ftypeTree = [
    { id: 'F1', name: '建筑消防设施', children: [
      { id: 'F11', name: '消防供配电设施', children: [{ id: 'F111', name: '消防电源' }, { id: 'F112', name: '备用发电机组' }] },
      { id: 'F12', name: '火灾自动报警系统', children: [{ id: 'F121', name: '火灾报警控制器' }, { id: 'F122', name: '消防联动控制器' }] },
      { id: 'F13', name: '消防给水设施', children: [{ id: 'F131', name: '室内消火栓' }, { id: 'F132', name: '自动喷水灭火系统' }] },
      { id: 'F14', name: '应急照明设施', children: [{ id: 'F141', name: '应急照明灯' }, { id: 'F142', name: '疏散指示标志' }] } ] }
  ];
  var mtypeFlat = flattenTree(mtypeTree);
  var ftypeFlat = flattenTree(ftypeTree);
  var partGroupTree = [
    { id: 'P1', name: '控制类', children: [{ id: 'P11', name: '回路板' }, { id: 'P12', name: '主板' }] },
    { id: 'P2', name: '结构类', children: [{ id: 'P21', name: '外壳' }, { id: 'P22', name: '车轮' }] },
    { id: 'P3', name: '传感类', children: [{ id: 'P31', name: '感烟元件' }, { id: 'P32', name: '感温元件' }] }
  ];
  var partGroupFlat = flattenTree(partGroupTree);
  var spaceTree = [
    { id: 'S0', name: '云南诺盾消防展会', type: '项目', children: [
      { id: 'S1', name: '中鼎大厦C座', type: '建筑', children: [
        { id: 'S11', name: '1层', type: '楼层' }, { id: 'S12', name: '2层', type: '楼层' }, { id: 'S13', name: '3层', type: '楼层' }, { id: 'S14', name: '-1层', type: '楼层' } ] },
      { id: 'S2', name: '昆明医科大学第二附属医院', type: '建筑', children: [
        { id: 'S21', name: '1层', type: '楼层' }, { id: 'S22', name: '6号楼', type: '楼层' } ] } ] }
  ];
  var pointDict = {
    'S11': ['一层大堂东侧', '一层大堂西侧', '消防控制室', '1层走廊东段', '1层配电间'],
    'S12': ['2层走廊东段', '2层走廊西段', '2层设备间', '2层电梯厅'],
    'S13': ['3层走廊', '3层机房', '3层楼梯间'],
    'S14': ['地下车库A区', '地下车库B区', '水泵房'],
    'S21': ['门诊大厅', '一楼消防通道', '挂号处'],
    'S22': ['6号楼1层', '6号楼2层', '6号楼顶楼']
  };
  var owners = ['黄钰琳', '李文博', '张建国', '王海燕', '陈志远', '刘晓峰', '赵敏', '杨帆'];
  var models = ['JB-QTL-AI01', 'JTY-GD-G3T', 'SG-A92', 'XHQ-2000', 'ZS-15A', 'HY-6210', 'EA-300', 'TS-2026'];
  var makers = ['云南诺盾消防设备有限公司', '昆明安消科技有限公司', '海湾安全技术有限公司', '北大青鸟环宇消防', '深圳赋安安全系统'];
  var brands = ['诺盾', '海湾', '青鸟', '赋安', '安消'];
  var sysGroups = ['火灾自动报警系统', '消防给水系统', '应急照明系统', '防排烟系统', '气体灭火系统'];
  var cycles = ['日检', '月检', '季检', '年检'];
  var workStatuses = ['正常', '维修中', '停用', '巡检中'];
  var commonReasons = ['设备老化到期更换', '故障维修后更换', '巡检发现损坏', '维保合同到期', '厂家召回', '参数不达标整改'];
  var users = ['黄钰琳', '李文博', '张建国', '王海燕', '陈志远', '刘晓峰', '赵敏', '杨帆', '周涛', '吴倩'];

  /* ---------- 设备主数据 ---------- */
  var devices = [];
  var namePool = ['消防应急电源', '点型感烟探测器', '室内消火栓', '末端试水装置', '应急照明灯', '手动报警按钮', '消防配电箱', '湿式报警阀', '声光警报器', '疏散指示标志', '柴油发电机组', '消防水带', '室外消火栓', '洒水喷头', '应急广播扬声器', '火灾报警控制器'];
  for (var i = 0; i < 47; i++) {
    var leaf = catFlat.filter(function (c) { return c.leaf; })[i % 16];
    var floorKey = pick(['S11', 'S12', 'S13', 'S14', 'S21', 'S22'], i);
    var floorMap = { S11: '1层', S12: '2层', S13: '3层', S14: '-1层', S21: '1层', S22: '6号楼' };
    var bldMap = { S11: '中鼎大厦C座', S12: '中鼎大厦C座', S13: '中鼎大厦C座', S14: '中鼎大厦C座', S21: '昆明医科大学第二附属医院', S22: '昆明医科大学第二附属医院' };
    var pts = pointDict[floorKey];
    var expDays = [-95, -42, -12, 3, 9, 18, 26, 60, 120, 240, null, 400][i % 12];
    var d = {
      id: 'DEV' + String(1001 + i),
      name: namePool[i % namePool.length] + (i >= 16 ? ' ' + String(Math.floor(i / 16) + 1) + '号' : ''),
      code: 'XF-' + String(20260001 + i),
      catId: leaf.id, catName: leaf.name, catPath: leaf.path,
      mtype: leaf.parts[0] + '-' + leaf.name,
      ftype: pick(['消防供配电设施', '火灾自动报警系统', '消防给水设施', '应急照明设施'], i),
      workStatus: i % 13 === 4 ? '维修中' : (i % 17 === 9 ? '停用' : (i % 19 === 7 ? '巡检中' : '正常')),
      expire: expDays === null ? '' : shift(expDays),
      building: bldMap[floorKey], floor: floorMap[floorKey], floorKey: floorKey,
      loc: pick(pts, i),
      owner: pick(owners, i * 3),
      posCfg: i % 11 === 5 ? (i % 22 === 5 ? '待确认' : '未配置') : '已配置',
      prodDate: shift(-500 - i * 7), runDate: shift(-420 - i * 6),
      model: pick(models, i), maker: pick(makers, i), brand: pick(brands, i),
      sysGroup: pick(sysGroups, i), dept: pick(deptFlat.filter(function (x) { return x.leaf; }), i).path,
      capacity: i % 3 === 0 ? '5A' : '', unit: '台',
      lng: i % 9 === 3 ? '' : (102.70 + i * 0.0007).toFixed(6),
      lat: i % 9 === 3 ? '' : (25.04 + i * 0.0005).toFixed(6),
      cycle: pick(cycles, i),
      alarms: i % 7 === 2 ? 4 : (i % 5 === 1 ? 1 : 0),
      replaceCnt: i % 9 === 3 ? 3 : (i % 4 === 0 ? 1 : 0),
      repairCnt: i % 8 === 5 ? 3 : (i % 3 === 0 ? 1 : 0),
      lastAbnormal: i % 6 === 2,
      photo: i % 5 === 0 ? 1 : 0,
      params: [], parts: [], docs: [], tags: [], groupIds: [],
      created: shift(-300 + i)
    };
    if (i % 4 === 0) d.params = [
      { name: '额定电压', value: '220', unit: 'V', ref: '198~242', source: '铭牌识别' },
      { name: '防护等级', value: 'IP65', unit: '', ref: '', source: '铭牌识别' }
    ];
    devices.push(d);
  }

  /* ---------- 巡检任务 / 记录（v2.2 补齐示例数据） ---------- */
  var taskSeed = [
    ['TASK01', '12月消防设施月度巡检', '月检', '进行中', 0, -6, 6, 12],
    ['TASK02', '中鼎大厦C座季度专项巡检', '季检', '进行中', 8, -2, 12, 14],
    ['TASK03', '地下车库消防设备日检', '日检', '未开始', 20, 1, 3, 9],
    ['TASK04', '年度消防设施全面检查', '年检', '已完成', 30, -60, -50, 8],
    ['TASK05', '门诊楼报警设备专项排查', '月检', '进行中', 11, -4, 4, 10],
    ['TASK06', '消防给水系统周巡检', '日检', '已完成', 16, -12, -8, 9],
    ['TASK07', '应急照明与疏散季度巡检', '季检', '未开始', 24, 2, 9, 8],
    ['TASK08', '展会场馆联合巡检（诊断异常带入）', '月检', '进行中', 2, -1, 5, 7]
  ];
  var tasks = taskSeed.map(function (x, i) {
    return { id: x[0], name: x[1], cycle: x[2], status: x[3], owner: pick(owners, i * 2), members: [pick(owners, i + 1), pick(owners, i + 3)], start: shift(x[5]), end: shift(x[6]), deviceIds: devices.slice(x[4], x[4] + x[7]).map(function (d) { return d.id; }) };
  });
  var records = [];
  var ridx = 0;
  tasks.forEach(function (t, ti) {
    t.deviceIds.slice(0, 8).forEach(function (did, j) {
      records.push({
        id: 'REC' + String(100 + ridx++), time: dt(-Math.min(30, ti * 3 + j), 8 + (j % 8)), deviceId: did, taskId: t.id,
        checker: pick(owners, j + ti), checkStatus: j % 7 === 3 ? '待检查' : '已检查',
        result: j % 5 === 2 ? '异常' : '正常', type: j % 6 === 4 ? '临时' : '正式', abnormal: j % 5 === 2 ? 2 : 0
      });
    });
  });
  records.sort(function (a, b) { return b.time.localeCompare(a.time); });

  /* ---------- 零部件 / 资料 / 更换 / 维修 ---------- */
  var parts = [];
  devices.slice(0, 26).forEach(function (d, k) {
    for (var j = 0; j < 2 + (k % 3); j++) {
      parts.push({ id: 'PART' + String(200 + parts.length), deviceId: d.id, name: pick(['回路板', '主板', '外壳', '感烟元件', '车轮', '接线端子'], k * 2 + j), code: 'BJ-' + (3000 + parts.length), groupId: pick(partGroupFlat.filter(function (p) { return p.leaf; }), k + j).id, model: pick(models, k), maker: pick(makers, k), qty: 1 + (j % 3) });
    }
  });
  var docs = devices.slice(0, 22).map(function (d, i) {
    return { id: 'DOC' + i, deviceId: d.id, partId: '', name: pick(['设备合格证.pdf', '出厂检验报告.pdf', '维保说明书.docx', '现场安装照片.png', '铭牌照片.jpg'], i), type: i % 4 === 3 ? 'PNG' : (i % 2 ? 'DOCX' : 'PDF'), size: (0.4 + i * 0.27).toFixed(2) + 'MB', owner: pick(owners, i), update: shift(-i * 2 - 1), uploader: pick(owners, i + 2), canPreview: i % 3 !== 1 };
  });
  parts.slice(0, 12).forEach(function (p, i) {
    docs.push({ id: 'PDOC' + i, deviceId: p.deviceId, partId: p.id, name: '零部件合格证' + (i + 1) + '.pdf', type: 'PDF', size: '0.32MB', owner: pick(owners, i), update: shift(-i - 4), uploader: '李文博', canPreview: true });
  });
  var replaces = [];
  devices.slice(0, 24).forEach(function (d, i) {
    for (var j = 0; j < 1 + (i % 3 === 0 ? 1 : 0); j++) {
      var k = replaces.length;
      replaces.push({ id: 'REP' + k, deviceId: d.id, type: k % 2 ? '零部件更换' : '整机更换', time: shift(-k * 5 - 2), reason: pick(commonReasons, k), person: pick(owners, k), note: '经现场核查，原设备' + pick(commonReasons, k) + '，已完成更换并复核运行正常。', oldName: d.name + '(旧)', newName: d.name, oldCode: 'XF-2025' + (100 + k), newCode: d.code, partName: k % 2 ? pick(['回路板', '主板'], k) : '', oldModel: pick(models, k + 1), newModel: pick(models, k) });
    }
  });
  var repairs = [];
  devices.slice(0, 26).forEach(function (d, i) {
    for (var j = 0; j < 1 + (i % 4 === 1 ? 1 : 0); j++) {
      var k = repairs.length;
      repairs.push({ id: 'MR' + k, deviceId: d.id, reportTime: dt(-k * 2 - 1, 9), person: pick(owners, k + 1), desc: pick(['探测器误报频繁', '水压不足', '电源指示灯不亮', '主机通讯中断', '阀门渗漏'], k), result: k % 4 === 1 ? '处理中' : '已处理', link: k % 3 === 0 ? '告警 GJ-2026' + (100 + k) : '巡检 TASK01' });
    }
  });

  /* ---------- 设备组 ---------- */
  var groups = [
    { id: 'G1', name: '一层大堂消防设备组', building: '中鼎大厦C座', floor: '1层', loc: '一层大堂东侧', creator: '黄钰琳', time: shift(-48), deviceIds: devices.slice(0, 6).map(function (d) { return d.id; }) },
    { id: 'G2', name: '地下车库消火栓组', building: '中鼎大厦C座', floor: '-1层', loc: '地下车库A区', creator: '李文博', time: shift(-30), deviceIds: devices.slice(6, 11).map(function (d) { return d.id; }) },
    { id: 'G3', name: '门诊楼报警设备组', building: '昆明医科大学第二附属医院', floor: '1层', loc: '门诊大厅', creator: '张建国', time: shift(-20), deviceIds: devices.slice(11, 16).map(function (d) { return d.id; }) },
    { id: 'G4', name: '临时巡检组', building: '中鼎大厦C座', floor: '3层', loc: '3层机房', creator: '王海燕', time: shift(-8), deviceIds: [] },
    { id: 'G5', name: '消防给水设备诊断组', building: '中鼎大厦C座', floor: '-1层', loc: '水泵房', creator: '陈志远', time: shift(-14), deviceIds: devices.slice(16, 22).map(function (d) { return d.id; }) },
    { id: 'G6', name: '应急照明疏散组', building: '昆明医科大学第二附属医院', floor: '6号楼', loc: '6号楼1层', creator: '赵敏', time: shift(-6), deviceIds: devices.slice(24, 29).map(function (d) { return d.id; }) }
  ];
  groups.forEach(function (g) { g.deviceIds.forEach(function (id) { var d = byId(id); if (d && d.groupIds.indexOf(g.id) < 0) d.groupIds.push(g.id); }); });

  /* ---------- 打印批次 / 导出批次 / 诊断报告 ---------- */
  var printBatches = [
    { id: 'PR20261215001', time: dt(-1, 10), operator: '黄钰琳', dept: '工程部 / 机电一组', type: '批量打印', range: '已勾选设备 · 6 台 · 筛选：1层', shouldDev: 6, should: 6, actual: 6, diff: 0, result: '成功', note: '', detail: devices.slice(0, 6).map(function (d, i) { return { id: d.id, name: d.name, code: d.code, cat: d.catName, group: '一层大堂消防设备组', should: 1, actual: 1, status: '已打', reason: '' }; }) },
    { id: 'PR20261212002', time: dt(-4, 14), operator: '李文博', dept: '安全管理部 / 巡查组', type: '单台打印', range: '行内 · 当前行 1 台', shouldDev: 1, should: 1, actual: 0, diff: 1, result: '失败', note: '卡纸', detail: [{ id: devices[8].id, name: devices[8].name, code: devices[8].code, cat: devices[8].catName, group: '地下车库消火栓组', should: 1, actual: 0, status: '失败', reason: '卡纸' }] },
    { id: 'PR20261210003', time: dt(-6, 9), operator: '张建国', dept: '工程部 / 机电二组', type: '批量打印', range: '当前筛选结果 · 12 台', shouldDev: 12, should: 12, actual: 10, diff: 2, result: '部分失败', note: '缺纸', detail: devices.slice(10, 22).map(function (d, i) { var fail = i === 3 || i === 8; return { id: d.id, name: d.name, code: d.code, cat: d.catName, group: '', should: 1, actual: fail ? 0 : 1, status: fail ? '失败' : '已打', reason: fail ? '缺纸' : '' }; }) }
  ];
  var exportBatches = [
    { id: 'EX20261216001', time: dt(0, 9), operator: '黄钰琳', type: '设备台账', scope: '当前筛选结果 47 台', cond: '项目建筑空间：云南诺盾消防展会', cols: '默认 9 列', result: '成功', valid: shift(7) },
    { id: 'EX20261214002', time: dt(-2, 15), operator: '李文博', type: '设备台账', scope: '已选 6 台', cond: '设备分类：点型感烟探测器', cols: '默认 9 列 + 责任人', result: '成功', valid: shift(5) },
    { id: 'EX20261213003', time: dt(-3, 11), operator: '张建国', type: '超期设备', scope: '当前筛选结果 12 台', cond: '有效期：30 天内到期', cols: '超期设备列表同字段', result: '成功', valid: shift(4) },
    { id: 'EX20261211004', time: dt(-5, 16), operator: '王海燕', type: '巡检记录', scope: 'TASK01 · 8 台', cond: '任务：12月消防设施月度巡检', cols: '巡检记录 11 列', result: '成功', valid: shift(2) },
    { id: 'EX20261208005', time: dt(-8, 10), operator: '陈志远', type: '设备运行诊断报告', scope: 'ZD-000282-20261126-003', cond: '周期：2026-11-23 ~ 2026-11-29', cols: '报告结论汇总 / 设备明细', result: '成功', valid: shift(-1) },
    { id: 'EX20261205006', time: dt(-11, 14), operator: '赵敏', type: '二维码标签下载', scope: '当前筛选结果 12 张', cond: '建筑楼层：中鼎大厦C座 / 1层', cols: '标签张数：12', result: '成功', valid: shift(-4) },
    { id: 'EX20261202007', time: dt(-14, 9), operator: '黄钰琳', type: '设备台账', scope: '全部设备 47 台', cond: '无筛选条件', cols: '默认 9 列 + 到期时间', result: '成功', valid: shift(-7) },
    { id: 'EX20261128008', time: dt(-18, 15), operator: '刘晓峰', type: 'AI 合并', scope: '合并 2 个来源批次', cond: '来源批次链：EX20261214002、EX20261213003', cols: '同字段列快照 + 冲突标注', result: '成功', valid: shift(-11) }
  ];
  /* ======================================================================
     v2.2 诊断报告：与《设备诊断报告详情(1).pdf》内容一致
     报告 = 项目 + 某个固定周期，冻结该周期内所有设备运行数据形成的多设备报告
     结构：报告头 → 诊断结论与异常汇总 → 诊断过程时间轴 → 设备运行汇总
           → 设备明细（按设备分区，逐项：诊断项 / 标准值 / 实测值 / 结果 / 采集时间）
     ====================================================================== */
  var diagItemDefs = [
    { name: '运行状态', std: '-', value: '启动', unit: '', chart: false, axis: '' },
    { name: '管网压力', std: '-', value: '0.14', unit: 'Mpa', chart: true, axis: '0 ~ 0.15 Mpa' },
    { name: '最不利点压力', std: '-', value: '0.15', unit: 'Mpa', chart: true, axis: '0 ~ 0.15 Mpa' },
    { name: '低区流量开关', std: '-', value: '停止', unit: '', chart: false, axis: '' },
    { name: '高区流量开关', std: '-', value: '停止', unit: '', chart: false, axis: '' },
    { name: '报警阀压力开关', std: '-', value: '停止', unit: '', chart: true, axis: '0 ~ 0.15 Mpa' },
    { name: '水流开关', std: '-', value: '停止', unit: '', chart: false, axis: '' },
    { name: '有功电能', std: '-', value: '0', unit: 'kWh', chart: true, axis: '0 ~ 1 kWh' },
    { name: 'A相电流', std: '-', value: '1.31', unit: 'A', chart: true, axis: '0 ~ 1.5 A' },
    { name: 'B相电流', std: '-', value: '1.23', unit: 'A', chart: true, axis: '0 ~ 1.5 A' },
    { name: 'C相电流', std: '-', value: '1.19', unit: 'A', chart: true, axis: '0 ~ 1.5 A' },
    { name: '有功功率', std: '-', value: '0.4', unit: 'kW', chart: true, axis: '0 ~ 0.5 kW' },
    { name: 'A相电压', std: '-', value: '233.2', unit: 'V', chart: true, axis: '0 ~ 250 V' },
    { name: 'B相电压', std: '-', value: '231.2', unit: 'V', chart: true, axis: '0 ~ 250 V' },
    { name: 'C相电压', std: '-', value: '228.9', unit: 'V', chart: true, axis: '0 ~ 250 V' }
  ];
  var diagSystems = ['水喷雾灭火系统', '火灾自动报警系统', '消防给水系统', '应急照明与疏散系统', '防排烟系统', '气体灭火系统'];
  function diagItems(day, devIdx, abnormalPlan) {
    return diagItemDefs.map(function (x, i) {
      var ab = (abnormalPlan || []).filter(function (a) { return a.i === i; })[0];
      var v = x.value, num = Number(v);
      if (!ab && num === num && x.value !== '' && x.unit) {
        // 同一报告内不同设备的实测值略有差异，量级与 PDF 一致
        v = (num + (devIdx % 5) * 0.01 * (i % 2 ? -1 : 1)).toFixed(x.unit === 'V' ? 1 : (num < 1 ? 2 : 2));
      }
      return {
        name: x.name, std: ab ? ab.std : x.std, value: ab ? ab.value : v, unit: x.unit,
        result: ab ? ab.result : '正常', time: day + ' ' + (i === 2 ? '12:58:12' : i === 8 || i === 9 ? '12:56:50' : i === 11 ? '12:56:52' : '12:56:48'),
        chart: x.chart, axis: x.axis, type: x.unit ? '数值' : '状态'
      };
    });
  }
  function localDay(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function makeDiagReport(k) {
    var latest = k === 0;
    var base = new Date('2026-12-06T00:00:00'); base.setDate(base.getDate() - k * 7);
    var to = localDay(base);
    var from = new Date(base); from.setDate(from.getDate() - 6);
    var fromS = localDay(from);
    var genDay = new Date(from); genDay.setDate(from.getDate() + 3);
    var genDate = localDay(genDay);
    var no = latest ? 'ZD-000282-20261203-004' : 'ZD-000282-' + genDate.replace(/-/g, '') + '-' + String(k).padStart(3, '0');
    var system = latest ? '水喷雾灭火系统' : diagSystems[k % diagSystems.length];
    var names = ['水泵', '消防泵控制柜', '湿式报警阀', '末端试水装置', '室内消火栓', '消防水池液位计', '稳压泵', '水流指示器', '喷淋泵', '消防水带'];
    var cnt = latest ? 8 : 5 + (k % 3);
    var start = k <= 1 ? 0 : (k * 3) % 18; /* v4.1：同一设备可出现在多个冻结周期报告里 */
    var pool = devices.slice(start, start + cnt);
    if (pool.length < cnt) pool = devices.slice(0, cnt);
    var devs = pool.map(function (d, di) {
      // 最新报告与 PDF 一致：全部正常；历史周期保留异常项供「异常带入巡检」演示
      var plan = [];
      if (!latest && k % 2 === 1 && di === 0) plan = [
        { i: 12, std: '198~242V', value: '187', result: '低于标准值' },
        { i: 0, std: '启动', value: '中断', result: '异常' },
        { i: 8, std: '≥0.8A', value: '0.32', result: '低于标准值' }
      ];
      if (!latest && k % 3 === 2 && di === 1) plan = [{ i: 1, std: '≥0.10 Mpa', value: '0.04', result: '低于标准值' }];
      var its = diagItems(genDate, di, plan);
      return {
        deviceId: d.id, name: di === 0 && latest ? '水泵' : names[di % names.length], code: d.code,
        catName: d.catName, loc: d.building + ' / ' + d.floor + ' / ' + d.loc,
        start: genDate + ' 12:56:48', end: genDate + ' 12:58:14', duration: '1 分 25 秒',
        channel: '电脑端', operator: '业主1114', items: its,
        abnormal: its.filter(function (x) { return x.result !== '正常'; }).length,
        status: its.some(function (x) { return x.result !== '正常'; }) ? '异常' : '正常'
      };
    });
    return {
      id: 'DR' + String(1000 - k * 7), no: no, name: latest ? '消防给水系统设备运行诊断' : system + '设备运行诊断',
      company: '诺盾博达控股集团有限公司',
      project: '云南诺盾消防展会', subProject: '办公室项目StringId', addr: '云南省昆明市官渡区太和街道广昆线',
      system: system, cycleName: '周诊断', cycleFrom: fromS, cycleTo: to,
      freezeTime: genDate + ' 12:58:14', genTime: genDate + ' 12:58',
      diagStart: genDate + ' 12:56', diagEnd: genDate + ' 12:58',
      runStart: genDate + ' 12:56:48', runEnd: genDate + ' 12:58:14', duration: '1 分 25 秒',
      channel: '电脑端', operator: '业主1114', publisher: '黄钰琳',
      status: '已发布', version: 'V' + (6 - k) + '.0', qr: '扫码手机查看 电子报告',
      devices: devs
    };
  }
  var diagReports = [];
  for (var rk = 0; rk < 6; rk++) diagReports.push(makeDiagReport(rk));
  function diagSummary(r) {
    var items = 0, ab = 0, abd = 0;
    (r.devices || []).forEach(function (d) { items += (d.items || []).length; var n = d.items.filter(function (x) { return x.result !== '正常'; }).length; ab += n; if (n) abd++; });
    return { devices: r.devices.length, normalDevs: r.devices.length - abd, abnormalDevs: abd, items: items, abnormalItems: ab, conclusion: ab ? '存在异常项，建议重点关注' : '全部正常' };
  }
  function diagOf(deviceId, reportId) {
    var list = reportId ? diagReports.filter(function (r) { return r.id === reportId || r.no === reportId; }) : diagReports;
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      for (var j = 0; j < r.devices.length; j++) if (r.devices[j].deviceId === deviceId) return { report: r, dev: r.devices[j] };
    }
    return null;
  }
  function hasDiag(deviceId) { return !!diagOf(deviceId); }
  /* v4.1：一台设备可能出现在多份「项目 + 固定周期」冻结报告里 */
  function diagListOf(deviceId) {
    var out = [];
    diagReports.forEach(function (r) {
      r.devices.forEach(function (d) { if (d.deviceId === deviceId) out.push({ report: r, dev: d }); });
    });
    return out;
  }
  // 兼容旧入口：设备维度的报告摘要（现统一由周期报告设备明细派生）
  var reports = [];
  diagReports.forEach(function (r) {
    r.devices.forEach(function (d) {
      reports.push({ id: r.no, reportId: r.id, deviceId: d.deviceId, time: r.genTime, project: r.project, system: r.system, range: r.cycleFrom + ' ~ ' + r.cycleTo, score: d.abnormal ? 72 : 88, conclusion: d.status, abnormal: d.abnormal, items: d.items.filter(function (x) { return x.result !== '正常'; }) });
    });
  });

  /* ---------- v3.0 转换后清单 / 导入清单示例数据 ---------- */
  var TEMPLATE_COLS = ['设备名称*', '设备编号', '建筑', '楼层', '安装位置', '维保设备类型', '到期时间', '责任人', '备注自定义'];
  var CONVERT_MAP = [
    { src: '设备名', dst: '设备名称*', conf: '高' }, { src: '编号', dst: '设备编号', conf: '高' },
    { src: '楼栋', dst: '建筑', conf: '高' }, { src: '所在层', dst: '楼层', conf: '中' },
    { src: '维保到期', dst: '到期时间', conf: '中' }, { src: '维保类别', dst: '维保设备类型', conf: '中' },
    { src: '负责人', dst: '责任人', conf: '低' }, { src: '备注自定义', dst: '未匹配', conf: '低' }
  ];
  var convertRows = [];
  for (var ci = 0; ci < 12; ci++) {
    var cd = devices[ci];
    convertRows.push({
      no: ci + 1, cols: {
        '设备名称*': cd.name, '设备编号': 'XF-' + (20261000 + ci), '建筑': ci === 2 ? '数据中心机房' : cd.building,
        '楼层': cd.floor, '安装位置': cd.loc, '维保设备类型': cd.mtype,
        '到期时间': cd.expire || shift(60 + ci * 7), '责任人': ci === 6 ? '王工' : cd.owner,
        '备注自定义': ci % 3 === 0 ? '线下台账原备注 ' + (ci + 1) : ''
      },
      low: ci === 2 ? ['建筑'] : ci === 6 ? ['责任人', '维保设备类型'] : (ci === 3 ? ['楼层'] : []),
      unmapped: ci % 3 === 0 ? ['备注自定义'] : []
    });
  }
  var importRows = convertRows.map(function (r) {
    var errs = [];
    if (r.no === 3) errs.push({ col: '建筑', msg: '建筑「数据中心机房」未在平台配置，请先建立基础数据' });
    if (r.no === 7) errs.push({ col: '责任人', msg: '责任人账号「王工」未建立，请先在人员管理中创建' });
    if (r.no === 12) errs.push({ col: '维保设备类型', msg: '字典值与平台不一致' });
    return { no: r.no, cols: r.cols, errs: errs };
  });

  /* ---------- 判定口径（同源） ---------- */
  function byId(id) { for (var i = 0; i < devices.length; i++) if (devices[i].id === id) return devices[i]; return null; }
  function expState(d) {
    var n = dayDiff(d.expire);
    if (n === null) return '正常';
    if (n < 0) return '已到期';
    if (n <= 30) return '即将到期';
    return '正常';
  }
  function taskOf(d) { return tasks.filter(function (t) { return t.status !== '作废' && t.deviceIds.indexOf(d.id) >= 0; }); }
  function patrolState(d) {
    var ts = taskOf(d);
    if (!ts.length) return '未安排';
    var recs = records.filter(function (r) { return r.deviceId === d.id; });
    var undone = ts.some(function (t) { return t.status === '进行中' && !recs.some(function (r) { return r.taskId === t.id && r.checkStatus === '已检查'; }); });
    if (undone) {
      var started = recs.some(function (r) { return ts.some(function (t) { return t.id === r.taskId; }); });
      return started ? '巡检中' : '待巡检';
    }
    return '已完成';
  }
  function taskCount(d) { return taskOf(d).length; }
  function riskDev(d) { return d.alarms >= 3 || d.replaceCnt >= 3 || d.repairCnt >= 3; }
  function stats() {
    return [
      { key: 'total', label: '消防设施总数', value: devices.length },
      { key: 'replace30', label: '近30天内更换', value: replaces.filter(function (r) { return dayDiff(r.time.slice(0, 10)) >= -30; }).length },
      { key: 'repair30', label: '近30天维修', value: repairs.filter(function (r) { return dayDiff(r.reportTime.slice(0, 10)) >= -30; }).length },
      { key: 'repairing', label: '维修中', value: devices.filter(function (d) { return d.workStatus === '维修中'; }).length },
      { key: 'risk', label: '风险设备', value: devices.filter(riskDev).length },
      { key: 'soon', label: '即将到期 (30天内)', value: devices.filter(function (d) { return expState(d) === '即将到期'; }).length },
      { key: 'expired', label: '已到期', value: devices.filter(function (d) { return expState(d) === '已到期'; }).length },
      { key: 'lastAbnormal', label: '近一次巡检异常', value: devices.filter(function (d) { return d.lastAbnormal; }).length }
    ];
  }
  // 5.5.1 十一状态项：周期组四项互斥、到期组三态互斥、巡检组四态互斥，近一次巡检异常为独立标记
  var stateItems = [
    { name: '日检', group: '周期组', test: function (d) { return d.cycle === '日检'; } },
    { name: '月检', group: '周期组', test: function (d) { return d.cycle === '月检'; } },
    { name: '季检', group: '周期组', test: function (d) { return d.cycle === '季检'; } },
    { name: '年检', group: '周期组', test: function (d) { return d.cycle === '年检'; } },
    { name: '即将到期', group: '到期组', test: function (d) { return expState(d) === '即将到期'; } },
    { name: '已到期', group: '到期组', test: function (d) { return expState(d) === '已到期'; } },
    { name: '未安排', group: '巡检组', test: function (d) { return patrolState(d) === '未安排'; } },
    { name: '待巡检', group: '巡检组', test: function (d) { return patrolState(d) === '待巡检'; } },
    { name: '巡检中', group: '巡检组', test: function (d) { return patrolState(d) === '巡检中'; } },
    { name: '已完成', group: '巡检组', test: function (d) { return patrolState(d) === '已完成'; } },
    { name: '近一次巡检异常', group: '独立标记', test: function (d) { return d.lastAbnormal; } }
  ];
  function itemCount(item) { return devices.filter(item.test).length; }
  function hitItems(keys) { return devices.filter(function (d) { return stateItems.some(function (it) { return keys.indexOf(it.name) >= 0 && it.test(d); }); }); }

  // 统一筛选：列表 / 导出 / 二维码 / 统计卡同源
  function filter(cfg) {
    cfg = cfg || {};
    return devices.filter(function (d) {
      if (cfg.space) {
        var nd = cfg.space;
        if (nd.type === '建筑' && d.building !== nd.name) return false;
        if (nd.type === '楼层' && (d.building !== nd.parent || d.floor !== nd.name)) return false;
      }
      if (cfg.keyword) { var k = cfg.keyword.toLowerCase(); if ((d.name + d.code).toLowerCase().indexOf(k) < 0) return false; }
      if (cfg.catId && d.catId !== cfg.catId) return false;
      if (cfg.dept && d.dept !== cfg.dept) return false;
      if (cfg.workStatus && d.workStatus !== cfg.workStatus) return false;
      if (cfg.expState && expState(d) !== cfg.expState) return false;
      if (cfg.patrolState && patrolState(d) !== cfg.patrolState) return false;
      if (cfg.checkStatus && d.checkStatus !== cfg.checkStatus) return false;
      if (cfg.posCfg && d.posCfg !== cfg.posCfg) return false;
      if (cfg.loc && d.loc !== cfg.loc) return false;
      if (cfg.owner && d.owner !== cfg.owner) return false;
      if (cfg.sysGroup && d.sysGroup !== cfg.sysGroup) return false;
      if (cfg.groupId) { var gp = groups.filter(function (x) { return x.name === cfg.groupId; })[0]; if (!gp || gp.deviceIds.indexOf(d.id) < 0) return false; }
      if (cfg.expFrom && (!d.expire || d.expire < cfg.expFrom)) return false;
      if (cfg.expTo && (!d.expire || d.expire > cfg.expTo)) return false;
      if (cfg.ranges) {
        for (var f in cfg.ranges) {
          var r = cfg.ranges[f]; var v = Number(d[f] || 0);
          if (r.min !== '' && r.min != null && v < Number(r.min)) return false;
          if (r.max !== '' && r.max != null && v > Number(r.max)) return false;
        }
      }
      if (cfg.statKey) {
        var m = { total: function () { return true; }, replace30: function () { return replaces.some(function (r) { return r.deviceId === d.id && dayDiff(r.time.slice(0, 10)) >= -30; }); }, repair30: function () { return repairs.some(function (r) { return r.deviceId === d.id && dayDiff(r.reportTime.slice(0, 10)) >= -30; }); }, repairing: function () { return d.workStatus === '维修中'; }, risk: riskDev, soon: function () { return expState(d) === '即将到期'; }, expired: function () { return expState(d) === '已到期'; }, lastAbnormal: function () { return d.lastAbnormal; } };
        if (m[cfg.statKey] && !m[cfg.statKey](d)) return false;
      }
      return true;
    });
  }

  /* v4.8：巡检异常闭环数据（AI 建议单 / 隐患 / 待办工单 / 转单留痕） */
  var aiSuggestions = [];
  var hazards = [];
  var workOrders = [];
  var inspTransfers = [];

  var DB = {
    TODAY: TODAY, dayDiff: dayDiff, shift: shift, dt: dt, pick: pick,
    catTree: catTree, catFlat: catFlat, deptTree: deptTree, deptFlat: deptFlat,
    mtypeTree: mtypeTree, mtypeFlat: mtypeFlat, ftypeTree: ftypeTree, ftypeFlat: ftypeFlat,
    partGroupTree: partGroupTree, partGroupFlat: partGroupFlat,
    spaceTree: spaceTree, pointDict: pointDict, owners: owners, models: models, makers: makers, brands: brands,
    sysGroups: sysGroups, cycles: cycles, workStatuses: workStatuses, commonReasons: commonReasons, users: users,
    devices: devices, tasks: tasks, records: records, parts: parts, docs: docs, replaces: replaces, repairs: repairs,
    aiSuggestions: aiSuggestions, hazards: hazards, workOrders: workOrders, inspTransfers: inspTransfers,
    groups: groups, printBatches: printBatches, exportBatches: exportBatches, reports: reports,
    TEMPLATE_COLS: TEMPLATE_COLS, CONVERT_MAP: CONVERT_MAP, convertRows: convertRows, importRows: importRows,
    diagReports: diagReports, diagItemDefs: diagItemDefs, diagSystems: diagSystems,
    diagSummary: diagSummary, diagOf: diagOf, hasDiag: hasDiag,
    stateItems: stateItems, byId: byId, expState: expState, patrolState: patrolState, taskCount: taskCount, diagListOf: diagListOf,
    taskOf: taskOf, riskDev: riskDev, stats: stats, itemCount: itemCount, hitItems: hitItems, filter: filter,
    // 列定义（台账-03 默认 9 个业务字段列 + 3 结构列）
    defaultCols: ['name', 'mtype', 'ftype', 'workStatus', 'expState', 'buildingFloor', 'loc', 'patrolState', 'code', 'owner'],
    allCols: [
      { key: 'name', label: '设备名称', frozen: true },
      { key: 'mtype', label: '维保设备类型' }, { key: 'ftype', label: '设施类型' },
      { key: 'workStatus', label: '工作状态' }, { key: 'expState', label: '到期情况' },
      { key: 'buildingFloor', label: '建筑楼层' }, { key: 'loc', label: '安装位置' },
      { key: 'patrolState', label: '巡检状态' }, { key: 'code', label: '设备编号' },
      { key: 'owner', label: '责任人' }, { key: 'posCfg', label: '位置配置' },
      { key: 'catPath', label: '设备分类' }, { key: 'sysGroup', label: '系统分组' },
      { key: 'dept', label: '所属部门' }, { key: 'model', label: '规格型号' },
      { key: 'maker', label: '生产厂家' }, { key: 'brand', label: '品牌' },
      { key: 'prodDate', label: '生产日期' }, { key: 'runDate', label: '投运日期' },
      { key: 'expire', label: '到期时间' }, { key: 'cycle', label: '巡检维保统计周期' },
      { key: 'lnglat', label: '经纬度' }, { key: 'photo', label: '设备照片' },
      { key: 'groupNames', label: '设备组' }, { key: 'created', label: '创建时间' }
    ],
    colLabel: function (k) { var c = DB.allCols.filter(function (x) { return x.key === k; })[0]; return c ? c.label : k; }
  };
  w.DB = DB;
})(window);
