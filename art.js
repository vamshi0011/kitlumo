export const logo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" fill="#ff6129"><rect width="11" height="34" x="2" y="3" rx="5.5"/><path d="M15 17 27 5a6 6 0 0 1 9 8L25 23l10 8a5 5 0 0 1-8 7L15 26Z" transform="translate(0 -1)"/></svg>`;
export const art = (
  icon,
) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 350">
<defs>
<linearGradient id="side"><stop stop-color="#ff8e45"/><stop offset=".48" stop-color="#ff5721"/><stop offset=".55" stop-color="#e84108"/><stop offset="1" stop-color="#fc7335"/></linearGradient>
<linearGradient id="top" x2=".7" y2="1"><stop stop-color="#ffb275"/><stop offset="1" stop-color="#ff6424"/></linearGradient>
<linearGradient id="paper" x2="1" y2=".7"><stop stop-color="white"/><stop offset="1" stop-color="#fff1dd"/></linearGradient>
<filter id="shadow" x="-60%" y="-60%" width="220%" height="240%"><feDropShadow dx="1" dy="13" stdDeviation="10" flood-color="#86300c" flood-opacity=".19"/></filter>
<path id="slab" d="M-121 -14 -27 -66Q0 -80 27 -66L121 -14Q146 0 121 14L27 66Q0 80 -27 66L-121 14Q-146 0 -121 -14"/>
<g id="layer" filter="url(#shadow)"><path fill="url(#side)" d="M-133.5 0H133.5V18Q134 25 121 32L27 84Q0 98 -27 84L-121 32Q-134 25 -133.5 18Z"/><use href="#slab" fill="url(#top)" stroke="#ffbf87" stroke-width="2"/></g>
<path id="star" d="M0 -16Q2 -2 14 0Q2 2 0 16Q-2 2 -14 0Q-2 -2 0 -16"/>
</defs>
<g fill="none" stroke="#da9469" stroke-dasharray="4 6" stroke-width="1.4"><ellipse cx="264" cy="179" rx="228" ry="108" transform="rotate(-19 264 179)"/><ellipse cx="264" cy="179" rx="215" ry="103" transform="rotate(26 264 179)"/></g>
<use href="#layer" x="264" y="222"/><use href="#layer" x="264" y="177"/>
<g transform="translate(264 131)" filter="url(#shadow)">
<use href="#slab" fill="#ffcf9f" y="16"/><use href="#slab" fill="#ffe0bf" y="10"/><use href="#slab" fill="url(#paper)" stroke="white" stroke-width="3"/>
<g transform="scale(1 .56) rotate(-32)" fill="#ff6526">${Array.from({ length: 8 }, (_, i) => `<rect x="-10" y="-72" width="20" height="76" rx="10" transform="rotate(${i * 45})"/>`).join("")}</g></g>
${[
  ["Image", 78, 104, -14, "#437adc", "#e5f0ff"],
  ["Braces", 439, 92, 13, "#8754cf", "#f2eaff"],
  ["Type", 101, 273, 11, "#167f6b", "#ddf8ed"],
  ["FileText", 437, 250, -12, "#ec5342", "#ffe5df"],
]
  .map(
    ([name, x, y, r, color, bg]) =>
      `<g transform="translate(${x} ${y}) rotate(${r})" filter="url(#shadow)" color="${color}"><rect x="-34" y="-28" width="68" height="68" fill="#d4bba7" rx="19"/><rect x="-34" y="-34" width="68" height="68" rx="19" fill="${bg}" stroke="white" stroke-width="3"/><g transform="translate(-18 -18)">${icon(name, 36)}</g></g>`,
  )
  .join("")}
<g fill="#ff6726"><use href="#star" x="361" y="38"/><use href="#star" x="42" y="202"/><circle cx="376" cy="306" r="5"/></g><use href="#star" x="483" y="182" fill="#292621"/><circle cx="161" cy="47" r="5" fill="#222"/></svg>`;
