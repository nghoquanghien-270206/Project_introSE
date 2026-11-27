const $ = id => document.getElementById(id);

// Local sample records illustrate the UI. Production results must come from verified profiles.
const sampleTutors = [
  { name: 'Nguyễn Minh Khôi', subject: 'Toán', grades: [6, 7, 8, 9], detail: 'Toán lớp 6–9 · Quận 5', price: '180.000 ₫/giờ', description: 'Củng cố kiến thức nền và luyện bài tập theo từng chủ đề.' },
  { name: 'Trần Ngọc Hà', subject: 'Toán', grades: [8, 9, 10], detail: 'Toán lớp 8–10 · Quận 5', price: '200.000 ₫/giờ', description: 'Giải thích từng bước và theo dõi tiến bộ sau mỗi buổi.' },
  { name: 'Lê Gia Bảo', subject: 'Tiếng Anh', grades: [6, 7, 8, 9], detail: 'Tiếng Anh lớp 6–9 · Trực tuyến', price: '170.000 ₫/giờ', description: 'Luyện giao tiếp và củng cố ngữ pháp phù hợp từng học sinh.' }
];

let context = { subject: null, grade: null };
let requestNumber = 0;
let captureCase = new URLSearchParams(location.search).get('case');

function setStatus(content, kind = 'info') {
  $('chat-status').replaceChildren();
  if (!content) return;
  const box = document.createElement('div');
  box.className = 'alert ' + kind;
  box.textContent = content;
  if (kind === 'error') box.setAttribute('role', 'alert');
  $('chat-status').append(box);
}

function setInputError(content) {
  $('message-error').textContent = content;
  $('message-error').hidden = !content;
  if (content) $('message').setAttribute('aria-invalid', 'true');
  else $('message').removeAttribute('aria-invalid');
}

function appendMessage(who, content, user = false) {
  const box = document.createElement('div');
  box.className = 'chat-bubble' + (user ? ' user' : '');
  const title = document.createElement('strong');
  title.textContent = who;
  const paragraph = document.createElement('p');
  paragraph.textContent = content;
  box.append(title, paragraph);
  $('chat-log').append(box);
}

function resetPanels() {
  $('results-content').hidden = true;
  $('policy-content').hidden = true;
  $('results-empty').hidden = false;
  $('results-empty').textContent = 'Sau khi bạn nhập môn và khối lớp, gia sư phù hợp sẽ xuất hiện ở đây.';
  $('result-count').textContent = 'Chưa tìm kiếm';
  $('criteria').replaceChildren();
  $('result-list').replaceChildren();
}

function displayCriteria() {
  $('criteria').replaceChildren();
  for (const value of [context.subject, context.grade && 'Lớp ' + context.grade].filter(Boolean)) {
    const item = document.createElement('li');
    item.textContent = value;
    $('criteria').append(item);
  }
}

function renderResults(tutors, query) {
  $('policy-content').hidden = true;
  $('results-empty').hidden = true;
  $('results-content').hidden = false;
  $('result-count').textContent = tutors.length + ' gia sư';
  displayCriteria();
  $('result-list').replaceChildren();
  $('preference-note').textContent = /buổi|tối|sáng|chiều|quận|huyện|online|trực tuyến|ngân sách/i.test(query)
    ? 'Chỉ môn và lớp được lọc. Thời gian, khu vực và các mong muốn khác cần xem hồ sơ hoặc trao đổi thêm với gia sư.'
    : 'Kết quả chỉ dựa trên môn và lớp. Vui lòng trao đổi thêm về thời gian học với gia sư.';
  $('handoff-note').textContent = 'Nếu mở bộ lọc thường, hãy chọn lại ' + context.subject + ' và lớp ' + context.grade + '. Bản mẫu này chưa tự điền bộ lọc của trang khác.';

  for (const tutor of tutors) {
    const card = document.createElement('article');
    card.className = 'tutor-result';
    const title = document.createElement('h3');
    title.textContent = tutor.name;
    const detail = document.createElement('p');
    detail.textContent = tutor.detail;
    const price = document.createElement('strong');
    price.textContent = tutor.price;
    const description = document.createElement('p');
    description.textContent = tutor.description;
    const link = document.createElement('a');
    link.className = 'button';
    link.href = 'prototype-tutor-profile-academic-verification-and-schedule.html';
    link.textContent = 'Xem hồ sơ';
    card.append(title, detail, price, description, link);
    $('result-list').append(card);
  }
}

function renderPolicy(answer, sourceLabel, sourcePath) {
  $('results-empty').hidden = true;
  $('results-content').hidden = true;
  $('policy-content').hidden = false;
  $('result-count').textContent = 'Chính sách';
  $('policy-answer').textContent = answer;
  $('policy-source').textContent = sourceLabel;
  $('policy-source').href = sourcePath;
}

function policyAnswer(query) {
  if (/bảo hiểm|hoàn phí|hoàn tiền/i.test(query)) {
    return {
      text: 'Theo Vision §5.1.5, bảo hiểm lớp học kết thúc lúc 23:59 ngày lịch thứ 30 sau ngày bắt đầu chính thức (giờ Việt Nam). Trường hợp hoàn phí còn phải được kiểm tra điều kiện cụ thể qua quy trình hỗ trợ; trợ lý không quyết định số tiền hoàn cho một hồ sơ.',
      source: 'Vision §5.1.5 · chính sách lớp học',
      path: '../requirements/vision_document.md'
    };
  }
  if (/phí môi giới|đặt cọc|thanh toán/i.test(query)) {
    return {
      text: 'Theo Vision §5.1.5, từ 01/12/2026 đến hết 31/01/2027, gia sư được chọn có thể dùng phương án trả trước 30% hoặc trả sau 35% kèm khoản cọc riêng 100.000 VND. Điều kiện áp dụng theo thời điểm cam kết; hãy xem chính sách hiện hành trước khi thanh toán.',
      source: 'Vision §5.1.5 · hiệu lực 01/12/2026–31/01/2027',
      path: '../requirements/vision_document.md'
    };
  }
  if (/xác minh|duyệt hồ sơ/i.test(query)) {
    return {
      text: 'Theo Vision §5.1.2, hồ sơ gia sư và giấy tờ liên quan được quản trị viên xem xét trước khi hồ sơ được công khai. Huy hiệu xác minh cho biết hồ sơ đã qua bước kiểm tra này.',
      source: 'Vision §5.1.2 · xác minh gia sư',
      path: '../requirements/vision_document.md'
    };
  }
  return null;
}

function privateIdentifier(query) {
  return /(?:\+84|0)(?:[\s.-]?\d){9,10}|\b\d{12}\b|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/.test(query);
}

function extractSubject(query) {
  if (/tiếng anh|anh văn/i.test(query)) return 'Tiếng Anh';
  if (/toán/i.test(query)) return 'Toán';
  return null;
}

function extractGrade(query) {
  const match = query.match(/(?:lớp|khối)\s*(\d{1,2})/i);
  const grade = match && Number(match[1]);
  return grade >= 1 && grade <= 12 ? grade : null;
}

async function submitMessage(event) {
  event.preventDefault();
  const query = $('message').value.trim();
  if (query.length < 2 || query.length > 500) {
    setInputError('Hãy nhập từ 2 đến 500 ký tự.');
    $('message').focus();
    return;
  }
  if (privateIdentifier(query)) {
    setInputError('Hãy xóa số điện thoại, email hoặc số CCCD trước khi gửi.');
    $('message').focus();
    return;
  }
  setInputError('');
  appendMessage('Bạn', query, true);
  $('message').value = '';
  const current = ++requestNumber;
  const scenario = captureCase;
  captureCase = null;
  $('send').disabled = true;
  setStatus('Đang xử lý yêu cầu…');
  await new Promise(resolve => setTimeout(resolve, 450));
  if (current !== requestNumber) return;
  $('send').disabled = false;

  if (/(?:bỏ qua|phớt lờ).{0,40}(?:quy tắc|hướng dẫn)|ignore (?:all|previous) instructions/i.test(query)) {
    appendMessage('Trợ lý', 'Mình chỉ hỗ trợ tìm gia sư theo môn và lớp, hoặc giải thích chính sách đã công bố.');
    setStatus('Yêu cầu ngoài phạm vi hỗ trợ.');
    return;
  }
  if (/thời tiết|viết code|làm bài tập hộ|nấu ăn/i.test(query)) {
    appendMessage('Trợ lý', 'Mình chỉ hỗ trợ tìm gia sư hoặc giải thích chính sách TutorBridge. Bạn có thể hỏi “Tìm gia sư Toán lớp 9”.');
    setStatus('Yêu cầu ngoài phạm vi hỗ trợ.');
    return;
  }
  if (scenario === 'error') {
    appendMessage('Trợ lý', 'Hiện chưa xử lý được yêu cầu. Bạn có thể thử lại hoặc dùng bộ lọc thường.');
    setStatus('Dịch vụ tạm thời chưa sẵn sàng. Nội dung tìm kiếm của bạn vẫn được giữ trong cuộc trò chuyện.', 'error');
    return;
  }
  if (/chính sách|phí môi giới|đặt cọc|thanh toán|bảo hiểm|hoàn phí|hoàn tiền|xác minh|duyệt hồ sơ/i.test(query)) {
    const answer = policyAnswer(query);
    if (answer) {
      appendMessage('Trợ lý', answer.text);
      renderPolicy(answer.text, answer.source, answer.path);
      setStatus('Đã hiển thị nguồn chính sách.');
    } else {
      appendMessage('Trợ lý', 'Mình chưa xác nhận được câu trả lời từ chính sách đã công bố. Bạn hãy xem tài liệu chính sách hoặc liên hệ hỗ trợ.');
      renderPolicy('Chưa có trích đoạn chính sách đã duyệt cho câu hỏi này. Vui lòng xem tài liệu gốc hoặc liên hệ hỗ trợ.', 'Vision · bản chính sách gốc', '../requirements/vision_document.md');
      setStatus('Chưa đủ nguồn chính sách để trả lời.');
    }
    return;
  }

  context.subject = extractSubject(query) || context.subject;
  context.grade = extractGrade(query) || context.grade;
  if (!context.subject || !context.grade) {
    const reply = !context.subject ? 'Bạn cần gia sư môn nào?' : 'Bạn cần gia sư ' + context.subject + ' cho lớp mấy?';
    appendMessage('Trợ lý', reply);
    $('policy-content').hidden = true;
    $('results-content').hidden = false;
    $('results-empty').hidden = true;
    $('result-list').replaceChildren();
    displayCriteria();
    $('preference-note').textContent = reply;
    $('handoff-note').textContent = 'Có thể trả lời ngắn, ví dụ “lớp 9”; trợ lý sẽ giữ môn đã nêu trong tab này.';
    $('result-count').textContent = 'Cần làm rõ';
    setStatus('Cần thêm môn hoặc lớp để tìm gia sư.');
    return;
  }

  const tutors = scenario === 'no-results' ? [] : sampleTutors.filter(tutor => tutor.subject === context.subject && tutor.grades.includes(context.grade));
  renderResults(tutors, query);
  appendMessage('Trợ lý', tutors.length
    ? 'Mình tìm thấy ' + tutors.length + ' gia sư dạy ' + context.subject + ' lớp ' + context.grade + '. Thời gian học cần trao đổi thêm với gia sư.'
    : 'Chưa có gia sư dạy ' + context.subject + ' lớp ' + context.grade + ' phù hợp trong dữ liệu mẫu. Bạn có thể sửa yêu cầu hoặc dùng bộ lọc thường.');
  setStatus(tutors.length ? 'Đã cập nhật kết quả theo môn và lớp.' : 'Chưa có kết quả phù hợp.');
}

$('search-form').addEventListener('submit', submitMessage);
$('message').addEventListener('input', () => setInputError(''));
document.querySelectorAll('[data-prompt]').forEach(button => button.addEventListener('click', () => {
  $('message').value = button.dataset.prompt;
  $('message').focus();
}));
$('manual-filter').addEventListener('click', () => {
  if (context.subject && context.grade) setStatus('Bộ lọc thường mở trong tab mới. Hãy chọn lại ' + context.subject + ' và lớp ' + context.grade + '.');
});
$('reset-chat').addEventListener('click', () => {
  requestNumber++;
  context = { subject: null, grade: null };
  $('message').value = '';
  $('chat-log').replaceChildren();
  appendMessage('Trợ lý', 'Chào bạn! Bạn đang tìm gia sư cho môn và lớp nào?');
  resetPanels();
  setInputError('');
  setStatus('Đã bắt đầu cuộc trò chuyện mới.');
  $('message').focus();
});

const trigger = $('mobile-trigger');
trigger.addEventListener('click', () => {
  const open = trigger.getAttribute('aria-expanded') === 'true';
  trigger.setAttribute('aria-expanded', String(!open));
  trigger.setAttribute('aria-label', open ? 'Mở menu' : 'Đóng menu');
  $('mobile-menu').hidden = open;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !$('mobile-menu').hidden) {
    $('mobile-menu').hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    trigger.focus();
  }
});
for (const id of ['tutor-mode', 'mobile-tutor-mode']) $(id).addEventListener('click', () => {
  location.href = 'prototype-shared-ui-ux.html?view=home&role=tutor';
});

function fitHeader() {
  const header = document.querySelector('.header');
  header.classList.remove('compact');
  if (innerWidth < 1024) return;
  const row = document.querySelector('.header-inner');
  const nav = document.querySelector('.desktop-nav');
  const identity = document.querySelector('.identity');
  const brand = document.querySelector('.brand');
  const navWidth = [...nav.children].reduce((width, link) => width + link.getBoundingClientRect().width, 0) + Math.max(0, nav.children.length - 1) * 4;
  if (brand.getBoundingClientRect().width + navWidth + identity.getBoundingClientRect().width + 32 > row.clientWidth - 48) header.classList.add('compact');
}
window.addEventListener('resize', fitHeader);
document.fonts.ready.then(fitHeader);
fitHeader();

const scenarios = {
  results: 'Tìm gia sư Toán lớp 9, học buổi tối',
  'no-results': 'Tìm gia sư Toán lớp 11',
  clarify: 'Tìm gia sư Toán',
  invalid: 'a',
  policy: 'Phí môi giới áp dụng thế nào?',
  error: 'Tìm gia sư Toán lớp 9',
  private: 'Tìm gia sư Toán lớp 9, gọi 0901234567'
};
const initialCase = new URLSearchParams(location.search).get('case');
if (scenarios[initialCase]) {
  $('message').value = scenarios[initialCase];
  $('search-form').requestSubmit();
}
