// Styles of the overlays of the card added with the heat maps, the room panel, the kiosk mode, the replay of the
// past hours, the flow of energy, the search and the voice: kept apart from the long sheet of house-view-card.js.
import { css } from 'lit';

export const featureStyles = css`
  /* ---- how the display keeps up (show_fps): the line of the corner and, once it is tapped, the report */
  .fps {
    position: absolute;
    right: 6px;
    bottom: 6px; /* the buttons of the views take the bottom left */
    z-index: 3;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 4px;
    max-width: calc(100% - 12px);
    max-height: calc(100% - 60px); /* the toolbar stays within reach above the report */
    color: #fff;
    font: 11px/1.4 monospace;
  }
  .fps.open {
    z-index: 5;
  }
  .fps.beside {
    right: calc(min(340px, 100% - 16px) + 14px);
    max-width: calc(100% - min(340px, 100% - 16px) - 20px);
  }
  .fps.beside.wide {
    right: calc(min(560px, 100% - 16px) + 14px);
    max-width: calc(100% - min(560px, 100% - 16px) - 20px);
  }
  .fps-bar {
    display: flex;
    gap: 4px;
  }
  .fps button {
    display: flex;
    align-items: center;
    margin: 0;
    padding: 2px 6px;
    border: 0;
    border-radius: 4px;
    background: rgba(0, 0, 0, 0.55);
    color: inherit;
    font: inherit;
    cursor: pointer;
    --mdc-icon-size: 14px;
  }
  .fps.open button {
    background: rgba(0, 0, 0, 0.82);
  }
  .fps button[aria-pressed='true'] {
    background: var(--primary-color, #1976d2);
  }
  .fps-line:empty::before {
    content: '… fps';
  }
  /* the text can be selected (long press on a phone), whatever the page around the card allows */
  .fps-report {
    flex: 1;
    min-height: 0;
    width: 640px;
    max-width: 100%;
    box-sizing: border-box;
    margin: 0;
    padding: 6px 8px;
    overflow: auto;
    border-radius: 4px;
    background: rgba(0, 0, 0, 0.82);
    font: inherit;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    user-select: text;
    -webkit-user-select: text;
    -webkit-touch-callout: default;
    cursor: text;
  }
  /* ---- heat maps */
  .heatchip ha-icon {
    --mdc-icon-size: 16px;
  }
  .heatlegend {
    background: rgba(20, 26, 36, 0.72);
    color: #fff;
    border: 1px solid rgba(255, 255, 255, 0.18);
    border-radius: 10px;
    padding: 4px 8px;
    font-size: 11px;
    min-width: 140px;
    backdrop-filter: blur(4px);
  }
  .heatlegend .bar {
    height: 8px;
    border-radius: 4px;
    margin: 3px 0;
  }
  .heatlegend .ends {
    display: flex;
    justify-content: space-between;
    opacity: 0.85;
  }

  /* ---- banner of a new alarm */
  .alarm-banner {
    position: absolute;
    top: 52px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 4;
    display: flex;
    align-items: center;
    gap: 8px;
    max-width: calc(100% - 24px);
    padding: 6px 8px 6px 12px;
    border-radius: 12px;
    background: rgba(183, 28, 28, 0.92);
    color: #fff;
    box-shadow: 0 4px 18px rgba(0, 0, 0, 0.45);
    animation: alarm-pulse 1.2s ease-in-out infinite;
  }
  @keyframes alarm-pulse {
    0%,
    100% {
      box-shadow: 0 0 0 0 rgba(255, 42, 31, 0.7);
    }
    50% {
      box-shadow: 0 0 0 10px rgba(255, 42, 31, 0);
    }
  }
  .alarm-banner .bell {
    --mdc-icon-size: 22px;
  }
  .alarm-banner .what {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    min-width: 0;
    background: none;
    border: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    padding: 0;
  }
  .alarm-banner .what b,
  .alarm-banner .what small {
    max-width: 50vw;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .alarm-banner button.go,
  .alarm-banner button.ok {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    border-radius: 8px;
    border: 1px solid rgba(255, 255, 255, 0.5);
    background: rgba(255, 255, 255, 0.15);
    color: #fff;
    font: inherit;
    font-size: 12px;
    padding: 4px 8px;
    cursor: pointer;
    white-space: nowrap;
  }
  .alarm-banner button.go ha-icon {
    --mdc-icon-size: 16px;
  }

  /* ---- panel of the room zoomed on */
  .room-panel {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 200px;
    max-width: 280px;
    max-height: min(40vh, 360px);
    overflow-y: auto;
    padding: 6px 8px;
    border-radius: 12px;
    background: rgba(20, 26, 36, 0.45);
    border: 1px solid rgba(255, 255, 255, 0.15);
    color: #fff;
    font-size: 12px;
    backdrop-filter: blur(6px);
  }
  .rp-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .rp-head b {
    font-size: 13px;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.8);
  }
  .rp-power {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, 0.35);
    background: rgba(255, 255, 255, 0.1);
    color: #fff;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .rp-power.on {
    background: #ffc107;
    color: #222;
    box-shadow: 0 0 12px rgba(255, 193, 7, 0.7);
  }
  .room-panel details {
    border-top: 1px solid rgba(255, 255, 255, 0.12);
    padding-top: 2px;
  }
  .room-panel summary {
    display: flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    padding: 3px 0;
    list-style: none;
  }
  .room-panel summary::-webkit-details-marker {
    display: none;
  }
  .room-panel summary ha-icon {
    --mdc-icon-size: 16px;
  }
  .room-panel summary span {
    flex: 1;
  }
  .room-panel summary small,
  .rp-empty {
    opacity: 0.75;
  }
  .rp-list {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 2px 0 4px 6px;
  }
  .rp-line {
    display: flex;
    align-items: center;
    gap: 2px;
  }
  .rp-main {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 3px 6px;
    border-radius: 8px;
    border: none;
    background: rgba(255, 255, 255, 0.06);
    color: #fff;
    font: inherit;
    cursor: pointer;
    text-align: left;
  }
  .rp-line.on .rp-main {
    background: rgba(255, 193, 7, 0.28);
  }
  .rp-main ha-state-icon {
    --mdc-icon-size: 16px;
  }
  .rp-main .n {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .rp-main .v {
    opacity: 0.8;
    white-space: nowrap;
  }
  .rp-info {
    border: none;
    background: none;
    color: #fff;
    cursor: pointer;
    padding: 2px 4px;
    opacity: 0.7;
  }

  /* ---- cameras: the detectors folded away, their icons */
  .cam-more summary {
    cursor: pointer;
    font-size: 12px;
    opacity: 0.85;
    margin: 4px 0;
  }
  .det-ico {
    --mdc-icon-size: 14px;
    opacity: 0.8;
  }

  /* ---- pin over a fridge in alarm */
  .coldpin {
    position: absolute;
    left: 0;
    top: 0;
    display: none;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    padding: 0;
    pointer-events: auto;
    cursor: pointer;
    background: #c62828;
    color: #fff;
    border: 2px solid #fff;
    border-radius: 50%;
    box-shadow: 0 1px 6px rgba(0, 0, 0, 0.45);
    animation: coldpin 1.1s steps(2) infinite;
  }
  .coldpin[style*='translate'] {
    display: inline-flex;
  }
  .coldpin ha-icon {
    --mdc-icon-size: 18px;
    display: flex;
  }
  @keyframes coldpin {
    50% {
      background: #fff;
      color: #c62828;
      border-color: #c62828;
    }
  }

  /* ---- veil of the night (kiosk) */
  .nightveil {
    position: absolute;
    inset: 0;
    z-index: 5;
    background: #000;
    pointer-events: none;
    transition: opacity 1.5s ease-in-out;
  }

  /* ---- names of the people at home */
  .pplabel {
    position: absolute;
    left: 0;
    top: 0;
    display: none;
    padding: 1px 8px;
    border-radius: 10px;
    border: 1px solid var(--c, #4fc3f7);
    background: rgba(20, 26, 36, 0.7);
    color: #fff;
    font: inherit;
    font-size: 11px;
    white-space: nowrap;
    pointer-events: auto;
    cursor: pointer;
    box-shadow: 0 0 8px var(--c, #4fc3f7);
  }
  .pplabel[style*='translate'] {
    display: inline-block;
  }
  .pplabel ha-icon {
    --mdc-icon-size: 13px;
    color: var(--c, #4fc3f7);
    vertical-align: -2px;
  }
  .pplabel small {
    opacity: 0.75;
  }

  /* ---- bar of the past (replay) */
  .replay-bar {
    position: absolute;
    left: 8px;
    right: 8px;
    bottom: 8px;
    z-index: 4;
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 6px 10px;
    border-radius: 12px;
    background: rgba(20, 26, 36, 0.82);
    border: 1px solid rgba(255, 255, 255, 0.18);
    color: #fff;
    font-size: 12px;
    backdrop-filter: blur(6px);
  }
  .rb-row {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }
  .rb-row .grow {
    flex: 1;
  }
  .replay-bar select,
  .rb-btn {
    background: rgba(255, 255, 255, 0.1);
    color: #fff;
    border: 1px solid rgba(255, 255, 255, 0.25);
    border-radius: 8px;
    font: inherit;
    padding: 3px 8px;
    cursor: pointer;
  }
  .replay-bar select option {
    color: #000;
  }
  .rb-btn.on {
    background: var(--primary-color, #03a9f4);
    border-color: transparent;
  }
  .rb-btn ha-icon {
    --mdc-icon-size: 16px;
  }
  .rb-when {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .rb-when.bad {
    color: #ef9a9a;
  }
  .rb-slider {
    width: 100%;
    accent-color: var(--primary-color, #03a9f4);
  }
  .rb-events {
    max-height: 30vh;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .rb-ev {
    display: flex;
    gap: 8px;
    align-items: center;
    background: rgba(255, 255, 255, 0.05);
    border: none;
    border-radius: 6px;
    color: #fff;
    font: inherit;
    padding: 3px 6px;
    cursor: pointer;
    text-align: left;
  }
  .rb-ev.on {
    background: rgba(3, 169, 244, 0.35);
  }
  .rb-ev .tm {
    opacity: 0.75;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .rb-ev .n {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .rb-ev .v {
    opacity: 0.85;
    white-space: nowrap;
  }

  /* ---- flow of energy */
  .energy-hud {
    position: absolute;
    right: 8px;
    bottom: 52px;
    z-index: 2;
    padding: 4px 6px;
    border-radius: 14px;
    background: rgba(20, 26, 36, 0.6);
    border: 1px solid rgba(255, 255, 255, 0.15);
    color: #fff;
    backdrop-filter: blur(6px);
  }
  .energy-hud svg {
    display: block;
  }
  .energy-hud .way {
    fill: none;
    stroke: rgba(255, 255, 255, 0.14);
    stroke-width: 3;
  }
  .energy-hud .flow {
    fill: none;
    stroke-width: 3;
    stroke-linecap: round;
    stroke-dasharray: 3 9;
    animation: energy-run linear infinite;
  }
  @keyframes energy-run {
    to {
      stroke-dashoffset: -24;
    }
  }
  .energy-hud .node circle {
    fill: rgba(20, 26, 36, 0.85);
    stroke-width: 2;
  }
  .energy-hud .node ha-icon {
    --mdc-icon-size: 22px;
    display: block;
  }
  .energy-hud .node text {
    fill: #fff;
    font-size: 11px;
    font-weight: 600;
    paint-order: stroke;
    stroke: rgba(20, 26, 36, 0.9);
    stroke-width: 3px;
  }
  .eh-foot {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 11px;
    opacity: 0.9;
  }
  .eh-foot ha-icon {
    --mdc-icon-size: 14px;
  }
  .eh-foot .x {
    margin-left: auto;
    background: none;
    border: none;
    color: #fff;
    cursor: pointer;
  }

  /* ---- search: where is…? */
  .find-box {
    position: absolute;
    top: 48px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 4;
    width: min(380px, calc(100% - 24px));
    max-height: calc(100% - 70px);
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 6px 8px;
    border-radius: 12px;
    background: rgba(20, 26, 36, 0.88);
    border: 1px solid rgba(255, 255, 255, 0.2);
    color: #fff;
    font-size: 13px;
    backdrop-filter: blur(6px);
  }
  .fb-row {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .fb-row input {
    flex: 1;
    min-width: 0;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.25);
    border-radius: 8px;
    color: #fff;
    font: inherit;
    padding: 6px 8px;
  }
  .fb-row .x {
    background: none;
    border: none;
    color: #fff;
    cursor: pointer;
  }
  .fb-msg {
    font-size: 12px;
    opacity: 0.9;
  }
  .fb-list {
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .fb-item {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .fb-go {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 5px 6px;
    border-radius: 8px;
    border: none;
    background: rgba(255, 255, 255, 0.05);
    color: #fff;
    font: inherit;
    cursor: pointer;
    text-align: left;
  }
  .fb-go:hover {
    background: rgba(3, 169, 244, 0.3);
  }
  .fb-go ha-icon {
    --mdc-icon-size: 18px;
  }
  .fb-go .n {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .fb-go small,
  .fb-none {
    opacity: 0.75;
  }
  .fb-ring {
    border: 1px solid rgba(255, 193, 7, 0.6);
    background: rgba(255, 193, 7, 0.15);
    color: #ffc107;
    border-radius: 8px;
    padding: 4px 6px;
    cursor: pointer;
  }
  .fb-ring ha-icon {
    --mdc-icon-size: 18px;
  }
  .findpulse {
    position: absolute;
    left: 0;
    top: 0;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    border: 3px solid #ffc107;
    box-shadow: 0 0 12px #ffc107;
    pointer-events: none;
    animation: findpulse 1.1s ease-out infinite;
  }
  @keyframes findpulse {
    0% {
      box-shadow: 0 0 0 0 rgba(255, 193, 7, 0.9);
    }
    100% {
      box-shadow: 0 0 0 26px rgba(255, 193, 7, 0);
    }
  }

  /* ---- voice commands */
  .voice-box {
    position: absolute;
    top: 48px;
    right: 8px;
    z-index: 4;
    width: min(360px, calc(100% - 16px));
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px;
    border-radius: 12px;
    background: rgba(20, 26, 36, 0.9);
    border: 1px solid rgba(255, 255, 255, 0.2);
    color: #fff;
    font-size: 13px;
    backdrop-filter: blur(6px);
  }
  .vb-row {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .vb-row input {
    flex: 1;
    min-width: 0;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.25);
    border-radius: 8px;
    color: #fff;
    font: inherit;
    padding: 6px 8px;
  }
  .vb-mic,
  .vb-send {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, 0.3);
    background: rgba(255, 255, 255, 0.1);
    color: #fff;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .vb-mic.on {
    background: #e53935;
    border-color: transparent;
    animation: alarm-pulse 1.2s ease-in-out infinite;
  }
  .vb-row .x {
    background: none;
    border: none;
    color: #fff;
    cursor: pointer;
  }
  .vb-reply {
    padding: 4px 6px;
    border-left: 3px solid var(--primary-color, #03a9f4);
  }
  .vb-hint {
    font-size: 11px;
    opacity: 0.75;
  }

  /* ---- calibration of a camera (ui-frigate.js) */
  .calib-win {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    z-index: 30;
    width: min(640px, 92%);
    padding: 10px 12px;
    border-radius: 12px;
    background: rgba(20, 26, 36, 0.95);
    color: #fff;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .calib-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .calib-win button,
  .calib-hint button {
    background: none;
    border: 1px solid rgba(255, 255, 255, 0.3);
    border-radius: 8px;
    color: inherit;
    font: inherit;
    cursor: pointer;
    padding: 2px 10px;
  }
  .calib-pic {
    position: relative;
    cursor: crosshair;
    line-height: 0;
  }
  .calib-pic img {
    width: 100%;
    border-radius: 6px;
  }
  .calib-mark {
    position: absolute;
    transform: translate(-50%, -50%);
    width: 22px;
    height: 22px;
    line-height: 22px;
    border-radius: 50%;
    background: #ffd54f;
    color: #000;
    font-size: 12px;
    font-weight: 700;
    text-align: center;
  }
  .calib-hint {
    position: absolute;
    left: 50%;
    top: 12px;
    transform: translateX(-50%);
    z-index: 30;
    padding: 6px 12px;
    border-radius: 12px;
    background: rgba(20, 26, 36, 0.9);
    color: #fff;
    display: flex;
    gap: 10px;
    align-items: center;
  }

  /* ---- summary of the day (ui-summary.js) */
  .summary-box {
    position: absolute;
    top: 48px;
    left: 8px;
    z-index: 4;
    width: min(420px, calc(100% - 16px));
    max-height: 65%;
    overflow: auto;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px 10px;
    border-radius: 12px;
    background: rgba(20, 26, 36, 0.92);
    border: 1px solid rgba(255, 255, 255, 0.2);
    color: #fff;
    font-size: 13px;
    backdrop-filter: blur(6px);
  }
  .summary-box .sb-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .summary-box button {
    background: none;
    border: 1px solid rgba(255, 255, 255, 0.3);
    border-radius: 8px;
    color: inherit;
    font: inherit;
    cursor: pointer;
    padding: 2px 10px;
  }
  .summary-box .sb-line {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    padding: 3px 0;
    border-top: 1px solid rgba(255, 255, 255, 0.08);
  }
  .summary-box .sb-line ha-icon {
    --mdc-icon-size: 16px;
    color: #9ecbff;
    flex: none;
  }
  .summary-box .sb-reply {
    padding: 6px 8px;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.08);
    white-space: pre-wrap;
  }
  .guest-msg {
    position: absolute;
    left: 50%;
    bottom: 16px;
    transform: translateX(-50%);
    z-index: 6;
    padding: 6px 12px;
    border-radius: 16px;
    background: rgba(20, 24, 30, 0.85);
    color: #fff;
    font-size: 13px;
    display: flex;
    gap: 6px;
    align-items: center;
    pointer-events: none;
  }
  .eh-price {
    display: flex;
    flex-direction: column;
    gap: 3px;
    max-width: 220px;
    padding: 4px 4px 2px;
    font-size: 12px;
  }
  .eh-price ha-icon {
    --mdc-icon-size: 15px;
  }
  .eh-price .lvl {
    font-weight: 600;
  }
  .eh-price .tempo i {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    margin-right: 4px;
    vertical-align: -1px;
    border: 1px solid rgba(255, 255, 255, 0.5);
  }
  .eh-price .warn {
    color: #ff8a80;
  }
  .ble-row .dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    flex: none;
  }
  .ble-row small {
    opacity: 0.75;
  }
  .egg-hunt {
    position: absolute;
    left: 50%;
    top: 10px;
    transform: translateX(-50%);
    z-index: 3;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 12px;
    border-radius: 16px;
    background: rgba(20, 24, 30, 0.8);
    color: #fff;
    font-size: 14px;
    font-weight: 600;
    white-space: nowrap;
  }
  .egg-hunt ha-icon {
    --mdc-icon-size: 18px;
    color: #ffb03b;
  }
  .egg-hunt.won {
    background: rgba(46, 125, 50, 0.92);
  }
  .egg-hunt button {
    display: flex;
    padding: 2px;
    border: 0;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.2);
    color: #fff;
    cursor: pointer;
  }
  .egg-hunt button ha-icon {
    color: inherit;
  }
  .row.feast {
    margin-top: 10px;
    padding-top: 8px;
    border-top: 1px solid rgba(255, 255, 255, 0.15);
  }
  .row.feast ha-icon {
    --mdc-icon-size: 18px;
  }
`;
