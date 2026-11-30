async (page) => {
 await page.route('**/api/**', async route => {
  const path = new URL(route.request().url()).pathname;
  let body = {}; let status = 200;
  if (path === '/api/v1/users/me') body = {user_id:'visual-user',first_names:'Ana',last_names:'Perez',email:'visual@example.com',phone:'+573001234567',country:'CO',account_status:'active',registered_at:'2026-11-01T12:00:00Z',is_premium:false,roles:['investor'],kyc_status:'ACTIVE',kyc_status_unavailable:false,interests:[],investor_level:'beginner',mfa_enrolled:true};
  else if (path === '/api/v1/notifications') body = Array.from({length:12}, (_,i)=>({id:String(i),event_type:i%2?'order_updates':'balance_changes',payload:i%2?{order_id:'orden-de-prueba',cause:'scheduled',symbol:'AAPL'}:{amount:'100.00',currency:'USD',direction:'INCOMING'},created_at:'2026-11-29T15:00:00Z'}));
  else if (path === '/api/v1/users/preferences/channels') body={preferences:[{event_type:'price_changes',channel:'in_app',enabled:true}]};
  else { status=503; body={code:'VISUAL_TEST_UNAVAILABLE'}; }
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.setViewportSize({width:1440,height:1000});
 await page.goto('http://localhost:3105/dashboard');
}
