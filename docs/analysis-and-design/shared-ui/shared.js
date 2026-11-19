'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const paths = {
    bridge:'M2 19h20M5 20V5m14 15V5M2 15c4 0 8-3 10-7 2 4 6 7 10 7M9 13v6m6-6v6',
    menu:'M4 6h16M4 12h16M4 18h16',close:'m6 6 12 12M18 6 6 18',
    shield:'M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6z M8 12l3 3 5-6',check:'m5 12 4 4L19 6',
    clock:'M12 8v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',arrow:'M4 12h16m-6-6 6 6-6 6',
    file:'M14 2H6v20h12V6z M14 2v5h5M9 12h6m-6 4h6',lock:'M6 10h12v11H6zM8 10V7a4 4 0 0 1 8 0v3',
    info:'M12 10v7m0-11v1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',chevron:'m8 10 4 4 4-4'
  };
  const icon = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(paths[name]||paths.info)+'"/></svg>';
  const button = (text,action,variant='',attrs='') => '<button type="button" class="button '+variant+'" data-action="'+action+'" '+attrs+'>'+text+'</button>';
  const link = (text,view,variant='') => '<a class="button '+variant+'" href="?view='+view+'" data-view="'+view+'">'+text+'</a>';
  const badge = (text,kind='') => '<span class="badge '+kind+'">'+icon(kind==='success'?'check':kind==='warning'?'clock':'info')+escape(text)+'</span>';
  const alert = (title,copy='',kind='') => '<div class="alert '+kind+'" role="'+(kind==='error'?'alert':'status')+'">'+icon(kind==='success'?'check':'info')+'<div><strong>'+escape(title)+'</strong>'+(copy?'<p>'+escape(copy)+'</p>':'')+'</div></div>';
  const banner = (title,copy='') => '<section class="banner"><h1>'+escape(title)+'</h1>'+(copy?'<p class="secondary">'+escape(copy)+'</p>':'')+'</section>';
  const people = [
    {initials:'MA',name:'Nguyễn Minh Anh',subject:'Toán',school:'ĐH Sư phạm TP.HCM',rate:'250.000 ₫/giờ',bio:'Cùng bạn xây nền tảng vững chắc, hiểu phương pháp và tự tin giải bài.'},
    {initials:'TL',name:'Lê Thảo Linh',subject:'Tiếng Anh',school:'ĐH Khoa học Xã hội và Nhân văn',rate:'200.000 ₫/giờ',bio:'Luyện giao tiếp và củng cố ngữ pháp qua những tình huống gần gũi.'},
    {initials:'HN',name:'Trần Hoàng Nam',subject:'Vật lý',school:'ĐH Khoa học Tự nhiên',rate:'220.000 ₫/giờ',bio:'Kết nối công thức với hiện tượng, luyện tư duy và kỹ năng trình bày.'}
  ];
  const params = new URLSearchParams(location.search);
  const views=['home','typography','tokens','components','list','details','account','form','admin','states','signin'];
  const roles=['guest','loading','learner','applicant','tutor','admin','expired'];
  const phases=['ready','loading','empty','no-results','error','pending','success','unknown-saved','unknown-not-saved','unknown-unresolved'];
  const state={view:views.includes(params.get('view'))?params.get('view'):'home',role:roles.includes(params.get('role'))?params.get('role'):'guest',phase:phases.includes(params.get('state'))?params.get('state'):'ready',person:0,menu:false,account:false,filter:'',keyword:'',step:1,dirty:false,errors:{},saving:false,draft:{name:'',phone:'',email:'',group:'',institution:'',detail:''},files:{},decision:'pending',decisionReason:'',profile:null,authMode:'signin',authDraft:{},authReturn:null,appSubmitted:false};
  state.verified=state.role==='tutor';state.activeNav=navItems().some(([label,view])=>label===params.get('nav')&&view===state.view)?params.get('nav'):'';
  let modalTrigger,modalAction,modalScroll=0,modalResolver=null,toastTimer;
  function navItems(){
    if(state.role==='admin')return [['Xác minh gia sư','admin'],['Giao dịch','states'],['Tranh chấp và hoàn phí','states']];
    if(state.role==='tutor')return [['Bảng tin lớp','states'],['Ứng tuyển của tôi','states'],['Lịch học','states'],['Tin nhắn','states'],['Giao dịch','states']];
    if(['learner','applicant'].includes(state.role))return [['Tìm gia sư','list'],['Yêu cầu học của tôi','states'],['Lịch học','states'],['Tin nhắn','states']];
    return [['Trang chủ','home'],['Tìm gia sư','list'],['Bảng tin lớp','states']];
  }
  function identity(mobile=false){
    if(state.role==='loading')return '<div class="header-loading" role="status" aria-label="Đang kiểm tra phiên đăng nhập"></div>';
    if(['guest','expired'].includes(state.role))return button('Đăng nhập','open-signin','primary');
    const segment=state.role==='admin'?'':'<div class="segment" role="group" aria-label="Chế độ sử dụng"><button data-action="mode-learner" aria-pressed="'+(state.role!=='tutor')+'">Người học</button><button data-action="mode-tutor" aria-pressed="'+(state.role==='tutor')+'">Gia sư</button></div>';
    const menu='<div class="account-full stack"><strong>'+escape(state.profile?.name||'Nguyễn Trần Minh Anh')+'</strong><span class="secondary">'+(state.role==='admin'?'Quản trị viên':state.role==='tutor'?'Chế độ Gia sư':'Chế độ Người học')+'</span></div>'+link('Thông tin tài khoản','account','ghost')+(state.role==='admin'?link('Quản trị','admin','ghost'):(['tutor','applicant'].includes(state.role)?link('Hồ sơ gia sư','form','ghost'):'')+link('Trạng thái xác minh','states','ghost'))+button('Đăng xuất','signout','ghost');
    if(mobile)return segment+menu;
    return segment+'<div class="account"><button class="button ghost account-trigger" data-action="account" aria-expanded="'+state.account+'" aria-controls="account-menu"><span class="avatar" aria-hidden="true">MA</span><span class="account-name">Tài khoản</span>'+icon('chevron')+'</button><div class="dropdown" id="account-menu" '+(!state.account?'hidden':'')+'>'+menu+'</div></div>';
  }
  function renderHeader(){
    const items=navItems(),active=items.findIndex(([label,v])=>state.view===v&&(state.activeNav?state.activeNav===label:v!=='states'));
    const links=items.map(([label,v],i)=>'<a href="?view='+v+'&amp;nav='+encodeURIComponent(label)+'" data-view="'+v+'" data-nav="'+label+'" class="nav-link"'+(i===active?' aria-current="page"':'')+'>'+label+'</a>').join('');
    $('#header').innerHTML='<div class="container header-inner"><a class="brand" href="?view=home" data-view="home"><span class="brand-mark">'+icon('bridge')+'</span>TutorBridge</a><nav class="desktop-nav" aria-label="Điều hướng chính">'+links+'</nav><div class="identity">'+identity()+'</div><button class="icon-button menu-trigger" data-action="menu" aria-label="'+(state.menu?'Đóng menu':'Mở menu')+'" aria-expanded="'+state.menu+'" aria-controls="mobile-menu">'+icon(state.menu?'close':'menu')+'</button></div><div class="container mobile-menu" id="mobile-menu" '+(!state.menu?'hidden':'')+'><nav aria-label="Điều hướng trên thiết bị nhỏ">'+links+'</nav><div class="identity-mobile">'+identity(true)+'</div></div>';
    fitHeader();
  }
  function fitHeader(){
    $('#header').classList.remove('compact');if(innerWidth<1024)return;
    const inner=$('.header-inner'),nav=$('.desktop-nav'),id=$('.identity'),brand=$('.header .brand');
    const navWidth=[...nav.children].reduce((n,e)=>n+e.getBoundingClientRect().width,0)+Math.max(0,nav.children.length-1)*4;
    if(brand.getBoundingClientRect().width+id.getBoundingClientRect().width+navWidth+32>inner.clientWidth-48)$('#header').classList.add('compact');
  }
  function field(name,label,value='',o={}){
    const error=state.errors[name],attrs=' id="'+name+'" name="'+name+'"'+(o.optional?'':' required')+' aria-describedby="'+name+'-hint '+name+'-error"'+(error?' aria-invalid="true"':'');let control;
    if(o.options)control='<select'+attrs+'>'+o.options.map(([v,t])=>'<option value="'+escape(v)+'"'+(value===v?' selected':'')+'>'+escape(t)+'</option>').join('')+'</select>';
    else if(o.textarea)control='<textarea'+attrs+' maxlength="1000">'+escape(value)+'</textarea>';
    else control='<input'+attrs+' type="'+(o.type||'text')+'" value="'+escape(value)+'"'+(o.autocomplete?' autocomplete="'+o.autocomplete+'"':'')+(o.disabled?' disabled':'')+'>';
    return '<div class="field"><label for="'+name+'">'+label+(o.optional?'':' <span class="required" aria-hidden="true">*</span>')+'</label>'+control+'<p class="secondary" id="'+name+'-hint"'+(!o.hint?' hidden':'')+'>'+escape(o.hint||'')+'</p><p class="error-text" id="'+name+'-error"'+(!error?' hidden':'')+'>'+escape(error||'')+'</p></div>';
  }
  function errorSummary(){return Object.keys(state.errors).length?'<div class="error-summary" tabindex="-1" role="alert"><strong>Vui lòng kiểm tra thông tin</strong><ul>'+Object.entries(state.errors).map(([k,v])=>'<li><a href="#'+k+'" data-focus="'+k+'">'+escape(v)+'</a></li>').join('')+'</ul></div>':'';}
  function card(p,index){return '<article class="panel tutor-card"><div class="between"><span class="avatar large" aria-hidden="true">'+p.initials+'</span>'+badge('Đã xác minh','success')+'</div><div class="stack"><h2>'+p.name+'</h2><p class="secondary">'+p.school+'</p><div class="tags"><span class="tag">'+p.subject+'</span><span class="tag">Trực tuyến</span></div><p>'+p.bio+'</p></div><div class="card-bottom"><strong class="price">'+p.rate+'</strong>'+button('Xem hồ sơ','person','','data-person="'+index+'"')+'</div></article>';}
  function home(){return '<section class="hero"><div class="hero-copy"><span class="eyebrow">CÙNG BẠN TIẾN BỘ MỖI NGÀY</span><h1>Đúng gia sư.<br>Vững từng bước.</h1><p>Tìm người đồng hành phù hợp, học phí rõ ràng và hồ sơ đã được xác minh.</p><div class="row">'+link('Tìm gia sư '+icon('arrow'),'list','primary large')+button('Trở thành gia sư','become','large')+'</div></div><div class="hero-art" aria-hidden="true">'+icon('bridge')+'<div class="row"><span class="avatar">MA</span><span class="avatar">TL</span><span class="avatar">HN</span></div><p class="secondary" style="text-align:center;margin-top:16px">Kết nối bằng sự tin cậy.</p></div></section><div class="trust"><span>'+icon('shield')+' Hồ sơ đã xác minh</span><span>'+icon('clock')+' Chủ động thời gian học</span><span>'+icon('check')+' Học phí minh bạch</span></div><section class="stack-lg"><div class="between"><div><h2>Gia sư đồng hành cùng bạn</h2><p class="secondary">Tìm người dạy phù hợp với mục tiêu học tập.</p></div>'+link('Xem tất cả','list','ghost')+'</div><div class="grid cols-3">'+people.map(card).join('')+'</div></section>';}
  function typography(){return banner('Chữ rõ ràng. Trải nghiệm nhất quán.','Cùng một hệ chữ cho tiêu đề, nội dung và các thao tác.')+'<section class="panel section"><div class="between"><h2>Bridge Sans</h2>'+badge('400 · 700')+'</div><div class="type-sample"><span class="meta">TIÊU ĐỀ TRANG · 32 / 24 PX</span><p class="sample-title">Cùng bạn học tốt mỗi ngày</p></div><div class="type-sample"><span class="meta">TIÊU ĐỀ MỤC · 20 PX</span><h2>Chọn người đồng hành phù hợp</h2></div><div class="type-sample"><span class="meta">NỘI DUNG · 16 PX / 400</span><p>Người học chủ động lựa chọn gia sư, tìm hiểu kinh nghiệm và học phí trước khi bắt đầu.</p></div><div class="type-sample"><span class="meta">NHÃN & THAO TÁC · 14 PX / 700</span><div class="row">'+button('Lưu thông tin','sample-save','primary')+button('Quay lại','sample-back')+'</div></div><div class="type-sample"><span class="meta">CHỮ PHỤ · 14 PX / 400</span><p class="secondary">Bạn có thể cập nhật thông tin trước khi gửi hồ sơ.</p></div><div class="type-sample"><span class="meta">KIỂM TRA DẤU TIẾNG VIỆT</span><p>Ă Â Đ Ê Ô Ơ Ư · Ắ Ằ Ẳ Ẵ Ặ · Ấ Ầ Ẩ Ẫ Ậ · Ế Ề Ể Ễ Ệ</p><p>Nguyễn Trần Trọng Nhân · Đăng ký · Xác nhận · 250.000 ₫/giờ</p><strong>Nguyễn Trần Trọng Nhân · Đăng ký · Xác nhận · 250.000 ₫/giờ</strong></div></section>';}
  function tokens(){const colors=[['Nền trang','--paper'],['Bề mặt','--surface'],['Nền điểm nhấn','--warm'],['Trang trí','--orbit'],['Chữ chính','--ink'],['Chữ phụ','--muted'],['Hành động chính','--accent'],['Di chuột','--accent-hover'],['Đường viền','--line'],['Nền nhẹ','--soft'],['Thành công','--success'],['Chú ý','--warning'],['Lỗi','--error'],['Viền thương hiệu','--gold-line']];return banner('Màu sắc & nhịp điệu','Một bộ giá trị dùng chung cho mọi màn hình.')+'<section class="panel section stack-lg"><h2>Bảng màu</h2><div class="token-grid">'+colors.map(([label,key])=>'<div><div class="swatch" style="background:var('+key+')"></div><strong>'+label+'</strong><p class="meta">'+key+' · '+getComputedStyle(document.documentElement).getPropertyValue(key).trim()+'</p></div>').join('')+'</div></section><section class="grid cols-2 section"><div class="panel stack"><h2>Khoảng cách</h2><p class="secondary">Nhịp 4 px · 8 · 12 · 16 · 24 · 32</p><div class="row">'+[8,12,16,24,32].map(n=>'<div style="width:'+n+'px;height:32px;background:var(--accent);border-radius:4px" aria-label="'+n+' px"></div>').join('')+'</div></div><div class="panel stack"><h2>Hình dạng & bề mặt</h2><div class="row">'+button('Nút hành động','sample-save','primary')+'<span class="tag">10 px · ô nhập</span>'+badge('16 px · thẻ')+'</div><p class="secondary">Hộp thoại 24 px · Nút dạng viên 999 px</p></div></section>';}
  function components(){return banner('Các thành phần dùng chung','Cùng một cách hiển thị và phản hồi trong toàn bộ trải nghiệm.')+'<section class="panel section stack"><h2>Nút & liên kết</h2><div class="component-row"><p class="secondary">Hành động chính · Thứ cấp · Nhẹ · Cần thận trọng</p><div class="sample-actions">'+button('Lưu thông tin','sample-save','primary')+button('Quay lại','sample-back')+button('Tìm hiểu thêm','help','ghost')+button('Xóa thông tin','delete-example','destructive')+'</div></div><div class="component-row"><p class="secondary">Bàn phím · Vô hiệu hóa · Đang xử lý</p><div class="sample-actions">'+button('Đang được chọn','sample-save','primary is-focus')+button('Chưa khả dụng','sample-save','','disabled')+'<button class="button primary" type="button" disabled aria-busy="true"><span class="spinner" aria-hidden="true"></span>Đang lưu…</button></div></div><div class="component-row"><p class="secondary">Kích thước</p><div class="sample-actions">'+button('Lớn · 48 px','sample-save','primary large')+button('Chuẩn · 44 px','sample-save')+button('Gọn · 36 px','sample-save','compact')+'</div></div></section><section class="panel section stack"><h2>Ô nhập & lựa chọn</h2><div class="grid cols-2">'+field('sample-name','Họ và tên','Nguyễn Minh Anh')+field('sample-subject','Môn học','Toán',{options:[['Toán','Toán'],['Tiếng Anh','Tiếng Anh']]})+field('sample-disabled','Thông tin đã ghi nhận','Đã xác minh',{disabled:true})+'<div class="field"><label for="sample-error">Email <span class="required">*</span></label><input id="sample-error" value="minhanh@" aria-invalid="true" aria-describedby="sample-error-text"><p class="error-text" id="sample-error-text">Vui lòng nhập email hợp lệ.</p></div></div>'+field('sample-note','Lời nhắn','Mình muốn củng cố kiến thức trước kỳ thi.',{textarea:true,optional:true})+'<label class="checkline"><input type="checkbox">Tôi muốn nhận thông báo khi có cập nhật.</label></section><section class="panel section stack"><h2>Trạng thái & phản hồi</h2><div class="row">'+badge('Đã xác minh','success')+badge('Chờ xét duyệt','warning')+badge('Bị từ chối','error')+badge('Cần bổ sung','warning')+badge('Thông tin')+'</div>'+alert('Đã lưu thông tin','Bạn có thể mở lại hồ sơ để xem thông tin mới.','success')+alert('Cần kiểm tra lại','Vui lòng sửa những mục được đánh dấu.','error')+'<div class="row">'+button('Xem thông báo ngắn','sample-save')+button('Mở hộp thoại dài','long-dialog')+button('Xem lời nhắc đăng nhập','auth-example')+'</div></section>';}
  function empty(title,copy,actions){return '<div class="panel empty"><div class="empty-symbol">'+icon('file')+'</div><h2>'+title+'</h2><p class="secondary">'+copy+'</p><div class="row">'+actions+'</div></div>';}
  function list(){return banner('Tìm gia sư','Chọn người đồng hành phù hợp với nhu cầu của bạn.')+'<form class="panel filters section" id="filters">'+field('filter-subject','Môn học',state.filter,{optional:true,options:[['','Tất cả môn học'],['Toán','Toán'],['Tiếng Anh','Tiếng Anh'],['Vật lý','Vật lý']]})+field('filter-keyword','Tìm theo tên',state.keyword,{optional:true})+'<button class="button primary" type="submit">Tìm kiếm</button></form>'+(state.filter||state.keyword?'<div class="row section">'+badge(state.filter||state.keyword)+button('Xóa bộ lọc','clear-filter','ghost')+'</div>':'')+'<section class="section">'+listResults()+'</section>';}
  function listResults(){
    if(state.phase==='loading')return '<div class="panel row" role="status"><span class="spinner" aria-hidden="true"></span>Đang tải danh sách gia sư…</div>';
    if(state.phase==='error')return alert('Không tải được danh sách gia sư','Vui lòng thử lại. Các bộ lọc của bạn vẫn được giữ.','error')+'<div class="section">'+button('Thử lại','retry','primary')+'</div>';
    const matches=people.filter(p=>(!state.filter||p.subject===state.filter)&&(!state.keyword||p.name.toLocaleLowerCase('vi').includes(state.keyword.toLocaleLowerCase('vi'))));
    if(state.phase==='no-results'||!matches.length)return empty('Không tìm thấy gia sư phù hợp','Thử đổi môn học, tên hoặc xóa bộ lọc để xem thêm kết quả.',button('Xóa bộ lọc','clear-filter','primary'));
    if(state.phase==='empty')return empty('Chưa có hồ sơ gia sư được công bố','Hãy quay lại sau để xem các hồ sơ đã được xác minh.',link('Về trang chủ','home','primary'));
    return '<div class="between" style="margin-bottom:16px"><p class="secondary">'+matches.length+' gia sư phù hợp</p></div><div class="grid cols-3">'+matches.map(p=>card(p,people.indexOf(p))).join('')+'</div>';
  }
  function details(){const p=people[state.person];return '<nav class="breadcrumb" aria-label="Đường dẫn"><a href="?view=list" data-action="back-list">Tìm gia sư</a><span aria-hidden="true">/</span><span>'+p.name+'</span></nav>'+banner('Hồ sơ gia sư','Thông tin giảng dạy đã được công bố.')+'<div class="detail-grid section"><aside class="panel stack"><span class="avatar large" aria-hidden="true">'+p.initials+'</span><h2>'+p.name+'</h2>'+badge('Đã xác minh','success')+'<p class="secondary">'+p.school+'</p><p class="price">'+p.rate+'</p>'+button('Liên hệ tư vấn','contact','primary')+'</aside><div class="stack-lg"><section class="panel stack"><h2>Đồng hành cùng bạn</h2><p>'+p.bio+'</p><div class="tags"><span class="tag">'+p.subject+'</span><span class="tag">THCS · THPT</span><span class="tag">Trực tuyến</span></div></section><section class="panel stack"><h2>Cách học phù hợp với bạn</h2><p>Kiểm tra kiến thức nền, giải thích từng bước và luyện bài tập theo mục tiêu của người học.</p><p class="secondary">Trao đổi rõ nhu cầu và thời gian phù hợp trước khi bắt đầu.</p></section><div class="row">'+button('Quay lại kết quả','back-list')+'</div></div></div>';}
  function accountPage(){return banner('Thông tin tài khoản','Thông tin riêng của tài khoản đang sử dụng.')+'<section class="panel form-shell section"><dl class="definition"><div><dt>Họ và tên</dt><dd>'+escape(state.profile?.name||'Nguyễn Trần Minh Anh')+'</dd></div><div><dt>Email</dt><dd>'+escape(state.profile?.email||'demo@example.test')+'</dd></div><div><dt>Chế độ hiện tại</dt><dd>'+(state.role==='admin'?'Quản trị viên':state.role==='tutor'?'Gia sư':'Người học')+'</dd></div></dl></section>';}
  function docSlots(){return [['front','CCCD mặt trước'],['back','CCCD mặt sau'],...(state.draft.group==='student'?[['enrollment','Thẻ / xác nhận đang theo học'],['academic','Bảng điểm / tài liệu học tập']]:[['qualification','Bằng cấp / chứng chỉ / xác nhận công tác']])];}
  function formPage(){
    if(state.resultUnknown)return banner('Kiểm tra kết quả gửi','Thông tin đã nhập vẫn được giữ lại.')+'<section class="panel form-shell section stack">'+alert('Chưa xác định được kết quả gửi','Kết nối bị gián đoạn trước khi nhận phản hồi. Vui lòng kiểm tra trạng thái trước khi gửi lại.','warning')+'<p class="secondary">Mã đối chiếu: '+escape(state.operationId)+'</p><p>Chưa thể kết luận hồ sơ đã được ghi nhận hay chưa. Không cần tạo thêm hồ sơ mới.</p>'+button(state.checking?'Đang kiểm tra…':'Kiểm tra trạng thái','check-outcome','primary',state.checking?'disabled aria-busy="true"':'')+(state.checkMessage?alert(state.checkMessage,'Thông tin và mã đối chiếu hiện tại được giữ để kiểm tra tiếp.','warning'):'')+'</section>';

    if(state.appSubmitted)return banner('Hồ sơ đã được gửi','Bạn có thể theo dõi kết quả xét duyệt từ tài khoản.')+'<section class="panel form-shell section stack">'+badge('Chờ xét duyệt','warning')+'<h2>Cảm ơn bạn đã gửi hồ sơ</h2><p>Hồ sơ đang chờ quản trị viên kiểm tra. Kết quả và phản hồi sẽ được hiển thị tại trạng thái xác minh.</p>'+link('Xem trạng thái xác minh','states','primary')+'</section>';
    let content;
    if(state.step===1)content='<h2>Thông tin cá nhân</h2><div class="grid cols-2 section">'+field('name','Họ và tên',state.draft.name,{autocomplete:'name'})+field('phone','Số điện thoại',state.draft.phone,{type:'tel',autocomplete:'tel'})+field('email','Email',state.draft.email,{type:'email',autocomplete:'email'})+field('group','Nhóm ứng viên',state.draft.group,{options:[['','Chọn nhóm phù hợp'],['student','Học sinh / sinh viên'],['professional','Giáo viên / người đi làm / ứng viên khác']]})+'</div>';
    else if(state.step===2)content='<h2>Thông tin hỗ trợ xét duyệt</h2><div class="grid cols-2 section">'+field('institution','Trường / đơn vị liên quan',state.draft.institution)+field('detail','Thông tin học tập / chuyên môn',state.draft.detail,{textarea:true})+'</div><p class="secondary section">PDF, PNG hoặc JPG/JPEG · Tối đa 10 MB/tệp.</p><div class="grid cols-2 section">'+docSlots().map(([key,label])=>'<div class="field"><label for="file-'+key+'">'+label+' <span class="required">*</span></label><input type="file" id="file-'+key+'" data-upload="'+key+'" accept="application/pdf,image/png,image/jpeg" aria-describedby="file-'+key+'-error"><p class="error-text" id="file-'+key+'-error">'+escape(state.errors['file-'+key]||'')+'</p>'+(state.files[key]?'<p class="secondary">'+escape(state.files[key].name)+'</p><div class="row">'+button('Xem tệp','preview-file','ghost','data-file="'+key+'"')+button('Xóa','remove-file','ghost','data-file="'+key+'"')+'</div>':'<p class="secondary">Chưa chọn tệp</p>')+'</div>').join('')+'</div>';
    else content='<h2>Kiểm tra trước khi gửi</h2><dl class="definition section"><div><dt>Họ và tên</dt><dd>'+escape(state.draft.name)+'</dd></div><div><dt>Email</dt><dd>'+escape(state.draft.email)+'</dd></div><div><dt>Số điện thoại</dt><dd>'+escape(state.draft.phone)+'</dd></div><div><dt>Nhóm ứng viên</dt><dd>'+(state.draft.group==='student'?'Học sinh / sinh viên':'Giáo viên / người đi làm / ứng viên khác')+'</dd></div><div><dt>Đơn vị</dt><dd>'+escape(state.draft.institution)+'</dd></div><div><dt>Thông tin học tập / chuyên môn</dt><dd class="multiline">'+escape(state.draft.detail)+'</dd></div><div><dt>Minh chứng đã chọn</dt><dd><ul class="upload-list">'+docSlots().map(([key,label])=>'<li class="stack"><strong>'+label+'</strong><span>'+escape(state.files[key]?.name||'Chưa chọn')+'</span>'+(state.files[key]?button('Xem tệp','preview-file','ghost','data-file="'+key+'"'):'')+'</li>').join('')+'</ul></dd></div></dl><p class="secondary section">Kiểm tra thông tin và giấy tờ của bạn trước khi gửi xét duyệt.</p>';
    return banner('Đăng ký làm gia sư','Hoàn thành từng bước để gửi hồ sơ xét duyệt.')+'<section class="panel form-shell accent-panel section"><ol class="steps" aria-label="Tiến trình đăng ký">'+['Thông tin','Minh chứng','Kiểm tra & gửi'].map((label,i)=>'<li class="'+(state.step===i+1?'current':state.step>i+1?'complete':'')+'"'+(state.step===i+1?' aria-current="step"':'')+'><span class="step-dot">'+(state.step>i+1?'✓':i+1)+'</span>'+label+'</li>').join('')+'</ol><form id="shared-form" novalidate>'+errorSummary()+(state.saveError?alert(state.saveError,'Thông tin đã nhập được giữ lại. Vui lòng thử gửi lại.','error'):'')+content+'<div class="form-actions">'+(state.step>1?button('Quay lại','form-back'):button('Quay lại','go-home'))+'<div class="row">'+button('Hủy','cancel-form','ghost')+'<button class="button primary" type="submit"'+(state.saving?' disabled aria-busy="true"':'')+'>'+(state.saving?'<span class="spinner" aria-hidden="true"></span>Đang gửi…':state.step===3?'Gửi hồ sơ xét duyệt':'Tiếp tục '+icon('arrow'))+'</button></div></div></form></section>';
  }
  function adminPage(){return banner('Xác minh gia sư','Kiểm tra thông tin và minh chứng trước khi ghi nhận quyết định.')+'<section class="panel section between"><div><h2>Hồ sơ cần kiểm tra</h2><p class="secondary">Danh sách được sắp theo thời điểm gửi.</p></div>'+badge(state.decision==='pending'?'1 hồ sơ chờ duyệt':'Đã cập nhật',state.decision==='pending'?'warning':'success')+'</section><section class="table-wrap section" tabindex="0" role="region" aria-label="Danh sách hồ sơ gia sư, có thể cuộn ngang"><table><caption>Hồ sơ gia sư đã gửi xét duyệt</caption><thead><tr><th>Người đăng ký</th><th>Nhóm ứng viên</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody><tr><td><strong>Nguyễn Minh Anh</strong><p class="secondary">18/11/2026 · 09:30</p></td><td>Học sinh / sinh viên</td><td>'+badge(state.decision==='pending'?'Chờ xét duyệt':state.decision==='approved'?'Đã xác minh':'Bị từ chối',state.decision==='pending'?'warning':state.decision==='approved'?'success':'error')+'</td><td>'+button('Xem hồ sơ','admin-detail')+'</td></tr></tbody></table></section>'+(state.decision==='rejected'?'<section class="section">'+alert('Bị từ chối',(state.decisionReason||'')+' Người nộp có thể chỉnh sửa và gửi lại theo quy định xét duyệt.','error')+'</section>':'');}
  function statesPage(){
    const contexts={'Bảng tin lớp':['Chưa có lớp học được công bố','Bạn có thể quay lại sau hoặc tiếp tục tìm gia sư.'],'Yêu cầu học của tôi':['Bạn chưa có yêu cầu học nào','Yêu cầu của bạn sẽ được hiển thị tại đây.'],'Ứng tuyển của tôi':['Bạn chưa có ứng tuyển nào','Các ứng tuyển của bạn sẽ được hiển thị tại đây.'],'Lịch học':['Bạn chưa có lịch học','Lịch đã được xác nhận sẽ được hiển thị tại đây.'],'Tin nhắn':['Bạn chưa có cuộc trò chuyện nào','Các cuộc trò chuyện của bạn sẽ được hiển thị tại đây.'],'Giao dịch':['Bạn chưa có giao dịch nào','Các giao dịch được ghi nhận sẽ được hiển thị tại đây.'],'Tranh chấp và hoàn phí':['Chưa có yêu cầu cần xử lý','Các yêu cầu được ghi nhận sẽ được hiển thị tại đây.']};
    if(contexts[state.activeNav]){const [title,copy]=contexts[state.activeNav];return banner(state.activeNav)+ '<section class="section">'+empty(title,copy,link('Về trang chủ','home'))+'</section>';}
    if(state.phase==='loading')return banner('Trạng thái hồ sơ','Theo dõi thông tin đã gửi.')+'<div class="panel row section" role="status"><span class="spinner" aria-hidden="true"></span>Đang tải hồ sơ…</div>';
    if(state.phase==='error')return banner('Trạng thái hồ sơ')+'<section class="section stack">'+alert('Không tải được hồ sơ','Chưa thể lấy thông tin mới nhất. Vui lòng thử lại.','error')+'<div>'+button('Thử lại','retry','primary')+'</div></section>';
    if(state.phase==='empty')return banner('Trạng thái hồ sơ')+'<section class="section">'+empty('Bạn chưa gửi hồ sơ gia sư','Hoàn thành thông tin để quản trị viên có thể xét duyệt.',button('Đăng ký làm gia sư','become','primary'))+'</section>';
    if(state.phase==='success')return banner('Trạng thái xác minh','Thông tin đã được quản trị viên kiểm tra.')+'<section class="panel section stack">'+badge('Đã xác minh','success')+'<h2>Hồ sơ gia sư đã được duyệt</h2><p>Bạn có thể chuyển sang chế độ Gia sư để quản lý thông tin giảng dạy.</p><div>'+button('Mở chế độ Gia sư','mode-tutor','primary')+'</div></section>';
    if(state.phase==='no-results')return banner('Kết quả tìm kiếm')+'<section class="section">'+empty('Không có kết quả phù hợp','Giữ lại các bộ lọc để thử điều chỉnh hoặc xóa chúng.',link('Điều chỉnh bộ lọc','list','primary'))+'</section>';
    return banner('Trạng thái xác minh','Theo dõi kết quả và những bước cần thực hiện tiếp theo.')+'<section class="panel form-shell section stack">'+badge('Chờ xét duyệt','warning')+'<h2>Đã gửi hồ sơ · Chờ xét duyệt</h2><p>Quản trị viên là người kiểm tra hồ sơ tiếp theo. Bạn sẽ thấy kết quả tại đây khi có quyết định.</p><dl class="definition"><div><dt>Thời điểm gửi</dt><dd>18/11/2026 · 09:30 (UTC+7)</dd></div><div><dt>Bước tiếp theo</dt><dd>Quản trị viên kiểm tra minh chứng</dd></div></dl><div>'+link('Về trang chủ','home')+'</div></section>';
  }
  function authPage(){const signup=state.authMode==='signup',verify=state.authMode==='verify';return banner(verify?'Xác nhận email':signup?'Tạo tài khoản':'Đăng nhập',verify?'Nhập mã xác nhận để hoàn tất tài khoản.':'Tiếp tục hành trình học tập cùng TutorBridge.')+'<section class="panel form-shell accent-panel section stack">'+(state.authReturn?alert('Tiếp tục thao tác đang thực hiện','Sau khi xác thực, bạn sẽ trở lại trang trước đó.'):'')+(!verify?'<div class="row">'+button('Đăng nhập','auth-signin',!signup?'primary':'')+button('Tạo tài khoản','auth-signup',signup?'primary':'')+'</div>':'')+'<form id="auth-form" novalidate class="stack">'+errorSummary()+(verify?field('code','Mã xác nhận','',{hint:'Nhập mã gồm 6 chữ số.'}):(signup?field('auth-name','Họ và tên',state.authDraft.name||'',{autocomplete:'name'}):'')+field('auth-email','Email',state.authDraft.email||'',{type:'email',autocomplete:'username'})+field('auth-password','Mật khẩu','',{type:'password',autocomplete:signup?'new-password':'current-password'}))+'<div class="form-actions">'+button('Quay lại','auth-back')+'<button class="button primary" type="submit">'+(verify?'Xác nhận':signup?'Tạo tài khoản':'Đăng nhập')+'</button></div></form></section>';}
  function render(focus=false){
    const query=new URLSearchParams({view:state.view,role:state.role,state:state.phase});if(state.activeNav)query.set('nav',state.activeNav);history.replaceState(null,'','?'+query);
    renderHeader();$('#review-view').value=state.view;$('#review-role').value=state.role;$('#review-state').value=state.phase;
    const privateView=['account','form','admin','states'].includes(state.view)&&!(state.view==='states'&&state.activeNav==='Bảng tin lớp');let html,authNeeded=false;
    if(state.role==='loading')html=banner('Đang kiểm tra phiên đăng nhập')+'<section class="panel section row" role="status"><span class="spinner" aria-hidden="true"></span>Đang tải thông tin tài khoản…</section>';
    else if(privateView&&['guest','expired'].includes(state.role)){html=banner('Tiếp tục với tài khoản của bạn')+'<div class="panel empty section"><div class="empty-symbol">'+icon('lock')+'</div><h2>Thông tin này cần đăng nhập</h2><p class="secondary">Đăng nhập để tiếp tục hoặc quay lại trang chủ.</p>'+button('Đăng nhập','protected-signin','primary')+'</div>';authNeeded=true;}
    else if(state.view==='admin'&&state.role!=='admin')html=banner('Bạn không có quyền truy cập trang này')+'<div class="panel empty section"><p class="secondary">Tài khoản hiện tại không có quyền quản trị.</p>'+link('Về trang chủ','home','primary')+'</div>';
    else html=({home,typography,tokens,components,list,details,account:accountPage,form:formPage,admin:adminPage,states:statesPage,signin:authPage}[state.view])();
    $('#main').innerHTML=html;document.title=($('#main h1')?.textContent||'TutorBridge')+' · TutorBridge';
    if(focus){$('#main').focus({preventScroll:true});window.scrollTo(0,0);}if($('.error-summary'))$('.error-summary').focus();
    if(authNeeded)openAuth('tiếp tục thao tác này',state.view,true);
  }
  function goto(view,{force=false,restore=false,nav=''}={}){
    if(state.resultUnknown){notify('Vui lòng kiểm tra kết quả gửi trước khi tiếp tục.');return;}
    if(state.saving){notify('Vui lòng chờ hồ sơ được gửi xong.');return;}
    if(state.dirty&&!force&&view!==state.view){openDiscard(()=>goto(view,{force:true,nav}));return;}
    closeDialog(false);state.menu=false;state.account=false;state.errors={};state.saveError='';state.view=view;state.activeNav=nav;
    if(view==='signin')state.authMode='signin';render(!restore);if(restore&&state.listScroll!==undefined)window.scrollTo(0,state.listScroll);
  }
  function clearSessionData(){
    for(const file of Object.values(state.files))URL.revokeObjectURL(file.url);
    clearTimeout(toastTimer);$('#toast').hidden=true;
    Object.assign(state,{profile:null,verified:false,phase:'ready',menu:false,account:false,activeNav:'',draft:{name:'',phone:'',email:'',group:'',institution:'',detail:''},files:{},step:1,dirty:false,errors:{},saveError:'',saving:false,uploading:false,appSubmitted:false,decision:'pending',decisionReason:'',authDraft:{},authReturn:null,authMode:'signin',discardNext:null,resultUnknown:false,checking:false,checkMessage:'',operationId:null,remoteReceipt:false});
  }
  function notify(text){clearTimeout(toastTimer);$('#toast').textContent=text;$('#toast').hidden=false;toastTimer=setTimeout(()=>$('#toast').hidden=true,4000);}
  function openDialog(title,body,actions,{onClose=null}={}){
    if($('#overlay-root').children.length)closeDialog(false);
    modalTrigger=document.activeElement;modalAction=modalTrigger?.dataset?.action;modalScroll=window.scrollY;modalResolver=onClose;
    state.menu=false;state.account=false;renderHeader();document.body.classList.add('modal-open');
    $('#overlay-root').innerHTML='<div class="modal-backdrop"></div><div class="modal-frame"><section class="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><div class="dialog-head"><h2 id="dialog-title" tabindex="-1">'+escape(title)+'</h2><button class="icon-button" data-action="close-dialog" aria-label="Đóng">'+icon('close')+'</button></div><div class="dialog-body">'+body+'</div>'+(actions?'<div class="dialog-actions">'+actions+'</div>':'')+'</section></div>';
    $('#dialog-title').focus({preventScroll:true});
  }
  function closeDialog(restore=true){
    if(!$('#overlay-root').children.length)return;const close=modalResolver;modalResolver=null;$('#overlay-root').innerHTML='';document.body.classList.remove('modal-open');if(close)close();
    if(restore){window.scrollTo(0,modalScroll);const matching=modalAction?[...document.querySelectorAll('[data-action="'+modalAction+'"]')].find(el=>el.getClientRects().length):null;(modalTrigger?.isConnected?modalTrigger:matching||$('#main')).focus({preventScroll:true});}
  }
  function openAuth(action,view,direct=false){
    state.authReturn={view,scroll:window.scrollY,filter:state.filter,keyword:state.keyword,source:direct?'home':state.view};
    openDialog(state.role==='expired'?'Phiên đăng nhập đã hết hạn':'Yêu cầu đăng nhập','<div class="stack"><div class="empty-symbol">'+icon('lock')+'</div><p>'+(state.role==='expired'?'Phiên của bạn đã hết hạn. Vui lòng đăng nhập lại để tiếp tục.':'Bạn cần đăng nhập để '+escape(action)+'.')+'</p><p class="secondary">Bạn có thể đăng nhập hoặc tạo tài khoản. Chọn Quay lại để tiếp tục xem trang hiện tại.</p></div>',button('Đăng nhập','auth-go-signin','primary')+button('Tạo tài khoản','auth-go-signup')+button('Quay lại','close-dialog','ghost'),{onClose:direct?()=>{state.view='home';render();}:null});
  }
  function requireAccount(action,view){if(['guest','expired'].includes(state.role)){openAuth(action,view);return false;}return true;}
  function openDiscard(onConfirm){state.discardNext=onConfirm;openDialog('Bỏ thay đổi chưa lưu?','<p>Thông tin bạn vừa chỉnh sửa sẽ bị bỏ. Bạn có muốn tiếp tục?</p>',button('Tiếp tục chỉnh sửa','close-dialog')+button('Bỏ thay đổi','discard','destructive'));}
  function validate(form){state.errors={};for(const el of form.querySelectorAll('[name]')){if(['file','radio','checkbox'].includes(el.type)||el.disabled)continue;const label=form.querySelector('label[for="'+el.id+'"]')?.textContent.replace('*','').trim()||el.name;if(el.required&&!el.value.trim())state.errors[el.name]='Vui lòng nhập '+label.toLocaleLowerCase('vi')+'.';else if(el.type==='email'&&el.value&&!el.validity.valid)state.errors[el.name]='Vui lòng nhập email hợp lệ.';}return !Object.keys(state.errors).length;}
  document.addEventListener('focusout',e=>{
    const el=e.target;if(!el.closest('#shared-form,#auth-form')||!el.name||['file','radio','checkbox'].includes(el.type)||el.disabled)return;
    const label=el.closest('form').querySelector('label[for="'+el.id+'"]')?.textContent.replace('*','').trim()||el.name;
    const message=el.required&&!el.value.trim()?'Vui lòng nhập '+label.toLocaleLowerCase('vi')+'.':el.type==='email'&&el.value&&!el.validity.valid?'Vui lòng nhập email hợp lệ.':'';
    if(message)state.errors[el.name]=message;else delete state.errors[el.name];
    const text=document.getElementById(el.id+'-error');if(text){text.textContent=message;text.hidden=!message;}
    if(message)el.setAttribute('aria-invalid','true');else el.removeAttribute('aria-invalid');
  });
  document.addEventListener('input',e=>{
    if(e.target.closest('#shared-form')&&e.target.name in state.draft){state.draft[e.target.name]=e.target.value;state.dirty=true;}
    if(e.target.closest('#auth-form')){if(e.target.name==='auth-email')state.authDraft.email=e.target.value;if(e.target.name==='auth-name')state.authDraft.name=e.target.value;}
    if(state.errors[e.target.name]){const el=e.target;if(el.value.trim()&&(el.type!=='email'||el.validity.valid)){delete state.errors[el.name];el.removeAttribute('aria-invalid');const msg=$('#'+el.id+'-error');if(msg){msg.textContent='';msg.hidden=true;}document.querySelector('.error-summary [data-focus="'+el.id+'"]')?.closest('li')?.remove();if(!Object.keys(state.errors).length)$('.error-summary')?.remove();}}
  });
  document.addEventListener('change',async e=>{
    if(['review-view','review-role','review-state'].includes(e.target.id)){closeDialog(false);if(e.target.id==='review-role')clearSessionData();state.dirty=false;state.errors={};state.saveError='';state[e.target.id.slice(7)==='state'?'phase':e.target.id.slice(7)]=e.target.value;if(e.target.id==='review-role')state.verified=state.role==='tutor';state.menu=false;state.account=false;render(true);return;}
    if(e.target.name==='group'){state.draft.group=e.target.value;state.dirty=true;}
    const key=e.target.dataset.upload;if(!key||!e.target.files.length||state.uploading)return;const file=e.target.files[0],draft=state.draft;
    state.uploading=true;e.target.disabled=true;const progress=document.createElement('p');progress.className='secondary';progress.setAttribute('role','status');progress.textContent='Đang kiểm tra tệp…';e.target.parentElement.append(progress);
    try{
      if(!['application/pdf','image/png','image/jpeg'].includes(file.type)||!file.size||file.size>10*1024*1024)throw Error('Chọn tệp PDF, PNG hoặc JPG/JPEG có nội dung, tối đa 10 MB.');
      if(file.type==='application/pdf'){if(await file.slice(0,5).text()!=='%PDF-')throw Error('Không đọc được tệp PDF. Vui lòng chọn tệp khác.');}
      else{const img=new Image(),url=URL.createObjectURL(file);try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url;});}catch{throw Error('Không đọc được ảnh. Vui lòng chọn ảnh khác.');}finally{URL.revokeObjectURL(url);}}
      if(draft!==state.draft)return;
      if(state.files[key]?.url)URL.revokeObjectURL(state.files[key].url);state.files[key]={name:file.name,type:file.type,size:file.size,url:URL.createObjectURL(file)};delete state.errors['file-'+key];state.dirty=true;
    }catch(err){if(draft===state.draft)state.errors['file-'+key]=err.message;}finally{if(draft===state.draft){state.uploading=false;render();}}
  });
  document.addEventListener('submit',async e=>{
    e.preventDefault();const form=e.target;
    if(form.id==='filters'){state.filter=form.elements['filter-subject'].value;state.keyword=form.elements['filter-keyword'].value.trim();state.phase='ready';render();return;}
    if(form.id==='auth-form'){
      if(!validate(form)){render();return;}
      if(state.authMode==='signup'){state.authMode='verify';state.errors={};render();return;}
      if(state.authMode==='verify'&&form.elements.code.value!=='123456'){state.errors.code='Mã xác nhận chưa đúng. Vui lòng kiểm tra lại.';render();return;}
      const target=state.authReturn,profile={name:state.authDraft.name||'Nguyễn Trần Minh Anh',email:state.authDraft.email};clearSessionData();state.profile=profile;state.role='learner';goto(target?.view||'home',{force:true});if(target){state.filter=target.filter;state.keyword=target.keyword;if(target.view===target.source)window.scrollTo(0,target.scroll);}return;
    }
    if(form.id==='shared-form'){
      if(state.saving)return;if(state.uploading){notify('Vui lòng chờ tệp được kiểm tra xong.');return;}if(!validate(form)){render();return;}
      if(state.step===2){for(const [key,label]of docSlots())if(!state.files[key])state.errors['file-'+key]='Vui lòng chọn '+label.toLocaleLowerCase('vi')+'.';if(Object.keys(state.errors).length){render();return;}}
      if(state.step<3){state.step++;render(true);return;}
      if(state.resultUnknown)return;
      state.operationId ||= 'HS-MAU-001';
      const draft=state.draft;state.saving=true;render();await new Promise(r=>setTimeout(r,700));if(draft!==state.draft)return;state.saving=false;
      if(state.phase.startsWith('unknown-')){state.resultUnknown=true;state.remoteReceipt=state.phase!=='unknown-not-saved';render(true);return;}
      if(state.phase==='error'){state.saveError='Chưa gửi được hồ sơ.';render();return;}
      state.appSubmitted=true;state.dirty=false;state.phase='pending';render(true);notify('Đã gửi hồ sơ · Chờ xét duyệt');
    }
  });
  document.addEventListener('click',e=>{
    const focus=e.target.closest('[data-focus]');if(focus){e.preventDefault();document.getElementById(focus.dataset.focus)?.focus();return;}
    const viewLink=e.target.closest('[data-view]');if(viewLink){e.preventDefault();goto(viewLink.dataset.view,{nav:viewLink.dataset.nav||''});return;}
    const el=e.target.closest('[data-action]');if(!el)return;e.preventDefault();const a=el.dataset.action;
    if(a==='check-outcome'){
      if(state.checking||!state.resultUnknown)return;const draft=state.draft;state.checking=true;state.checkMessage='';render();
      setTimeout(()=>{if(draft!==state.draft)return;state.checking=false;if(state.phase==='unknown-unresolved'){state.checkMessage='Hiện vẫn chưa xác định được kết quả. Vui lòng kiểm tra lại sau.';}
        else if(state.remoteReceipt){state.resultUnknown=false;state.appSubmitted=true;state.dirty=false;state.phase='pending';}
        else{state.resultUnknown=false;state.phase='ready';state.saveError='Đã kiểm tra: chưa ghi nhận hồ sơ. Bạn có thể gửi lại với mã đối chiếu hiện tại.';}render();},600);return;
    }

    if(a==='signout'){modalResolver=null;closeDialog(false);clearSessionData();state.role='guest';goto('home',{force:true});return;}
    if(state.saving&&!['menu','account'].includes(a)){notify('Vui lòng chờ hồ sơ được gửi xong.');return;}
    if(a==='menu'){state.menu=!state.menu;renderHeader();if(state.menu)$('#mobile-menu a, #mobile-menu button')?.focus();else $('.menu-trigger')?.focus();return;}
    if(a==='account'){state.account=!state.account;renderHeader();if(state.account)$('#account-menu a, #account-menu button')?.focus();else $('.account-trigger')?.focus();return;}
    if(a==='close-dialog'){closeDialog();return;}
    if(a==='become'){if(requireAccount('đăng ký làm gia sư','form'))goto('form');return;}
    if(a==='open-signin'){state.authReturn={view:state.view,scroll:window.scrollY,filter:state.filter,keyword:state.keyword,source:state.view};goto('signin');return;}
    if(a==='protected-signin'||a==='auth-example'){openAuth('tiếp tục thao tác này',a==='auth-example'?state.view:'form');return;}
    if(a==='auth-go-signin'||a==='auth-go-signup'){modalResolver=null;closeDialog(false);state.authMode=a==='auth-go-signup'?'signup':'signin';state.view='signin';state.errors={};render(true);return;}
    if(a==='auth-signin'||a==='auth-signup'){state.authMode=a==='auth-signup'?'signup':'signin';state.errors={};render();return;}
    if(a==='auth-back'){const ret=state.authReturn;state.authReturn=null;state.view=ret?.source||'home';render();window.scrollTo(0,ret?.scroll||0);return;}
    if(a==='mode-tutor'){if(state.role==='tutor')return;if(state.phase==='success'||state.verified){state.verified=true;state.role='tutor';render();return;}openDialog('Hồ sơ gia sư cần được xác minh','<p>Bạn đang ở chế độ Người học. Hoàn thành hồ sơ và chờ quản trị viên xác minh trước khi mở chế độ Gia sư.</p>',button('Xem trạng thái','view-status','primary')+button('Quay lại','close-dialog'));return;}
    if(a==='mode-learner'){if(state.role==='tutor'){state.role='learner';render();notify('Đã chuyển sang chế độ Người học');}return;}
    if(a==='view-status'){closeDialog(false);state.phase='pending';goto('states');return;}
    if(a==='person'){state.person=Number(el.dataset.person);state.listScroll=window.scrollY;goto('details');return;}
    if(a==='back-list'){goto('list',{restore:true});return;}
    if(a==='clear-filter'){state.filter='';state.keyword='';state.phase='ready';render();return;}
    if(a==='retry'){state.phase='ready';render();notify('Đã tải lại thông tin');return;}
    if(a==='form-back'){state.step=Math.max(1,state.step-1);state.errors={};render(true);return;}
    if(a==='cancel-form'||a==='go-home'){goto('home');return;}
    if(a==='discard'){const next=state.discardNext;state.discardNext=null;state.dirty=false;state.draft={name:'',phone:'',email:'',group:'',institution:'',detail:''};state.step=1;for(const file of Object.values(state.files))URL.revokeObjectURL(file.url);state.files={};closeDialog(false);next?.();return;}
    if(a==='remove-file'){const file=state.files[el.dataset.file];if(file)URL.revokeObjectURL(file.url);delete state.files[el.dataset.file];state.dirty=true;render();return;}
    if(a==='preview-file'){const file=state.files[el.dataset.file];if(!file)return;openDialog(file.name,file.type==='application/pdf'?'<iframe title="Xem tài liệu PDF" style="width:100%;height:360px;border:1px solid var(--line)" src="'+file.url+'"></iframe>':'<img src="'+file.url+'" alt="Xem tệp đã chọn" style="width:100%;height:auto">',button('Đóng','close-dialog'));return;}
    if(a==='delete-example'){openDialog('Xóa thông tin này?','<p>Thông tin đã xóa sẽ không còn trong danh sách. Vui lòng kiểm tra trước khi xác nhận.</p>',button('Giữ thông tin','close-dialog')+button('Xóa thông tin','confirm-delete','destructive'));$('.dialog-actions button').focus();return;}
    if(a==='confirm-delete'){closeDialog();notify('Đã xóa thông tin');return;}
    if(a==='sample-save'){notify('Đã lưu thông tin');return;}
    if(a==='sample-back'){goto('home');return;}
    if(a==='help'||a==='long-dialog'){openDialog(a==='help'?'Bạn cần hỗ trợ?':'Trước khi gửi hồ sơ','<div class="stack"><p>Kiểm tra thông tin liên hệ, nhóm ứng viên và các tài liệu đã chọn trước khi gửi xét duyệt.</p>'+Array.from({length:a==='help'?2:9},(_,i)=>'<section class="stack"><h3>'+(['Thông tin rõ ràng','Giấy tờ đầy đủ','Kiểm tra trước khi gửi'][i%3])+'</h3><p>Giữ thông tin nhất quán và đảm bảo tài liệu có thể đọc được. Nếu cần chỉnh sửa, bạn có thể quay lại các bước trước. Kết quả xét duyệt được hiển thị trong tài khoản của bạn.</p></section>').join('')+'</div>',button('Đã hiểu','close-dialog','primary'));return;}
    if(a==='contact'){if(requireAccount('liên hệ gia sư','details'))openDialog('Liên hệ tư vấn','<p>Thông tin liên hệ được giữ riêng tư. Bạn có thể gửi yêu cầu tư vấn để trao đổi nhu cầu học tập.</p>',button('Đã hiểu','close-dialog','primary'));return;}
    if(a==='admin-detail'){
      if(state.role!=='admin')return;
      const pending=state.decision==='pending';
      const feedback=pending?'<div class="field"><label for="review-feedback">Phản hồi cho người nộp</label><textarea id="review-feedback" placeholder="Nêu lý do nếu từ chối hồ sơ"></textarea><p class="error-text" id="review-feedback-error" role="alert"></p></div>':'<section class="stack"><h3>Phản hồi đã ghi nhận</h3><p id="recorded-feedback" class="multiline">'+escape(state.decisionReason||'Không có phản hồi bổ sung.')+'</p><p class="secondary">Hồ sơ đã được xử lý. Quyết định hiện tại được giữ nguyên.</p></section>';
      openDialog('Hồ sơ Nguyễn Minh Anh','<div class="stack">'+badge(({pending:'Chờ xét duyệt',approved:'Đã xác minh',rejected:'Bị từ chối'})[state.decision],({pending:'warning',approved:'success',rejected:'error'})[state.decision])+'<p>Nhóm học sinh / sinh viên · Đơn vị: ĐH Sư phạm TP.HCM.</p><h3>Tài liệu đã gửi</h3><p class="secondary">CCCD mặt trước, CCCD mặt sau, xác nhận đang theo học và bảng điểm.</p><p>Giấy tờ riêng tư chỉ được xem bởi chủ hồ sơ và quản trị viên được phân quyền.</p>'+feedback+'</div>',(pending?button('Phê duyệt','approve','primary')+button('Từ chối','reject','destructive'):'')+button('Quay lại','close-dialog','ghost'));return;
    }
    if(a==='approve'||a==='reject'){if(state.role!=='admin'||state.decision!=='pending')return;if(a==='reject'&&!$('#review-feedback').value.trim()){$('#review-feedback-error').textContent='Vui lòng nêu lý do từ chối hồ sơ.';$('#review-feedback').focus();return;}state.decision=a==='approve'?'approved':'rejected';state.decisionReason=$('#review-feedback').value.trim();closeDialog(false);render();notify(a==='approve'?'Đã ghi nhận phê duyệt hồ sơ':'Đã từ chối hồ sơ');return;}
  });
  document.addEventListener('focusout',e=>queueMicrotask(()=>{
    const focused=e.relatedTarget||document.activeElement;
    if(state.account&&!focused?.closest('.account')){state.account=false;$('#account-menu').hidden=true;$('.account-trigger')?.setAttribute('aria-expanded','false');}
    if(state.menu&&!focused?.closest('#mobile-menu,.menu-trigger')){state.menu=false;$('#mobile-menu').hidden=true;$('.menu-trigger')?.setAttribute('aria-expanded','false');$('.menu-trigger')?.setAttribute('aria-label','Mở menu');}
  }));
  document.addEventListener('keydown',e=>{
    const dialog=$('.dialog');if(dialog){if(e.key==='Escape'){e.preventDefault();closeDialog();return;}if(e.key==='Tab'){const focusable=[...dialog.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select,textarea,[tabindex="0"]')].filter(el=>el.getClientRects().length);const first=focusable[0],last=focusable.at(-1);if(!focusable.includes(document.activeElement)){e.preventDefault();(e.shiftKey?last:first)?.focus();}else if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}return;}
    if(e.key==='Escape'&&(state.menu||state.account)){const menu=state.menu;state.menu=false;state.account=false;renderHeader();$(menu?'.menu-trigger':'.account-trigger')?.focus();}
  });
  document.addEventListener('click',e=>{if(state.account&&!e.target.closest('.account')){state.account=false;renderHeader();}});
  $('#hide-review').addEventListener('click',()=>{$('#review').hidden=true;$('#show-review').hidden=false;});
  $('#show-review').addEventListener('click',()=>{$('#review').hidden=false;$('#show-review').hidden=true;window.scrollTo(0,0);});
  window.addEventListener('resize',fitHeader);
  window.addEventListener('beforeunload',e=>{if(state.dirty){e.preventDefault();e.returnValue='';}});
  window.SharedPrototype={state,render,openAuth,closeDialog,goto,fitHeader};
  render();document.fonts.ready.then(fitHeader);
})();
