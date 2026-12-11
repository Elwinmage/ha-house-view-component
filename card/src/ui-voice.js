// Voice commands (voice.js) on the card: a small box with a microphone (the speech recognition of the browser,
// where it has one) and a field to type in; what the view can do itself it does — show a room, find something,
// make it ring — and anything else goes to Assist, whose answer is written in the box. Plain functions of the card
// instance, like ui-general.js.
import { html, nothing } from 'lit';
import { parseWhen } from './summary.js';
import { answerWhen } from './ui-summary.js';

import { ringable } from './ring.js';
import { findItems, goToItem, ringItem } from './ui-find.js';
import { assistSpeech, parseCommand } from './voice.js';

/** The speech recognition of the browser, or null (Firefox, some webviews). */
const Recognition = () => (typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)) || null;

export function toggleVoice(card) {
  if (card._voice) {
    if (card._voice.rec) card._voice.rec.abort();
    card._voice = null;
  } else {
    card._voice = { text: '', reply: '', listening: false, rec: null, conv: null };
    if (Recognition()) listen(card);
  }
  card.requestUpdate();
}

/** Listen to one sentence, then do what it says. */
function listen(card) {
  const v = card._voice;
  const R = Recognition();
  if (!v || !R) return;
  if (v.rec) v.rec.abort();
  const rec = new R();
  rec.lang = (card._hass && card._hass.language) || 'en';
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  rec.onresult = (e) => {
    const res = e.results[e.results.length - 1];
    v.text = res[0].transcript;
    card.requestUpdate();
    if (res.isFinal) handle(card, v.text);
  };
  rec.onerror = (e) => {
    v.reply = e && e.error === 'not-allowed' ? card._t('voice_denied') : '';
    v.listening = false;
    card.requestUpdate();
  };
  rec.onend = () => {
    v.listening = false;
    v.rec = null;
    card.requestUpdate();
  };
  v.rec = rec;
  v.listening = true;
  try {
    rec.start();
  } catch (err) {
    v.listening = false;
  }
  card.requestUpdate();
}

/** Do what a sentence says: the view itself when it can, else Assist. */
export async function handle(card, text) {
  const v = card._voice;
  if (!v || !String(text || '').trim()) return;
  const t = card._t;
  // "when did…?": answered from the history (ui-summary.js)
  const subject = parseWhen(text);
  if (subject) {
    v.reply = '…';
    card.requestUpdate();
    try {
      v.reply = await answerWhen(card, subject);
    } catch (err) {
      v.reply = t('replay_error');
    }
    card.requestUpdate();
    return;
  }
  const items = findItems(card).map((it) => ({ ...it, ringable: ringable(it.ring) }));
  const cmd = parseCommand(text, items);
  if (cmd && cmd.item) {
    if (cmd.kind === 'ring') {
      await ringItem(card, cmd.item.ring);
      v.reply = t('voice_ringing').replace('{name}', cmd.item.name);
    } else {
      goToItem(card, cmd.item);
      v.reply = cmd.item.room || cmd.item.pos ? t('voice_here').replace('{name}', cmd.item.name) : t('find_nowhere');
    }
    card.requestUpdate();
    return;
  }
  const h = card._realHass || card._hass;
  if (!h || !h.callWS) return;
  v.reply = '…';
  card.requestUpdate();
  try {
    const answer = await h.callWS({ type: 'conversation/process', text, language: h.language, conversation_id: v.conv || undefined });
    v.conv = (answer && answer.conversation_id) || v.conv;
    v.reply = assistSpeech(answer) || t('voice_done');
  } catch (err) {
    v.reply = `${t('error')} : ${(err && err.message) || err}`;
  }
  card.requestUpdate();
}

export function renderVoice(card) {
  const v = card._voice;
  if (!v || card._status !== 'ready') return nothing;
  const t = card._t;
  const canListen = !!Recognition();
  return html`<div class="voice-box" @pointerdown=${(e) => e.stopPropagation()}>
    <div class="vb-row">
      ${
        canListen
          ? html`<button class=${`vb-mic ${v.listening ? 'on' : ''}`} title=${t('voice_listen')} @click=${() => listen(card)}>
              <ha-icon icon=${v.listening ? 'mdi:microphone' : 'mdi:microphone-outline'}></ha-icon>
            </button>`
          : nothing
      }
      <input
        type="text"
        placeholder=${t('voice_placeholder')}
        .value=${v.text}
        @input=${(e) => (v.text = e.target.value)}
        @keydown=${(e) => e.key === 'Enter' && handle(card, v.text)}
      />
      <button class="vb-send" title=${t('voice_send')} @click=${() => handle(card, v.text)}><ha-icon icon="mdi:send"></ha-icon></button>
      <button class="x" @click=${() => toggleVoice(card)}>✕</button>
    </div>
    ${v.reply ? html`<div class="vb-reply">${v.reply}</div>` : html`<div class="vb-hint">${t('voice_hint')}</div>`}
  </div>`;
}
