/* ==========================================================================
   xc-app.js — 启动 / 路由 / 页面说明映射
   ========================================================================== */
(function (w) {
  'use strict';
  var A = w.APP, U = w.UI;

  // 补充其余页面说明（R-18）
  U.notes.exportlog = {
    page: ['R-09 每次导出成功后生成一条导出记录，保存筛选条件快照与字段列快照；「重新导出」按快照复现同一份设备台账。', 'R-10 导出文件在有效期内可重复下载，超期后不可下载但记录元数据与明细保留；有效期按平台配置。'],
    el: ['台账-02 同一设备多批次字段冲突时标注「冲突 / 来源批次」交人工确认，不静默覆盖、不臆造缺失值。', '合并结果生成一条新的「合并导出记录」，来源模块标为「AI 合并」并保留来源批次链，人工确认后才生成最终文件。']
  };
  // v2.2：诊断页说明由 xc-diagnosis.js 统一维护（与 PDF 报告口径一致）

  // 启动：按 body[data-page] 决定当前模块，设备详情从 ?id= 读取设备主键
  var page = w.CURRENT_PAGE || 'ledger';
  // 恢复跨页上下文（筛选条件、勾选、子页签）
  try {
    var saved = JSON.parse(w.sessionStorage.getItem('xc_v2_state') || 'null');
    if (saved) {
      if (saved.sub) A.state.sub = saved.sub;
      if (saved.selected) A.state.selected = saved.selected;
      if (saved.filter) A.state.filter = saved.filter;
      if (saved.colKeys) A.state.colKeys = saved.colKeys;
      if (saved.view) A.state.view = saved.view;
      if (saved.statKey) A.state.statKey = saved.statKey;
      if (saved.spaceNode) A.state.spaceNode = saved.spaceNode;
    }
  } catch (e) { /* 忽略 */ }
  var m = /[?&]id=([^&]+)/.exec(String(w.location && w.location.search || ''));
  if (m) A.state.deviceId = decodeURIComponent(m[1]);
  if (!A.state.deviceId) A.state.deviceId = w.DB.devices[0].id;
  A.state.page = page;
  w.renderChrome();
  A.refresh();
  U.note(page);

  console.log('[星辰平台原型 v3.0] 当前模块：' + page + ' / ' + w.DB.devices.length + ' 台设备 / ' + w.DB.tasks.length + ' 个巡检任务 / ' + w.DB.records.length + ' 条巡检记录 / ' + w.DB.diagReports.length + ' 份周期诊断报告');
})(window);
