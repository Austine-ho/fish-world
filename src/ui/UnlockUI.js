// 完整版：說明、輸入靠港序號、前往靠港購買
import { h, panel, root } from './dom.js';
import { License, BUY_URL, FREE_MAPS } from '../core/License.js';
import { AudioEngine } from '../core/AudioEngine.js';

export function openUnlock(game, reason = '') {
  const { wrap, body } = panel({ title: '光影垂釣・完整版', onClose: () => wrap.remove() });
  wrap.querySelector('.panel').style.width = 'min(520px, 100%)';
  Object.assign(wrap.style, { position: 'fixed', zIndex: 60 });
  const draw = () => {
    body.innerHTML = '';
    if (License.isFull()) {
      body.append(h('p', { class: 'unlock-ok' }, '已啟用完整版，15 座水境全部開放。'), License.key() ? h('p', { class: 'muted' }, `序號：${License.key()}`) : null);
      return;
    }
    const input = h('input', { class: 'unlock-input', placeholder: 'XXXX-XXXX-XXXX-XXXX', maxlength: 24, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false' });
    const msg = h('p', { class: 'unlock-msg' });
    const go = h('button', { class: 'btn primary', onclick: async () => {
      go.disabled = true; msg.textContent = '驗證中…'; msg.className = 'unlock-msg';
      const r = await License.activate(input.value);
      go.disabled = false;
      if (r.ok) { AudioEngine.coin(); game.toast('完整版已啟用！所有水境都開放了'); game.lobby?.mount?.(); draw(); }
      else { msg.textContent = r.err; msg.className = 'unlock-msg err'; }
    } }, '啟用');
    body.append(
      reason ? h('p', { class: 'unlock-reason' }, reason) : null,
      h('p', {}, `免費版可以玩 ${FREE_MAPS.length} 座水境（晨霧松林溪谷、高山鏡面冰湖、秘境珊瑚環礁島）。完整版一次買斷 NT$199，開放其餘 14 座水境（含釣蝦場、潮間帶抓螃蟹），存檔、裝備、水族箱全部沿用；一組序號可用在 3 台裝置。`),
      h('ul', { class: 'unlock-list' }, h('li', {}, '地底螢光溶洞、雨夜霓虹港、極光冰原、天空之島…共 12 座'), h('li', {}, '對應的 60 多種新魚與圖鑑'), h('li', {}, '沒有內購、沒有廣告，一次買斷')),
      h('a', { class: 'btn primary unlock-buy', href: BUY_URL, target: '_blank', rel: 'noopener' }, '到靠港 DOCKIN 購買序號'),
      h('div', { class: 'unlock-row' }, input, go), msg);
  };
  draw();
  root().append(wrap);
  return wrap;
}
