(function(){
  "use strict";
  var menuButton=document.querySelector(".menu-btn");
  var nav=document.querySelector(".nav");
  var currentPath=window.location.pathname||"/";
  if(currentPath.length>1&&currentPath.endsWith("/"))currentPath=currentPath.slice(0,-1);
  if(currentPath==="/index.html")currentPath="/";
  document.querySelectorAll(".nav a, .mobile-link").forEach(function(link){
    try{
      var targetPath=new URL(link.getAttribute("href"),window.location.origin).pathname||"/";
      if(targetPath.length>1&&targetPath.endsWith("/"))targetPath=targetPath.slice(0,-1);
      if(targetPath==="/index.html")targetPath="/";
      if(targetPath===currentPath)link.setAttribute("aria-current","page");
      else if(link.getAttribute("aria-current")==="page")link.removeAttribute("aria-current");
    }catch(error){}
  });
  if(menuButton&&nav){
    menuButton.addEventListener("click",function(){
      var open=nav.classList.toggle("is-open");
      menuButton.setAttribute("aria-expanded",open?"true":"false");
      menuButton.setAttribute("aria-label",open?"Close navigation menu":"Open navigation menu");
      menuButton.textContent=open?"Close menu":"Menu";
    });
    nav.querySelectorAll("a").forEach(function(link){
      link.addEventListener("click",function(){
        nav.classList.remove("is-open");
        menuButton.setAttribute("aria-expanded","false");
        menuButton.setAttribute("aria-label","Open navigation menu");
        menuButton.textContent="Menu";
      });
    });
    document.addEventListener("keydown",function(event){
      if(event.key==="Escape"&&nav.classList.contains("is-open")){
        nav.classList.remove("is-open");
        menuButton.setAttribute("aria-expanded","false");
        menuButton.setAttribute("aria-label","Open navigation menu");
        menuButton.textContent="Menu";
        menuButton.focus();
      }
    });
    document.addEventListener("click",function(event){
      if(nav.classList.contains("is-open")&&!nav.contains(event.target)&&!menuButton.contains(event.target)){
        nav.classList.remove("is-open");
        menuButton.setAttribute("aria-expanded","false");
        menuButton.setAttribute("aria-label","Open navigation menu");
        menuButton.textContent="Menu";
      }
    });
    window.addEventListener("resize",function(){
      if(window.innerWidth>1100&&nav.classList.contains("is-open")){
        nav.classList.remove("is-open");
        menuButton.setAttribute("aria-expanded","false");
        menuButton.setAttribute("aria-label","Open navigation menu");
        menuButton.textContent="Menu";
      }
    });
  }
  var contactForm=document.querySelector('form[name="contact"][data-server]');
  if(contactForm){
    contactForm.addEventListener("submit",async function(event){
      event.preventDefault();
      if(!contactForm.reportValidity())return;
      var button=contactForm.querySelector('button[type="submit"]');
      var status=document.getElementById("contact-status");
      var data=new FormData(contactForm);
      var payload={
        name:data.get("name")||"",
        email:data.get("email")||"",
        phone:data.get("phone")||"",
        topic:data.get("topic")||"General enquiry",
        message:data.get("message")||"",
        website:data.get("website")||""
      };
      if(button){button.disabled=true;button.textContent="Submitting…";}
      if(status){status.textContent="Submitting your enquiry…";status.className="form-status info";}
      try{
        var response=await fetch("/api/contact",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify(payload),credentials:"same-origin"});
        var result=await response.json();
        if(!response.ok)throw new Error(result.error||"Unable to submit your enquiry.");
        contactForm.reset();
        if(status){status.textContent=result.message||"Thank you. Your enquiry has been received.";status.className="form-status success";}
      }catch(error){
        if(status){status.textContent=error.message||"Something went wrong. Please try again.";status.className="form-status error";}
      }finally{
        if(button){button.disabled=false;button.textContent="Submit enquiry";}
      }
    });
  }
  document.querySelectorAll("[data-year]").forEach(function(node){
    node.textContent=String(new Date().getFullYear());
  });
})();


(function(){
"use strict";
var nav=document.querySelector(".nav");
if(nav&&!nav.querySelector('a[href="manifesto.html"]')){var a=document.createElement("a");a.href="manifesto.html";a.textContent="Manifesto";var press=nav.querySelector('a[href="press.html"]');nav.insertBefore(a,press||null);}
var photos=[
["babatunde-ogunlade-portrait-white-attire-seated.jpg","Hon. Babatunde Ogunlade"],
["babatunde-ogunlade-addressing-supporters-microphone.jpg","Addressing supporters"],
["babatunde-ogunlade-addressing-supporters-with-delegation.jpg","Community engagement"],
["babatunde-ogunlade-campaign-rally-with-supporters.jpg","Campaign gathering"],
["babatunde-ogunlade-community-group-photo.jpg","Community group"],
["babatunde-ogunlade-seated-with-community-members.jpg","Meeting with community members"],
["babatunde-ogunlade-ibarapa-east-apc-secretariat-event.jpg","Ibarapa East event"],
["babatunde-ogunlade-seated-with-party-members.jpg","Engagement with party members"],
["babatunde-ogunlade-campaign-walk-with-broom.jpg","Campaign walk"],
["babatunde-ogunlade-portrait-traditional-red-attire.jpg","Traditional portrait"]
];
var gallery=document.getElementById("gallery");
if(gallery){gallery.innerHTML=photos.map(function(p){return '<figure class="card"><img src="/'+p[0]+'" alt="'+p[1]+'" loading="lazy"><figcaption>'+p[1]+'</figcaption></figure>';}).join("");}
var newsList=document.getElementById("news-list");
if(newsList){
 var search=document.getElementById("news-search"),filter=document.getElementById("news-filter"),count=document.getElementById("news-count"),results=document.getElementById("news-results"),allArticles=[];
 function el(tag,cls,value){var n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=value;return n;}
 function normalize(x){if(!x||!x.slug)return null;var iso=x.iso||x.published_at||"";if(!/^\d{4}-\d{2}-\d{2}/.test(iso)){var d=Date.parse(x.date||"");iso=isNaN(d)?"":new Date(d).toISOString().slice(0,10);}return Object.assign({},x,{iso:iso,type:x.type==="Press Release"||x.category==="Press Releases"?"Press Release":"News Report",summary:x.summary||x.excerpt||""});}
 function merge(cms,legacy){var map=new Map();(legacy||[]).forEach(function(x){var n=normalize(x);if(n)map.set(n.slug,n);});(cms||[]).forEach(function(x){var n=normalize(x);if(n)map.set(n.slug,Object.assign({},map.get(n.slug)||{},n));});return Array.from(map.values()).sort(function(a,b){return (b.iso||"").localeCompare(a.iso||"");});}
 function render(){var term=(search&&search.value||"").trim().toLowerCase(),kind=filter?filter.value:"all";var visible=allArticles.filter(function(x){return (kind==="all"||x.type===kind)&&(!term||[x.title,x.summary,x.type,x.source,x.body].join(" ").toLowerCase().includes(term));});newsList.textContent="";if(count)count.textContent=String(visible.length);if(results)results.textContent=visible.length+" "+(visible.length===1?"story":"stories")+" found";if(!visible.length){newsList.appendChild(el("p","empty","No stories match your search. Try another keyword or select All updates."));return;}visible.forEach(function(x){var card=el("article","news-card");card.id="story-"+x.slug;var top=el("div","news-card-top");top.appendChild(el("span","news-type "+(x.type==="News Report"?"news-type-report":"news-type-release"),x.type==="News Report"?"News report":"Press release"));top.appendChild(el("time","news-date",x.date||""));card.appendChild(top);card.appendChild(el("h3","news-title",x.title));card.appendChild(el("p","news-summary",x.summary));var a=el("a","news-read-more","Read full "+(x.type==="News Report"?"report":"release"));a.href="/news/"+encodeURIComponent(x.slug)+".html";a.setAttribute("aria-label","Read "+x.title);card.appendChild(a);newsList.appendChild(card);});}
 if(search)search.addEventListener("input",render);if(filter)filter.addEventListener("change",render);
 Promise.all([fetch("/api/public/articles",{headers:{"Accept":"application/json"}}).then(function(r){return r.ok?r.json():{items:[]};}).catch(function(){return {items:[]};}),fetch("/news/articles.json",{headers:{"Accept":"application/json"}}).then(function(r){if(!r.ok)throw new Error("archive unavailable");return r.json();})]).then(function(d){allArticles=merge(d[0]&&d[0].items||[],d[1]);render();}).catch(function(){newsList.textContent="";newsList.appendChild(el("p","empty","The newsroom is temporarily unavailable. Please try again later."));if(results)results.textContent="News archive unavailable";});
}
var hero=document.querySelector(".page-hero .wrap");
if(hero&&!document.querySelector(".page-hero img")){var path=location.pathname;var chosen=path.indexOf("press")>=0?photos[2][0]:path.indexOf("priorities")>=0?photos[5][0]:path.indexOf("about")>=0?photos[0][0]:null;if(chosen){var img=document.createElement("img");img.src="/"+chosen;img.alt="BABS community engagement";img.loading="lazy";img.style.cssText="display:block;width:100%;max-height:330px;object-fit:cover;border-radius:14px;margin-top:24px";hero.appendChild(img);}}
})();


(function(){
"use strict";
function node(tag,cls,value){var n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=value;return n;}
function paragraphs(target,value){(Array.isArray(value)?value:[value]).filter(Boolean).forEach(function(line){target.appendChild(node("p","",line));});}
fetch("/api/public/navigation",{credentials:"same-origin",cache:"no-store"}).then(function(r){return r.ok?r.json():null;}).then(function(d){
 var items=d&&d.items||[];if(!items.length)return;
 document.querySelectorAll(".nav").forEach(function(nav){nav.replaceChildren();items.forEach(function(item){
  var a=node("a","",item.label);a.href=item.url;if(item.target==="_blank"){a.target="_blank";a.rel="noopener noreferrer";}
  var path=new URL(a.href,location.origin).pathname;if(path===location.pathname||((path==="/index.html"||path==="/")&&(location.pathname==="/"||location.pathname==="/index.html")))a.setAttribute("aria-current","page");
  nav.appendChild(a);
 });});
}).catch(function(){});
if(location.pathname.endsWith("/about.html")){
 fetch("/api/public/profile",{credentials:"same-origin",cache:"no-store"}).then(function(r){return r.ok?r.json():null;}).then(function(d){
  var items=d&&d.items||[],target=document.querySelector("#main .block .split > div:first-child");if(!items.length||!target)return;
  var fragment=document.createDocumentFragment();items.forEach(function(item){
   var data={};try{data=JSON.parse(item.content_json||"{}");}catch(e){}
   var section=node("section","profile-cms-section");section.appendChild(node("h2","",data.heading||item.title));
   paragraphs(section,data.paragraphs||data.body||data.text||"");
   if(Array.isArray(data.bullets)&&data.bullets.length){var ul=node("ul","checks");data.bullets.forEach(function(x){ul.appendChild(node("li","",x));});section.appendChild(ul);}
   fragment.appendChild(section);
  });target.replaceChildren(fragment);
 }).catch(function(){});
}
if(location.pathname.endsWith("/priorities.html")){
 fetch("/api/public/policies",{credentials:"same-origin",cache:"no-store"}).then(function(r){return r.ok?r.json():null;}).then(function(d){
  var items=d&&d.items||[],target=document.querySelector("#main .grid.g2");if(!items.length||!target)return;
  var fragment=document.createDocumentFragment();items.forEach(function(item){
   var card=node("article","card");card.appendChild(node("h2","",item.title));if(item.summary)card.appendChild(node("p","",item.summary));
   var body=String(item.body_html||"").split(/\n+/).map(function(x){return x.trim();}).filter(Boolean);paragraphs(card,body);fragment.appendChild(card);
  });target.replaceChildren(fragment);
 }).catch(function(){});
}
})();
