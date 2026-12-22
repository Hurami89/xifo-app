// app.js routes #downloads--... to Downloads and dispatches xi-page after each switch.
(() => {
  'use strict';
  const root = document.getElementById('downloads');
  const tab = document.getElementById('xifo-3ds-tab');
  const panel = document.getElementById('xifo-3ds-panel');
  const status = document.getElementById('xifo-3ds-status');
  const windows = document.getElementById('windows-panel');
  const intro = root?.querySelector('.pageintro p');
  const standalone = root?.hasAttribute('data-standalone');
  if (!root || !panel || !status || (!standalone && (!tab || !windows || !intro))) return;
  const originalIntro = intro?.textContent;
  const products = [
    {id: 'companion', repo: 'Hurami89/xifo-app', prefix: 'XIFO-3DS'},
    {id: 'game', repo: 'Hurami89/xi-forever-offline', prefix: 'XIFO-Hub-3DS'}
  ];
  const available = new Set();
  let pending = 0;
  let refreshAfter = 0;

  // The release job uploads its JSON last. A stable ZIP by itself can be a partial upload.
  function releaseFiles(release, product) {
    const tag = release?.tag_name;
    if (release?.draft !== false || release.prerelease !== false ||
        typeof tag !== 'string' || !/^v[0-9]+\.[0-9]+\.[0-9]+$/.test(tag) ||
        !Array.isArray(release.assets)) return;
    const base = 'https://github.com/' + product.repo + '/releases/download/' + tag + '/';
    function file(name, limit) {
      const matches = release.assets.filter(a => a?.name === name);
      const asset = matches[0];
      if (matches.length !== 1 || asset.state !== 'uploaded' ||
          !Number.isSafeInteger(asset.size) || asset.size < 1 || asset.size > limit ||
          asset.browser_download_url !== base + name) return;
      if (asset.digest != null && !/^sha256:[0-9a-f]{64}$/.test(asset.digest)) return;
      return asset;
    }
    const zip = file(product.prefix + '.zip', 33 * 1024 * 1024);
    const versioned = file(product.prefix + '-' + tag + '.zip', 33 * 1024 * 1024);
    const sums = file('SHA256SUMS-3DS.txt', 16384);
    const manifest = file(product.prefix + '.json', 16384);
    if (!zip || !versioned || !sums || !manifest || zip.size <= 22 ||
        zip.size !== versioned.size || (zip.digest && versioned.digest && zip.digest !== versioned.digest)) return;
    return {tag, zip, sums};
  }

  function show(product, files) {
    const unit = document.getElementById('xifo-3ds-' + product.id);
    const help = document.getElementById(unit.id + '-help');
    const zip = unit.querySelector('[data-zip]');
    const sums = unit.querySelector('[data-sums]');
    const build = unit.querySelector('[data-build]');
    if (files) {
      zip.href = files.zip.browser_download_url;
      sums.href = files.sums.browser_download_url;
      const size = files.zip.size < 1048576 ? Math.ceil(files.zip.size / 1024) + ' KiB'
        : (files.zip.size / 1048576).toFixed(2) + ' MiB';
      build.textContent = files.tag + ' · ' + size + ' · ' + files.zip.name;
      available.add(product.id);
    } else {
      zip.removeAttribute('href');
      sums.removeAttribute('href');
      build.textContent = '';
      available.delete(product.id);
    }
    unit.hidden = !files;
    help.hidden = !standalone && !files;
  }

  function display() {
    const requested = standalone || (!root.hidden && location.hash === tab.hash);
    const selected = requested && available.size > 0;
    panel.hidden = !standalone && !selected;
    if (standalone) {
      status.hidden = available.size === products.length;
      status.textContent = pending ? 'Checking for published handheld tests…' :
        !available.size ? 'No downloads could be verified right now. Check back after the next release. You can still read the setup guide below.' :
        !available.has('game') ? 'The Hub client download is unconfirmed. Check back after the next game release.' :
        !available.has('companion') ? 'The companion download is unconfirmed. Check back after the next XIFO app release.' : '';
      return;
    }
    status.hidden = !requested || selected;
    status.textContent = selected ? '' : pending ? 'Checking for published handheld tests…'
      : 'No handheld downloads could be verified. Reload to check again.';
    tab.hidden = !available.size;
    intro.textContent = selected ? 'Try a homebrew build on your handheld. Back up your SD card before you start.' : originalIntro;
    if (!requested) return; // The existing router owns all other platforms.
    windows.hidden = selected || !!pending;
    for (const link of root.querySelectorAll('.platform-switch a')) {
      if (link === tab && selected || link.hash === '#downloads' && !windows.hidden) {
        link.setAttribute('aria-current', 'true');
      } else link.removeAttribute('aria-current');
    }
  }

  async function refresh(product) {
    let files;
    let timer;
    try {
      const controller = new AbortController();
      timer = setTimeout(() => controller.abort(), 8000);
      const response = await fetch('https://api.github.com/repos/' + product.repo + '/releases/latest', {
        credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
        cache: 'no-store', signal: controller.signal
      });
      if (response.ok) files = releaseFiles(await response.json(), product);
    } catch {
      // One repository can be offline, rate limited or still building.
    } finally {
      clearTimeout(timer);
      pending--;
      show(product, files);
      display();
    }
  }

  function onPage() {
    if (!root.hidden && location.protocol === 'https:' && !pending && Date.now() >= refreshAfter) {
      refreshAfter = Date.now() + 5 * 60 * 1000;
      pending = products.length;
      for (const product of products) show(product);
      for (const product of products) refresh(product);
    }
    display();
  }
  window.addEventListener('xi-page', onPage);
  window.addEventListener('pageshow', event => {
    if (event.persisted) refreshAfter = 0;
    onPage();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) onPage();
  });
  onPage();
})();
