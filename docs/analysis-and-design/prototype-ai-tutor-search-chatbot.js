const $ = id => document.getElementById(id);

// Local sample records illustrate the UI. Production results must come from verified profiles.
const sampleTutors = [
  { name: 'Nguyễn Minh Khôi', subject: 'Toán', grades: [6, 7, 8, 9], profileId: 'minh-khoi', group: 'Sinh viên' },
  { name: 'Trần Ngọc Hà', subject: 'Toán', grades: [8, 9, 10], profileId: 'ngoc-ha', group: 'Giáo viên' },
  { name: 'Lê Gia Bảo', subject: 'Tiếng Anh', grades: [6, 7, 8, 9], profileId: 'gia-bao', group: 'Sinh viên' }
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
  $('chat-log').scrollTop = $('chat-log').scrollHeight;
}

function appendSource(label, path) {
  const box = document.createElement('div');
  box.className = 'chat-bubble';
  const link = document.createElement('a');
  link.href = path;
  link.textContent = 'Nguồn: ' + label;
  box.append(link);
  $('chat-log').append(box);
  $('chat-log').scrollTop = $('chat-log').scrollHeight;
}

function renderResults(tutors) {
  const box = document.createElement('div');
  box.className = 'chat-bubble';
  const heading = document.createElement('strong');
  heading.textContent = 'Trợ lý';
  const summary = document.createElement('p');
  summary.textContent = tutors.length
    ? `Mình tìm thấy ${tutors.length} gia sư dạy ${context.subject} lớp ${context.grade} (chỉ lọc theo môn và lớp):`
    : `Chưa tìm thấy gia sư dạy ${context.subject} lớp ${context.grade} trong dữ liệu mẫu. Bạn có thể sửa yêu cầu hoặc dùng bộ lọc thường.`;
  box.append(heading, summary);
  for (const tutor of tutors) {
    const line = document.createElement('p');
    line.className = 'tutor-line';
    const link = document.createElement('a');
    link.href = `prototype-ai-tutor-public-profile.html?tutor=${encodeURIComponent(tutor.profileId)}`;
    link.textContent = tutor.name;
    const group = document.createElement('span');
    group.className = 'tutor-group';
    group.textContent = tutor.group;
    line.append(link, group);
    box.append(line);
  }
  $('chat-log').append(box);
  $('chat-log').scrollTop = $('chat-log').scrollHeight;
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
      appendSource(answer.source, answer.path);
      setStatus('Đã hiển thị nguồn chính sách trong cuộc trò chuyện.');
    } else {
      appendMessage('Trợ lý', 'Mình chưa xác nhận được câu trả lời từ chính sách đã công bố. Bạn hãy xem tài liệu chính sách hoặc liên hệ hỗ trợ.');
      setStatus('Chưa đủ nguồn chính sách để trả lời.');
    }
    return;
  }

  context.subject = extractSubject(query) || context.subject;
  context.grade = extractGrade(query) || context.grade;
  if (!context.subject || !context.grade) {
    const reply = !context.subject ? 'Bạn cần gia sư môn nào?' : 'Bạn cần gia sư ' + context.subject + ' cho lớp mấy?';
    appendMessage('Trợ lý', reply);
    setStatus('Cần thêm môn hoặc lớp để tìm gia sư.');
    return;
  }

  const tutors = scenario === 'no-results' ? [] : sampleTutors.filter(tutor => tutor.subject === context.subject && tutor.grades.includes(context.grade));
  renderResults(tutors);
  setStatus(tutors.length ? 'Đã cập nhật kết quả theo môn và lớp.' : 'Chưa có kết quả phù hợp.');
}

$('search-form').addEventListener('submit', submitMessage);
$('assistant-launcher').addEventListener('click', () => {
  const widget = $('assistant-widget');
  widget.hidden ? openAssistant() : closeAssistant();
});
$('close-assistant').addEventListener('click', closeAssistant);
function openAssistant() {
  $('assistant-widget').hidden = false;
  $('assistant-launcher').setAttribute('aria-expanded', 'true');
  $('message').focus();
}
function closeAssistant() {
  $('assistant-widget').hidden = true;
  $('assistant-launcher').setAttribute('aria-expanded', 'false');
  $('assistant-launcher').focus();
}
const MIN_WIDTH = 360, MIN_HEIGHT = 500;
$('resize-handle').addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  const widget = $('assistant-widget');
  const start = { x: event.clientX, y: event.clientY, width: widget.offsetWidth, height: widget.offsetHeight };
  const handle = $('resize-handle');
  handle.setPointerCapture(event.pointerId);
  const move = moveEvent => {
    const maxWidth = Math.max(MIN_WIDTH, Math.min(innerWidth / 2 - 20, innerWidth - 20));
    const maxHeight = Math.max(MIN_HEIGHT, innerHeight - 110);
    widget.style.width = Math.min(maxWidth, Math.max(MIN_WIDTH, start.width + start.x - moveEvent.clientX)) + 'px';
    widget.style.height = Math.min(maxHeight, Math.max(MIN_HEIGHT, start.height + start.y - moveEvent.clientY)) + 'px';
  };
  const stop = () => { handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', stop); handle.removeEventListener('pointercancel', stop); };
  handle.addEventListener('pointermove', move);
  handle.addEventListener('pointerup', stop);
  handle.addEventListener('pointercancel', stop);
});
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
if (initialCase === 'initial') openAssistant();
if (new URLSearchParams(location.search).get('size') === 'expanded') {
  $('assistant-widget').style.width = Math.min(innerWidth / 2 - 20, 700) + 'px';
  $('assistant-widget').style.height = Math.min(innerHeight - 110, 620) + 'px';
}
if (scenarios[initialCase]) {
  openAssistant();
  $('message').value = scenarios[initialCase];
  $('search-form').requestSubmit();
}
