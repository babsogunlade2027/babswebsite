(function(){
"use strict";
fetch("/api/public/navigation",{credentials:"same-origin",cache:"no-store"}).then(function(r){return r.ok?r.json():null;}).then(function(d){
 var items=d&&d.items||[];if(!items.length)return;
 var navs=document.querySelectorAll(".nav,nav[aria-label='Primary navigation'],nav[aria-label='Mobile navigation']");
 navs.forEach(function(nav){
  var mobile=nav.getAttribute("aria-label")==="Mobile navigation";
  nav.replaceChildren();
  items.forEach(function(item){
   var a=document.createElement("a"),cta=item.url==="/#volunteer"||item.label.toLowerCase()==="get involved";
   a.href=item.url;a.textContent=item.label;
   if(mobile){a.className=cta?"mobile-link mt-2 block rounded-lg bg-[#0b5d34] px-4 py-3 text-center font-bold text-white":"mobile-link block rounded-lg px-4 py-3 font-semibold text-[#1F2421]";}
   else if(nav.getAttribute("aria-label")==="Primary navigation"){a.className=cta?"inline-flex items-center rounded-full bg-[#0b5d34] px-4 py-2.5 text-sm font-bold text-white shadow-md hover:bg-[#0B1B3D] transition":"nav-link text-sm font-semibold text-[#1F2421]";}
   if(item.target==="_blank"){a.target="_blank";a.rel="noopener noreferrer";}
   var path=new URL(a.href,location.origin).pathname;
   if(!a.hash&&(path===location.pathname||((path==="/"||path==="/index.html")&&(location.pathname==="/"||location.pathname==="/index.html"))))a.setAttribute("aria-current","page");
   nav.appendChild(a);
  });
 });
}).catch(function(){});
})();
