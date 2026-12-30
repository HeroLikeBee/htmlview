/* ==========================================================================
   xc-shell.js — 多页面共享外壳（v2）
   每个功能模块一个独立 HTML 页面，顶部 / 页签 / 左侧菜单 / 浮层由本文件统一注入，
   保证风格一致且任一页面都可单独打开调整。
   ========================================================================== */
(function (w) {
  'use strict';
  var PAGES = {
    ledger: 'index.html', detail: 'detail.html', inspection: 'inspection.html',
    groups: 'groups.html', parts: 'parts.html', overdue: 'overdue.html', printlog: 'printlog.html',
    exportlog: 'exportlog.html', diagnosis: 'diagnosis.html', mobile: 'mobile.html'
  };
  w.PAGE_FILES = PAGES;

  function shell(page) {
    return '<header class="xc-top">' +
      '<div class="xc-logo"><span class="lg">✦</span>诺安云·星辰</div>' +
      '<span class="xc-proj" title="当前项目">⌖ 当前项目 · 云南诺盾消防展会</span>' +
      '<nav class="xc-topmenu" id="topMenu"></nav>' +
      '<div class="xc-topright">' +
        '<span class="ico" title="搜索">⌕</span><span class="ico badge" title="消息通知">🔔<i>3</i></span>' +
        '<span class="ico" title="工具">✣</span>' +
        '<span class="xc-user"><span class="xc-avatar">黄</span><span>黄钰琳 ▾</span></span>' +
      '</div></header>' +
      '<div class="xc-tabs" id="tabBar"></div>' +
      '<div class="xc-body">' +
        '<aside class="xc-side" id="sideMenu"></aside>' +
        '<main class="xc-main" id="mainArea">' +
          '<div class="xc-crumb" id="crumb"></div>' +
          '<div class="xc-page on" id="page-' + page + '"></div>' +
        '</main>' +
      '</div>' +
      '<div class="xc-mask" id="modalMask"><div class="xc-modal" id="modalBox"></div></div>' +
      '<div class="xc-drawer-mask" id="drawerMask"></div>' +
      '<div class="xc-drawer" id="drawerBox"></div>' +
      '<div class="xc-toasts" id="toasts"></div>' +
      '<div class="xc-note" id="notePanel"><div class="h">📘 规则说明 <span class="xc-v46-notebadge">仅原型查看 · 正式系统不显示</span><span class="sp"></span>' +
        '<span class="xc-btn text sm" id="noteClose" data-act="note-close">收起</span></div>' +
        '<div class="xc-v46-notetabs" id="noteTabs"></div>' +
        '<div class="b" id="noteBody"></div></div>';
  }

  var page = document.body && document.body.dataset ? (document.body.dataset.page || 'ledger') : 'ledger';
  w.CURRENT_PAGE = PAGES[page] ? page : 'ledger';
  document.body.innerHTML = shell(w.CURRENT_PAGE);
})(window);
