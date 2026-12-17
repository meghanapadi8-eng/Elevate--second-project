(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
  const api = (path, options = {}) => ElevateAuth.request(path, { ...options, headers: { 'Content-Type':'application/json', ...(options.headers || {}) } });
  const msgBox = document.getElementById('chatMessages'), input = document.getElementById('chatInput'), form = document.getElementById('chatForm'), historyBox = document.getElementById('chatHistory');
  let currentConversationId = null, currentMessages = [], conversations = [];
  const stored = key => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
  const greeting = () => { const user = ElevateAuth.user(); return user ? `Hi ${String(user.name || 'there').split(' ')[0]}! I can use your Elevate career context to help with your resume, ATS readiness, jobs and application pipeline. What would you like to improve first?` : 'Welcome to Elevate Copilot. Sign in to save conversations and get personalized guidance.'; };

  function addBubble(role, text) {
    const bubble = document.createElement('div');
    bubble.className = `chat-bubble ${role}`;
    bubble.innerHTML = `<div class="chat-meta">${role === 'ai' ? 'Elevate Copilot' : 'You'}</div>${esc(text)}`;
    msgBox.appendChild(bubble); msgBox.scrollTop = msgBox.scrollHeight;
  }
  function renderConversation() { msgBox.innerHTML = ''; currentMessages.length ? currentMessages.forEach(message => addBubble(message.role, message.text)) : addBubble('ai', greeting()); }
  function formatDate(value) { const raw=String(value||''); const date=new Date(raw.replace(' ','T')+(raw && !/[zZ]|[+-]\d\d:\d\d$/.test(raw)?'Z':'')); return Number.isNaN(date.getTime()) ? '' : date.toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}); }
  function renderHistory() {
    if (!ElevateAuth.token()) { historyBox.innerHTML='<div class="history-empty">Sign in to save and reopen conversations.</div>'; return; }
    historyBox.innerHTML = conversations.length ? conversations.map(item => `<button class="history-item ${String(item.id)===String(currentConversationId)?'active':''}" type="button" data-conversation-id="${item.id}"><strong>${esc(item.title)}</strong><span>${esc(formatDate(item.updatedAt))}</span></button>`).join('') : '<div class="history-empty">No saved chats yet. Ask Copilot a question to start one.</div>';
    historyBox.querySelectorAll('[data-conversation-id]').forEach(button => button.addEventListener('click', () => openConversation(button.dataset.conversationId)));
  }
  async function loadHistory() {
    if (!ElevateAuth.token()) return renderHistory();
    try { const response=await api('/copilot/conversations'); const data=await response.json().catch(()=>({})); conversations=response.ok&&Array.isArray(data.conversations)?data.conversations:[]; } catch { conversations=[]; }
    renderHistory();
  }
  async function openConversation(id) {
    try {
      const response=await api(`/copilot/conversations/${encodeURIComponent(id)}`), data=await response.json().catch(()=>({}));
      if(!response.ok||!data.conversation) throw new Error(data.error||'Could not open this conversation.');
      currentConversationId=data.conversation.id; currentMessages=Array.isArray(data.conversation.messages)?data.conversation.messages:[];
      renderConversation(); renderHistory(); input.focus();
    } catch(error) { window.showToast?.(error.message,'bi-exclamation-triangle'); }
  }
  async function saveConversation() {
    if(!ElevateAuth.token()||!currentMessages.length)return;
    const firstQuestion=currentMessages.find(message=>message.role==='user')?.text||'Copilot conversation';
    const payload={title:firstQuestion.slice(0,80),messages:currentMessages};
    const path=currentConversationId?`/copilot/conversations/${currentConversationId}`:'/copilot/conversations';
    const response=await api(path,{method:currentConversationId?'PUT':'POST',body:JSON.stringify(payload)}), data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.error||'Conversation could not be saved.');
    currentConversationId=data.conversation.id; await loadHistory();
  }
  function newChat(){currentConversationId=null;currentMessages=[];renderConversation();renderHistory();input.value='';input.focus();}

  function localStats(){const r=stored('elevate_resume_data'),p=stored('elevate_profile_cache'),a=stored('elevateApplications')||[],j=stored('elevateSavedJobs')||[];return{profile:p?Math.round([p.headline,p.location,p.phone,p.bio,p.website,p.linkedin,p.skills?.length,p.preferences?.role,p.preferences?.workMode].filter(Boolean).length/9*100):0,resume:r?Math.round([r.fullName,r.jobTitle,r.email,r.phone,r.location,r.summary,(r.experience||[]).length,(r.education||[]).length,(r.skills||[]).length,(r.projects||[]).length].filter(Boolean).length*10):0,applications:a.length,interviews:a.filter(x=>x.status==='Interview').length,offers:a.filter(x=>x.status==='Offer').length,savedJobs:j.length};}
  function renderContext(){const s=localStats();document.getElementById('contextGrid').innerHTML=[['Profile',s.profile+'%','bi-person-vcard'],['Resume',s.resume+'%','bi-file-earmark-person'],['Applications',s.applications,'bi-kanban'],['Saved jobs',s.savedJobs,'bi-bookmark-heart']].map(x=>`<div class="context-card"><i class="bi ${x[2]} text-primary"></i><strong>${esc(x[1])}</strong><span>${x[0]}</span></div>`).join('');}
  function renderMoves(){const s=localStats(),m=[];if(s.profile<85)m.push(['bi-person-vcard','Complete your profile','Add your headline, skills and preferences.','profile.html']);if(s.resume<90)m.push(['bi-file-earmark-check','Finish your resume','Complete the strongest missing sections.','resume-builder.html']);if(s.applications===0)m.push(['bi-search','Start your job pipeline','Find roles aligned with your profile.','job-search.html']);else m.push(['bi-kanban','Review your applications',`${s.interviews} interview${s.interviews===1?'':'s'} and ${s.offers} offer${s.offers===1?'':'s'} so far.`,'application-tracker.html']);document.getElementById('recommendedMoves').innerHTML=m.slice(0,4).map(x=>`<a class="move-item" href="${x[3]}"><span class="move-icon"><i class="bi ${x[0]}"></i></span><div><strong>${esc(x[1])}</strong><span>${esc(x[2])}</span></div><i class="bi bi-chevron-right ms-auto"></i></a>`).join('');}

  async function ask(prompt){
    prompt=String(prompt||'').trim();if(!prompt)return;
    if(!ElevateAuth.token()){addBubble('ai','Please sign in first so Copilot can securely use your career data and save this conversation.');return;}
    currentMessages.push({role:'user',text:prompt});addBubble('user',prompt);input.value='';
    const loading=document.createElement('div');loading.className='chat-bubble ai typing';loading.textContent='Thinking…';msgBox.appendChild(loading);msgBox.scrollTop=msgBox.scrollHeight;
    try{
      const response=await api('/copilot',{method:'POST',body:JSON.stringify({message:prompt}),timeout:65000});loading.remove();
      if(response.status===401){ElevateAuth.clear();addBubble('ai','Your session expired. Sign in again to continue.');return;}
      const data=await response.json().catch(()=>({})),reply=response.ok&&data.reply?data.reply:data.error||'Copilot could not complete that request.';
      currentMessages.push({role:'ai',text:reply});addBubble('ai',reply);if(response.ok)await saveConversation();
    }catch{loading.remove();addBubble('ai','I could not reach the career assistant. Please try again.');}
  }

  document.querySelectorAll('[data-prompt]').forEach(button=>button.addEventListener('click',()=>ask(button.dataset.prompt)));
  form.addEventListener('submit',event=>{event.preventDefault();ask(input.value)});
  document.getElementById('newChatBtn').addEventListener('click',newChat);
  renderConversation();renderContext();renderMoves();loadHistory();
})();
