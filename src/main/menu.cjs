const { Menu } = require("electron");
// The default Electron menu is in English and binds Command-R to a page reload.
module.exports = function menu(run) {
  const item = (label, command, accelerator) => ({
    label,
    accelerator,
    click: () => run(command),
  });
  const line = { type: "separator" };
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: "Mello",
        submenu: [
          { role: "about", label: "Mello에 관하여" },
          line,
          item("설정…", "settings", "CmdOrCtrl+,"),
          line,
          { role: "hide", label: "Mello 가리기" },
          { role: "hideOthers", label: "다른 앱 가리기" },
          { role: "unhide", label: "모두 보기" },
          line,
          { role: "quit", label: "Mello 종료" },
        ],
      },
      {
        label: "파일",
        submenu: [
          item("새 메일", "compose", "CmdOrCtrl+N"),
          item("새 메일 확인", "refresh", "Shift+CmdOrCtrl+N"),
          line,
          { role: "close", label: "창 닫기" },
        ],
      },
      {
        label: "편집",
        submenu: [
          { role: "undo", label: "실행 취소" },
          { role: "redo", label: "실행 복귀" },
          line,
          { role: "cut", label: "오려두기" },
          { role: "copy", label: "복사하기" },
          { role: "paste", label: "붙여넣기" },
          { role: "selectAll", label: "전체 선택" },
          line,
          item("메일 검색", "search", "CmdOrCtrl+F"),
        ],
      },
      {
        label: "보기",
        submenu: [
          { role: "resetZoom", label: "실제 크기" },
          { role: "zoomIn", label: "확대" },
          { role: "zoomOut", label: "축소" },
          line,
          { role: "togglefullscreen", label: "전체 화면" },
        ],
      },
      {
        label: "메일",
        submenu: [
          item("답장", "reply", "CmdOrCtrl+R"),
          item("전체 답장", "replyAll", "Shift+CmdOrCtrl+R"),
          item("전달", "forward", "Shift+CmdOrCtrl+F"),
          line,
          item("보관", "archive", "Ctrl+Cmd+A"),
          item("읽음 / 안 읽음 전환", "unread", "Shift+CmdOrCtrl+U"),
          item("별표 전환", "star", "Shift+CmdOrCtrl+L"),
          item("휴지통으로 이동", "trash"),
          line,
          item("이전 메일", "previous", "CmdOrCtrl+["),
          item("다음 메일", "next", "CmdOrCtrl+]"),
        ],
      },
      {
        role: "windowMenu",
        label: "윈도우",
      },
    ]),
  );
};
