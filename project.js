const analysisPdf = null; // Set to the supplied PDF asset when it is available.
const titles = {background:'Background',story:'Read Story',analysis:'Analysis'};
const app = document.querySelector('#app');
const note = document.querySelector('#note');
let trigger = null;
let lastBook = null;
let routeVersion = 0;
function hideNote(restore) {
  const anchor = trigger;
  trigger = null;
  anchor?.setAttribute('aria-expanded','false');
  if (note.matches(':popover-open')) note.hidePopover();
  if (restore && anchor?.isConnected) anchor.focus({preventScroll:true});
}
function placeNote() {
  if (!trigger || !note.matches(':popover-open')) return;
  const r = trigger.getBoundingClientRect();
  const center = (r.left+r.right)/2;
  const left = Math.max(10,Math.min(innerWidth-note.offsetWidth-10,center-note.offsetWidth/2));
  const above = r.bottom + note.offsetHeight + 8 > innerHeight && r.top > note.offsetHeight + 10;
  note.classList.toggle('above',above);
  note.style.left = left+'px';
  note.style.top = Math.max(8,Math.min(innerHeight-note.offsetHeight-8,above ? r.top-note.offsetHeight-8 : r.bottom+8))+'px';
  note.style.setProperty('--tip',Math.max(12,Math.min(note.offsetWidth-18,center-left-4))+'px');
}
function showNote(anchor) {
  hideNote(false);
  const [title,body] = notes[anchor.dataset.note];
  note.querySelector('strong').textContent = anchor.classList.contains('term') ? 'Myonyeon (묘년)' : title;
  note.querySelector('p').textContent = body;
  note.querySelector('p').scrollTop = 0;
  trigger = anchor;
  trigger.setAttribute('aria-expanded','true');
  note.showPopover({source:anchor});
  placeNote();
  note.querySelector('button').focus({preventScroll:true});
}
note.querySelector('button').onclick = () => hideNote(true);
note.addEventListener('toggle',() => {
  if (!note.matches(':popover-open')) hideNote(document.activeElement===document.body || note.contains(document.activeElement));
});
window.addEventListener('resize',placeNote);
window.addEventListener('scroll',placeNote,{passive:true});
app.addEventListener('click',event => {
  const anchor = event.target.closest('.note-ref');
  if (anchor) showNote(anchor);
});
function home() {
  app.innerHTML = '<section class="home"><div class="home-intro"><h1>Brandeis BSS<br>Final Project</h1><p class="author">Emma Lee</p></div><nav class="shelf" aria-label="Project sections"></nav></section>';
  const shelf = app.querySelector('.shelf');
  for (const [route,title] of Object.entries(titles)) {
    const button = document.createElement('button');
    button.className = 'spine';
    button.dataset.route = route;
    button.textContent = title;
    button.onclick = async () => {
      if (shelf.querySelector('.pulling')) return;
      lastBook = route;
      button.classList.add('pulling');
      await Promise.allSettled(button.getAnimations().map(animation => animation.finished));
      if (button.isConnected) location.hash = route;
    };
    shelf.append(button);
  }
  if (lastBook) shelf.querySelector('[data-route="'+lastBook+'"]').focus({preventScroll:true});
}
function view(route) {
  app.innerHTML = '<section class="view '+(route==='story'?'story-view':'')+'"><header class="view-header"><a class="back" href="#home">← Back to home</a></header><h1 class="sr-only" tabindex="-1"></h1><div class="view-body"></div></section>';
  const heading = app.querySelector('h1');
  heading.textContent = titles[route];
  heading.focus({preventScroll:true});
  return app.querySelector('.view-body');
}
function entries(body,items) {
  body.classList.add('reading-sections');
  items.forEach(([title,paragraphs],index) => {
    const article = document.createElement('article');
    article.className = 'entry';
    article.style.setProperty('--order',index);
    const heading = document.createElement('h2');
    heading.textContent = title;
    article.append(heading);
    for (const text of paragraphs) {
      if (text.trimStart().startsWith('●')) {
        const list = document.createElement('ul');
        list.className = 'translation-examples';
        for (const example of text.split('●').slice(1)) {
          const item = document.createElement('li');
          item.textContent = example.trim();
          list.append(item);
        }
        article.append(list);
      } else {
        const p = document.createElement('p');
        p.textContent = text;
        article.append(p);
      }
    }
    body.append(article);
  });
}
function story(body,version) {
  let current = 0;
  let state = 'sealed';
  let down = null;
  body.innerHTML = '<div class="stage"></div><p class="story-title">A Letter to Uncle Jade in the Moon Palace</p><div class="story-controls"></div>';
  const stage = body.querySelector('.stage');
  const controls = body.querySelector('.story-controls');
  const storyTitle = body.querySelector('.story-title');
  const openingTitle = storyTitle.textContent;
  const live = () => routeVersion === version;
  const settle = element => Promise.allSettled(element.getAnimations({subtree:true}).map(animation => animation.finished));
  function preload(index) {
    if (!slides[index]) return;
    const image = new Image();
    image.src = slides[index].src;
    return image.decode().catch(() => {});
  }
  const action = (text,run,primary=false) => {
    const button = document.createElement('button');
    button.className = 'action'+(primary?' primary':'');
    button.textContent = text;
    button.onclick = run;
    return button;
  };
  function envelope(mode='') {
    stage.innerHTML = '<div class="envelope '+mode+'" aria-hidden="true"><div class="env-base"></div><div class="letter-slip"></div><div class="env-front"></div><div class="flap"></div><div class="seal">☾</div></div>';
  }
  function card(index) {
    const item = document.createElement('article');
    item.className = 'letter-card';
    item.tabIndex = -1;
    item.setAttribute('aria-label','Letter card '+(index+1)+' of '+slides.length);
    const {src,markers,highlights} = slides[index];
    const slide = document.createElement('div');
    slide.className = 'slide';
    const image = new Image();
    image.src = src;
    image.alt = '';
    image.draggable = false;
    slide.append(image);
    const transcript = document.createElement('div');
    transcript.className = 'sr-only';
    const source = document.createElement('template');
    source.innerHTML = cards.slice(index*2,index*2+2).join('');
    for (const ref of source.content.querySelectorAll('button')) ref.replaceWith(ref.classList.contains('term') ? ref.textContent : '');
    transcript.append(source.content);
    slide.append(transcript);
    for (const [number,x,y,right,bottom,highlight] of [
      ...highlights.map(rect => [...rect,true]),
      ...markers.filter(([number,x,,right]) => number!==7 || right-x<=10)
    ]) {
      const term = highlight && number===7;
      const marker = document.createElement('button');
      marker.type = 'button';
      marker.className = 'note-ref'+(highlight?' footnote-highlight':'')+(term?' term':'');
      if (highlight) marker.tabIndex = -1;
      marker.dataset.note = number;
      marker.setAttribute('aria-expanded','false');
      marker.setAttribute('aria-label',term?'Footnote for Myonyeon':'Footnote '+number);
      Object.assign(marker.style,{left:(x+right)/14.4+'%',top:(y+bottom)/8.1+'%',width:(right-x)/7.2+'%',height:(bottom-y)/4.05+'%'});
      slide.append(marker);
    }
    item.append(slide);
    return item;
  }
  function readingControls() {
    const previous = action('Previous',()=>move(-1),true);
    previous.disabled = current===0;
    const count = document.createElement('output');
    count.setAttribute('aria-live','polite');
    count.textContent = (current+1)+' / '+slides.length;
    controls.replaceChildren(previous,count,action(current===slides.length-1?'Close letter':'Next',()=>move(1),true));
  }
  async function open() {
    if (state!=='sealed') return;
    state = 'moving';
    controls.querySelector('button').disabled = true;
    envelope('opening');
    await Promise.all([settle(stage),preload(0)]);
    if (!live()) return;
    storyTitle.hidden = true;
    stage.innerHTML = '<div class="deck"></div>';
    const first = card(0);
    first.classList.add('revealed');
    stage.firstElementChild.append(first);
    await settle(first);
    if (!live()) return;
    first.classList.remove('revealed');
    state = 'reading';
    readingControls();
    preload(1);
    first.focus({preventScroll:true});
  }
  async function move(delta) {
    if (state!=='reading' || current+delta<0) return;
    hideNote(false);
    state = 'moving';
    controls.querySelectorAll('button').forEach(button=>button.disabled=true);
    if (current+delta>=slides.length) {
      const last = stage.querySelector('.letter-card');
      last.inert = true;
      last.classList.add('filing');
      await settle(last);
      if (!live()) return;
      envelope('closing');
      const reread = prepareSignoff();
      await settle(stage);
      if (!live()) return;
      envelope();
      state = 'finished';
      reread.disabled = false;
      reread.focus({preventScroll:true});
      return;
    }
    await preload(current+delta);
    if (!live()) return;
    const deck = stage.querySelector('.deck');
    const old = deck.firstElementChild;
    old.inert = true;
    old.classList.remove('incoming');
    old.classList.add('outgoing');
    deck.classList.toggle('reverse',delta<0);
    current += delta;
    const incoming = card(current);
    incoming.classList.add('incoming');
    deck.append(incoming);
    await settle(deck);
    if (!live()) return;
    old.remove();
    incoming.classList.remove('incoming');
    state = 'reading';
    readingControls();
    preload(current+delta);
    incoming.focus({preventScroll:true});
  }
  function prepareSignoff() {
    const detail = document.createElement('span');
    detail.className = 'letter-signoff-detail';
    detail.append('from behind the iron bars of the zoo,',document.createElement('br'),"morning of New Year's Day");
    storyTitle.replaceChildren('Sincerely, White Rabbit',detail);
    storyTitle.classList.add('letter-signoff');
    storyTitle.hidden = false;
    const reread = action('Re-read',() => {
      reset();
      controls.firstElementChild.focus({preventScroll:true});
    },true);
    reread.disabled = true;
    controls.replaceChildren(reread);
    return reread;
  }
  function reset() {
    current = 0;
    state = 'sealed';
    envelope();
    storyTitle.textContent = openingTitle;
    storyTitle.classList.remove('letter-signoff');
    storyTitle.hidden = false;
    controls.replaceChildren(action('Open',open,true));
  }
  stage.addEventListener('pointerdown',event => {
    if (event.pointerType!=='mouse' && !event.target.closest('button')) down = [event.clientX,event.clientY];
  });
  stage.addEventListener('pointercancel',()=>down=null);
  stage.addEventListener('pointerup',event => {
    if (!down) return;
    const x = event.clientX-down[0];
    const y = event.clientY-down[1];
    down = null;
    if (Math.abs(x)>50 && Math.abs(x)>1.5*Math.abs(y)) move(x<0?1:-1);
  });
  body.parentElement.addEventListener('keydown',event=>{
    if (trigger || state!=='reading' || (event.key!=='ArrowRight' && event.key!=='ArrowLeft')) return;
    event.preventDefault();
    move(event.key==='ArrowRight'?1:-1);
  });
  reset();
}
function render() {
  const version = ++routeVersion;
  hideNote(false);
  const route = location.hash.slice(1);
  scrollTo(0,0);
  if (!Object.hasOwn(titles,route)) return home();
  const body = view(route);
  if (route==='background') entries(body,['Preface','Translator’s Note'].map((title,index)=>[title,background[index]]));
  if (route==='story') story(body,version);
  if (route==='analysis') {
    if (analysisPdf) {
      const viewer = document.createElement('object');
      viewer.className = 'document';
      viewer.type = 'application/pdf';
      viewer.data = analysisPdf;
      viewer.setAttribute('aria-label','Analysis paper');
      const link = document.createElement('a');
      link.href = analysisPdf;
      link.textContent = 'Open analysis PDF';
      viewer.append(link);
      body.append(viewer);
    } else {
      body.innerHTML = '<div class="document"><p>Analysis PDF coming soon.</p></div>';
    }
  }
}
window.addEventListener('hashchange',render);
render();
