const $=s=>document.querySelector(s);let data=[];let editing=null;const connecting=new Set();
const noteLabel=document.createElement('label');
noteLabel.innerHTML=I18n.html('备注<input name="note" maxlength="500" placeholder="例如：生产数据库、测试环境">');
const groupLabel=document.createElement('label');
const groupListId='channel-group-options';
groupLabel.innerHTML=I18n.html(`分组<span class="group-combobox"><input name="group" maxlength="100" placeholder="选择或输入分组" autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="${groupListId}" aria-expanded="false"><ul id="${groupListId}" class="group-options" role="listbox" hidden></ul></span>`);
$('#form').elements.name.closest('label').after(noteLabel,groupLabel);
const groupInput=$('#form').elements.group,groupList=document.getElementById(groupListId);let groupOptions=[],groupActive=-1;
function setGroupOpen(open){groupList.hidden=!open;groupInput.setAttribute('aria-expanded',String(open));if(!open){groupActive=-1;groupInput.removeAttribute('aria-activedescendant');}}
function renderGroupOptions(){const query=groupInput.value.trim().toLocaleLowerCase();const visible=groupOptions.filter(group=>!query||group.toLocaleLowerCase().includes(query));groupList.replaceChildren(...visible.map((group,index)=>{const option=document.createElement('li');option.id=`${groupListId}-${index}`;option.className='group-option';option.setAttribute('role','option');option.setAttribute('aria-selected',String(index===groupActive));option.textContent=group;option.addEventListener('mousedown',event=>event.preventDefault());option.addEventListener('click',()=>{groupInput.value=group;setGroupOpen(false);groupInput.focus();});return option;}));if(groupActive>=visible.length)groupActive=-1;groupList.querySelectorAll('[aria-selected=true]').forEach(option=>option.setAttribute('aria-selected','false'));if(groupActive>=0){const active=groupList.children[groupActive];if(active){active.setAttribute('aria-selected','true');groupInput.setAttribute('aria-activedescendant',active.id);active.scrollIntoView({block:'nearest'});}}}
function refreshGroupOptions(){groupOptions=[...new Set(data.map(channel=>(channel.group||'').trim()).filter(Boolean))].sort((a,b)=>sortCollator.compare(a,b));renderGroupOptions();}
groupInput.addEventListener('focus',()=>{renderGroupOptions();setGroupOpen(true);});groupInput.addEventListener('input',()=>{groupActive=-1;renderGroupOptions();setGroupOpen(true);});groupInput.addEventListener('keydown',event=>{if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();if(groupList.hidden)setGroupOpen(true);const count=groupList.children.length;if(!count)return;groupActive=(groupActive+(event.key==='ArrowDown'?1:-1)+count)%count;renderGroupOptions();return;}if(event.key==='Enter'&&groupActive>=0&&!groupList.hidden){event.preventDefault();const option=groupList.children[groupActive];if(option){groupInput.value=option.textContent;setGroupOpen(false);}}else if(event.key==='Escape'){setGroupOpen(false);}});document.addEventListener('click',event=>{if(!groupLabel.contains(event.target))setGroupOpen(false);});
$('#form').addEventListener('reset',()=>{queueMicrotask(()=>{const channel=data.find(channel=>channel.name===editing);$('#form').elements.note.value=channel?.note||'';groupInput.value=channel?.group||'';setGroupOpen(false);});});
function refreshGroupFilter(){const filter=$('#group-filter'),selected=filter.value;const groups=[...new Set(data.map(channel=>(channel.group||'').trim()).filter(Boolean))].sort((a,b)=>sortCollator.compare(a,b));filter.replaceChildren(new Option('全部分组',''),...groups.map(group=>new Option(group,group)));filter.value=groups.includes(selected)?selected:'';}
const channelEvents=new EventSource('/api/channels/events');
channelEvents.addEventListener('channels',event=>{
  const incoming=JSON.parse(event.data),names=new Set(incoming.map(channel=>channel.name));
  const comparable=({checkedAt,...channel})=>JSON.stringify(channel);
  for(const channel of incoming){const previous=data.find(row=>row.name===channel.name);if(connecting.has(channel.name)){if(previous&&(channel.operatingSystem||channel.architecture))updateChannel({...previous,operatingSystem:channel.operatingSystem,architecture:channel.architecture});continue;}if(!previous||comparable(previous)!==comparable(channel))updateChannel(channel);}
  if(data.some(channel=>!names.has(channel.name)&&!connecting.has(channel.name))){data=data.filter(channel=>names.has(channel.name)||connecting.has(channel.name));render();}
});
window.addEventListener('beforeunload',()=>channelEvents.close());
const tableWrap=$('.table-wrap'),tableScroll=document.createElement('div'),tableSlider=document.createElement('input');
tableScroll.className='table-scroll-control';tableSlider.type='range';tableSlider.min='0';tableSlider.step='1';tableSlider.setAttribute('aria-label',I18n.t('左右滚动通道列表'));tableScroll.append(tableSlider);tableWrap.before(tableScroll);
function syncTableScroll(){const max=Math.max(0,tableWrap.scrollWidth-tableWrap.clientWidth);tableScroll.hidden=max===0;tableSlider.max=String(max);tableSlider.value=String(tableWrap.scrollLeft);}
tableSlider.addEventListener('input',()=>{tableWrap.scrollLeft=Number(tableSlider.value);});
tableWrap.addEventListener('scroll',syncTableScroll,{passive:true});
tableWrap.addEventListener('wheel',event=>{if(!event.shiftKey||event.deltaX||!event.deltaY)return;const before=tableWrap.scrollLeft;tableWrap.scrollLeft+=event.deltaY;if(tableWrap.scrollLeft!==before)event.preventDefault();},{passive:false});
const tableResize=new ResizeObserver(syncTableScroll);tableResize.observe(tableWrap);tableResize.observe(tableWrap.querySelector('table'));syncTableScroll();
const jumpLabel=document.createElement('label');jumpLabel.textContent=I18n.t('跳板通道');const jumpSelect=document.createElement('select');jumpSelect.name='jump';jumpLabel.append(jumpSelect);$('#auth').closest('label').before(jumpLabel);
const messageDialog=document.createElement('dialog');messageDialog.className='message-dialog';messageDialog.innerHTML=I18n.html('<form method="dialog"><div class="message-heading"><span class="message-icon">!</span><h2></h2><button type="submit" value="cancel" class="message-close" aria-label="关闭">×</button></div><p class="message-body"></p><div class="message-actions"><button type="submit" value="cancel" class="secondary">取消</button><button type="submit" value="confirm" class="primary">确定</button></div></form>');document.body.appendChild(messageDialog);
let messageQueue=Promise.resolve();
function showMessage(message,confirmation=false){const task=messageQueue.then(()=>new Promise(resolve=>{messageDialog.querySelector('h2').textContent=confirmation?I18n.t('确认操作'):I18n.t('操作未完成');messageDialog.querySelector('.message-body').textContent=message;messageDialog.querySelector('.message-icon').textContent=confirmation?'?':'!';const cancel=messageDialog.querySelector('.message-actions .secondary');cancel.hidden=!confirmation;const primary=messageDialog.querySelector('.message-actions .primary');primary.textContent=confirmation?I18n.t('确定'):I18n.t('知道了');messageDialog.returnValue='';messageDialog.addEventListener('close',()=>resolve(messageDialog.returnValue==='confirm'),{once:true});messageDialog.showModal();(confirmation?cancel:primary).focus()}));messageQueue=task.catch(()=>{});return task;}
const identityInput=$('#form').elements.identity;const identityControls=document.createElement('span');identityControls.className='identity-controls';identityInput.before(identityControls);identityControls.append(identityInput);const identityPicker=document.createElement('input');identityPicker.type='file';identityPicker.hidden=true;identityPicker.id='identity-picker';const identityBrowse=document.createElement('button');identityBrowse.type='button';identityBrowse.className='secondary';identityBrowse.textContent=I18n.t('选择文件');identityControls.append(identityBrowse,identityPicker);let selectedIdentity=null;identityBrowse.onclick=()=>identityPicker.click();identityPicker.onchange=()=>{const file=identityPicker.files[0];if(!file)return;if(file.size>65536){$('#form-error').textContent=I18n.t('私钥文件不能超过 64KB');identityPicker.value='';return}selectedIdentity=file;identityInput.value=file.name;$('#form-error').textContent=''};identityInput.addEventListener('input',()=>{selectedIdentity=null;identityPicker.value=''});
const copyStatus=document.createElement('div');copyStatus.className='copy-status';copyStatus.setAttribute('role','status');document.body.appendChild(copyStatus);let copyStatusTimer;
$('#list').addEventListener('click',async event=>{const button=event.target.closest('.copy-name');if(!button)return;try{await navigator.clipboard.writeText(button.dataset.name);copyStatus.textContent=I18n.t('通道名称已复制')}catch{copyStatus.textContent=I18n.t('复制失败，请检查浏览器剪贴板权限')}copyStatus.classList.add('visible');clearTimeout(copyStatusTimer);copyStatusTimer=setTimeout(()=>copyStatus.classList.remove('visible'),2200)});
let sortKey = 'started', sortDirection = -1;
const sortKeys = ['name', 'target', 'gateway', 'auth', 'status', 'keepalive', 'started'];
const sortCollator = new Intl.Collator(I18n.language, { numeric: true, sensitivity: 'base' });
const sortHeaders = [...document.querySelectorAll('thead th')].slice(0, 7);
sortHeaders.forEach((header, index) => {
  const label = header.textContent;
  header.setAttribute('aria-sort', sortKeys[index] === sortKey ? 'descending' : 'none');
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'column-sort';
  const text = document.createElement('span'); text.textContent = label;
  button.append(text);
  button.insertAdjacentHTML('beforeend', '<span class="sort-arrows" aria-hidden="true"><i data-lucide="chevron-up"></i><i data-lucide="chevron-down"></i></span>');
  header.replaceChildren(button);
  button.onclick = () => {
    const key = sortKeys[index];
    sortDirection = sortKey === key ? -sortDirection : 1; sortKey = key;
    sortHeaders.forEach((item, i) => item.setAttribute('aria-sort', sortKeys[i] === key ? (sortDirection === 1 ? 'ascending' : 'descending') : 'none'));
    goToPage(1);
  };
});
function sortValue(channel) {
  if (sortKey === 'gateway') return channel.source === 'jumpserver' ? channel.serverName || '' : channel.jump || I18n.t('直连');
  if (sortKey === 'auth') return channel.auth === 'jumpserver' ? 'JumpServer' : I18n.t(channel.auth === 'key' ? 'SSH 私钥' : '用户名 / 密码');
  if (sortKey === 'started') { const time = Date.parse(channel.started); return Number.isNaN(time) ? null : time; }
  if (sortKey === 'status' || sortKey === 'keepalive') return I18n.t(channel[sortKey] || '');
  return channel[sortKey] || '';
}
function sortedChannels(rows) {
  if (!sortKey) return rows;
  return rows.sort((a, b) => {
    const left = sortValue(a), right = sortValue(b);
    if (left === null || right === null) return left === right ? 0 : left === null ? 1 : -1;
    const order = typeof left === 'number' ? left - right : sortCollator.compare(left, right);
    return sortDirection * order || sortCollator.compare(a.name, b.name);
  });
}
document.querySelectorAll('#modal .close, #modal .actions button[value="cancel"]').forEach(button=>{button.type='button';button.addEventListener('click',()=>$('#modal').close())});
async function api(url,opt={},retry=true){const r=await fetch(url,{headers:{'content-type':'application/json'},...opt});if(r.status===401){location.reload();throw Error(I18n.t('请重新登录'))}const x=await r.json();if(!r.ok){if(x.hostKeyChallenge&&retry){const key=x.hostKeyChallenge;const message=[I18n.t('SSH 主机指纹已变化'),key.host,I18n.t('原指纹'),...key.oldFingerprints,I18n.t('当前指纹'),key.fingerprint,I18n.t('请通过服务器控制台或管理员核实当前指纹。确认信任后将备份并更新本机记录，然后自动重连。')].join('\n');if(await showMessage(message,true)){await api('/api/host-keys/trust',{method:'POST',body:JSON.stringify({token:key.token})},false);return api(url,opt,false);}}throw Error(I18n.t(x.error||'请求失败'));}return x}
const jmsUI=createJumpServerUI({api,showMessage,changed:toggleAuth});
const channelPassword=$('#form').elements.password,passwordControls=document.createElement('div');passwordControls.className='secret-controls';channelPassword.before(passwordControls);passwordControls.append(channelPassword);
const passwordEye=document.createElement('button');passwordEye.type='button';passwordEye.className='icon-button';passwordEye.hidden=true;passwordControls.append(passwordEye);
const passwordDialog=document.createElement('dialog');passwordDialog.className='channel-password-dialog';
passwordDialog.innerHTML=I18n.html('<form><div class="modal-head"><h2>查看通道密码</h2><button type="button" class="close" aria-label="关闭">×</button></div><label>当前登录密码<input name="password" type="password" required maxlength="256" autocomplete="current-password"></label><p class="error" role="alert"></p><div class="actions"><button type="button" class="secondary">取消</button><button type="submit" class="primary">验证并查看</button></div></form>');document.body.append(passwordDialog);
let verifiedChannelPassword=null,passwordVisible=false,passwordVersion=0,passwordBusy=false;
function updatePasswordEye(){channelPassword.type=passwordVisible?'text':'password';passwordEye.innerHTML=`<i data-lucide="${passwordVisible?'eye-off':'eye'}"></i>`;passwordEye.title=I18n.t(passwordVisible?'隐藏通道密码':'查看通道密码');passwordEye.setAttribute('aria-label',passwordEye.title);passwordEye.setAttribute('aria-pressed',String(passwordVisible));lucide.createIcons();}
function resetChannelPassword(){passwordVersion++;verifiedChannelPassword=null;passwordVisible=false;channelPassword.value='';passwordDialog.close();passwordDialog.querySelector('form').reset();updatePasswordEye();}
passwordEye.onclick=()=>{if(verifiedChannelPassword!==null){passwordVisible=!passwordVisible;if(passwordVisible&&!channelPassword.value)channelPassword.value=verifiedChannelPassword;updatePasswordEye();return;}passwordDialog.querySelector('form').reset();passwordDialog.querySelector('.error').textContent='';passwordDialog.showModal();passwordDialog.querySelector('input').focus();};
passwordDialog.querySelectorAll('.close,.secondary').forEach(button=>button.onclick=()=>passwordDialog.close());
passwordDialog.addEventListener('close',()=>{passwordVersion++;passwordDialog.querySelector('form').reset();});
$('#modal').addEventListener('close',resetChannelPassword);
passwordDialog.querySelector('form').onsubmit=async event=>{event.preventDefault();if(passwordBusy)return;passwordBusy=true;const version=passwordVersion,name=editing,submit=passwordDialog.querySelector('[type=submit]');submit.disabled=true;passwordDialog.querySelector('.error').textContent='';try{const result=await api(`/api/channels/${encodeURIComponent(name)}/password`,{method:'POST',body:JSON.stringify({password:event.target.elements.password.value})});if(version!==passwordVersion||name!==editing||!passwordDialog.open)return;verifiedChannelPassword=result.password;channelPassword.value=result.password;passwordVisible=true;updatePasswordEye();passwordDialog.close();}catch(error){if(version===passwordVersion)passwordDialog.querySelector('.error').textContent=error.message;}finally{event.target.elements.password.value='';passwordBusy=false;submit.disabled=false;}};
$('#form').addEventListener('formdata',event=>{if(verifiedChannelPassword!==null&&event.formData.get('password')===verifiedChannelPassword)event.formData.set('password','');});
let currentPage=1,pageSize=20,pageCount=1,groupedView=false;let expandedGroup=null;
try{const saved=Number(localStorage.getItem('channelPageSize'));if([10,20,50,100].includes(saved))pageSize=saved;const savedView=localStorage.getItem('channelViewMode')||localStorage.getItem('channelGroupedView');groupedView=savedView==='grouped'||savedView==='1';}catch{}
const groupViewButton=$('#group-view');
function updateGroupViewButton(){groupViewButton.setAttribute('aria-pressed',String(groupedView));groupViewButton.title=I18n.t(groupedView?'切换列表视图':'切换分组列表');groupViewButton.setAttribute('aria-label',groupViewButton.title);groupViewButton.innerHTML=`<i data-lucide="${groupedView?'list':'list-tree'}"></i>`;lucide.createIcons();}
groupViewButton.onclick=()=>{groupedView=!groupedView;if(groupedView)expandedGroup=null;try{localStorage.setItem('channelViewMode',groupedView?'grouped':'list');localStorage.setItem('channelGroupedView',groupedView?'1':'0');}catch{}api('/api/settings/ui',{method:'POST',body:JSON.stringify({viewMode:groupedView?'grouped':'list'})}).catch(()=>{});currentPage=1;updateGroupViewButton();render();};updateGroupViewButton();
const pagination=document.createElement('div');pagination.className='pagination';
pagination.innerHTML=I18n.html('<select aria-label="每页条数"><option value="10">10 / 页</option><option value="20">20 / 页</option><option value="50">50 / 页</option><option value="100">100 / 页</option></select><button type="button" data-page="first" title="首页" aria-label="首页"><i data-lucide="chevrons-left"></i></button><button type="button" data-page="previous" title="上一页" aria-label="上一页"><i data-lucide="chevron-left"></i></button><input type="number" min="1" step="1" aria-label="页码"><span class="page-count"></span><button type="button" data-page="next" title="下一页" aria-label="下一页"><i data-lucide="chevron-right"></i></button><button type="button" data-page="last" title="末页" aria-label="末页"><i data-lucide="chevrons-right"></i></button>');
const tableStatistics=document.createElement('div');tableStatistics.className='table-statistics';
$('#result-count').hidden=true;
$('#result-count').before(tableStatistics);tableStatistics.append($('#result-count'),$('.summary'));tableStatistics.after(pagination);pagination.querySelector('select').value=String(pageSize);
function goToPage(page){currentPage=Math.max(1,Math.min(pageCount,page));tableWrap.scrollTop=0;render();}
pagination.querySelectorAll('button').forEach(button=>button.onclick=()=>goToPage(({first:1,previous:currentPage-1,next:currentPage+1,last:pageCount})[button.dataset.page]));
pagination.querySelector('input').onchange=event=>goToPage(Number.isInteger(Number(event.target.value))?Number(event.target.value):currentPage);
pagination.querySelector('select').onchange=event=>{pageSize=Number(event.target.value);try{localStorage.setItem('channelPageSize',String(pageSize));}catch{}goToPage(1);};
function render(){
  window.AppTooltip?.hide();
  refreshGroupFilter();
  const q=$('#search').value.toLowerCase(),st=$('#status').value,a=$('#auth-filter').value,g=$('#group-filter').value;
  const rows=sortedChannels(data.filter(x=>(!q||[x.name,x.target,x.remote].join(' ').toLowerCase().includes(q))&&(!st||x.status===st)&&(!a||x.auth===a)&&(!g||x.group===g)));
  pageCount=Math.max(1,Math.ceil(rows.length/pageSize));currentPage=Math.min(currentPage,pageCount);
  const groupCounts=groupedView?rows.reduce((counts,channel)=>{const group=channel.group?.trim()||'未分组';counts[group]=(counts[group]||0)+1;return counts;},{}):{};
  const displayRows=groupedView?rows.slice().sort((a,b)=>{const ag=a.group?.trim()||'未分组',bg=b.group?.trim()||'未分组';const au=ag==='未分组',bu=bg==='未分组';const groupOrder=au!==bu?(au?1:-1):sortCollator.compare(ag,bg);if(groupOrder)return groupOrder;const left=sortValue(a),right=sortValue(b);return (typeof left==='number'&&typeof right==='number'?left-right:sortCollator.compare(String(left),String(right)))||sortCollator.compare(a.name,b.name);}):rows;
  if(groupedView){const firstGroup=displayRows[0]?.group?.trim()||'未分组';if(!expandedGroup||!groupCounts[expandedGroup])expandedGroup=firstGroup;}
  const start=(currentPage-1)*pageSize,visible=displayRows.slice(start,start+pageSize),list=$('#list');
  const scrollTop=tableWrap.scrollTop,existing=new Map([...list.querySelectorAll('tr[data-channel]')].map(row=>[row.dataset.channel,row]));
  const keep=new Set();let cursor=0,lastGroup=null;
  for(const channel of visible){
    let row=existing.get(channel.name);const {checkedAt,...snapshot}=channel;const signature=JSON.stringify(snapshot)+(jmsUI.isEnabled()?'1':'0');
    if(!row||row.dataset.snapshot!==signature){
      const template=document.createElement('template');template.innerHTML=`<table><tbody>${rowHtml(channel)}</tbody></table>`;const replacement=template.content.querySelector('tr');replacement.dataset.snapshot=signature;
      replacement.cells[0].querySelector('.subtext')?.remove();
      if(channel.note){const note=document.createElement('span');note.className='subtext channel-note';note.textContent=channel.note;replacement.cells[0].append(note);}
      const power=replacement.querySelector('.connect-button');
      if(power){
        replacement.querySelector('.actions button')?.classList.add('terminal-action');
        power.dataset.state=power.disabled?'unavailable':channel.status==='畅通'?'connected':'disconnected';
      }
      if(channel.operatingSystem||channel.architecture){
        const platform=document.createElement('span');platform.className='channel-platform';
        const description=[channel.operatingSystem,channel.architecture].filter(Boolean).join(' · ');
        platform.dataset.system=channel.operatingSystem||'';platform.dataset.architecture=channel.architecture||'';platform.setAttribute('aria-label',description);platform.tabIndex=0;platform.setAttribute('role','img');
        const system=(channel.operatingSystem||'').toLowerCase();
        const icon=[['ubuntu',/ubuntu/],['debian',/debian/],['redhat',/red hat|rhel/],['fedora',/fedora/],['alpine',/alpine/],['rocky',/rocky/],['centos',/centos/],['apple',/darwin|macos|mac os/],['linux',/linux/]].find(([,pattern])=>pattern.test(system))?.[0];
        platform.dataset.platform=icon||'generic';
        if(icon){const mark=document.createElement('span');mark.className='platform-mark';mark.style.setProperty('--platform-icon',`url('/assets/platforms/${icon}.svg')`);mark.setAttribute('aria-hidden','true');platform.append(mark);}
        else platform.innerHTML=`<i data-lucide="${/windows|mingw|msys/.test(system)?'panels-top-left':'monitor'}" aria-hidden="true"></i>`;
        replacement.querySelector('.channel-name').prepend(platform);
      }
      if(row)row.replaceWith(replacement);row=replacement;
    }
    if(groupedView){const group=channel.group?.trim()||'未分组';if(group!==lastGroup){const collapsed=expandedGroup!==group;const header=document.createElement('tr');header.className='group-header';header.innerHTML=`<td><button type="button" aria-expanded="${!collapsed}"><i data-lucide="${collapsed?'folder':'folder-open'}"></i><i class="group-chevron" data-lucide="${collapsed?'chevron-right':'chevron-down'}"></i><span>${esc(group)}</span><small>${groupCounts[group]}</small></button></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td>`;header.querySelector('button').onclick=()=>{expandedGroup=group;render();};list.insertBefore(header,list.children[cursor]||null);keep.add(header);cursor++;lastGroup=group;}
      if(expandedGroup!==group)continue;
    }
    keep.add(row);if(list.children[cursor]!==row)list.insertBefore(row,list.children[cursor]||null);cursor++;
  }
  for(const row of [...list.children])if(!keep.has(row))row.remove();
  if(!visible.length)list.innerHTML=I18n.html('<tr><td colspan="8" class="empty">没有符合条件的通道</td></tr>');
  $('#total').textContent=data.length;$('#up').textContent=data.filter(x=>x.status==='畅通').length;$('#down').textContent=data.filter(x=>x.status==='已断开').length;
  $('#result-count').textContent=`${rows.length?start+1:0}–${Math.min(start+pageSize,rows.length)} / ${rows.length}`;
  pagination.querySelector('input').value=String(currentPage);pagination.querySelector('input').max=String(pageCount);pagination.querySelector('.page-count').textContent=`/ ${pageCount}`;
  pagination.querySelectorAll('button').forEach(button=>button.disabled=['first','previous'].includes(button.dataset.page)?currentPage===1:currentPage===pageCount);
  lucide.createIcons();tableWrap.scrollTop=scrollTop;
}
function platformHtml(x){
  const system=String(x.operatingSystem||'').toLowerCase();
  if(!system)return '';
  const match=[['ubuntu',/ubuntu/],['debian',/debian/],['redhat',/red hat|rhel/],['fedora',/fedora/],['alpine',/alpine/],['rocky',/rocky/],['centos',/centos/],['apple',/darwin|macos|mac os/],['linux',/linux/]].find(([,pattern])=>pattern.test(system));
  const icon=match?.[0];
  return icon?`<span class="channel-platform" data-platform="${icon}" aria-hidden="true"><span class="platform-mark" style="--platform-icon:url('/assets/platforms/${icon}.svg')"></span></span>`:`<span class="channel-platform" aria-hidden="true"><i data-lucide="${/windows|mingw|msys/.test(system)?'panels-top-left':'monitor'}"></i></span>`;
 }
function rowHtml(x){
  if(x.undecryptable)return I18n.html(`<tr data-channel="${esc(x.name)}" class="is-undecryptable"><td><span class="channel-name">${platformHtml(x)}<span class="name" title="${esc(x.name)}">${esc(x.name)}</span></span></td><td colspan="6" class="empty">${esc(I18n.t('配置无法用当前密钥解密，请删除后重新创建，或用备份恢复。'))}</td><td><div class="actions"><button class="danger" title="删除" aria-label="删除" onclick="removeChannel('${esc(x.name)}')"><i data-lucide="trash-2"></i></button></div></td></tr>`);
  const gateway=x.source==='jumpserver'?x.serverName:x.jump||I18n.t('直连');
  const jumpserverChannel=x.source==='jumpserver'||x.auth==='jumpserver';
  const integrationDisabled=!jmsUI.isEnabled()&&jumpserverChannel&&x.status!=='畅通';
  const terminalDisabled=integrationDisabled||x.status!=='畅通';
  const connectDisabled=integrationDisabled||(x.status!=='畅通'&&!x.canConnect);
  const disabledTitle=I18n.t('JumpServer 已停用');
  const connectTitle=integrationDisabled?disabledTitle:x.status==='畅通'?I18n.t('断开通道'):x.canConnect?I18n.t('连接通道'):x.connectDisabledReason||I18n.t('请先补全连接信息');
  const connectLabel=integrationDisabled?disabledTitle:x.status==='畅通'?I18n.t('断开通道'):I18n.t('连接通道');
  const terminalTitle=integrationDisabled?disabledTitle:I18n.t('打开终端');
  const editTitle=integrationDisabled?disabledTitle:I18n.t('编辑');
  const disabledBadge=integrationDisabled?`<span class="disabled-tag" title="${esc(I18n.t('JumpServer 集成已停用，启用后可连接或编辑'))}">${esc(I18n.t('已停用'))}</span>`:'';
  return I18n.html(`<tr data-channel="${esc(x.name)}" class="${integrationDisabled?'is-integration-disabled':''}" aria-disabled="${integrationDisabled}"><td><span class="channel-name">${platformHtml(x)}<span class="name" title="${esc(x.name)}">${esc(x.name)}</span>${x.group?`<span class="channel-group">${esc(x.group)}</span>`:''}${disabledBadge}<button type="button" class="copy-name" data-name="${esc(x.name)}" title="复制通道名称" aria-label="复制通道名称" ${integrationDisabled?'disabled':''}><i data-lucide="copy"></i></button></span><span class="subtext">${esc(x.assetName||x.remote||I18n.t('本机通道'))}</span></td><td title="${esc(x.target)}">${esc(x.target)}</td><td title="${esc(gateway)}">${esc(gateway)}</td><td><span class="pill ${x.auth==='key'?'key':'auth'}">${x.auth==='jumpserver'?'JumpServer':x.auth==='key'?I18n.t('SSH 私钥'):I18n.t('用户名 / 密码')}</span></td><td><span class="pill ${x.status==='畅通'?'up':'down'}">${esc(I18n.t(x.status))}</span></td><td>${esc(I18n.t(x.keepalive||'-'))}</td><td>${esc(x.started||'-')}</td><td><div class="actions"><button type="button" title="${esc(terminalTitle)}" aria-label="${esc(terminalTitle)}" ${terminalDisabled?'disabled':''} onclick="openTerminal('${esc(x.name)}')"><i data-lucide="terminal"></i></button><button class="connect-button ${x.status==='畅通'?'is-connected':'is-disconnected'}" ${connectDisabled?'disabled':''} title="${esc(connectTitle)}" aria-label="${esc(connectLabel)}" onclick="reconnect('${esc(x.name)}')"><i data-lucide="power"></i></button><button title="${esc(editTitle)}" aria-label="${esc(editTitle)}" ${integrationDisabled?'disabled':''} onclick="edit('${esc(x.name)}')"><i data-lucide="pencil"></i></button><button class="danger" title="删除" aria-label="删除" onclick="removeChannel('${esc(x.name)}')"><i data-lucide="trash-2"></i></button></div></td></tr>`);
}
function updateChannel(channel){const index=data.findIndex(x=>x.name===channel.name);if(index<0)data.unshift(channel);else{const previous=data[index];data[index]={...channel,operatingSystem:channel.operatingSystem||previous.operatingSystem||'',architecture:channel.architecture||previous.architecture||''};}const row=[...$('#list').children].find(row=>row.dataset.channel===channel.name);if(row)delete row.dataset.snapshot;render();}
function esc(s=''){return s.replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))}
async function load(checkStatus=false){const list=$('#list'),refresh=$('#refresh');list.innerHTML=I18n.html('<tr><td colspan="8" class="loading"><span class="spinner"></span><span>正在读取通道列表...</span></td></tr>');refresh.disabled=true;try{const r=await api(checkStatus?'/api/channels/refresh':'/api/channels',checkStatus?{method:'POST'}:{});data=r.channels;render()}catch(e){list.innerHTML=I18n.html(`<tr><td colspan="8" class="empty error-state">读取失败：${esc(e.message)} <button id="retry" class="retry">重新加载</button></td></tr>`);$('#retry').onclick=()=>load(checkStatus)}finally{refresh.disabled=false}}
function openForm(row){refreshGroupOptions();if(row&&(row.source==='jumpserver'||row.auth==='jumpserver')&&!jmsUI.isEnabled()){showMessage(I18n.t('JumpServer 集成已停用，请先启用后再编辑该通道'));return;}editing=row?.name||null;$('#modal-title').textContent=editing?I18n.t('编辑通道'):I18n.t('新增通道');const f=$('#form');f.reset();jumpSelect.innerHTML=I18n.html('<option value="">不使用跳板（直接连接）</option>')+data.filter(x=>x.name!==editing).map(x=>`<option value="${esc(x.name)}">${esc(x.name)} · ${esc(I18n.t(x.status))}</option>`).join('');if(row?.jump&&!data.some(x=>x.name===row.jump))jumpSelect.insertAdjacentHTML('beforeend',I18n.html(`<option value="${esc(row.jump)}">${esc(row.jump)} · 不存在</option>`));jumpSelect.value=row?.jump||'';selectedIdentity=null;for(const k of ['name','identity','group'])f.elements[k].value=row?.[k]||'';const target=(row?.target||'').match(/^(.*):(\d+)$/);const destination=target?target[1]:row?.target||'';const separator=destination.lastIndexOf('@');f.elements.username.value=separator<0?'':destination.slice(0,separator);f.elements.host.value=separator<0?destination:destination.slice(separator+1);f.elements.port.value=target?target[2]:'22';f.elements.auth.value=row?.auth==='key'?'key':'password';f.elements.insecure.checked=Boolean(row?.insecure);f.elements.password.value='';$('#form-error').textContent='';toggleAuth();$('#modal').showModal();jmsUI.open(row)}
const saveOnly=document.createElement('button');saveOnly.type='submit';saveOnly.value='save';saveOnly.className='secondary';saveOnly.textContent=I18n.t('仅保存');$('#submit').before(saveOnly);
function toggleAuth(){resetChannelPassword();const row=data.find(channel=>channel.name===editing);passwordEye.hidden=!row?.hasPassword;channelPassword.placeholder=row?.hasPassword?'****************':I18n.t('仅保存于本机加密凭据库');const key=$('#auth').value==='key';$('#password-field').hidden=key;$('#identity-field').hidden=!key;$('#submit').textContent=I18n.t('保存并连接');saveOnly.textContent=I18n.t('仅保存')}
$('#auth').onchange=toggleAuth;$('#add').onclick=()=>openForm();$('#refresh').onclick=()=>load(true);$('#import').onclick=async()=>{const button=$('#import');if(button.disabled)return;button.disabled=true;button.setAttribute('aria-busy','true');$('#refresh').disabled=true;try{const result=await api('/api/channels/reload',{method:'POST'});data=result.channels;render();const skipped=result.skipped.length;copyStatus.textContent=I18n.t(`已导入 ${result.imported} 个通道${skipped?`，跳过 ${skipped} 个无效配置`:''}`);copyStatus.classList.add('visible');clearTimeout(copyStatusTimer);copyStatusTimer=setTimeout(()=>copyStatus.classList.remove('visible'),3500)}catch(error){await showMessage(error.message)}finally{button.disabled=false;button.removeAttribute('aria-busy');$('#refresh').disabled=false}};window.addEventListener('jumpserver-enabled-change',()=>render());const resetPage=()=>goToPage(1);$('#search').oninput=resetPage;$('#status').onchange=resetPage;$('#auth-filter').onchange=resetPage;$('#group-filter').onchange=resetPage;
let saving=false;
$('#modal').addEventListener('cancel',event=>{if(saving)event.preventDefault()});
$('#form').onsubmit=async e=>{e.preventDefault();if(saving)return;const saveMode=e.submitter?.value==='save';const f=new FormData(e.target),b=Object.fromEntries(f);try{Object.assign(b,jmsUI.payload())}catch(err){$('#form-error').textContent=err.message;return}if(b.source!=='jumpserver')b.target=`${b.username.trim()}@${b.host.trim()}`;delete b.username;delete b.host;b.insecure=f.get('insecure')==='on';const controls=[...e.target.elements];saving=true;$('#form-error').textContent='';controls.forEach(c=>c.disabled=true);saveOnly.disabled=true;$('#submit').innerHTML=I18n.html(`<span class="spinner"></span>${saveMode?'正在保存…':'正在连接…'}`);try{if(b.auth==='key'&&selectedIdentity)b.identityContent=await selectedIdentity.text();const previousName=editing;const endpoint=(editing?'/api/channels/'+encodeURIComponent(editing):'/api/channels')+(saveMode?'?action=save':'');const result=await api(endpoint,{method:editing?'PUT':'POST',body:JSON.stringify(b)});if(previousName&&previousName!==result.channel.name)data=data.filter(channel=>channel.name!==previousName);updateChannel(result.channel);$('#modal').close()}catch(err){$('#form-error').textContent=err.message}finally{saving=false;controls.forEach(c=>c.disabled=false);saveOnly.disabled=false;jmsUI.apply()}};
window.edit=n=>openForm(data.find(x=>x.name===n));window.removeChannel=async n=>{if(await showMessage(I18n.t(`确定删除通道“${n}”？这会关闭当前连接。`),true)){try{await api('/api/channels/'+encodeURIComponent(n),{method:'DELETE'});await load()}catch(e){await showMessage(e.message)}}};window.reconnect=async n=>{if(connecting.has(n))return;const channel=data.find(x=>x.name===n);if(!channel)return;const disconnect=channel.status==='畅通';if(!disconnect&&!channel.canConnect)return;if(disconnect&&!await showMessage(I18n.t(`确定断开通道“${n}”？配置和凭据将保留。`),true))return;connecting.add(n);const row=[...$('#list').children].find(x=>x.dataset.channel===n);if(row){row.setAttribute('aria-busy','true');row.querySelectorAll('button').forEach(b=>b.disabled=true);const status=row.cells[4];status.innerHTML=`<span class="pill connecting"><span class="spinner"></span>${disconnect?I18n.t('正在断开...'):I18n.t('正在连接...')}</span>`}try{const result=await api('/api/channels/'+encodeURIComponent(n)+'?action='+(disconnect?'disconnect':'reconnect'),{method:'POST'});updateChannel(result.channel)}catch(e){updateChannel(disconnect?channel:{...channel,status:'连接失败',keepalive:'停了'});await showMessage(e.message)}finally{connecting.delete(n)}};
async function restoreViewMode(){try{const saved=await api('/api/settings/ui');if(saved.viewMode==='list'||saved.viewMode==='grouped'){groupedView=saved.viewMode==='grouped';updateGroupViewButton();}}catch{}load();}
restoreViewMode();
