/* 푸터 FAMILY SITE 버튼: 누르면 위로 목록을 펼치고, 바깥 클릭·Esc로 닫는다.
   링크는 HTML에 그대로 있고 hidden 속성으로만 숨긴다. */
(function () {
  var btn = document.querySelector('.family-btn');
  var list = btn && document.getElementById(btn.getAttribute('aria-controls'));
  if (!list) return;

  function setOpen(open) {
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    list.hidden = !open;
  }

  btn.addEventListener('click', function () { setOpen(list.hidden); });
  document.addEventListener('click', function (e) {
    if (!list.hidden && !btn.parentNode.contains(e.target)) setOpen(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !list.hidden) { setOpen(false); btn.focus(); }
  });
})();
