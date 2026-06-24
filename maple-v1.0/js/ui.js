/* 通用工具：转义、格式化、可编辑下拉、Modal、Toast */
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

function fmtDate(ts){if(!ts)return'—';const d=new Date(ts);return`${d.getMonth()+1}月${d.getDate()}日`;}
function fmtDateTime(ts){if(!ts)return'—';const d=new Date(ts),p=n=>String(n).padStart(2,'0');return`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;}
function fmtFull(ts){const d=new Date(ts),w=['日','一','二','三','四','五','六'][d.getDay()];return`${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日 星期${w}`;}
function toLocalInput(ts){const d=new Date(ts||Date.now()),p=n=>String(n).padStart(2,'0');return`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;}
function fromLocalInput(v){return v?new Date(v).getTime():null;}
function relTime(due){
  if(due==null)return'待造模后计算';
  const diff=due-Date.now(),h=Math.round(diff/36e5);
  if(Math.abs(h)<24)return h>=0?`${h}小时后`:`逾期${-h}小时`;
  const d=Math.round(diff/864e5);return d>=0?`${d}天后`:`逾期${-d}天`;
}

/* 可编辑下拉 */
function comboOpts(options){return(options||[]).map(o=>`<div class="combo-opt" data-val="${esc(o)}">${esc(o)}</div>`).join('');}
function combo(id,options,placeholder,value){
  return`<div class="combo">
    <input class="input combo-input" id="${id}" placeholder="${esc(placeholder||'请选择或输入')}" value="${esc(value||'')}" autocomplete="off">
    <span class="combo-caret">▾</span>
    <div class="combo-panel" hidden>${comboOpts(options)}</div>
  </div>`;
}
function closeCombos(except){document.querySelectorAll('.combo-panel').forEach(p=>{if(!except||!except.contains(p))p.hidden=true;});}
function filterCombo(c){
  const q=c.querySelector('.combo-input').value.trim().toLowerCase();
  c.querySelectorAll('.combo-opt').forEach(o=>{o.style.display=(!q||o.dataset.val.toLowerCase().includes(q))?'':'none';});
}
document.addEventListener('click',e=>{
  const opt=e.target.closest('.combo-opt');
  if(opt){const c=opt.closest('.combo'),i=c.querySelector('.combo-input');i.value=opt.dataset.val;i.dispatchEvent(new Event('input',{bubbles:true}));c.querySelector('.combo-panel').hidden=true;return;}
  const caret=e.target.closest('.combo-caret');
  if(caret){const c=caret.closest('.combo'),p=c.querySelector('.combo-panel'),open=p.hidden;closeCombos();p.hidden=!open;if(open)filterCombo(c);return;}
  const inp=e.target.closest('.combo-input');
  if(inp){const c=inp.closest('.combo');closeCombos(c);c.querySelector('.combo-panel').hidden=false;filterCombo(c);return;}
  closeCombos();
});
document.addEventListener('input',e=>{
  if(e.target.classList&&e.target.classList.contains('combo-input')){const c=e.target.closest('.combo');c.querySelector('.combo-panel').hidden=false;filterCombo(c);}
});

/* Modal 底部弹层 */
const Modal=(function(){
  const root=()=>document.getElementById('modalRoot');
  let onOk=null;
  function open(opt){
    onOk=opt.onOk||null;
    root().innerHTML=`<div class="modal-mask"></div>
      <div class="sheet">
        <div class="sheet-head"><b>${esc(opt.title||'')}</b><button class="sheet-close" data-close>×</button></div>
        <div class="sheet-body">${opt.body||''}</div>
        <div class="sheet-foot">
          <button class="btn ghost" data-close>取消</button>
          <button class="btn ${opt.danger?'danger':'primary'}" data-ok>${esc(opt.okText||'确定')}</button>
        </div>
      </div>`;
    root().classList.add('show');
    if(opt.onMount)setTimeout(opt.onMount,0);
  }
  function close(){root().classList.remove('show');root().innerHTML='';onOk=null;}
  function confirm(opt){
    open({title:opt.title,body:`<p class="confirm-msg">${esc(opt.message||'')}</p>`,okText:opt.okText||'确定',danger:opt.danger,
      onOk(){if(opt.onOk)opt.onOk();close();}});
  }
  document.addEventListener('click',e=>{
    if(!root().classList.contains('show'))return;
    if(e.target.closest('[data-close]')||e.target.classList.contains('modal-mask')){close();return;}
    if(e.target.closest('[data-ok]')){if(onOk){if(onOk()===false)return;}else close();}
  });
  return{open,close,confirm};
})();

/* Toast */
function Toast(msg){
  const root=document.getElementById('toastRoot');
  const el=document.createElement('div');el.className='toast';el.textContent=msg;
  root.appendChild(el);requestAnimationFrame(()=>el.classList.add('show'));
  setTimeout(()=>{el.classList.remove('show');setTimeout(()=>el.remove(),250);},1800);
}