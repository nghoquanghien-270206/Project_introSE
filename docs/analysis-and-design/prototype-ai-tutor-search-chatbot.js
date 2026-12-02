const $ = id => document.getElementById(id);

// Local sample records illustrate the UI. Production results must come from verified profiles.
const sampleTutors = [
  { name: 'Nguyễn Minh Khôi', subject: 'Toán', grades: [6, 7, 8, 9], profileId: 'minh-khoi', group: 'student', gender: 'Nam', teachingAreas: ['Quận 5', 'Quận 10'] },
  { name: 'Trần Ngọc Hà', subject: 'Toán', grades: [8, 9, 10], profileId: 'ngoc-ha', group: 'professional', gender: 'Nữ', teachingAreas: ['Quận 5', 'Quận 3'] },
  { name: 'Lê Gia Bảo', subject: 'Tiếng Anh', grades: [6, 7, 8, 9], profileId: 'gia-bao', group: 'student', gender: 'Nam', teachingAreas: ['Quận 5'] },
  { name: 'Phạm Hoàng Nam', subject: 'Toán', grades: [8, 9], profileId: 'hoang-nam', group: 'student', gender: 'Nam', teachingAreas: ['Quận 3'] },
  { name: 'Võ Thu Trang', subject: 'Toán', grades: [6, 7, 8, 9], profileId: 'thu-trang', group: 'student', gender: 'Nữ', teachingAreas: ['Quận 5'] },
  { name: 'Đặng Quốc Huy', subject: 'Toán', grades: [9, 10], profileId: 'quoc-huy', group: 'professional', gender: 'Nam', teachingAreas: ['Quận 10'] },
  { name: 'Bùi Mai Lan', subject: 'Toán', grades: [8, 9], profileId: 'mai-lan', group: 'professional', gender: 'Nữ', teachingAreas: ['Bình Thạnh'] }
];
const groupLabels = { student: 'Sinh viên', professional: 'Giáo viên' };
const welcomeMessage = 'Chào bạn! Bạn muốn gia sư là sinh viên, giáo viên hay cả hai? Bạn cần học môn nào, lớp mấy, hoặc muốn hỏi chính sách gì?';

let context = { subject: null, grade: null, applicant_groups: [], teaching_area: null };
let areaNeedsClarification = false;
let requestNumber = 0;
let captureCase = new URLSearchParams(location.search).get('case');

function setStatus(content, kind = 'info') {
  $('chat-status').replaceChildren();
  requestAnimationFrame(() => { $('chat-log').scrollTop = $('chat-log').scrollHeight; });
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

function groupChoiceLabel() {
  return context.applicant_groups.length === 2 ? 'Sinh viên hoặc Giáo viên' : groupLabels[context.applicant_groups[0]];
}

function selectTutors(criteria) {
  const matches = sampleTutors.filter(tutor => tutor.subject === criteria.subject
    && tutor.grades.includes(criteria.grade) && criteria.applicant_groups.includes(tutor.group)
    && (!criteria.teaching_area || tutor.teachingAreas.includes(criteria.teaching_area)));
  // Shuffle the complete matching pool, then take at most three distinct records.
  for (let i = matches.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [matches[i], matches[j]] = [matches[j], matches[i]];
  }
  return matches.slice(0, 3);
}

function renderResults(tutors, query) {
  const box = document.createElement('div');
  box.className = 'chat-bubble';
  const heading = document.createElement('strong');
  heading.textContent = 'Trợ lý';
  const summary = document.createElement('p');
  const areaLabel = context.teaching_area ? ' tại ' + context.teaching_area : '';
  const tutorType = context.applicant_groups.length === 2 ? 'gia sư' : 'gia sư là ' + groupChoiceLabel().toLocaleLowerCase('vi');
  const learningNeed = `${tutorType} dạy ${context.subject} lớp ${context.grade}${areaLabel}`;
  summary.textContent = tutors.length
    ? `Mình gợi ý cho bạn ${tutors.length} ${learningNeed}. Bạn bấm vào hồ sơ để tìm hiểu thêm nhé!`
    : `Mình chưa tìm thấy ${learningNeed}. Bạn muốn thử đổi môn, lớp hoặc khu vực tìm kiếm không?`;
  box.append(heading, summary);
  if (/buổi|tối|sáng|chiều|online|trực tuyến|tại nhà|ngân sách|học phí/i.test(query)) {
    appendMessage('Trợ lý', 'Bạn nhớ trao đổi thêm với gia sư về lịch học, hình thức học và học phí nhé. Mình chưa kiểm tra được các thông tin này theo mong muốn của bạn.');
  }
  for (const tutor of tutors) {
    const line = document.createElement('a');
    line.className = 'tutor-line';
    line.href = `prototype-ai-tutor-public-profile.html?tutor=${encodeURIComponent(tutor.profileId)}`;
    const avatar = document.createElement('span');
    avatar.className = 'tutor-avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.textContent = tutor.name.split(' ').slice(-2).map(word => word[0]).join('');
    const info = document.createElement('span');
    info.className = 'tutor-info';
    const name = document.createElement('span');
    name.className = 'tutor-name';
    name.textContent = tutor.name;
    const group = document.createElement('span');
    group.className = 'tutor-group';
    group.textContent = tutor.gender + ' · ' + groupLabels[tutor.group];
    info.append(name, group);
    line.append(avatar, info);
    box.append(line);
  }
  $('chat-log').append(box);
  $('chat-log').scrollTop = $('chat-log').scrollHeight;
}

function policyAnswer(query) {
  if (/bảo hiểm|hoàn phí|hoàn tiền/i.test(query)) {
    return {
      text: 'Bảo hiểm lớp học có hiệu lực đến 23:59 ngày lịch thứ 30 sau ngày bắt đầu chính thức, theo giờ Việt Nam. Nếu cần hoàn phí, bạn có thể gửi yêu cầu hỗ trợ để được kiểm tra điều kiện cụ thể. Mình chưa thể xác nhận số tiền hoàn cho từng trường hợp nhé.',
      source: 'Chính sách bảo hiểm lớp học',
      path: '../requirements/vision_document.md'
    };
  }
  if (/phí môi giới|đặt cọc|thanh toán/i.test(query)) {
    return {
      text: 'Từ 01/12/2026 đến hết 31/01/2027, gia sư được chọn có thể trả trước 30% hoặc trả sau 35% kèm khoản cọc riêng 100.000 VND. Bạn xem thêm chính sách bên dưới để biết điều kiện áp dụng theo thời điểm cam kết trước khi thanh toán nhé.',
      source: 'Chính sách phí · hiệu lực 01/12/2026–31/01/2027',
      path: '../requirements/vision_document.md'
    };
  }
  if (/xác minh|duyệt hồ sơ/i.test(query)) {
    return {
      text: 'Trước khi hồ sơ gia sư được công khai, quản trị viên sẽ xem xét thông tin và giấy tờ liên quan. Bạn có thể nhận biết hồ sơ đã qua bước kiểm tra này bằng huy hiệu xác minh nhé.',
      source: 'Chính sách xác minh gia sư',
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

function extractGroups(query) {
  if (/cả (?:hai|2)|không phân biệt|loại nào cũng được/i.test(query)) return ['student', 'professional'];
  const student = /sinh viên/i.test(query), teacher = /giáo viên/i.test(query);
  if (student && teacher) return /và|hoặc|lẫn|đều/i.test(query) ? ['student', 'professional'] : [];
  if (student) return ['student'];
  if (teacher) return ['professional'];
  return null;
}

// A small local parser illustrates area clarification; it is not a production AI fallback.
function extractArea(query) {
  if (/bỏ lọc khu vực|không giới hạn khu vực/i.test(query)) return { area: null };
  const districts = [...query.matchAll(/(?:quận|district|q\.?)\s*(\d{1,2})\b/gi)].map(match => Number(match[1]));
  const namedAreas = ['Bình Thạnh', 'Phú Nhuận', 'Tân Bình', 'Gò Vấp', 'TP. Thủ Đức', 'Bình Tân'];
  const areas = [...new Set([...districts.map(number => 'Quận ' + number),
    ...namedAreas.filter(area => query.toLocaleLowerCase('vi').includes(area.toLocaleLowerCase('vi')))])];
  if (areas.length > 1 || districts.some(number => number < 1 || number > 12)
    || (!areas.length && /quận|district/i.test(query))) return { ambiguous: true };
  return { area: areas[0] };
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
  fitComposer();
  const current = ++requestNumber;
  const scenario = captureCase;
  captureCase = null;
  $('send').disabled = true;
  document.querySelectorAll('[data-prompt]').forEach(button => { button.disabled = true; });
  setStatus('Đang xử lý yêu cầu…');
  await new Promise(resolve => setTimeout(resolve, 450));
  if (current !== requestNumber) return;
  $('send').disabled = false;
  document.querySelectorAll('[data-prompt]').forEach(button => { button.disabled = false; });

  if (/(?:bỏ qua|phớt lờ).{0,40}(?:quy tắc|hướng dẫn)|ignore (?:all|previous) instructions/i.test(query)) {
    appendMessage('Trợ lý', 'Mình có thể giúp bạn tìm gia sư hoặc giải đáp chính sách TutorBridge. Bạn đang cần hỗ trợ phần nào?');
    setStatus('Yêu cầu ngoài phạm vi hỗ trợ.');
    return;
  }
  if (/thời tiết|viết code|làm bài tập hộ|nấu ăn/i.test(query)) {
    appendMessage('Trợ lý', 'Câu hỏi này nằm ngoài phần mình có thể hỗ trợ. Mình có thể giúp bạn tìm gia sư hoặc tìm hiểu chính sách TutorBridge, chẳng hạn “Tìm sinh viên dạy Toán lớp 9”.');
    setStatus('Yêu cầu ngoài phạm vi hỗ trợ.');
    return;
  }
  if (/chính sách|phí môi giới|đặt cọc|thanh toán|bảo hiểm|hoàn phí|hoàn tiền|xác minh|duyệt hồ sơ/i.test(query)) {
    const answer = policyAnswer(query);
    if (answer) {
      appendMessage('Trợ lý', answer.text);
      appendSource(answer.source, answer.path);
      setStatus('Đã hiển thị nguồn chính sách trong cuộc trò chuyện.');
    } else {
    appendMessage('Trợ lý', 'Mình chưa tìm được thông tin đủ rõ trong chính sách đã công bố để trả lời bạn. Bạn có thể xem chính sách hoặc liên hệ hỗ trợ để được giải đáp thêm nhé.');
      setStatus('Chưa đủ nguồn chính sách để trả lời.');
    }
    return;
  }

  context.subject = extractSubject(query) || context.subject;
  if (/(?:lớp|khối)\s*\d/i.test(query)) context.grade = extractGrade(query);
  const groups = extractGroups(query);
  if (groups !== null) context.applicant_groups = groups;
  const area = extractArea(query);
  if (area.ambiguous) areaNeedsClarification = true;
  else if (area.area !== undefined) {
    context.teaching_area = area.area;
    areaNeedsClarification = false;
  }
  if (scenario === 'error') {
    appendMessage('Trợ lý', 'Mình chưa xử lý được yêu cầu lúc này. Bạn thử lại sau một chút nhé, hoặc bấm “Dùng bộ lọc” để tiếp tục tìm gia sư.');
    $('message').value = query;
    fitComposer();
    setStatus('Dịch vụ tạm thời chưa sẵn sàng. Nội dung và tiêu chí tìm kiếm của bạn vẫn được giữ.', 'error');
    const retry = document.createElement('button');
    retry.className = 'button';
    retry.type = 'button';
    retry.textContent = 'Thử lại';
    retry.addEventListener('click', () => $('search-form').requestSubmit());
    $('chat-status').append(retry);
    return;
  }
  if (!context.subject || !context.grade || !context.applicant_groups.length || areaNeedsClarification) {
    const reply = !context.subject ? 'Bạn cần gia sư môn nào?' : !context.grade
      ? 'Bạn cần gia sư ' + context.subject + ' cho lớp mấy?'
      : !context.applicant_groups.length ? 'Bạn muốn gia sư là sinh viên, giáo viên hay cả hai?'
      : 'Bạn muốn tìm tại khu vực nào? Hãy nêu một quận cụ thể hoặc nhắn “Bỏ lọc khu vực”.';
    appendMessage('Trợ lý', reply);
    setStatus(areaNeedsClarification ? 'Cần làm rõ khu vực trước khi tìm gia sư.' : 'Cần đủ loại gia sư, môn và lớp để tìm gia sư.');
    return;
  }

  const tutors = selectTutors(context);
  renderResults(tutors, query);
  setStatus('');
}

$('search-form').addEventListener('submit', submitMessage);
$('assistant-launcher').addEventListener('click', () => {
  const widget = $('assistant-widget');
  widget.hidden ? openAssistant() : closeAssistant();
});
$('close-assistant').addEventListener('click', closeAssistant);
function openAssistant() {
  $('assistant-widget').hidden = false;
  $('assistant-launcher').hidden = true;
  $('assistant-launcher').setAttribute('aria-expanded', 'true');
  $('message').focus();
}
function closeAssistant() {
  $('assistant-widget').hidden = true;
  $('assistant-launcher').hidden = false;
  $('assistant-launcher').setAttribute('aria-expanded', 'false');
  $('assistant-launcher').focus();
}
function fitComposer() {
  const input = $('message');
  input.style.height = 'auto';
  input.style.height = Math.max(44, Math.min(input.scrollHeight, 110)) + 'px';
  input.style.overflowY = input.scrollHeight > 110 ? 'auto' : 'hidden';
}
$('message').addEventListener('input', () => { setInputError(''); fitComposer(); });
$('message').addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    $('search-form').requestSubmit();
  }
});
document.querySelectorAll('[data-prompt]').forEach(button => button.addEventListener('click', () => {
  $('message').value = button.dataset.prompt;
  $('search-form').requestSubmit();
}));
$('manual-filter').addEventListener('click', () => {
  if (context.subject && context.grade) setStatus('Bộ lọc mở trong tab mới. Hãy chọn lại ' + context.subject + ', lớp ' + context.grade
    + (context.applicant_groups.length ? ', loại gia sư: ' + groupChoiceLabel() : '')
    + (context.teaching_area ? ', khu vực: ' + context.teaching_area : '') + '. Tiêu chí chưa được tự động áp dụng.');
});
$('reset-chat').addEventListener('click', () => {
  requestNumber++;
  context = { subject: null, grade: null, applicant_groups: [], teaching_area: null };
  areaNeedsClarification = false;
  captureCase = null;
  $('send').disabled = false;
  document.querySelectorAll('[data-prompt]').forEach(button => { button.disabled = false; });
  $('message').value = '';
  fitComposer();
  $('chat-log').replaceChildren();
  appendMessage('Trợ lý', welcomeMessage);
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
  results: 'Tìm gia sư Toán lớp 9, sinh viên hoặc giáo viên đều được, học buổi tối',
  students: 'Tìm sinh viên dạy Toán lớp 9',
  teachers: 'Tìm giáo viên dạy Toán lớp 9',
  fewer: 'Tìm sinh viên dạy Tiếng Anh lớp 6',
  area: 'Tìm gia sư Toán lớp 9 tại Quận 5, sinh viên hoặc giáo viên đều được',
  'no-results': 'Tìm giáo viên dạy Toán lớp 11',
  clarify: 'Tìm gia sư Toán lớp 9',
  invalid: 'a',
  policy: 'Phí môi giới áp dụng thế nào?',
  error: 'Tìm sinh viên dạy Toán lớp 9',
  private: 'Tìm sinh viên dạy Toán lớp 9, gọi 0901234567'
};
const initialCase = new URLSearchParams(location.search).get('case');
if (initialCase === 'initial') openAssistant();
$('hide-review').addEventListener('click', () => { $('prototype-review').hidden = true; });
if (scenarios[initialCase]) {
  openAssistant();
  $('message').value = scenarios[initialCase];
  $('search-form').requestSubmit();
}
