/* The guides. Pictures: Fluent Emoji 3D by Microsoft, MIT License, Copyright (c) Microsoft Corporation.
   https://github.com/microsoft/fluentui-emoji */
const FLUENT = 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@1ffb34c752ecf5d402f04cfb4b392c77f57c54bc/assets/';
const GUIDES = {
  tara: { name: 'Tara', src: window.AV?.tara || FLUENT + 'Woman%20office%20worker/Medium/3D/woman_office_worker_3d_medium.png' },
  kabir: { name: 'Kabir', src: window.AV?.kabir || FLUENT + 'Man%20office%20worker/Medium/3D/man_office_worker_3d_medium.png' }
};
function face(id, cls = '') {
  const g = GUIDES[id] || GUIDES.tara;
  return `<span class="face ${cls}" role="img" aria-label="${g.name}, your guide"><img src="${g.src}" alt="" width="256" height="256" crossorigin="anonymous" draggable="false"></span>`;
}
const guide = () => GUIDES[store.get('guide', 'tara')] ? store.get('guide', 'tara') : 'tara';
function speak(ms = 1500) { document.querySelectorAll('.face.on').forEach(f => { f.classList.add('talks'); setTimeout(() => f.classList.remove('talks'), ms); }); }
