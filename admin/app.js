(function(){
"use strict";
var state={user:null,csrf:"",view:"dashboard",editorType:"article",editingId:null,categories:[],articles:[],pages:[],media:[],driveFiles:[],driveFolders:[],driveFolder:"",saving:false};
var defaultNavigation=[
 {label:"Home",url:"/",visible:true,target:"_self"},
 {label:"About",url:"/about.html",visible:true,target:"_self"},
 {label:"Priorities",url:"/priorities.html",visible:true,target:"_self"},
 {label:"Manifesto",url:"/manifesto.html",visible:true,target:"_self"},
 {label:"Press Centre",url:"/press.html",visible:true,target:"_self"},
 {label:"Gallery",url:"/gallery.html",visible:true,target:"_self"},
 {label:"BABS Live",url:"/live.html",visible:true,target:"_self"},
 {label:"Engage",url:"/engage.html",visible:true,target:"_self"},
 {label:"Contact",url:"/contact.html",visible:true,target:"_self"},
 {label:"Get Involved",url:"/#volunteer",visible:true,target:"_self"}
];
var $=function(id){return document.getElementById(id);};
var roleNames={super_admin:"Super administrator",administrator:"Administrator",editor:"Editor",author:"Contributor",media_manager:"Media manager",viewer:"Viewer"};
function escapeHtml(value){return String(value==null?"":value).replace(/[&<>"']/g,function(c){return({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]);});}
function date(value){if(!value)return "—";var d=new Date(value);return isNaN(d.getTime())?"—":d.toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"});}
function toast(message){var node=$("toast");node.textContent=message;node.classList.add("show");window.setTimeout(function(){node.classList.remove("show");},2600);}
async function api(path,options){
 options=options||{};var headers=Object.assign({"Accept":"application/json"},options.headers||{});
 if(options.body && !(options.body instanceof FormData)){headers["Content-Type"]="application/json";}
 if(options.method&&options.method!=="GET"&&state.csrf){headers["X-CSRF-Token"]=state.csrf;}
 var controller=new AbortController(),timeout=window.setTimeout(function(){controller.abort();},15000);
 try{
  var response=await fetch(path,Object.assign({credentials:"same-origin",cache:"no-store"},options,{headers:headers,signal:controller.signal}));
  var type=response.headers.get("content-type")||"",data=type.indexOf("application/json")>=0?await response.json():{error:await response.text()};
  if(!response.ok)throw new Error(data.error||"Request failed ("+response.status+")");
  return data;
 }catch(error){
  if(controller.signal.aborted)throw new Error("Request timed out. Check your connection and try again.");
  throw error;
 }finally{window.clearTimeout(timeout);}
}
function showLogin(message){
 $("login-view").hidden=false;$("admin-shell").hidden=true;
 $("login-message").textContent=message||"";
}
function showApp(){
 if(state.user&&state.user.role==="author"){window.location.replace("/contribute/");return;}
 $("login-view").hidden=true;$("admin-shell").hidden=false;
 $("user-name").textContent=state.user.displayName||state.user.email;
 $("user-role").textContent=roleNames[state.user.role]||state.user.role;
 $("user-avatar").textContent=(state.user.displayName||"B").trim().charAt(0).toUpperCase();
 $("greeting-name").textContent=(state.user.displayName||"Administrator").split(" ")[0];
 $("team-nav").hidden=state.user.role!=="super_admin";
 $("enquiries-nav").hidden=!["super_admin","administrator"].includes(state.user.role);
 var canEdit=["super_admin","administrator","editor","author"].includes(state.user.role);
 $("new-article").hidden=!canEdit;$("quick-new-article").hidden=!canEdit;
 $("new-page").hidden=!["super_admin","administrator","editor"].includes(state.user.role);
 var canManage=["super_admin","administrator","editor"].includes(state.user.role);
 $("media-nav").hidden=![ "super_admin","administrator","editor","media_manager" ].includes(state.user.role);
 $("drive-nav").hidden=![ "super_admin","administrator","media_manager" ].includes(state.user.role);
 $("profile-nav").hidden=!canManage;$("policies-nav").hidden=!canManage;$("press-nav").hidden=!canManage;
 $("navigation-nav").hidden=!["super_admin","administrator"].includes(state.user.role);
}
function setView(view){
 state.view=view;
 document.querySelectorAll(".view").forEach(function(node){node.hidden=node.id!=="view-"+view;});
 document.querySelectorAll(".side-nav .nav-item").forEach(function(node){node.classList.toggle("active",node.dataset.view===view);});
 var titles={dashboard:"Overview",articles:"News & articles",pages:"Website pages",team:"Administrators",enquiries:"Website enquiries",profile:"Profile sections",policies:"Policy priorities",navigation:"Navigation manager",press:"Press releases",media:"Media library",drive:"Document drive"};
 $("top-title").textContent=titles[view]||"Administration";
 setMobileNavOpen(false);
 if(view==="dashboard")loadDashboard();
 if(view==="articles")loadArticles();
 if(view==="pages")loadPages();
 if(view==="team")loadTeam();
 if(view==="enquiries")loadEnquiries();
 if(view==="profile")loadProfile();
 if(view==="policies")loadPolicies();
 if(view==="navigation")loadNavigation();
 if(view==="press")loadPress();
 if(view==="media")loadMedia();
 if(view==="drive")loadDrive();
}
function setMobileNavOpen(open){
 $("admin-shell").classList.toggle("mobile-nav-open",open);
 $("mobile-menu").setAttribute("aria-expanded",String(open));
 $("mobile-menu").setAttribute("aria-label",open?"Close navigation":"Open navigation");
}
function statCard(label,value,foot){return '<article class="stat-card"><div class="stat-label">'+escapeHtml(label)+'</div><div class="stat-value">'+Number(value||0).toLocaleString("en-GB")+'</div><div class="stat-foot">'+escapeHtml(foot)+'</div></article>';}
async function loadDashboard(){
 try{
  var d=await api("/api/dashboard"),s=d.stats||{};
  $("stats-grid").innerHTML=[
   statCard("Published articles",s.publishedArticles,"Live editorial content"),
   statCard("Draft articles",s.draftArticles,"Saved but not public"),
   statCard("Scheduled articles",s.scheduledArticles,"Awaiting publication"),
   statCard("Website pages",s.pages,"All saved page records")
  ].join("");
  var activity=d.recentActivity||[];
  $("activity-list").innerHTML=activity.length?activity.map(function(x){return '<div class="activity-item"><span class="activity-dot"></span><div><strong>'+escapeHtml(x.summary)+'</strong><small>'+escapeHtml(x.display_name||"System")+' · '+date(x.created_at)+'</small></div></div>';}).join(""):'<p class="muted">No administrative activity has been recorded yet.</p>';
  $("workflow-list").innerHTML=[
   ["Published articles",s.publishedArticles],["Draft articles",s.draftArticles],["Scheduled articles",s.scheduledArticles],["Published pages",s.publishedPages],["Unread enquiries",s.unreadEnquiries]
  ].map(function(x){return '<div class="workflow-row"><span>'+escapeHtml(x[0])+'</span><strong>'+Number(x[1]||0).toLocaleString("en-GB")+'</strong></div>';}).join("");
 }catch(e){$("stats-grid").innerHTML='<p class="notice">'+escapeHtml(e.message)+'</p>';}
}
function statusPill(status){return '<span class="status '+escapeHtml(status)+'">'+escapeHtml(String(status||"draft").replace("_"," "))+'</span>';}
async function loadArticles(){
 $("article-rows").innerHTML='<tr><td colspan="5" class="empty-cell">Loading articles…</td></tr>';
 try{
  var params=new URLSearchParams();if($("article-status").value)params.set("status",$("article-status").value);if($("article-category").value)params.set("category",$("article-category").value);if($("article-search").value.trim())params.set("q",$("article-search").value.trim());
  var d=await api("/api/articles?"+params.toString());state.articles=d.items||[];
  $("article-rows").innerHTML=state.articles.length?state.articles.map(function(a){return '<tr><td><span class="row-title">'+escapeHtml(a.title)+'</span><span class="row-sub">/'+escapeHtml(a.slug)+'</span></td><td>'+escapeHtml(a.category_name||"Uncategorised")+'</td><td>'+statusPill(a.status)+'</td><td>'+date(a.updated_at)+'</td><td><button class="table-action" data-edit-article="'+escapeHtml(a.slug)+'">Edit</button></td></tr>';}).join(""):'<tr><td colspan="5" class="empty-cell">No articles found. Create your first article when ready.</td></tr>';
 }catch(e){$("article-rows").innerHTML='<tr><td colspan="5" class="empty-cell">'+escapeHtml(e.message)+'</td></tr>';}
}
async function loadPages(){
 $("page-rows").innerHTML='<tr><td colspan="5" class="empty-cell">Loading pages…</td></tr>';
 try{var d=await api("/api/pages");state.pages=d.items||[];
  $("page-rows").innerHTML=state.pages.length?state.pages.map(function(p){return '<tr><td><span class="row-title">'+escapeHtml(p.title)+'</span><span class="row-sub">'+escapeHtml(p.excerpt||"")+'</span></td><td>/pages/'+escapeHtml(p.slug)+'.html</td><td>'+statusPill(p.status)+'</td><td>'+(p.show_in_navigation?"Visible":"Hidden")+'</td><td><button class="table-action" data-edit-page="'+escapeHtml(p.id)+'">Edit</button></td></tr>';}).join(""):'<tr><td colspan="5" class="empty-cell">No CMS-managed pages have been created yet.</td></tr>';
 }catch(e){$("page-rows").innerHTML='<tr><td colspan="5" class="empty-cell">'+escapeHtml(e.message)+'</td></tr>';}
}
async function loadEnquiries(){
 $("enquiry-rows").innerHTML='<tr><td colspan="5" class="empty-cell">Loading enquiries…</td></tr>';
 try{
  var status=$("enquiry-status").value,params=new URLSearchParams();if(status)params.set("status",status);
  var d=await api("/api/enquiries?"+params.toString()),items=d.items||[];
  $("enquiry-rows").innerHTML=items.length?items.map(function(x){
   return '<tr><td><span class="row-title">'+escapeHtml(x.sender_name)+'</span><span class="row-sub">'+escapeHtml(x.sender_email||"")+'</span><span class="row-sub">'+escapeHtml(x.sender_phone||"")+'</span></td><td><span class="row-title">'+escapeHtml(x.topic)+'</span><span class="row-sub">'+escapeHtml(x.message.slice(0,180))+(x.message.length>180?"…":"")+'</span></td><td>'+date(x.received_at)+'</td><td>'+statusPill(x.status)+'</td><td><select class="enquiry-state" data-enquiry-id="'+escapeHtml(x.id)+'" aria-label="Update enquiry status"><option value="unread" '+(x.status==="unread"?"selected":"")+'>Unread</option><option value="read" '+(x.status==="read"?"selected":"")+'>Read</option><option value="in_progress" '+(x.status==="in_progress"?"selected":"")+'>In progress</option><option value="responded" '+(x.status==="responded"?"selected":"")+'>Responded</option><option value="archived" '+(x.status==="archived"?"selected":"")+'>Archived</option></select></td></tr>';
  }).join(""):'<tr><td colspan="5" class="empty-cell">No enquiries in this view.</td></tr>';
 }catch(e){$("enquiry-rows").innerHTML='<tr><td colspan="5" class="empty-cell">'+escapeHtml(e.message)+'</td></tr>';}
}
async function loadTeam(){
 $("team-rows").innerHTML='<tr><td colspan="6" class="empty-cell">Loading administrators…</td></tr>';
 try{var d=await api("/api/users"),items=d.items||[];$("team-rows").innerHTML=items.length?items.map(function(u){return '<tr><td><span class="row-title">'+escapeHtml(u.display_name)+'</span></td><td>'+escapeHtml(u.email)+'</td><td>'+escapeHtml(roleNames[u.role]||u.role)+'</td><td>'+statusPill(u.status)+'</td><td>'+date(u.last_login_at)+'</td><td><select data-user-role="'+escapeHtml(u.id)+'"><option value="administrator" '+(u.role==="administrator"?"selected":"")+'>Administrator</option><option value="editor" '+(u.role==="editor"?"selected":"")+'>Editor</option><option value="author" '+(u.role==="author"?"selected":"")+'>Author</option><option value="media_manager" '+(u.role==="media_manager"?"selected":"")+'>Media manager</option><option value="viewer" '+(u.role==="viewer"?"selected":"")+'>Viewer</option><option value="super_admin" '+(u.role==="super_admin"?"selected":"")+'>Super administrator</option></select><select data-user-status="'+escapeHtml(u.id)+'"><option value="active" '+(u.status==="active"?"selected":"")+'>Active</option><option value="suspended" '+(u.status==="suspended"?"selected":"")+'>Suspended</option><option value="disabled" '+(u.status==="disabled"?"selected":"")+'>Disabled</option></select><button class="table-action" data-save-user="'+escapeHtml(u.id)+'">Save</button></td></tr>';}).join(""):'<tr><td colspan="6" class="empty-cell">No administrator accounts found.</td></tr>';}catch(e){$("team-rows").innerHTML='<tr><td colspan="6" class="empty-cell">'+escapeHtml(e.message)+'</td></tr>';}
}
async function loadCategories(){
 try{var d=await api("/api/categories");state.categories=d.items||[];
  $("category-select").innerHTML='<option value="">Select category</option>'+state.categories.map(function(c){return '<option value="'+escapeHtml(c.id)+'">'+escapeHtml(c.name)+'</option>';}).join("");
  $("article-category").innerHTML='<option value="">All categories</option>'+state.categories.map(function(c){return '<option value="'+escapeHtml(c.slug)+'">'+escapeHtml(c.name)+'</option>';}).join("");
  if($("category-rows"))$("category-rows").innerHTML=state.categories.map(function(c){return '<tr><td>'+escapeHtml(c.name)+'</td><td>'+escapeHtml(c.slug)+'</td><td><button class="table-action" data-category-edit="'+escapeHtml(c.id)+'">Edit</button> <button class="table-action" data-category-delete="'+escapeHtml(c.id)+'">Delete</button></td></tr>';}).join("")||'<tr><td colspan="3" class="empty-cell">No categories yet.</td></tr>';
 }catch(e){$("category-select").innerHTML='<option value="">Categories unavailable</option>';if($("category-rows"))$("category-rows").innerHTML='<tr><td colspan="3" class="empty-cell">'+escapeHtml(e.message)+'</td></tr>';}
}
function updateEditorActionLabel(){
 var type=state.editorType==="article"?"article":"page",status=$("content-status").value;
 var labels={draft:"Save draft",in_review:"Submit for review",scheduled:"Schedule "+type,published:"Publish "+type,archived:"Archive "+type};
 $("save-content").textContent=labels[status]||"Save content";
 $("schedule-field").hidden=status!=="scheduled";
}
function openEditor(type,item){
 state.editorType=type;state.editingId=item?(type==="article"?(item.slug||item.id):item.id):null;
 var form=$("content-form");form.reset();form.elements.slug.dataset.touched="";$("form-error").textContent="";
 $("editor-title").textContent=(item?"Edit ":"Create ")+(type==="article"?"article":"page");
 $("editor-kind").textContent=type==="article"?"EDITORIAL CONTENT":"WEBSITE PAGE";
 $("category-field").hidden=type!=="article";$("navigation-field").hidden=type!=="page";
 if(item){
  form.elements.title.value=item.title||"";form.elements.slug.value=item.slug||"";
  form.elements.excerpt.value=item.excerpt||"";
  form.elements.bodyMarkdown.value=item.body_markdown||"";
  form.elements.seoTitle.value=item.seo_title||"";
  form.elements.metaDescription.value=item.meta_description||"";
  form.elements.canonicalUrl.value=item.canonical_url||"";
  form.elements.ogImageMediaId.value=item.og_image_media_id||"";
  form.elements.status.value=item.status||"draft";
  if(type==="article")form.elements.categoryId.value=item.category_id||"";
  if(type==="page")form.elements.showInNavigation.checked=!!item.show_in_navigation;
  if(item.scheduled_at){var dt=new Date(item.scheduled_at);form.elements.scheduledAt.value=new Date(dt.getTime()-dt.getTimezoneOffset()*60000).toISOString().slice(0,16);}
 }
 updateEditorActionLabel();
 $("editor-modal").hidden=false;form.elements.title.focus();
}
async function editItem(type,id){
 try{var d=await api("/api/"+(type==="article"?"articles":"pages")+"/"+encodeURIComponent(id));openEditor(type,d.item);}catch(e){toast(e.message);}
}
function closeEditor(){
 if(state.saving)return;
 $("editor-modal").hidden=true;
 state.editingId=null;
 $("form-error").textContent="";
}
async function submitEditor(event){
 event.preventDefault();var form=event.currentTarget,button=$("save-content"),data=new FormData(form);
 var payload={title:data.get("title"),slug:data.get("slug"),excerpt:data.get("excerpt"),bodyMarkdown:data.get("bodyMarkdown"),seoTitle:data.get("seoTitle"),metaDescription:data.get("metaDescription"),canonicalUrl:data.get("canonicalUrl"),ogImageMediaId:data.get("ogImageMediaId"),status:data.get("status")};
 if(payload.status==="scheduled"&&data.get("scheduledAt"))payload.scheduledAt=new Date(data.get("scheduledAt")).toISOString();
 if(state.editorType==="article")payload.categoryId=data.get("categoryId");
 else payload.showInNavigation=form.elements.showInNavigation.checked;
 state.saving=true;button.disabled=true;$("cancel-editor").disabled=true;$("close-editor").disabled=true;
 button.textContent="Saving…";$("form-error").textContent="";
 try{
  var path="/api/"+(state.editorType==="article"?"articles":"pages")+(state.editingId?"/"+encodeURIComponent(state.editingId):"");
  await api(path,{method:state.editingId?"PUT":"POST",body:JSON.stringify(payload)});
  var success=payload.status==="published"?(state.editorType==="article"?"Article published":"Page published"):
   payload.status==="scheduled"?(state.editorType==="article"?"Article scheduled":"Page scheduled"):
   (state.editorType==="article"?"Article saved":"Page saved");
  state.saving=false;
  button.disabled=false;$("cancel-editor").disabled=false;$("close-editor").disabled=false;
  closeEditor();toast(success);
  try{
   if(state.editorType==="article"){await loadArticles();await loadDashboard();}
   else{await loadPages();await loadDashboard();}
  }catch(loadError){toast("Saved, but the refreshed list could not be loaded.");}
 }catch(e){$("form-error").textContent=e.message;}
 finally{
  state.saving=false;button.disabled=false;$("cancel-editor").disabled=false;$("close-editor").disabled=false;
  updateEditorActionLabel();
 }
}

async function loadProfile(){
 $("profile-rows").innerHTML='<tr><td colspan="5" class="empty-cell">Loading profile sections…</td></tr>';
 try{var d=await api("/api/profile"),items=d.items||[];$("profile-rows")._items=items;$("profile-rows").innerHTML=items.length?items.map(function(x){return '<tr><td>'+escapeHtml(x.title)+'</td><td>'+escapeHtml(x.section_key)+'</td><td>'+statusPill(x.status)+'</td><td>'+date(x.updated_at)+'</td><td><button class="table-action" data-profile-key="'+escapeHtml(x.section_key)+'">Edit</button></td></tr>';}).join(""):'<tr><td colspan="5" class="empty-cell">No profile sections saved yet.</td></tr>';}catch(e){$("profile-rows").innerHTML='<tr><td colspan="5" class="empty-cell">'+escapeHtml(e.message)+'</td></tr>';}
}
async function loadPolicies(){
 $("policy-rows").innerHTML='<tr><td colspan="5" class="empty-cell">Loading priorities…</td></tr>';
 try{var d=await api("/api/policies"),items=d.items||[];$("policy-rows")._items=items;$("policy-rows").innerHTML=items.length?items.map(function(x){return '<tr><td><span class="row-title">'+escapeHtml(x.title)+'</span><span class="row-sub">'+escapeHtml(x.summary||"")+'</span></td><td>'+escapeHtml(x.slug)+'</td><td>'+statusPill(x.status)+'</td><td>'+Number(x.sort_order||0)+'</td><td><button class="table-action" data-policy-id="'+escapeHtml(x.id)+'">Edit</button></td></tr>';}).join(""):'<tr><td colspan="5" class="empty-cell">No policy priorities have been created.</td></tr>';}catch(e){$("policy-rows").innerHTML='<tr><td colspan="5" class="empty-cell">'+escapeHtml(e.message)+'</td></tr>';}
}
async function loadPress(){
 $("press-rows").innerHTML='<tr><td colspan="5" class="empty-cell">Loading press releases…</td></tr>';
 try{var d=await api("/api/press"),items=d.items||[];$("press-rows")._items=items;$("press-rows").innerHTML=items.length?items.map(function(x){return '<tr><td><span class="row-title">'+escapeHtml(x.title)+'</span><span class="row-sub">/news/'+escapeHtml(x.slug)+'.html</span></td><td>'+statusPill(x.status)+'</td><td>'+date(x.published_at)+'</td><td>'+escapeHtml(x.media_contact||"Not set")+'</td><td><button class="table-action" data-press-id="'+escapeHtml(x.slug)+'">Edit contact</button></td></tr>';}).join(""):'<tr><td colspan="5" class="empty-cell">No press-release articles found. Assign an article to the Press Releases category first.</td></tr>';}catch(e){$("press-rows").innerHTML='<tr><td colspan="5" class="empty-cell">'+escapeHtml(e.message)+'</td></tr>';}
}

async function loadMedia(){
 $("media-grid").innerHTML='<p class="muted">Loading media library…</p>';
 try{var d=await api("/api/admin/media");state.media=d.items||[];renderMediaGrid("media-grid",false);}
 catch(e){$("media-grid").innerHTML='<p class="notice">'+escapeHtml(e.message)+'</p>';}
}
function renderMediaGrid(target,picker){
 var node=$(target),items=state.media||[];
 if(!items.length){node.innerHTML='<p class="muted">No media uploaded yet. Add your first image, video or document above.</p>';return;}
 node.innerHTML=items.map(function(m){
  var preview=m.media_kind==="image"?'<img src="'+escapeHtml(m.public_url)+'" alt="'+escapeHtml(m.original_filename)+'" loading="lazy">':('<div class="media-file-icon">'+(m.media_kind==="video"?"▶":"PDF")+'</div>');
  var actions=picker?'<button class="table-action" data-media-og="'+escapeHtml(m.id)+'">Use as OG image</button>'+(m.media_kind==="image"?'<button class="table-action" data-media-insert="'+escapeHtml(m.id)+'">Insert in content</button>':''):
   '<button class="table-action" data-media-copy="'+escapeHtml(m.id)+'">Copy URL</button><button class="table-action danger" data-media-delete="'+escapeHtml(m.id)+'">Delete</button>';
  return '<article class="media-card"><div class="media-preview">'+preview+'</div><div class="media-card-body"><strong>'+escapeHtml(m.original_filename)+'</strong><small>'+escapeHtml(m.mime_type)+' · '+(Number(m.size_bytes)/1024/1024).toFixed(2)+' MB'+(m.width&&m.height?' · '+m.width+'×'+m.height:'')+'</small><div class="media-actions">'+actions+'</div></div></article>';
 }).join("");
}
async function uploadMedia(files){
 var list=Array.from(files||[]);if(!list.length)return;
 var input=$("media-file-input");$("media-upload-status").textContent="Uploading "+list.length+" file(s)…";
 for(var i=0;i<list.length;i++){
  var form=new FormData();form.append("file",list[i]);
  try{await api("/api/admin/media",{method:"POST",body:form});}
  catch(e){toast(list[i].name+": "+e.message);}
 }
 if(input)input.value="";
 $("media-upload-status").textContent="Upload complete.";
 await loadMedia();
}
async function copyMedia(id){
 var item=(state.media||[]).find(function(x){return x.id===id;});if(!item)return;
 var url=new URL(item.public_url,location.origin).toString();
 try{await navigator.clipboard.writeText(url);toast("Media URL copied.");}
 catch(e){var field=document.createElement("textarea");field.value=url;document.body.appendChild(field);field.select();document.execCommand("copy");field.remove();toast("Media URL copied.");}
}
async function deleteMedia(id){
 var item=(state.media||[]).find(function(x){return x.id===id;});if(!item||!window.confirm("Delete "+item.original_filename+"? This permanently removes the stored file."))return;
 try{await api("/api/admin/media/"+encodeURIComponent(id),{method:"DELETE"});toast("Media deleted.");await loadMedia();}
 catch(e){toast(e.message);}
}
async function openMediaPicker(){
 try{if(!state.media.length)await loadMedia();renderMediaGrid("media-picker-grid",true);$("media-picker-modal").hidden=false;}
 catch(e){toast(e.message);}
}
function closeMediaPicker(){$("media-picker-modal").hidden=true;}
function selectMediaForEditor(id,insert){
 var item=(state.media||[]).find(function(x){return x.id===id;});if(!item)return;
 if(insert){
  if(item.media_kind!=="image"){toast("Only images can be inserted into article content.");return;}
  var field=$("content-form").elements.bodyMarkdown,at=field.selectionStart||field.value.length;
  var markdown="\n\n!["+item.original_filename.replace(/[\[\]]/g,"")+"]("+item.public_url+")\n";
  field.setRangeText(markdown,at,at,"end");field.focus();
 }else{$("content-form").elements.ogImageMediaId.value=item.id;}
 closeMediaPicker();toast(insert?"Image inserted into content.":"Open Graph image selected.");
}


async function loadDrive(){
 $("drive-grid").innerHTML='<p class="muted">Loading your document drive…</p>';
 try{var d=await api("/api/admin/drive?folder="+encodeURIComponent(state.driveFolder||""));state.driveFiles=d.items||[];state.driveFolders=d.folders||[];var s=$("drive-folder");s.innerHTML='<option value="">My drive · All files</option>'+state.driveFolders.map(function(p){return '<option value="'+escapeHtml(p)+'">'+escapeHtml(p.replace(/\//g," / "))+'</option>';}).join("");s.value=state.driveFolder||"";renderDrive();}
 catch(e){$("drive-grid").innerHTML='<p class="notice">'+escapeHtml(e.message)+'</p>';}
}
function renderDrive(){
 var node=$("drive-grid"),items=state.driveFiles||[];if(!items.length){node.innerHTML='<p class="muted">This folder is empty. Upload a document or create a folder to get started.</p>';return;}
 node.innerHTML=items.map(function(f){var ext=(f.original_filename.split(".").pop()||"FILE").toUpperCase().slice(0,5);return '<article class="media-card drive-card"><div class="media-preview"><div class="media-file-icon">'+escapeHtml(ext)+'</div></div><div class="media-card-body"><strong>'+escapeHtml(f.original_filename)+'</strong><small>'+escapeHtml(f.mime_type)+' · '+(Number(f.size_bytes)/1024/1024).toFixed(2)+' MB · '+date(f.created_at)+'</small><div class="media-actions"><a class="table-action" href="/api/admin/drive/'+encodeURIComponent(f.id)+'/download">Download</a><button class="table-action" data-drive-share="'+escapeHtml(f.id)+'">Share link</button><button class="table-action" data-drive-revoke="'+escapeHtml(f.id)+'">Revoke links</button><button class="table-action danger" data-drive-delete="'+escapeHtml(f.id)+'">Delete</button></div></div></article>';}).join("");
}
async function uploadDrive(files){
 var list=Array.from(files||[]);if(!list.length)return;$("drive-upload-status").textContent="Uploading "+list.length+" document(s)…";
 for(var i=0;i<list.length;i++){var form=new FormData();form.append("file",list[i]);form.append("folderPath",state.driveFolder||"");try{await api("/api/admin/drive",{method:"POST",body:form});}catch(e){toast(list[i].name+": "+e.message);}}
 $("drive-file-input").value="";$("drive-upload-status").textContent="Upload finished.";await loadDrive();
}
async function createDriveFolder(){
 var name=window.prompt("Name this folder (letters, numbers, spaces, hyphens and underscores):");if(name===null)return;var folder=(state.driveFolder?state.driveFolder+"/":"")+name.trim();
 try{await api("/api/admin/drive/folders",{method:"POST",body:JSON.stringify({folderPath:folder})});state.driveFolder=folder;toast("Folder created.");await loadDrive();}catch(e){toast(e.message);}
}
async function shareDriveFile(id){
 try{var d=await api("/api/admin/drive/"+encodeURIComponent(id)+"/share",{method:"POST",body:JSON.stringify({days:7})});try{await navigator.clipboard.writeText(d.url);}catch(_){var t=document.createElement("textarea");t.value=d.url;document.body.appendChild(t);t.select();document.execCommand("copy");t.remove();}toast("7-day external share link copied.");}catch(e){toast(e.message);}
}
async function revokeDriveShare(id){
 if(!window.confirm("Revoke all external sharing links for this document?"))return;
 try{await api("/api/admin/drive/"+encodeURIComponent(id)+"/share",{method:"DELETE"});toast("External links revoked.");}catch(e){toast(e.message);}
}
async function deleteDriveFile(id){
 var item=(state.driveFiles||[]).find(function(x){return x.id===id;});if(!item||!window.confirm("Permanently delete "+item.original_filename+" and revoke its share links?"))return;
 try{await api("/api/admin/drive/"+encodeURIComponent(id),{method:"DELETE"});toast("Document deleted.");await loadDrive();}catch(e){toast(e.message);}
}

async function loadNavigation(){try{var d=await api("/api/navigation"),items=d.items||[];$("navigation-form").elements.items.value=JSON.stringify(items.length?items:defaultNavigation,null,2);}catch(e){toast(e.message);}}
async function saveProfile(event){
 event.preventDefault();var f=event.currentTarget,d=new FormData(f),content;
 try{content=JSON.parse(d.get("content"));}catch(e){toast("Content must be valid JSON.");return;}
 try{await api("/api/profile",{method:"PUT",body:JSON.stringify({sectionKey:d.get("sectionKey"),title:d.get("title"),status:d.get("status"),content:content})});toast("Profile section saved.");await loadProfile();}catch(e){toast(e.message);}
}
async function savePolicy(event){
 event.preventDefault();var f=event.currentTarget,d=new FormData(f),id=d.get("id"),payload={title:d.get("title"),slug:d.get("slug"),sortOrder:Number(d.get("sortOrder")||0),status:d.get("status"),summary:d.get("summary"),bodyHtml:d.get("bodyHtml")};
 if(payload.status==="scheduled"&&d.get("scheduledAt"))payload.scheduledAt=new Date(d.get("scheduledAt")).toISOString();
 try{await api("/api/policies"+(id?"/"+encodeURIComponent(id):""),{method:id?"PUT":"POST",body:JSON.stringify(payload)});f.reset();f.elements.id.value="";toast("Policy priority saved.");await loadPolicies();}catch(e){toast(e.message);}
}
async function saveNavigation(event){
 event.preventDefault();var items;try{items=JSON.parse(event.currentTarget.elements.items.value);}catch(e){toast("Navigation content must be valid JSON.");return;}
 if(!Array.isArray(items)||!items.length){toast("Add at least one navigation link before saving.");return;}
 try{var d=await api("/api/navigation",{method:"PUT",body:JSON.stringify({items:items})});toast("Navigation saved ("+d.count+" links).");await loadNavigation();}catch(e){toast(e.message);}
}
function bind(){
 document.querySelectorAll("[data-view]").forEach(function(b){b.addEventListener("click",function(){setView(b.dataset.view);});});
 $("media-grid").addEventListener("click",function(e){var c=e.target.closest("[data-media-copy]"),d=e.target.closest("[data-media-delete]");if(c)copyMedia(c.dataset.mediaCopy);if(d)deleteMedia(d.dataset.mediaDelete);});
 $("drive-nav").addEventListener("click",function(){setView("drive");});
 $("drive-folder").addEventListener("change",function(){state.driveFolder=this.value;loadDrive();});
 $("drive-upload-button").addEventListener("click",function(){$("drive-file-input").click();});
 $("drive-file-input").addEventListener("change",function(){uploadDrive(this.files);});
 $("drive-new-folder").addEventListener("click",createDriveFolder);$("drive-refresh").addEventListener("click",loadDrive);
 $("drive-grid").addEventListener("click",function(e){var s=e.target.closest("[data-drive-share]"),r=e.target.closest("[data-drive-revoke]"),d=e.target.closest("[data-drive-delete]");if(s)shareDriveFile(s.dataset.driveShare);if(r)revokeDriveShare(r.dataset.driveRevoke);if(d)deleteDriveFile(d.dataset.driveDelete);});
 $("drive-dropzone").addEventListener("dragover",function(e){e.preventDefault();this.classList.add("dragover");});
 $("drive-dropzone").addEventListener("dragleave",function(){this.classList.remove("dragover");});
 $("drive-dropzone").addEventListener("drop",function(e){e.preventDefault();this.classList.remove("dragover");uploadDrive(e.dataTransfer.files);});

 $("media-upload-button").addEventListener("click",function(){$("media-file-input").click();});
 $("media-file-input").addEventListener("change",function(){uploadMedia(this.files);});
 var drop=$("media-dropzone");
 ["dragenter","dragover"].forEach(function(name){drop.addEventListener(name,function(e){e.preventDefault();drop.classList.add("dragover");});});
 ["dragleave","drop"].forEach(function(name){drop.addEventListener(name,function(e){e.preventDefault();drop.classList.remove("dragover");});});
 drop.addEventListener("drop",function(e){uploadMedia(e.dataTransfer.files);});
 $("refresh-media").addEventListener("click",loadMedia);
 $("open-media-picker").addEventListener("click",openMediaPicker);
 $("media-picker-close").addEventListener("click",closeMediaPicker);
 $("media-picker-modal").addEventListener("click",function(e){if(e.target===$("media-picker-modal"))closeMediaPicker();});
 $("media-picker-grid").addEventListener("click",function(e){var og=e.target.closest("[data-media-og]"),ins=e.target.closest("[data-media-insert]");if(og)selectMediaForEditor(og.dataset.mediaOg,false);if(ins)selectMediaForEditor(ins.dataset.mediaInsert,true);});
 $("quick-new-article").addEventListener("click",function(){loadCategories().then(function(){openEditor("article");});});
 $("new-article").addEventListener("click",function(){loadCategories().then(function(){openEditor("article");});});
 $("new-page").addEventListener("click",function(){openEditor("page");});
 $("article-search").addEventListener("input",function(){clearTimeout(window.__articleSearchTimer);window.__articleSearchTimer=setTimeout(loadArticles,250);});
 $("article-status").addEventListener("change",loadArticles);
 $("article-category").addEventListener("change",loadArticles);
 $("categories-nav").addEventListener("click",function(){setView("categories");loadCategories();});
 $("new-category").addEventListener("click",async function(){var name=window.prompt("New category name:");if(!name)return;try{await api("/api/categories",{method:"POST",body:JSON.stringify({name:name})});toast("Category created.");await loadCategories();}catch(e){toast(e.message);}});
 $("category-rows").addEventListener("click",async function(e){var edit=e.target.closest("[data-category-edit]"),del=e.target.closest("[data-category-delete]");if(edit){var item=state.categories.find(function(x){return x.id===edit.dataset.categoryEdit;});if(!item)return;var name=window.prompt("Category name:",item.name);if(name===null)return;var slug=window.prompt("Category slug:",item.slug);if(slug===null)return;try{await api("/api/categories",{method:"PATCH",body:JSON.stringify({id:item.id,name:name,slug:slug})});toast("Category updated.");await loadCategories();}catch(err){toast(err.message);}}if(del){if(!window.confirm("Delete this category? It must have no assigned articles."))return;try{await api("/api/categories",{method:"DELETE",body:JSON.stringify({id:del.dataset.categoryDelete})});toast("Category deleted.");await loadCategories();}catch(err){toast(err.message);}}});
 $("article-rows").addEventListener("click",function(e){var b=e.target.closest("[data-edit-article]");if(b)editItem("article",b.dataset.editArticle);});
 $("page-rows").addEventListener("click",function(e){var b=e.target.closest("[data-edit-page]");if(b)editItem("page",b.dataset.editPage);});
 $("enquiry-status").addEventListener("change",loadEnquiries);
 $("enquiry-rows").addEventListener("change",async function(e){var select=e.target.closest("[data-enquiry-id]");if(!select)return;select.disabled=true;try{await api("/api/enquiries/"+encodeURIComponent(select.dataset.enquiryId),{method:"PATCH",body:JSON.stringify({status:select.value})});toast("Enquiry status updated.");await loadDashboard();}catch(err){toast(err.message);await loadEnquiries();}finally{select.disabled=false;}});
 $("invite-user").addEventListener("click",async function(){
  var email=window.prompt("Enter the invitee's verified GitHub email address:");
  if(!email)return;
  var role=window.prompt("Choose a role: administrator, editor, author, media_manager or viewer","editor");
  if(!role)return;
  try{var result=await api("/api/users/invite",{method:"POST",body:JSON.stringify({email:email,role:role})});toast(result.message||"Invitation created.");await loadTeam();}
  catch(e){toast(e.message);}
 });
 $("content-form").addEventListener("submit",submitEditor);
 document.querySelectorAll("[data-md-prefix]").forEach(function(button){button.addEventListener("click",function(){var field=$("content-form").elements.bodyMarkdown,start=field.selectionStart,end=field.selectionEnd,selected=field.value.slice(start,end),prefix=button.dataset.mdPrefix||"",suffix=button.dataset.mdSuffix||"";field.setRangeText(prefix+selected+suffix,start,end,"select");field.focus();});});
 $("profile-form").addEventListener("submit",saveProfile);
 $("profile-rows").addEventListener("click",function(e){var b=e.target.closest("[data-profile-key]");if(!b)return;var item=(this._items||[]).find(function(x){return x.section_key===b.dataset.profileKey;});if(!item)return;var f=$("profile-form");f.elements.sectionKey.value=item.section_key;f.elements.title.value=item.title;f.elements.status.value=item.status;try{f.elements.content.value=JSON.stringify(JSON.parse(item.content_json||"{}"),null,2);}catch(_){f.elements.content.value=item.content_json||"{}";}});
 $("policy-form").addEventListener("submit",savePolicy);
 $("policy-form").elements.title.addEventListener("input",function(){var s=$("policy-form").elements.slug;if(!s.dataset.touched)s.value=this.value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,120);});
 $("policy-form").elements.slug.addEventListener("input",function(){this.dataset.touched="1";});
 $("policy-form").elements.status.addEventListener("change",function(){$("policy-schedule-field").hidden=this.value!=="scheduled";});
 $("policy-rows").addEventListener("click",function(e){var b=e.target.closest("[data-policy-id]");if(!b)return;var x=(this._items||[]).find(function(v){return v.id===b.dataset.policyId;});if(!x)return;var f=$("policy-form");f.elements.id.value=x.id;f.elements.title.value=x.title;f.elements.slug.value=x.slug;f.elements.slug.dataset.touched="1";f.elements.summary.value=x.summary||"";f.elements.bodyHtml.value=x.body_html||"";f.elements.status.value=x.status;f.elements.sortOrder.value=x.sort_order||0;$("policy-schedule-field").hidden=x.status!=="scheduled";});
 $("navigation-form").addEventListener("submit",saveNavigation);
 $("press-rows").addEventListener("click",async function(e){var b=e.target.closest("[data-press-id]");if(!b)return;try{var d=await api("/api/press/"+encodeURIComponent(b.dataset.pressId)),item=d.item;var contact=window.prompt("Media contact details:",item.media_contact||"");if(contact===null)return;await api("/api/press/"+encodeURIComponent(item.slug),{method:"PATCH",body:JSON.stringify({mediaContact:contact,attachmentMediaId:item.attachment_media_id||""})});toast("Press release details saved.");await loadPress();}catch(err){toast(err.message);}});
 $("team-rows").addEventListener("click",async function(e){var b=e.target.closest("[data-save-user]");if(!b)return;var id=b.dataset.saveUser,role=this.querySelector("[data-user-role=\""+id+"\"]").value,status=this.querySelector("[data-user-status=\""+id+"\"]").value;b.disabled=true;try{await api("/api/users/"+encodeURIComponent(id),{method:"PATCH",body:JSON.stringify({role:role,status:status})});toast("Administrator access updated.");await loadTeam();}catch(err){toast(err.message);}finally{b.disabled=false;}});
 $("content-status").addEventListener("change",updateEditorActionLabel);
 $("close-editor").addEventListener("click",closeEditor);$("cancel-editor").addEventListener("click",closeEditor);
 $("editor-modal").addEventListener("click",function(e){if(e.target===$("editor-modal"))closeEditor();});
 $("mobile-menu").hidden=false;
 $("mobile-menu").addEventListener("click",function(){setMobileNavOpen(!$("admin-shell").classList.contains("mobile-nav-open"));});
 $("mobile-backdrop").addEventListener("click",function(){setMobileNavOpen(false);});
 document.addEventListener("keydown",function(e){if(e.key!=="Escape")return;if(!$("editor-modal").hidden){closeEditor();return;}setMobileNavOpen(false);});
 $("logout-button").addEventListener("click",async function(){try{await api("/api/auth/logout",{method:"POST",body:"{}"});}catch(e){}state.csrf="";state.user=null;showLogin("You have signed out.");});
 $("content-form").elements.title.addEventListener("input",function(){if(!$("content-form").elements.slug.dataset.touched){$("content-form").elements.slug.value=this.value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,120);}});
 $("content-form").elements.slug.addEventListener("input",function(){this.dataset.touched="1";});
}
async function boot(){
 bind();
 var login=new URLSearchParams(location.search).get("login");
 var messages={"not-authorised":"This GitHub account has not been approved for CMS access.","invitation-required":"Your account is not invited. Ask the system administrator to grant access.","inactive":"This administrator account is inactive.","cancelled":"Sign-in was cancelled.","error":"Sign-in could not be completed. Please try again."};
 if(login)showLogin(messages[login]||"Sign in to continue.");
 try{
  var d=await api("/api/session");state.user=d.user;state.csrf=d.csrfToken;showApp();
  var params=new URLSearchParams(location.search),requestedView=params.get("view"),allowedViews=["dashboard","articles","pages","team","enquiries","profile","policies","navigation","press","media","drive","categories"];
  setView(allowedViews.includes(requestedView)?requestedView:"dashboard");
  if(requestedView==="articles"&&params.get("new")==="article"&&!$("new-article").hidden)loadCategories().then(function(){openEditor("article");});
 }catch(e){showLogin(messages[login]||"");}
}
document.addEventListener("DOMContentLoaded",boot);
})();