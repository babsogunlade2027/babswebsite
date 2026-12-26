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
var gallery=document.getElementById("gallery");
if(gallery){gallery.innerHTML=photos.map(function(p){var portrait=p[0].indexOf('portrait')>=0;return '<figure class="card"><img src="/'+p[0]+'" alt="'+p[1]+'" width="'+(portrait?900:1200)+'" height="'+(portrait?1100:800)+'" loading="lazy" decoding="async"><figcaption>'+p[1]+'</figcaption></figure>';}).join("");}
var news=document.querySelector("[data-news]");
if(news){fetch("/news/index.json").then(function(r){if(!r.ok)throw Error("News feed unavailable");return r.json();}).then(function(items){news.innerHTML='<div class="grid">'+items.map(function(n){return '<article class="card"><p class="kicker">'+n.type+' · '+n.date+'</p><h3>'+n.title+'</h3><p>'+n.summary+'</p><a href="/news/'+encodeURIComponent(n.slug)+'">Read release</a></article>';}).join("")+'</div>';}).catch(function(){news.innerHTML='<p class="empty">News updates are temporarily unavailable. Please check again shortly.</p>';});}
})();