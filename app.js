"use strict";
const interactive=document.documentElement.hasAttribute("data-live");
const $=id=>document.getElementById(id);
const groups=[
  ["Single phase",["channel","cavity","cylinder","porous"]],
  ["Multiphase",["phase","scdrop","drop","scsoil"]],
  ["Soil experiments",["soil","gravity"]],
  ["AMCE 2016",["finger","amce"]]
];
const names={amce:"Complex pore space",gravity:"Gravity and grains"};
const special=n=>["amce","finger"].includes(n);
let cases,key,meta,mask,frames=[],timer,request,live=false,following=false,index=0;
const slider=$("slider"), canvas=$("canvas"), movie=$("movie");
const bytes=s=>Uint8Array.from(atob(s),v=>v.charCodeAt(0));
const fmt=v=>Number(v.toPrecision(6)).toString();
const stops=[[249,230,183],[93,204,204],[10,121,186],[9,67,151]];
const solids=[[0,0,0],[68,79,89],[34,126,94],[175,86,39]];
const bedColors=[[246,244,231],[67,80,89],[36,124,193]];
const palette=Array.from({length:256},(_,n)=>{
  const z=n*3/255,i=Math.min(2,Math.floor(z));
  return stops[i].map((a,k)=>Math.round(a+(stops[i+1][k]-a)*(z-i)));
});
function stop(){
  clearInterval(timer);timer=null;following=false;$("play").textContent="▶ Play";
}
function play(){
  if(!frames.length)return;
  if(index===frames.length-1)show(0);
  $("play").textContent="Ⅱ Pause";
  timer=setInterval(()=>{
    if(index+1<frames.length) show(index+1);
    else if(request)return;
    else if($("loop").checked)show(0);
    else stop();
  },Math.max(36,6800/Math.max(2,frames.length)) / +$("speed").value);
}
function describeRun(){
  const p=meta.params;
  let description=cases[key].description;
  if(key==="amce"){
    const top=p.boundary==="Closed archive"?"The top is sealed.":
      p.speed===0?"The top has zero imposed velocity.":"Water enters from above at a fixed speed.";
    const gravity=p.gravity===0?"Gravity is off.":"Gravity acts on water alone.";
    description+=" "+top+" "+gravity;
  }
  if(key==="finger")description+=p.gravity?" Gravity acts on water alone.":" Gravity is off.";
  $("desc").textContent=description;
}
function changeMode(archive){
  movie.pause();stop();
  $("archive").classList.toggle("active",archive);
  $("calc").classList.toggle("active",!archive);
  for(const id of ["form","canvas","metrics","controls","details"])$(id).hidden=archive;
  $("history").hidden=movie.hidden=!archive;
  const jumps=$("jumps");
  jumps.hidden=archive||!special(key);
  jumps.replaceChildren("Jump to step ");
  for(const step of key==="finger"?[10000,10300]:[38,153,413]){
    const b=document.createElement("button");
    b.textContent=step;
    b.disabled=true;
    jumps.append(b);
  }
  if(archive){
    const finger=key==="finger";
    $("desc").textContent=finger?
      "Watch how narrow water paths advance ahead of the surrounding wetting front, bypassing neighboring pores.":
      "Compare how water spreads around grains and displaces gas in water-wet and water-repellent pore spaces.";
    $("field").textContent=finger?"Preferential flow":"Complex pore space";
    $("source").textContent="Presentation replay";
    $("slide").textContent="AMCE 2016 · Slide "+(finger?23:22);
    $("caption").textContent=finger?"The original 75-frame GIF shows a preferential path through irregular pores. The Python trial uses the recovered AMCE grains. GIF frames have no known conversion to lattice steps.":"The original movie shows historical two-phase simulations. The new Python reconstruction uses the recovered mask with estimated boundary settings.";
    $("legend").textContent="Original colors · Use the video controls to pause, scrub or change speed.";
    if(movie.getAttribute("src")!=="media/"+key+".webm")movie.src="media/"+key+".webm";
    movie.play().catch(()=>{});
  }else if(meta){
    describeRun();
    $("field").textContent=meta.unit;
    $("source").textContent=meta.status;
    legend();show(index);
  }
}
function legend(){
  if(key==="finger"){
    $("legend").innerHTML=["Other pore space","Grains","Connected water"].map(
      (label,i)=>'<i style="background:rgb('+bedColors[i]+');border:1px solid #0002"></i>'+label
    ).reverse().join("");
    return;
  }
  const wet=meta.unit==="Water fraction",mixed=meta.params.mixed?.startsWith("Alternating");
  $("legend").innerHTML=(wet?"Gas-rich":"0")+'<b style="background:linear-gradient(90deg,#f9e6b7,#5dcccc,#0a79ba,#094397)"></b>'+
    (wet?"Water-rich":fmt(meta.cap))+
    (mixed&&meta.params.affinity?'<i style="background:#227e5e"></i>Water-wet <i style="background:#af5627"></i>Repellent':
    mask.some(v=>v)?'<i style="background:#444f59"></i>Solid':'');
}
const cells=n=>n+" cell"+(n===1?"":"s");
function show(n){
  if(!frames.length)return;
  index=Math.max(0,Math.min(n,frames.length-1));slider.value=index;
  const f=frames[index],m=f.metrics,w=meta.width,h=meta.height;
  const z=special(key)&&$("zoom").checked;
  const inlet=z&&key==="finger";
  const x0=inlet?380:z?660:0,y0=inlet?0:z?Math.floor(h/2)-39:0;
  const width=z?282:w,height=inlet?64:z?80:h;
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  const ctx=canvas.getContext("2d"),img=ctx.createImageData(width,height),data=img.data;
  const pixels=f.bytes||(f.bytes=bytes(f.pixels));
  const mixed=meta.params.mixed?.startsWith("Alternating");
  for(let j=0,b=0;j<height;j++){
    for(let i=0,a=(j+y0)*w+x0;i<width;i++,a++){
      const rgb=key==="finger"?bedColors[mask[a]?1:pixels[a]?2:0]:mask[a]?solids[mixed?mask[a]:1]:palette[pixels[a]];
      data[b++]=rgb[0];data[b++]=rgb[1];data[b++]=rgb[2];data[b++]=255;
    }
  }
  ctx.putImageData(img,0,0);
  if(special(key))for(const b of $("jumps").children)b.disabled=!frames.some(item=>item.metrics.step===+b.textContent);
  $("stamp").textContent="Step "+m.step+" / "+meta.params.steps+" · "+w+" × "+h;
  const angle=meta.params.angle;
  const treatment=meta.params.wetting || cases[key].fields.angle?.labels?.[angle] ||
    (meta.params.affinity!=null?"Affinity "+meta.params.affinity:angle);
  if(treatment)$("stamp").textContent+=" · "+treatment;
  const residual=Math.max(...(m.mass_residual||m.mass_drift).map(Math.abs));
  const speed=["Peak speed",m.max_speed?.toPrecision(3)];
  let pairs=[speed,["Peak Mach",m.peak_mach?.toFixed(3)]];
  if(m.penetration!==undefined)pairs=[["Connected depth",m.penetration==null?"—":cells(m.penetration)],["Lower wet area",(100*m.lower_water_area).toFixed(2)+"%"]];
  else if(m.depth!==undefined)pairs=[["Connected depth",cells(m.depth)],m.saturation!=null?[key==="finger"?"Connected pore area":"Saturation",(100*m.saturation).toFixed(1)+"%"]:["Front spread",m.spread.toFixed(2)]];
  else if(key==="drop")pairs=[["Apparent angle",m.angle_deg==null?"No fit":m.angle_deg.toFixed(1)+"°"],speed];
  else if(m.relative_l2!=null)pairs=[["Profile error",m.relative_l2.toExponential(2)],speed];
  else if(m.rho_min!=null)pairs=[["Min density",m.rho_min.toPrecision(3)],["Max density",m.rho_max.toPrecision(3)]];
  pairs.push(["Mass residual",residual.toExponential(1)]);
  $("metrics").innerHTML=pairs.map(([a,b])=>'<div><small>'+a+'</small><strong>'+b+'</strong></div>').join("");
  $("scaleNote").hidden=!m.display_saturated;
  const {solid,...settings}=meta;
  $("info").textContent=JSON.stringify({settings,metrics:m},null,2);
}
function params(){
  return Object.fromEntries(Object.entries(cases[key].fields).filter(([k])=>
    k!=="affinity" || !$("param-affinity").parentElement.hidden
  ).map(([k,f])=>{
    const e=$("param-"+k);
    return [k,f.choices?e.value:e.valueAsNumber];
  }));
}
function dependencies(){
  if($("param-angle") && $("param-affinity")){
    const preset=$("param-angle").value!=="Custom affinity";
    const affinity=$("param-affinity");
    affinity.disabled=preset;
    affinity.parentElement.hidden=preset;
    if(key==="soil"){
      const mixed=$("param-mixed");
      if(preset && !mixed.dataset.custom) mixed.dataset.custom=mixed.value;
      if(preset) mixed.value="Uniform";
      else if(mixed.dataset.custom){ mixed.value=mixed.dataset.custom;delete mixed.dataset.custom; }
      mixed.disabled=preset;
    }
  }
  if(key==="amce")$("param-speed").disabled=$("param-boundary").value==="Closed archive";
  if(key==="gravity")$("param-seed").disabled=$("param-bed").value!=="random";
}
function dirty(){
  dependencies();
  if(meta&&!request)$("message").textContent=JSON.stringify(params())!==JSON.stringify(meta.params)?"Settings changed. Run the simulation to update the displayed fields.":"";
}
function busy(enabled){
  $("archive").disabled=$("run").disabled=$("reset").disabled=enabled;
  $("cancel").hidden=$("progress").hidden=!enabled||!live;
  for(const el of $("fields").querySelectorAll("input,select"))el.disabled=enabled||!interactive;
  if(!enabled && interactive)dependencies();
}
function fields(){
  $("fields").replaceChildren();
  for(const [k,f] of Object.entries(cases[key].fields)){
    const wrap=document.createElement("label");wrap.textContent=f.label;
    const e=document.createElement(f.choices?"select":"input");e.id="param-"+k;
    if(f.choices)for(const opt of f.choices)e.add(new Option(f.labels?.[opt] ?? opt,opt));
    else Object.assign(e,{type:"number",min:f.min,max:f.max,step:f.integer?1:"any",required:true});
    e.value=f.value;wrap.append(e);
    if(interactive&&!f.choices){
      const note=document.createElement("small");
      note.textContent="Range "+f.min+" – "+(k==="gravity"&&key==="amce"?"0.15/522":f.max);
      wrap.append(note);
    }
    $("fields").append(wrap);
  }
  dependencies();
  if(!interactive){
    for(const el of $("fields").querySelectorAll("input,select"))el.disabled=true;
  }
  const angles="Targets use the water-side contact angle on a flat wall. Smaller angles favor spreading.";
  const notes={
    drop:angles+" Compare the measured droplet angle with the target.",
    soil:angles+" Choose Custom affinity to alternate water-wet and repellent grains.",
    gravity:angles+" The treatment applies to grains and both end walls. Baseline uses zero affinity.",
    finger:angles+" Re uses 10 cells. Acceleration is in lattice units. The default run reaches the bottom at the 10,300-step sample. Elevated Mach limits quantitative interpretation.",
    amce:angles+" Compare trapped gas at equal lattice steps.",
    scsoil:"Relative wetting varies the virtual wall density by ±5%. Contact angles have not been calibrated for this model."
  };
  const hint=$("hint");
  hint.textContent=notes[key] || (["phase","scdrop"].includes(key)?
    "This periodic domain has no solid surface for a contact angle. ":
    "This single-phase example has no water–gas interface for a contact angle. ");
  if(!interactive){
    const msg=document.createElement("p");
    msg.textContent="Saved run · Settings are fixed during playback.";
    hint.prepend(msg);
  }
  if(!notes[key]){
    const link=document.createElement("a");
    link.href="#drop";link.textContent="Explore surface wettability";
    hint.append(link);
  }
}
function discard(){
  stop();request?.abort();request=null;
}
// Pages serves .gz as a file. Some hosts also apply Content-Encoding.
// Inspect the delivered bytes to avoid decoding an already inflated response.
async function previewStream(response){
  if(interactive)return response.body;
  const data=await response.blob();
  const magic=new Uint8Array(await data.slice(0,2).arrayBuffer());
  if(magic[0]!==31||magic[1]!==139)return data.stream();
  if(!window.DecompressionStream)throw Error("Use a modern browser with gzip support.");
  return data.stream().pipeThrough(new DecompressionStream("gzip"));
}
async function load(run){
  if(run&&!interactive)return;
  discard();live=run;
  const token=request=new AbortController();
  busy(true);$("progress").value=0;
  $("message").textContent="";
  $("source").textContent=run?"Starting Python…":"Loading preview…";
  following=run;
  let complete=false;
  try{
    const options=run?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:key,params:params()})}:{};
    const source=interactive?(run?"/run":"/preview/"+key):"previews/"+key+".gz";
    const response=await fetch(source,{...options,signal:token.signal});
    if(!response.ok)throw Error((await response.text()).slice(0,180));
    const reader=(await previewStream(response)).pipeThrough(new TextDecoderStream()).getReader();
    let pending="";
    while(true){
      const {value,done}=await reader.read();
      if(request!==token)return;
      if(done)break;
      pending+=value;
      const lines=pending.split("\n");pending=lines.pop();
      for(const l of lines){
        const item=JSON.parse(l);
        if(item.error)throw Error(item.error);
        if(item.done){complete=true;continue;}
        if(item.solid){
          meta=item;describeRun();mask=bytes(meta.solid);frames=[];index=0;
          meta.status=run?"Python · running":"Saved preview";
          $("source").textContent=meta.status;$("field").textContent=meta.unit;legend();
        }else{
          frames.push(item);slider.max=frames.length-1;
          $("progress").value=item.metrics.step/meta.params.steps;
          if(following||frames.length===1)show(frames.length-1);
        }
      }
    }
    if(!complete)throw Error("Incomplete stream");
    meta.status=run?"Python · complete":"Saved preview";
    $("source").textContent=meta.status;
    const replay=run && following && $("autoplay").checked;
    show(replay?0:run?index:frames.length-1);
    if(replay)play();
  }catch(err){
    if(request!==token)return;
    $("source").textContent="Stopped";
    if(meta){meta.status="Partial or previous run";show(index)}
    $("message").textContent=err.message+" · Check the displayed run settings below.";
  }finally{
    if(request===token){request=null;busy(false);following=false;}
  }
}
function choose(name){
  if(!Object.hasOwn(cases,name))return;
  discard();key=name;meta=null;frames=[];movie.pause();changeMode(false);
  history.replaceState(null,"","#"+name);
  const c=cases[name];
  $("nav").querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.key===key));
  $("crumb").textContent=groups.find(g=>g[1].includes(key))[0]+" / "+String(Object.keys(cases).indexOf(key)+1).padStart(2,"0");
  $("title").textContent=c.title;$("desc").textContent=c.description;
  $("tabs").hidden=!special(key);$("zoomlabel").hidden=!special(key);$("zoom").checked=false;
  $("details").open=false;canvas.width=1;$("metrics").replaceChildren();$("info").textContent="";
  fields();load(false);
  if(innerWidth<=860){const active=document.querySelector("nav .active");$("nav").scrollTop=active.offsetTop-$("nav").offsetTop-60;}
}
$("jumps").onclick=e=>{
  if(e.target.tagName!=="BUTTON")return;
  stop();show(frames.findIndex(f=>f.metrics.step===+e.target.textContent));
};
$("form").onsubmit=e=>{
  e.preventDefault();
  if(interactive)load(true);
  else if(frames.length){stop();show(0);play();}
};
$("fields").oninput=dirty;
$("reset").onclick=()=>{fields();load(false)};
$("cancel").onclick=()=>{
  discard();busy(false);
  $("source").textContent="Stopped";
  if(meta)meta.status="Stopped · partial or previous run";
  $("message").textContent="Calculation stopped. You can replay the frames received.";
  show(index);
};
$("slider").oninput=()=>{stop();show(+slider.value)};
$("play").onclick=()=>timer?stop():play();
$("speed").onchange=()=>{if(timer){stop();play()}};
$("back").onclick=()=>{stop();show(index-1)};
$("next").onclick=()=>{stop();show(index+1)};
$("zoom").onchange=()=>show(index);
$("calc").onclick=()=>changeMode(false);
$("archive").onclick=()=>changeMode(true);
$("download").onclick=()=>{
  if(!meta)return;
  const {solid,...settings}=meta;
  const url=URL.createObjectURL(new Blob([JSON.stringify({settings,records:frames.map(f=>f.metrics)},null,2)],{type:"application/json"}));
  const a=document.createElement("a");a.download=key+"-metrics.json";a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
};
async function init(){
  const catalog=await fetch(interactive?"/cases":"cases.json");
  if(!catalog.ok)throw Error("Could not load the example catalog.");
  cases=await catalog.json();
  $("health").textContent=interactive?"Python connected":"Saved simulations";
  $("autoplay").parentElement.hidden=!interactive;
  $("run").textContent=interactive?"Run simulation":"Replay simulation";
  let i=0;
  for(const [label,keys] of groups){
    const h=document.createElement("h3");h.textContent=label;$("nav").append(h);
    for(const k of keys){
      const b=document.createElement("button");b.dataset.key=k;
      b.innerHTML="<span>"+String(++i).padStart(2,"0")+"</span>"+(names[k]||cases[k].title);
      b.onclick=()=>choose(k);$("nav").append(b);
    }
  }
  const id=location.hash.slice(1);choose(Object.hasOwn(cases,id)?id:"finger");
}
window.addEventListener("hashchange",()=>{if(cases)choose(location.hash.slice(1))});
init().catch(e=>{$("health").textContent="Disconnected";$("message").textContent=e.message});

// Keep the simulation in view when opening a group from the guide.
$("guide").addEventListener("click", event=>{
  const link=event.target.closest("a");
  if(!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
  $("guide").open=false;
});
