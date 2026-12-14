"use strict";
const format = new Intl.NumberFormat("pt-BR", {style:"currency",currency:"BRL"});
const reais = cents => format.format(cents / 100);
const normalize = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ç/g,"c").replace(/[^\da-z]+/g," ").trim();
const byId = new Map(CARDAPIO.map(p => [p.id,p]));
const groups = [
  [1,"Pizzas","pizza"],[38,"Pizzas Doces","sweet"],[36,"Calzones","calzone"],
  [11,"Lanches","burger"],[12,"Petiscos","fries"],[13,"Pratos","dish"],[14,"Bebidas","drink"]
];
const subgroups = {
  13:[[0,"Todos"],[20,"Saladas"],[21,"Massas"],[23,"Executivos"],[30,"Prato"],[31,"Peixes"]],
  14:[[0,"Todas"],[34,"Não-Alcoólicas"],[33,"Alcoólicas"]]
};
const labelSize = s => ({GRANDE:"Grande",BABY:"Baby","MÉDIA":"Média","MÉDIO":"Médio","CAÇULINHA":"Caçulinha",default:""}[s] ?? s.replace(/(\d)(ML|L)/,"$1 $2").replace("ML","ml"));
const records=CARDAPIO.map(p=>{
  const parent=groups.find(g=>g[0]===p.group)[1];
  const child=subgroups[p.group]?.find(g=>g[0]===p.category)?.[1]||"";
  return {p, name:normalize(p.name), text:normalize([p.name,p.description,parent,child].join(" "))};
});
function cartTotal(cart){return cart.reduce((v,item)=>v+item.quantity*item.amount,0);}
function lineDetails(item){
  const p=byId.get(item.id);
  const name=item.other?`½ ${p.name} + ½ ${byId.get(item.other).name}`:p.name;
  const details=[labelSize(p.sizes[item.size][0]),p.dough?.[item.dough],...item.extras.map(i=>"+ "+p.extras[i][0])].filter(Boolean).join(" · ");
  return {name,details,total:reais(item.amount*item.quantity)};
}
function getMessage(cart,notes){
  const lines=cart.map(item=>{
    const {name,details,total}=lineDetails(item);
    return `${item.quantity}× ${name} (${details}) — ${total}${item.obs?"\nObs. "+item.obs:""}`;
  });
  return ["Olá, Dardanella! Gostaria de confirmar este pedido:",...lines,notes.trim(),`Subtotal: ${reais(cartTotal(cart))}`,"Podem confirmar a disponibilidade, o valor final e o prazo?"].filter(Boolean).join("\n\n");
}

function itemPrice(product, size, other, extras) {
  const [name,price] = product.sizes[size];
  if (product.consult) return null;
  if (other) {
    const second = byId.get(other);
    if (!product.mix || !second?.mix || second===product) throw Error("Combinação inválida");
    const secondPrice = second.sizes.find(s=>s[0]===name)[1];
    return Math.round((price+secondPrice)/2);
  }
  return extras.reduce((total,i)=>total+product.extras[i][size+1],price);
}

function searchMenu(search,active,branch){
  const words=search.split(" ");
  return search ? records.filter(r=>words.every(w=>r.text.includes(w))).sort((a,b)=>Number(b.name.includes(search))-Number(a.name.includes(search))).map(r=>r.p)
    : CARDAPIO.filter(p=>p.group===active&&(!branch||branch===p.category));
}
