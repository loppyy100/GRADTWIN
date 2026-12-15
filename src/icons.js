const icons = {
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M20 4l-2 2M6 18l-2 2"/>',
  sprout:'<path d="M12 21v-6C4 15 3 11 3 7c6 0 9 3 9 8 0-9 3-12 9-12 0 6-2 10-9 10M7 21h10"/>',
  tree:'<path d="M12 22v-9m0 5-4-4m4 1 4-4M8 18C1 19 1 10 5 9 5 0 19 0 19 9c4 1 4 10-3 9"/>',
  award:'<circle cx="12" cy="9" r="7"/><path d="m8 15-1 7 5-3 5 3-1-7M9 9l2 2 4-4"/>',
  user:'<circle cx="12" cy="7" r="4"/><path d="M4.5 21v-2a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5v2"/>',
  users:'<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M16 3.3a4 4 0 0 1 0 7.4M18 14.5a5 5 0 0 1 4 5V21"/>',
  cap:'<path d="M1.5 9 12 4l10.5 5L12 14 1.5 9Zm4 2.2v5.2q6.5 5.3 13 0v-5.2m4-2.2v6.5"/>',
  target:'<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5.5"/><circle fill="currentColor" cx="12" cy="12" r="1"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4m8-4v4M3 10h18M8 14h.2m3.8 0h.2m3.8 0h.2M8 17h.2m3.8 0h.2"/>',
  clock:'<circle cx="12" cy="12" r="9.5"/><path d="M12 6v6l4 2"/>',
  cake:'<path d="M5 21v-8.5A2.5 2.5 0 0 1 7.5 10h9a2.5 2.5 0 0 1 2.5 2.5V21M3 21h18M5 15q1.8 3 3.5 0 1.7-3 3.5 0 1.7 3 3.5 0 1.7-3 3.5 0M12 10V7M12 4V2M8 10V7M16 10V7"/>',
  globe:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.1" ry="9.5"/><path d="M2.5 12h19"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  lock:'<rect x="4.5" y="10" width="15" height="11" rx="2.5"/><path d="M7.5 10V7a4.5 4.5 0 0 1 9 0v3M12 14v3"/>',
  check:'<path d="m5 12 4.5 4.5 9.5-10"/>',
  school:'<path d="m2 8 10-6 10 6v1H2V8ZM5 12v6m5-6v6m4-6v6m5-6v6M2 21h20"/>',
  book:'<path d="M12 6C9 4 5 3.5 2 4.5v14c3-1 7-.5 10 1.5 3-2 7-2.5 10-1.5v-14C19 3.5 15 4 12 6v14"/>',
  spark:'<path d="M10 4c1.3 6 2.5 7.4 8.5 8.6C12.5 14 11.3 15.4 10 22c-1.2-6.6-2.4-8-8.5-9.4C7.6 11.4 8.8 10 10 4ZM19 2v5m-2.5-2.5h5M20 17v4m-2-2h4"/>',
  briefcase:'<rect x="2" y="7" width="20" height="14" rx="2.4"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M2 12q10 5 20 0M12 13v3"/>',
  paper:'<path d="M14 2H6a2 2 0 0 0-2 2v16c0 1 .9 2 2 2h12a2 2 0 0 0 2-2V8ZM14 2v6h6M8 12h8M8 16h6"/>',
  ticket:'<path d="M4 5h16a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4V7a2 2 0 0 1 2-2ZM15 5v2m0 4v2m0 4v2"/>',
  help:'<circle cx="12" cy="12" r="9.6"/><path d="M9.3 9a2.8 2.8 0 1 1 4.9 1.7c-1 .9-2.2 1.2-2.2 2.8M12 17h.01"/>',
  close:'<path d="M6 6l12 12M6 18 18 6"/>',
  edit:'<path d="m15.6 5.4 3 3M3 21l4.5-1L21 6.5a1.8 1.8 0 0 0 0-2.6L20 3a1.8 1.8 0 0 0-2.6 0L4 16.4Z"/>',
  eye:'<path d="M1.5 12Q12 -4 22.5 12 12 28 1.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  hidden:'<path d="m3 3 18 18M9 5a11 11 0 0 1 13 7l-3 4M15 19a11 11 0 0 1-13-7l3-4M10 10a3 3 0 0 0 4 4"/>'
};
function icon(name, size=20) {
  return '<svg class="icon" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>';
}
Object.assign(icons,{
  pin:'<path d="M20 10c0 5.5-8 12-8 12S4 15.5 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
  home:'<path d="m3 10 9-8 9 8v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1z"/>',
  plus:'<path d="M5 12h14M12 5v14"/>',
  bell:'<path d="M5 9a7 7 0 1 1 14 0c0 6 2 7 2 8H3c0-1 2-2 2-8ZM10 21q2 2 4 0"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
  radar:'<path d="M20 6a10 10 0 1 1-5-3.5M21 3l-9 9M17 11a5 5 0 1 1-6-4"/>',
  send:'<path d="M21.5 2.5 2 10l8.5 3.5L14 22zM11 13 21 3"/>',
  list:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m7 12 3 3 7-7"/>',
  left:'<path d="m15 6-6 6 6 6"/>',right:'<path d="m9 6 6 6-6 6"/>',
  print:'<path d="M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6z"/>',
  upload:'<path d="M12 15V3M7 8l5-5 5 5M4 16v5h16v-5"/>',
  save:'<path d="M12 3v12M7 10l5 5 5-5M4 16v5h16v-5"/>'
});
Object.assign(icons,{
  flip:'<path d="M21 10a9 9 0 0 0-15-5L3 8M3 3v5h5M3 14a9 9 0 0 0 15 5l3-3m0 5v-5h-5"/>',
  menu:'<path d="M3 5h18M3 12h18M3 19h18"/>',
  quill:'<path d="M3 21 15 9M7 17V10L15 2a5 5 0 0 1 7 7l-4 4h-4l2 2-2 2Z"/>'
});
Object.assign(icons,{
  play:'<path fill="currentColor" stroke-width="1" d="M7 4.5a1 1 0 0 1 1.6-.9l12 7.5a1 1 0 0 1 0 1.8l-12 7.5a1 1 0 0 1-1.6-.9Z"/>',
  pause:'<path fill="currentColor" d="M6 4h3v16H6zM15 4h3v16h-3z"/>',
  headphones:'<path d="M3 15v-3a9 9 0 0 1 18 0v3"/><rect x="3" y="12" width="5" height="9" rx="2"/><rect x="16" y="12" width="5" height="9" rx="2"/>',
  music:'<path d="M9 18V5l12-2v13M9 9l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="18" cy="16" rx="3" ry="2.5"/>',
  rain:'<path d="M5 14a4.5 4.5 0 0 1 1.4-8.9A6.1 6.1 0 0 1 18 8a3.3 3.3 0 0 1 .6 6M8 14l-2 5m7-3-2 5m7-7-2 5"/>',
  reset:'<path d="M4 10a8.5 8.5 0 1 1 2 8M4 4v6h6"/>',
  moon:'<path d="M20 15A9 9 0 0 1 9 3a9.3 9.3 0 1 0 11 12ZM17 2v6m-3-3h6m0 4v3m-1.5-1.5h3"/>',
  expand:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>'
});
