// 시험용(spike): 자동 PiP가 설치형 앱 창 최소화에서 뜨는지 확인한다. 버리는 코드.
(() => {
  const TAG = '[YTM-Widget]';
  let pipWin = null;

  const video = () => document.querySelector('video');
  const clickBar = (sel) => {
    const b = document.querySelector(`ytmusic-player-bar ${sel}`);
    if (b) b.click();
    else console.warn(TAG, '버튼을 못 찾음:', sel);
  };
  const fmt = (s) =>
    Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00';

  function trackInfo() {
    const m = navigator.mediaSession.metadata;
    const v = video();
    const art = m?.artwork?.length ? m.artwork[m.artwork.length - 1].src : '';
    return {
      title: m?.title ?? '',
      artist: m?.artist ?? '',
      art,
      playing: v ? !v.paused : false,
      cur: v?.currentTime ?? 0,
      dur: v?.duration ?? 0,
    };
  }

  const CSS = `
    * { box-sizing: border-box; margin: 0; }
    body { background: #121212; color: #fff; font: 13px system-ui, sans-serif; overflow: hidden; user-select: none; }
    .w { display: flex; gap: 10px; padding: 10px; height: 100vh; align-items: center; }
    .art { width: 84px; height: 84px; border-radius: 6px; object-fit: cover; background: #333; flex: none; }
    .info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
    .title { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .artist { color: #aaa; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .bar { height: 4px; background: #444; border-radius: 2px; cursor: pointer; margin-top: 4px; }
    .fill { height: 100%; width: 0; background: #f03; border-radius: 2px; }
    .time { color: #888; font-size: 11px; }
    .ctrls { display: flex; gap: 6px; }
    button { background: none; border: 0; color: #fff; font-size: 16px; cursor: pointer; padding: 2px 6px; border-radius: 4px; }
    button:hover { background: #333; }
    .back { margin-left: auto; font-size: 11px; color: #aaa; }
  `;

  function el(d, tag, cls, text) {
    const e = d.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function buildWidget(win) {
    const d = win.document;
    const sheet = new win.CSSStyleSheet();
    sheet.replaceSync(CSS);
    d.adoptedStyleSheets = [sheet];

    const root = el(d, 'div', 'w');
    const art = el(d, 'img', 'art');
    const info = el(d, 'div', 'info');
    const title = el(d, 'div', 'title');
    const artist = el(d, 'div', 'artist');
    const bar = el(d, 'div', 'bar');
    const fill = el(d, 'div', 'fill');
    const time = el(d, 'div', 'time');
    const ctrls = el(d, 'div', 'ctrls');
    const prev = el(d, 'button', '', '⏮');
    const play = el(d, 'button', '', '▶');
    const next = el(d, 'button', '', '⏭');
    const back = el(d, 'button', 'back', '돌아가기');

    bar.append(fill);
    ctrls.append(prev, play, next, back);
    info.append(title, artist, bar, time, ctrls);
    root.append(art, info);
    d.body.append(root);

    prev.onclick = () => clickBar('.previous-button');
    next.onclick = () => clickBar('.next-button');
    play.onclick = () => clickBar('#play-pause-button');
    back.onclick = () => {
      window.focus();
      win.close();
    };
    bar.onclick = (ev) => {
      const v = video();
      if (!v || !Number.isFinite(v.duration)) return;
      v.currentTime = (ev.offsetX / bar.clientWidth) * v.duration;
    };

    const update = () => {
      const t = trackInfo();
      title.textContent = t.title || '재생 중인 곡 없음';
      artist.textContent = t.artist;
      if (t.art && art.src !== t.art) art.src = t.art;
      play.textContent = t.playing ? '⏸' : '▶';
      fill.style.width = t.dur ? `${(t.cur / t.dur) * 100}%` : '0';
      time.textContent = `${fmt(t.cur)} / ${fmt(t.dur)}`;
    };
    update();
    const timer = win.setInterval(update, 500);
    win.addEventListener('pagehide', () => {
      win.clearInterval(timer);
      pipWin = null;
      console.log(TAG, '위젯 닫힘');
    });
  }

  async function openWidget(source) {
    if (pipWin && !pipWin.closed) return;
    if (!('documentPictureInPicture' in window)) {
      console.warn(TAG, '이 Chrome은 Document PiP를 지원하지 않음');
      return;
    }
    try {
      pipWin = await documentPictureInPicture.requestWindow({ width: 340, height: 110 });
      console.log(TAG, '위젯 열림, 계기:', source);
      buildWidget(pipWin);
    } catch (e) {
      console.warn(TAG, '위젯 열기 실패:', source, e);
    }
  }

  function registerAutoPip() {
    try {
      navigator.mediaSession.setActionHandler('enterpictureinpicture', (details) => {
        console.log(TAG, 'enterpictureinpicture 호출됨', details);
        openWidget('auto');
      });
      console.log(TAG, '자동 PiP 핸들러 등록됨');
    } catch (e) {
      console.warn(TAG, '이 Chrome은 enterpictureinpicture를 지원하지 않음', e);
    }
  }

  registerAutoPip();

  document.addEventListener('visibilitychange', () => {
    console.log(TAG, '페이지 상태:', document.visibilityState);
  });

  window.addEventListener('DOMContentLoaded', () => {
    registerAutoPip(); // 페이지가 핸들러를 덮어썼을 경우 대비
    const b = document.createElement('button');
    b.textContent = '위젯';
    Object.assign(b.style, {
      position: 'fixed', right: '16px', bottom: '84px', zIndex: '9999',
      padding: '6px 12px', borderRadius: '16px', border: '0',
      background: '#f03', color: '#fff', cursor: 'pointer', font: '600 12px system-ui',
    });
    b.onclick = () => openWidget('button');
    document.body.append(b);
  });
})();
