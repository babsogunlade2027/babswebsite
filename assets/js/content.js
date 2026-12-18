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
var news=document.querySelector("[data-news]");
if(news){fetch("/news/index.json").then(function(r){if(!r.ok)throw Error("News feed unavailable");return r.json();}).then(function(items){var grid=document.createElement("div");grid.className="grid";items.forEach(function(n){var card=document.createElement("article");card.className="card";var meta=document.createElement("p");meta.className="kicker";meta.textContent=(n.type||"News")+" · "+(n.date||"");var title=document.createElement("h3");title.textContent=n.title||"";var summary=document.createElement("p");summary.textContent=n.summary||"";var link=document.createElement("a");link.href="/news/"+encodeURIComponent(n.slug)+".html";link.textContent=n.type==="News Report"?"Read full report":"Read full release";card.append(meta,title,summary,link);grid.appendChild(card);});news.replaceChildren(grid);}).catch(function(){news.textContent="";var empty=document.createElement("p");empty.className="empty";empty.textContent="News updates are temporarily unavailable. Please check again shortly.";news.appendChild(empty);});}
})();