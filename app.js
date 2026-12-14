"use strict";
const $ = (selector, root=document) => root.querySelector(selector);
const $$ = (selector, root=document) => Array.from(root.querySelectorAll(selector));
const escapeHTML = text => String(text).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
const header=$("#header"), toggle=$("#toggle"), nav=$("#nav");
function openMenu(open){
  header.classList.toggle("expanded",open);
  toggle.setAttribute("aria-expanded",String(open));
  toggle.setAttribute("aria-label",open?"Fechar menu":"Abrir menu");
  toggle.innerHTML=icon(open?"close":"bars");
}
toggle.onclick=()=>openMenu(!header.classList.contains("expanded"));
document.addEventListener("click",e=>{
  if(header.classList.contains("expanded")&&!e.composedPath().includes(toggle)) openMenu(false);
});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&header.classList.contains("expanded")) {openMenu(false);toggle.focus();}
});
const links=$$("a",nav);
function setLocation(){
  header.classList.toggle("scrolled",scrollY>45);
  const bottom=scrollY+innerHeight>=document.documentElement.scrollHeight-3;
  let current=bottom ? links.at(-1) : links.filter(l=>$(l.hash).getBoundingClientRect().top<=innerHeight*.33).at(-1);
  for(const link of links) {
    if(link===current) link.setAttribute("aria-current","location");
    else link.removeAttribute("aria-current");
  }
}
window.addEventListener("scroll",setLocation,{passive:true});
window.addEventListener("resize",()=>{if(innerWidth>800)openMenu(false);setLocation();});
const query=$("#query"), grid=$("#grid"), more=$("#more"), cats=$("#categories"), sub=$("#subgroups");
let active=1, branch=0, shown=8;
cats.innerHTML=groups.map(([id,label,sym])=>`<button class="category" data-group="${id}">${icon(sym)}${label}</button>`).join("");
function photo(p, eager=false){
  return `<span class="image${p.group===14?" bottle":""}${p.noImage?" no-image":""}"><img ${eager?"":'loading="lazy"'} src="assets/${p.noImage?"logo.png":"menu/"+p.id+".webp"}" alt=""></span>`;
}
function card(p){
  const min=Math.min(...p.sizes.map(s=>s[1]));
  return `<button class="product" data-product="${p.id}" aria-haspopup="dialog">
    ${photo(p)}
    <span class="product-body">
      <strong class="product-name">${escapeHTML(p.name)}</strong>
      <span class="desc">${escapeHTML(p.description)}</span>
      <span class="product-footer">
        <span class="price">${p.sizes.length>1?"<small>A partir de</small>":""}${p.consult?"Sob consulta":reais(min)}</span>
        <span class="add">${icon(p.consult?"phone":"plus")}</span>
      </span>
    </span></button>`;
}
function renderMenu(extend=false){
  const search=normalize(query.value);
  if(!extend)shown=8;
  const list=searchMenu(search,active,branch);
  for (const el of $$(".category")) el.setAttribute("aria-pressed",String(!search && +el.dataset.group===active));
  sub.hidden=!!search || !subgroups[active];
  if(!sub.hidden && sub.dataset.group!==String(active)){
    sub.dataset.group=String(active);
    sub.innerHTML=subgroups[active].map(([id,label])=>`<button data-filter="${id}">${label}</button>`).join("");
  }
  for(const el of $$("button",sub)) el.setAttribute("aria-pressed",String(+el.dataset.filter===branch));
  $("#results").textContent=`${list.length} resultado(s). Exibindo ${Math.min(shown,list.length)}.`;
  if(!list.length){
    grid.innerHTML=`<div class="empty"><h3>Nenhum item encontrado</h3><p>Tente outro nome ou ingrediente.</p><button class="btn red" data-reset>Limpar busca</button></div>`;
  }else if(extend){
    const start=grid.children.length;
    grid.insertAdjacentHTML("beforeend",list.slice(start,shown).map(card).join(""));
    grid.children[start]?.focus({preventScroll:true});
  }else grid.innerHTML=list.slice(0,shown).map(card).join("");
  more.hidden=shown>=list.length;
  more.innerHTML=icon("plus")+(search||branch?"Ver mais itens":"Ver mais "+groups.find(g=>g[0]===active)[1].toLowerCase());
}
more.onclick=()=>{shown+=12;renderMenu(true);};
query.oninput=()=>renderMenu();
cats.onclick=e=>{
  const el=e.target.closest("[data-group]");
  if(!el)return;
  active=+el.dataset.group;branch=0;query.value="";renderMenu();
  cats.scrollTo({left:el.offsetLeft-cats.offsetLeft-(cats.clientWidth-el.offsetWidth)/2,behavior:"smooth"});
};
sub.onclick=e=>{if(e.target.hasAttribute("data-filter")){branch=+e.target.dataset.filter;renderMenu();}};
grid.onclick=e=>{
  if(e.target.closest("[data-reset]")){query.value="";renderMenu();query.focus();return;}
  const el=e.target.closest("[data-product]");
  if(el)showItem(byId.get(+el.dataset.product));
};
renderMenu();
setLocation();

const modal=$("#modal"), contents=$("#contents"), basket=$("#basket");
let cart=[], notes="";
function showDialog(html){
  contents.innerHTML=html;
  if(!modal.open)modal.showModal();
  $("#close-modal").focus({preventScroll:true});
}
$("#close-modal").onclick=()=>modal.close();
modal.onclick=e=>{if(e.target===modal)modal.close();};
function counter(num, index=""){
  return `<div class="step" data-index="${index}">
   <button type="button" data-change="-1" aria-label="Diminuir quantidade" ${num<=1?"disabled":""}>${icon("minus")}</button>
   <span aria-live="polite">${num}</span>
   <button type="button" data-change="1" aria-label="Aumentar quantidade" ${num>=99?"disabled":""}>${icon("plus")}</button></div>`;
}
function option(field,index,title,price,selected){
  return `<label class="option"><input type="radio" name="${field}" value="${index}" ${selected?"checked":""}>${escapeHTML(title)}${price?`<b>${reais(price)}</b>`:""}</label>`;
}
function showItem(p, edit=-1){
  const previous=cart[edit];
  let quantity=previous?.quantity || 1;
  const sizes=p.sizes.map(([name,price],i)=>option("size",i,labelSize(name),price,i===(previous?.size??0))).join("");
  const description=`<h2 id="modal-title">${escapeHTML(p.name)}</h2><p>${escapeHTML(p.description)}</p>`;
  if(p.consult){
    showDialog(`<div class="scroll">${photo(p,true)}<div class="form-body">${description}</div></div>
      <div class="bottom checkout"><button class="btn border" type="button" id="back-to-menu">Voltar ao cardápio</button></div>`);
    $("#back-to-menu").onclick=()=>modal.close();
    return;
  }
  const mixes=p.mix ? CARDAPIO.filter(x=>x.mix && x.id!==p.id && p.sizes.every(([n])=>x.sizes.some(s=>s[0]===n))).sort((a,b)=>a.name.localeCompare(b.name,"pt-BR")):[];
  showDialog(`<form>
    <div class="scroll">
      ${photo(p,true)}
      <div class="form-body">
        ${description}
        ${p.confirm?'<p class="confirm-info">Confirme os ingredientes com a pizzaria ao fazer o pedido.</p>':""}
        ${p.info?.length?`<details><summary>Informações do produto</summary>${p.info.map(t=>`<p>${escapeHTML(t)}</p>`).join("")}</details>`:""}
        <fieldset><legend>${p.sizes.length>1?"Escolha o tamanho":"Tamanho"}</legend><div class="choices">${sizes}</div></fieldset>
        ${mixes.length?`<label class="field">Segundo sabor<select name="second"><option value="0">Um sabor só</option>${mixes.map(m=>`<option value="${m.id}" ${m.id===previous?.other?"selected":""}>${escapeHTML(m.name)}</option>`).join("")}</select></label>
          <p id="mix-price" hidden></p>`:""}
        ${p.dough?`<fieldset><legend>Escolha a massa</legend><div class="choices">${p.dough.map((d,i)=>option("dough",i,d,0,i===(previous?.dough??0))).join("")}</div></fieldset>`:""}
        ${p.extras?`<fieldset><legend>Adicionais</legend>${p.extras.map(([name],i)=>`<label class="extra"><input type="checkbox" name="extra" value="${i}" ${previous?.extras.includes(i)?"checked":""}>${escapeHTML(name)}<span></span></label>`).join("")}</fieldset>`:""}
        <label class="field">Observações<textarea maxlength="240" name="obs" placeholder="Algum detalhe para a cozinha?">${escapeHTML(previous?.obs||"")}</textarea></label>
      </div>
    </div>
    <div class="bottom">${counter(quantity)}<button type="submit" class="btn red"><span>${previous?"Atualizar":"Adicionar"}</span><b aria-live="polite" id="item-total"></b></button></div>
  </form>`);
  const form=$("form",modal);
  function recalc(){
    const fields=new FormData(form);
    const size=Number(fields.get("size"));

    const other=Number(fields.get("second"));
    const extras=fields.getAll("extra").map(Number);
    const dough=Number(fields.get("dough"));
    const amount=itemPrice(p,size,other,extras);
    if(p.mix){
      const hint=$("#mix-price");
      if(hint)hint.hidden=!other;
      if(other){
        const second=byId.get(other);
        hint.textContent=`${second.description} A pizza meio a meio custa ${reais(amount)}, a média dos dois sabores.`;
      }
    }
    $$(".extra span",form).forEach((span,i)=>{
      const cost=p.extras[i][size+1];
      span.textContent="+ "+reais(cost);
    });
    $("#item-total").textContent=reais(amount*quantity);
    return {id:p.id,quantity,size,other,dough,extras,obs:fields.get("obs").trim(),amount};
  }
  form.onchange=recalc;
  form.onclick=e=>{
    const button=e.target.closest("[data-change]");
    if(!button)return;
    quantity=Math.min(99,Math.max(1,quantity+Number(button.dataset.change)));
    $(".step",form).outerHTML=counter(quantity);
    recalc();
  };
  form.onsubmit=e=>{
    e.preventDefault();
    const item=recalc();
    if(previous)cart[edit]=item;
    else cart.push(item);
    updateCart();
    $("#announce").textContent=previous?"Item atualizado.":p.name+" adicionado à sacola.";
    if(previous)showCart();
    else modal.close();
  };
  recalc();
}

function updateCart(){
  basket.hidden=!cart.length;
  const count=cart.reduce((n,i)=>n+i.quantity,0);
  basket.innerHTML=`${icon("bag")} Ver sacola (${count}) <b>${reais(cartTotal(cart))}</b>`;
  if(!cart.length)notes="";
}
function showCart(){
  const offset=$(".cart-scroll")?.scrollTop||0;
  showDialog(`<div class="scroll cart-scroll"><div class="form-body">
    <h2 id="modal-title">Sua sacola</h2>
    ${cart.map((item,index)=>{
      const {name,details,total}=lineDetails(item);
      return `<div class="line">
        <div class="row"><b>${escapeHTML(name)}</b><b>${total}</b></div>
        <p>${escapeHTML(details)}${item.obs?"<br>"+escapeHTML(item.obs):""}</p>
        <div class="row">${counter(item.quantity,index)}
          <button class="link" data-edit="${index}">Editar</button>
          <button class="link" data-remove="${index}">Remover</button>
        </div>
      </div>`;
    }).join("")}
    <label class="field">Observações do pedido<textarea id="notes" maxlength="360" placeholder="Exemplo de observação para a simulação">${escapeHTML(notes)}</textarea></label>
    <div class="row total">Subtotal <span>${reais(cartTotal(cart))}</span></div>
    <p>Simule a mensagem do WhatsApp. Nenhum dado será enviado à pizzaria. Evite inserir informações pessoais.</p>
    <button class="link" id="continue">Adicionar mais itens</button>
  </div></div>
  <div class="bottom checkout"><button type="button" class="btn green" id="checkout">${icon("whatsapp")}Simular mensagem</button></div>`);
  $(".cart-scroll").scrollTop=offset;
  $("#notes").oninput=e=>{
    notes=e.target.value;

  };
  $("#checkout").onclick=()=>{
    showDialog(`<div class="scroll"><div class="form-body">
      <h2 id="modal-title">Prévia da mensagem</h2>
      <p>Esta é uma demonstração. Nenhum pedido foi enviado.</p>
      <div class="preview-text">${escapeHTML(getMessage(cart,notes))}</div>
      </div></div><div class="bottom checkout"><button type="button" class="btn red" id="back-to-cart">Voltar à sacola</button></div>`);
    $("#back-to-cart").onclick=showCart;
  };
  $("#continue").onclick=()=>{modal.close();$("#cardapio").scrollIntoView();};
  $(".cart-scroll").onclick=e=>{
    const btn=e.target.closest("button");
    if(!btn||btn.id==="continue")return;
    const {change,edit,remove}=btn.dataset;
    if(edit!==undefined)return showItem(byId.get(cart[edit].id),Number(edit));
    if(remove!==undefined)cart.splice(Number(remove),1);
    if(change){
      const item=cart[btn.closest(".step").dataset.index];
      item.quantity=Math.min(99,Math.max(1,item.quantity+Number(change)));
    }
    updateCart();
    if(cart.length)showCart();
    else modal.close();
  };
}
basket.onclick=showCart;

