const REPOSITORY = "babsogunlade2027/babswebsite";
const STATE_COOKIE = "babs_oauth_state";
const SESSION_COOKIE = "babs_cms_session";
const SESSION_TTL = 60 * 60 * 8;
const CONTENT_BRANCH = "main";

const PUBLIC_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://raw.githubusercontent.com https://res.cloudinary.com",
  "connect-src 'self'",
  "frame-src https://*.cloudflarestream.com https://www.youtube-nocookie.com https://www.youtube.com",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "upgrade-insecure-requests"
].join("; ");

const ADMIN_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://unpkg.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://avatars.githubusercontent.com",
  "connect-src 'self' https://api.github.com https://github.com https://unpkg.com",
  "frame-src 'self' https://github.com",
  "frame-ancestors 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://github.com",
  "upgrade-insecure-requests"
].join("; ");

const ROLES = ["super_admin", "administrator", "editor", "author", "media_manager", "viewer"];
const STATES = ["draft", "in_review", "scheduled", "published", "archived"];

function headers(extra = {}) {
  return {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "X-Permitted-Cross-Domain-Policies": "none",
    "Permissions-Policy": "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=(), interest-cohort=()",
    ...extra
  };
}
function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: headers({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra })
  });
}
function text(message, status = 200, extra = {}) {
  return new Response(message, { status, headers: headers({ "Content-Type": "text/plain; charset=utf-8", ...extra }) });
}
function randomToken(bytes = 32) {
  const value = new Uint8Array(bytes);
  crypto.getRandomValues(value);
  return Array.from(value, b => b.toString(16).padStart(2, "0")).join("");
}
async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}
function cookie(request, name) {
  const raw = request.headers.get("Cookie") || "";
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i >= 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return "";
}
function cookieHeader(name, value, maxAge, path = "/") {
  return name + "=" + value + "; HttpOnly; Secure; SameSite=Lax; Path=" + path + "; Max-Age=" + maxAge;
}
function clearCookie(name, path = "/") {
  return name + "=; HttpOnly; Secure; SameSite=Lax; Path=" + path + "; Max-Age=0";
}
function originOk(request) {
  const origin = request.headers.get("Origin");
  return !!origin && origin === new URL(request.url).origin;
}
function clientId(env) { return env.GITHUB_OAUTH_CLIENT_ID || env.CLIENT_ID || ""; }
function clientSecret(env) { return env.GITHUB_OAUTH_CLIENT_SECRET || env.CLIENT_SECRET || ""; }
function allowedGithubIds(env) {
  const raw = String(env.ADMIN_GITHUB_IDS || "");
  return raw.split(",").map(x => x.trim()).filter(Boolean);
}
function clean(value, max = 5000) {
  return String(value == null ? "" : value).replace(/\u0000/g, "").trim().slice(0, max);
}
function validSlug(value) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 120;
}
function slugify(value) {
  return clean(value, 180).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120);
}
function can(user, action, resource) {
  const role = user.role;
  if (role === "super_admin") return true;
  if (resource === "users") return false;
  if (resource === "drive") return role === "administrator" || role === "media_manager";
  if (resource === "enquiries") return role === "administrator";
  if (resource === "media") return role === "administrator" || role === "media_manager" || role === "editor";
  if (resource === "settings" || resource === "navigation") return role === "administrator";
  if (action === "read") {
    if (resource === "articles") return ["administrator", "editor", "media_manager", "viewer"].includes(role);
    return ["administrator", "editor", "media_manager", "viewer"].includes(role);
  }
  if (resource === "articles") return role === "administrator" || role === "editor";
  if (resource === "pages" || resource === "policies" || resource === "press") {
    return role === "administrator" || role === "editor";
  }
  return false;
}
async function getUser(request, env) {
  if (!env.DB) return null;
  const raw = cookie(request, SESSION_COOKIE);
  if (!raw) return null;
  const tokenHash = await sha256(raw);
  const row = await env.DB.prepare(
    "SELECT u.id,u.github_user_id,u.email,u.display_name,u.role,u.status,s.id AS session_id,s.csrf_hash,s.expires_at " +
    "FROM admin_sessions s JOIN admin_users u ON u.id=s.admin_user_id " +
    "WHERE s.token_hash=? AND s.expires_at>? AND u.status='active' LIMIT 1"
  ).bind(tokenHash, new Date().toISOString()).first();
  return row || null;
}
async function requireUser(request, env) {
  const user = await getUser(request, env);
  if (!user) return { error: json({ ok: false, error: "Authentication required." }, 401) };
  return { user };
}
async function requireMutation(request, env, user) {
  if (!originOk(request)) return json({ ok: false, error: "Origin validation failed." }, 403);
  const supplied = request.headers.get("X-CSRF-Token") || "";
  if (!supplied || !user.csrf_hash || await sha256(supplied) !== user.csrf_hash) {
    return json({ ok: false, error: "Security token expired. Refresh and try again." }, 403);
  }
  return null;
}
async function audit(env, actor, action, entityType, entityId, summary) {
  await env.DB.prepare(
    "INSERT INTO activity_logs (id,actor_id,action,entity_type,entity_id,summary) VALUES (?,?,?,?,?,?)"
  ).bind(crypto.randomUUID(), actor.id, action, entityType, entityId || null, summary).run();
}
async function allowAuthAttempt(request, env) {
  if (!env.DB) return false;
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const key = await sha256(ip);
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const row = await env.DB.prepare("SELECT window_started_at,attempts FROM auth_rate_limits WHERE key_hash=?").bind(key).first();
  if (!row || now - new Date(row.window_started_at).getTime() >= windowMs) {
    await env.DB.prepare("INSERT INTO auth_rate_limits (key_hash,window_started_at,attempts) VALUES (?,?,1) ON CONFLICT(key_hash) DO UPDATE SET window_started_at=excluded.window_started_at,attempts=1,updated_at=?")
      .bind(key,new Date(now).toISOString(),new Date(now).toISOString()).run();
    return true;
  }
  if (Number(row.attempts) >= 10) return false;
  await env.DB.prepare("UPDATE auth_rate_limits SET attempts=attempts+1,updated_at=? WHERE key_hash=?")
    .bind(new Date(now).toISOString(),key).run();
  return true;
}
async function allowRateLimit(request, env, prefix, limit, windowMs) {
  if (!env.DB) return false;
  const ip=request.headers.get("CF-Connecting-IP")||"unknown";
  const key=await sha256(prefix+":"+ip);
  const now=Date.now(),nowIso=new Date(now).toISOString();
  const row=await env.DB.prepare("SELECT window_started_at,attempts FROM auth_rate_limits WHERE key_hash=?").bind(key).first();
  if(!row||now-new Date(row.window_started_at).getTime()>=windowMs){
    await env.DB.prepare("INSERT INTO auth_rate_limits (key_hash,window_started_at,attempts) VALUES (?,?,1) ON CONFLICT(key_hash) DO UPDATE SET window_started_at=excluded.window_started_at,attempts=1,updated_at=?")
      .bind(key,nowIso,nowIso).run();return true;
  }
  if(Number(row.attempts)>=limit)return false;
  await env.DB.prepare("UPDATE auth_rate_limits SET attempts=attempts+1,updated_at=? WHERE key_hash=?").bind(nowIso,key).run();
  return true;
}
async function contactRoute(request,env) {
  if(request.method!=="POST")return json({ok:false,error:"Method not allowed."},405,{Allow:"POST"});
  if(!originOk(request))return json({ok:false,error:"Origin validation failed."},403);
  if(!env.DB)return json({ok:false,error:"The enquiry service is temporarily unavailable."},503);
  const type=request.headers.get("Content-Type")||"";
  if(!type.toLowerCase().includes("application/json"))return json({ok:false,error:"Unsupported content type."},415);
  const raw=await request.text();
  if(raw.length>10000)return json({ok:false,error:"Message is too large."},413);
  let body;try{body=JSON.parse(raw);}catch{return json({ok:false,error:"Invalid submission."},400);}
  if(!body||typeof body!=="object"||Array.isArray(body))return json({ok:false,error:"Invalid submission."},400);
  if(clean(body.website,200))return json({ok:true},201);
  if(!await allowRateLimit(request,env,"contact",5,15*60*1000))return json({ok:false,error:"Too many submissions. Please try again later."},429,{"Retry-After":"900"});
  const name=clean(body.name,100),email=clean(body.email,254).toLowerCase(),phone=clean(body.phone,30),topic=clean(body.topic,100)||"General enquiry",message=clean(body.message,5000);
  if(name.length<2||!/^\S+@\S+\.\S{2,}$/.test(email)||message.length<10)return json({ok:false,error:"Please provide your name, a valid email address and a message of at least 10 characters."},422);
  const id=crypto.randomUUID(),ip=request.headers.get("CF-Connecting-IP")||"unknown";
  await env.DB.prepare("INSERT INTO enquiries (id,sender_name,sender_email,sender_phone,topic,message,status,source_ip_hash,user_agent) VALUES (?,?,?,?,?,?,?,?,?)")
    .bind(id,name,email,phone,topic,message,"unread",await sha256(ip),clean(request.headers.get("User-Agent"),300)).run();
  return json({ok:true,message:"Thank you. Your enquiry has been received."},201);
}
async function authStart(request, env) {
  if (request.method !== "GET") return text("Method not allowed", 405, { Allow: "GET" });
  if (!clientId(env)) return text("GitHub OAuth is not configured.", 503);
  if (!await allowAuthAttempt(request,env)) return text("Too many sign-in attempts. Please wait 15 minutes and try again.",429,{"Retry-After":"900"});
  const state = randomToken();
  const callback = new URL("/api/callback", new URL(request.url).origin).toString();
  const params = new URLSearchParams({
    client_id: clientId(env),
    redirect_uri: callback,
    scope: "read:user user:email",
    state
  });
  return new Response(null, {
    status: 302,
    headers: headers({
      Location: "https://github.com/login/oauth/authorize?" + params.toString(),
      "Set-Cookie": cookieHeader(STATE_COOKIE, state, 600, "/api"),
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer"
    })
  });
}
async function authCallback(request, env) {
  const url = new URL(request.url);
  const saved = cookie(request, STATE_COOKIE);
  const clearState = clearCookie(STATE_COOKIE, "/api");
  if (url.searchParams.has("error")) return new Response(null, { status: 302, headers: headers({ Location: "/admin/?login=cancelled", "Set-Cookie": clearState }) });
  const state = url.searchParams.get("state") || "";
  const code = url.searchParams.get("code") || "";
  if (!state || !saved || state !== saved || !code) return text("OAuth state validation failed.", 400, { "Set-Cookie": clearState });
  if (!env.DB || !clientId(env) || !clientSecret(env)) return text("CMS authentication is not configured.", 503, { "Set-Cookie": clearState });
  try {
    const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", "User-Agent": "BABS-CMS" },
      body: JSON.stringify({ client_id: clientId(env), client_secret: clientSecret(env), code, redirect_uri: new URL("/api/callback", url.origin).toString() })
    });
    const tokenData = await tokenResponse.json();
    if (!tokenResponse.ok || !tokenData.access_token) throw new Error("GitHub token exchange failed.");
    const apiHeaders = { Authorization: "Bearer " + tokenData.access_token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "BABS-CMS" };
    const profileResponse = await fetch("https://api.github.com/user", { headers: apiHeaders });
    if (!profileResponse.ok) throw new Error("Unable to verify GitHub account.");
    const profile = await profileResponse.json();
    let email = "";
    let verifiedEmail = false;
    const emailsResponse = await fetch("https://api.github.com/user/emails", { headers: apiHeaders });
    if (emailsResponse.ok) {
      const emails = await emailsResponse.json();
      const primary = Array.isArray(emails) ? emails.find(x => x.primary && x.verified) : null;
      if (primary) { email = primary.email; verifiedEmail = true; }
    }
    if (!email && profile.email) email = profile.email;
    const allowed = allowedGithubIds(env);
    if (!email) email = "github-" + profile.id + "@users.noreply.github.com";
    let user = await env.DB.prepare("SELECT * FROM admin_users WHERE github_user_id=? LIMIT 1").bind(String(profile.id)).first();
    if (!user) {
      const invite = verifiedEmail ? await env.DB.prepare(
        "SELECT id,role FROM admin_invites WHERE lower(email)=lower(?) AND accepted_at IS NULL AND expires_at>? ORDER BY created_at DESC LIMIT 1"
      ).bind(email,new Date().toISOString()).first() : null;
      if (invite) {
        const id = crypto.randomUUID();
        await env.DB.prepare(
          "INSERT INTO admin_users (id,github_user_id,email,display_name,role,status) VALUES (?,?,?,?,?,?)"
        ).bind(id,String(profile.id),email,clean(profile.name || profile.login,120),invite.role,"active").run();
        await env.DB.prepare("UPDATE admin_invites SET accepted_at=? WHERE id=?").bind(new Date().toISOString(),invite.id).run();
        user = await env.DB.prepare("SELECT * FROM admin_users WHERE id=?").bind(id).first();
      } else if (allowed.includes(String(profile.id))) {
        const root = await env.DB.prepare("SELECT id FROM admin_users WHERE role='super_admin' AND status='active' LIMIT 1").first();
        if (root) return new Response(null, { status: 302, headers: headers({ Location: "/admin/?login=invitation-required", "Set-Cookie": clearState }) });
        const id = crypto.randomUUID();
        await env.DB.prepare(
          "INSERT INTO admin_users (id,github_user_id,email,display_name,role,status) VALUES (?,?,?,?,?,?)"
        ).bind(id,String(profile.id),email,clean(profile.name || profile.login,120),"super_admin","active").run();
        user = await env.DB.prepare("SELECT * FROM admin_users WHERE id=?").bind(id).first();
      } else {
        return new Response(null, { status: 302, headers: headers({ Location: "/admin/?login=not-authorised", "Set-Cookie": clearState }) });
      }
    }
    if (!user || user.status !== "active") return new Response(null, { status: 302, headers: headers({ Location: "/admin/?login=inactive", "Set-Cookie": clearState }) });
    const sessionToken = randomToken();
    const csrfToken = randomToken();
    const expires = new Date(Date.now() + SESSION_TTL * 1000).toISOString();
    await env.DB.prepare(
      "INSERT INTO admin_sessions (id,admin_user_id,token_hash,csrf_hash,expires_at) VALUES (?,?,?,?,?)"
    ).bind(crypto.randomUUID(), user.id, await sha256(sessionToken), await sha256(csrfToken), expires).run();
    await env.DB.prepare("UPDATE admin_users SET last_login_at=?,updated_at=? WHERE id=?")
      .bind(new Date().toISOString(), new Date().toISOString(), user.id).run();
    await env.DB.prepare(
      "INSERT INTO activity_logs (id,actor_id,action,entity_type,summary) VALUES (?,?,?,?,?)"
    ).bind(crypto.randomUUID(), user.id, "login", "session", "Administrator signed in.").run();
    const out = new Response(null, {
      status: 302,
      headers: headers({ Location: user.role === "author" ? "/contribute/" : "/admin/", "Cache-Control": "no-store" })
    });
    out.headers.append("Set-Cookie", cookieHeader(SESSION_COOKIE, sessionToken, SESSION_TTL));
    out.headers.append("Set-Cookie", clearState);
    return out;
  } catch (error) {
    return new Response(null, { status: 302, headers: headers({ Location: "/admin/?login=error", "Set-Cookie": clearState }) });
  }
}
async function sessionRoute(request, env) {
  const auth = await requireUser(request, env);
  if (auth.error) return auth.error;
  const csrf = randomToken();
  await env.DB.prepare("UPDATE admin_sessions SET csrf_hash=?,last_seen_at=? WHERE id=?")
    .bind(await sha256(csrf), new Date().toISOString(), auth.user.session_id).run();
  return json({
    ok: true,
    user: { id: auth.user.id, email: auth.user.email, displayName: auth.user.display_name, role: auth.user.role },
    csrfToken: csrf
  });
}
async function logoutRoute(request, env) {
  const auth = await requireUser(request, env);
  if (auth.error) return auth.error;
  const failure = await requireMutation(request, env, auth.user);
  if (failure) return failure;
  await env.DB.prepare("DELETE FROM admin_sessions WHERE id=?").bind(auth.user.session_id).run();
  await audit(env, auth.user, "logout", "session", auth.user.session_id, "Administrator signed out.");
  return json({ ok: true }, 200, { "Set-Cookie": clearCookie(SESSION_COOKIE) });
}
async function dashboardRoute(request, env, user) {
  const queries = [
    ["articles", "SELECT COUNT(*) AS n FROM articles"],
    ["publishedArticles", "SELECT COUNT(*) AS n FROM articles WHERE status='published'"],
    ["draftArticles", "SELECT COUNT(*) AS n FROM articles WHERE status='draft'"],
    ["scheduledArticles", "SELECT COUNT(*) AS n FROM articles WHERE status='scheduled'"],
    ["pages", "SELECT COUNT(*) AS n FROM pages"],
    ["publishedPages", "SELECT COUNT(*) AS n FROM pages WHERE status='published'"],
    ["media", "SELECT COUNT(*) AS n FROM media"],
    ["enquiries", "SELECT COUNT(*) AS n FROM enquiries WHERE status IN ('unread','read','in_progress')"],
    ["unreadEnquiries", "SELECT COUNT(*) AS n FROM enquiries WHERE status='unread'"]
  ];
  const values = await Promise.all(queries.map(async ([key, sql]) => {
    const row = await env.DB.prepare(sql).first();
    return [key, Number(row?.n || 0)];
  }));
  const recent = await env.DB.prepare(
    "SELECT l.id,l.action,l.entity_type,l.summary,l.created_at,u.display_name FROM activity_logs l LEFT JOIN admin_users u ON u.id=l.actor_id ORDER BY l.created_at DESC LIMIT 8"
  ).all();
  return json({ ok: true, stats: Object.fromEntries(values), recentActivity: recent.results || [] });
}
async function listArticles(request, env) {
  const url = new URL(request.url);
  const status = url.searchParams.get("status") || "";
  const q = clean(url.searchParams.get("q"), 100);
  let sql = "SELECT a.id,a.title,a.slug,a.excerpt,a.status,a.published_at,a.scheduled_at,a.created_at,a.updated_at,c.name AS category_name,u.display_name AS author_name FROM articles a LEFT JOIN categories c ON c.id=a.category_id LEFT JOIN admin_users u ON u.id=a.author_id WHERE 1=1";
  const params = [];
  if (STATES.includes(status)) { sql += " AND a.status=?"; params.push(status); }
  if (q) { sql += " AND (a.title LIKE ? OR a.excerpt LIKE ?)"; params.push("%"+q+"%","%"+q+"%"); }
  sql += " ORDER BY COALESCE(a.published_at,a.updated_at,a.created_at) DESC LIMIT 200";
  const result = await env.DB.prepare(sql).bind(...params).all();
  return json({ ok: true, items: result.results || [] });
}
async function saveArticle(request, env, user, id = null) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "Invalid article payload." }, 400);
  const title = clean(body.title, 180);
  const excerpt = clean(body.excerpt, 500);
  const bodyMarkdown = clean(body.bodyMarkdown, 50000);
  const seoTitle = clean(body.seoTitle,180);
  const metaDescription = clean(body.metaDescription,300);
  const canonicalUrl = clean(body.canonicalUrl,500);
  if(canonicalUrl){try{const parsed=new URL(canonicalUrl);if(parsed.protocol!=="https:")throw new Error();}catch{return json({ok:false,error:"Canonical URL must be a valid HTTPS URL."},422);}}
  const ogImageMediaId = clean(body.ogImageMediaId,80) || null;
  if(ogImageMediaId && !await env.DB.prepare("SELECT id FROM media WHERE id=?").bind(ogImageMediaId).first())return json({ok:false,error:"Choose a valid media-library image."},422);
  const slug = slugify(body.slug || title);
  let status = STATES.includes(body.status) ? body.status : "draft";
  if (user.role === "author") status = "draft";
  if (title.length < 3 || !validSlug(slug)) return json({ ok: false, error: "Enter a valid title and URL slug." }, 422);
  const slugOwner=await env.DB.prepare("SELECT id FROM articles WHERE slug=?").bind(slug).first();
  if(slugOwner && slugOwner.id!==id)return json({ok:false,error:"That URL slug is already in use. Choose a different slug."},409);
  if (!bodyMarkdown) return json({ ok: false, error: "Article body is required." }, 422);
  let scheduledAt=null;
  if(status==="scheduled"){
    const parsed=body.scheduledAt?new Date(body.scheduledAt):null;
    if(!parsed||Number.isNaN(parsed.getTime())||parsed.getTime()<=Date.now())return json({ok:false,error:"Choose a valid future publication date and time."},422);
    scheduledAt=parsed.toISOString();
  }
  const categoryId = clean(body.categoryId, 80) || null;
  if (categoryId) {
    const category = await env.DB.prepare("SELECT id FROM categories WHERE id=?").bind(categoryId).first();
    if (!category) return json({ ok: false, error: "Choose a valid category." }, 422);
  }
  const now = new Date().toISOString();
  if (id) {
    const existing = await env.DB.prepare("SELECT id,author_id FROM articles WHERE id=?").bind(id).first();
    if (!existing) return json({ ok: false, error: "Article not found." }, 404);
    if (user.role === "author" && existing.author_id !== user.id) return json({ ok: false, error: "You can only edit your own articles." }, 403);
    const publishedAt = status === "published" ? now : null;
    await env.DB.prepare(
      "UPDATE articles SET title=?,slug=?,excerpt=?,body_markdown=?,category_id=?,status=?,seo_title=?,meta_description=?,canonical_url=?,og_image_media_id=?,published_at=COALESCE(?,published_at),scheduled_at=?,updated_at=? WHERE id=?"
    ).bind(title,slug,excerpt,bodyMarkdown,categoryId,status,seoTitle,metaDescription,canonicalUrl,ogImageMediaId,publishedAt,scheduledAt,now,id).run();
    await audit(env,user,"update","article",id,"Updated article: "+title);
    return json({ ok: true, id });
  }
  const newId = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO articles (id,title,slug,excerpt,body_markdown,category_id,status,author_id,seo_title,meta_description,canonical_url,og_image_media_id,published_at,scheduled_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)"
  ).bind(newId,title,slug,excerpt,bodyMarkdown,categoryId,status,user.id,seoTitle,metaDescription,canonicalUrl,ogImageMediaId,status==="published"?now:null,scheduledAt).run();
  await audit(env,user,"create","article",newId,"Created article: "+title);
  return json({ ok: true, id: newId }, 201);
}
async function listContributions(env, user) {
  const result = await env.DB.prepare(
    "SELECT a.id,a.title,a.slug,a.excerpt,a.body_markdown,a.status,a.created_at,a.updated_at,c.slug AS category_slug,p.media_contact " +
    "FROM articles a LEFT JOIN categories c ON c.id=a.category_id LEFT JOIN press_releases p ON p.article_id=a.id " +
    "WHERE a.author_id=? ORDER BY a.updated_at DESC LIMIT 100"
  ).bind(user.id).all();
  return json({ ok: true, items: result.results || [] });
}
async function saveContribution(request, env, user, id = null) {
  if (user.role !== "author") return json({ ok: false, error: "Contributor access required." }, 403);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "Invalid submission." }, 400);
  const contentType = clean(body.contentType, 30);
  if (!["press_release", "announcement"].includes(contentType)) return json({ ok: false, error: "Choose a press release or announcement." }, 422);
  const title = clean(body.title, 180);
  const excerpt = clean(body.excerpt, 500);
  const bodyMarkdown = clean(body.bodyMarkdown, 50000);
  const mediaContact = clean(body.mediaContact, 300);
  if (title.length < 3 || !bodyMarkdown) return json({ ok: false, error: "A headline and full content are required." }, 422);
  const categorySlug = contentType === "press_release" ? "press-releases" : "news-and-updates";
  const category = await env.DB.prepare("SELECT id FROM categories WHERE slug=?").bind(categorySlug).first();
  if (!category) return json({ ok: false, error: "The editorial category is not configured." }, 503);
  const now = new Date().toISOString();
  if (id) {
    const existing = await env.DB.prepare("SELECT id,status FROM articles WHERE id=? AND author_id=?").bind(id, user.id).first();
    if (!existing) return json({ ok: false, error: "Submission not found." }, 404);
    if (["published", "archived"].includes(existing.status)) return json({ ok: false, error: "Published or archived submissions can no longer be edited." }, 403);
    await env.DB.prepare(
      "UPDATE articles SET title=?,excerpt=?,body_markdown=?,category_id=?,status='in_review',scheduled_at=NULL,updated_at=? WHERE id=? AND author_id=?"
    ).bind(title, excerpt, bodyMarkdown, category.id, now, id, user.id).run();
    if (contentType === "press_release") {
      await env.DB.prepare("INSERT INTO press_releases (id,article_id,media_contact) VALUES (?,?,?) ON CONFLICT(article_id) DO UPDATE SET media_contact=excluded.media_contact")
        .bind(crypto.randomUUID(), id, mediaContact).run();
    } else {
      await env.DB.prepare("DELETE FROM press_releases WHERE article_id=?").bind(id).run();
    }
    await audit(env, user, "resubmit", "article", id, "Resubmitted content for editorial review: " + title);
    return json({ ok: true, id });
  }
  const slug = slugify(title) + "-" + randomToken(3);
  const newId = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO articles (id,title,slug,excerpt,body_markdown,category_id,status,author_id) VALUES (?,?,?,?,?,?,?,?)"
  ).bind(newId, title, slug, excerpt, bodyMarkdown, category.id, "in_review", user.id).run();
  if (contentType === "press_release") {
    await env.DB.prepare("INSERT INTO press_releases (id,article_id,media_contact) VALUES (?,?,?)")
      .bind(crypto.randomUUID(), newId, mediaContact).run();
  }
  await audit(env, user, "submit", "article", newId, "Submitted content for editorial review: " + title);
  return json({ ok: true, id: newId }, 201);
}
async function listPages(request, env) {
  const result = await env.DB.prepare(
    "SELECT id,title,slug,excerpt,status,show_in_navigation,created_at,updated_at,published_at FROM pages ORDER BY updated_at DESC LIMIT 200"
  ).all();
  return json({ ok: true, items: result.results || [] });
}
async function savePage(request, env, user, id = null) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "Invalid page payload." }, 400);
  const title = clean(body.title, 180);
  const excerpt = clean(body.excerpt, 500);
  const bodyMarkdown = clean(body.bodyMarkdown, 50000);
  const seoTitle = clean(body.seoTitle,180);
  const metaDescription = clean(body.metaDescription,300);
  const canonicalUrl = clean(body.canonicalUrl,500);
  if(canonicalUrl){try{const parsed=new URL(canonicalUrl);if(parsed.protocol!=="https:")throw new Error();}catch{return json({ok:false,error:"Canonical URL must be a valid HTTPS URL."},422);}}
  const ogImageMediaId = clean(body.ogImageMediaId,80) || null;
  if(ogImageMediaId && !await env.DB.prepare("SELECT id FROM media WHERE id=?").bind(ogImageMediaId).first())return json({ok:false,error:"Choose a valid media-library image."},422);
  const slug = slugify(body.slug || title);
  const status = STATES.includes(body.status) ? body.status : "draft";
  if (title.length < 3 || !validSlug(slug) || !bodyMarkdown) return json({ ok: false, error: "Enter a valid title, slug and page content." }, 422);
  const slugOwner=await env.DB.prepare("SELECT id FROM pages WHERE slug=?").bind(slug).first();
  if(slugOwner && slugOwner.id!==id)return json({ok:false,error:"That URL slug is already in use. Choose a different slug."},409);
  let scheduledAt=null;
  if(status==="scheduled"){
    const parsed=body.scheduledAt?new Date(body.scheduledAt):null;
    if(!parsed||Number.isNaN(parsed.getTime())||parsed.getTime()<=Date.now())return json({ok:false,error:"Choose a valid future publication date and time."},422);
    scheduledAt=parsed.toISOString();
  }
  const nav = body.showInNavigation === true ? 1 : 0;
  const now = new Date().toISOString();
  if (id) {
    const existing = await env.DB.prepare("SELECT id FROM pages WHERE id=?").bind(id).first();
    if (!existing) return json({ ok: false, error: "Page not found." }, 404);
    await env.DB.prepare(
      "UPDATE pages SET title=?,slug=?,excerpt=?,body_markdown=?,status=?,show_in_navigation=?,seo_title=?,meta_description=?,canonical_url=?,og_image_media_id=?,published_at=CASE WHEN ?='published' THEN COALESCE(published_at,?) ELSE published_at END,scheduled_at=?,updated_at=? WHERE id=?"
    ).bind(title,slug,excerpt,bodyMarkdown,status,nav,seoTitle,metaDescription,canonicalUrl,ogImageMediaId,status,now,scheduledAt,now,id).run();
    await audit(env,user,"update","page",id,"Updated page: "+title);
    return json({ ok: true, id });
  }
  const newId = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO pages (id,title,slug,excerpt,body_markdown,status,show_in_navigation,author_id,seo_title,meta_description,canonical_url,og_image_media_id,published_at,scheduled_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)"
  ).bind(newId,title,slug,excerpt,bodyMarkdown,status,nav,user.id,seoTitle,metaDescription,canonicalUrl,ogImageMediaId,status==="published"?now:null,scheduledAt).run();
  await audit(env,user,"create","page",newId,"Created page: "+title);
  return json({ ok: true, id: newId }, 201);
}
async function publicArticles(env) {
  const result = await env.DB.prepare(
    "SELECT a.title,a.slug,a.excerpt AS summary,a.body_markdown AS body,a.published_at AS iso,c.name AS category FROM articles a LEFT JOIN categories c ON c.id=a.category_id WHERE a.status='published' AND (a.scheduled_at IS NULL OR a.scheduled_at<=?) ORDER BY a.published_at DESC LIMIT 100"
  ).bind(new Date().toISOString()).all();
  const items = (result.results || []).map(a => ({
    title: a.title, slug: a.slug, summary: a.summary || "", body: a.body || "",
    iso: a.iso || "", date: a.iso ? new Date(a.iso).toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"}) : "",
    type: a.category === "Press Releases" ? "Press Release" : "News Report"
  }));
  return json({ ok: true, items }, 200, { "Cache-Control": "public, max-age=60, s-maxage=60" });
}

const MEDIA_LIMITS = { image: 10 * 1024 * 1024, video: 50 * 1024 * 1024, document: 20 * 1024 * 1024 };
const MEDIA_TYPES = {
  "image/jpeg": { kind: "image", ext: "jpg" }, "image/png": { kind: "image", ext: "png" },
  "image/webp": { kind: "image", ext: "webp" }, "image/gif": { kind: "image", ext: "gif" },
  "image/avif": { kind: "image", ext: "avif" }, "video/mp4": { kind: "video", ext: "mp4" },
  "video/webm": { kind: "video", ext: "webm" }, "application/pdf": { kind: "document", ext: "pdf" }
};
function mediaSignature(bytes, mime) {
  const ascii = (start, length) => String.fromCharCode(...bytes.slice(start, start + length));
  if (mime === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mime === "image/png") return ascii(1,3) === "PNG" && bytes[0] === 0x89;
  if (mime === "image/gif") return ascii(0,6) === "GIF87a" || ascii(0,6) === "GIF89a";
  if (mime === "image/webp") return ascii(0,4) === "RIFF" && ascii(8,4) === "WEBP";
  if (mime === "image/avif") return ascii(4,4) === "ftyp" && ["avif","avis"].includes(ascii(8,4));
  if (mime === "video/mp4") return ascii(4,4) === "ftyp";
  if (mime === "video/webm") return bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  if (mime === "application/pdf") return ascii(0,5) === "%PDF-";
  return false;
}
function mediaDimensions(bytes, mime) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    if (mime === "image/png" && bytes.length >= 24) return { width: view.getUint32(16), height: view.getUint32(20) };
    if (mime === "image/gif" && bytes.length >= 10) return { width: view.getUint16(6, true), height: view.getUint16(8, true) };
    if (mime === "image/webp" && bytes.length >= 30 && String.fromCharCode(...bytes.slice(12,16)) === "VP8X") {
      return { width: 1 + bytes[24] + (bytes[25] << 8) + (bytes[26] << 16), height: 1 + bytes[27] + (bytes[28] << 8) + (bytes[29] << 16) };
    }
    if (mime === "image/jpeg" && bytes.length > 4) {
      let offset = 2;
      while (offset + 9 < bytes.length) {
        if (bytes[offset] !== 0xff) { offset++; continue; }
        const marker = bytes[offset + 1], length = view.getUint16(offset + 2);
        if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)) {
          return { width: view.getUint16(offset + 7), height: view.getUint16(offset + 5) };
        }
        if (length < 2) break;
        offset += 2 + length;
      }
    }
  } catch (_) {}
  return { width: null, height: null };
}
async function serveMedia(request, env, key) {
  if (!env.MEDIA) return text("Media storage is unavailable.", 503, { "Cache-Control": "no-store" });
  let object;
  try { object = await env.MEDIA.get(key); } catch (_) { return text("Media storage is temporarily unavailable.", 503); }
  if (!object) return text("Media not found.", 404, { "Cache-Control": "public, max-age=60" });
  const h = new Headers();
  object.writeHttpMetadata(h);
  h.set("Content-Type", object.httpMetadata && object.httpMetadata.contentType || "application/octet-stream");
  h.set("Cache-Control", "public, max-age=31536000, immutable");
  h.set("X-Content-Type-Options", "nosniff");
  h.set("Content-Disposition", "inline");
  if (object.httpEtag) h.set("ETag", object.httpEtag);
  if (request.method === "HEAD") return new Response(null, { status: 200, headers: h });
  return new Response(object.body, { status: 200, headers: h });
}


const DRIVE_MAX_BYTES = 25 * 1024 * 1024;
const DRIVE_TYPES = {pdf:"application/pdf",doc:"application/msword",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",xls:"application/vnd.ms-excel",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",ppt:"application/vnd.ms-powerpoint",pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",txt:"text/plain",csv:"text/csv",rtf:"application/rtf",odt:"application/vnd.oasis.opendocument.text",ods:"application/vnd.oasis.opendocument.spreadsheet",odp:"application/vnd.oasis.opendocument.presentation"};
function driveFolderPath(value){const raw=clean(value,240).replace(/\\/g,"/").replace(/^\/+|\/+$/g,"");if(!raw)return "";const parts=raw.split("/");if(parts.some(p=>!p||p==="."||p===".."||!/^[a-zA-Z0-9 _.-]{1,60}$/.test(p)))return null;return parts.join("/");}
function driveFileName(value){return clean(value,180).replace(/[\/\\]/g,"_").replace(/[^a-zA-Z0-9._ -]/g,"_").replace(/\s+/g,"-").slice(0,160)||"document";}
function validDriveSignature(bytes,ext){const s=(a,n)=>String.fromCharCode(...bytes.slice(a,a+n));if(ext==="pdf")return s(0,5)==="%PDF-";if(["docx","xlsx","pptx","odt","ods","odp"].includes(ext))return bytes[0]===0x50&&bytes[1]===0x4b&&bytes[2]===0x03&&bytes[3]===0x04;if(["doc","xls","ppt"].includes(ext))return bytes.length>=8&&bytes[0]===0xd0&&bytes[1]===0xcf&&bytes[2]===0x11&&bytes[3]===0xe0;if(ext==="rtf")return s(0,5)==="{\\rtf";if(["txt","csv"].includes(ext))return !bytes.slice(0,Math.min(bytes.length,8192)).includes(0);return false;}
async function driveDownloadResponse(env,item){if(!env.MEDIA)return text("Document storage is unavailable.",503);const object=await env.MEDIA.get(item.object_key);if(!object)return text("Document not found.",404);const h=new Headers();h.set("Content-Type",item.mime_type||"application/octet-stream");h.set("Content-Disposition","attachment; filename=\""+item.original_filename.replace(/["\\\r\n]/g,"_")+"\"; filename*=UTF-8''"+encodeURIComponent(item.original_filename));h.set("Cache-Control","private, no-store, max-age=0");h.set("X-Content-Type-Options","nosniff");h.set("Content-Security-Policy","default-src 'none'; sandbox");if(object.httpEtag)h.set("ETag",object.httpEtag);return new Response(object.body,{status:200,headers:h});}
async function sharedDriveFile(request,env,token){if(request.method!=="GET")return text("Method not allowed.",405,{Allow:"GET"});if(!env.DB||!env.MEDIA)return text("Document sharing is unavailable.",503);const hash=await sha256(token);const item=await env.DB.prepare("SELECT f.id,f.object_key,f.original_filename,f.mime_type,s.expires_at FROM drive_shares s JOIN drive_files f ON f.id=s.file_id WHERE s.token_hash=? LIMIT 1").bind(hash).first();if(!item)return text("This sharing link is invalid or revoked.",404);if(item.expires_at&&new Date(item.expires_at).getTime()<Date.now())return text("This sharing link has expired.",410);return driveDownloadResponse(env,item);}

async function api(request, env) {
  const path = new URL(request.url).pathname;
  if (path === "/api/auth") return authStart(request, env);
  if (path === "/api/callback") return authCallback(request, env);
  if (path === "/api/public/articles" && request.method === "GET") return publicArticles(env);
  if (path === "/api/public/volunteer" && request.method === "POST") {
    if(!env.DB)return json({ok:false,error:"Volunteer registration is unavailable."},503);
    if(!originOk(request))return json({ok:false,error:"Origin validation failed."},403);
    if(!await allowRateLimit(request,env,"crm-volunteer",3,60*60*1000))return json({ok:false,error:"Too many submissions. Please try again later."},429,{"Retry-After":"3600"});
    const body=await request.json().catch(()=>null);
    if(body&&typeof body.website==="string"&&body.website.trim())return json({ok:true,message:"Your registration has been received."},201);
    const name=clean(body&&body.fullName,120),phone=clean(body&&body.phone,40),email=clean(body&&body.email,180),community=clean(body&&body.community,100),availability=clean(body&&body.availability,200),interests=clean(body&&body.interests,500);
    if(!name||!phone||!(body&&body.consentContact===true))return json({ok:false,error:"Name, phone number and consent to be contacted are required."},422);
    await env.DB.prepare("INSERT INTO crm_volunteers (id,full_name,email,phone,community,availability,interests,consent_contact) VALUES (?,?,?,?,?,?,?,1)").bind(crypto.randomUUID(),name,email||null,phone,community||null,availability||null,interests||null).run();
    return json({ok:true,message:"Your volunteer registration has been received."},201);
  }
  if (path === "/api/public/broadcast" && request.method === "GET") {
    if (!env.DB) return json({ok:true,item:{live:false,title:"BABS Live",description:"Broadcast status is not configured."}},200,{"Cache-Control":"no-store"});
    const row=await env.DB.prepare("SELECT enabled,broadcast_provider,youtube_video_id,live_input_uid,playback_uid,customer_subdomain,title,description,scheduled_at FROM broadcast_settings WHERE id=1").first();
    let live=false;
    const provider=row&&row.broadcast_provider||"youtube";
    if(row && Number(row.enabled)===1 && provider==="youtube" && /^[A-Za-z0-9_-]{11}$/.test(row.youtube_video_id||"")) live=true;
    if(row && Number(row.enabled)===1 && provider==="cloudflare" && row.live_input_uid && env.CF_STREAM_API_TOKEN && env.CF_STREAM_ACCOUNT_ID) {
      try {
        const response=await fetch("https://api.cloudflare.com/client/v4/accounts/"+encodeURIComponent(env.CF_STREAM_ACCOUNT_ID)+"/stream/live_inputs/"+encodeURIComponent(row.live_input_uid),{headers:{Authorization:"Bearer "+env.CF_STREAM_API_TOKEN}});
        if(response.ok){const payload=await response.json();const state=payload.result&&payload.result.status;live=state==="connected"||state==="reconnected";}
      } catch(e) { live=false; }
    }
    return json({ok:true,item:{live,provider,youtubeVideoId:live&&provider==="youtube"?row.youtube_video_id:null,playbackUid:live&&provider==="cloudflare"?row.playback_uid:null,customerSubdomain:row.customer_subdomain||"",title:row.title||"BABS Live",description:row.description||"Live updates and public programmes",scheduledAt:row.scheduled_at||null}},200,{"Cache-Control":"no-store"});
  }
  if (path === "/api/public/events" && request.method === "GET") {
    if(!env.DB)return json({ok:true,items:[]});
    const result=await env.DB.prepare("SELECT id,title,description,venue,community,starts_at,ends_at FROM crm_events WHERE status='published' AND starts_at>=? ORDER BY starts_at LIMIT 20").bind(new Date().toISOString()).all();
    return json({ok:true,items:result.results||[]},200,{"Cache-Control":"public, max-age=60, s-maxage=60"});
  }
  if (path === "/api/public/constituency-contact" && request.method === "POST") {
    if(!env.DB)return json({ok:false,error:"Contact service unavailable."},503);
    if(!originOk(request))return json({ok:false,error:"Origin validation failed."},403);
    if(!await allowRateLimit(request,env,"crm-contact",5,60*60*1000))return json({ok:false,error:"Too many submissions. Please try again later."},429,{"Retry-After":"3600"});
    const body=await request.json().catch(()=>null);
    if(body&&typeof body.website==="string"&&body.website.trim())return json({ok:true,message:"Your message has been received."},201);
    const name=clean(body&&body.fullName,120),email=clean(body&&body.email,180),phone=clean(body&&body.phone,40),community=clean(body&&body.community,100),message=clean(body&&body.message,2000),type=clean(body&&body.enquiryType,40);
    if(!name||!message||!(body&&body.consentContact===true))return json({ok:false,error:"Name, message and consent to be contacted are required."},422);
    await env.DB.prepare("INSERT INTO crm_contacts (id,full_name,email,phone,community,enquiry_type,message,consent_contact) VALUES (?,?,?,?,?,?,?,1)").bind(crypto.randomUUID(),name,email||null,phone||null,community||null,type||"general",message).run();
    return json({ok:true,message:"Your message has been received."},201);
  }
  if (path === "/api/public/navigation" && request.method === "GET") {
    const menu=env.DB?await env.DB.prepare("SELECT id FROM navigation_menus WHERE menu_key='primary'").first():null;
    const result=menu?await env.DB.prepare("SELECT label,url,target FROM navigation_items WHERE menu_id=? AND visible=1 ORDER BY sort_order,id").bind(menu.id).all():{results:[]};
    return json({ok:true,items:result.results||[]},200,{"Cache-Control":"public, max-age=120, s-maxage=120"});
  }
  if (path === "/api/public/profile" && request.method === "GET") {
    const result=env.DB?await env.DB.prepare("SELECT section_key,title,content_json,updated_at FROM profile_sections WHERE status='published' ORDER BY section_key").all():{results:[]};
    return json({ok:true,items:result.results||[]},200,{"Cache-Control":"public, max-age=120, s-maxage=120"});
  }
  if (path === "/api/public/policies" && request.method === "GET") {
    const result=env.DB?await env.DB.prepare("SELECT title,slug,summary,body_html,sort_order,published_at FROM policy_priorities WHERE status='published' AND (scheduled_at IS NULL OR scheduled_at<=?) ORDER BY sort_order,created_at").bind(new Date().toISOString()).all():{results:[]};
    return json({ok:true,items:result.results||[]},200,{"Cache-Control":"public, max-age=120, s-maxage=120"});
  }
  if (path === "/api/contact") return contactRoute(request,env);
  if (path === "/api/session" && request.method === "GET") return sessionRoute(request, env);
  if (path === "/api/contributions" && request.method === "GET") {
    const auth = await requireUser(request, env); if (auth.error) return auth.error;
    if (auth.user.role !== "author") return json({ ok: false, error: "Contributor access required." }, 403);
    return listContributions(env, auth.user);
  }
  if (path === "/api/contributions" && request.method === "POST") {
    const auth = await requireUser(request, env); if (auth.error) return auth.error;
    const fail = await requireMutation(request, env, auth.user); if (fail) return fail;
    return saveContribution(request, env, auth.user);
  }
  const contributionMatch = path.match(/^\/api\/contributions\/([0-9a-f-]+)$/i);
  if (contributionMatch && request.method === "PUT") {
    const auth = await requireUser(request, env); if (auth.error) return auth.error;
    const fail = await requireMutation(request, env, auth.user); if (fail) return fail;
    return saveContribution(request, env, auth.user, contributionMatch[1]);
  }
  if (!env.DB) return json({ ok: false, error: "CMS database binding is unavailable." }, 503);
  const auth = await requireUser(request, env);
  if (auth.error) return auth.error;
  const user = auth.user;

  if (path === "/api/admin/media" && request.method === "GET") {
    if (!can(user, "read", "media")) return json({ ok: false, error: "Forbidden." }, 403);
    const result = await env.DB.prepare("SELECT id,object_key,original_filename,mime_type,media_kind,size_bytes,width,height,alt_text,caption,uploaded_by,created_at FROM media ORDER BY created_at DESC LIMIT 500").all();
    return json({ ok: true, items: (result.results || []).map(item => ({ ...item, public_url: "/media/" + item.object_key })) });
  }
  if (path === "/api/admin/media" && request.method === "POST") {
    if (!can(user, "create", "media")) return json({ ok: false, error: "Forbidden." }, 403);
    const fail = await requireMutation(request, env, user); if (fail) return fail;
    if (!env.MEDIA) return json({ ok: false, error: "R2 media binding is unavailable." }, 503);
    const form = await request.formData().catch(() => null);
    const file = form && form.get("file");
    if (!file || typeof file.arrayBuffer !== "function" || !file.size) return json({ ok: false, error: "Choose a non-empty file to upload." }, 422);
    const type = MEDIA_TYPES[file.type];
    if (!type) return json({ ok: false, error: "Unsupported file type. Upload JPEG, PNG, WebP, GIF, AVIF, MP4, WebM or PDF." }, 415);
    if (file.size > MEDIA_LIMITS[type.kind]) return json({ ok: false, error: "File exceeds the " + (MEDIA_LIMITS[type.kind] / 1024 / 1024) + " MB limit for this media type." }, 413);
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!mediaSignature(bytes, file.type)) return json({ ok: false, error: "The file content does not match its declared MIME type." }, 415);
    const original = clean(file.name, 180).replace(/[\/\\]/g, "_").replace(/[^a-zA-Z0-9._ -]/g, "_").replace(/\s+/g, "-") || ("upload." + type.ext);
    const now = new Date(), id = crypto.randomUUID();
    const objectKey = now.getUTCFullYear() + "/" + String(now.getUTCMonth() + 1).padStart(2, "0") + "/" + id + "-" + original;
    const dimensions = type.kind === "image" ? mediaDimensions(bytes, file.type) : { width: null, height: null };
    try {
      await env.MEDIA.put(objectKey, bytes, { httpMetadata: { contentType: file.type, cacheControl: "public, max-age=31536000, immutable" }, customMetadata: { originalFilename: original, mediaId: id } });
      await env.DB.prepare("INSERT INTO media (id,object_key,original_filename,mime_type,media_kind,size_bytes,width,height,uploaded_by) VALUES (?,?,?,?,?,?,?,?,?)")
        .bind(id, objectKey, original, file.type, type.kind, file.size, dimensions.width, dimensions.height, user.id).run();
    } catch (_) {
      try { await env.MEDIA.delete(objectKey); } catch (_) {}
      return json({ ok: false, error: "The media upload could not be saved. Please try again." }, 500);
    }
    await audit(env, user, "upload", "media", id, "Uploaded media: " + original);
    return json({ ok: true, item: { id, object_key: objectKey, original_filename: original, mime_type: file.type, media_kind: type.kind, size_bytes: file.size, width: dimensions.width, height: dimensions.height, uploaded_by: user.id, created_at: now.toISOString(), public_url: "/media/" + objectKey } }, 201);
  }
  const mediaMatch = path.match(/^\/api\/admin\/media\/([0-9a-f-]{36})$/i);
  if (mediaMatch && request.method === "DELETE") {
    if (!can(user, "delete", "media")) return json({ ok: false, error: "Forbidden." }, 403);
    const fail = await requireMutation(request, env, user); if (fail) return fail;
    if (!env.MEDIA) return json({ ok: false, error: "R2 media binding is unavailable." }, 503);
    const item = await env.DB.prepare("SELECT id,object_key,original_filename FROM media WHERE id=?").bind(mediaMatch[1]).first();
    if (!item) return json({ ok: false, error: "Media item not found." }, 404);
    try { await env.MEDIA.delete(item.object_key); }
    catch (_) { return json({ ok: false, error: "The stored media object could not be deleted." }, 502); }
    await env.DB.prepare("DELETE FROM media WHERE id=?").bind(item.id).run();
    await audit(env, user, "delete", "media", item.id, "Deleted media: " + item.original_filename);
    return json({ ok: true });
  }


  if (path === "/api/admin/drive" && request.method === "GET") {
    if (!can(user,"read","drive")) return json({ok:false,error:"Forbidden."},403);
    const folder=driveFolderPath(new URL(request.url).searchParams.get("folder")||"");
    if(folder===null)return json({ok:false,error:"Invalid folder path."},422);
    const files=await env.DB.prepare("SELECT id,original_filename,mime_type,size_bytes,folder_path,uploaded_by,created_at FROM drive_files WHERE folder_path=? ORDER BY created_at DESC LIMIT 500").bind(folder).all();
    const folders=await env.DB.prepare("SELECT folder_path FROM drive_folders ORDER BY folder_path").all();
    return json({ok:true,items:files.results||[],folders:(folders.results||[]).map(x=>x.folder_path)});
  }
  if (path === "/api/admin/drive/folders" && request.method === "POST") {
    if(!can(user,"create","drive"))return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    const body=await request.json().catch(()=>null),folder=driveFolderPath(body&&body.folderPath);
    if(!folder)return json({ok:false,error:"Enter a valid folder name."},422);
    await env.DB.prepare("INSERT OR IGNORE INTO drive_folders (folder_path,created_by) VALUES (?,?)").bind(folder,user.id).run();
    await audit(env,user,"create","drive_folder",folder,"Created document folder: "+folder);
    return json({ok:true,folderPath:folder},201);
  }
  if (path === "/api/admin/drive" && request.method === "POST") {
    if(!can(user,"create","drive"))return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    if(!env.MEDIA)return json({ok:false,error:"R2 document storage is unavailable."},503);
    const form=await request.formData().catch(()=>null),file=form&&form.get("file");
    if(!file||typeof file.arrayBuffer!=="function"||!file.size)return json({ok:false,error:"Choose a non-empty document."},422);
    if(file.size>DRIVE_MAX_BYTES)return json({ok:false,error:"Documents must be 25 MB or smaller."},413);
    const original=driveFileName(file.name),ext=(original.split(".").pop()||"").toLowerCase(),mime=DRIVE_TYPES[ext];
    if(!mime)return json({ok:false,error:"Unsupported document. Use PDF, Word, Excel, PowerPoint, OpenDocument, CSV, TXT or RTF."},415);
    const folder=driveFolderPath(form.get("folderPath")||"");if(folder===null)return json({ok:false,error:"Invalid folder path."},422);
    const bytes=new Uint8Array(await file.arrayBuffer());if(!validDriveSignature(bytes,ext))return json({ok:false,error:"The file content does not match the selected document type."},415);
    const id=crypto.randomUUID(),objectKey="drive/private/"+new Date().getUTCFullYear()+"/"+id+"-"+original,now=new Date().toISOString();
    try{await env.MEDIA.put(objectKey,bytes,{httpMetadata:{contentType:mime},customMetadata:{fileId:id,originalFilename:original,visibility:"private"}});
      await env.DB.prepare("INSERT INTO drive_files (id,object_key,original_filename,mime_type,size_bytes,folder_path,uploaded_by) VALUES (?,?,?,?,?,?,?)").bind(id,objectKey,original,mime,file.size,folder,user.id).run();
    }catch(_){try{await env.MEDIA.delete(objectKey);}catch(__){}return json({ok:false,error:"The document could not be saved. Please try again."},500);}
    await audit(env,user,"upload","drive_file",id,"Uploaded private document: "+original);
    return json({ok:true,item:{id,original_filename:original,mime_type:mime,size_bytes:file.size,folder_path:folder,created_at:now}},201);
  }
  const driveMatch=path.match(/^\/api\/admin\/drive\/([0-9a-f-]{36})(?:\/(download|share))?$/i);
  if(driveMatch&&driveMatch[2]==="download"&&request.method==="GET"){
    if(!can(user,"read","drive"))return json({ok:false,error:"Forbidden."},403);
    const item=await env.DB.prepare("SELECT id,object_key,original_filename,mime_type FROM drive_files WHERE id=?").bind(driveMatch[1]).first();
    if(!item)return json({ok:false,error:"Document not found."},404);return driveDownloadResponse(env,item);
  }
  if(driveMatch&&driveMatch[2]==="share"&&request.method==="POST"){
    if(!can(user,"create","drive"))return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    const item=await env.DB.prepare("SELECT id FROM drive_files WHERE id=?").bind(driveMatch[1]).first();if(!item)return json({ok:false,error:"Document not found."},404);
    const body=await request.json().catch(()=>({})),days=Math.max(1,Math.min(30,Number(body&&body.days)||7)),token=randomToken(32),expires=new Date(Date.now()+days*86400000).toISOString();
    await env.DB.prepare("INSERT INTO drive_shares (id,file_id,token_hash,expires_at,created_by) VALUES (?,?,?,?,?)").bind(crypto.randomUUID(),item.id,await sha256(token),expires,user.id).run();
    await audit(env,user,"share","drive_file",item.id,"Created a "+days+"-day external document link.");
    return json({ok:true,url:new URL("/drive/share/"+token,request.url).toString(),expiresAt:expires});
  }
  if(driveMatch&&driveMatch[2]==="share"&&request.method==="DELETE"){
    if(!can(user,"delete","drive"))return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    await env.DB.prepare("DELETE FROM drive_shares WHERE file_id=?").bind(driveMatch[1]).run();await audit(env,user,"revoke_share","drive_file",driveMatch[1],"Revoked external document links.");return json({ok:true});
  }
  if(driveMatch&&!driveMatch[2]&&request.method==="DELETE"){
    if(!can(user,"delete","drive"))return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    const item=await env.DB.prepare("SELECT id,object_key,original_filename FROM drive_files WHERE id=?").bind(driveMatch[1]).first();if(!item)return json({ok:false,error:"Document not found."},404);
    try{await env.MEDIA.delete(item.object_key);}catch(_){return json({ok:false,error:"The stored document could not be deleted."},502);}
    await env.DB.prepare("DELETE FROM drive_files WHERE id=?").bind(item.id).run();await audit(env,user,"delete","drive_file",item.id,"Deleted document: "+item.original_filename);return json({ok:true});
  }

  if (path === "/api/admin/broadcast" && request.method === "GET") {
    if(!["super_admin","administrator","media_manager"].includes(user.role))return json({ok:false,error:"Forbidden."},403);
    const row=await env.DB.prepare("SELECT enabled,broadcast_provider,youtube_video_id,live_input_uid,playback_uid,customer_subdomain,title,description,scheduled_at,updated_at FROM broadcast_settings WHERE id=1").first();
    return json({ok:true,item:row||{}});
  }
  if (path === "/api/admin/broadcast" && request.method === "PUT") {
    if(!["super_admin","administrator"].includes(user.role))return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    const body=await request.json().catch(()=>null);
    const enabled=body&&body.enabled===true?1:0;
    const provider=clean(body&&body.provider,20).toLowerCase()||"youtube";
    const title=clean(body&&body.title,120)||"BABS Live";
    const description=clean(body&&body.description,500);
    const playback=clean(body&&body.playbackUid,80);
    const subdomain=clean(body&&body.customerSubdomain,120).replace(/[^a-z0-9-]/gi,"");
    const youtubeVideoId=clean(body&&body.youtubeVideoId,20);
    const scheduled=clean(body&&body.scheduledAt,40)||null;
    if(!["youtube","cloudflare"].includes(provider))return json({ok:false,error:"Choose YouTube or Cloudflare as the broadcast provider."},422);
    if(enabled&&provider==="youtube"&&!/^[A-Za-z0-9_-]{11}$/.test(youtubeVideoId))return json({ok:false,error:"Enter a valid 11-character YouTube video ID for the scheduled or live broadcast."},422);
    const current=await env.DB.prepare("SELECT live_input_uid FROM broadcast_settings WHERE id=1").first();
    if(enabled&&provider==="cloudflare"&&(!playback||!subdomain||!current||!current.live_input_uid||playback!==current.live_input_uid))return json({ok:false,error:"Create a Cloudflare live input first, then use its matching playback UID and customer code."},422);
    await env.DB.prepare("UPDATE broadcast_settings SET enabled=?,broadcast_provider=?,youtube_video_id=?,playback_uid=?,customer_subdomain=?,title=?,description=?,scheduled_at=?,updated_by=?,updated_at=? WHERE id=1").bind(enabled,provider,provider==="youtube"?youtubeVideoId:null,playback||null,subdomain||null,title,description,scheduled,user.id,new Date().toISOString()).run();
    await audit(env,user,"update","broadcast","1","Updated public broadcast settings.");
    return json({ok:true});
  }
  if (path === "/api/admin/broadcast/create-input" && request.method === "POST") {
    if(!["super_admin","administrator"].includes(user.role))return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    if(!env.CF_STREAM_API_TOKEN||!env.CF_STREAM_ACCOUNT_ID)return json({ok:false,error:"Cloudflare Stream is not enabled or its server-side credentials are not configured."},503);
    const response=await fetch("https://api.cloudflare.com/client/v4/accounts/"+encodeURIComponent(env.CF_STREAM_ACCOUNT_ID)+"/stream/live_inputs",{method:"POST",headers:{Authorization:"Bearer "+env.CF_STREAM_API_TOKEN,"Content-Type":"application/json"},body:JSON.stringify({meta:{name:"BABS Live"},recording:{mode:"automatic",allowedOrigins:["babatundeogunlade.com","www.babatundeogunlade.com"]}})});
    const payload=await response.json().catch(()=>({}));
    if(!response.ok||!payload.success)return json({ok:false,error:"Cloudflare could not create a live input. Confirm Stream entitlement and account permissions."},502);
    const item=payload.result||{},uid=item.uid||"",rtmps=item.rtmps||{},webRtcUrl=item.webRTC&&item.webRTC.url||"";
    if(!uid||!rtmps.streamKey)return json({ok:false,error:"Cloudflare returned an incomplete live input response."},502);
    let customerCode="";
    try{const host=new URL(webRtcUrl).hostname;const match=host.match(/^customer-([a-z0-9-]+)\.cloudflarestream\.com$/i);if(match)customerCode=match[1];}catch(e){}
    await env.DB.prepare("UPDATE broadcast_settings SET live_input_uid=?,playback_uid=?,customer_subdomain=?,enabled=0,updated_by=?,updated_at=? WHERE id=1").bind(uid,uid,customerCode||null,user.id,new Date().toISOString()).run();
    await audit(env,user,"create","broadcast_input",uid,"Created a Cloudflare Stream live input. Publishing key is returned once.");
    return json({ok:true,item:{uid,rtmpsUrl:rtmps.url||"",streamKey:rtmps.streamKey,customerSubdomain:customerCode,webRTC:item.webRTC||null}},201);
  }
  if (path === "/api/crm/contacts" && request.method === "GET") {
    if(!["super_admin","administrator"].includes(user.role))return json({ok:false,error:"Forbidden."},403);
    const result=await env.DB.prepare("SELECT id,full_name,email,phone,community,enquiry_type,message,status,created_at,updated_at FROM crm_contacts ORDER BY created_at DESC LIMIT 300").all();
    return json({ok:true,items:result.results||[]});
  }
  const crmContactMatch=path.match(/^\/api\/crm\/contacts\/([0-9a-f-]+)$/i);
  if(crmContactMatch&&request.method==="PATCH"){
    if(!["super_admin","administrator"].includes(user.role))return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    const body=await request.json().catch(()=>null),status=clean(body&&body.status,30);
    if(!["new","assigned","in_progress","resolved","archived"].includes(status))return json({ok:false,error:"Invalid contact status."},422);
    const result=await env.DB.prepare("UPDATE crm_contacts SET status=?,updated_at=? WHERE id=?").bind(status,new Date().toISOString(),crmContactMatch[1]).run();
    if(!result.meta||!result.meta.changes)return json({ok:false,error:"Contact not found."},404);
    await audit(env,user,"update","crm_contact",crmContactMatch[1],"Updated constituency contact status.");
    return json({ok:true});
  }
  if(path==="/api/crm/volunteers"&&request.method==="GET"){
    if(!["super_admin","administrator"].includes(user.role))return json({ok:false,error:"Forbidden."},403);
    const result=await env.DB.prepare("SELECT id,full_name,email,phone,community,availability,interests,status,created_at FROM crm_volunteers ORDER BY created_at DESC LIMIT 300").all();
    return json({ok:true,items:result.results||[]});
  }
  const volunteerMatch=path.match(/^\/api\/crm\/volunteers\/([0-9a-f-]+)$/i);
  if(volunteerMatch&&request.method==="PATCH"){
    if(!["super_admin","administrator"].includes(user.role))return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    const body=await request.json().catch(()=>null),status=clean(body&&body.status,30);
    if(!["pending","approved","inactive","declined"].includes(status))return json({ok:false,error:"Invalid volunteer status."},422);
    const result=await env.DB.prepare("UPDATE crm_volunteers SET status=?,updated_at=? WHERE id=?").bind(status,new Date().toISOString(),volunteerMatch[1]).run();
    if(!result.meta||!result.meta.changes)return json({ok:false,error:"Volunteer not found."},404);
    await audit(env,user,"update","crm_volunteer",volunteerMatch[1],"Updated volunteer status.");
    return json({ok:true});
  }
  if(path==="/api/crm/events"&&request.method==="GET"){
    if(!["super_admin","administrator","editor","viewer"].includes(user.role))return json({ok:false,error:"Forbidden."},403);
    const result=await env.DB.prepare("SELECT id,title,description,venue,community,starts_at,ends_at,status,created_at FROM crm_events ORDER BY starts_at DESC LIMIT 200").all();
    return json({ok:true,items:result.results||[]});
  }
  const crmEventMatch=path.match(/^\/api\/crm\/events\/([0-9a-f-]{36})$/i);
  if(crmEventMatch&&request.method==="GET"){
    if(!["super_admin","administrator","editor","viewer"].includes(user.role))return json({ok:false,error:"Forbidden."},403);
    const item=await env.DB.prepare("SELECT id,title,description,venue,community,starts_at,ends_at,status,created_at FROM crm_events WHERE id=?").bind(crmEventMatch[1]).first();
    if(!item)return json({ok:false,error:"Event not found."},404);
    return json({ok:true,item});
  }
  if(crmEventMatch&&request.method==="PUT"){
    if(!["super_admin","administrator","editor"].includes(user.role))return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    const body=await request.json().catch(()=>null),title=clean(body&&body.title,160),starts=clean(body&&body.startsAt,40),ends=clean(body&&body.endsAt,40);
    if(!title||!starts||!Number.isFinite(Date.parse(starts)))return json({ok:false,error:"A valid event title and start date are required."},422);
    if(ends&&(!Number.isFinite(Date.parse(ends))||Date.parse(ends)<Date.parse(starts)))return json({ok:false,error:"The event end time must be valid and not earlier than the start time."},422);
    const status=["draft","published"].includes(body&&body.status)?body.status:"draft",now=new Date().toISOString();
    const result=await env.DB.prepare("UPDATE crm_events SET title=?,description=?,venue=?,community=?,starts_at=?,ends_at=?,status=?,updated_at=? WHERE id=?")
      .bind(title,clean(body&&body.description,2000),clean(body&&body.venue,200),clean(body&&body.community,100),new Date(starts).toISOString(),ends?new Date(ends).toISOString():null,status,now,crmEventMatch[1]).run();
    if(!result.meta||!result.meta.changes)return json({ok:false,error:"Event not found."},404);
    await audit(env,user,"update","crm_event",crmEventMatch[1],"Updated constituency event: "+title);
    return json({ok:true});
  }
  if(path==="/api/crm/events"&&request.method==="POST"){
    if(!["super_admin","administrator","editor"].includes(user.role))return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    const body=await request.json().catch(()=>null),title=clean(body&&body.title,160),starts=clean(body&&body.startsAt,40);
    if(!title||!starts||!Number.isFinite(Date.parse(starts)))return json({ok:false,error:"A valid event title and start date are required."},422);
    if(body&&body.endsAt&&(!Number.isFinite(Date.parse(body.endsAt))||Date.parse(body.endsAt)<Date.parse(starts)))return json({ok:false,error:"The event end time must be valid and not earlier than the start time."},422);
    const id=crypto.randomUUID(),status=["draft","published"].includes(body&&body.status)?body.status:"draft";
    await env.DB.prepare("INSERT INTO crm_events (id,title,description,venue,community,starts_at,ends_at,status,created_by) VALUES (?,?,?,?,?,?,?,?,?)").bind(id,title,clean(body&&body.description,2000),clean(body&&body.venue,200),clean(body&&body.community,100),new Date(starts).toISOString(),body&&body.endsAt?new Date(body.endsAt).toISOString():null,status,user.id).run();
    await audit(env,user,"create","crm_event",id,"Created a constituency event.");
    return json({ok:true,id},201);
  }
  if (path === "/api/auth/logout" && request.method === "POST") return logoutRoute(request, env);
  if (path === "/api/dashboard" && request.method === "GET") {
    if (user.role === "author") return json({ ok: false, error: "Forbidden." }, 403);
    return dashboardRoute(request, env, user);
  }
  if (path === "/api/categories" && request.method === "GET") {
    if (user.role === "author") return json({ ok: false, error: "Forbidden." }, 403);
    const result = await env.DB.prepare("SELECT id,name,slug FROM categories ORDER BY name").all();
    return json({ ok: true, items: result.results || [] });
  }
  if (path === "/api/articles" && request.method === "GET") {
    if (!can(user,"read","articles")) return json({ok:false,error:"Forbidden."},403);
    return listArticles(request,env);
  }
  if (path === "/api/articles" && request.method === "POST") {
    if (!can(user,"create","articles")) return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user); if(fail)return fail;
    return saveArticle(request,env,user);
  }
  const articleMatch=path.match(/^\/api\/articles\/([0-9a-f-]+)$/i);
  if(articleMatch && request.method==="GET"){
    if(user.role==="author")return json({ok:false,error:"Use the contributor portal."},403);
    const row=await env.DB.prepare("SELECT * FROM articles WHERE id=?").bind(articleMatch[1]).first();
    if(!row)return json({ok:false,error:"Not found."},404);
    if(user.role==="author"&&row.author_id!==user.id)return json({ok:false,error:"Forbidden."},403);
    return json({ok:true,item:row});
  }
  if(articleMatch && request.method==="PUT"){
    if(!["super_admin","administrator","editor"].includes(user.role))return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    return saveArticle(request,env,user,articleMatch[1]);
  }
  if(path==="/api/pages"&&request.method==="GET"){
    if(!can(user,"read","pages"))return json({ok:false,error:"Forbidden."},403);
    return listPages(request,env);
  }
  if(path==="/api/pages"&&request.method==="POST"){
    if(!can(user,"create","pages"))return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    return savePage(request,env,user);
  }
  const pageMatch=path.match(/^\/api\/pages\/([0-9a-f-]+)$/i);
  if(pageMatch&&request.method==="GET"){
    if(user.role==="author")return json({ok:false,error:"Forbidden."},403);
    const row=await env.DB.prepare("SELECT * FROM pages WHERE id=?").bind(pageMatch[1]).first();
    return row?json({ok:true,item:row}):json({ok:false,error:"Not found."},404);
  }
  if(pageMatch&&request.method==="PUT"){
    if(!can(user,"update","pages"))return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    return savePage(request,env,user,pageMatch[1]);
  }
  if(path==="/api/enquiries"&&request.method==="GET"){
    if(!can(user,"read","enquiries"))return json({ok:false,error:"Forbidden."},403);
    const url=new URL(request.url),status=clean(url.searchParams.get("status"),30);
    let sql="SELECT id,sender_name,sender_email,sender_phone,topic,message,status,received_at,updated_at FROM enquiries";
    const params=[];
    if(["unread","read","in_progress","responded","archived"].includes(status)){sql+=" WHERE status=?";params.push(status);}
    sql+=" ORDER BY received_at DESC LIMIT 200";
    const result=await env.DB.prepare(sql).bind(...params).all();
    return json({ok:true,items:result.results||[]});
  }
  const enquiryMatch=path.match(/^\/api\/enquiries\/([0-9a-f-]+)$/i);
  if(enquiryMatch&&request.method==="PATCH"){
    if(!can(user,"update","enquiries"))return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    const body=await request.json().catch(()=>null),status=clean(body&&body.status,30);
    if(!["unread","read","in_progress","responded","archived"].includes(status))return json({ok:false,error:"Invalid enquiry status."},422);
    const existing=await env.DB.prepare("SELECT id FROM enquiries WHERE id=?").bind(enquiryMatch[1]).first();
    if(!existing)return json({ok:false,error:"Enquiry not found."},404);
    await env.DB.prepare("UPDATE enquiries SET status=?,updated_at=? WHERE id=?").bind(status,new Date().toISOString(),enquiryMatch[1]).run();
    await audit(env,user,"update","enquiry",enquiryMatch[1],"Changed enquiry status to "+status+".");
    return json({ok:true});
  }
  if(path==="/api/users"&&request.method==="GET"){
    if(user.role!=="super_admin")return json({ok:false,error:"Forbidden."},403);
    const result=await env.DB.prepare("SELECT id,email,display_name,role,status,last_login_at,created_at FROM admin_users ORDER BY created_at DESC").all();
    return json({ok:true,items:result.results||[]});
  }
  if(path==="/api/users/invite"&&request.method==="POST"){
    if(user.role!=="super_admin")return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    const body=await request.json().catch(()=>null);
    const email=clean(body&&body.email,254).toLowerCase();
    const role=clean(body&&body.role,40).toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))return json({ok:false,error:"Enter a valid email address."},422);
    if(!["administrator","editor","author","media_manager","viewer"].includes(role))return json({ok:false,error:"Choose a valid role."},422);
    const existing=await env.DB.prepare("SELECT id FROM admin_users WHERE lower(email)=lower(?) AND status='active'").bind(email).first();
    if(existing)return json({ok:false,error:"An active account already uses this email."},409);
    const inviteId=crypto.randomUUID(),expires=new Date(Date.now()+7*86400000).toISOString();
    await env.DB.prepare("INSERT INTO admin_invites (id,email,role,token_hash,invited_by,expires_at) VALUES (?,?,?,?,?,?)")
      .bind(inviteId,email,role,await sha256(randomToken()),user.id,expires).run();
    await audit(env,user,"invite","admin_user",inviteId,"Invited "+email+" as "+role+".");
    return json({ok:true,message:"Invitation created. The invitee must sign in with a verified GitHub account using this email.",expiresAt:expires},201);
  }

  if(path==="/api/profile"&&request.method==="GET"){
    if(!can(user,"read","policies"))return json({ok:false,error:"Forbidden."},403);
    const result=await env.DB.prepare("SELECT id,section_key,title,content_json,status,updated_at FROM profile_sections ORDER BY section_key").all();
    return json({ok:true,items:result.results||[]});
  }
  if(path==="/api/profile"&&request.method==="PUT"){
    if(!can(user,"update","policies"))return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    const body=await request.json().catch(()=>null);
    const key=clean(body&&body.sectionKey,60).toLowerCase().replace(/[^a-z0-9_-]/g,"");
    const title=clean(body&&body.title,180),status=clean(body&&body.status,20);
    const content=body&&body.content;
    if(!/^[a-z0-9_-]{2,60}$/.test(key)||title.length<2||!["draft","published","archived"].includes(status)||!content||typeof content!=="object"||Array.isArray(content))return json({ok:false,error:"Provide a valid section key, title, content object and status."},422);
    const serialized=JSON.stringify(content);
    if(serialized.length>30000)return json({ok:false,error:"Profile section content is too large."},413);
    const id=crypto.randomUUID(),now=new Date().toISOString();
    await env.DB.prepare("INSERT INTO profile_sections (id,section_key,title,content_json,status,updated_by,updated_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT(section_key) DO UPDATE SET title=excluded.title,content_json=excluded.content_json,status=excluded.status,updated_by=excluded.updated_by,updated_at=excluded.updated_at")
      .bind(id,key,title,serialized,status,user.id,now).run();
    await audit(env,user,"upsert","profile_section",key,"Updated profile section: "+title);
    return json({ok:true,sectionKey:key});
  }
  if(path==="/api/policies"&&request.method==="GET"){
    if(!can(user,"read","policies"))return json({ok:false,error:"Forbidden."},403);
    const result=await env.DB.prepare("SELECT id,title,slug,summary,body_html,status,sort_order,published_at,scheduled_at,updated_at FROM policy_priorities ORDER BY sort_order ASC,created_at DESC").all();
    return json({ok:true,items:result.results||[]});
  }
  if(path==="/api/policies"&&request.method==="POST"){
    if(!can(user,"create","policies"))return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    const body=await request.json().catch(()=>null);
    const title=clean(body&&body.title,180),slug=slugify(body&&body.slug||title),summary=clean(body&&body.summary,600),bodyHtml=clean(body&&body.bodyHtml,30000);
    const status=STATES.includes(body&&body.status)?body.status:"draft",sortOrder=Number.isFinite(Number(body&&body.sortOrder))?Math.max(0,Math.min(9999,Math.trunc(Number(body.sortOrder)))):0;
    if(title.length<3||!validSlug(slug)||bodyHtml.length<1)return json({ok:false,error:"Enter a valid title, slug and policy content."},422);
    let scheduledAt=null;if(status==="scheduled"){const d=body.scheduledAt?new Date(body.scheduledAt):null;if(!d||Number.isNaN(d.getTime())||d.getTime()<=Date.now())return json({ok:false,error:"Choose a future publication date."},422);scheduledAt=d.toISOString();}
    const id=crypto.randomUUID(),now=new Date().toISOString();
    try{await env.DB.prepare("INSERT INTO policy_priorities (id,title,slug,summary,body_html,status,sort_order,author_id,published_at,scheduled_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(id,title,slug,summary,bodyHtml,status,sortOrder,user.id,status==="published"?now:null,scheduledAt,now,now).run();}
    catch{return json({ok:false,error:"A policy item with this slug may already exist."},409);}
    await audit(env,user,"create","policy",id,"Created policy priority: "+title);
    return json({ok:true,id},201);
  }
  const policyMatch=path.match(/^\/api\/policies\/([0-9a-f-]+)$/i);
  if(policyMatch&&request.method==="PUT"){
    if(!can(user,"update","policies"))return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    const body=await request.json().catch(()=>null);
    const title=clean(body&&body.title,180),slug=slugify(body&&body.slug||title),summary=clean(body&&body.summary,600),bodyHtml=clean(body&&body.bodyHtml,30000);
    const status=STATES.includes(body&&body.status)?body.status:"draft",sortOrder=Number.isFinite(Number(body&&body.sortOrder))?Math.max(0,Math.min(9999,Math.trunc(Number(body&&body.sortOrder)))):0;
    if(title.length<3||!validSlug(slug)||!bodyHtml)return json({ok:false,error:"Enter a valid title, slug and policy content."},422);
    let scheduledAt=null;if(status==="scheduled"){const d=body.scheduledAt?new Date(body.scheduledAt):null;if(!d||Number.isNaN(d.getTime())||d.getTime()<=Date.now())return json({ok:false,error:"Choose a future publication date."},422);scheduledAt=d.toISOString();}
    const now=new Date().toISOString();
    try{const result=await env.DB.prepare("UPDATE policy_priorities SET title=?,slug=?,summary=?,body_html=?,status=?,sort_order=?,published_at=CASE WHEN ?='published' THEN COALESCE(published_at,?) ELSE published_at END,scheduled_at=?,updated_at=? WHERE id=?")
      .bind(title,slug,summary,bodyHtml,status,sortOrder,status,now,scheduledAt,now,policyMatch[1]).run();
      if(!Number(result.meta?.changes||0))return json({ok:false,error:"Policy item not found."},404);}
    catch{return json({ok:false,error:"A policy item with this slug may already exist."},409);}
    await audit(env,user,"update","policy",policyMatch[1],"Updated policy priority: "+title);
    return json({ok:true});
  }
  if(path==="/api/navigation"&&request.method==="GET"){
    if(!can(user,"read","navigation"))return json({ok:false,error:"Forbidden."},403);
    const menuId=crypto.randomUUID();
    await env.DB.prepare("INSERT OR IGNORE INTO navigation_menus (id,menu_key,label) VALUES (?,?,?)").bind(menuId,"primary","Primary navigation").run();
    const menu=await env.DB.prepare("SELECT id FROM navigation_menus WHERE menu_key='primary'").first();
    const result=await env.DB.prepare("SELECT id,label,url,sort_order,visible,target FROM navigation_items WHERE menu_id=? ORDER BY sort_order,id").bind(menu.id).all();
    return json({ok:true,items:result.results||[]});
  }
  if(path==="/api/navigation"&&request.method==="PUT"){
    if(!can(user,"update","navigation"))return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    const body=await request.json().catch(()=>null),items=body&&body.items;
    if(!Array.isArray(items)||items.length>30)return json({ok:false,error:"Provide up to 30 navigation links."},422);
    const cleanItems=[];
    for(let i=0;i<items.length;i++){
      const item=items[i]||{},label=clean(item.label,80),url=clean(item.url,500),target=item.target==="_blank"?"_blank":"_self";
      if(label.length<1||url.length<1||(!url.startsWith("/")&&!/^https:\/\//i.test(url))||url.startsWith("//")||url.includes("\\")||url.includes("\0"))return json({ok:false,error:"Each link needs a label and a safe site-relative or HTTPS URL."},422);
      cleanItems.push({id:crypto.randomUUID(),label,url,target,visible:item.visible===false?0:1,sort_order:i});
    }
    const menuId=crypto.randomUUID();
    await env.DB.prepare("INSERT OR IGNORE INTO navigation_menus (id,menu_key,label) VALUES (?,?,?)").bind(menuId,"primary","Primary navigation").run();
    const menu=await env.DB.prepare("SELECT id FROM navigation_menus WHERE menu_key='primary'").first();
    const statements=[env.DB.prepare("DELETE FROM navigation_items WHERE menu_id=?").bind(menu.id),...cleanItems.map(x=>env.DB.prepare("INSERT INTO navigation_items (id,menu_id,label,url,sort_order,visible,target) VALUES (?,?,?,?,?,?,?)").bind(x.id,menu.id,x.label,x.url,x.sort_order,x.visible,x.target))];
    await env.DB.batch(statements);
    await audit(env,user,"replace","navigation",menu.id,"Updated primary website navigation.");
    return json({ok:true,count:cleanItems.length});
  }
  if(path==="/api/press"&&request.method==="GET"){
    if(!can(user,"read","press"))return json({ok:false,error:"Forbidden."},403);
    const result=await env.DB.prepare("SELECT a.id,a.title,a.slug,a.status,a.published_at,p.media_contact,p.attachment_media_id FROM articles a LEFT JOIN press_releases p ON p.article_id=a.id WHERE p.article_id IS NOT NULL OR a.category_id IN (SELECT id FROM categories WHERE slug='press-releases') ORDER BY a.updated_at DESC LIMIT 200").all();
    return json({ok:true,items:result.results||[]});
  }
  const pressMatch=path.match(/^\/api\/press\/([0-9a-f-]+)$/i);
  if(pressMatch&&request.method==="PUT"){
    if(!can(user,"update","press"))return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    const body=await request.json().catch(()=>null),mediaContact=clean(body&&body.mediaContact,300),attachmentId=clean(body&&body.attachmentMediaId,80)||null;
    const article=await env.DB.prepare("SELECT id FROM articles WHERE id=?").bind(pressMatch[1]).first();
    if(!article)return json({ok:false,error:"Article not found."},404);
    if(attachmentId){const media=await env.DB.prepare("SELECT id FROM media WHERE id=?").bind(attachmentId).first();if(!media)return json({ok:false,error:"Attachment not found in the media library."},422);}
    await env.DB.prepare("INSERT INTO press_releases (id,article_id,media_contact,attachment_media_id) VALUES (?,?,?,?) ON CONFLICT(article_id) DO UPDATE SET media_contact=excluded.media_contact,attachment_media_id=excluded.attachment_media_id")
      .bind(crypto.randomUUID(),article.id,mediaContact,attachmentId).run();
    await audit(env,user,"upsert","press_release",article.id,"Updated press release details.");
    return json({ok:true});
  }
  const userMatch=path.match(/^\/api\/users\/([0-9a-f-]+)$/i);
  if(userMatch&&request.method==="PATCH"){
    if(user.role!=="super_admin")return json({ok:false,error:"Forbidden."},403);
    const fail=await requireMutation(request,env,user);if(fail)return fail;
    const body=await request.json().catch(()=>null),targetId=userMatch[1],role=clean(body&&body.role,40),status=clean(body&&body.status,20);
    if(targetId===user.id)return json({ok:false,error:"You cannot change your own role or account status."},409);
    if(!ROLES.includes(role)||!["active","suspended","disabled"].includes(status))return json({ok:false,error:"Choose a valid role and account status."},422);
    const target=await env.DB.prepare("SELECT id,role,status FROM admin_users WHERE id=?").bind(targetId).first();
    if(!target)return json({ok:false,error:"Administrator not found."},404);
    if(target.role==="super_admin"&&(role!=="super_admin"||status!=="active")){
      const count=await env.DB.prepare("SELECT COUNT(*) AS n FROM admin_users WHERE role='super_admin' AND status='active'").first();
      if(Number(count?.n||0)<=1)return json({ok:false,error:"At least one active Super Administrator must remain."},409);
    }
    await env.DB.prepare("UPDATE admin_users SET role=?,status=?,updated_at=? WHERE id=?").bind(role,status,new Date().toISOString(),targetId).run();
    if(status!=="active")await env.DB.prepare("DELETE FROM admin_sessions WHERE admin_user_id=?").bind(targetId).run();
    await audit(env,user,"update","admin_user",targetId,"Changed administrator role/status.");
    return json({ok:true});
  }
  return json({ok:false,error:"Not found."},404);
}

async function publicSitemap(env) {
  const base="https://babatundeogunlade.com";
  const urls=new Set(["/","/about","/priorities","/press","/gallery","/contact","/manifesto","/privacy","/engage","/live"]);
  // The public static news feed is authoritative for the 25 pre-CMS articles.
  // Keep it in the sitemap even when the D1 CMS has no matching row.
  try {
    const feedUrl="https://raw.githubusercontent.com/"+REPOSITORY+"/"+CONTENT_BRANCH+"/news/index.json";
    const feedResponse=await fetch(feedUrl,{headers:{Accept:"application/json","User-Agent":"BABS-Cloudflare-Worker"}});
    if(feedResponse.ok){
      const feed=await feedResponse.json();
      for(const item of Array.isArray(feed)?feed:[])if(item&&/^[a-z0-9-]+$/.test(item.slug||""))urls.add("/news/"+encodeURIComponent(item.slug));
    }
  } catch(e) { /* Static sitemap fallback remains available from the repository. */ }
  if(env.DB){
    const [articles,pages]=await Promise.all([
      env.DB.prepare("SELECT slug,published_at FROM articles WHERE status='published' AND (scheduled_at IS NULL OR scheduled_at<=?)").bind(new Date().toISOString()).all(),
      env.DB.prepare("SELECT slug,published_at FROM pages WHERE status='published'").all()
    ]);
    for(const a of articles.results||[])if(/^[a-z0-9-]+$/.test(a.slug||""))urls.add("/news/"+encodeURIComponent(a.slug));
    for(const p of pages.results||[])if(/^[a-z0-9-]+$/.test(p.slug||""))urls.add("/pages/"+encodeURIComponent(p.slug));
  }
  const xml='<?xml version="1.0" encoding="UTF-8"?>'+
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
    Array.from(urls).map(path=>'<url><loc>'+base+path+'</loc></url>').join("")+
    '</urlset>';
  return new Response(xml,{status:200,headers:headers({"Content-Type":"application/xml; charset=utf-8","Cache-Control":"public, max-age=300","X-Content-Type-Options":"nosniff"})});
}
async function publicPageBySlug(env, slug) {
  if (!env.DB) return null;
  const row = await env.DB.prepare(
    "SELECT title,seo_title,meta_description,canonical_url,og_image_media_id,slug,excerpt,body_markdown,published_at FROM pages WHERE slug=? AND status='published' LIMIT 1"
  ).bind(slug).first();
  if (!row) return null;
  const title=escapeHtml(row.title),seoTitle=escapeHtml(row.seo_title||row.title),description=escapeHtml(row.meta_description||row.excerpt||row.title),canonical=escapeHtml(row.canonical_url||("https://babatundeogunlade.com/pages/"+encodeURIComponent(row.slug)));
  const paragraphs=String(row.body_markdown||"").split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean).map(x=>"<p>"+escapeHtml(x).replace(/\n/g,"<br>")+"</p>").join("\n");
  const image="https://res.cloudinary.com/uqwotqyo/image/upload/v1795343310/babs-website/babs-og-share-logo-source.png";
  const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="index,follow"><title>${seoTitle} | BABS Ogunlade</title><meta name="description" content="${description}"><link rel="canonical" href="${canonical}"><meta property="og:type" content="website"><meta property="og:site_name" content="BABS Ogunlade"><meta property="og:title" content="${seoTitle}"><meta property="og:description" content="${description}"><meta property="og:url" content="${canonical}"><meta property="og:image" content="${image}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${seoTitle}"><meta name="twitter:description" content="${description}"><meta name="twitter:image" content="${image}"><link rel="stylesheet" href="/assets/styles.css"></head><body><header class="site-header"><div class="wrap"><a class="brand" href="/"><span class="brand-mark">BABS</span><span class="brand-text"><strong>Hon. Babatunde Sunday Ogunlade</strong><span>Public Information</span></span></a><nav class="nav"><a href="/">Home</a><a href="/about">About</a><a href="/priorities">Priorities</a><a href="/press">Press Centre</a></nav></div></header><main class="cms-article"><a class="back" href="/">← Home</a><h1>${title}</h1><div class="body">${paragraphs}</div></main></body></html>`;
  return new Response(html,{status:200,headers:headers({"Content-Type":"text/html; charset=utf-8","Cache-Control":"public, max-age=60","Content-Security-Policy":PUBLIC_CSP,"X-Frame-Options":"DENY"})});
}
function canonicalPublicUrl(value, fallback) {
  try {
    const target = new URL(value || fallback);
    if (target.protocol !== "https:") return fallback;
    target.protocol = "https:";
    target.hostname = "babatundeogunlade.com";
    target.pathname = target.pathname.replace(/\.html$/i, "").replace(/\/$/, "") || "/";
    target.search = "";
    target.hash = "";
    return target.toString();
  } catch { return fallback; }
}
function escapeHtml(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, ch => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[ch]);
}
async function publicArticlePage(env, slug) {
  if (!env.DB) return text("Not found",404);
  const row = await env.DB.prepare(
    "SELECT a.title,a.seo_title,a.meta_description,a.canonical_url,a.og_image_media_id,a.slug,a.excerpt,a.body_markdown,a.published_at,c.name AS category FROM articles a LEFT JOIN categories c ON c.id=a.category_id WHERE a.slug=? AND a.status='published' AND (a.scheduled_at IS NULL OR a.scheduled_at<=?) LIMIT 1"
  ).bind(slug,new Date().toISOString()).first();
  if (!row) return null;
  const paragraphs = String(row.body_markdown || "").split(/\n\s*\n/).map(part => part.trim()).filter(Boolean)
    .map(part => "<p>" + escapeHtml(part).replace(/\n/g,"<br>") + "</p>").join("\n");
  const title = escapeHtml(row.title);
  const seoTitle = escapeHtml(row.seo_title || row.title);
  const description = escapeHtml(row.meta_description || row.excerpt || row.title);
  const canonical = escapeHtml(canonicalPublicUrl(row.canonical_url,"https://babatundeogunlade.com/news/"+encodeURIComponent(row.slug)));
  const category = escapeHtml(row.category || "News and Updates");
  const dateLabel = row.published_at ? new Date(row.published_at).toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"}) : "";
  const image = "https://res.cloudinary.com/uqwotqyo/image/upload/v1795343310/babs-website/babs-og-share-logo-source.png";
  const published = row.published_at ? new Date(row.published_at).toISOString() : "";
  const articleSchema = {"@context":"https://schema.org","@type":"NewsArticle","headline":row.title,"description":row.meta_description||row.excerpt||row.title,"datePublished":published||undefined,"dateModified":published||undefined,"mainEntityOfPage":{"@type":"WebPage","@id":canonical},"image":[image],"author":{"@type":"Person","name":"Hon. Babatunde Sunday Ogunlade"},"publisher":{"@type":"Organization","name":"BABS Press Centre","logo":{"@type":"ImageObject","url":image}}};
  const schemaJson = JSON.stringify(articleSchema).replace(/</g,"\\u003c");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="index,follow"><title>${seoTitle} | BABS Ogunlade</title><meta name="description" content="${description}"><link rel="canonical" href="${canonical}"><meta property="og:type" content="article"><meta property="og:site_name" content="BABS Press Centre"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:url" content="${canonical}"><meta property="og:image" content="${image}"><meta property="og:image:alt" content="Official BABS logo — Hon. Babatunde Sunday Ogunlade"><meta property="article:published_time" content="${published}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${title}"><meta name="twitter:description" content="${description}"><meta name="twitter:image" content="${image}"><script type="application/ld+json">${schemaJson}</script><link rel="stylesheet" href="/assets/styles.css"><style>.cms-article{max-width:850px;margin:0 auto;padding:52px 22px 80px}.cms-article h1{font-size:clamp(2rem,5vw,3.4rem);line-height:1.12;color:#0A2540}.cms-article .meta{color:#64748b;font-size:13px;margin:18px 0 30px}.cms-article .body{font-size:17px;line-height:1.85;color:#243244}.cms-article .body p{margin:0 0 1.25em}.cms-article .back{color:#008751;font-weight:700}</style></head><body><header class="site-header"><div class="wrap"><a class="brand" href="/"><span class="brand-mark">BABS</span><span class="brand-text"><strong>Hon. Babatunde Sunday Ogunlade</strong><span>Public Information</span></span></a><nav class="nav"><a href="/">Home</a><a href="/about">About</a><a href="/priorities">Priorities</a><a href="/press">Press Centre</a></nav></div></header><main class="cms-article"><a class="back" href="/press#news">← Back to Press Centre</a><p class="eyebrow">${category}</p><h1>${title}</h1><div class="meta">${escapeHtml(dateLabel)} · Official BABS Ogunlade update</div><div class="body">${paragraphs}</div></main><footer class="site-footer"><div class="wrap"><p>© ${new Date().getFullYear()} Babatunde Sunday Ogunlade. All rights reserved.</p></div></footer></body></html>`;
  return new Response(html,{status:200,headers:headers({"Content-Type":"text/html; charset=utf-8","Cache-Control":"public, max-age=60","Content-Security-Policy":PUBLIC_CSP,"X-Frame-Options":"DENY"})});
}

function resolvePath(pathname) {
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return null; }
  if (decoded.includes("\\") || decoded.includes("\0")) return null;
  const segments = decoded.split("/").filter(Boolean);
  if (segments.some(segment => segment === "." || segment === "..")) return null;
  return segments.join("/");
}
function pathsFor(path) {
  if (!path) return ["index.html"];
  if (path === "admin") return ["admin/index.html"];
  if (path.endsWith("/")) return [path + "index.html"];
  if (path.includes(".")) return [path];
  return [path + ".html", path + "/index.html"];
}
function mime(path) {
  const ext = path.slice(path.lastIndexOf(".")).toLowerCase();
  return ({
    ".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",
    ".json":"application/json; charset=utf-8",".yml":"text/yaml; charset=utf-8",".yaml":"text/yaml; charset=utf-8",
    ".svg":"image/svg+xml",".jpg":"image/jpeg",".jpeg":"image/jpeg",".png":"image/png",".webp":"image/webp",
    ".gif":"image/gif",".ico":"image/x-icon",".xml":"application/xml; charset=utf-8",".txt":"text/plain; charset=utf-8",
    ".webmanifest":"application/manifest+json; charset=utf-8",".woff2":"font/woff2",".pdf":"application/pdf"
  })[ext] || "application/octet-stream";
}
async function serveFile(path, isAdmin, env) {
  const branch = env.CONTENT_BRANCH || CONTENT_BRANCH;
  const rawBase = "https://raw.githubusercontent.com/" + REPOSITORY + "/" + branch.split("/").map(encodeURIComponent).join("/") + "/";
  for (const candidate of pathsFor(path)) {
    const target = rawBase + candidate.split("/").map(encodeURIComponent).join("/");
    const upstream = await fetch(target, { headers: { Accept: "*/*", "User-Agent": "BABS-Cloudflare-Worker" } });
    if (upstream.status === 404) continue;
    if (!upstream.ok) return text("Website source temporarily unavailable.",502,{ "Cache-Control":"no-store" });
    const extra = {
      "Content-Type": candidate === "admin/manifest.json" ? "application/manifest+json" : mime(candidate),
      "Cache-Control": isAdmin ? "no-store" : (candidate.endsWith(".html") ? "public, max-age=0, must-revalidate" : (/\.[a-f0-9]{8,}\./i.test(candidate) ? "public, max-age=31536000, immutable" : (candidate.startsWith("assets/") ? "public, max-age=3600, must-revalidate" : "public, max-age=300")))
    };
    if (isAdmin) {
      extra["X-Robots-Tag"]="noindex, nofollow";
      extra["X-Frame-Options"]="SAMEORIGIN";
      extra["Content-Security-Policy"]=ADMIN_CSP;
      extra["Cross-Origin-Opener-Policy"]="same-origin-allow-popups";
    } else {
      extra["X-Frame-Options"]="DENY";
      extra["Cross-Origin-Opener-Policy"]="same-origin";
      extra["Content-Security-Policy"]=PUBLIC_CSP;
    }
    return new Response(upstream.body,{status:200,headers:headers(extra)});
  }
  return text("Not found",404,isAdmin?{"Cache-Control":"no-store"}:{});
}
export default {
  async scheduled(controller,env) {
    if(!env.DB)return;
    const now=new Date().toISOString();
    const [articles,pages,policies]=await Promise.all([
      env.DB.prepare("UPDATE articles SET status='published',published_at=scheduled_at,scheduled_at=NULL,updated_at=? WHERE status='scheduled' AND scheduled_at<=?").bind(now,now).run(),
      env.DB.prepare("UPDATE pages SET status='published',published_at=scheduled_at,scheduled_at=NULL,updated_at=? WHERE status='scheduled' AND scheduled_at<=?").bind(now,now).run(),
      env.DB.prepare("UPDATE policy_priorities SET status='published',published_at=scheduled_at,scheduled_at=NULL,updated_at=? WHERE status='scheduled' AND scheduled_at<=?").bind(now,now).run()
    ]);
    const changed=Number(articles.meta?.changes||0)+Number(pages.meta?.changes||0)+Number(policies.meta?.changes||0);
    if(changed)await env.DB.prepare("INSERT INTO activity_logs (id,action,entity_type,summary) VALUES (?,?,?,?)").bind(crypto.randomUUID(),"scheduled_publish","content","Automatically published "+changed+" scheduled content item(s).").run();
  },
  async fetch(request,env) {
    const url=new URL(request.url);
    // The apex hostname is the single canonical public origin. Keep API requests
    // on their original host so OAuth state cookies and POST submissions are not broken.
    if(url.hostname==="www.babatundeogunlade.com" && (request.method==="GET"||request.method==="HEAD") && !url.pathname.startsWith("/api/")) {
      url.hostname="babatundeogunlade.com";
      return Response.redirect(url.toString(),301);
    }
    if(url.pathname==="/.well-known/assetlinks.json" && request.method==="GET") {
      const response=await serveFile(".well-known/assetlinks.json",false,env);
      const h=new Headers(response.headers);h.set("Content-Type","application/json");
      return new Response(response.body,{status:response.status,headers:h});
    }
    const shareMatch=url.pathname.match(/^\/drive\/share\/([a-f0-9]{64})$/i);
    if(shareMatch&&request.method==="GET")return sharedDriveFile(request,env,shareMatch[1]);
    if(url.pathname.startsWith("/media/") && (request.method === "GET" || request.method === "HEAD")) {
      let key;
      try { key = decodeURIComponent(url.pathname.slice(7)); } catch (_) { return text("Bad media path.",400); }
      if (!key || key.split("/").some(part => !part || part === "." || part === "..") || /[\\u0000-\\u001f]/.test(key)) return text("Bad media path.",400);
      if (key.startsWith("drive/private/")) return text("Media not found.",404,{"Cache-Control":"no-store"});
      return serveMedia(request,env,key);
    }
    if(url.pathname.startsWith("/api/")) return api(request,env);
    if(url.pathname==="/sitemap.xml"&&request.method==="GET")return publicSitemap(env);
    const legacyArticle=url.pathname.match(/^\/news\/([a-z0-9-]+)\.html$/);
    if(legacyArticle && (request.method==="GET"||request.method==="HEAD")) return Response.redirect(new URL("/news/"+legacyArticle[1]+url.search,url.origin).toString(),301);
    const articlePath=url.pathname.match(/^\/news\/([a-z0-9-]+)\/?$/);
    if(articlePath){const article=await publicArticlePage(env,articlePath[1]);if(article)return article;}
    const legacyPage=url.pathname.match(/^\/pages\/([a-z0-9-]+)\.html$/);
    if(legacyPage && (request.method==="GET"||request.method==="HEAD")) return Response.redirect(new URL("/pages/"+legacyPage[1]+url.search,url.origin).toString(),301);
    const pagePath=url.pathname.match(/^\/pages\/([a-z0-9-]+)\/?$/);
    if(pagePath){const page=await publicPageBySlug(env,pagePath[1]);if(page)return page;}
    const path=resolvePath(url.pathname);
    if(path===null)return text("Bad path",400);
    if(path && path.endsWith(".html") && !path.startsWith("admin/") && !path.startsWith("contribute/") && (request.method==="GET"||request.method==="HEAD")) {
      const target=path==="index.html"?"/":"/"+path.slice(0,-5);
      return Response.redirect(new URL(target+url.search,url.origin).toString(),301);
    }
    return serveFile(path,url.pathname.startsWith("/admin") || url.pathname.startsWith("/contribute"),env);
  }
};
