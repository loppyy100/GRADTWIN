// This source is bundled with the shared profile rules and self-contained UI.
const page = __PAGE__;
const headers = {'cache-control':'private, no-store', 'x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const json = (body, status=200) => Response.json(body, {status,headers});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const id = request.headers.get('oai-authenticated-user-id');
    if (['/','/home','/twin','/planner','/grades','/roadmap','/library','/interview','/career','/resume','/panel','/campus','/admissions','/profile'].includes(url.pathname) && request.method === 'GET') {
      if (!id) return Response.redirect(new URL('/signin-with-chatgpt?return_to='+encodeURIComponent(url.pathname),url),302);
      return new Response(page, {headers:{...headers,'content-type':'text/html; charset=utf-8'}});
    }
    if (url.pathname === '/api/gmail' && id && request.method==='GET') return gmailConfig(env);
    if (url.pathname === '/api/discover' && id) return discoverRequest(request,env);
    if (url.pathname === '/api/kimi' && id) return kimiRequest(request,env);
    if (url.pathname !== '/api/profile') return json({error:'Not found'},404);
    if (!id) return json({error:'Sign in again to continue.'},401);
    if (request.method !== 'GET' && request.headers.get('origin') !== url.origin) return json({error:'Request rejected.'},403);
    const db = env.DB;
    try {
      if (request.method === 'GET') {
        const result = await db.prepare('SELECT profile FROM student_profiles WHERE student_id = ?').bind(id).first();
        return json({profile:result ? JSON.parse(result.profile) : null});
      }
      if (request.method === 'DELETE') {
        await db.prepare('DELETE FROM student_profiles WHERE student_id = ?').bind(id).run();
        return json({profile:null});
      }
      if (request.method !== 'PUT') return json({error:'Method not allowed.'},405);
      if (!request.headers.get('content-type')?.startsWith('application/json')) return json({error:'Expected JSON.'},415);
      const text = await request.text();
      if (text.length > 1200000) return json({error:'Profile is too large.'},413);
      let profile;
      try { profile=readProfile(JSON.parse(text)); } catch { profile=null; }
      if (!profile) return json({error:'Check your profile details and try again.'},400);
      await db.prepare('INSERT INTO student_profiles (student_id,profile) VALUES (?,?) ON CONFLICT(student_id) DO UPDATE SET profile=excluded.profile')
        .bind(id,JSON.stringify(profile)).run();
      return json({profile});
    } catch {
      return json({error:'GradTwin could not access your profile. Try again shortly.'},503);
    }
  }
};
