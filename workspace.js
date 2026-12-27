'use strict';
function validatePlan(q){
 const ok=v=>{if(!v) throw Error('Dữ liệu kế hoạch không hợp lệ.')};
 const text=s=>typeof s==='string'&&s.trim()&&s.length<=60;
 const num=v=>Number.isSafeInteger(v)&&v>=0&&v<=1e9;
 const shape=(o,list)=>ok(o&&typeof o==='object'&&Object.keys(o).every(k=>list.includes(k)));
 shape(q,['place','items','sale','n','fee','discount','actual','fixed','other','after','target','ship','free','fruit','library','ops']);
 ok(text(q.place)&&typeof q.after==='boolean'&&num(q.fixed)&&Array.isArray(q.items));
 for(const a of [q.ship,q.free])ok(Array.isArray(a)&&a.length===2&&a.every(num));
 for(const x of q.items){shape(x,['name','unit','size','use','price','alt','loss','stock']);ok(text(x.name)&&['bộ','cái','g','ml'].includes(x.unit)&&(x.alt===null||num(x.alt)));}
 shape(q.fruit,['a','b','q','la','lb','fa','fb','u','s','hard']);ok(typeof q.fruit.hard==='boolean');BCL.plan(q);BCL.fruit(q.fruit);
}
function verify(q){validatePlan(q);validateOps(q);validateLibrary(q.library);BCL.best(q);return q;}
const titles={home:['Sổ quán hôm nay','Dự toán một lượt bán theo kế hoạch hiện tại.'],prices:['Giá theo khu vực','Nhập báo giá của bạn hoặc dán bảng từ Excel.'],lots:['Kho nguyên liệu','Nhập lô, theo dõi hạn dùng và ưu tiên xuất lô gần hết hạn.'],fees:['Phí & đối soát','Kiểm tra từng đơn theo hợp đồng của quán.'],menu:['Thực đơn','Lưu và so sánh các công thức theo giá từng ly.'],data:['Dữ liệu của quán','Sao lưu trước khi đổi trình duyệt hoặc thiết bị.']};
function stamp(){ $('status').textContent=(dirty?'Chưa lưu':saved?'Đã lưu trên máy':'Kế hoạch mẫu');$('place').textContent=p.place;$('save').disabled=!validated;}
function extra(){
 validated=true;stamp();$('more').innerHTML='';$('answer').innerHTML='';$('editor').innerHTML='';
 if(['lots','prices'].includes(page))return renderOps(page);
 if(['fees','menu'].includes(page))return renderLibrary(page);
 if(page==='data'){
 $('editor').innerHTML=box('Bản sao trên thiết bị',note('Tệp JSON gồm công thức, giá, hồ sơ phí và phiếu kho. Lưu ở nơi riêng tư. Không có đồng bộ đám mây.')+'<div class="action">'+button('export','Tải bản sao JSON')+'</div>')+box('Khôi phục từ tệp','<label>Chọn bản sao JSON (tối đa 5 MB)<input type="file" id="restore" accept=".json,application/json"></label>'+note('Kiểm tra trước khi thay kế hoạch. Sau khi nhập, nhấn Lưu để thay bản lưu trên máy.'))+box('Xóa dữ liệu',note('Thao tác đặt lại sẽ xóa cả sổ quán và bản lưu.')+'<button class="danger" id="reset">Đặt lại toàn bộ</button>');
 $('answer').innerHTML=big('Công thức đã cất',String(p.library?.recipes.length||0))+row('Hồ sơ phí',p.library?.fees.length||0)+row('Báo giá',p.ops?.quotes.length||0)+row('Phiếu kho',p.ops?.moves.length||0);
 $('export').onclick=()=>{try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(verify(p))],{type:'application/json'}));a.download='ban-co-loi-'+BCLOps.today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);}catch(e){toast(e.message)}};
 $('restore').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>5e6)throw Error();const q=verify(JSON.parse(await file.text()));if(confirm('Thay kế hoạch hiện tại bằng bản sao tại '+q.place+' với '+q.items.length+' nguyên liệu?')){p=q;dirty=true;navigate('home')}}catch{toast('Không nhận bản sao: tệp quá lớn hoặc sai dữ liệu.')}e.target.value=''};return;
 }
 const base=BCL.plan(p),{winner:w}=BCL.best(p),day=BCLOps.today(),ops=p.ops||{moves:[],quotes:[]};
 const {lots}=BCLOps.validate(ops),expiry=lots.filter(x=>x.left&&x.expiry<=day).length;
 const covered=p.items.filter(x=>Object.keys(BCLOps.active(ops.quotes,p.place,x,day)).length).length;
 const link=(k,t)=>'<button data-page="'+k+'">'+t+' →</button>';
 const parts=[['Nguyên liệu',base.ingredients],['Vận chuyển nhập',base.ship],['Phí sàn',base.charge*p.n],['Khuyến mãi & khác',(p.other+p.discount)*p.n]];
 const total=parts.reduce((s,x)=>s+x[1],0);
 $('editor').innerHTML=box('Chi phí cho '+p.n+' ly', '<div class="composition">'+parts.map(([name,value])=>'<div>'+row(name,money(value))+'<meter min="0" max="'+(total||1)+'" value="'+value+'"></meter></div>').join('')+'</div>'+row('Tổng chi phí đã nhập',money(total))+note('Giá thay thế nguồn A. Chưa trừ chi phí cố định và các khoản chưa nhập.')+'<div class="action">'+link('tea','Sửa kế hoạch')+link('fees','Kiểm tra phí')+'</div>')+box('Việc cần kiểm tra','<div class="task">'+link('prices','Báo giá vùng')+'<span>'+covered+'/'+p.items.length+' dòng có giá còn hạn</span></div><div class="task">'+link('lots','Hạn dùng')+'<span>'+expiry+' lô còn tồn đến hạn hoặc đã hết hạn</span></div><div class="task">'+link('menu','Thực đơn')+'<span>'+(p.library?.recipes.length||0)+' công thức đã lưu trong sổ</span></div>');
 $('answer').innerHTML=big('Còn lại dự kiến / ly',money(base.left/p.n),base.left<0)+row('Doanh thu trước giảm',money(p.n*p.sale))+row('Còn lại cả lượt',money(base.left))+row('Mục tiêu / ly',money(p.target))+'<button data-page="tea">Tính giá bán →</button>';
 $('more').innerHTML=box('Giỏ mua đề xuất',row('Cần chuẩn bị',money(w.cash))+row('So với chỉ mua A',money(base.cash-w.cash)+' ít hơn')+note('So giá đã nhập, gồm phí giao. Chưa xác nhận tồn tại nhà cung cấp.')+link('buy','Xem danh sách mua'));
}
function setup(){
 $('place').onclick=()=>{if(!validated)return toast('Sửa số liệu trước khi đổi vùng.');modal('<h2>Điểm nhận hàng</h2>'+note('Đổi vùng lọc báo giá, không tự thay giá kế hoạch hay kho. Kiểm tra lại phí trước khi mua.')+'<form id="locationForm"><label>Khu vực<input id="locationInput" required maxlength="60" value="'+esc(p.place)+'"></label><button class="primary">Đổi khu vực</button></form>');$('locationForm').onsubmit=e=>{e.preventDefault();const s=$('locationInput').value.trim();if(!s)return;p.place=s;dirty=true;$('modal').close();navigate('prices')};};
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
}
