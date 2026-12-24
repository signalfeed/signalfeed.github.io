// A small nearest-neighbour text classifier. Examples are fictional and the
// buyer's words stay in memory. It never sets a price or chooses a paid service.
(() => {
  'use strict';
  const lessons = [
    ['data analysis analyse analyze trends changes insights|numbers results performance variance drivers', 'We can explain what changed and show you the underlying figures. A visual is optional.', 'What would you like to find out, and which periods or groups should we compare?'],
    ['strategy strategic planning expansion growth decision|business plan scenarios budget forecast options', 'Comparing the options side by side can reveal which assumptions matter most.', 'Which decision are you facing, and what would make one option better than the others?'],
    ['process workflow handoff bottleneck steps|operations improve order approvals delays manual tasks', 'A process map can show where work waits or gets done twice.', 'Where does the work start, and which step takes the longest?'],
    ['discount wholesale price margin pricing profit break even|supplier change cost costs unit prices compare rates', 'A break-even comparison can show how many extra units would cover a discount or cost increase.', 'Is this for one product or a whole range?'],
    ['dashboard excel sales reports reporting monthly tracking kpi|spreadsheets spreadsheet workbook formulas automate data csv reconciliation invoices', 'A summary can show what changed and let you trace a number back to its source.', 'How many sheets or exports need to come together?'],
    ['pitch deck slides slide presentation powerpoint investor|fundraising pitch board meeting sales deck', 'The opening slide can put the decision first and save the supporting figures for later.', 'Roughly how many slides do you have in mind?'],
    ['website web landing page redesign site page interactive|online store website pages calculator form', 'The first screen can show visitors what to do next.', 'What should a visitor be able to do on the site?'],
    ['market research competitors competitive landscape audience demand|benchmark comparison competitor research products', 'A side-by-side comparison can make the trade-offs easier to see.', 'Which market or region should the research cover?'],
    ['animated animation animator illustration illustrated motion graphics|kinetic typography diagram explainer loop animate animated reel', 'For $125, one idea becomes a short animation in two formats, wide and vertical. Custom illustration is a separate quote.', 'What should change on screen, and where will people watch it?'],
    ['video edit editing podcast content clips reel|promo ad footage youtube captions social reels', 'One strong moment can anchor both the longer cut and a short preview.', 'How much footage is ready, and how long should the final cut be?'],
    ['visual identity brand design packaging illustration graphics logo|branding labels graphic creative redesign print signage', 'Testing a design at its smallest size can reveal which details really matter.', 'Where will the design appear first?'],
    ['annual report magazine booklet editorial print layout brochure|accessibility pdf accessible document pages remediation', 'A sample spread can establish a readable layout before the rest of the pages take shape.', 'About how many pages are there, and is the text ready?']
  ];
  const tokens = text => new Set(text.toLowerCase().match(/[a-z]{3,}/g) || []);
  const examples = lessons.flatMap(([samples,idea,question]) =>
    samples.split('|').map(text => ({words:tokens(text),idea,question})));
  const weights = new Map();
  for (const {words} of examples) for (const w of words) weights.set(w,1+(weights.get(w)||0));
  for (const [w,n] of weights) weights.set(w, Math.log((1+examples.length)/n)**2);
  const dot = (a,b) => Array.from(a).reduce((s,w)=>s+(b.has(w)?weights.get(w)||0:0),0);
  function suggest(text) {
    const x=tokens(text);
    let best=0.24, answer;
    for (const example of examples) {
      const y=example.words;
      const score=dot(x,y)/Math.sqrt(dot(x,x)*dot(y,y)||1);
      if (score>best) {best=score;answer=example;}
    }
    if (!answer) return ['You can start with a rough idea. A little context will help narrow the work.', 'Who will use the finished piece, and what should it help them do?'];
    const sized=/\b\d+\s*(?:slides?|minutes?|mins?|pages?|products?|sheets?|exports?)\b/i.test(text);
    return [answer.idea,sized?'Is there a format or other requirement the finished work needs to meet?':answer.question];
  }
  window.sfBriefGuide=(el,form,quote,frozen)=>{
    const mode=el('mode-guide'), pane=el('guide-pane'), area=el('request-area');
    const goal=el('guide-goal'), answer=el('guide-answer'), follow=el('guide-follow');
    const message=form.elements.message, next=el('guide-next');
    const active=()=>!pane.hidden;
    function step(second) {
      el('guide-step').textContent=second?'02 / One detail':'01 / Your idea';
      follow.hidden=!second;
      for(const item of [goal,el('guide-title'),el('guide-hint')]) item.hidden=second;
      next.firstChild.nodeValue=second?'Review brief ':'Next question ';
      el('guide-skip').hidden=second;
    }
    function open() {
      if(frozen()||active())return;
      if(el('quote-pane').hidden)quote();
      if(area.classList.contains('reviewing'))return;
      goal.maxLength=4000;goal.setCustomValidity('');goal.value=message.value;
      answer.value='';
      step(false);
      pane.hidden=false;
      area.classList.add('guiding');
      mode.setAttribute('aria-pressed','true');
      el('mode-quote').setAttribute('aria-pressed','false');
    }
    function leave() {
      if(!active())return;
      message.value=goal.value+(answer.value.trim()?'\n\n'+el('guide-question').textContent+'\n'+answer.value.trim():'');
      message.setCustomValidity('');
      pane.hidden=true;
      area.classList.remove('guiding');
      mode.setAttribute('aria-pressed','false');
    }
    function review() {
      if(frozen())return;
      quote();
      message.focus();
    }
    mode.hidden=false;
    mode.addEventListener('click',open);
    el('guide-skip').addEventListener('click',review);
    el('guide-edit').addEventListener('click',()=>{step(false);goal.focus()});
    goal.addEventListener('input',()=>goal.setCustomValidity(''));
    answer.addEventListener('input',()=>{goal.maxLength=answer.value.length?3997-el('guide-question').textContent.length-answer.value.length:4000;});
    next.addEventListener('click',()=>{
      if(frozen())return;
      if(!follow.hidden)return review();
      if(!goal.value.trim()) {goal.setCustomValidity('Add a sentence, or skip to the form.');goal.reportValidity();return;}
      if(goal.value.length>=3850)return review();
      const [idea,question]=suggest(goal.value);
      el('guide-idea').textContent=idea;
      if (answer.dataset.question!==question) {
        if (answer.value.trim()) return review();
        answer.dataset.question=question;
      }
      el('guide-question').textContent=question;
      answer.maxLength=Math.min(1200,3997-question.length-goal.value.length);
      step(true);
      answer.focus();
    });
    return {active,open,leave};
  };
})();
