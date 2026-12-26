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
if(nav&&!nav.querySelector('a[href="/manifesto"]')){var a=document.createElement("a");a.href="/manifesto";a.textContent="Manifesto";var press=nav.querySelector('a[href="/press"]');nav.insertBefore(a,press||null);}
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
// Empty gallery containers stay empty until verified, dated album records are available.
var newsList=document.getElementById("news-list");
if(newsList){
 var search=document.getElementById("news-search"),filter=document.getElementById("news-filter"),count=document.getElementById("news-count"),results=document.getElementById("news-results"),allArticles=[];
 function el(tag,className,text){var node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;}
 function renderNews(){
  var term=(search.value||"").trim().toLowerCase(),kind=filter.value;
  var visible=allArticles.filter(function(item){var hay=[item.title,item.summary,item.type,item.source].concat(item.body||[]).join(" ").toLowerCase();return (kind==="all"||item.type===kind)&&(!term||hay.indexOf(term)!==-1);});
  visible.sort(function(a,b){return (b.iso||"").localeCompare(a.iso||"");});
  newsList.textContent="";
  if(count)count.textContent=String(visible.length);
  if(results)results.textContent=visible.length+" "+(visible.length===1?"story":"stories")+" found";
  if(!visible.length){newsList.appendChild(el("p","empty","No stories match your search. Try another keyword or select All updates."));return;}
  visible.forEach(function(item){
   var article=el("article","news-card");article.id="story-"+item.slug;
   var top=el("div","news-card-top");
   top.appendChild(el("span","news-type "+(item.type==="News Report"?"news-type-report":"news-type-release"),item.type==="News Report"?"News report":"Press release"));
   top.appendChild(el("time","news-date",item.date));article.appendChild(top);
   article.appendChild(el("h3","news-title",item.title));
   article.appendChild(el("p","news-summary",item.summary));
   var read=el("a","news-read-more","Read full "+(item.type==="News Report"?"report":"release"));
   read.href="/news/"+encodeURIComponent(item.slug);
   read.setAttribute("aria-label","Read "+item.title);
   article.appendChild(read);
   newsList.appendChild(article);
  });
  if(location.hash){var target=document.getElementById(decodeURIComponent(location.hash.slice(1)));if(target&&target.classList.contains("news-card")){var d=target.querySelector("details");if(d)d.open=true;}}
 }
 function acceptItems(items){if(!Array.isArray(items))throw new Error("Invalid newsroom data");allArticles=items;renderNews();if(search)search.addEventListener("input",renderNews);if(filter)filter.addEventListener("change",renderNews);}
 fetch("/api/public/articles",{headers:{"Accept":"application/json"}}).then(function(response){if(!response.ok)throw new Error("CMS feed unavailable");return response.json();}).then(function(data){if(data&&Array.isArray(data.items)&&data.items.length){acceptItems(data.items);}else{return fetch("/news/articles.json",{headers:{"Accept":"application/json"}}).then(function(response){if(!response.ok)throw new Error("News archive unavailable");return response.json();}).then(acceptItems);}}).catch(function(){fetch("/news/articles.json",{headers:{"Accept":"application/json"}}).then(function(response){if(!response.ok)throw new Error("News archive unavailable");return response.json();}).then(acceptItems).catch(function(){newsList.textContent="";newsList.appendChild(el("p","empty","The newsroom is temporarily unavailable. Please try again later."));if(results)results.textContent="News archive unavailable";});});
}
var hero=document.querySelector(".page-hero .wrap");
if(hero&&!document.querySelector(".page-hero img")){
 var path=location.pathname;
 var chosen=path.indexOf("press")>=0?photos[2]:path.indexOf("priorities")>=0?photos[5]:path.indexOf("about")>=0?photos[0]:null;
 var responsive={
  "babatunde-ogunlade-portrait-white-attire-seated.jpg":{id:"babs-website/responsive/babs-portrait-white-seated",v:1798312237,w:1440,h:1800,widths:[480,960,1440]},
  "babatunde-ogunlade-addressing-supporters-with-delegation.jpg":{id:"babs-website/responsive/addressing-supporters-with-delegation",v:1798312251,w:2048,h:1365,widths:[480,960,1440]},
  "babatunde-ogunlade-seated-with-community-members.jpg":{id:"babs-website/responsive/seated-with-community-members",v:1798312281,w:1280,h:960,widths:[480,960,1280]}
 };
 if(chosen&&responsive[chosen[0]]){
  var media=responsive[chosen[0]],picture=document.createElement("picture"),source=document.createElement("source"),img=document.createElement("img");
  picture.style.display="block";
  source.type="image/webp";source.sizes="(max-width: 720px) 100vw, 1000px";
  source.srcset=media.widths.map(function(width){return "https://res.cloudinary.com/uqwotqyo/image/upload/c_scale,w_"+width+"/f_webp/q_auto/v"+media.v+"/"+media.id+".webp "+width+"w";}).join(", ");
  img.src="/"+chosen[0];img.alt=chosen[1];img.loading="lazy";img.decoding="async";img.width=media.w;img.height=media.h;
  img.style.cssText="display:block;width:100%;max-height:330px;object-fit:cover;border-radius:14px;margin-top:24px";
  picture.append(source,img);hero.appendChild(picture);
 }
}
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
if(location.pathname==="/about"||location.pathname.endsWith("/about.html")){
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
if(location.pathname==="/priorities"||location.pathname.endsWith("/priorities.html")){
 fetch("/api/public/policies",{credentials:"same-origin",cache:"no-store"}).then(function(r){return r.ok?r.json():null;}).then(function(d){
  var items=d&&d.items||[],target=document.querySelector("#main .grid.g2");if(!items.length||!target)return;
  var fragment=document.createDocumentFragment();items.forEach(function(item){
   var card=node("article","card");card.appendChild(node("h2","",item.title));if(item.summary)card.appendChild(node("p","",item.summary));
   var body=String(item.body_html||"").split(/\n+/).map(function(x){return x.trim();}).filter(Boolean);paragraphs(card,body);fragment.appendChild(card);
  });target.replaceChildren(fragment);
 }).catch(function(){});
}
})();
