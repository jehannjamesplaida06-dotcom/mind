
  // ———————————————— Utilities ————————————————
  const $ = s => document.querySelector(s);
  const $$ = s => document.querySelectorAll(s);
  const shuffle = arr => arr.map(v=>[Math.random(),v]).sort((a,b)=>a[0]-b[0]).map(v=>v[1]);
  const clamp = (n,min,max)=>Math.max(min,Math.min(max,n));

  // ———————————————— State ————————————————
  let pool = [];
  let idx = 0; // current question index
  let score = 0;
  let bestStreak = 0;
  let streak = 0;
  let totalTime = 0;
  let perTime = 15; // seconds
  let timerId = null;
  let startedAt = 0;

  // ———————————————— Elements ————————————————
  const E = {
    screens:{start:$('#start'), quiz:$('#quiz'), result:$('#result')},
    qIdx: $('#qIdx'), qTotal: $('#qTotal'), bar: $('#bar'), time: $('#time'),
    question: $('#question'), choices: $('#choices'), choiceT: $('#choiceT'),
    streak: $('#streak'), streakPill: $('#streakPill'),
    scoreBig: $('#scoreBig'), badge: $('#badge'),
    timeStat: $('#timeStat'), streakStat: $('#streakStat'), accStat: $('#accStat'),
    highScore: $('#highScore')
  };

  // ———————————————— Persistence ————————————————
  const HS_KEY = 'mindforge:highscore';
  const readHS = () => Number(localStorage.getItem(HS_KEY) || 0);
  const writeHS = v => localStorage.setItem(HS_KEY, String(v));
  const setHighScorePill = () => E.highScore.textContent = readHS();
  setHighScorePill();

  // ———————————————— Screen Router ————————————————
  function show(id){
    Object.values(E.screens).forEach(s=>s.classList.remove('active'));
    E.screens[id].classList.add('active');
  }

  // ———————————————— Game Flow ————————————————
  function buildPool(){
  const cat = $('#category').value;
  const diff = $('#difficulty').value;
  const count = Number($('#qCount').value);
  perTime = Number($('#perTime').value);

  pool = [];
  let candidates = shuffle(QUESTIONS);

  // ✅ New logic: filter only by category & difficulty
  candidates = candidates.filter(q =>
    (cat === 'all' || q.cat === cat) &&
    (diff === 'mixed' || q.diff === diff)
  );

  // If not enough questions, use as many as possible
  let selected = candidates.slice(0, count);

  // keep your original mapping/shuffling
  pool = selected.map(q => ({
    ...q,
    a: shuffle(q.a.map((t, i) => ({ t, i })))
  }));

  idx = 0; score = 0; streak = 0; bestStreak = 0; totalTime = 0;
  E.qTotal.textContent = pool.length;
  updateProgress();
}


  function updateProgress(){
    E.qIdx.textContent = clamp(idx+1,1,pool.length);
    const pct = (idx)/Math.max(1,pool.length);
    E.bar.style.width = (pct*100).toFixed(1)+'%';
  }

  function renderQuestion(){
    const item = pool[idx];
    E.question.textContent = item.q;
    E.choices.innerHTML = '';
    item.a.forEach(({t,i})=>{
      const btn = E.choiceT.content.firstElementChild.cloneNode(true);
      btn.textContent = t;
      btn.setAttribute('data-i', i);
      btn.addEventListener('click', onChoose);
      E.choices.appendChild(btn);
    });
    E.streak.textContent = streak;

    // Timer setup
    clearInterval(timerId);
    const showTimer = perTime>0;
    $('.timer').style.visibility = showTimer? 'visible':'hidden';
    if(showTimer){
      let t = perTime;
      E.time.textContent = t;
      startedAt = performance.now();
      timerId = setInterval(()=>{
        t--; E.time.textContent = t;
        if(t<=0){ clearInterval(timerId); reveal(null,true); }
      },1000);
    } else {
      startedAt = performance.now();
    }
  }

  function onChoose(ev){
    const choiceBtn = ev.currentTarget;
    const pickedIndex = Number(choiceBtn.getAttribute('data-i'));
    reveal(pickedIndex,false);
  }

  function reveal(pickedIndex, timedOut){
    // stop timer & compute elapsed
    clearInterval(timerId);
    const elapsed = (performance.now()-startedAt)/1000; totalTime += elapsed;

    const item = pool[idx];
    const correctIndex = item.correct;
    // mark buttons
    [...E.choices.children].forEach(btn=>{
      const i = Number(btn.getAttribute('data-i'));
      btn.disabled = true;
      btn.classList.toggle('correct', i===correctIndex);
      if(pickedIndex!==null && i===pickedIndex && pickedIndex!==correctIndex){
        btn.classList.add('wrong');
      }
    });

    if(pickedIndex===correctIndex){
      streak++; bestStreak = Math.max(bestStreak, streak);
      let gain = 1;
      if(perTime>0){ // quick bonus: remaining time / perTime up to +1
        const remain = clamp(perTime - Math.round(elapsed), 0, perTime);
        gain += remain/perTime; // fractional bonus
      }
      score += gain;
    } else {
      streak = 0;
    }
    E.streak.textContent = streak;

    // Next after short delay
    setTimeout(next, 650);
  }

  function next(){
    idx++;
    if(idx >= pool.length){ finish(); return; }
    updateProgress();
    renderQuestion();
  }

  function finish(){
    show('result');
    // finalize progress bar
    E.bar.style.width = '100%';

    const maxPoints = pool.length * 2; // rough cap due to time bonus
    const roundedScore = Math.round(score*10)/10;
    E.scoreBig.textContent = `${roundedScore} / ${maxPoints}`;

    const acc = Math.round((roundedScore/maxPoints)*100);
    const avg = (totalTime/pool.length)||0;
    E.timeStat.textContent = `⏱️ Avg Time: ${avg.toFixed(1)}s`;
    E.streakStat.textContent = `🔥 Best Streak: ${bestStreak}`;
    E.accStat.textContent = `🎯 Efficiency: ${acc}%`;

    // Rank logic
    let rank = 'Novice';
    if(acc>=80) rank='Adept';
    if(acc>=90) rank='Master';
    if(acc>=97) rank='Grandmaster';
    E.badge.textContent = `🏅 Rank: ${rank}`;

    // high score (store integer points)
    const intScore = Math.round(roundedScore*100); // avoid decimals
    const hs = readHS();
    if(intScore > hs){ writeHS(intScore); }
    setHighScorePill();
  }

  // ———————————————— Event Wiring ————————————————
  $('#startBtn').addEventListener('click', ()=>{ buildPool(); show('quiz'); renderQuestion(); });
  $('#howBtn').addEventListener('click', ()=> $('#how').showModal());
  $('#closeHow').addEventListener('click', ()=> $('#how').close());
  $('#resetHi').addEventListener('click', ()=>{ localStorage.removeItem(HS_KEY); setHighScorePill(); });
  $('#skipBtn').addEventListener('click', ()=> reveal(null,false));
  $('#playAgain').addEventListener('click', ()=>{ show('start'); $('#startBtn').click(); });
  $('#backHome').addEventListener('click', ()=> show('start'));

  // Keyboard accessibility: 1-4 to choose, N to skip
  window.addEventListener('keydown', (e)=>{
    if(!E.screens.quiz.classList.contains('active')) return;
    const map = { '1':0, '2':1, '3':2, '4':3 };
    if(e.key in map){
      const btn = E.choices.children[map[e.key]]; if(btn) btn.click();
    } else if(e.key.toLowerCase()==='n'){ $('#skipBtn').click(); }
  });

  // Prefocus start
  window.addEventListener('load', ()=> $('#startBtn').focus());
  