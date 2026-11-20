/* Anh Vo's standalone review prototype. No API, credentials, payment or email.
   Shared presentation: shared-ui/shared.css. Business sources: use_case_model.md
   (including diagrams), vision_document.md and tuition_request_search_specifications.md.
   Fixture changes live only in this tab; production authorization stays server-side. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const all = s => [...document.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = n => n.toLocaleString('vi-VN') + ' ₫';
  const days = ['Thứ 2','Thứ 3','Thứ 4','Thứ 5','Thứ 6','Thứ 7','Chủ nhật'];
  const icons = {
    book:'M4 19.5A2.5 2.5 0 0 1 6.5 17H20 M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z',
    menu:'M4 6h16M4 12h16M4 18h16', chevron:'m6 9 6 6 6-6', close:'m6 6 12 12M6 18 18 6',
    shield:'M12 3 3 7v5c0 5 9 9 9 9s9-4 9-9V7l-9-4Z m-5 9 3 3 6-6',
    clock:'M12 8v4l3 2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
    users:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M16 3a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    spark:'m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z',
    arrow:'M5 12h14m-6-6 6 6-6 6', calendar:'M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2'
  };
  const icon = n => `<svg class="navigation-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[n] || icons.book}"/></svg>`;
  const button = (text, action, variant='', extra='') => `<button type="button" class="button ${variant}" data-action="${action}" ${extra}>${text}</button>`;
  const link = (text, path, variant='', extra='') => `<a class="button ${variant}" href="#${path}" ${extra}>${text}</a>`;
  const badge = (text, variant='') => `<span class="badge ${variant}">${text}</span>`;
  const notice = (title, copy, variant='') => `<div class="alert ${variant}" role="${variant==='error'?'alert':'status'}"><div><strong>${title}</strong><p>${copy}</p></div></div>`;
  const title = (text, copy='', action='') => `<div class="between title-row"><div class="stack"><h1>${text}</h1>${copy?`<p class="secondary">${copy}</p>`:''}</div>${action}</div>`;
  const empty = (head, copy, actions='') => `<section class="panel empty"><span class="empty-symbol">${icon('book')}</span><h2>${head}</h2><p class="secondary">${copy}</p><div class="row">${actions}</div></section>`;
  const tutorSeed = [
    ['Nguyễn Văn A','NV','ĐH Khoa học Tự nhiên','Toán',180000,4.9,'Nam','Quận 5, Quận 10','GPA 3.8/4.0 · Huy chương Bạc Olympic Toán'],
    ['Trần Thị B','TB','ĐH Ngoại Thương','Tiếng Anh',220000,5,'Nữ','Quận 1, Online','IELTS 8.0 · Giải Nhì HSG Quốc gia'],
    ['Lê Hoàng C','LC','ĐH Bách Khoa','Vật lý',200000,4.8,'Nam','Quận 5, Quận 1','GPA 3.6/4.0 · 3 năm kinh nghiệm'],
    ['Hoàng Thị Mai','HM','ĐH Sư phạm','Toán',150000,4.8,'Nữ','Quận 3, Online','Kiên nhẫn củng cố kiến thức nền tảng'],
    ['Đỗ Thảo Vy','TV','ĐH Kinh tế','Tiếng Anh',160000,4.7,'Nữ','Thủ Đức, Online','IELTS 7.5 · Giao tiếp và ngữ pháp'],
    ['Phạm Tuấn D','TD','ĐH Khoa học Tự nhiên','Hóa học',250000,4.8,'Nam','Quận 5','Ôn thi THPT và luyện tư duy'],
    ['Bùi Phương Linh','PL','ĐH Sư phạm','Ngữ văn',120000,4.7,'Nữ','Quận 10, Online','Đọc hiểu và kỹ năng viết'],
    ['Vũ Minh Khang','MK','ĐH Bách Khoa','Toán',300000,4.9,'Nam','Quận 1, Online','Luyện thi chuyên và nâng cao'],
    ['Trần Hải Nam','HN','ĐH Khoa học Tự nhiên','Tin học',450000,4.9,'Nam','Thủ Đức, Online','Thuật toán và lập trình thi đấu'],
    ['Nguyễn An Nhiên','AN','ĐH Ngoại Thương','Tiếng Anh',550000,5,'Nữ','Quận 3, Online','IELTS 8.5 · Luyện thi chuyên sâu'],
    ['Lâm Quang Huy','QH','ĐH Khoa học Tự nhiên','Sinh học',200000,4.6,'Nam','Quận 5','Học qua ví dụ và sơ đồ'],
    ['Lê Bảo Ngọc','BN','ĐH Sư phạm','Toán',180000,4.8,'Nữ','Quận 10','Củng cố kiến thức và ôn thi vào 10']
  ];
  const tutors = tutorSeed.map((t,i) => ({id:`tutor-${i+1}`,name:t[0],initials:t[1],school:t[2],subject:t[3],rate:t[4],rating:t[5],gender:t[6],location:t[7],bio:t[8],grades:i===6?['Lớp 6-9','Lớp 10']:['Lớp 10','Lớp 11','Lớp 12']}));
  const classes = [
    {id:'CLS-201',subject:'Toán',grade:'Lớp 12',area:'Quận 5',rate:200000,schedule:'Thứ 3 và Thứ 5 · 18:30–20:30',mode:'Lịch cố định'},
    {id:'CLS-202',subject:'Tiếng Anh',grade:'Lớp 10',area:'Online',rate:180000,schedule:'Thứ 2, 4, 6 · 18:00–20:00',mode:'Giờ rảnh linh hoạt'},
    {id:'CLS-203',subject:'Vật lý',grade:'Lớp 11',area:'Thủ Đức',rate:200000,schedule:'Thứ 7 · 14:30–16:30',mode:'Lịch cố định'}
  ];
  const freshDraft = () => ({subject:'',grade:'',budget:'',sessions:'2',hours:'2',format:'Tại nhà',district:'',address:'',notes:'',mode:'fixed',fixed:{},slots:{}});
  const q = new URLSearchParams(location.search);
  const roles = ['guest','learner','applicant','tutor','admin','loading','expired'];
  const state = {
    role:roles.includes(q.get('role'))?q.get('role'):'guest', mode:q.get('role')==='tutor'?'tutor':'learner',
    verified:q.get('role')==='tutor', scenario:q.get('state') || 'ready', path:'/', query:new URLSearchParams(),
    account:false,mobile:false,filters:{subject:'all',grade:'all',gender:'all',area:'all',budget:'all',sort:'rating'},page:1,
    draft:freshDraft(),step:1,dirty:false,errors:{},published:null,selection:null,applications:new Set(),
    calendarWeek:0,modal:null,searchScroll:0,unknown:false,authEmail:'',authError:'',epoch:0,busy:false,toastTimer:null
  };
  const signed = () => ['learner','applicant','tutor','admin'].includes(state.role);
  const isTutor = () => signed() && state.verified && state.mode==='tutor' && state.role!=='admin';
  const isLearner = () => signed() && state.mode==='learner' && state.role!=='admin';
  // One destination map drives desktop and compact navigation and active links.
  const navConfig = {
    public:[['Trang chủ','/'],['Tìm gia sư','/tutors'],['Bảng tin lớp','/classes']],
    learner:[['Tìm gia sư','/tutors'],['Yêu cầu học của tôi','/requests'],['Lịch học','/calendar'],['Tin nhắn','/messages']],
    tutor:[['Bảng tin lớp','/classes'],['Ứng tuyển của tôi','/applications'],['Lịch học','/calendar'],['Tin nhắn','/messages'],['Giao dịch','/transactions']],
    admin:[['Xác minh gia sư','/admin'],['Giao dịch','/admin/transactions'],['Tranh chấp và hoàn phí','/admin/disputes']]
  };
  const isActive = path => path==='/'?state.path==='/':path==='/tutors'?state.path.startsWith('/tutors'):path==='/requests'?state.path.startsWith('/requests'):state.path===path;
  function navLinks() {
    const area = state.role==='admin'?'admin':signed()?state.mode:'public';
    return navConfig[area].map(([label,path])=>`<a class="nav-link" href="#${path}" ${isActive(path)?'aria-current="page"':''}>${label}</a>`).join('');
  }
  function identity(mobile=false) {
    if(state.role==='loading')return '<div class="header-loading" role="status" aria-label="Đang kiểm tra phiên đăng nhập"></div>';
    if(!signed())return button('Đăng nhập','signin','primary');
    const modes=state.role==='admin'?'':`<div class="segment" role="group" aria-label="Chế độ sử dụng"><button type="button" data-action="mode-learner" aria-pressed="${state.mode==='learner'}">Người học</button><button type="button" data-action="mode-tutor" aria-pressed="${state.mode==='tutor'}">Gia sư</button></div>`;
    const menu=`<div class="account-full stack"><strong>Ức Nguyễn Anh Võ</strong><span class="secondary">${state.role==='admin'?'Quản trị viên':state.mode==='tutor'?'Chế độ Gia sư':'Chế độ Người học'}</span></div>${link('Thông tin tài khoản','/account','ghost')}${state.role==='admin'?link('Quản trị','/admin','ghost'):link('Hồ sơ gia sư','/tutor/profile','ghost')+link('Trạng thái xác minh','/verification','ghost')}${button('Đăng xuất','signout','ghost')}`;
    if(mobile)return modes+menu;
    return modes+`<div class="account"><button class="button ghost account-trigger" type="button" data-action="account" aria-controls="account-menu" aria-expanded="${state.account}"><span class="avatar" aria-hidden="true">AV</span><span class="account-name">Tài khoản</span>${icon('chevron')}</button><div class="dropdown" id="account-menu" ${state.account?'':'hidden'}>${menu}</div></div>`;
  }
  function header() {
    $('#header').innerHTML=`<div class="container header-inner"><a class="brand" href="#/" aria-label="TutorBridge · Trang chủ"><span class="brand-mark">${icon('book')}</span>TutorBridge</a><nav class="desktop-nav" aria-label="Điều hướng chính">${navLinks()}</nav><div class="identity">${identity()}</div><button type="button" class="icon-button menu-trigger" data-action="mobile" aria-label="Menu" aria-controls="mobile-menu" aria-expanded="${state.mobile}">${icon('menu')} Menu</button></div><div class="container mobile-menu" id="mobile-menu" ${state.mobile?'':'hidden'}><nav aria-label="Điều hướng thu gọn">${navLinks()}</nav><div class="identity-mobile">${identity(true)}</div></div>`;
    applyTextZoom();fitHeader();
  }
  // Reviewer-only text enlargement: preserve each element's real base size,
  // including after re-rendering. This leaves shared stylesheet tokens intact.
  function applyTextZoom() {
    if(q.get('text')!=='200')return;
    document.body.classList.add('text-enlarged');
    const nodes=all('#header :is(a,span,button,strong,p),#main :is(h1,h2,h3,p,span,label,strong,button,a,input,select,textarea,dt,dd,li),#overlay-root :is(h2,p,button,a),footer :is(a,p)');
    const sizes=nodes.map(el=>[el,Number(el.dataset.baseFont)||parseFloat(getComputedStyle(el).fontSize)]);
    sizes.forEach(([el,size])=>{el.dataset.baseFont=size;el.style.fontSize=(size*2)+'px';});
  }
  function fitHeader() {
    const h=$('#header');h.classList.remove('compact');
    if(innerWidth<1024){h.classList.add('compact');return;}
    const row=h.querySelector('.header-inner');
    const sum=[...row.children].filter(e=>!e.classList.contains('menu-trigger')).reduce((n,e)=>n+e.scrollWidth,32);
    if(sum>row.clientWidth-48)h.classList.add('compact');
  }
  const tutorCard = t => `<article class="panel accent-panel tutor-card"><div class="between"><span class="avatar large" aria-hidden="true">${t.initials}</span>${badge('Đã xác minh','success')}</div><div class="stack"><div><h2>${t.name}</h2><p class="secondary">${t.school}</p></div><div class="tags"><span class="tag">${t.subject}</span><span class="tag">${t.grades.join(' · ')}</span></div><p class="secondary">${t.bio}</p><p class="secondary">${t.location} · ★ ${t.rating.toFixed(1)} (18 đánh giá)</p></div><div class="card-bottom"><strong class="price">${money(t.rate)}<span class="price-note">/giờ</span></strong>${link('Xem hồ sơ',`/tutors/${t.id}`)}</div></article>`;
  const classCard = c => `<article class="panel accent-panel stack"><div class="between">${badge('Đang tuyển','success')}<span class="meta">${c.id}</span></div><h2>${c.subject} · ${c.grade}</h2><p>${c.area}</p><p class="secondary">${c.mode}<br>${c.schedule}</p><strong class="price">${money(c.rate)}<span class="price-note">/giờ</span></strong><div class="row">${link('Xem chi tiết',`/classes/${c.id}`)}</div></article>`;
  function home() {
    const commitments=[['shield','100% xác minh thẻ sinh viên','Đối chiếu hồ sơ học tập và năng lực.'],['clock','Bảo hiểm học phí 30 ngày','Tính phí công bằng theo buổi đã dạy.'],['users','1 tài khoản, linh hoạt 2 vai trò','Chuyển giữa Người học và Gia sư.'],['spark','Trợ lý AI thông minh','Hỗ trợ tìm kiếm và giải đáp 24/7.']];
    return `<section class="hero"><div class="hero-copy"><span class="eyebrow">KẾT NỐI BẰNG SỰ TIN CẬY</span><h1>Đúng gia sư.<br>Vững từng bước.</h1><p>Tìm người đồng hành phù hợp, học phí rõ ràng và hồ sơ đã được xác minh.</p><div class="row hero-actions">${button('Trở thành gia sư','become','primary large')}${button('Đăng yêu cầu học','new-request','large')}</div></div><div class="hero-art stack" aria-hidden="true">${icon('book')}<h2>Cùng bạn tiến bộ mỗi ngày</h2><p class="secondary">Dạy điều bạn giỏi.<br>Học điều bạn yêu.</p></div></section><section class="trust-grid" aria-label="Bốn cam kết tin cậy">${commitments.map(([i,h,p])=>`<div class="trust-item">${icon(i)}<strong>${h}</strong><p class="secondary">${p}</p></div>`).join('')}</section><section><div class="between section-heading"><h2>Gia sư nổi bật</h2>${link('Xem tất cả','/tutors','ghost')}</div><div class="listing-grid">${[tutors[1],tutors[0],tutors[2]].map(tutorCard).join('')}</div></section><section class="feature-section"><div class="between section-heading"><h2>Lớp học đang tìm gia sư</h2>${link('Xem bảng tin lớp','/classes','ghost')}</div><div class="listing-grid">${classes.map(classCard).join('')}</div></section>`;
  }
  const optionList=(pairs,value)=>pairs.map(([v,t])=>`<option value="${esc(v)}" ${value===v?'selected':''}>${esc(t)}</option>`).join('');
  const options=arr=>arr.map(v=>[v,v]);
  const filterDefs=[
    ['subject','Môn học',[['all','Tất cả môn'],...options(['Toán','Tiếng Anh','Vật lý','Hóa học','Ngữ văn','Sinh học','Tin học'])]],
    ['grade','Trình độ / Lớp',[['all','Tất cả trình độ'],...options(['Lớp 1-5','Lớp 6-9','Lớp 10','Lớp 11','Lớp 12','Đại học / Khác'])]],
    ['gender','Giới tính',[['all','Tất cả giới tính'],...options(['Nam','Nữ'])]],
    ['area','Khu vực',[['all','Tất cả khu vực'],...options(['TP.HCM','Hà Nội','Đà Nẵng','Online'])]],
    ['budget','Ngân sách / tháng',[['all','Tất cả ngân sách'],['0-1000000','Dưới 1 triệu'],['1000000-2000000','Từ 1 đến 2 triệu'],['2000000-3000000','Trên 2 đến 3 triệu'],['3000000-4000000','Trên 3 đến 4 triệu'],['4000000-5000000','Trên 4 đến 5 triệu'],['5000000-99999999','Trên 5 triệu']]],
    ['sort','Sắp xếp',[['rating','Đánh giá cao nhất'],['price-asc','Học phí tăng dần'],['price-desc','Học phí giảm dần']]]
  ];
  function searchResults() {
    const f=state.filters;
    let list=tutors.filter(t=>(f.subject==='all'||t.subject===f.subject)&&(f.grade==='all'||t.grades.includes(f.grade))&&(f.gender==='all'||t.gender===f.gender)&&(f.area==='all'||(f.area==='Online'?t.location.includes('Online'):f.area==='TP.HCM')));
    if(f.budget!=='all'){const [min,max]=f.budget.split('-').map(Number);list=list.filter(t=>{const monthly=t.rate*8;return (min===0?monthly>=0:min===1000000?monthly>=min:monthly>min)&&(max===1000000?monthly<max:monthly<=max);});}
    return list.sort((a,b)=>f.sort==='price-asc'?a.rate-b.rate:f.sort==='price-desc'?b.rate-a.rate:b.rating-a.rating);
  }
  function search() {
    const list=searchResults();const max=Math.max(1,Math.ceil(list.length/10));state.page=Math.min(state.page,max);
    return title('Tìm gia sư','Tìm người dạy phù hợp với mục tiêu và ngân sách của bạn.',button('Đăng yêu cầu học','new-request','primary'))+`<section class="panel stack" aria-label="Bộ lọc gia sư"><div class="filter-grid">${filterDefs.map(([k,label,opts])=>`<div class="field"><label for="filter-${k}">${label}</label><select id="filter-${k}" data-filter="${k}">${optionList(opts,state.filters[k])}</select></div>`).join('')}</div><p class="secondary">Ngân sách tháng ước tính theo 8 giờ học/tháng. Học phí trên thẻ là giá mỗi giờ; số giờ thực tế do hai bên thống nhất.</p><div class="row filter-chips">${filterDefs.filter(([k])=>k!=='sort'&&state.filters[k]!=='all').map(([k,label,opts])=>button(`${label}: ${esc(opts.find(o=>o[0]===state.filters[k])[1])} ×`,'remove-filter','ghost',`data-key="${k}" aria-label="Bỏ lọc ${label}"`)).join('')}${button('Đặt lại bộ lọc','reset-filters','ghost')}</div></section><section class="feature-section"><div class="between section-heading"><h2>Gia sư phù hợp</h2><span role="status" aria-live="polite">${list.length} kết quả</span></div>${dataState('gia sư')||(list.length?`<div class="listing-grid">${list.slice((state.page-1)*10,state.page*10).map(tutorCard).join('')}</div>${max>1?`<nav class="pagination" aria-label="Phân trang">${button('Trang trước','prev-page','',state.page===1?'disabled':'')}<span>Trang ${state.page} / ${max}</span>${button('Trang sau','next-page','',state.page===max?'disabled':'')}</nav>`:''}`:empty('Không tìm thấy gia sư phù hợp','Thử bỏ một tiêu chí hoặc đặt lại bộ lọc. Các lựa chọn của bạn vẫn được giữ phía trên.',button('Đặt lại bộ lọc','reset-filters','primary')))}</section>`;
  }
  function profile(t) {
    if(!t)return title('Không tìm thấy hồ sơ')+empty('Hồ sơ không còn công khai','Gia sư này có thể đã ẩn hồ sơ.',link('Tìm gia sư khác','/tutors','primary'));
    return `<div class="breadcrumb">${link('← Quay lại kết quả','/tutors','ghost')}</div><section class="panel"><div class="between profile-intro"><div class="row"><span class="avatar large">${t.initials}</span><div class="stack"><h1>${t.name}</h1><p class="secondary">${t.school}</p>${badge('Hồ sơ đã xác minh','success')}</div></div><div class="stack"><strong class="price">${money(t.rate)}<span class="price-note">/giờ</span></strong><p class="secondary">★ ${t.rating.toFixed(1)} · 18 đánh giá xác thực</p>${button('Đặt học thử','trial','primary',`data-id="${t.id}"`)}</div></div><div class="content-grid"><div class="stack-lg"><div class="stack"><h2>Giới thiệu & phương pháp giảng dạy</h2><p>${t.bio}. Bài học đi từ kiến thức nền tảng đến ví dụ thực tế, theo tiến độ của từng học viên.</p><div class="tags"><span class="tag">${t.subject}</span>${t.grades.map(g=>`<span class="tag">${g}</span>`).join('')}</div></div><div class="stack"><h2>Đánh giá từ người học</h2><article class="review-card stack"><strong>Minh Anh · ★ 5.0</strong>${badge('Đã học với gia sư','success')}<p>Giải thích rõ ràng, đúng giờ và có bài ôn tập sau mỗi buổi học.</p></article><article class="review-card stack"><strong>Hoàng Nam · ★ 4.8</strong><p>Phương pháp dễ hiểu và phù hợp với mục tiêu ôn thi của mình.</p></article></div></div><aside class="panel stack"><h2>Thông tin giảng dạy</h2><p>${t.location}</p><p class="secondary">Hồ sơ học tập và chứng chỉ đã được đối chiếu. Bản chụp giấy tờ, số điện thoại và địa chỉ riêng không được công khai.</p>${link('Đăng yêu cầu tìm gia sư','/requests/new')}</aside></div></section>`;
  }
  function dataState(object) {
    if(state.scenario==='loading')return notice(`Đang tải ${object}…`,'Vui lòng chờ trong giây lát.');
    if(state.scenario==='error')return empty(`Không tải được ${object}`,'Dữ liệu chưa sẵn sàng. Vui lòng thử lại.',button('Thử lại','retry','primary'));
    if(state.scenario==='empty')return empty(`Chưa có ${object}`,'Khi có thông tin mới, nội dung sẽ xuất hiện tại đây.',link('Về trang chủ','/'));
    return '';
  }
  function board(detail) {
    const publicClasses=state.published?[{id:state.published.id,subject:state.published.subject,grade:state.published.grade,area:state.published.format==='Online'?'Online':state.published.district,rate:Number(state.published.budget),schedule:Object.entries(state.published.mode==='fixed'?state.published.fixed:state.published.slots).map(([i,v])=>`${days[i]} ${v.start}–${v.end}`).join(' · '),mode:state.published.mode==='fixed'?'Lịch cố định':'Giờ rảnh linh hoạt'},...classes]:classes;
    if(detail){const c=publicClasses.find(c=>c.id===detail);if(!c)return title('Không tìm thấy lớp')+link('Về bảng tin lớp','/classes');
      return `<div class="breadcrumb">${link('← Bảng tin lớp','/classes','ghost')}</div>`+title(`${c.subject} · ${c.grade}`,c.id)+`<div class="content-grid"><section class="panel stack">${badge('Đang tuyển','success')}<h2>Thông tin lớp học</h2><dl class="definition"><div><dt>Khu vực</dt><dd>${c.area}</dd></div><div><dt>Học phí đề xuất</dt><dd>${money(c.rate)}/giờ</dd></div><div><dt>Lịch mong muốn</dt><dd>${c.schedule}</dd></div><div><dt>Hình thức lịch</dt><dd>${c.mode}</dd></div></dl><p>Ôn tập kiến thức và luyện đề theo mục tiêu học kỳ.</p><p class="secondary">Địa chỉ nhà và thông tin liên hệ của người học được giữ riêng tư.</p></section><aside class="panel stack"><h2>Ứng tuyển lớp học</h2><p class="secondary">Gia sư đã xác minh có thể gửi đơn. Việc ứng tuyển không đồng nghĩa đã được giao lớp.</p>${state.applications.has(c.id)?notice('Đã gửi đơn ứng tuyển','Đơn đang chờ người học xem xét.','success')+link('Xem ứng tuyển của tôi','/applications'):button('Nộp đơn ứng tuyển','apply','primary',`data-id="${c.id}"`)}</aside></div>`;
    }
    return title('Bảng tin lớp','Tìm lớp học phù hợp với chuyên môn và thời gian của bạn.')+(dataState('lớp học')||`<div class="listing-grid">${publicClasses.map(classCard).join('')}</div>`);
  }
  function input(name,label,value='',cfg={}) {
    const err=state.errors[name];const id='req-'+name;const attr=`id="${id}" name="${name}" ${cfg.optional?'':'required'} ${err?'aria-invalid="true"':''} aria-describedby="${id}-error${cfg.hint?' '+id+'-hint':''}"`;
    let control=cfg.options?`<select ${attr}>${optionList(cfg.options,String(value))}</select>`:cfg.textarea?`<textarea ${attr} maxlength="1000">${esc(value)}</textarea>`:`<input ${attr} type="${cfg.type||'text'}" value="${esc(value)}" ${cfg.type==='number'?`min="${cfg.min??1}" step="${cfg.step??1}" ${cfg.max?`max="${cfg.max}"`:''}`:''}>`;
    return `<div class="field"><label for="${id}">${label}${cfg.optional?'':' <span class="required" aria-hidden="true">*</span>'}</label>${control}${cfg.hint?`<p class="secondary" id="${id}-hint">${cfg.hint}</p>`:''}<p class="error-text" id="${id}-error">${esc(err||'')}</p></div>`;
  }
  function tuitionBasis(d=state.draft) {
    const entries=Object.values(d.fixed);
    const sessions=d.mode==='fixed'?entries.length:Number(d.sessions);
    const duration=v=>{const [sh,sm]=v.start.split(':').map(Number);const [eh,em]=v.end.split(':').map(Number);return (eh*60+em-sh*60-sm)/60;};
    const weeklyHours=d.mode==='fixed'?entries.reduce((n,v)=>n+(validRange(v)?duration(v):0),0):sessions*Number(d.hours);
    return {sessions,weeklyHours,monthly:Number(d.budget)*weeklyHours*4};
  }
  function tuitionMarkup(d=state.draft) {
    const b=tuitionBasis(d);
    if(!b.sessions||!b.weeklyHours||!Number.isFinite(b.monthly)||b.monthly<=0)return notice('Tiền học tháng','Chọn lịch hoặc nhập số buổi/tuần và thời lượng để tính tiền tháng.');
    return notice('Tiền học tháng: '+money(b.monthly),
      esc(b.sessions)+' buổi/tuần · '+esc(b.weeklyHours)+' giờ/tuần × 4 tuần × '+money(Number(d.budget))+'/giờ. '+
      'Đây là cơ sở tính phí môi giới: 30% = '+money(b.monthly*0.3)+'; 35% = '+money(b.monthly*0.35)+'. Cọc trả sau 100.000 ₫ tính riêng. '+
      'Hai lựa chọn phí áp dụng 01/12/2026–31/01/2027; cam kết mới từ 01/02/2027 trả trước 35%. Cọc hợp lệ trong chương trình giữ điều kiện trả sau.');
  }
  function scheduleMarkup() {
    const d=state.draft;
    return `<div class="stack"><div class="segment" role="group" aria-label="Loại lịch học"><button type="button" data-action="schedule-fixed" aria-pressed="${d.mode==='fixed'}">Lịch cố định</button><button type="button" data-action="schedule-flexible" aria-pressed="${d.mode==='flexible'}">Giờ rảnh linh hoạt</button></div><p class="secondary">Chọn ngày và khoảng giờ phù hợp. Bạn có thể đặt giờ riêng cho từng ngày; giờ kết thúc phải sau giờ bắt đầu.</p>${d.mode==='fixed'?`<div class="schedule-days">${days.map((day,i)=>`<div class="day-row"><label class="checkline"><input type="checkbox" data-day="${i}" ${d.fixed[i]?'checked':''}>${day}</label><div class="field"><label for="start-${i}">Bắt đầu · ${day}</label><input id="start-${i}" type="text" inputmode="numeric" placeholder="HH:mm" pattern="(?:[01][0-9]|2[0-3]):[0-5][0-9]" data-start="${i}" value="${d.fixed[i]?.start||'18:30'}" ${d.fixed[i]?'':'disabled'}></div><div class="field"><label for="end-${i}">Kết thúc · ${day}</label><input id="end-${i}" type="text" inputmode="numeric" placeholder="HH:mm" pattern="(?:[01][0-9]|2[0-3]):[0-5][0-9]" data-end="${i}" value="${d.fixed[i]?.end||'20:30'}" ${d.fixed[i]?'':'disabled'}></div></div>`).join('')}</div>`:`<div class="schedule-grid">${days.map((day,i)=>`<div class="slot-cell"><label class="checkline"><input type="checkbox" data-slot="${i}" ${d.slots[i]?'checked':''}>${day}</label><div class="row"><div class="field"><label for="slot-start-${i}">Từ</label><input id="slot-start-${i}" type="text" inputmode="numeric" placeholder="HH:mm" pattern="(?:[01][0-9]|2[0-3]):[0-5][0-9]" data-slot-start="${i}" value="${d.slots[i]?.start||'18:00'}" ${d.slots[i]?'':'disabled'}></div><div class="field"><label for="slot-end-${i}">Đến</label><input id="slot-end-${i}" type="text" inputmode="numeric" placeholder="HH:mm" pattern="(?:[01][0-9]|2[0-3]):[0-5][0-9]" data-slot-end="${i}" value="${d.slots[i]?.end||'20:00'}" ${d.slots[i]?'':'disabled'}></div></div></div>`).join('')}</div>`}${d.mode==='flexible'?`<div class="grid cols-2">${input('sessions','Số buổi học mỗi tuần',d.sessions,{type:'number',min:1,max:7,step:1})}${input('hours','Thời lượng mỗi buổi (giờ)',d.hours,{type:'number',min:0.25,max:24,step:0.25,hint:'Ví dụ 1,5 giờ = 90 phút.'})}</div><p class="secondary">Giờ rảnh là các lựa chọn để trao đổi, không phải tất cả đều là buổi học.</p>`:''}<div id="schedule-feedback" tabindex="-1">${scheduleFeedback()}</div><div id="tuition-basis">${tuitionMarkup()}</div></div>`;
  }
  function scheduleValues(){return Object.entries(state.draft.mode==='fixed'?state.draft.fixed:state.draft.slots);}
  const validRange=v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v.start)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v.end)&&v.end>v.start;
  function scheduleFeedback() {
    const vals=scheduleValues();const bad=vals.find(([,v])=>!validRange(v));
    return !vals.length?notice('Chưa chọn lịch học','Chọn ít nhất một ngày và khoảng giờ phù hợp.','warning'):bad?notice('Khoảng giờ chưa hợp lệ',`Kiểm tra ${days[bad[0]]}: giờ kết thúc phải sau giờ bắt đầu.`,'error'):notice(`Đã chọn ${vals.length} ngày trong tuần`,vals.map(([i,v])=>`${days[i]} ${v.start}–${v.end}`).join(' · '),'success');
  }
  function summary() {
    const d=state.draft;return tuitionMarkup()+`<dl class="definition detail-values"><div><dt>Môn học / Trình độ</dt><dd>${esc(d.subject)} · ${esc(d.grade)}</dd></div><div><dt>Ngân sách</dt><dd>${money(Number(d.budget))}/giờ</dd></div><div><dt>Số buổi học / tuần</dt><dd>${tuitionBasis(d).sessions}</dd></div><div><dt>Thời lượng</dt><dd>${d.mode==='fixed'?Object.entries(d.fixed).map(([i,v])=>`${days[i]}: ${v.start}–${v.end}`).join(' · '):esc(d.hours)+' giờ/buổi'}</dd></div><div><dt>Hình thức</dt><dd>${esc(d.format)}</dd></div><div><dt>Khu vực</dt><dd>${esc(d.district||'Online')}</dd></div>${d.format==='Tại nhà'?`<div><dt>Địa chỉ riêng tư</dt><dd>${esc(d.address)}</dd></div>`:''}<div><dt>Mục tiêu và ghi chú</dt><dd>${esc(d.notes||'Không có ghi chú bổ sung')}</dd></div><div><dt>${d.mode==='fixed'?'Lịch cố định':'Giờ rảnh linh hoạt'}</dt><dd>${scheduleValues().map(([i,v])=>`${days[i]} · ${v.start}–${v.end}`).join('\n')}</dd></div></dl>`;
  }
  function requestForm() {
    const d=state.draft;const errorList=Object.entries(state.errors);
    return `<div class="form-shell">${title('Đăng yêu cầu học','Thông tin rõ ràng giúp gia sư hiểu đúng nhu cầu của bạn.')}<ol class="steps">${['Thông tin lớp học','Lịch học mong muốn','Kiểm tra & đăng'].map((s,i)=>`<li class="${state.step===i+1?'current':state.step>i+1?'complete':''}" ${state.step===i+1?'aria-current="step"':''}><span class="step-dot">${i+1}</span>${s}</li>`).join('')}</ol>${errorList.length?`<div class="error-summary form-notice" tabindex="-1" role="alert"><strong>Vui lòng kiểm tra thông tin</strong><ul>${errorList.map(([k,v])=>`<li><a href="#${k==='schedule'?'schedule-feedback':'req-'+k}" data-focus="${k==='schedule'?'schedule-feedback':'req-'+k}">${esc(v)}</a></li>`).join('')}</ul></div>`:''}${state.unknown?notice('Chưa xác định được kết quả gửi','Mã đối chiếu YC-105. Kiểm tra trạng thái trước khi gửi lại; nội dung yêu cầu được giữ nguyên.','warning')+`<div class="row section">${button('Kiểm tra trạng thái','check-outcome','primary')}</div>`:''}<form id="request-form" class="panel feature-form" novalidate>${state.step===1?`<h2>Thông tin lớp học</h2><div class="grid cols-2">${input('subject','Môn học',d.subject,{options:[['','Chọn môn học'],...options(['Toán','Tiếng Anh','Vật lý','Hóa học','Ngữ văn','Sinh học','Tin học'])]})}${input('grade','Trình độ / Lớp',d.grade,{options:[['','Chọn trình độ'],...options(['Lớp 1-5','Lớp 6-9','Lớp 10','Lớp 11','Lớp 12','Đại học / Khác'])]})}${input('budget','Học phí dự kiến (₫/giờ)',d.budget,{type:'number',hint:'Nhập mức học phí dự kiến của bạn.'})}${input('format','Hình thức học',d.format,{options:options(['Tại nhà','Online'])})}${d.format==='Tại nhà'?input('district','Quận / Huyện',d.district)+input('address','Địa chỉ học',d.address,{hint:'Địa chỉ cụ thể được giữ riêng tư, không đăng lên bảng tin.'}):''}</div>${input('notes','Mục tiêu và ghi chú',d.notes,{textarea:true,optional:true})}`:state.step===2?'<h2>Lịch học mong muốn</h2>'+scheduleMarkup():`<h2>Kiểm tra yêu cầu trước khi đăng</h2>${summary()}${notice('Bảo vệ thông tin riêng tư','Bảng tin chỉ công khai môn học, trình độ, khu vực, học phí và lịch mong muốn; địa chỉ nhà không công khai.')}${state.scenario==='error'?notice('Chưa đăng được yêu cầu','Lỗi lưu đã được mô phỏng. Nội dung vẫn được giữ để bạn thử lại.','error'):''}`}<div class="form-actions"><div>${state.step>1?button('Quay lại','form-back'):link('← Yêu cầu của tôi','/requests','ghost')}</div><div class="row">${button('Hủy','cancel-form')}${state.step===3?`<button class="button primary submit-action" type="submit" ${state.busy||state.unknown?'disabled':''} aria-busy="${state.busy}"><span class="submit-label">Đăng lên bảng tin</span><span class="submit-loading">Đang đăng…</span></button>`:'<button class="button primary" type="submit">Tiếp tục</button>'}</div></div></form></div>`;
  }
  function requests() {
    return title('Yêu cầu học của tôi','Theo dõi lớp học và những gia sư đã ứng tuyển.',link('Đăng yêu cầu học','/requests/new','primary'))+(dataState('yêu cầu học')||`<div class="stack-lg">${state.published?notice('Đã đăng yêu cầu '+state.published.id,`${esc(state.published.subject)} · ${esc(state.published.grade)} · Chờ gia sư ứng tuyển.`,'success'):''}<article class="panel stack"><div class="between"><h2>Toán lớp 12 · Quận 5</h2>${badge(state.scenario==='assigned'?'Đã giao lớp':'Đang tuyển',state.scenario==='assigned'?'success':'')}</div><p class="secondary">REQ-104 · Thứ 3, Thứ 5 · 18:30–20:30 · 200.000 ₫/giờ</p><div class="row">${link('Xem 3 ứng viên','/requests/REQ-104/applications','primary')}</div></article></div>`);
  }
  function queue() {
    const assigned=state.scenario==='assigned',trial=state.scenario==='trial';
    return `<div class="breadcrumb">${link('← Yêu cầu học của tôi','/requests','ghost')}</div>`+title('Ứng viên cho lớp Toán 12','REQ-104 · Quận 5 · Thứ 3, Thứ 5 · 18:30–20:30')+(dataState('ứng viên')||`<div class="stack-lg">${assigned?notice('Đã giao lớp cho Nguyễn Văn A','Thanh toán phí đã được ghi nhận trong tình huống mẫu. Các đơn dự phòng đã đóng; thông báo giao lớp được thể hiện bên dưới.','success'):trial?notice('Đang học thử · Giữ ứng viên dự phòng','Gia sư đã đặt cọc và báo cáo lịch trong tình huống mẫu. Các đơn khác vẫn chờ; lớp chưa được giao chính thức.','warning'):state.selection?notice('Đã chọn '+esc(state.selection),'Gia sư được chọn sẽ nhận email về khoản cần thanh toán và hạn mở phiên trong 24 giờ. Mã QR có hiệu lực 15 phút từ khi tạo. Lớp chỉ được giao khi đủ điều kiện thanh toán.') :notice('Bạn có 3 ứng viên','Xem hồ sơ và chọn gia sư phù hợp. Các đơn còn lại được giữ trong hàng đợi.')}<div>${[tutors[0],tutors[2],tutors[5]].map((t,i)=>`<article class="queue-card panel section"><div class="row"><span class="avatar large">${t.initials}</span><div class="stack"><h2>${t.name}</h2><p class="secondary">${t.school} · ★ ${t.rating.toFixed(1)}</p><strong>${money(t.rate)}/giờ</strong>${badge(assigned?(i===0?'Đã giao lớp':'Đã đóng · Lớp đã giao'):trial?(i===0?'Đang học thử':'Đang chờ · Dự phòng'):state.selection===t.name?'Chờ gia sư xác nhận':'Đang chờ',assigned?'success':trial?'warning':'')}</div></div><div class="row">${link('Xem hồ sơ',`/tutors/${t.id}`)}${!assigned&&!trial&&!state.selection?button('Chọn gia sư','select-candidate','primary',`data-id="${t.id}"`):''}</div></article>`).join('')}</div>${assigned?notice('Thông báo cho ứng viên dự phòng','Lớp REQ-104 đã được giao. Các gia sư còn lại có thể tìm cơ hội khác trên bảng tin.'):''}</div>`);
  }
  function calendar() {
    const date=state.calendarWeek===0?'23/11/2026 – 29/11/2026':state.calendarWeek<0?'16/11/2026 – 22/11/2026':'30/11/2026 – 06/12/2026';
    return title('Lịch học','Lịch đã ghi nhận · Giờ Việt Nam (UTC+7)')+`<div class="between section-heading calendar-nav"><div class="row">${button('← Tuần trước','week-prev','',state.calendarWeek<=-1?'disabled':'')}${button('Tuần hiện tại','week-current')}${button('Tuần sau →','week-next','',state.calendarWeek>=1?'disabled':'')}</div><strong>${date}</strong></div>`+(dataState('lịch học')||(state.calendarWeek!==0?empty('Tuần này chưa có lịch học','Chọn tuần hiện tại để xem các buổi đã ghi nhận.',button('Tuần hiện tại','week-current','primary')):`<div class="stack-lg"><article class="panel accent-panel stack"><div class="between"><h2>Toán lớp 12 · Quận 5</h2>${badge('Đã ghi nhận','success')}</div><p class="calendar-date">Thứ 3 · 24/11/2026 · 18:30–20:30 (UTC+7)</p><p>${isTutor()?'Người học: Minh Anh':'Gia sư: Nguyễn Văn A'}</p><p class="secondary">Lịch hiển thị để theo dõi. Thay đổi hoặc xác nhận lịch thuộc quy trình xác nhận lớp.</p></article>${isTutor()?`<article class="panel stack"><h2>Giờ rảnh người học đã công bố</h2><p>CLS-202 · Tiếng Anh lớp 10 · Thứ 2, 4, 6 · 18:00–20:00</p><p class="secondary">Xem thông tin trước khi ứng tuyển; không sửa giờ rảnh của người học trên lịch của bạn.</p>${link('Xem lớp học','/classes/CLS-202')}</article>`:''}</div>`));
  }
  function applications() {
    return title('Ứng tuyển của tôi','Theo dõi các đơn đã gửi. Mỗi đơn chỉ được gửi một lần.')+(dataState('đơn ứng tuyển')||(state.applications.size?`<div class="stack-lg">${[...state.applications].map(id=>{const c=classes.find(c=>c.id===id)||{subject:state.published?.subject||'Lớp học',grade:state.published?.grade||'',rate:Number(state.published?.budget||0)};return `<article class="panel stack"><div class="between"><h2>${c.subject} · ${c.grade}</h2>${badge('Đang chờ','warning')}</div><p class="secondary">${c.id} · ${c.area}</p>${link('Xem lớp học','/classes/'+id)}</article>`;}).join('')}</div>`:empty('Bạn chưa gửi đơn ứng tuyển','Khám phá lớp học và gửi đơn khi tìm thấy lớp phù hợp.',link('Xem bảng tin lớp','/classes','primary'))));
  }
  function accountPage() {return title('Thông tin tài khoản','Thông tin riêng tư của tài khoản đang đăng nhập.')+`<section class="panel form-shell stack"><div class="row"><span class="avatar large">AV</span><div><h2>Ức Nguyễn Anh Võ</h2><p class="secondary">${state.role==='admin'?'Quản trị viên':state.mode==='tutor'?'Gia sư':'Người học'}</p></div></div><dl class="definition"><div><dt>Họ và tên</dt><dd>Ức Nguyễn Anh Võ</dd></div><div><dt>Quyền gia sư</dt><dd>${state.verified?'Đã xác minh':'Chưa được cấp'}</dd></div></dl>${notice('Thông tin tài khoản','Cập nhật thông tin cá nhân và ảnh đại diện thuộc phần quản lý tài khoản. Trang này hiển thị thông tin của phiên hiện tại.')}</section>`;}
  function authPage(register=false,verify=false) {
    const next=state.query.get('next')||'/';
    return `<div class="auth-page">${title(verify?'Xác minh email':register?'Tạo tài khoản':'Đăng nhập','Tiếp tục hành trình của bạn trên TutorBridge.')}<section class="panel"><div class="segment">${link('Đăng nhập',`/sign-in?next=${encodeURIComponent(next)}`,'',!register&&!verify?'aria-current="page"':'')}${link('Tạo tài khoản',`/register?next=${encodeURIComponent(next)}`,'',register?'aria-current="page"':'')}</div>${notice('Tiếp tục sau khi đăng nhập',destinationName(next))}<form id="auth-form" class="stack" novalidate>${verify?`<div class="field"><label for="auth-code">Mã xác minh email</label><input id="auth-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" aria-describedby="auth-error"></div>`:`<div class="field"><label for="auth-email">Email</label><input id="auth-email" type="email" autocomplete="off" value="${esc(state.authEmail)}" placeholder="ban@example.com" aria-describedby="auth-error"></div>`}<p id="auth-error" class="error-text" role="alert">${esc(state.authError)}</p><button class="button primary" type="submit">${verify?'Xác minh & tiếp tục':register?'Tạo tài khoản':'Đăng nhập'}</button></form>${!verify?button('Tiếp tục với Google','google'):''}${link('Quay lại trang chủ','/','ghost')}</section></div>`;
  }
  function destinationName(path) {
    if(path==='/tutor/profile')return 'Trở lại hồ sơ đăng ký làm gia sư.';
    if(path==='/requests/new')return 'Trở lại trang đăng yêu cầu học. Nội dung chưa được gửi tự động.';
    if(path.startsWith('/tutors/'))return 'Trở lại gia sư bạn đã chọn để tiếp tục tìm hiểu và trao đổi.';
    return 'Trở lại trang bạn vừa xem.';
  }
  function privateRule() {
    if(state.path.startsWith('/admin'))return 'admin';
    if(state.path.startsWith('/requests'))return 'learner';
    if(['/applications','/transactions'].includes(state.path))return 'tutor';
    if(['/calendar','/messages','/account','/tutor/profile','/verification'].includes(state.path))return 'member';
    return null;
  }
  function renderPage() {
    const rule=privateRule();
    if(state.role==='loading')return title('Đang kiểm tra phiên đăng nhập…')+notice('Vui lòng chờ','Nội dung riêng tư chỉ được hiển thị sau khi xác định phiên đăng nhập.');
    if(rule&&!signed())return title(state.role==='expired'?'Phiên đăng nhập đã hết hạn':'Bạn cần đăng nhập')+empty('Nội dung riêng tư',state.role==='expired'?'Đăng nhập lại để tiếp tục. Thông tin riêng tư hiện được ẩn.':'Đăng nhập để xem và thực hiện thao tác này.',button('Đăng nhập để tiếp tục','protect-current','primary')+link('Về trang chủ','/'));
    if(rule==='admin'&&state.role!=='admin')return denied();
    if(rule==='learner'&&!isLearner())return wrongMode('learner');
    if(rule==='tutor'&&!isTutor())return state.verified?wrongMode('tutor'):verificationNeeded();
    if(state.path==='/')return home();
    if(state.path==='/tutors')return search();
    if(state.path.startsWith('/tutors/'))return profile(tutors.find(t=>t.id===state.path.split('/')[2]));
    if(state.path==='/classes')return board();
    if(state.path.startsWith('/classes/'))return board(state.path.split('/')[2]);
    if(state.path==='/requests/new')return requestForm();
    if(state.path==='/requests/REQ-104/applications')return queue();
    if(state.path==='/requests')return requests();
    if(state.path==='/calendar')return calendar();
    if(state.path==='/applications')return applications();
    if(state.path==='/account')return accountPage();
    if(state.path==='/sign-in')return authPage();
    if(state.path==='/register')return authPage(true);
    if(state.path==='/verify-email')return authPage(false,true);
    if(state.path==='/verification')return title('Trạng thái xác minh')+notice(state.verified?'Đã xác minh gia sư':state.role==='applicant'?'Hồ sơ đang chờ xét duyệt':'Chưa gửi hồ sơ gia sư',state.verified?'Bạn có thể sử dụng chế độ Gia sư.':'Chỉ tài khoản được phê duyệt mới có thể sử dụng chế độ Gia sư.',state.verified?'success':'warning')+`<div class="row section">${link('Xem hồ sơ gia sư','/tutor/profile')}</div>`;
    if(state.path==='/tutor/profile')return title('Hồ sơ gia sư')+notice(state.verified?'Hồ sơ đã được xác minh':'Đăng ký trở thành gia sư','Hồ sơ chuyên môn và giấy tờ được tiếp nhận qua quy trình đăng ký, xác minh gia sư.')+`<div class="panel section stack"><h2>Hành trình trở thành gia sư</h2><p>Chuẩn bị hồ sơ học tập, môn giảng dạy và giấy tờ xác minh trước khi gửi đăng ký.</p>${link('Xem trạng thái xác minh','/verification')}</div>`;
    if(state.path==='/messages')return title('Tin nhắn')+empty('Bạn chưa có cuộc trò chuyện','Các cuộc trò chuyện với người học hoặc gia sư đã kết nối sẽ xuất hiện tại đây.');
    if(state.path==='/transactions')return title('Giao dịch')+empty('Chưa có giao dịch','Phí dịch vụ và biên nhận đã ghi nhận sẽ xuất hiện tại đây.');
    if(state.path.startsWith('/admin'))return title(state.path==='/admin'?'Xác minh gia sư':state.path.includes('transactions')?'Giao dịch':'Tranh chấp và hoàn phí')+empty('Chưa có hồ sơ cần xử lý','Thông tin quản trị chỉ hiển thị cho tài khoản được cấp quyền.');
    if(state.path==='/support')return title('Hỗ trợ')+`<section class="panel stack"><h2>Bạn cần hỗ trợ điều gì?</h2><p>Tìm hiểu cách đăng yêu cầu học, ứng tuyển lớp và theo dõi lịch đã ghi nhận.</p>${link('Tìm gia sư','/tutors')}${link('Xem bảng tin lớp','/classes')}</section>`;
    return title('Không tìm thấy trang')+link('Về trang chủ','/','primary');
  }
  const denied=()=>title('Bạn không có quyền truy cập trang này')+empty('Không thể mở nội dung này','Hãy trở về một trang bạn có thể truy cập.',link('Về trang chủ','/','primary'));
  const wrongMode=mode=>state.role==='admin'?denied():title('Chuyển chế độ để tiếp tục')+empty('Thao tác thuộc chế độ '+(mode==='learner'?'Người học':'Gia sư'),'Chuyển chế độ trên cùng tài khoản trước khi tiếp tục.',button('Chuyển sang '+(mode==='learner'?'Người học':'Gia sư'),'mode-'+mode,'primary'));
  const verificationNeeded=()=>title('Cần xác minh gia sư')+empty('Tài khoản chưa được cấp quyền Gia sư','Bạn vẫn có thể sử dụng chế độ Người học. Hoàn tất hồ sơ và chờ phê duyệt để ứng tuyển lớp.',link('Hồ sơ gia sư','/tutor/profile','primary')+link('Trạng thái xác minh','/verification'));
  function render(focus=true) {
    $('#main').innerHTML=(state.unknown&&state.path!=='/requests/new'?`<div class="form-notice">${notice('Yêu cầu YC-105 cần kiểm tra trạng thái','Kết quả gửi chưa được xác định. Hãy kiểm tra trước khi gửi lại.','warning')}${link('Kiểm tra yêu cầu đang gửi','/requests/new','ghost')}</div>`:'')+renderPage();header();syncReviewer();
    if(focus)$('#main').focus({preventScroll:true});
  }
  function cleanPrivate() {
    state.epoch++;state.draft=freshDraft();state.dirty=false;state.step=1;state.errors={};state.published=null;state.selection=null;state.applications.clear();state.unknown=false;state.busy=false;state.authEmail='';state.authError='';state.calendarWeek=0;
  }
  function navigate(path,{discard=false,replace=false}={}) {
    if(state.path==='/requests/new'&&state.dirty&&!state.unknown&&!path.startsWith('/requests/new')&&!discard){askDiscard(()=>navigate(path,{discard:true,replace}));return;}
    closeDialog(false);state.account=false;state.mobile=false;
    if(state.path==='/tutors')state.searchScroll=scrollY;
    if(replace){history.replaceState(null,'','#'+path);route();}else if(location.hash==='#'+path){route();}else location.hash=path;
  }
  function route() {
    const raw=location.hash.slice(1)||'/';
    const previous=state.path+(state.query.size?'?'+state.query.toString():'');
    if(state.path==='/requests/new'&&state.dirty&&!state.unknown&&raw!==previous){history.replaceState(null,'','#'+previous);askDiscard(()=>navigate(raw,{discard:true}));return;}
    const u=new URL(raw.startsWith('/')?raw:'/',location.origin==='null'?'http://prototype.local':location.origin);
    state.path=u.pathname;state.query=u.searchParams;state.mobile=false;state.account=false;
    render();window.scrollTo(0,state.path==='/tutors'?state.searchScroll:0);
    const rule=privateRule();if(rule&&!signed()&&state.role!=='loading')promptSignin(state.path,'Đăng nhập để tiếp tục xem nội dung này.',true);
  }
  let focusReturn=null;
  function openDialog(head,body,actions,{trigger=document.activeElement,returnHome=false}={}) {
    closeDialog(false);state.account=false;state.mobile=false;header();focusReturn=trigger;
    state.modal={returnHome};document.body.style.overflow='hidden';
    for(const el of document.body.children)if(!['overlay-root','toast'].includes(el.id)&&el.tagName!=='SCRIPT'){el.inert=true;el.setAttribute('aria-hidden','true');}
    $('#overlay-root').innerHTML=`<div class="modal-backdrop"></div><div class="modal-frame"><section class="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><div class="dialog-head"><h2 id="dialog-title">${head}</h2><button type="button" class="icon-button" data-action="close-dialog" aria-label="Đóng hộp thoại">${icon('close')}</button></div><div class="dialog-body">${body}</div><div class="dialog-actions">${actions}</div></section></div>`;
    applyTextZoom();
    const first=$('#overlay-root [data-action="keep-editing"]')||$('#overlay-root .dialog-actions button')||$('#overlay-root button');first?.focus();
  }
  function closeDialog(restore=true) {
    if(!state.modal)return;const home=state.modal.returnHome;state.modal=null;$('#overlay-root').innerHTML='';document.body.style.overflow='';for(const el of document.body.children){el.inert=false;el.removeAttribute('aria-hidden');}
    if(restore){if(home)navigate('/',{discard:true});else if(focusReturn?.isConnected)focusReturn.focus();else $('#main').focus({preventScroll:true});}
  }
  function safeNext(raw){return typeof raw==='string'&&raw.startsWith('/')&&!raw.startsWith('//')&&!/[\\\u0000-\u001f]/.test(raw)&&new URL(raw,'http://prototype.local').origin==='http://prototype.local'?raw:'/';}
  function promptSignin(next,copy,direct=false) {
    next=safeNext(next);state.pendingNext=next;
    openDialog('Yêu cầu đăng nhập',`<p>${state.role==='expired'?'Phiên đăng nhập đã hết hạn. ':''}${esc(copy)}</p>`,button('Đăng nhập','auth-signin','primary')+button('Tạo tài khoản','auth-register')+button('Quay lại','close-dialog'),{returnHome:direct});
  }
  function protectedAction(next,copy) {
    if(!signed()){promptSignin(next,copy);return false;}
    if(state.role==='admin'){navigate(next);return false;}
    navigate(next);return true;
  }
  function askDiscard(proceed) {
    state.discardAction=proceed;
    openDialog('Bỏ thay đổi chưa lưu?','<p>Nội dung yêu cầu chưa được đăng. Nếu rời trang, bản nháp trong phiên này sẽ bị xóa.</p>',button('Tiếp tục chỉnh sửa','keep-editing','primary')+button('Bỏ thay đổi','discard','destructive'));
  }
  function changeMode(mode) {
    if(!signed()||state.role==='admin')return;
    if(mode==='tutor'&&!state.verified){openDialog('Cần xác minh gia sư','<p>Hoàn tất hồ sơ và chờ phê duyệt trước khi dùng chế độ Gia sư.</p>',link('Hồ sơ gia sư','/tutor/profile','primary')+link('Trạng thái xác minh','/verification')+button('Quay lại','close-dialog'));return;}
    const change=()=>{const old=state.mode;state.mode=mode;state.role=mode==='tutor'?'tutor':state.role==='applicant'?'applicant':'learner';closeDialog(false);if(privateRule()==='learner'&&mode==='learner'||privateRule()==='tutor'&&mode==='tutor')render();else if(old!==mode)navigate(mode==='tutor'?'/classes':'/tutors',{discard:true});else header();};
    if(state.path==='/requests/new'&&state.dirty&&!state.unknown&&mode!=='learner')askDiscard(()=>{state.draft=freshDraft();state.dirty=false;state.step=1;change();});else change();
  }
  function finishAuth() {
    const next=safeNext(state.query.get('next')||'/');state.authError='';state.authEmail='';
    state.role='learner';state.mode='learner';state.verified=false;cleanPrivate();
    navigate(next,{discard:true});
  }
  function validate() {
    const d=state.draft;const e={};
    if(state.step===1){if(!d.subject)e.subject='Chọn môn học.';if(!d.grade)e.grade='Chọn trình độ / lớp.';if(!Number.isFinite(Number(d.budget))||Number(d.budget)<=0)e.budget='Vui lòng nhập học phí là một số lớn hơn 0.';if(d.format==='Tại nhà'){if(!d.district.trim())e.district='Nhập quận / huyện.';if(!d.address.trim())e.address='Nhập địa chỉ học (được giữ riêng tư).';}}
    if(state.step===2){if(d.mode==='flexible'){const n=Number(d.sessions),h=Number(d.hours);if(!Number.isInteger(n)||n<1||n>7)e.sessions='Nhập từ 1 đến 7 buổi/tuần.';if(!Number.isFinite(h)||h<=0||h>24||!Number.isInteger(h*4))e.hours='Nhập thời lượng từ 0,25 đến 24 giờ, theo bước 0,25 giờ.';if(!e.sessions&&!e.hours){const windows=scheduleValues().filter(([,v])=>validRange(v)).map(([,v])=>{const [sh,sm]=v.start.split(':').map(Number);const [eh,em]=v.end.split(':').map(Number);return (eh*60+em-sh*60-sm)/60;});if(windows.filter(x=>x>=h).length<n)e.schedule='Cần đủ ngày rảnh có khoảng giờ phù hợp với số buổi và thời lượng dự kiến.';}}if(!scheduleValues().length)e.schedule='Chọn ít nhất một ngày và khoảng giờ.';else if(scheduleValues().some(([,v])=>!validRange(v)))e.schedule='Giờ kết thúc phải sau giờ bắt đầu cho mỗi ngày.';}
    state.errors=e;return !Object.keys(e).length;
  }
  function syncDraft(form){
    if(!form)return;
    new FormData(form).forEach((value,key)=>{if(key in state.draft&&typeof state.draft[key]==='string')state.draft[key]=value;});
    for(const el of form.querySelectorAll('[data-start],[data-end],[data-slot-start],[data-slot-end]')){
      if(el.disabled)continue;
      const flexible=el.hasAttribute('data-slot-start')||el.hasAttribute('data-slot-end');
      const index=flexible?(el.dataset.slotStart??el.dataset.slotEnd):(el.dataset.start??el.dataset.end);
      const group=flexible?state.draft.slots:state.draft.fixed;
      if(group[index])group[index][el.hasAttribute('data-start')||el.hasAttribute('data-slot-start')?'start':'end']=el.value;
    }
  }
  function updateSchedule(){const active=document.activeElement;const id=active?.id;const selectedDay=active?.dataset.day||active?.dataset.slot;$('#request-form').outerHTML=(()=>{const temp=document.createElement('div');temp.innerHTML=requestForm();return temp.querySelector('#request-form').outerHTML;})();if(id)$('#'+CSS.escape(id))?.focus();else if(selectedDay!==undefined)$(`[data-day="${selectedDay}"], [data-slot="${selectedDay}"]`)?.focus();}
  function toast(text){clearTimeout(state.toastTimer);$('#toast').textContent=text;$('#toast').hidden=false;state.toastTimer=setTimeout(()=>$('#toast').hidden=true,4000);}
  function syncReviewer(){
    $('#review-role').value=state.role;$('#review-state').value=state.scenario;$('#review-view').value=state.path;
  }
  document.addEventListener('click',e=>{
    const focusLink=e.target.closest('[data-focus]');if(focusLink){e.preventDefault();$('#'+focusLink.dataset.focus)?.focus();return;}
    const anchor=e.target.closest('a[href^="#/"]');if(anchor){e.preventDefault();navigate(anchor.getAttribute('href').slice(1));return;}
    const b=e.target.closest('[data-action]');if(!b||b.disabled)return;const action=b.dataset.action;
    if(action==='account'){state.account=!state.account;header();if(state.account)$('#account-menu a')?.focus();else $('.account-trigger')?.focus();return;}
    if(action==='mobile'){state.mobile=!state.mobile;header();if(state.mobile)$('#mobile-menu a')?.focus();else $('.menu-trigger')?.focus();return;}
    if(action==='close-dialog'||action==='keep-editing'){closeDialog();return;}
    if(action==='discard'){const f=state.discardAction;state.draft=freshDraft();state.dirty=false;state.step=1;state.errors={};closeDialog(false);f?.();return;}
    if(action==='signin'){navigate('/sign-in?next='+encodeURIComponent(state.path));return;}
    if(action==='auth-signin'||action==='auth-register'){const next=state.pendingNext;closeDialog(false);navigate((action==='auth-signin'?'/sign-in':'/register')+'?next='+encodeURIComponent(next));return;}
    if(action==='protect-current'){promptSignin(state.path,'Đăng nhập để tiếp tục.',true);return;}
    if(action==='signout'){closeDialog(false);cleanPrivate();state.role='guest';state.verified=false;state.mode='learner';state.scenario='ready';state.account=false;state.mobile=false;$('#toast').hidden=true;navigate('/',{discard:true});return;}
    if(action.startsWith('mode-')){changeMode(action.slice(5));return;}
    if(action==='become'){protectedAction('/tutor/profile','Bạn cần đăng nhập để đăng ký làm gia sư.');return;}
    if(action==='new-request'){protectedAction('/requests/new','Bạn cần đăng nhập để đăng yêu cầu học.');return;}
    if(action==='trial'){
      const next=`/tutors/${b.dataset.id}?action=trial`;
      if(!signed()){promptSignin(next,'Bạn cần đăng nhập để trao đổi về học thử với gia sư này.');return;}
      if(!isLearner()){changeMode('learner');return;}
      openDialog('Trao đổi với gia sư','<p>Lịch học thử được hai bên trao đổi trực tiếp trong quy trình xác nhận lớp. Hệ thống không tạo lịch hẹn hoặc giao lớp khi bạn chọn thao tác này.</p>',link('Đăng yêu cầu học','/requests/new','primary')+button('Quay lại hồ sơ','close-dialog'));return;
    }
    if(action==='google'){finishAuth();return;}
    if(action==='reset-filters'){state.filters={subject:'all',grade:'all',gender:'all',area:'all',budget:'all',sort:'rating'};state.page=1;state.searchScroll=0;render(false);return;}
    if(action==='remove-filter'){state.filters[b.dataset.key]='all';state.page=1;render(false);return;}
    if(action==='next-page'||action==='prev-page'){state.page+=action==='next-page'?1:-1;render();scrollTo(0,0);return;}
    if(action==='retry'){state.scenario='ready';render();return;}
    if(action.startsWith('schedule-')){syncDraft($('#request-form'));state.draft.mode=action.slice(9);state.dirty=true;render(false);return;}
    if(action==='form-back'){syncDraft($('#request-form'));state.step--;state.errors={};render();return;}
    if(action==='cancel-form'){if(state.dirty)askDiscard(()=>navigate('/requests',{discard:true}));else navigate('/requests');return;}
    if(action==='check-outcome'){
      if(state.scenario==='unknown-unresolved'){openDialog('Kết quả vẫn chưa xác định','<p>Yêu cầu YC-105 chưa có kết quả đối chiếu. Giữ nội dung và tiếp tục kiểm tra; chưa gửi thêm yêu cầu.</p>',button('Quay lại','close-dialog','primary'));return;}
      if(state.scenario==='unknown-not-saved'){state.unknown=false;state.scenario='ready';render();openDialog('Chưa có yêu cầu được ghi nhận','<p>Đối chiếu YC-105 xác nhận chưa lưu. Bạn có thể kiểm tra nội dung và chủ động gửi lại.</p>',button('Kiểm tra nội dung','close-dialog','primary'));return;}
      state.unknown=false;state.published={...state.draft,id:'REQ-105'};state.dirty=false;state.draft=freshDraft();state.step=1;state.scenario='ready';navigate('/requests',{discard:true});return;
    }
    if(action==='select-candidate'){const t=tutors.find(t=>t.id===b.dataset.id);state.candidate=t;openDialog('Chọn '+esc(t.name)+'?',`<p>Chọn gia sư cho yêu cầu REQ-104. Tiền học tháng: 200.000 ₫/giờ × 2 giờ/buổi × 2 buổi/tuần × 4 = 3.200.000 ₫. Gia sư được chọn sẽ nhận email với khoản cần thanh toán và hạn mở phiên 24 giờ (QR có hiệu lực đủ 15 phút từ khi tạo). Những ứng viên còn lại giữ chờ; chọn gia sư chưa phải giao lớp.</p>`,button('Quay lại','close-dialog')+button('Xác nhận chọn gia sư','confirm-candidate','primary'));return;}
    if(action==='confirm-candidate'){state.selection=state.candidate.name;closeDialog(false);render();return;}
    if(action==='apply'){
      if(!signed()){promptSignin('/classes/'+b.dataset.id,'Bạn cần đăng nhập để ứng tuyển lớp học.');return;}
      if(!state.verified){openDialog('Cần xác minh gia sư','<p>Bạn cần được phê duyệt hồ sơ gia sư trước khi ứng tuyển.</p>',link('Hồ sơ gia sư','/tutor/profile','primary')+button('Quay lại','close-dialog'));return;}
      if(!isTutor()){changeMode('tutor');return;}
      state.applyId=b.dataset.id;openDialog('Gửi đơn ứng tuyển?',`<p>Gửi đơn cho lớp ${state.applyId}. Người học sẽ xem xét hồ sơ của bạn. Chưa phát sinh thanh toán hoặc giao lớp.</p>`,button('Quay lại','close-dialog')+button('Gửi đơn ứng tuyển','confirm-apply','primary'));return;
    }
    if(action==='confirm-apply'){if(!isTutor())return;state.applications.add(state.applyId);closeDialog(false);render();return;}
    if(action.startsWith('week-')){state.calendarWeek=action==='week-current'?0:state.calendarWeek+(action==='week-prev'?-1:1);render(false);return;}
  });
  document.addEventListener('submit',async e=>{
    e.preventDefault();
    if(e.target.id==='auth-form'){
      if(state.path==='/verify-email'){if($('#auth-code').value!=='123456'){state.authError='Mã xác minh không đúng. Vui lòng thử lại.';render(false);return;}finishAuth();return;}
      const email=$('#auth-email').value.trim();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){state.authError='Vui lòng nhập email hợp lệ.';state.authEmail=email;render(false);$('#auth-email').focus();return;}
      state.authEmail=email;state.authError='';if(state.path==='/register')navigate('/verify-email?next='+encodeURIComponent(safeNext(state.query.get('next')||'/')));else finishAuth();return;
    }
    if(e.target.id!=='request-form'||!isLearner()||state.busy||state.unknown)return;
    syncDraft(e.target);if(!validate()){render(false);$('.error-summary')?.focus();return;}
    if(state.step<3){state.step++;render();scrollTo(0,0);return;}
    if(state.scenario==='error'){render(false);toast('Chưa lưu được yêu cầu. Bản nháp được giữ lại.');return;}
    if(state.scenario.startsWith('unknown')){state.unknown=true;render();return;}
    state.busy=true;const epoch=state.epoch;render(false);await new Promise(r=>setTimeout(r,550));if(state.epoch!==epoch||!isLearner())return;
    state.published={...state.draft,id:'REQ-105'};state.dirty=false;state.busy=false;state.draft=freshDraft();state.step=1;navigate('/requests',{discard:true});
  });
  document.addEventListener('change',e=>{
    const el=e.target;
    if(el.dataset.filter){state.filters[el.dataset.filter]=el.value;state.page=1;render(false);$('#filter-'+el.dataset.filter)?.focus();return;}
    if(el.closest('#request-form')){
      state.dirty=true;syncDraft($('#request-form'));
      if(el.name==='format'){render(false);return;}
      const d=state.draft;
      if(el.dataset.day!==undefined){const i=el.dataset.day;if(el.checked)d.fixed[i]={start:'18:30',end:'20:30'};else delete d.fixed[i];updateSchedule();}
      else if(el.dataset.slot!==undefined){const i=el.dataset.slot;if(el.checked)d.slots[i]={start:'18:00',end:'20:00'};else delete d.slots[i];updateSchedule();}
      else if(el.dataset.start!==undefined||el.dataset.end!==undefined){const i=el.dataset.start??el.dataset.end;d.fixed[i][el.dataset.start!==undefined?'start':'end']=el.value;$('#schedule-feedback').innerHTML=scheduleFeedback();$('#tuition-basis').innerHTML=tuitionMarkup();}
      else if(el.dataset.slotStart!==undefined||el.dataset.slotEnd!==undefined){const i=el.dataset.slotStart??el.dataset.slotEnd;d.slots[i][el.dataset.slotStart!==undefined?'start':'end']=el.value;$('#schedule-feedback').innerHTML=scheduleFeedback();$('#tuition-basis').innerHTML=tuitionMarkup();}
      else if(el.name==='sessions'||el.name==='hours')$('#tuition-basis').innerHTML=tuitionMarkup();
    }
    if(el.id==='review-role'){closeDialog(false);cleanPrivate();state.role=el.value;state.verified=el.value==='tutor';state.mode=el.value==='tutor'?'tutor':'learner';state.scenario='ready';route();}
    if(el.id==='review-view'){navigate(el.value);}
    if(el.id==='review-state'){state.scenario=el.value;render(false);}
  });
  document.addEventListener('input',e=>{if(e.target.closest('#request-form')){state.dirty=true;syncDraft($('#request-form'));if($('#tuition-basis'))$('#tuition-basis').innerHTML=tuitionMarkup();if(state.errors[e.target.name]){delete state.errors[e.target.name];e.target.removeAttribute('aria-invalid');$('#req-'+e.target.name+'-error').textContent='';}}});
  document.addEventListener('focusout',e=>{
    const target=e.target;const next=e.relatedTarget;
    if(state.account&&next&&!next.closest('.account')){state.account=false;header();}
    if(state.mobile&&next&&!next.closest('#header')){state.mobile=false;header();}
    if(target.closest('#request-form')&&target.name&&target.required){
      const error=target.name==='budget'&&(!Number.isFinite(Number(target.value))||Number(target.value)<=0)?'Vui lòng nhập học phí là một số lớn hơn 0.':!target.value.trim()?'Vui lòng nhập hoặc chọn thông tin này.':'';
      if(error){state.errors[target.name]=error;target.setAttribute('aria-invalid','true');$('#req-'+target.name+'-error').textContent=error;}
    }
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      if(state.modal){e.preventDefault();closeDialog();}
      else if(state.account||state.mobile){const wasMobile=state.mobile;state.account=false;state.mobile=false;header();$(wasMobile?'.menu-trigger':'.account-trigger')?.focus();}
    }
    if(e.key==='Tab'&&state.modal){const f=all('#overlay-root button:not([disabled]),#overlay-root a[href],#overlay-root input');const first=f[0],last=f.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
  });
  document.addEventListener('click',e=>{if(state.account&&!e.target.closest('.account')){state.account=false;header();}});
  $('#hide-review').onclick=()=>{$('#review').hidden=true;$('#show-review').hidden=false;};
  $('#show-review').onclick=()=>{$('#review').hidden=false;$('#show-review').hidden=true;};
  if(q.get('capture')==='1'){$('#review').hidden=true;$('#show-review').hidden=true;}
  window.addEventListener('resize',fitHeader);
  window.addEventListener('hashchange',route);
  window.addEventListener('beforeunload',e=>{if(state.dirty){e.preventDefault();e.returnValue='';}});
  // Replayable reviewer links select fixtures without pretending they are API results.
  if(q.get('sample')==='1')Object.assign(state.draft,{subject:'Toán',grade:'Lớp 12',budget:'200000',district:'Quận 5',address:'Địa chỉ mẫu — không công khai',notes:'Củng cố hình học và luyện đề THPT.',fixed:{1:{start:'18:30',end:'20:30'},3:{start:'18:30',end:'20:30'}}});
  if(q.has('step'))state.step=Math.min(3,Math.max(1,Number(q.get('step'))||1));
  if(q.get('schedule')==='flexible')state.draft.mode='flexible';
  if(q.get('slots')==='4')state.draft.slots={1:{start:'18:00',end:'20:00'},3:{start:'18:30',end:'20:30'},5:{start:'09:00',end:'11:00'},6:{start:'09:00',end:'11:00'}};
  if(q.get('slots')==='4')state.draft.slots={1:{start:'18:00',end:'20:00'},3:{start:'18:00',end:'20:00'},5:{start:'09:00',end:'11:00'},6:{start:'09:00',end:'11:00'}};
  if(q.has('days')){state.draft.fixed={};q.get('days').split(',').filter(Boolean).forEach(i=>{if(Number(i)>=0&&Number(i)<7)state.draft.fixed[i]={start:i==='0'?'17:30':i==='4'?'19:30':'18:30',end:i==='0'?'19:30':i==='4'?'21:30':'20:30'};});}
  filterDefs.forEach(([k])=>{if(q.has(k))state.filters[k]=q.get(k);});
  if(!location.hash&&q.has('view'))history.replaceState(null,'','#'+q.get('view'));
  route();document.fonts.ready.then(fitHeader);
})();
