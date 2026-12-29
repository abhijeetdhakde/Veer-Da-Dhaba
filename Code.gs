const SHEETS = {
  Users: ['userId','name','username','passwordHash','role','active'],
  Menu: ['itemId','name','category','description','price','available'],
  Tables: ['tableId','tableName','qrToken','status'],
  Orders: ['orderId','createdAt','tableId','customerName','itemsJson','total','status','notes','prepStartedAt','readyAt','paymentStatus','paymentMethod'],
  Requests: ['requestId','createdAt','tableId','type','message','status'],
  Messages: ['messageId','createdAt','senderRole','message','read'],
  Feedback: ['feedbackId','createdAt','tableId','rating','comment'],
  Settings: ['key','value']
};

function doGet(e) {
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle(getSetting_('restaurantName') || 'Restaurant Ordering')
    .addMetaTag('viewport','width=device-width, initial-scale=1');
}
function include(filename) { return HtmlService.createHtmlOutputFromFile(filename).getContent(); }

function setupRestaurant() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SHEETS).forEach(name => {
    let sh = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sh.getLastRow() === 0) sh.appendRow(SHEETS[name]);
  });
  const settings = ss.getSheetByName('Settings');
  if (settings.getLastRow() < 2) {
    settings.appendRow(['restaurantName','My Restaurant']);
    settings.appendRow(['upiId','']);
    settings.appendRow(['currency','INR']);
  }
  const users = ss.getSheetByName('Users');
  if (users.getLastRow() < 2) {
    users.appendRow(['owner01','Restaurant Owner','owner','', 'owner', true]);
    users.appendRow(['reception01','Receptionist','reception','', 'receptionist', true]);
    users.appendRow(['kitchen01','Kitchen Staff','kitchen','', 'kitchen', true]);
    ['owner','reception','kitchen'].forEach((u,i) => {
      const row = i+2;
      users.getRange(row,4).setValue(hashPassword_('ChangeMe123!'));
    });
  }
  const tables = ss.getSheetByName('Tables');
  if (tables.getLastRow() < 2) {
    for (let i=1;i<=10;i++) tables.appendRow(['T'+i,'Table '+i,Utilities.getUuid(),'Available']);
  }
  return 'Setup complete. Default staff passwords: ChangeMe123! — change them immediately.';
}

function api(action, payload) {
  payload = payload || {};
  switch(action) {
    case 'bootstrap': return bootstrap_(payload);
    case 'login': return login_(payload);
    case 'logout': return logout_(payload);
    case 'customerMenu': return customerMenu_();
    case 'placeOrder': return placeOrder_(payload);
    case 'getOrder': return getOrder_(payload);
    case 'customerRequest': return customerRequest_(payload);
    case 'feedback': return feedback_(payload);
    case 'staffData': return staffData_(payload);
    case 'updateOrder': return updateOrder_(payload);
    case 'updateMenu': return updateMenu_(payload);
    case 'updateTable': return updateTable_(payload);
    case 'sendMessage': return sendMessage_(payload);
    case 'addMenuItem': return addMenuItem_(payload);
    case 'ownerReport': return ownerReport_(payload);
    case 'updatePayment': return updatePayment_(payload);
    case 'updateSetting': return updateSetting_(payload);
    default: throw new Error('Unknown action');
  }
}
function sheet_(name) { return SpreadsheetApp.getActive().getSheetByName(name); }
function rows_(name) {
  const values=sheet_(name).getDataRange().getValues();
  const headers=values.shift();
  return values.filter(r=>r.some(v=>v!=='')).map(r=>{
    const o={}; headers.forEach((h,i)=>o[h]=r[i]); return o;
  });
}
function append_(name,obj) {
  const headers=SHEETS[name]; sheet_(name).appendRow(headers.map(h=>obj[h]===undefined?'':obj[h]));
}
function updateById_(name,idField,id,patch) {
  const sh=sheet_(name), vals=sh.getDataRange().getValues(), headers=vals[0];
  const idx=headers.indexOf(idField);
  for(let r=1;r<vals.length;r++) if(String(vals[r][idx])===String(id)) {
    Object.keys(patch).forEach(k=>{const c=headers.indexOf(k); if(c>=0) sh.getRange(r+1,c+1).setValue(patch[k]);});
    return true;
  } return false;
}
function hashPassword_(p) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(p)+'|restaurant-app-salt'));
}
function getSetting_(key) {
  const x=rows_('Settings').find(r=>r.key===key); return x ? x.value : '';
}
function bootstrap_(p) {
  const tables=rows_('Tables');
  let table=null;
  if(p.token) table=tables.find(t=>String(t.qrToken)===String(p.token));
  return {restaurantName:getSetting_('restaurantName')||'Restaurant', table:table?{tableId:table.tableId,tableName:table.tableName}:null};
}
function login_(p) {
  const u=rows_('Users').find(x=>String(x.username).toLowerCase()===String(p.username).toLowerCase() && String(x.active)!=='false');
  if(!u || u.passwordHash!==hashPassword_(p.password)) throw new Error('Invalid username or password');
  const token=Utilities.getUuid();
  CacheService.getScriptCache().put('session_'+token, JSON.stringify({userId:u.userId,name:u.name,role:u.role}), 21600);
  return {token,user:{name:u.name,role:u.role}};
}
function session_(token, allowed) {
  const raw=CacheService.getScriptCache().get('session_'+token);
  if(!raw) throw new Error('Session expired. Please log in again.');
  const s=JSON.parse(raw);
  if(allowed && allowed.indexOf(s.role)<0) throw new Error('You do not have permission for this action.');
  return s;
}
function logout_(p) { CacheService.getScriptCache().remove('session_'+p.token); return true; }
function customerMenu_() {
  return {items:rows_('Menu').filter(x=>x.available===true || String(x.available).toLowerCase()==='true').map(x=>({itemId:x.itemId,name:x.name,category:x.category,description:x.description,price:Number(x.price)}))};
}
function placeOrder_(p) {
  const table=rows_('Tables').find(t=>String(t.tableId)===String(p.tableId));
  if(!table) throw new Error('Invalid table. Please scan the table QR again.');
  const menu=customerMenu_().items, chosen=(p.items||[]);
  if(!chosen.length) throw new Error('Please select at least one item.');
  const items=chosen.map(c=>{
    const m=menu.find(x=>x.itemId===c.itemId); if(!m) throw new Error('An item is no longer available.');
    const qty=Math.max(1,Math.min(50,Number(c.qty)||1)); return {itemId:m.itemId,name:m.name,price:m.price,qty,subtotal:m.price*qty};
  });
  const total=items.reduce((s,x)=>s+x.subtotal,0), id='ORD-'+Utilities.getUuid().slice(0,8).toUpperCase();
  append_('Orders',{orderId:id,createdAt:new Date(),tableId:table.tableId,customerName:p.customerName||'Guest',itemsJson:JSON.stringify(items),total,status:'Pending confirmation',notes:p.notes||'',prepStartedAt:'',readyAt:'',paymentStatus:'Unpaid',paymentMethod:''});
  updateById_('Tables','tableId',table.tableId,{status:'Ordering'});
  return {orderId:id,total,status:'Pending confirmation'};
}
function getOrder_(p) {
  const o=rows_('Orders').find(x=>String(x.orderId)===String(p.orderId));
  if(!o) throw new Error('Order not found');
  return {orderId:o.orderId,status:o.status,total:Number(o.total),paymentStatus:o.paymentStatus,items:JSON.parse(o.itemsJson||'[]'),tableId:o.tableId};
}
function customerRequest_(p) {
  append_('Requests',{requestId:'REQ-'+Utilities.getUuid().slice(0,8),createdAt:new Date(),tableId:p.tableId,type:p.type||'Waiter',message:p.message||'',status:'Open'});
  return true;
}
function feedback_(p) {
  append_('Feedback',{feedbackId:'FB-'+Utilities.getUuid().slice(0,8),createdAt:new Date(),tableId:p.tableId,rating:Number(p.rating),comment:p.comment||''}); return true;
}
function staffData_(p) {
  const s=session_(p.token,['owner','receptionist','kitchen']);
  const orders=rows_('Orders').filter(o=>!['Completed','Cancelled'].includes(o.status)).reverse().map(o=>({...o,items:JSON.parse(o.itemsJson||'[]')}));
  const data={orders,requests:rows_('Requests').filter(x=>x.status==='Open').reverse(),messages:rows_('Messages').slice(-60),menu:rows_('Menu'),tables:rows_('Tables')};
  if(s.role==='kitchen') return {role:s.role,orders:orders.filter(o=>['Confirmed','Preparing'].includes(o.status)),messages:data.messages};
  if(s.role==='receptionist') return {role:s.role,...data};
  return {role:s.role,...data};
}
function updateOrder_(p) {
  const s=session_(p.token,['owner','receptionist','kitchen']);
  const allowed=['Pending confirmation','Confirmed','Preparing','Ready','Served','Completed','Cancelled'];
  if(allowed.indexOf(p.status)<0) throw new Error('Invalid status');
  const patch={status:p.status};
  if(p.status==='Preparing') patch.prepStartedAt=new Date();
  if(p.status==='Ready') patch.readyAt=new Date();
  updateById_('Orders','orderId',p.orderId,patch);
  if(p.status==='Completed' || p.status==='Cancelled') {
    const o=rows_('Orders').find(x=>x.orderId===p.orderId);
    if(o) updateById_('Tables','tableId',o.tableId,{status:'Available'});
  }
  return true;
}
function updateMenu_(p) {
  session_(p.token,['owner','receptionist']);
  updateById_('Menu','itemId',p.itemId,{name:p.name,category:p.category,description:p.description,price:Number(p.price),available:!!p.available}); return true;
}
function addMenuItem_(p) {
  session_(p.token,['owner','receptionist']);
  append_('Menu',{itemId:'M-'+Utilities.getUuid().slice(0,8),name:p.name,category:p.category,description:p.description||'',price:Number(p.price),available:true}); return true;
}
function updateTable_(p) {
  session_(p.token,['owner','receptionist']);
  updateById_('Tables','tableId',p.tableId,{status:p.status}); return true;
}
function sendMessage_(p) {
  session_(p.token,['owner','receptionist','kitchen']);
  append_('Messages',{messageId:'MSG-'+Utilities.getUuid().slice(0,8),createdAt:new Date(),senderRole:p.role,message:p.message,read:false}); return true;
}
function updatePayment_(p) {
  session_(p.token,['owner','receptionist']);
  updateById_('Orders','orderId',p.orderId,{paymentStatus:p.paymentStatus,paymentMethod:p.paymentMethod||''}); return true;
}
function updateSetting_(p) {
  session_(p.token,['owner']);
  const sh=sheet_('Settings'), vals=sh.getDataRange().getValues();
  for(let i=1;i<vals.length;i++) if(vals[i][0]===p.key){sh.getRange(i+1,2).setValue(p.value);return true;}
  sh.appendRow([p.key,p.value]); return true;
}
function ownerReport_(p) {
  session_(p.token,['owner']);
  const orders=rows_('Orders'), total=orders.reduce((s,o)=>s+Number(o.total||0),0);
  return {orders:orders.length,revenue:total,unpaid:orders.filter(o=>o.paymentStatus!=='Paid').length,feedback:rows_('Feedback'),users:rows_('Users').map(u=>({name:u.name,username:u.username,role:u.role,active:u.active})),restaurantName:getSetting_('restaurantName')};
}
