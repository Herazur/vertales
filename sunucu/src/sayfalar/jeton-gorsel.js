import { html } from "../html.js";

// Aynı simgeyi hem cüzdanda hem paketlerde kullan. Tüm çizimler dekoratif.
export function jetonGorseli() {
  return html`<svg class="jc-kapak" aria-hidden="true" viewBox="0 0 460 240" fill="none">
    <defs>
      <linearGradient id="jc-kenar">
        <stop stop-color="#a54605"/><stop offset=".12" stop-color="#ffba2c"/><stop offset=".28" stop-color="#e7700a"/>
        <stop offset=".54" stop-color="#ad4306"/><stop offset=".69" stop-color="#ff9422"/>
        <stop offset=".87" stop-color="#ffd94c"/><stop offset="1" stop-color="#b95009"/>
      </linearGradient>
      <linearGradient id="jc-halka" x2=".65" y2="1">
        <stop stop-color="#ffe06a"/><stop offset=".28" stop-color="#fff9b4"/><stop offset=".5" stop-color="#ffbc18"/>
        <stop offset=".8" stop-color="#ffed81"/><stop offset="1" stop-color="#ff990c"/>
      </linearGradient>
      <linearGradient id="jc-altin" x1=".25" y1="0" x2=".7" y2="1">
        <stop stop-color="#ff9d13"/><stop offset=".46" stop-color="#ffca30"/><stop offset="1" stop-color="#ffed77"/>
      </linearGradient>
      <linearGradient id="jc-amblem" x2=".25" y2="1">
        <stop stop-color="#ffec79"/><stop offset="1" stop-color="#ffad17"/>
      </linearGradient>
      <path id="jc-v" d="M-32-20H-14L-1 5 10-20H32L9 25H-9Z"/>
      <g id="jc-jeton">
        <path d="M-50 0v10a50 50 0 0 0 100 0V0Z" fill="url(#jc-kenar)" stroke="#ac4707" stroke-width="1.5"/>
        <circle r="50" fill="url(#jc-halka)" stroke="#fff296" stroke-width="1.2"/>
        <circle r="42" cy="1" fill="#fff3a0"/>
        <circle r="42" fill="#c76509"/>
        <circle r="40" cy="2" fill="url(#jc-altin)"/>
        <path d="M-46-19A50 50 0 0 1 16-47L-46 20A50 50 0 0 1-46-19M-34 36L32-38L37-33L-29 40Z" fill="#fff" opacity=".24"/>
        <use href="#jc-v" y="3" fill="#fff09c" stroke="#fff09c" stroke-width="3"/>
        <use href="#jc-v" y="1" fill="#b45006" stroke="#bc5506" stroke-width="3"/>
        <use href="#jc-v" y="-2" fill="url(#jc-amblem)" stroke="#e2830a" stroke-width="1.3"/>
        <path d="M12-19H27L22-9H8ZM6-5H20L15 5H2ZM0 9H13L7 20H-5Z" fill="#fff3a1"/>
        <path d="M-42-21Q-29-47 0-47" stroke="#fffde1" stroke-width="3" stroke-linecap="round"/>
      </g>
      <path id="jc-yildiz" d="M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12" fill="currentColor"/>
      <g id="jc-deste">
        <use href="#jc-jeton" transform="translate(0 16) scale(1 .52)"/>
        <use href="#jc-jeton" transform="translate(0 8) scale(1 .52)"/>
        <use href="#jc-jeton" transform="scale(1 .52)"/>
      </g>
    </defs>
    <g stroke="#f7d6ff" opacity=".3" transform="rotate(-24 230 120)">
      <ellipse cx="230" cy="120" rx="241" ry="56"/>
      <ellipse cx="230" cy="120" rx="266" ry="66" stroke-dasharray="90 45 22 122"/>
    </g>
    <use href="#jc-jeton" transform="translate(78 152) rotate(-31) scale(.72 .52)"/>
    <use href="#jc-jeton" transform="translate(366 59) rotate(36) scale(.9 .52)"/>
    <use href="#jc-jeton" transform="translate(219 105) rotate(-18) scale(1.68 1.55)"/>
    <use href="#jc-jeton" transform="translate(341 177) rotate(21) scale(1 .82)"/>
    <g color="#fff6bd">
      <use href="#jc-yildiz" transform="translate(141 61) scale(1.6)"/>
      <use href="#jc-yildiz" transform="translate(290 158) scale(1.3)"/>
      <use href="#jc-yildiz" x="393" y="137"/><use href="#jc-yildiz" x="45" y="97"/>
    </g>
    <g color="#d4b4ff">
      <use href="#jc-yildiz" x="99" y="37"/><use href="#jc-yildiz" x="155" y="203"/>
      <use href="#jc-yildiz" x="309" y="36"/><use href="#jc-yildiz" x="426" y="91"/>
    </g>
  </svg>`;
}

export function paketGorseli(sira) {
  return html`<svg class="jc-yigin" viewBox="0 0 160 100" aria-hidden="true">
    <ellipse cx="80" cy="85" rx="55" ry="8" fill="#180724" opacity=".22"/>
    ${sira >= 2 ? html`<use href="#jc-deste" transform="translate(55 57) scale(.61)"/>` : ""}
    ${sira >= 3 ? html`<use href="#jc-deste" transform="translate(55 42) scale(.61)"/>` : ""}
    ${sira >= 1 ? html`<use href="#jc-deste" transform="translate(98 58) scale(.67)"/>` : ""}
    ${sira >= 2 ? html`<use href="#jc-deste" transform="translate(98 42) scale(.67)"/>` : ""}
    ${sira >= 3 ? html`<use href="#jc-deste" transform="translate(98 26) scale(.67)"/>` : ""}
    <use href="#jc-jeton" transform="translate(${sira ? 59 : 80} ${sira ? 57 : 47}) rotate(-15) scale(${sira ? .59 : .78})"/>
    <use href="#jc-yildiz" x="${sira ? 29 : 46}" y="32" color="#ffe688"/>
    <use href="#jc-yildiz" transform="translate(${sira ? 130 : 117} 65) scale(.7)" color="#ffce67"/>
  </svg>`;
}
