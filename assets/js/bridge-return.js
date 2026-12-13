(() => {
  const back = document.querySelector(".case-return");
  const previous = new URLSearchParams(location.search).get("from");
  if (!previous || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(previous)) return;
  const bridge = new URL(back.href);
  bridge.searchParams.set("project", previous);
  back.href = bridge.href;
})();
