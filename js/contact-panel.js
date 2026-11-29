(() => {
  const sheet = document.querySelector('.profile-sheet');
  if (!sheet) return;
  const body = sheet.querySelector('.profile-body'), heading = sheet.querySelector('h2');
  let controller, opener, draft = '';
  const add = (tag, value, parent = body) => {
    const el = document.createElement(tag); el.textContent = value; parent.append(el); return el;
  };
  async function github(signal, url) {
    const status = add('p', 'Loading GitHub profile…');
    try {
      const api = 'https://api.github.com/users/' + new URL(url).pathname.slice(1);
      const get = async path => { const r = await fetch(path,{signal}); if (!r.ok) throw Error(); return r.json(); };
      const user = await get(api);
      status.textContent = '@' + user.login + ' · ' + user.public_repos + ' public repositories';
      if (user.bio) add('p',user.bio);
      const repos = await get(api + '/repos?sort=updated&per_page=8');
      add('h3','Recently updated');
      if (!repos.length) add('p','No public repositories yet.');
      repos.forEach(repo => {
        const item = add('details',''); add('summary',repo.name,item);
        add('p',repo.description || 'No description provided.',item);
        add('small',[repo.language,repo.stargazers_count + ' stars'].filter(Boolean).join(' · '),item);
      });
    } catch { if (!signal.aborted) add('p','GitHub data is unavailable right now.'); if (!signal.aborted && status.textContent.startsWith('Loading')) status.remove(); }
  }
  function frame(label) {
    const el = add('iframe',''); el.title = label; return el;
  }
  document.querySelectorAll('.fchip[data-link]').forEach(link => {
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click',event => {
      event.preventDefault(); controller?.abort(); controller = new AbortController();
      opener = link; body.replaceChildren(); const key = link.dataset.link;
      heading.textContent = {github:'GitHub',instagram:'Instagram',linkedin:'LinkedIn',email:'Write to Flynn'}[key];
      sheet.showModal();
      if(key === 'github') github(controller.signal,link.href);
      if(key === 'instagram') {
        add('p','@flynnmaxwel'); frame('Instagram profile: flynnmaxwel').src = link.href.replace(/\/$/,'') + '/embed/';
        add('small','Instagram controls which posts are visible in this embed.');
      }
      if(key === 'linkedin') {
        add('p','Computer Science & Engineering · AI and Machine Learning'); add('p','Karunya University, Coimbatore');
        const el = frame('LinkedIn public profile badge'); el.setAttribute('sandbox','allow-scripts');
        el.srcdoc = '<style>body{margin:0;font:14px system-ui;color:#544a43}a{color:inherit}</style><div class="badge-base LI-profile-badge" data-locale="en_US" data-size="medium" data-theme="light" data-type="VERTICAL" data-vanity="flynn-maxwel" data-version="v1"><span>LinkedIn: flynn-maxwel</span></div><script src="https://platform.linkedin.com/badges/js/profile.js" async defer><\/script>';
      }
      if(key === 'email') {
        const address = link.href.slice(7); add('p','To: ' + address);
        const label = add('label','Message'); const input = add('textarea','',label); input.value = draft;
        input.addEventListener('input',()=>{draft=input.value;});
        const copy = add('button','Copy email and draft'); const status = add('small',''); status.setAttribute('role','status');
        copy.onclick = async () => {try { await navigator.clipboard.writeText(address+'\n\n'+input.value);status.textContent='Copied.';} catch {input.select();status.textContent='Select and copy the draft manually.';} };
      }
      body.scrollTop=0;
    });
  });
  sheet.querySelector('header button').onclick=()=>sheet.close();
  sheet.addEventListener('close',()=>{controller?.abort();body.replaceChildren();opener?.focus({preventScroll:true});});
})();
