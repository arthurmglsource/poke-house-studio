const catalog = [
 ['rice','Arroz de sushi','base',8],['salmon','Juicy Salmon','protein',3],
 ['tuna','Atum','protein',3],['avocado','Abacate Hass','topping',1],
 ['edamame','Edamame','topping',0.75],['cucumber','Pepino','topping',0.75],
 ['mango','Manga','topping',1],['wakame','Goma Wakame','topping',0.75],
 ['quinoa','Quinoa','base',8],['chicken','Frango Teriyaki','protein',2.5],
 ['cabbage','Couve roxa','topping',0.75],['carrot','Cenoura','topping',0.75],['tomato','Tomate cherry','topping',0.75],
 ['ponzu','House Ponzu','sauce',0,'#603419'],['mayo','Sriracha Mayo','sauce',0,'#e88752'],['teriyaki','Molho Teriyaki','sauce',0,'#442619'],
 ['side-edamame','Edamame','side',2.5],['side-sweetpotato','Sweet Potatoes & Mayo','side',3.5],['side-shrimp','Crispy Shrimp','side',4]
];
const euro = new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR'});
const groupFor = kind => kind==='sauce'?'bottles':kind==='side'?'sides':'pans';
for(const [id,name,kind,price,color] of catalog){
 const button=document.createElement('button'), group=groupFor(kind);
 const portion=kind==='side'?'assets/'+id+'.webp':'assets/portion-'+id+'.webp';
 Object.assign(button.dataset,{id,item:id,name,kind,price,...(kind==='sauce'?{color}:{portion})});
 button.type='button';button.className='item';button.setAttribute('aria-label',name+', '+(price?euro.format(price):'incluído'));
 if(kind==='sauce'){
  const bottle=document.createElement('div');bottle.className='bottle';bottle.style.setProperty('--liquid',color);bottle.style.setProperty('--bottle-photo','url(assets/bottle-'+id+'.webp)');
  const label=document.createElement('span');label.textContent=name;bottle.append(label);button.append(bottle);
 }else{
  const img=document.createElement('img');img.alt='';img.draggable=false;
  img.src=kind==='side'?portion:'assets/pan-'+id+'.webp';button.append(img);
 }
 const tag=document.createElement('div');tag.className='tag';const title=document.createElement('strong');title.textContent=name;const cost=document.createElement('small');cost.textContent=price?euro.format(price):'incluído';tag.append(title,cost);button.append(tag);
 document.getElementById(group).append(button);
}
let page=0;
function showPage(){document.querySelectorAll('#pans .item').forEach((b,i)=>b.hidden=Math.floor(i/8)!==page);document.querySelector('#pageNumber').textContent=(page+1)+'/2';}
for(const id of ['prev','next'])document.getElementById(id).onclick=()=>{page=1-page;showPage()};showPage();
function openBench(){
 if(document.body.classList.contains('open')||document.body.classList.contains('opening'))return;
 document.body.classList.add('opening');
 setTimeout(()=>{document.body.classList.remove('opening');
 document.getElementById('bench').inert=false;document.getElementById('intro').inert=true;document.body.classList.add('open');
 document.querySelector('#pans button').focus({preventScroll:true});window.dispatchEvent(new Event('builder:open'));},matchMedia('(prefers-reduced-motion: reduce)').matches?0:510);
}
document.querySelector('#start').onclick=openBench;document.querySelector('#lid').onclick=openBench;
document.querySelector('.brand').onclick=event=>{event.preventDefault();if(document.body.classList.contains('open')){document.body.classList.remove('open');document.querySelector('#bench').inert=true;document.querySelector('#intro').inert=false;document.querySelector('#start').focus()}};
for(const b of document.querySelectorAll('[data-zone]'))b.onclick=()=>{document.querySelector('#bench').dataset.zone=b.dataset.zone;for(const t of document.querySelectorAll('[data-zone]'))if(t.tagName==='BUTTON')t.setAttribute('aria-pressed',String(t===b))};
const helpDialog=document.querySelector('#helpDialog');document.querySelector('#help').onclick=()=>helpDialog.showModal();document.querySelector('#closeHelp').onclick=()=>helpDialog.close();
helpDialog.onclick=e=>{if(e.target===helpDialog)helpDialog.close()};
