/**
 * VEER DA DHABA — Restaurant Management System v2
 * Google Apps Script web app + Google Sheets.
 * Run setupRestaurant() once from the Apps Script editor.
 */
const DB = {
  Users:['userId','name','username','salt','passwordHash','role','active','createdAt'],
  Menu:['itemId','nameEn','nameHi','categoryEn','categoryHi','descriptionEn','descriptionHi','price','available','sortOrder'],
  Tables:['tableId','tableName','qrToken','status','area'],
  Orders:['orderId','createdAt','orderType','tableId','customerName','phone','itemsJson','subtotal','taxRate','taxAmount','discount','total','status','notes','prepStartedAt','readyAt','paymentStatus','paymentMethod','paymentRef','billNo'],
  Requests:['requestId','createdAt','tableId','orderId','type','message','status','closedAt'],
  Messages:['messageId','createdAt','senderRole','senderName','message','read'],
  Feedback:['feedbackId','createdAt','tableId','orderId','rating','comment'],
  Settings:['key','value'],
  AuditLog:['logId','createdAt','actor','action','recordId','details']
};
const APP = {name:'Veer Da Dhaba', version:'2.0', taxRate:0};

function doGet(e) {
  const q=(e && e.parameter) ? e.parameter : {};
  if(q.api!=='1') return ContentService.createTextOutput('Veer Da Dhaba API is running. Use the GitHub Pages frontend.')
    .setMimeType(ContentService.MimeType.TEXT);
  const callback=String(q.callback||'');
  if(!/^[$A-Z_a-z][$\w.]{0,80}$/.test(callback)) return ContentService.createTextOutput('Invalid callback').setMimeType(ContentService.MimeType.TEXT);
  let result;
  try {
    const payload=q.payload ? JSON.parse(q.payload) : {};
    result={ok:true,data:api(String(q.action||''),payload)};
  } catch(err) {
    result={ok:false,error:String(err && err.message ? err.message : err)};
  }
  const js=callback+'('+JSON.stringify(result).replace(/</g,'\\u003c')+');';
  return ContentService.createTextOutput(js).setMimeType(ContentService.MimeType.JAVASCRIPT);
}
function setupRestaurant() {
  const ss=SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(DB).forEach(n=>{
    let sh=ss.getSheetByName(n)||ss.insertSheet(n);
    if(sh.getLastRow()===0) sh.appendRow(DB[n]);
    else {
      const h=sh.getRange(1,1,1,Math.max(sh.getLastColumn(),DB[n].length)).getValues()[0];
      if(h[0]!==DB[n][0]) throw new Error('Unexpected header in '+n+'. Please check the sheet before setup.');
    }
    sh.setFrozenRows(1);
  });
  const settings=sheet_('Settings');
  if(settings.getLastRow()===1) {
    [['restaurantName',APP.name],['currency','INR'],['taxRate','0'],['upiId',''],['upiName','Veer Da Dhaba'],['address',''],['phone',''],['languageDefault','en'],['allowTakeaway','true']].forEach(r=>settings.appendRow(r));
  }
  const users=sheet_('Users');
  if(users.getLastRow()===1) {
    [['owner','Owner','owner','owner'],['reception','Receptionist','reception','receptionist'],['kitchen','Kitchen Staff','kitchen','kitchen']].forEach(a=>{
      const salt=Utilities.getUuid();
      users.appendRow(['U-'+Utilities.getUuid().slice(0,8),a[1],a[2],salt,hash_( 'ChangeMe123!',salt),a[3],true,new Date()]);
    });
  }
  const tables=sheet_('Tables');
  if(tables.getLastRow()===1) for(let i=1;i<=12;i++) tables.appendRow(['T'+i,'Table '+i,Utilities.getUuid(),'Available','Main Hall']);
  const menu=sheet_('Menu');
  if(menu.getLastRow()===1) {
    [['M001','Paneer Butter Masala','पनीर बटर मसाला','Main Course','मुख्य व्यंजन','Creamy tomato gravy','मलाईदार टमाटर ग्रेवी',240,true,1],
     ['M002','Dal Tadka','दाल तड़का','Main Course','मुख्य व्यंजन','Yellow lentils with tadka','तड़के वाली पीली दाल',160,true,2],
     ['M003','Butter Naan','बटर नान','Breads','रोटी','Soft tandoori naan','तंदूरी नान',45,true,3],
     ['M004','Jeera Rice','जीरा राइस','Rice','चावल','Fragrant cumin rice','जीरा राइस',140,true,4]].forEach(r=>menu.appendRow(r));
  }
  return 'Setup complete. Default staff password is ChangeMe123! Change it immediately in Staff Management.';
}
function sheet_(n){const s=SpreadsheetApp.getActiveSpreadsheet().getSheetByName(n);if(!s)throw new Error('Missing sheet '+n+'. Run setupRestaurant().');return s;}
function data_(n){
  const v=sheet_(n).getDataRange().getValues(); if(v.length<2)return [];
  const h=v[0]; return v.slice(1).filter(r=>r.some(x=>x!==''&&x!==null)).map(r=>{let o={};h.forEach((k,i)=>o[k]=r[i]);return o;});
}
function add_(n,o){const h=DB[n];sheet_(n).appendRow(h.map(k=>o[k]===undefined?'':o[k]));}
function patch_(n,key,id,changes){
  const sh=sheet_(n),v=sh.getDataRange().getValues(),h=v[0],ki=h.indexOf(key);
  for(let r=1;r<v.length;r++)if(String(v[r][ki])===String(id)){
    Object.keys(changes).forEach(k=>{const c=h.indexOf(k);if(c>=0)sh.getRange(r+1,c+1).setValue(changes[k]);});return true;
  } return false;
}
function hash_(p,s){return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(s)+'|'+String(p)+'|VeerDaDhaba-v2'));}
function setting_(k){const x=data_('Settings').find(r=>r.key===k);return x?String(x.value):'';}
function getSetting_(k){return setting_(k);}
function setSetting_(k,v){const sh=sheet_('Settings'),a=sh.getDataRange().getValues();for(let i=1;i<a.length;i++)if(a[i][0]===k){sh.getRange(i+1,2).setValue(v);return;}sh.appendRow([k,v]);}
function log_(actor,action,id,details){add_('AuditLog',{logId:Utilities.getUuid(),createdAt:new Date(),actor:actor||'system',action,recordId:id||'',details:details||''});}
function api(action,p){p=p||{};switch(action){
case 'health':return {name:APP.name,version:APP.version,ok:true};
case 'bootstrap':return bootstrap_(p);
case 'login':return login_(p);
case 'logout':return logout_(p);
case 'menu':return menu_();
case 'placeOrder':return placeOrder_(p);
case 'orderStatus':return orderStatus_(p);
case 'bill':return bill_(p);
case 'customerRequest':return customerRequest_(p);
case 'feedback':return feedback_(p);
case 'staffData':return staffData_(p);
case 'changeOrder':return changeOrder_(p);
case 'saveMenuItem':return saveMenuItem_(p);
case 'saveTable':return saveTable_(p);
case 'closeRequest':return closeRequest_(p);
case 'sendMessage':return sendMessage_(p);
case 'setPayment':return setPayment_(p);
case 'ownerStats':return ownerStats_(p);
case 'saveSetting':return saveSetting_(p);
case 'changePassword':return changePassword_(p);
case 'saveStaff':return saveStaff_(p);
default:throw new Error('Unsupported action');}}
function bootstrap_(p){
 const t=p.qr?data_('Tables').find(x=>String(x.qrToken)===String(p.qr)):null;
 return {restaurantName:setting_('restaurantName')||APP.name,table:t?{tableId:t.tableId,tableName:t.tableName}:null,
  settings:{upiId:setting_('upiId'),upiName:setting_('upiName'),taxRate:Number(setting_('taxRate')||0),address:setting_('address'),phone:setting_('phone')},
  initialOrder:p.order||''};
}
function login_(p){
 const u=data_('Users').find(x=>String(x.username).toLowerCase()===String(p.username||'').trim().toLowerCase()&&String(x.active)!=='false');
 if(!u||u.passwordHash!==hash_(p.password||'',u.salt))throw new Error('गलत username या password.');
 const token=Utilities.getUuid(),session={userId:u.userId,name:u.name,role:u.role,username:u.username};
 CacheService.getScriptCache().put('sess_'+token,JSON.stringify(session),21600);
 log_(u.username,'LOGIN','',u.role);return {token,user:{name:u.name,role:u.role}};
}
function auth_(token,roles){
 const s=CacheService.getScriptCache().get('sess_'+token);if(!s)throw new Error('Session expired. Please log in again.');
 const u=JSON.parse(s);if(roles&&roles.indexOf(u.role)<0)throw new Error('आपको इसकी अनुमति नहीं है.');return u;
}
function logout_(p){CacheService.getScriptCache().remove('sess_'+p.token);return true;}
function menu_(){return {items:data_('Menu').filter(x=>x.available===true||String(x.available)==='true').sort((a,b)=>Number(a.sortOrder)-Number(b.sortOrder)).map(x=>({...x,price:Number(x.price)}))};}
function placeOrder_(p){
 const orderType=p.orderType==='Takeaway'?'Takeaway':'Dine-in';
 const table=orderType==='Dine-in'?data_('Tables').find(t=>String(t.tableId)===String(p.tableId)):null;
 if(orderType==='Dine-in'&&!table)throw new Error('Valid table QR scan required.');
 const live=menu_().items,items=(p.items||[]).map(c=>{
  const m=live.find(x=>String(x.itemId)===String(c.itemId));if(!m)throw new Error('A selected menu item is unavailable.');
  const qty=Math.max(1,Math.min(50,Math.floor(Number(c.qty)||1)));
  return {itemId:m.itemId,nameEn:m.nameEn,nameHi:m.nameHi,price:m.price,qty,lineTotal:m.price*qty};
 });
 if(!items.length)throw new Error('Cart is empty.');
 const subtotal=items.reduce((a,x)=>a+x.lineTotal,0),taxRate=Number(setting_('taxRate')||0),taxAmount=Math.round(subtotal*taxRate)/100;
 const total=subtotal+taxAmount,id='VDD-'+Utilities.getUuid().slice(0,8).toUpperCase(),billNo='VDD-'+Utilities.formatDate(new Date(),Session.getScriptTimeZone(),'yyyyMMdd')+'-'+(data_('Orders').length+1);
 add_('Orders',{orderId:id,createdAt:new Date(),orderType,tableId:table?table.tableId:'Takeaway',customerName:p.customerName||'Guest',phone:p.phone||'',itemsJson:JSON.stringify(items),subtotal,taxRate,taxAmount,discount:0,total,status:'Pending confirmation',notes:p.notes||'',prepStartedAt:'',readyAt:'',paymentStatus:'Unpaid',paymentMethod:'',paymentRef:'',billNo});
 if(table)patch_('Tables','tableId',table.tableId,{status:'Ordering'});
 log_(p.customerName||'Customer','ORDER_PLACED',id,orderType);
 return {orderId:id,billNo,total,status:'Pending confirmation'};
}
function orderStatus_(p){
 const o=data_('Orders').find(x=>String(x.orderId)===String(p.orderId));if(!o)throw new Error('Order not found.');
 return {orderId:o.orderId,billNo:o.billNo,status:o.status,paymentStatus:o.paymentStatus,paymentMethod:o.paymentMethod,total:Number(o.total),items:JSON.parse(o.itemsJson||'[]'),orderType:o.orderType,tableId:o.tableId,createdAt:o.createdAt};
}
function bill_(p){
 const o=data_('Orders').find(x=>String(x.orderId)===String(p.orderId));if(!o)throw new Error('Bill not found.');
 return {restaurantName:setting_('restaurantName'),address:setting_('address'),phone:setting_('phone'),upiId:setting_('upiId'),upiName:setting_('upiName'),order:o,items:JSON.parse(o.itemsJson||'[]')};
}
function customerRequest_(p){
 if(!p.tableId)throw new Error('Table not identified.');
 add_('Requests',{requestId:'R-'+Utilities.getUuid().slice(0,8),createdAt:new Date(),tableId:p.tableId,orderId:p.orderId||'',type:p.type||'Waiter',message:p.message||'',status:'Open',closedAt:''});return true;
}
function feedback_(p){
 add_('Feedback',{feedbackId:'F-'+Utilities.getUuid().slice(0,8),createdAt:new Date(),tableId:p.tableId||'',orderId:p.orderId||'',rating:Math.max(1,Math.min(5,Number(p.rating)||5)),comment:p.comment||''});return true;
}
function staffData_(p){
 const u=auth_(p.token,['owner','receptionist','kitchen']);
 let orders=data_('Orders').filter(o=>!['Completed','Cancelled'].includes(o.status)).reverse().map(o=>({...o,items:JSON.parse(o.itemsJson||'[]')}));
 if(u.role==='kitchen')orders=orders.filter(o=>['Confirmed','Preparing'].includes(o.status));
 return {role:u.role,orders,requests:data_('Requests').filter(r=>r.status==='Open').reverse(),messages:data_('Messages').slice(-50),menu:data_('Menu'),tables:data_('Tables'),users:u.role==='owner'?data_('Users').map(x=>({userId:x.userId,name:x.name,username:x.username,role:x.role,active:x.active})):[]};
}
function changeOrder_(p){
 const u=auth_(p.token,['owner','receptionist','kitchen']);
 const transitions={ 'Pending confirmation':['Confirmed','Cancelled'],Confirmed:['Preparing','Cancelled'],Preparing:['Ready'],Ready:['Served'],Served:['Completed']};
 if(u.role==='kitchen'&&!['Preparing','Ready'].includes(p.status))throw new Error('Kitchen can only update preparation status.');
 const old=data_('Orders').find(o=>o.orderId===p.orderId);if(!old)throw new Error('Order not found.');
 if(u.role!=='owner'&&!(transitions[old.status]||[]).includes(p.status))throw new Error('Invalid order status transition.');
 const ch={status:p.status};if(p.status==='Preparing')ch.prepStartedAt=new Date();if(p.status==='Ready')ch.readyAt=new Date();
 patch_('Orders','orderId',p.orderId,ch);
 if(['Completed','Cancelled'].includes(p.status)&&old.orderType==='Dine-in')patch_('Tables','tableId',old.tableId,{status:'Available'});
 log_(u.username,'ORDER_STATUS',p.orderId,p.status);return true;
}
function saveMenuItem_(p){
 const u=auth_(p.token,['owner','receptionist']);
 if(!p.nameEn||!p.nameHi||Number(p.price)<0)throw new Error('English/Hindi name and valid price required.');
 const id=p.itemId||'M-'+Utilities.getUuid().slice(0,8);
 const row={itemId:id,nameEn:p.nameEn,nameHi:p.nameHi,categoryEn:p.categoryEn||'Other',categoryHi:p.categoryHi||'अन्य',descriptionEn:p.descriptionEn||'',descriptionHi:p.descriptionHi||'',price:Number(p.price),available:!!p.available,sortOrder:Number(p.sortOrder)||99};
 if(p.itemId)patch_('Menu','itemId',id,row);else add_('Menu',row);log_(u.username,'MENU_SAVE',id,row.nameEn);return true;
}
function saveTable_(p){const u=auth_(p.token,['owner','receptionist']);patch_('Tables','tableId',p.tableId,{status:p.status});log_(u.username,'TABLE_UPDATE',p.tableId,p.status);return true;}
function closeRequest_(p){auth_(p.token,['owner','receptionist']);patch_('Requests','requestId',p.requestId,{status:'Closed',closedAt:new Date()});return true;}
function sendMessage_(p){const u=auth_(p.token,['owner','receptionist','kitchen']);if(!String(p.message||'').trim())return true;add_('Messages',{messageId:Utilities.getUuid(),createdAt:new Date(),senderRole:u.role,senderName:u.name,message:String(p.message).slice(0,1000),read:false});return true;}
function setPayment_(p){const u=auth_(p.token,['owner','receptionist']);if(!['Paid','Unpaid','Pending verification'].includes(p.paymentStatus))throw new Error('Invalid payment status.');patch_('Orders','orderId',p.orderId,{paymentStatus:p.paymentStatus,paymentMethod:p.paymentMethod||'',paymentRef:p.paymentRef||''});log_(u.username,'PAYMENT_UPDATE',p.orderId,p.paymentStatus+' '+(p.paymentMethod||''));return true;}
function ownerStats_(p){
 auth_(p.token,['owner']);const o=data_('Orders'),paid=o.filter(x=>x.paymentStatus==='Paid');
 return {orderCount:o.length,revenue:paid.reduce((s,x)=>s+Number(x.total||0),0),unpaid:o.filter(x=>x.paymentStatus!=='Paid').length,openRequests:data_('Requests').filter(x=>x.status==='Open').length,feedback:data_('Feedback').slice(-30).reverse(),orders:o.slice(-30).reverse(),users:data_('Users').map(x=>({userId:x.userId,name:x.name,username:x.username,role:x.role,active:x.active})),settings:{restaurantName:setting_('restaurantName'),upiId:setting_('upiId'),upiName:setting_('upiName'),taxRate:setting_('taxRate'),address:setting_('address'),phone:setting_('phone')}};
}
function saveSetting_(p){const u=auth_(p.token,['owner']);const allowed=['restaurantName','upiId','upiName','taxRate','address','phone'];if(allowed.indexOf(p.key)<0)throw new Error('Setting not allowed.');setSetting_(p.key,p.value);log_(u.username,'SETTING_UPDATE',p.key,'updated');return true;}
function changePassword_(p){const u=auth_(p.token,['owner','receptionist','kitchen']);if(String(p.newPassword||'').length<10)throw new Error('Use at least 10 characters.');const salt=Utilities.getUuid();patch_('Users','userId',u.userId,{salt,passwordHash:hash_(p.newPassword,salt)});return true;}
function saveStaff_(p){const u=auth_(p.token,['owner']);if(!p.name||!p.username||!['owner','receptionist','kitchen'].includes(p.role))throw new Error('Complete all staff details.');const existing=data_('Users').find(x=>x.username===p.username);if(existing){patch_('Users','userId',existing.userId,{name:p.name,role:p.role,active:!!p.active});if(p.password){if(p.password.length<10)throw new Error('Password must be at least 10 characters.');const salt=Utilities.getUuid();patch_('Users','userId',existing.userId,{salt,passwordHash:hash_(p.password,salt)});}}else{if(!p.password||p.password.length<10)throw new Error('New staff password must be at least 10 characters.');const salt=Utilities.getUuid();add_('Users',{userId:'U-'+Utilities.getUuid().slice(0,8),name:p.name,username:p.username,salt,passwordHash:hash_(p.password,salt),role:p.role,active:true,createdAt:new Date()});}log_(u.username,'STAFF_SAVE',p.username,p.role);return true;}
